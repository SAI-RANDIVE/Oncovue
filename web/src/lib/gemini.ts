import "server-only";

export type GPart = { text: string } | { inline_data: { mime_type: string; data: string } };
export type GContent = { role: "user" | "model"; parts: GPart[] };
export type GSource = { title: string; uri: string };
export type GResult = { text: string; sources: GSource[]; model: string };

type Opts = {
  system?: string;
  contents: GContent[];
  temperature?: number;
  maxTokens?: number;
  /** ground the answer in Google Search results (returns sources) */
  search?: boolean;
  json?: boolean;
  timeoutMs?: number;
  /** "fast" = low-latency model (chat), "smart" = stronger model (vision, articles) */
  tier?: "fast" | "smart";
  /** reasoning effort for Gemini 3 models (default "low": much faster, fine for writing tasks) */
  think?: "low" | "high";
};

// Google retires model names over time; try the configured one first, then fallbacks.
function models(tier: "fast" | "smart"): string[] {
  const fast = process.env.GEMINI_MODEL_FAST || "gemini-3.5-flash-lite";
  const smart = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const list = tier === "fast" ? [fast, smart, "gemini-flash-lite-latest"] : [smart, fast, "gemini-flash-latest"];
  return [...new Set(list)];
}

export const geminiEnabled = () => !!process.env.GEMINI_API_KEY;

export async function gemini(o: Opts): Promise<GResult | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const deadline = Date.now() + (o.timeoutMs ?? 45_000);
  for (const model of models(o.tier ?? "smart")) {
    const left = deadline - Date.now();
    if (left < 3_000) break;
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
          contents: o.contents,
          ...(o.search ? { tools: [{ google_search: {} }] } : {}),
          generationConfig: {
            temperature: o.temperature ?? 0.5,
            maxOutputTokens: o.maxTokens ?? 1200,
            ...(o.json && !o.search ? { responseMimeType: "application/json" } : {}),
            ...(/^gemini-3/.test(model) ? { thinkingConfig: { thinkingLevel: o.think ?? "low" } } : {}),
          },
          safetySettings: [
            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
            { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_LOW_AND_ABOVE" },
          ],
        }),
        signal: AbortSignal.timeout(Math.min(left, o.tier === "fast" ? 15_000 : 40_000)), // a hung model must not eat the fallbacks' time
        cache: "no-store",
      });
      if (!res.ok) {
        console.error("gemini", model, res.status, (await res.text()).slice(0, 300));
        if ([400, 401, 403].includes(res.status)) return null; // bad key / request: other models won't help
        continue; // 404 retired model, 429 quota, 5xx: try the next model
      }
      const data = await res.json();
      const cand = data?.candidates?.[0];
      const text: string = (cand?.content?.parts ?? []).map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("").trim();
      if (!text) continue;
      const sources: GSource[] = [];
      for (const c of cand?.groundingMetadata?.groundingChunks ?? []) {
        const uri = c?.web?.uri, title = c?.web?.title;
        if (uri && !sources.some((s) => s.uri === uri)) sources.push({ uri, title: title || new URL(uri).hostname });
      }
      return { text, sources, model };
    } catch (e) {
      console.error("gemini", model, (e as Error).message);
    }
  }
  return null;
}

/** Pull the first JSON value out of a model reply (handles ```json fences). */
export function parseJson<T>(text: string): T | null {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (m ? m[1] : text).trim();
  const start = raw.search(/[[{]/);
  if (start < 0) return null;
  for (let end = raw.length; end > start; end--) {
    const ch = raw[end - 1];
    if (ch !== "}" && ch !== "]") continue;
    try { return JSON.parse(raw.slice(start, end)) as T; } catch { /* keep shrinking */ }
  }
  return null;
}
