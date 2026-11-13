import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { gemini, geminiEnabled } from "@/lib/gemini";
import { topicById, type Article } from "@/lib/articles";
import { isLang, type Lang } from "@/lib/i18n";
import { limited } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = (lang: Lang, grounded: boolean) => `You write short, accurate health explainers for the Oncovue website (an educational oral-cancer screening app for India).
Audience: ordinary people and families in India, reading on a phone. Plain words; explain any medical term in brackets.
${grounded
  ? "Use Google Search and base every factual claim, number, price and date on what you find. Prefer government (MoHFW, ICMR, NHA/PM-JAY), WHO/IARC, Tata Memorial and peer-reviewed sources. Mention the year next to every number or price."
  : "You have no live search right now: do NOT give specific prices, statistics or dates, and do not invent news. Explain the topic in general, durable terms."}
Never give a diagnosis or personal medical advice; encourage seeing a dentist/doctor. Never recommend specific prescription drugs or doses.
If the requested topic is not about health, medicine, cancer, oral health or healthcare costs/access, reply exactly: OFFTOPIC
Output format, exactly:
TITLE: <headline, max 12 words>
SUMMARY: <one sentence, max 30 words>
---
<article body in Markdown, 350-600 words, using ## subheadings, short paragraphs, bullet lists, and a table where it helps. Do not include a sources list; it is added automatically. End with a one-line reminder that this is general information, not medical advice.>
Write everything in ${lang === "hi" ? "Hindi (Devanagari script); keep medicine names, scheme names and numbers in their usual form" : "English"}.`;

function parse(text: string): Omit<Article, "sources" | "grounded" | "generatedAt"> | "offtopic" | null {
  if (/^\s*OFFTOPIC\b/.test(text)) return "offtopic";
  const title = text.match(/^\s*TITLE:\s*(.+)$/m)?.[1]?.trim();
  const summary = text.match(/^\s*SUMMARY:\s*(.+)$/m)?.[1]?.trim() ?? "";
  const cut = text.search(/^-{3,}\s*$/m);
  const body = (cut >= 0 ? text.slice(cut).replace(/^-{3,}\s*/, "") : text.replace(/^\s*(TITLE|SUMMARY):.*$/gm, "")).trim();
  if (!title || body.length < 200) return null;
  return { title: title.replace(/^[#*\s]+|[*\s]+$/g, ""), summary, body };
}

async function generate(brief: string, lang: Lang): Promise<Article> {
  const now = new Date().toISOString().slice(0, 10);
  const ask = (grounded: boolean) => gemini({
    system: SYSTEM(lang, grounded),
    contents: [{ role: "user", parts: [{ text: `Today is ${now}. Write the article about: ${brief}` }] }],
    search: grounded, temperature: 0.4, maxTokens: 4000, timeoutMs: 55_000, tier: "smart",
  });
  let grounded = true;
  let r = await ask(true);
  if (!r) { grounded = false; r = await ask(false); } // search quota exhausted → general explainer without numbers
  if (!r) throw new Error("unavailable");
  let a = parse(r.text);
  if (!a && grounded) { grounded = false; const r2 = await ask(false); a = r2 ? parse(r2.text) : null; if (r2) r = r2; }
  if (a === "offtopic") throw new Error("offtopic");
  if (!a) throw new Error("unavailable");
  return { ...a, sources: r.sources.slice(0, 10), grounded: grounded && r.sources.length > 0, generatedAt: new Date().toISOString() };
}

// Cached per (topic, language) for 12 h, so the free Gemini quota is spent once per article, not per visitor.
// Failures throw, so they are never cached.
const cachedTopic = unstable_cache(async (id: string, lang: Lang) => generate(topicById(id)!.brief, lang), ["article-v1"], { revalidate: 60 * 60 * 12, tags: ["articles"] });
const cachedCustom = unstable_cache(async (q: string, lang: Lang) => generate(q, lang), ["article-custom-v1"], { revalidate: 60 * 60 * 24, tags: ["articles"] });

export async function GET(req: Request) {
  if (!geminiEnabled()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const url = new URL(req.url);
  const lang: Lang = isLang(url.searchParams.get("lang")) ? (url.searchParams.get("lang") as Lang) : "en";
  const topic = url.searchParams.get("topic") ?? "";
  const q = (url.searchParams.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  try {
    if (topic) {
      if (!topicById(topic)) return NextResponse.json({ error: "not_found" }, { status: 404 });
      if (limited("articles", req, 40, 60 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
      return NextResponse.json(await cachedTopic(topic, lang));
    }
    if (q.length < 4) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    if (limited("articles-custom", req, 6, 60 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    return NextResponse.json(await cachedCustom(q.toLowerCase(), lang));
  } catch (e) {
    const m = (e as Error).message;
    return NextResponse.json({ error: m === "offtopic" ? "offtopic" : "unavailable" }, { status: m === "offtopic" ? 422 : 503 });
  }
}
