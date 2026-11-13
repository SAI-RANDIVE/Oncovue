"use client";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Disclaimer } from "@/components/Footer";
import { ScoreDial } from "@/components/ScoreDial";
import { Answers, RiskFactorList, Suggestions } from "@/components/ScanDetails";
import { fmtDate, loadScan } from "@/lib/scans";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Markdown } from "@/components/Markdown";

type Loaded = Awaited<ReturnType<typeof loadScan>>;

export default function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, lang, user, profile } = useApp();
  const router = useRouter();
  const [data, setData] = useState<Loaded | undefined>(undefined);
  const [view, setView] = useState<"photo" | "heatmap">("heatmap");
  const [ai, setAi] = useState<{ state: "idle" | "busy" | "done" | "error"; text?: string }>({ state: "idle" });
  const [mail, setMail] = useState<{ state: "idle" | "sending" | "sent" | "error"; to?: string }>({ state: "idle" });
  const autoMail = useRef(false);

  // The PDF is rendered by the report page; load it in a hidden frame and let it email itself.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== "oncovue-email" || e.data.id !== id) return;
      setMail(e.data.ok ? { state: "sent", to: e.data.to } : { state: "error" });
    };
    addEventListener("message", onMsg);
    return () => removeEventListener("message", onMsg);
  }, [id]);

  // Opt-in: email new reports automatically (once, within an hour of the scan).
  useEffect(() => {
    const s = data?.scan;
    if (!s || autoMail.current || !user || !profile?.email_reports || s.user_id !== user.id || s.emailed_at) return;
    if (Date.now() - new Date(s.created_at).getTime() > 60 * 60_000) return;
    autoMail.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot trigger once profile + scan have loaded
    setMail({ state: "sending" });
  }, [data, user, profile]);

  useEffect(() => {
    loadScan(id).then((d) => {
      setData(d);
      if (d?.scan.risk_level === "low") setView("photo"); // nothing suspicious to highlight
    });
  }, [id]);

  if (data === undefined) return <div className="wrap" style={{ padding: 48 }}><span className="spin" /></div>;
  if (data === null) return <div className="wrap" style={{ padding: 48 }}><div className="alert alert-error">{t.common.error}</div></div>;
  const { scan, imageUrl, heatmapUrl } = data;
  const lv = scan.risk_level;
  const isGuest = scan.user_id === "guest";
  const aiText = ai.text ?? scan.ai_notes?.[lang];

  async function explain() {
    setAi({ state: "busy" });
    try {
      const r = await fetch("/api/explain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scanId: scan.id, lang }) });
      const j = await r.json();
      if (!r.ok || !j.text) throw new Error(j.error);
      setAi({ state: "done", text: j.text });
    } catch {
      setAi({ state: "error" });
    }
  }

  async function remove() {
    if (!confirm(t.result.deleteConfirm)) return;
    if (scan.user_id === "guest") { sessionStorage.removeItem("oncovue-guest"); router.push("/scan"); return; }
    const sb = supabaseBrowser();
    await sb.storage.from("scans").remove([scan.image_path, scan.heatmap_path].filter(Boolean) as string[]);
    await sb.from("scans").delete().eq("id", scan.id);
    router.push("/scans");
  }

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
      <p className="small muted" style={{ margin: 0 }}>{t.result.date}: {fmtDate(scan.created_at, lang)}</p>
      <h1 className="display h2" style={{ fontSize: "2.4rem", margin: "6px 0 28px" }}>{t.result.title}</h1>

      <div className="result-grid">
        <section className={`card verdict level-${lv} fade-in`}>
          <div className="verdict-top">
            <div>
              <span className="badge">{t.result.level[lv]}</span>
              <p className="verdict-text">{t.result.levelText[lv]}</p>
            </div>
            <div style={{ textAlign: "center" }}>
              <ScoreDial value={scan.probability} level={lv} size={150} />
              <div className="small muted">{t.result.score}</div>
            </div>
          </div>
          <div className="advice"><strong>→</strong> <span>{t.result.advice[lv]}</span></div>
          <p className="small muted" style={{ margin: "14px 0 0" }}>{t.result.scoreHelp}</p>
          <div className="row no-print" style={{ marginTop: 22 }}>
            <Link className="btn btn-primary" href={`/scans/${scan.id}/report`}>{t.result.download}</Link>
            {!isGuest && (
              <button className="btn btn-ghost" onClick={() => setMail({ state: "sending" })} disabled={mail.state === "sending"}>
                {mail.state === "sending" ? <><span className="spin" /> {t.report.emailing}</> : t.report.email}
              </button>
            )}
            <Link className="btn btn-ghost" href="/clinics">{t.result.findClinic}</Link>
          </div>
          {mail.state === "sent" && <div className="alert alert-ok" role="status" style={{ marginTop: 14 }}>{t.report.emailed} {mail.to}</div>}
          {mail.state === "error" && <div className="alert alert-error" role="status" style={{ marginTop: 14 }}>{t.report.emailFail}</div>}
          {mail.state === "sending" && (
            <iframe src={`/scans/${scan.id}/report?auto=email`} title="" aria-hidden="true" tabIndex={-1}
              style={{ position: "fixed", left: -10000, top: 0, width: 900, height: 1400, border: 0, opacity: 0, pointerEvents: "none" }} />
          )}
        </section>

        <section className="card fade-in" style={{ overflow: "hidden" }}>
          <div className="seg no-print" role="tablist">
            <button role="tab" aria-selected={view === "heatmap"} onClick={() => setView("heatmap")}>{t.result.heatmap}</button>
            <button role="tab" aria-selected={view === "photo"} onClick={() => setView("photo")}>{t.result.original}</button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={(view === "heatmap" ? heatmapUrl : imageUrl) ?? ""} alt={view === "heatmap" ? t.result.heatmap : t.result.original} className="scan-img" />
          {view === "heatmap" && <p className="small muted" style={{ margin: 0, padding: "12px 16px" }}>{t.result.heatmapHelp}</p>}
        </section>
      </div>

      {!isGuest && (
        <section className="card pad ai-panel" style={{ marginTop: 20 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3 className="h3" style={{ margin: 0 }}>{t.ai.title}</h3>
            <span className="tag">Gemini · beta</span>
          </div>
          {aiText ? (
            <Markdown text={aiText} className="ai-text" />
          ) : (
            <div style={{ marginTop: 12 }}>
              <p className="small muted" style={{ margin: "0 0 12px" }}>{t.ai.consent}</p>
              <button className="btn btn-ghost" onClick={explain} disabled={ai.state === "busy"}>
                {ai.state === "busy" ? <><span className="spin" /> {t.ai.working}</> : t.ai.button}
              </button>
              {ai.state === "error" && <div className="alert alert-error" style={{ marginTop: 12 }}>{t.ai.fail}</div>}
            </div>
          )}
          <p className="small muted" style={{ margin: "12px 0 0" }}>{t.ai.note}</p>
        </section>
      )}

      <section className="card pad" style={{ marginTop: 20 }}><Suggestions scan={scan} /></section>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="card pad"><RiskFactorList scan={scan} /></section>
        <section className="card pad"><h3 className="h3" style={{ marginBottom: 8 }}>{t.result.answers}</h3><Answers scan={scan} /></section>
      </div>

      <div style={{ marginTop: 20 }}><Disclaimer /></div>
      <div className="row" style={{ marginTop: 20, justifyContent: "space-between" }}>
        <Link href="/scan" className="btn btn-ghost">{t.result.newScan}</Link>
        <button className="btn btn-danger btn-sm" onClick={remove}>{t.result.delete}</button>
      </div>

      <style>{`
        .result-grid { display: grid; grid-template-columns: 1.1fr .9fr; gap: 20px; align-items: start; }
        .verdict { padding: 28px; border-top: 5px solid var(--lv); }
        .verdict-top { display: flex; gap: 20px; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; }
        .verdict-text { font-family: var(--f-display); color: var(--heading); font-size: 1.45rem; line-height: 1.3; margin: 14px 0 0; max-width: 20em; }
        .advice { margin-top: 22px; display: flex; gap: 10px; background: var(--lv-soft); padding: 14px 16px; border-radius: 12px; }
        .advice strong { color: var(--lv); }
        .seg { display: flex; border-bottom: 1px solid var(--line); }
        .seg button { flex: 1; font: inherit; font-size: .9rem; padding: 12px; border: 0; background: #0e0e0e; cursor: pointer; color: var(--muted); }
        .seg button[aria-selected="true"] { background: var(--card); color: var(--ink); font-weight: 600; box-shadow: inset 0 -2px 0 var(--yellow); }
        .scan-img { width: 100%; max-height: 460px; object-fit: contain; background: #111; min-height: 200px; }
        @media (max-width: 860px) { .result-grid { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
