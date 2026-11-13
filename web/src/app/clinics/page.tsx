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

async function nearby(lat: number, lng: number): Promise<Place[]> {
  const q = `[out:json][timeout:20];(nwr["amenity"~"^(dentist|hospital|clinic)$"](around:7000,${lat},${lng});nwr["healthcare"="dentist"](around:7000,${lat},${lng}););out center 80;`;
  const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
  const data = await res.json();
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const e of data.elements ?? []) {
    const tags = e.tags ?? {};
    const name = tags.name || tags["name:en"];
    const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
    if (!name || la == null || seen.has(name)) continue;
    seen.add(name);
    const kind = tags.amenity === "dentist" || tags.healthcare === "dentist" ? "dental" : tags.amenity === "hospital" ? "hospital" : "clinic";
    const address = [tags["addr:housename"], tags["addr:street"], tags["addr:suburb"] ?? tags["addr:city"]].filter(Boolean).join(", ");
    out.push({ id: `${e.type}${e.id}`, name, kind, lat: la, lng: lo, address, phone: tags.phone || tags["contact:phone"], dist: km([lat, lng], [la, lo]) });
  }
  // dentists first, then by distance
  return out.sort((a, b) => (a.kind === "dental" ? 0 : 1) - (b.kind === "dental" ? 0 : 1) || a.dist! - b.dist!).slice(0, 40);
}

export default function ClinicsPage() {
  const { t } = useApp();
  const c = t.clinics;
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [curated, setCurated] = useState<Curated[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [active, setActive] = useState<string>();

  useEffect(() => {
    supabaseBrowser().from("clinics").select("*").eq("is_active", true).order("name").then(({ data }) => setCurated((data ?? []) as Curated[]));
  }, []);

  async function searchAt(lat: number, lng: number) {
    setCenter([lat, lng]); setStatus(c.searching);
    try {
      const p = await nearby(lat, lng);
      setPlaces(p); setStatus(p.length ? null : c.none);
    } catch {
      setStatus(t.common.error);
    }
  }

  function useLocation() {
    if (!navigator.geolocation) return setStatus(c.denied);
    setStatus(c.locating);
    navigator.geolocation.getCurrentPosition((pos) => searchAt(pos.coords.latitude, pos.coords.longitude), () => setStatus(c.denied), { timeout: 15000, maximumAge: 300000 });
  }

  async function searchCity(e: React.FormEvent) {
    e.preventDefault();
    if (!city.trim()) return;
    setStatus(c.searching);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(city)}`);
      const [hit] = await res.json();
      if (!hit) return setStatus(c.none);
      searchAt(parseFloat(hit.lat), parseFloat(hit.lon));
    } catch {
      setStatus(t.common.error);
    }
  }

  const kindLabel = (k: string) => (c.kinds as Record<string, string>)[k] ?? k;

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
      <h1 className="display h2" style={{ fontSize: "2.4rem" }}>{c.title}</h1>
      <p className="lead" style={{ margin: "8px 0 24px" }}>{c.lead}</p>
      <div className="row" style={{ marginBottom: 20 }}>
        <button className="btn btn-primary" onClick={useLocation}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><circle cx="8" cy="8" r="3" fill="currentColor" /><path d="M8 0v3M8 13v3M0 8h3M13 8h3" stroke="currentColor" strokeWidth="1.5" /></svg>
          {c.useLocation}
        </button>
        <span className="muted small">{t.common.or}</span>
        <form onSubmit={searchCity} className="row" style={{ flex: 1, minWidth: 260, flexWrap: "nowrap" }}>
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder={c.cityPlaceholder} aria-label={c.cityPlaceholder} />
          <button className="btn btn-ghost">{c.search}</button>
        </form>
      </div>
      {status && <div className="alert alert-warn" role="status" style={{ marginBottom: 16 }}>{status}</div>}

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

      {curated.length > 0 && (
        <section style={{ marginTop: 40 }}>
          <h2 className="h2" style={{ marginBottom: 16 }}>{c.curated}</h2>
          <div className="curated">
            {curated.map((p) => (
              <div key={p.id} className="card pad" style={{ padding: 18 }}>
                <span className="eyebrow">{kindLabel(p.kind)}</span>
                <h3 className="h3" style={{ margin: "6px 0" }}>{p.name}</h3>
                <p className="small muted" style={{ margin: 0 }}>{[p.address, p.city].filter(Boolean).join(", ")}</p>
                <div className="row" style={{ marginTop: 12, gap: 8 }}>
                  <a className="btn btn-ghost btn-sm" href={mapsLink(p)} target="_blank" rel="noreferrer">{c.directions}</a>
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
