import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { limited } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

// Public OpenStreetMap services ask for an identifying User-Agent.
const UA = "Oncovue/1.0 (+https://oncovue.vercel.app)";
const MIRRORS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];

export type ApiPlace = { id: string; name: string; kind: "dental" | "hospital" | "clinic"; lat: number; lng: number; address: string; phone?: string; dist: number };

const km = (a: [number, number], b: [number, number]) => {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

type Raw = { id: string; name: string; tag: string; lat: number; lng: number; address: string; phone?: string };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Primary: Nominatim category search inside a box around the point (stable, no API key). */
async function nominatim(lat: number, lng: number, d: number): Promise<Raw[]> {
  const out: Raw[] = [];
  const vb = `${lng - d},${lat + d},${lng + d},${lat - d}`;
  for (const term of ["dentist", "hospital", "clinic"]) {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${term}&viewbox=${vb}&bounded=1&limit=40&addressdetails=1`, {
      headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(12_000), cache: "no-store",
    });
    if (!res.ok) throw new Error(`nominatim ${res.status}`);
    for (const x of (await res.json()) as { osm_type: string; osm_id: number; name?: string; category: string; type: string; lat: string; lon: string; address?: Record<string, string> }[]) {
      if (!x.name || !["amenity", "healthcare"].includes(x.category)) continue;
      const a = x.address ?? {};
      out.push({ id: `${x.osm_type}${x.osm_id}`, name: x.name, tag: x.type, lat: parseFloat(x.lat), lng: parseFloat(x.lon),
        address: [a.road, a.suburb || a.neighbourhood, a.city || a.town || a.village].filter(Boolean).join(", ") });
    }
    await sleep(1100); // Nominatim usage policy: max 1 request / second
  }
  return out;
}

/** Fallback: Overpass (often overloaded, so only used if Nominatim fails). */
async function overpass(lat: number, lng: number, radius: number): Promise<Raw[]> {
  const q = `[out:json][timeout:20];(nwr["amenity"~"^(dentist|hospital|clinic)$"](around:${radius},${lat},${lng}););out center 120;`;
  for (const url of MIRRORS) {
    try {
      const res = await fetch(`${url}?data=${encodeURIComponent(q)}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(12_000), cache: "no-store" });
      if (!res.ok) throw new Error(`overpass ${res.status}`);
      const data = await res.json();
      return (data.elements ?? []).flatMap((e: { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }) => {
        const t = e.tags ?? {}, la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
        if (!t.name || la == null || lo == null) return [];
        return [{ id: `${e.type}${e.id}`, name: t.name, tag: t.amenity ?? "clinic", lat: la, lng: lo, address: [t["addr:street"], t["addr:suburb"], t["addr:city"]].filter(Boolean).join(", "), phone: t.phone || t["contact:phone"] || undefined }];
      });
    } catch (e) {
      console.error("overpass mirror failed", url, (e as Error).message);
    }
  }
  throw new Error("map services unavailable");
}

async function reverse(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&lat=${lat}&lon=${lng}`, {
      headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(8_000), cache: "no-store",
    });
    const a = (await res.json())?.address ?? {};
    return [a.suburb || a.neighbourhood || a.village || a.town, a.city || a.state_district || a.county, a.state].filter(Boolean).slice(0, 2).join(", ");
  } catch {
    return "";
  }
}

async function search(lat: number, lng: number) {
  const rank = { dental: 0, hospital: 1, clinic: 2 } as const;
  let out: ApiPlace[] = [];
  // widen the box (~6 km → ~15 km → ~35 km) until there is something useful to show
  for (const d of [0.06, 0.14, 0.32]) {
    let raw: Raw[];
    try { raw = await nominatim(lat, lng, d); } catch { raw = await overpass(lat, lng, Math.round(d * 111_000)); }
    const seen = new Set<string>();
    out = [];
    for (const r of raw) {
      const key = r.name.toLowerCase().trim();
      if (seen.has(key) || /^(clinic|hospital|dentist)$/i.test(key)) continue;
      seen.add(key);
      const kind: ApiPlace["kind"] = r.tag === "dentist" || /dental|dentist|teeth|oral|smile/i.test(r.name) ? "dental" : r.tag === "hospital" ? "hospital" : "clinic";
      out.push({ id: r.id, name: r.name, kind, lat: r.lat, lng: r.lng, address: r.address, phone: r.phone, dist: km([lat, lng], [r.lat, r.lng]) });
    }
    if (out.filter((p) => p.kind !== "clinic").length >= 6) break;
  }
  out.sort((a, b) => rank[a.kind] - rank[b.kind] || a.dist - b.dist);
  // keep the nearest 15 dental + 15 hospitals + 10 clinics
  const take = { dental: 15, hospital: 15, clinic: 10 };
  return out.filter((p) => take[p.kind]-- > 0);
}

// cache per ~1 km cell for 6 h so repeated searches don't hit the free OSM servers
const cached = unstable_cache(async (lat: number, lng: number) => {
  const [places, label] = await Promise.all([search(lat, lng), reverse(lat, lng)]);
  return { places, label };
}, ["places-v2"], { revalidate: 60 * 60 * 6 });

export async function GET(req: Request) {
  const url = new URL(req.url);
  let lat = parseFloat(url.searchParams.get("lat") ?? "");
  let lng = parseFloat(url.searchParams.get("lng") ?? "");
  let approx = false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    // fall back to the visitor's approximate location from Vercel's edge (city level)
    lat = parseFloat(req.headers.get("x-vercel-ip-latitude") ?? "");
    lng = parseFloat(req.headers.get("x-vercel-ip-longitude") ?? "");
    approx = true;
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "no_location" }, { status: 400 });
  }
  if (url.searchParams.get("only") === "where") {
    const city = decodeURIComponent(req.headers.get("x-vercel-ip-city") ?? "");
    return NextResponse.json({ center: [lat, lng], label: city, approx });
  }
  if (limited("places", req, 30, 10 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const rl = (v: number) => Math.round(v * 100) / 100;
  try {
    const { places, label } = await cached(rl(lat), rl(lng));
    // distances from the exact point, not the cache cell
    const exact = places.map((p) => ({ ...p, dist: km([lat, lng], [p.lat, p.lng]) })).sort((a, b) => ({ dental: 0, hospital: 1, clinic: 2 })[a.kind] - ({ dental: 0, hospital: 1, clinic: 2 })[b.kind] || a.dist - b.dist);
    return NextResponse.json({ center: [lat, lng], label, approx, places: exact });
  } catch {
    return NextResponse.json({ error: "map_service_busy", center: [lat, lng] }, { status: 503 });
  }
}
