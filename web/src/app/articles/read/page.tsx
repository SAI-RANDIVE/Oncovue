"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Markdown } from "@/components/Markdown";
import { topicById, type Article } from "@/lib/articles";
import { fmtDate } from "@/lib/scans";

function Reader() {
  const { t, lang } = useApp();
  const params = useSearchParams();
  const topic = params.get("topic") ?? "";
  const q = params.get("q") ?? "";
  const [state, setState] = useState<{ key: string; a?: Article; err?: string }>({ key: "" });
  const key = `${topic}|${q}|${lang}`;

  useEffect(() => {
    let live = true;
    const qs = topic ? `topic=${encodeURIComponent(topic)}` : `q=${encodeURIComponent(q)}`;
    fetch(`/api/articles?${qs}&lang=${lang}`)
      .then(async (r) => ({ ok: r.ok, j: await r.json() }))
      .then(({ ok, j }) => { if (live) setState(ok ? { key, a: j } : { key, err: j.error || "unavailable" }); })
      .catch(() => { if (live) setState({ key, err: "unavailable" }); });
    return () => { live = false; };
  }, [key, topic, q, lang]);

  const loading = state.key !== key;
  const tp = topicById(topic);
  const offtopic = lang === "hi" ? "यह विषय स्वास्थ्य से जुड़ा नहीं लगता। कृपया स्वास्थ्य या कैंसर से जुड़ा विषय पूछें।" : "That topic doesn't look health-related. Please ask about health, cancer or healthcare.";
  const noLive = lang === "hi" ? "लाइव स्रोत अभी उपलब्ध नहीं थे, इसलिए यह सामान्य जानकारी है (कोई क़ीमत या आँकड़े नहीं)।" : "Live sources were not available, so this is a general explainer without prices or statistics.";

  return (
    <div className="wrap page-head" style={{ paddingBottom: 48, maxWidth: 820 }}>
      <Link href="/articles" className="small muted" style={{ textDecoration: "none" }}>← {t.articles.back}</Link>
      {loading ? (
        <div style={{ marginTop: 24 }} aria-busy="true">
          <p className="small muted row"><span className="spin" /> {t.articles.generating}</p>
          <div className="skeleton" style={{ height: 44, width: "80%", marginTop: 18 }} />
          <div className="skeleton" style={{ height: 18, width: "60%", marginTop: 14 }} />
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 14, width: `${92 - i * 6}%`, marginTop: 22 }} />)}
          <p className="small muted" style={{ marginTop: 22 }}>{tp?.title[lang] ?? q}</p>
        </div>
      ) : state.err ? (
        <div className="alert alert-error" style={{ marginTop: 24 }}>{state.err === "offtopic" ? offtopic : t.articles.unavailable}</div>
      ) : state.a && (
        <article className="fade-in" style={{ marginTop: 18 }}>
          <h1 className="page-title">{state.a.title}</h1>
          {state.a.summary && <p className="lead muted">{state.a.summary}</p>}
          <div className="row small muted" style={{ marginTop: 8 }}>
            <span className="tag">Gemini{state.a.grounded ? " + Google Search" : ""}</span>
            <span>{t.articles.updated}: {fmtDate(state.a.generatedAt, lang)}</span>
          </div>
          <div className="rule" style={{ margin: "22px 0" }} />
          {!state.a.grounded && <div className="alert alert-warn" style={{ marginBottom: 18 }}>{noLive}</div>}
          <Markdown text={state.a.body} className="prose" />
          {state.a.sources.length > 0 && (
            <section className="card pad" style={{ marginTop: 28 }}>
              <h2 className="h3" style={{ marginTop: 0 }}>{t.articles.sources}</h2>
              <ol className="sources">
                {state.a.sources.map((s, i) => <li key={i}><a href={s.uri} target="_blank" rel="noopener noreferrer">{i + 1}. {s.title}</a></li>)}
              </ol>
            </section>
          )}
          <p className="small muted" style={{ marginTop: 20 }}>{t.articles.note}</p>
        </article>
      )}
    </div>
  );
}

export default function ArticleReadPage() {
  return <Suspense><Reader /></Suspense>;
}
