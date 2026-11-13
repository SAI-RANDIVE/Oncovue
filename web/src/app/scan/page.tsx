"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Disclaimer } from "@/components/Footer";
import { DURATIONS, HABITS, LOCATIONS, SYMPTOMS, type Questionnaire } from "@/lib/risk";

const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/** Downscale very large photos in the browser (faster upload on mobile data, strips EXIF/location metadata). */
async function prepareImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return { blob: file, width: 0, height: 0 };
  const max = 2048;
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.92));
  return { blob, width: bmp.width, height: bmp.height };
}

export default function ScanPage() {
  const { t } = useApp();
  const s = t.scan;
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [file, setFile] = useState<{ blob: Blob; url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [q, setQ] = useState<Questionnaire>({ location: [], symptoms: [], duration: null, habits: [] });
  const pickRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  async function onFile(f?: File | null) {
    setErr(null);
    if (!f) return;
    if (f.type && !ACCEPT.includes(f.type)) return setErr(s.localType);
    if (f.size > 10 * 1024 * 1024) return setErr(s.localSize);
    const { blob, width, height } = await prepareImage(f);
    if (width && Math.min(width, height) < 300) return setErr(s.localTooSmall);
    if (file) URL.revokeObjectURL(file.url);
    setFile({ blob, url: URL.createObjectURL(blob) });
  }

  const toggle = <K extends "location" | "symptoms" | "habits">(key: K, v: Questionnaire[K][number], exclusive?: string) => {
    setQ((prev) => {
      const cur = prev[key] as string[];
      let next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
      if (exclusive) next = v === exclusive ? (cur.includes(v) ? [] : [v]) : next.filter((x) => x !== exclusive);
      return { ...prev, [key]: next };
    });
  };

  async function analyse() {
    if (!file) return;
    setBusy(true); setErr(null);
    const fd = new FormData();
    fd.append("image", file.blob, "photo.jpg");
    fd.append("questionnaire", JSON.stringify(q));
    try {
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === "ok" && data.guest) {
        const photo = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(file.blob); });
        try { sessionStorage.setItem("oncovue-guest", JSON.stringify({ ...data.result, photo, created_at: new Date().toISOString() })); } catch {}
        router.push("/scans/guest");
        return;
      }
      if (data.status === "ok") {
        router.push(`/scans/${data.id}`);
        return;
      }
      const reason = data.reason as keyof typeof s.rejected;
      setErr(s.rejected[reason] ?? s.rejected.generic);
      if (data.status === "rejected") setStep(1);
    } catch {
      setErr(s.rejected.generic);
    }
    setBusy(false);
  }

  return (
    <div className="wrap narrow" style={{ paddingTop: 40, paddingBottom: 40 }}>
      <h1 className="display h2" style={{ fontSize: "2.4rem", marginBottom: 24 }}>{s.title}</h1>
      <ol className="stepper">
        <li data-state={step === 1 ? "active" : "done"}>{s.step1}</li>
        <li data-state={step === 2 ? "active" : "todo"}>{s.step2}</li>
        <li data-state="todo">{s.step3}</li>
      </ol>

      {err && <div className="alert alert-error fade-in" role="alert" style={{ marginBottom: 20 }}>{err}</div>}

      {step === 1 && (
        <div className="scan-grid fade-in">
          <div
            className={`drop card ${drag ? "drag" : ""} ${file ? "has" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files?.[0]); }}
          >
            {file ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.url} alt="" className="preview" />
            ) : (
              <div className="drop-empty">
                <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden><rect x="5" y="10" width="34" height="26" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="22" cy="23" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M15 10l3-4h8l3 4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
                <p style={{ margin: "12px 0 16px" }}>{s.drop}</p>
              </div>
            )}
            <div className="row" style={{ justifyContent: "center", padding: 16 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => pickRef.current?.click()}>{file ? s.change : s.choose}</button>
              <button className="btn btn-ghost btn-sm camera-only" onClick={() => camRef.current?.click()}>{s.camera}</button>
            </div>
            <input ref={pickRef} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <aside className="tips">
            <h2 className="h3">{s.tipsTitle}</h2>
            <ol>{s.tips.map((x) => <li key={x}>{x}</li>)}</ol>
          </aside>
          <div className="row" style={{ gridColumn: "1 / -1", justifyContent: "flex-end" }}>
            <button className="btn btn-primary" disabled={!file} onClick={() => { setErr(null); setStep(2); }}>{s.next} →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="stack fade-in" style={{ ["--gap" as string]: "28px" }}>
          <fieldset className="q">
            <legend className="h3">{s.q.location}</legend>
            <div className="chips">{LOCATIONS.map((v) => <button key={v} type="button" className="chip" aria-pressed={q.location.includes(v)} onClick={() => toggle("location", v)}>{s.loc[v]}</button>)}</div>
          </fieldset>
          <fieldset className="q">
            <legend className="h3">{s.q.symptoms}</legend>
            <div className="chips">{SYMPTOMS.map((v) => <button key={v} type="button" className="chip" aria-pressed={q.symptoms.includes(v)} onClick={() => toggle("symptoms", v, "none")}>{s.sym[v]}</button>)}</div>
          </fieldset>
          <fieldset className="q">
            <legend className="h3">{s.q.duration}</legend>
            <div className="chips">{DURATIONS.map((v) => <button key={v} type="button" className="chip" aria-pressed={q.duration === v} onClick={() => setQ((prev) => ({ ...prev, duration: prev.duration === v ? null : v }))}>{s.dur[v]}</button>)}</div>
          </fieldset>
          <fieldset className="q">
            <legend className="h3">{s.q.habits}</legend>
            <div className="chips">{HABITS.map((v) => <button key={v} type="button" className="chip" aria-pressed={q.habits.includes(v)} onClick={() => toggle("habits", v, "none")}>{s.hab[v]}</button>)}</div>
          </fieldset>
          <Disclaimer />
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button className="btn btn-ghost" onClick={() => setStep(1)} disabled={busy}>← {s.back}</button>
            <button className="btn btn-primary" onClick={analyse} disabled={busy}>
              {busy ? <><span className="spin" /> {s.analysing}</> : s.analyse}
            </button>
          </div>
        </div>
      )}
      <style>{`
        .scan-grid { display: grid; grid-template-columns: 1.3fr 1fr; gap: 24px; align-items: start; }
        .drop { border-style: dashed; border-width: 1.5px; border-color: var(--line-2); overflow: hidden; transition: border-color .15s, background .15s; }
        .drop.drag { border-color: var(--teal); background: var(--teal-soft); }
        .drop.has { border-style: solid; }
        .drop-empty { display: grid; place-items: center; text-align: center; padding: 56px 20px 0; color: var(--ink-2); }
        .preview { width: 100%; max-height: 420px; object-fit: contain; background: #111; }
        .tips { padding: 4px 0; }
        .tips ol { margin: 12px 0 0; padding-left: 20px; color: var(--ink-2); display: grid; gap: 8px; }
        .q { border: 0; padding: 0; min-width: 0; }
        .q legend { margin-bottom: 12px; padding: 0; }
        .camera-only { display: none; }
        @media (pointer: coarse) { .camera-only { display: inline-flex; } }
        @media (max-width: 760px) { .scan-grid { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
