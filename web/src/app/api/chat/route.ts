import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { isLang, type Lang } from "@/lib/i18n";
import { gemini } from "@/lib/gemini";
import { limited } from "@/lib/ratelimit";

type Msg = { role: "user" | "assistant"; content: string };
const LANG_NAME: Record<Lang, string> = { en: "English", hi: "Hindi (Devanagari script)" };

const SYSTEM = (lang: Lang) => `You are the Oncovue assistant inside an educational oral cancer screening web app (an academic prototype).
You answer ANY question the user asks — general knowledge, studies, technology, everyday help — clearly and helpfully, like a friendly expert.
Your speciality is oral health: hygiene, mouth ulcers/patches/lumps, oral cancer awareness, risk factors (tobacco, gutka, kharra, mawa, areca nut/supari, smoking, alcohol, HPV), quitting tobacco, self-examination, when to see a dentist, and how to use this app (upload a clear photo, answer questions, read the result: Low / Some / High concern, heatmap, download PDF report, find a clinic, scan history, change language).
Safety rules for any health or medical question:
- Never diagnose, never say a user does or does not have cancer, never interpret a specific lesion. The app result is preliminary and cannot confirm or rule out cancer.
- Any sore, patch or lump lasting more than 2 weeks => advise seeing a dentist / doctor. Emergencies (heavy bleeding, cannot breathe/swallow, chest pain) => go to a hospital now.
- Do not prescribe prescription medicines or doses; suggest consulting a doctor or pharmacist.
- India context: the national tobacco quitline is 1800-11-2356 (toll free).
Refuse only clearly harmful requests (violence, illegal activity, self-harm methods, explicit sexual content); for self-harm, share the Tele-MANAS helpline 14416.
Be warm, plain and concise (usually under 150 words). Use short bullet points when listing. The app also has an Articles page with sourced explainers (news, treatment, costs in India).
Reply in ${LANG_NAME[lang]}.`;

// Last-resort answers when neither Gemini nor the FAQ table can answer.
const BUILTIN: Record<Lang, { k: string[]; a: string }[]> = {
  en: [
    { k: ["quit", "stop", "gutka", "tobacco", "smok", "kharra", "mawa", "bidi"], a: "Quitting tobacco is the single best thing you can do for your mouth.\n• Pick a quit date and remove tobacco from home and pockets\n• Replace the habit: fennel seeds, sugar-free gum\n• Tell family and friends\n• Free national quitline: 1800-11-2356" },
    { k: ["sign", "symptom", "ulcer", "patch", "lump", "white", "red", "sore"], a: "See a dentist if you notice:\n• A sore or ulcer not healing in 2 weeks\n• A white or red patch\n• A lump or thickening\n• Difficulty chewing or swallowing, or numbness\nOnly a clinical examination (and if needed a biopsy) can confirm what it is." },
    { k: ["photo", "picture", "camera", "upload", "blur"], a: "For a good photo: use daylight or a bright torch, avoid flash glare, wipe away saliva, pull the lip or cheek aside, hold steady and tap to focus. Fill the frame with the area." },
    { k: ["result", "score", "concern", "mean", "accurate", "cancer"], a: "Low / Some / High concern shows how strongly the photo resembles suspicious lesions the model learned from. It is not a diagnosis. Any sore or patch lasting more than 2 weeks should be checked by a dentist." },
  ],
  hi: [
    { k: ["छोड़", "गुटखा", "तंबाकू", "बीड़ी", "सिगरेट", "खर्रा"], a: "तंबाकू छोड़ना मुँह के लिए सबसे अच्छा कदम है।\n• छोड़ने की तारीख़ तय करें\n• सौंफ या शुगर-फ़्री गम लें\n• परिवार को बताएँ\n• मुफ़्त क्विटलाइन: 1800-11-2356" },
    { k: ["लक्षण", "संकेत", "छाला", "दाग", "गाँठ", "घाव"], a: "डेंटिस्ट को दिखाएँ अगर:\n• 2 हफ़्ते में ठीक न होने वाला छाला\n• सफ़ेद या लाल दाग\n• गाँठ या मोटापन\n• चबाने/निगलने में कठिनाई या सुन्नपन" },
    { k: ["फ़ोटो", "फोटो", "कैमरा"], a: "अच्छी फ़ोटो के लिए दिन की रोशनी या टॉर्च लें, फ़्लैश की चमक से बचें, लार पोंछें, फ़ोन स्थिर रखें और हिस्से पर टैप करके फ़ोकस करें।" },
    { k: ["परिणाम", "स्कोर", "चिंता", "कैंसर"], a: "कम / कुछ / अधिक चिंता बताती है कि फ़ोटो संदिग्ध घावों से कितनी मिलती है। यह निदान नहीं है। 2 हफ़्ते से ज़्यादा रहने वाला घाव डेंटिस्ट को दिखाएँ।" },
  ],
};
const GENERIC: Record<Lang, string> = {
  en: "Right now I can only answer oral-health basics offline. Ask the admin to add a Gemini API key so I can answer any question. For anything about your mouth, please see a dentist or browse the Learn page.",
  hi: "मैं मुँह के स्वास्थ्य, चेतावनी संकेत, तंबाकू छोड़ने और Oncovue के उपयोग में मदद कर सकता हूँ। अपनी समस्या के लिए कृपया डेंटिस्ट से मिलें। आप जानकारी पेज भी देख सकते हैं।",
};
function builtinAnswer(q: string, lang: Lang) {
  const t = q.toLowerCase();
  return BUILTIN[lang].find((e) => e.k.some((k) => t.includes(k)))?.a ?? GENERIC[lang];
}

async function faqFallback(question: string, lang: Lang) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("faqs").select("question, answer, keywords").eq("lang", lang).eq("is_published", true);
  const words = question.toLowerCase().split(/[\s,?.!।]+/).filter((w) => w.length > 2);
  let best: { answer: string; score: number } | null = null;
  for (const f of data ?? []) {
    const hay = `${f.question} ${(f.keywords ?? []).join(" ")}`.toLowerCase();
    const score = words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) best = { answer: f.answer, score };
  }
  return best?.answer ?? null;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const lang: Lang = isLang(body?.lang) ? body.lang : "en";
  const history: Msg[] = Array.isArray(body?.messages)
    ? body.messages
        .filter((m: Msg) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string")
        .slice(-10)
        .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, 1500) }))
    : [];
  const last = history.at(-1);
  if (!last || last.role !== "user") return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (limited("chat", req, 30, 10 * 60_000)) {
    return NextResponse.json({ reply: lang === "hi" ? "बहुत सारे संदेश। कृपया कुछ मिनट बाद फिर पूछें।" : "Too many messages — please try again in a few minutes.", source: "limit" });
  }

  const ai = await gemini({
    system: SYSTEM(lang),
    contents: history.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    temperature: 0.5,
    maxTokens: 1500,
    timeoutMs: 40_000,
    tier: "fast",
  });
  if (ai) return NextResponse.json({ reply: ai.text, source: "ai" });
  const faq = await faqFallback(last.content, lang).catch(() => null);
  return NextResponse.json({ reply: faq ?? builtinAnswer(last.content, lang), source: faq ? "faq" : "builtin" });
}
