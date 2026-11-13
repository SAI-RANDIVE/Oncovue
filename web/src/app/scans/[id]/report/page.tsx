"use client";
import { use, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { LogoMark } from "@/components/Header";
import { ScoreDial } from "@/components/ScoreDial";
import { Answers, RiskFactorList, Suggestions } from "@/components/ScanDetails";
import { Markdown } from "@/components/Markdown";
import { fmtDate, loadScan } from "@/lib/scans";

type Loaded = Awaited<ReturnType<typeof loadScan>>;

/** Fetch a signed storage URL into a data: URL so the PDF renderer can draw it without CORS taint. */
async function toDataUrl(url: string | null) {
  if (!url) return null;
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(blob); });
  } catch {
    return url;
  }
}

/**
 * A4 report. "Download PDF" renders the sheet to a real PDF file in the browser (html2canvas-pro + jsPDF);
 * rasterising keeps Hindi (Devanagari) text perfectly shaped. "Print" is kept as an alternative.
 */
export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, lang, profile, user } = useApp();
  const [data, setData] = useState<Loaded | undefined>(undefined);
  const [imgs, setImgs] = useState<{ photo: string | null; heat: string | null }>({ photo: null, heat: null });
  const [busy, setBusy] = useState(false);
  const [mail, setMail] = useState<{ state: "idle" | "sending" | "sent" | "error"; to?: string }>({ state: "idle" });
  const sheet = useRef<HTMLElement>(null);
  const autoRan = useRef(false);

  useEffect(() => {
    loadScan(id).then(async (d) => {
      setData(d);
      if (d) setImgs({ photo: await toDataUrl(d.imageUrl), heat: await toDataUrl(d.heatmapUrl) });
    });
  }, [id]);

  /** Render the sheet into an A4 PDF (rasterised so Hindi text stays perfectly shaped). */
  async function buildPdf() {
    if (!sheet.current || !data) return null;
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
    const canvas = await html2canvas(sheet.current, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
    const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
    const pageW = 210, pageH = 297, margin = 10;
    const w = pageW - margin * 2;
    const pxPerMm = canvas.width / w;
    const sliceH = Math.floor((pageH - margin * 2) * pxPerMm);
    // page breaks only between blocks (never through a card or a line of text)
    const top = sheet.current.getBoundingClientRect().top;
    const k = canvas.height / sheet.current.getBoundingClientRect().height;
    const cuts = [...sheet.current.querySelectorAll(".rep-verdict, .rep-imgs, .sugg h3, .sugg li, .grid-2, .answers > div, .rep-ai, .rep-disc")]
      .map((el) => Math.round((el.getBoundingClientRect().top - top - 8) * k)).filter((v) => v > 0).sort((a, b) => a - b);
    for (let y = 0, page = 0; y < canvas.height; page++) {
      const limit = y + sliceH;
      const fits = cuts.filter((c) => c > y + sliceH * 0.4 && c <= limit);
      const end = limit >= canvas.height ? canvas.height : fits.length ? fits[fits.length - 1] : limit;
      const part = document.createElement("canvas");
      part.width = canvas.width;
      part.height = end - y;
      part.getContext("2d")!.drawImage(canvas, 0, y, canvas.width, part.height, 0, 0, canvas.width, part.height);
      if (page > 0) pdf.addPage();
      pdf.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, w, part.height / pxPerMm);
      y = end;
    }
    const d = new Date(data.scan.created_at);
    return { pdf, name: `Oncovue-report-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.pdf` };
  }

  async function downloadPdf() {
    setBusy(true);
    try {
      const out = await buildPdf();
      out?.pdf.save(out.name);
    } finally {
      setBusy(false);
    }
  }

  async function emailPdf() {
    if (!data || data.scan.user_id === "guest") return { ok: false };
    setMail({ state: "sending" });
    try {
      const out = await buildPdf();
      if (!out) throw new Error("render");
      const fd = new FormData();
      fd.append("scanId", data.scan.id);
      fd.append("lang", lang);
      fd.append("pdf", new File([out.pdf.output("blob")], out.name, { type: "application/pdf" }));
      const r = await fetch("/api/report/email", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "send");
      setMail({ state: "sent", to: j.to });
      return { ok: true, to: j.to as string };
    } catch {
      setMail({ state: "error" });
      return { ok: false };
    }
  }

  // Embedded (hidden iframe) mode used by the result page: ?auto=email builds the PDF and emails it once.
  useEffect(() => {
    if (autoRan.current || !data || !imgs.photo || !user) return;
    if (new URLSearchParams(location.search).get("auto") !== "email") return;
    autoRan.current = true;
    const t0 = setTimeout(async () => {
      const r = await emailPdf();
      window.parent?.postMessage({ type: "oncovue-email", ok: r.ok, to: r.to, id: data.scan.id }, location.origin);
    }, 600); // let fonts and images settle
    return () => clearTimeout(t0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when everything is loaded
  }, [data, imgs.photo, user]);

  if (data === undefined) return <div className="wrap" style={{ padding: 48 }}><span className="spin" /></div>;
  if (data === null) return <div className="wrap" style={{ padding: 48 }}><div className="alert alert-error">{t.common.error}</div></div>;
  const { scan } = data;
  const lv = scan.risk_level;

  return (
    <div className="wrap report" style={{ paddingTop: 32, paddingBottom: 32, maxWidth: 900 }}>
      <div className="row no-print" style={{ justifyContent: "flex-end", marginBottom: 16 }}>
        <button className="btn btn-ghost" onClick={() => window.print()}>{t.report.print}</button>
        {scan.user_id !== "guest" && (
          <button className="btn btn-ghost" onClick={emailPdf} disabled={mail.state === "sending" || !imgs.photo}>
            {mail.state === "sending" ? <><span className="spin" /> {t.report.emailing}</> : t.report.email}
          </button>
        )}
        <button className="btn btn-white" onClick={downloadPdf} disabled={busy || !imgs.photo}>
          {busy ? <><span className="spin" /> {t.result.preparing}</> : t.result.downloadPdf}
        </button>
      </div>
      {mail.state === "sent" && <div className="alert alert-ok no-print" role="status" style={{ marginBottom: 16 }}>{t.report.emailed} {mail.to}</div>}
      {mail.state === "error" && <div className="alert alert-error no-print" role="status" style={{ marginBottom: 16 }}>{t.report.emailFail}</div>}

      <article className="sheet report-light" ref={sheet}>
        <header className="rep-head">
          <div className="logo"><LogoMark color="#111111" /><span>{t.brand}</span></div>
          <div style={{ textAlign: "right" }}>
            <div className="h3">{t.report.title}</div>
            <div className="small muted">{t.report.generated}: {fmtDate(new Date().toISOString(), lang)}</div>
          </div>
        </header>
        <div className="rep-bar" />
        <table className="meta">
          <tbody>
            <tr><th>{t.report.patient}</th><td>{profile?.full_name || user?.email || (scan.user_id === "guest" ? "Guest (demo)" : "")}</td><th>{t.result.date}</th><td>{fmtDate(scan.created_at, lang)}</td></tr>
            <tr><th>{t.report.ref}</th><td colSpan={3} style={{ fontFamily: "monospace", fontSize: ".85rem" }}>{scan.id}</td></tr>
          </tbody>
        </table>

        <section className={`rep-verdict level-${lv}`}>
          <div>
            <span className="badge">{t.result.level[lv]}</span>
            <p style={{ margin: "10px 0 6px", fontWeight: 500 }}>{t.result.levelText[lv]}</p>
            <p style={{ margin: 0 }}>{t.result.advice[lv]}</p>
          </div>
          <div style={{ textAlign: "center" }}><ScoreDial value={scan.probability} level={lv} size={130} /><div className="small muted">{t.result.score}</div></div>
        </section>

        <div className="rep-imgs">
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {imgs.photo ? <img src={imgs.photo} alt="" /> : <div className="ph" />}
            <figcaption>{t.result.original}</figcaption>
          </figure>
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {imgs.heat ? <img src={imgs.heat} alt="" /> : <div className="ph" />}
            <figcaption>{t.result.heatmap}</figcaption>
          </figure>
        </div>

        <Suggestions scan={scan} />

        <div className="grid-2" style={{ gap: 28 }}>
          <RiskFactorList scan={scan} />
          <div><h3 className="h3" style={{ marginBottom: 6 }}>{t.result.answers}</h3><Answers scan={scan} /></div>
        </div>

        {scan.ai_notes?.[lang] && (
          <section className="rep-ai">
            <h3 className="h3" style={{ margin: "0 0 6px" }}>{t.ai.title}</h3>
            <Markdown text={scan.ai_notes[lang]!} />
            <p className="small muted" style={{ margin: "6px 0 0" }}>{t.ai.note}</p>
          </section>
        )}

        <p className="rep-disc">{t.disclaimer.long}</p>
        <p className="small muted" style={{ margin: 0 }}>{t.result.scoreHelp} · Model: {scan.model_version}</p>
      </article>
      <style>{`
        .report-light { --bg:#fff; --box:#fff; --box-2:#f3f3f3; --heading:#111; --text:#222; --nav:#444; --subtitle:#555; --muted-c:#666; --muted:#666; --ink:#111; --ink-2:#444; --line:#e2e2e2; --hairline:#e2e2e2; --hairline-2:#cfcfcf; --chip-fill:#fafafa; --low:#2f7a3e; --mod:#9a6400; --high:#b0362a; --low-soft:#e7f3e7; --mod-soft:#fbf0d3; --high-soft:#f8e1dd;
          background: #fff; color: #222; border-radius: 14px; padding: 36px 40px; display: grid; gap: 22px; }
        .report-light h1, .report-light h2, .report-light h3 { color: #111; }
        .report-light .alert-warn { color: #5c3d00; background: #fbf0d3; border-color: #e6c66f; }
        .report-light .logo { color: #111; }
        .rep-head { display: flex; justify-content: space-between; align-items: center; }
        .rep-bar { height: 3px; border-radius: 3px; background: var(--grad-solid); margin-top: -10px; }
        .meta { width: 100%; border-collapse: collapse; font-size: .92rem; }
        .meta th { text-align: left; color: #666; font-weight: 500; padding: 6px 10px 6px 0; width: 1%; white-space: nowrap; }
        .meta td { padding: 6px 16px 6px 0; }
        .rep-verdict { display: flex; justify-content: space-between; gap: 20px; align-items: center; padding: 18px; border-radius: 12px; background: var(--lv-soft); border-left: 5px solid var(--lv); }
        .rep-imgs { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .rep-imgs figure { margin: 0; }
        .rep-imgs img, .rep-imgs .ph { width: 100%; height: 230px; object-fit: contain; background: #111; border-radius: 8px; }
        .rep-imgs figcaption { font-size: .82rem; color: #666; margin-top: 6px; }
        .rep-ai { border: 1px solid #e2e2e2; border-radius: 12px; padding: 16px 18px; font-size: .93rem; }
        .rep-ai p { margin: 0 0 .5em; } .rep-ai ul { margin: 0 0 .5em; padding-left: 1.2em; list-style: disc; }
        .rep-disc { margin: 0; font-size: .85rem; border-top: 1px solid #e2e2e2; padding-top: 14px; color: #444; }
        @media (max-width: 640px) { .report-light { padding: 20px; } .rep-imgs { grid-template-columns: 1fr; } }
        @media print {
          .report { padding: 0 !important; max-width: none !important; }
          .report-light { padding: 0; }
          .rep-verdict, .badge, .rep-imgs img, .rep-bar, .sugg li::before { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
    </div>
  );
}
