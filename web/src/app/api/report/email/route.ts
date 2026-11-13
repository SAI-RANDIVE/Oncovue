import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { DICTS, isLang } from "@/lib/i18n";
import { mailEnabled, reportEmail, sendMail } from "@/lib/mailer";
import { limited } from "@/lib/ratelimit";

export const runtime = "nodejs";
const MAX_PDF = 8 * 1024 * 1024;

/** Emails the PDF (rendered in the user's browser) to the signed-in user's own address. */
export async function POST(req: Request) {
  if (!mailEnabled()) return NextResponse.json({ error: "email_disabled" }, { status: 503 });
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (limited("email", req, 10, 60 * 60_000, user.id)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const form = await req.formData().catch(() => null);
  const scanId = String(form?.get("scanId") ?? "");
  const lang = isLang(form?.get("lang")) ? (form!.get("lang") as "en" | "hi") : "en";
  const pdf = form?.get("pdf");
  if (!/^[0-9a-f-]{36}$/i.test(scanId) || !(pdf instanceof Blob) || pdf.size === 0 || pdf.size > MAX_PDF || pdf.type !== "application/pdf") {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const bytes = Buffer.from(await pdf.arrayBuffer());
  if (bytes.subarray(0, 5).toString() !== "%PDF-") return NextResponse.json({ error: "bad_request" }, { status: 400 });

  // RLS: only returns the scan if it belongs to this user
  const { data: scan } = await supabase.from("scans").select("id, user_id, risk_level, created_at").eq("id", scanId).maybeSingle();
  if (!scan || scan.user_id !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();

  const t = DICTS[lang];
  const lv = scan.risk_level as "low" | "moderate" | "high";
  const d = new Date(scan.created_at);
  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const mail = reportEmail({
    name: profile?.full_name || user.email.split("@")[0],
    level: t.result.level[lv], levelText: t.result.levelText[lv], advice: t.result.advice[lv],
    date: d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }),
    link: `${site}/scans/${scan.id}`, lang,
  });
  try {
    await sendMail({
      to: user.email, ...mail,
      attachments: [{ filename: `Oncovue-report-${d.toISOString().slice(0, 10)}.pdf`, content: bytes, contentType: "application/pdf" }],
    });
  } catch (e) {
    console.error("mail", (e as Error).message);
    return NextResponse.json({ error: "send_failed" }, { status: 502 });
  }
  await supabase.from("scans").update({ emailed_at: new Date().toISOString() }).eq("id", scan.id);
  return NextResponse.json({ ok: true, to: user.email });
}
