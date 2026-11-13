"use client";
import { useApp } from "./AppProvider";
import { Markdown } from "./Markdown";

/** Simple bilingual legal page rendered from Markdown. */
export function LegalPage({ title, updated, body }: { title: Record<"en" | "hi", string>; updated: string; body: Record<"en" | "hi", string> }) {
  const { lang } = useApp();
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const text = body[lang].replaceAll("{{contact}}", contact ? `**${contact}**` : lang === "hi" ? "वेबसाइट संचालक" : "the site operator");
  return (
    <div className="wrap page-head" style={{ paddingBottom: 48, maxWidth: 820 }}>
      <p className="eyebrow">Oncovue</p>
      <h1 className="page-title">{title[lang]}</h1>
      <p className="small muted">{lang === "hi" ? "अंतिम अपडेट" : "Last updated"}: {updated}</p>
      <div className="rule" style={{ margin: "22px 0" }} />
      <Markdown text={text} className="prose" />
    </div>
  );
}
