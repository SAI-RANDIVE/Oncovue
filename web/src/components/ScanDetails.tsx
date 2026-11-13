"use client";
import { useApp } from "./AppProvider";
import { needsCheckup, riskFactors, suggestions } from "@/lib/risk";
import type { Scan } from "@/lib/scans";

/** Risk-factor list + questionnaire answers, shared by the result page and the printable report. */
export function RiskFactorList({ scan }: { scan: Scan }) {
  const { t } = useApp();
  const s = t.scan;
  const rf = riskFactors(scan.questionnaire);
  const label = (k: string) => {
    const [g, v] = k.split(".");
    const group = g === "hab" ? s.hab : g === "dur" ? s.dur : s.sym;
    return (group as Record<string, string>)[v] ?? v;
  };
  return (
    <div className="stack" style={{ ["--gap" as string]: "10px" }}>
      <h3 className="h3">{t.result.riskFactors}</h3>
      {rf.length ? (
        <ul style={{ margin: 0, paddingLeft: 18 }}>{rf.map((k) => <li key={k}>{label(k)}</li>)}</ul>
      ) : <p className="muted" style={{ margin: 0 }}>{t.result.riskFactorsNone}</p>}
      {scan.risk_level !== "high" && needsCheckup(scan.questionnaire) && <div className="alert alert-warn">{t.result.riskWarn}</div>}
    </div>
  );
}

export function Answers({ scan }: { scan: Scan }) {
  const { t } = useApp();
  const s = t.scan;
  const q = scan.questionnaire;
  const rows: [string, string][] = [
    [s.q.location, q.location.map((v) => s.loc[v]).join(", ") || "—"],
    [s.q.symptoms, q.symptoms.map((v) => s.sym[v]).join(", ") || "—"],
    [s.q.duration, q.duration ? s.dur[q.duration] : "—"],
    [s.q.habits, q.habits.map((v) => s.hab[v]).join(", ") || "—"],
  ];
  return (
    <dl className="answers">
      {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <style>{`
        .answers { margin: 0; display: grid; gap: 0; }
        .answers > div { display: grid; grid-template-columns: 1fr 1.2fr; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--line); }
        .answers dt { color: var(--muted); font-size: .9rem; }
        .answers dd { margin: 0; }
        @media (max-width: 520px) { .answers > div { grid-template-columns: 1fr; gap: 2px; } }
      `}</style>
    </dl>
  );
}

/** Personalised "what you can do now" list built from the result + answers. */
export function Suggestions({ scan }: { scan: Scan }) {
  const { t } = useApp();
  const items = suggestions(scan.questionnaire, scan.risk_level);
  return (
    <div className="sugg">
      <h3 className="h3">{t.result.suggestTitle}</h3>
      <ol>
        {items.map((k) => {
          const [title, body] = t.result.suggest[k];
          return (
            <li key={k} className={k === "urgent" || k === "specialist" ? "hot" : ""}>
              <strong>{title}</strong>
              <span>{body}</span>
            </li>
          );
        })}
      </ol>
      <style>{`
        .sugg ol { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 10px; counter-reset: sg; }
        .sugg li { counter-increment: sg; display: grid; grid-template-columns: 30px 1fr; column-gap: 12px; row-gap: 2px; padding: 12px 14px; border: 1px solid var(--hairline); border-radius: 12px; background: var(--chip-fill); }
        .sugg li::before { content: counter(sg); grid-row: span 2; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: .8rem; font-weight: 600; background: var(--box-2); color: var(--heading); border: 1px solid var(--hairline-2); }
        .sugg li.hot::before { background: var(--grad-solid); color: #0c0c0c; border: 0; }
        .sugg li strong { color: var(--heading); font-weight: 500; }
        .sugg li span { color: var(--subtitle); font-size: .92rem; }
      `}</style>
    </div>
  );
}
