"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { supabaseBrowser } from "@/lib/supabase/client";

function AuthForm() {
  const { t, lang } = useApp();

  const params = useSearchParams();
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/scan";
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const supabase = supabaseBrowser();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ kind: "error", text: error.message });
      else { location.assign(next); /* full navigation: the router may cache a prefetched redirect-to-login */ }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: name, preferred_language: lang }, emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (error) setMsg({ kind: "error", text: error.message });
      else if (data.session) { location.assign(next); /* full navigation: the router may cache a prefetched redirect-to-login */ }
      else setMsg({ kind: "ok", text: t.auth.checkEmail });
    }
    setBusy(false);
  }

  async function google() {
    setBusy(true); setMsg(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`, queryParams: { prompt: "select_account" } },
    });
    if (error) { setMsg({ kind: "error", text: error.message }); setBusy(false); }
  }

  async function forgot() {
    if (!email) return setMsg({ kind: "error", text: `${t.auth.email}: ${t.common.required}` });
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/account` });
    setMsg(error ? { kind: "error", text: error.message } : { kind: "ok", text: t.auth.resetSent });
  }

  return (
    <div className="wrap" style={{ maxWidth: 480, paddingTop: 56, paddingBottom: 56 }}>
      <h1 className="display h2" style={{ fontSize: "2.4rem" }}>{mode === "login" ? t.auth.loginTitle : t.auth.signupTitle}</h1>
      <form onSubmit={submit} className="card pad stack" style={{ marginTop: 24 }}>
        <button type="button" className="btn btn-google" onClick={google} disabled={busy}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          {t.auth.google}
        </button>
        <div className="or-rule"><span>{t.auth.orEmail}</span></div>
        {mode === "signup" && (
          <div className="field"><label htmlFor="name">{t.auth.name}</label><input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></div>
        )}
        <div className="field"><label htmlFor="email">{t.auth.email}</label><input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></div>
        <div className="field"><label htmlFor="pw">{t.auth.password}</label><input id="pw" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></div>
        {msg && <div className={`alert ${msg.kind === "ok" ? "alert-ok" : "alert-error"}`} role="status">{msg.text}</div>}
        <button className="btn btn-primary" style={{ width: "100%" }} disabled={busy}>{busy ? <span className="spin" /> : mode === "login" ? t.auth.login : t.auth.signup}</button>
        {mode === "login" && <button type="button" className="btn btn-ghost btn-sm" style={{ border: 0 }} onClick={forgot}>{t.auth.forgot}</button>}
      </form>
      <button className="btn btn-ghost" style={{ width: "100%", marginTop: 14 }} onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMsg(null); }}>
        {mode === "login" ? t.auth.toSignup : t.auth.toLogin}
      </button>
    </div>
  );
}

export default function AuthPage() {
  return <Suspense><AuthForm /></Suspense>;
}
