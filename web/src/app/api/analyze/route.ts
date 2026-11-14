import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { riskFactors, sanitizeQuestionnaire } from "@/lib/risk";

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const HOURLY_LIMIT = 20;

type MlResponse =
  | { status: "rejected"; reason: string }
  | { status: "ok"; probability: number; risk_level: "low" | "moderate" | "high"; quality: unknown; heatmap_jpeg_base64: string; model_version: string };

export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  const guest = !user && process.env.GUEST_MODE === "1";
  if (!user && !guest) return NextResponse.json({ status: "error", reason: "unauthorized" }, { status: 401 });

  if (user) {
    // simple abuse protection: max N scans per hour per user
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await supabase.from("scans").select("id", { count: "exact", head: true }).gte("created_at", since);
    if ((count ?? 0) >= HOURLY_LIMIT) return NextResponse.json({ status: "rejected", reason: "rate_limited" }, { status: 429 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  if (!(file instanceof File)) return NextResponse.json({ status: "rejected", reason: "unsupported_type" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ status: "rejected", reason: "file_too_large" }, { status: 413 });
  if (file.type && !TYPES.has(file.type)) return NextResponse.json({ status: "rejected", reason: "unsupported_type" }, { status: 415 });

  let questionnaire;
  try {
    questionnaire = sanitizeQuestionnaire(JSON.parse(String(form!.get("questionnaire") ?? "{}")));
  } catch {
    questionnaire = sanitizeQuestionnaire({});
  }

  // 1) send to the model service FIRST — nothing is stored unless the image passes every safety/quality gate
  const bytes = Buffer.from(await file.arrayBuffer());
  const mlForm = new FormData();
  mlForm.append("image", new Blob([bytes], { type: file.type || "application/octet-stream" }), "upload");
  let ml: MlResponse;
  if (!process.env.ML_API_URL) console.error("ML_API_URL is not set (locally: http://127.0.0.1:8000; on Vercel it comes from the service binding)");
  try {
    const res = await fetch(new URL("analyze", (process.env.ML_API_URL ?? "").replace(/\/?$/, "/")), { // works with or without a trailing slash / path prefix
      method: "POST",
      headers: { "X-API-Key": process.env.ML_API_KEY ?? "" },
      body: mlForm,
      signal: AbortSignal.timeout(90_000), // free hosting may cold-start
    });
    if (!res.ok) throw new Error(`ml ${res.status}`);
    ml = (await res.json()) as MlResponse;
  } catch (e) {
    console.error("ML service error", e);
    return NextResponse.json({ status: "error", reason: "model_unavailable" }, { status: 502 });
  }
  if (ml.status !== "ok") return NextResponse.json({ status: "rejected", reason: ml.reason });

  // guest / demo mode: return the result to the browser only — nothing is stored on the server
  if (!user) {
    return NextResponse.json({
      status: "ok", guest: true,
      result: { probability: ml.probability, risk_level: ml.risk_level, model_version: ml.model_version, questionnaire,
                risk_factor_count: riskFactors(questionnaire).length, heatmap: `data:image/jpeg;base64,${ml.heatmap_jpeg_base64}` },
    });
  }

  // 2) store image + heatmap in the user's private folder, then the record
  const uid = user.id;
  const id = crypto.randomUUID();
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const imagePath = `${uid}/${id}.${ext}`;
  const heatmapPath = `${uid}/${id}_heatmap.jpg`;
  const bucket = supabase.storage.from("scans");
  const up1 = await bucket.upload(imagePath, bytes, { contentType: file.type || "image/jpeg", upsert: false });
  const up2 = await bucket.upload(heatmapPath, Buffer.from(ml.heatmap_jpeg_base64, "base64"), { contentType: "image/jpeg", upsert: false });
  if (up1.error || up2.error) {
    console.error("storage", up1.error ?? up2.error);
    return NextResponse.json({ status: "error", reason: "storage_failed" }, { status: 500 });
  }

  const { error } = await supabase.from("scans").insert({
    id,
    user_id: uid,
    image_path: imagePath,
    heatmap_path: heatmapPath,
    risk_level: ml.risk_level,
    probability: ml.probability,
    questionnaire,
    risk_factor_count: riskFactors(questionnaire).length,
    quality: ml.quality,
    model_version: ml.model_version,
  });
  if (error) {
    console.error("insert", error);
    await bucket.remove([imagePath, heatmapPath]);
    return NextResponse.json({ status: "error", reason: "db_failed" }, { status: 500 });
  }
  return NextResponse.json({ status: "ok", id });
}
