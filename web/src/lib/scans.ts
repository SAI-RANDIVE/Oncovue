"use client";
import { supabaseBrowser } from "./supabase/client";
import type { Questionnaire, RiskLevel } from "./risk";

export type Scan = {
  id: string;
  user_id: string;
  image_path: string;
  heatmap_path: string | null;
  risk_level: RiskLevel;
  probability: number;
  questionnaire: Questionnaire;
  risk_factor_count: number;
  model_version: string | null;
  created_at: string;
  ai_notes?: Partial<Record<"en" | "hi", string>> | null;
  emailed_at?: string | null;
};

export async function loadScan(id: string) {
  if (id === "guest") {
    try {
      const g = JSON.parse(sessionStorage.getItem("oncovue-guest") ?? "null");
      if (!g) return null;
      const scan: Scan = { id: "guest-demo", user_id: "guest", image_path: "", heatmap_path: null, risk_level: g.risk_level, probability: g.probability,
        questionnaire: g.questionnaire, risk_factor_count: g.risk_factor_count, model_version: g.model_version, created_at: g.created_at };
      return { scan, imageUrl: g.photo as string, heatmapUrl: g.heatmap as string };
    } catch {
      return null;
    }
  }
  const supabase = supabaseBrowser();
  const { data, error } = await supabase.from("scans").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  const scan = data as Scan;
  const paths = [scan.image_path, scan.heatmap_path].filter(Boolean) as string[];
  const { data: signed } = await supabase.storage.from("scans").createSignedUrls(paths, 60 * 30);
  const url = (p: string | null) => signed?.find((s) => s.path === p)?.signedUrl ?? null;
  return { scan, imageUrl: url(scan.image_path), heatmapUrl: url(scan.heatmap_path) };
}

export function fmtDate(iso: string, lang: string) {
  return new Date(iso).toLocaleString(lang === "en" ? "en-IN" : `${lang}-IN`, { dateStyle: "medium", timeStyle: "short" });
}
