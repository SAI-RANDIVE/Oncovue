import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Email confirmation / password-reset links land here with ?code=...
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/scan";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/scan";
  if (code) {
    const supabase = await supabaseServer();
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
