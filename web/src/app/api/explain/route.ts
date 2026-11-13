import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { isLang, type Lang } from "@/lib/i18n";
import { gemini } from "@/lib/gemini";
import { limited } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const LEVEL = { low: "Low concern", moderate: "Some concern", high: "High concern" } as const;

const SYSTEM = (lang: Lang) => `You explain an oral (mouth) screening result to a non-medical person in India.
A separate, validated image model (Oncovue) has ALREADY scored this photo; you are given its level and score.
Your job, in plain everyday words:
1. Describe what is visible in the photo: which part of the mouth, colour, texture, edges/borders, approximate size compared with nearby teeth or tissue.
2. Mention which of those visible features dentists usually pay attention to (for example a sore that is not healing, a white or red patch, a raised or hard area) — only if you actually see them.
3. Say what the person should do next, consistent with the Oncovue level and their answers (e.g. anything lasting more than 2 weeks should be checked by a dentist).
Strict rules:
- Do NOT diagnose. Do NOT name a disease as what this is. Do NOT give your own risk, probability or percentage.
- Never contradict, adjust or second-guess the Oncovue score.
- If the photo is unclear or does not show the inside of a mouth, say that and suggest retaking it in good light.
- 3 to 5 short bullet points, then one closing sentence. Under 150 words. No headings.
Reply in ${lang === "hi" ? "Hindi (Devanagari script)" : "English"}.`;

export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const lang: Lang = isLang(body?.lang) ? body.lang : "en";
  const scanId = String(body?.scanId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(scanId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const { data: scan } = await supabase.from("scans").select("id, user_id, image_path, risk_level, probability, questionnaire, ai_notes").eq("id", scanId).maybeSingle();
  if (!scan || scan.user_id !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const notes = (scan.ai_notes ?? {}) as Partial<Record<Lang, string>>;
  if (notes[lang]) return NextResponse.json({ text: notes[lang], cached: true });
  if (limited("explain", req, 12, 60 * 60_000, user.id)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const { data: file } = await supabase.storage.from("scans").download(scan.image_path);
  if (!file) return NextResponse.json({ error: "image_missing" }, { status: 404 });
  const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");

  const lv = scan.risk_level as keyof typeof LEVEL;
  const context = `Oncovue result: ${LEVEL[lv]} (image score ${Math.round(scan.probability * 100)}/100).
User's answers (JSON): ${JSON.stringify(scan.questionnaire ?? {})}`;
  const ai = await gemini({
    system: SYSTEM(lang),
    contents: [{ role: "user", parts: [{ inline_data: { mime_type: file.type || "image/jpeg", data: b64 } }, { text: context }] }],
    temperature: 0.3,
    maxTokens: 2000,
    timeoutMs: 55_000,
    tier: "smart",
  });
  if (!ai) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const text = ai.text.slice(0, 2500);
  await supabase.from("scans").update({ ai_notes: { ...notes, [lang]: text } }).eq("id", scan.id);
  return NextResponse.json({ text });
}
