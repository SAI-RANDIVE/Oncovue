import type { RiskLevel } from "@/lib/risk";

/** Semi-circular dial showing the model score 0–100 with the level colour. */
export function ScoreDial({ value, level, size = 140 }: { value: number; level: RiskLevel; size?: number }) {
  const v = Math.max(0, Math.min(1, value));
  const r = 42, cx = 50, cy = 50;
  const a = Math.PI * (1 - v);
  const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
  return (
    <svg className={`level-${level}`} width={size} height={size * 0.62} viewBox="0 0 100 62" role="img" aria-label={`${Math.round(v * 100)} / 100`}>
      <path d={`M8 50 A42 42 0 0 1 92 50`} fill="none" stroke="var(--line)" strokeWidth="7" strokeLinecap="round" />
      {v > 0.005 && <path d={`M8 50 A42 42 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} fill="none" stroke="var(--lv)" strokeWidth="7" strokeLinecap="round" />}
      <text x="50" y="49" textAnchor="middle" className="num" fontSize="22" fill="var(--ink)">{Math.round(v * 100)}</text>
      <text x="50" y="60" textAnchor="middle" fontSize="6.5" fill="var(--muted)">/ 100</text>
    </svg>
  );
}
