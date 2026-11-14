import { NextResponse } from "next/server";
import { limited } from "@/lib/ratelimit";

export const runtime = "nodejs";
const UA = "Oncovue/1.0 (+https://oncovue.vercel.app)";

/** City / area name → coordinates (India first), via OpenStreetMap Nominatim with a proper User-Agent. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 2) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (limited("geocode", req, 30, 10 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  try {
    const go = async (extra: string) => {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1${extra}&q=${encodeURIComponent(q)}`, {
        headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(10_000), next: { revalidate: 86400 },
      });
      if (!res.ok) throw new Error(`nominatim ${res.status}`);
      return (await res.json())?.[0];
    };
    const hit = (await go("&countrycodes=in")) ?? (await go(""));
    if (!hit) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ lat: parseFloat(hit.lat), lng: parseFloat(hit.lon), label: String(hit.display_name ?? q).split(",").slice(0, 3).join(",") });
  } catch {
    return NextResponse.json({ error: "map_service_busy" }, { status: 503 });
  }
}
