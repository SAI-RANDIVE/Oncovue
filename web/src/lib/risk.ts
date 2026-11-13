export const LOCATIONS = ["tongue", "cheek", "gums", "lips", "palate", "floor", "other"] as const;
export const SYMPTOMS = ["ulcer", "white", "red", "lump", "pain", "bleeding", "swallow", "numb", "teeth", "none"] as const;
export const DURATIONS = ["lt1w", "w1_2", "w2_4", "gt4w", "unsure"] as const;
export const HABITS = ["tobacco", "smoke", "areca", "alcohol", "none"] as const;

export type Questionnaire = {
  location: (typeof LOCATIONS)[number][];
  symptoms: (typeof SYMPTOMS)[number][];
  duration: (typeof DURATIONS)[number] | null;
  habits: (typeof HABITS)[number][];
};

export type RiskLevel = "low" | "moderate" | "high";

const pick = <T extends string>(v: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is T => allowed.includes(x as T)))] : [];

/** Validate untrusted questionnaire JSON coming from the browser. */
export function sanitizeQuestionnaire(raw: unknown): Questionnaire {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const duration = DURATIONS.includes(o.duration as never) ? (o.duration as Questionnaire["duration"]) : null;
  return { location: pick(o.location, LOCATIONS), symptoms: pick(o.symptoms, SYMPTOMS), duration, habits: pick(o.habits, HABITS) };
}

const RED_FLAG_SYMPTOMS = ["ulcer", "white", "red", "lump", "swallow", "numb"] as const;

/** Clinical warning signs reported in the questionnaire (independent of the image model). */
export function riskFactors(q: Questionnaire): string[] {
  const out: string[] = [];
  q.habits.filter((h) => h !== "none").forEach((h) => out.push(`hab.${h}`));
  if (q.duration === "w2_4" || q.duration === "gt4w") out.push(`dur.${q.duration}`);
  q.symptoms.filter((s) => (RED_FLAG_SYMPTOMS as readonly string[]).includes(s)).forEach((s) => out.push(`sym.${s}`));
  return out;
}

/** Long-lasting lesion + any other red flag => recommend a check-up even if the image looks low risk. */
export function needsCheckup(q: Questionnaire): boolean {
  const longLasting = q.duration === "w2_4" || q.duration === "gt4w";
  return longLasting && (q.symptoms.some((s) => s !== "none" && s !== "pain") || q.habits.some((h) => h !== "none"));
}

export const SUGGESTION_KEYS = ["specialist", "dentist_soon", "monitor", "urgent", "tobacco", "smoke", "alcohol", "pain", "long", "hygiene", "selfexam"] as const;
export type SuggestionKey = (typeof SUGGESTION_KEYS)[number];

/** Personalised next steps from the image result + questionnaire answers (ordered by priority). */
export function suggestions(q: Questionnaire, level: RiskLevel): SuggestionKey[] {
  const out: SuggestionKey[] = [];
  if (q.symptoms.includes("swallow") || q.symptoms.includes("bleeding") || q.symptoms.includes("numb")) out.push("urgent");
  out.push(level === "high" ? "specialist" : level === "moderate" ? "dentist_soon" : "monitor");
  if (level === "low" && (q.duration === "w2_4" || q.duration === "gt4w")) out.push("long");
  if (q.habits.includes("tobacco") || q.habits.includes("areca")) out.push("tobacco");
  if (q.habits.includes("smoke")) out.push("smoke");
  if (q.habits.includes("alcohol")) out.push("alcohol");
  if (q.symptoms.includes("pain") || q.symptoms.includes("ulcer")) out.push("pain");
  out.push("hygiene", "selfexam");
  return [...new Set(out)];
}
