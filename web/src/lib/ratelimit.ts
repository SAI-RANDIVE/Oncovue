import "server-only";

// Best-effort in-memory limiter (per server instance). Enough to stop casual abuse of free API quotas.
const hits = new Map<string, number[]>();

export function limited(bucket: string, req: Request, max: number, windowMs: number, id?: string): boolean {
  const who = id ?? (req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local");
  const key = `${bucket}:${who}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return false;
}
