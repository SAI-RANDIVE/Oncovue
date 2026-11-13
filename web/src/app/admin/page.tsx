"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { LANGS, LANG_LABEL } from "@/lib/i18n";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtDate } from "@/lib/scans";

type Stats = { users: number; scans: number; high: number; moderate: number; low: number; last7: number };
type Clinic = { id: string; name: string; kind: string; city: string | null; address: string | null; phone: string | null; lat: number | null; lng: number | null };
type Faq = { id: string; lang: string; question: string; answer: string; sort: number };
type Row = { id: string; risk_level: "low" | "moderate" | "high"; probability: number; created_at: string; risk_factor_count: number; profiles: { full_name: string | null } | null };

export default function AdminPage() {
  const { t, lang, profile, ready } = useApp();
  const a = t.admin;
  const sb = supabaseBrowser();
  const [tab, setTab] = useState<"records" | "clinics" | "faqs">("records");
  const [stats, setStats] = useState<Stats | null>(null);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [cForm, setCForm] = useState({ name: "", kind: "dental", city: "", address: "", phone: "", lat: "", lng: "" });
  const [fForm, setFForm] = useState({ lang: "en", question: "", answer: "", keywords: "" });

  const load = useCallback(async () => {
    const [s, c, f, r] = await Promise.all([
      sb.rpc("admin_stats"),
      sb.from("clinics").select("*").order("created_at", { ascending: false }),
      sb.from("faqs").select("*").order("lang").order("sort"),
      sb.from("scans").select("id, risk_level, probability, created_at, risk_factor_count").order("created_at", { ascending: false }).limit(50),
    ]);
    setStats(s.data as Stats); setClinics((c.data ?? []) as Clinic[]); setFaqs((f.data ?? []) as Faq[]); setRows((r.data ?? []) as unknown as Row[]);
  }, [sb]);

  // load() only sets state after awaiting the network, so this does not cascade renders
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (profile?.role === "admin") load(); }, [profile, load]);

  if (!ready) return <div className="wrap" style={{ padding: 48 }}><span className="spin" /></div>;
  if (profile?.role !== "admin") return <div className="wrap" style={{ padding: 48 }}><div className="alert alert-error">{a.notAdmin}</div></div>;

  async function addClinic(e: React.FormEvent) {
    e.preventDefault();
    const num = (v: string) => (v.trim() && Number.isFinite(+v) ? +v : null);
    await sb.from("clinics").insert({ ...cForm, lat: num(cForm.lat), lng: num(cForm.lng), city: cForm.city || null, address: cForm.address || null, phone: cForm.phone || null });
    setCForm({ name: "", kind: "dental", city: "", address: "", phone: "", lat: "", lng: "" }); load();
  }
  async function addFaq(e: React.FormEvent) {
    e.preventDefault();
    await sb.from("faqs").insert({ lang: fForm.lang, question: fForm.question, answer: fForm.answer, keywords: fForm.keywords.split(",").map((k) => k.trim()).filter(Boolean) });
    setFForm({ ...fForm, question: "", answer: "", keywords: "" }); load();
  }
  const del = async (table: "clinics" | "faqs", id: string) => { if (confirm(`${a.remove}?`)) { await sb.from(table).delete().eq("id", id); load(); } };

  const tiles: [string, number | undefined, string?][] = [
    [a.users, stats?.users], [a.scans, stats?.scans], [a.last7, stats?.last7],
    [t.result.level.high, stats?.high, "high"], [t.result.level.moderate, stats?.moderate, "moderate"], [t.result.level.low, stats?.low, "low"],
  ];

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
      <h1 className="display h2" style={{ fontSize: "2.4rem", marginBottom: 24 }}>{a.title}</h1>
      <div className="tiles">
        {tiles.map(([label, v, lv]) => (
          <div key={label} className={`card tile ${lv ? `level-${lv}` : ""}`}>
            <span className="small muted">{label}</span>
            <span className="num" style={{ fontSize: "2.2rem", color: lv ? "var(--lv)" : undefined }}>{v ?? "–"}</span>
          </div>
        ))}
      </div>

      <div className="tabs" role="tablist">
        {(["records", "clinics", "faqs"] as const).map((k) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{a[k]}</button>)}
      </div>

      {tab === "records" && (
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="tbl">
            <thead><tr><th>{t.result.date}</th><th>{t.result.title}</th><th>{t.result.score}</th><th>{t.result.riskFactors}</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`level-${r.risk_level}`}>
                  <td>{fmtDate(r.created_at, lang)}</td>
                  <td><span className="badge">{t.result.level[r.risk_level]}</span></td>
                  <td className="num">{Math.round(r.probability * 100)}</td>
                  <td>{r.risk_factor_count}</td>
                  <td><Link href={`/scans/${r.id}`} className="btn btn-ghost btn-sm">{t.history.view}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "clinics" && (
        <div className="grid-2">
          <form className="card pad stack" onSubmit={addClinic} style={{ ["--gap" as string]: "12px" }}>
            <input className="input" required placeholder={a.name} value={cForm.name} onChange={(e) => setCForm({ ...cForm, name: e.target.value })} />
            <select className="input" value={cForm.kind} onChange={(e) => setCForm({ ...cForm, kind: e.target.value })}>
              {["dental", "hospital", "cancer_centre", "government"].map((k) => <option key={k} value={k}>{(t.clinics.kinds as Record<string, string>)[k]}</option>)}
            </select>
            <input className="input" placeholder={a.address} value={cForm.address} onChange={(e) => setCForm({ ...cForm, address: e.target.value })} />
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input className="input" placeholder={a.city} value={cForm.city} onChange={(e) => setCForm({ ...cForm, city: e.target.value })} />
              <input className="input" placeholder={a.phone} value={cForm.phone} onChange={(e) => setCForm({ ...cForm, phone: e.target.value })} />
            </div>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input className="input" placeholder={a.lat} value={cForm.lat} onChange={(e) => setCForm({ ...cForm, lat: e.target.value })} />
              <input className="input" placeholder={a.lng} value={cForm.lng} onChange={(e) => setCForm({ ...cForm, lng: e.target.value })} />
            </div>
            <button className="btn btn-primary">{a.add}</button>
          </form>
          <ul className="list">
            {clinics.map((c) => (
              <li key={c.id} className="card"><div><strong>{c.name}</strong><div className="small muted">{(t.clinics.kinds as Record<string, string>)[c.kind]} · {c.city}</div></div><button className="btn btn-danger btn-sm" onClick={() => del("clinics", c.id)}>{a.remove}</button></li>
            ))}
          </ul>
        </div>
      )}

      {tab === "faqs" && (
        <div className="grid-2">
          <form className="card pad stack" onSubmit={addFaq} style={{ ["--gap" as string]: "12px" }}>
            <select className="input" value={fForm.lang} onChange={(e) => setFForm({ ...fForm, lang: e.target.value })}>
              {LANGS.map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
            </select>
            <input className="input" required placeholder={a.question} value={fForm.question} onChange={(e) => setFForm({ ...fForm, question: e.target.value })} />
            <textarea className="input" required placeholder={a.answer} value={fForm.answer} onChange={(e) => setFForm({ ...fForm, answer: e.target.value })} />
            <input className="input" placeholder="keywords, comma, separated" value={fForm.keywords} onChange={(e) => setFForm({ ...fForm, keywords: e.target.value })} />
            <button className="btn btn-primary">{a.add}</button>
          </form>
          <ul className="list">
            {faqs.map((f) => (
              <li key={f.id} className="card"><div><span className="eyebrow">{f.lang}</span><div>{f.question}</div></div><button className="btn btn-danger btn-sm" onClick={() => del("faqs", f.id)}>{a.remove}</button></li>
            ))}
          </ul>
        </div>
      )}

      <style>{`
        .tiles { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; margin-bottom: 28px; }
        .tile { padding: 16px; display: grid; gap: 4px; box-shadow: none; }
        .tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--line); margin-bottom: 18px; }
        .tabs button { font: inherit; border: 0; background: none; padding: 10px 16px; cursor: pointer; color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; }
        .tabs button[aria-selected="true"] { color: var(--ink); border-bottom-color: var(--teal); font-weight: 600; }
        .tbl { width: 100%; border-collapse: collapse; font-size: .93rem; }
        .tbl th { text-align: left; font-weight: 500; color: var(--muted); padding: 12px 16px; border-bottom: 1px solid var(--line); }
        .tbl td { padding: 10px 16px; border-bottom: 1px solid var(--line); }
        .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; align-content: start; }
        .list li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 14px; box-shadow: none; }
        @media (max-width: 860px) { .tiles { grid-template-columns: repeat(3, 1fr); } }
      `}</style>
    </div>
  );
}
