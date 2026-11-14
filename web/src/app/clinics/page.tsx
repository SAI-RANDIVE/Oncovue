"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Place } from "@/components/ClinicMap";

const ClinicMap = dynamic(() => import("@/components/ClinicMap"), { ssr: false, loading: () => <div className="map-ph" /> });

type Curated = { id: string; name: string; kind: string; address: string | null; city: string | null; phone: string | null; lat: number | null; lng: number | null };

const km = (a: [number, number], b: [number, number]) => {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const mapsLink = (p: { name: string; lat?: number | null; lng?: number | null; city?: string | null }) =>
  p.lat != null && p.lng != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${p.city ?? ""}`)}`;

export default function ClinicsPage() {
  const { t } = useApp();
  const c = t.clinics;
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [curated, setCurated] = useState<Curated[]>([]);
  const [status, setStatus] = useState<{ text: string; kind: "info" | "error" } | null>(null);
  const [where, setWhere] = useState<{ label: string; approx: boolean; accuracy?: number } | null>(null);
  const [origin, setOrigin] = useState<[number, number] | null>(null); // for sorting recommended centres
  const [city, setCity] = useState("");
  const [active, setActive] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabaseBrowser().from("clinics").select("*").eq("is_active", true).order("name").then(({ data }) => setCurated((data ?? []) as Curated[]));
    // approximate city from the network (no permission needed) so recommended centres are sorted for this user
    fetch("/api/places?only=where").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (j?.center) { setOrigin(j.center); setWhere((w) => w ?? { label: j.label, approx: true }); }
    }).catch(() => {});
  }, []);

  async function searchAt(lat: number, lng: number, label?: string, accuracy?: number) {
    setCenter([lat, lng]); setOrigin([lat, lng]); setBusy(true);
    setStatus({ text: c.searching, kind: "info" });
    try {
      const r = await fetch(`/api/places?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setPlaces(j.places);
      setWhere({ label: label || j.label || "", approx: false, accuracy });
      setStatus(j.places.length ? null : { text: c.none, kind: "info" });
    } catch {
      setPlaces([]);
      setStatus({ text: c.busy, kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  function useLocation() {
    if (!("geolocation" in navigator)) return setStatus({ text: c.unavailable, kind: "error" });
    setStatus({ text: c.locating, kind: "info" }); setBusy(true);
    const ok = (pos: GeolocationPosition) => searchAt(pos.coords.latitude, pos.coords.longitude, undefined, pos.coords.accuracy);
    const fail = (err: GeolocationPositionError, retried = false) => {
      // a precise fix can time out indoors: retry once with network-based accuracy
      if (err.code === err.TIMEOUT && !retried) {
        navigator.geolocation.getCurrentPosition(ok, (e) => fail(e, true), { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
        return;
      }
      setBusy(false);
      setStatus({ text: err.code === err.PERMISSION_DENIED ? c.denied : err.code === err.TIMEOUT ? c.timeout : c.unavailable, kind: "error" });
    };
    navigator.geolocation.getCurrentPosition(ok, (e) => fail(e), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }

  async function searchCity(e: React.FormEvent) {
    e.preventDefault();
    if (!city.trim()) return;
    setStatus({ text: c.searching, kind: "info" }); setBusy(true);
    try {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(city.trim())}`);
      const j = await r.json();
      if (r.status === 404) { setBusy(false); return setStatus({ text: c.none, kind: "info" }); }
      if (!r.ok) throw new Error(j.error);
      await searchAt(j.lat, j.lng, j.label);
    } catch {
      setBusy(false);
      setStatus({ text: c.busy, kind: "error" });
    }
  }

  const sortedCurated = origin
    ? [...curated].map((p) => ({ ...p, dist: p.lat != null && p.lng != null ? km(origin, [p.lat, p.lng]) : undefined }))
        .sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9))
    : curated.map((p) => ({ ...p, dist: undefined as number | undefined }));

  const kindLabel = (k: string) => (c.kinds as Record<string, string>)[k] ?? k;

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
      <h1 className="display h2" style={{ fontSize: "2.4rem" }}>{c.title}</h1>
      <p className="lead" style={{ margin: "8px 0 24px" }}>{c.lead}</p>
      <div className="row" style={{ marginBottom: 20 }}>
        <button className="btn btn-primary" onClick={useLocation} disabled={busy}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><circle cx="8" cy="8" r="3" fill="currentColor" /><path d="M8 0v3M8 13v3M0 8h3M13 8h3" stroke="currentColor" strokeWidth="1.5" /></svg>
          {c.useLocation}
        </button>
        <span className="muted small">{t.common.or}</span>
        <form onSubmit={searchCity} className="row" style={{ flex: 1, minWidth: 260, flexWrap: "nowrap" }}>
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder={c.cityPlaceholder} aria-label={c.cityPlaceholder} />
          <button className="btn btn-ghost" disabled={busy}>{c.search}</button>
        </form>
      </div>
      {status && <div className={`alert ${status.kind === "error" ? "alert-error" : "alert-warn"}`} role="status" style={{ marginBottom: 16 }}>{busy && <span className="spin" style={{ width: 14, height: 14, marginRight: 8, verticalAlign: -2 }} />}{status.text}</div>}
      {where?.label && !status && (
        <p className="small muted" style={{ margin: "0 0 14px" }}>
          {where.approx ? c.approx : <>{c.near} <strong style={{ color: "var(--heading)" }}>{where.label}</strong>{where.accuracy ? ` · ${c.accuracy} ±${Math.round(where.accuracy)} m` : ""}</>}
        </p>
      )}

      {center && (
        <div className="clinic-grid">
          <div className="card map-box"><ClinicMap center={center} places={places} active={active} onSelect={setActive} /></div>
          <ul className="plist">
            {places.map((p) => (
              <li key={p.id} className={`card place ${active === p.id ? "on" : ""}`} onMouseEnter={() => setActive(p.id)}>
                <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                  <strong>{p.name}</strong>
                  <span className="small muted">{p.dist!.toFixed(1)} km {c.away}</span>
                </div>
                <div className="small muted">{kindLabel(p.kind)}{p.address ? ` · ${p.address}` : ""}</div>
                <div className="row" style={{ marginTop: 10, gap: 8 }}>
                  <a className="btn btn-ghost btn-sm" href={mapsLink(p)} target="_blank" rel="noreferrer">{c.directions}</a>
                  {p.phone && <a className="btn btn-ghost btn-sm" href={`tel:${p.phone.replace(/\s/g, "")}`}>{c.call}</a>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {sortedCurated.length > 0 && (
        <section style={{ marginTop: 40 }}>
          <h2 className="h2" style={{ marginBottom: 16 }}>{origin ? c.curatedNear : c.curated}</h2>
          <div className="curated">
            {sortedCurated.slice(0, origin ? 8 : 12).map((p) => (
              <div key={p.id} className="card pad" style={{ padding: 18 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span className="eyebrow">{kindLabel(p.kind)}</span>
                  {p.dist != null && <span className="small muted">{p.dist < 10 ? p.dist.toFixed(1) : Math.round(p.dist)} km</span>}
                </div>
                <h3 className="h3" style={{ margin: "6px 0" }}>{p.name}</h3>
                <p className="small muted" style={{ margin: 0 }}>{[p.address, p.city].filter(Boolean).join(", ")}</p>
                <div className="row" style={{ marginTop: 12, gap: 8 }}>
                  <a className="btn btn-ghost btn-sm" href={mapsLink({ name: `${p.name} ${p.address ?? ""}`, city: p.city })} target="_blank" rel="noreferrer">{c.directions}</a>
                  {p.phone && <a className="btn btn-ghost btn-sm" href={`tel:${p.phone}`}>{c.call}</a>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <style>{`
        .clinic-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; }
        .map-box, .map-ph { height: 520px; overflow: hidden; background: var(--paper-2); }
        .plist { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; max-height: 520px; overflow-y: auto; align-content: start; }
        .place { padding: 14px 16px; box-shadow: none; transition: border-color .12s; }
        .place.on { border-color: var(--ink); }
        .curated { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
        @media (max-width: 860px) { .clinic-grid { grid-template-columns: 1fr; } .map-box { height: 340px; } .plist { max-height: none; } }
      `}</style>
    </div>
  );
}
