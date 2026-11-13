"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Disclaimer } from "@/components/Footer";
import { supabaseBrowser } from "@/lib/supabase/client";

type Faq = { id: string; question: string; answer: string };

export default function LearnPage() {
  const { t, lang } = useApp();
  const [faqs, setFaqs] = useState<Faq[] | null>(null);

  useEffect(() => {
    supabaseBrowser().from("faqs").select("id, question, answer").eq("lang", lang).eq("is_published", true).order("sort")
      .then(({ data }) => setFaqs((data ?? []) as Faq[]));
  }, [lang]);

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
      <h1 className="display h2" style={{ fontSize: "2.4rem" }}>{t.learn.title}</h1>
      <p className="lead" style={{ margin: "8px 0 32px" }}>{t.learn.lead}</p>
      <div className="learn-grid">
        <div>
          {faqs === null ? <span className="spin" /> : (
            <div className="faqs">
              {faqs.map((f) => (
                <details key={f.id}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          )}
        </div>
        <aside className="card pad self">
          <h2 className="h3">{t.learn.selfExam}</h2>
          <ol>{t.learn.selfSteps.map((s) => <li key={s}>{s}</li>)}</ol>
        </aside>
      </div>
      <div style={{ marginTop: 32 }}><Disclaimer /></div>
      <style>{`
        .learn-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 32px; align-items: start; }
        .faqs details { border-top: 1px solid var(--line); padding: 4px 0; }
        .faqs details:last-child { border-bottom: 1px solid var(--line); }
        .faqs summary { cursor: pointer; list-style: none; padding: 16px 32px 16px 0; font-weight: 500; font-size: 1.05rem; position: relative; }
        .faqs summary::-webkit-details-marker { display: none; }
        .faqs summary::after { content: "+"; position: absolute; right: 4px; top: 12px; font-family: var(--font-display), serif; font-size: 1.5rem; color: var(--teal); transition: transform .2s; }
        .faqs details[open] summary::after { transform: rotate(45deg); }
        .faqs details p { margin: 0 0 18px; color: var(--ink-2); max-width: 40em; }
        .self { position: sticky; top: 96px; color: #0b0c07; border: 0; background: radial-gradient(120% 150% at 9% 30%, #d2ae1a 0%, #bf9f28 22%, rgba(175,155,55,0) 56%), radial-gradient(120% 150% at 95% 80%, #64a3a2 0%, #4d9494 34%, rgba(70,140,140,0) 64%), linear-gradient(160deg, #c6a119 0%, #7ba184 62%, #509393 100%); } .self h2 { color: #0b0c07; }
        .self ol { margin: 14px 0 0; padding-left: 20px; display: grid; gap: 10px; }
        @media (max-width: 860px) { .learn-grid { grid-template-columns: 1fr; } .self { position: static; } }
      `}</style>
    </div>
  );
}
