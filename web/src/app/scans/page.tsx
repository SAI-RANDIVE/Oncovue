"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtDate, type Scan } from "@/lib/scans";

export default function HistoryPage() {
  const { t, lang, user } = useApp();
  const [rows, setRows] = useState<(Scan & { thumb?: string })[] | null>(null);

  useEffect(() => {
    if (!user) return;
    const sb = supabaseBrowser();
    (async () => {
      const { data } = await sb.from("scans").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
      const list = (data ?? []) as Scan[];
      const { data: signed } = list.length ? await sb.storage.from("scans").createSignedUrls(list.map((s) => s.image_path), 1800) : { data: [] };
      setRows(list.map((s) => ({ ...s, thumb: signed?.find((x) => x.path === s.image_path)?.signedUrl ?? undefined })));
    })();
  }, [user]);

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 24 }}>
        <h1 className="display h2" style={{ fontSize: "2.4rem" }}>{t.history.title}</h1>
        <Link href="/scan" className="btn btn-primary btn-sm">{t.nav.scan}</Link>
      </div>
      {rows === null ? <span className="spin" /> : rows.length === 0 ? (
        <div className="card pad" style={{ textAlign: "center", padding: 48 }}>
          <p className="muted">{t.history.empty}</p>
          <Link href="/scan" className="btn btn-primary">{t.history.emptyCta}</Link>
        </div>
      ) : (
        <ul className="hist">
          {rows.map((s) => (
            <li key={s.id}>
              <Link href={`/scans/${s.id}`} className={`card hist-item level-${s.risk_level}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.thumb ? <img src={s.thumb} alt="" /> : <div className="ph" />}
                <div className="hist-body">
                  <span className="badge">{t.result.level[s.risk_level]}</span>
                  <span className="small muted">{fmtDate(s.created_at, lang)}</span>
                </div>
                <span className="num hist-score">{Math.round(s.probability * 100)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <style>{`
        .hist { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
        .hist-item { display: flex; align-items: center; gap: 16px; padding: 10px 18px 10px 10px; text-decoration: none; border-left: 4px solid var(--lv); transition: transform .1s; }
        .hist-item:hover { transform: translateX(2px); }
        .hist-item img, .hist-item .ph { width: 72px; height: 72px; object-fit: cover; border-radius: 10px; background: var(--paper-2); flex: none; }
        .hist-body { display: grid; gap: 6px; flex: 1; justify-items: start; }
        .hist-score { font-size: 1.8rem; color: var(--lv); }
      `}</style>
    </div>
  );
}
