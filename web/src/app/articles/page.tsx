"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/AppProvider";
import { TOPICS } from "@/lib/articles";

export default function ArticlesPage() {
  const { t, lang } = useApp();
  const router = useRouter();
  const [q, setQ] = useState("");
  const ask = lang === "hi"
    ? { label: "किसी भी विषय पर लेख माँगें", ph: "जैसे: पुणे में मुँह के कैंसर की सर्जरी का ख़र्च", go: "लेख बनाएँ" }
    : { label: "Ask for an article on any topic", ph: "e.g. Cost of oral cancer surgery in Pune", go: "Write it" };

  return (
    <div className="wrap page-head" style={{ paddingBottom: 48 }}>
      <p className="eyebrow">Oncovue · {t.articles.title}</p>
      <h1 className="page-title">{t.articles.title}</h1>
      <p className="lead muted" style={{ maxWidth: 640 }}>{t.articles.lead}</p>

      <form className="card pad ask" onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 4) router.push(`/articles/read?q=${encodeURIComponent(q.trim())}`); }}>
        <label htmlFor="ask" className="small" style={{ color: "var(--nav)" }}>{ask.label}</label>
        <div className="row" style={{ marginTop: 8, flexWrap: "nowrap" }}>
          <input id="ask" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={ask.ph} maxLength={120} />
          <button className="btn btn-grad" disabled={q.trim().length < 4}>{ask.go}</button>
        </div>
      </form>

      <div className="articles-grid" style={{ marginTop: 28 }}>
        {TOPICS.map((tp, i) => (
          <Link key={tp.id} href={`/articles/read?topic=${tp.id}`} className="card pad article-card fade-in" style={{ animationDelay: `${i * 40}ms` }}>
            <span className="topic-icon" aria-hidden="true">{tp.icon}</span>
            <h3>{tp.title[lang]}</h3>
            <p>{tp.blurb[lang]}</p>
            <span className="more">{t.articles.read} →</span>
          </Link>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 24 }}>{t.articles.note}</p>
      <style>{`
        .ask { margin-top: 28px; }
        .ask .input { flex: 1; min-width: 0; }
        .topic-icon { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; font-size: 1.1rem; color: #0c0c0c; background: var(--grad-solid); }
        @media (max-width: 520px) { .ask .row { flex-wrap: wrap !important; } .ask .btn { width: 100%; } }
      `}</style>
    </div>
  );
}
