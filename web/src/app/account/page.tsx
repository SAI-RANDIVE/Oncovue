"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { LANGS, LANG_LABEL, type Lang } from "@/lib/i18n";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function AccountPage() {
  const { t, user, profile, refreshProfile, setLang } = useApp();
  const [form, setForm] = useState({ full_name: "", phone: "", age: "", preferred_language: "en" as Lang, email_reports: true });
  const [newPw, setNewPw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  // one-time sync of the profile (loaded asynchronously) into the editable form
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (profile) setForm({ full_name: profile.full_name ?? "", phone: profile.phone ?? "", age: profile.age?.toString() ?? "", preferred_language: profile.preferred_language, email_reports: profile.email_reports ?? true });
  }, [profile]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const sb = supabaseBrowser();
    const age = parseInt(form.age, 10);
    const { error } = await sb.from("profiles").update({ full_name: form.full_name.trim() || null, phone: form.phone.trim() || null, age: Number.isFinite(age) ? age : null, preferred_language: form.preferred_language, email_reports: form.email_reports }).eq("id", user.id);
    if (!error && newPw.length >= 8) await sb.auth.updateUser({ password: newPw });
    setMsg(error ? error.message : t.account.saved);
    if (!error) { setLang(form.preferred_language); setNewPw(""); refreshProfile(); }
  }

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 40, maxWidth: 560 }}>
      <h1 className="display h2" style={{ fontSize: "2.4rem" }}>{t.account.title}</h1>
      <div className="row" style={{ marginTop: 8 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {profile?.avatar_url && <img src={profile.avatar_url} alt="" className="avatar" style={{ width: 40, height: 40 }} referrerPolicy="no-referrer" />}
        <p className="muted" style={{ margin: 0 }}>{t.account.signedInWith} {user?.email}</p>
      </div>
      <form className="card pad stack" onSubmit={save} style={{ marginTop: 20 }}>
        <div className="field"><label htmlFor="n">{t.auth.name}</label><input id="n" className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
        <div className="grid-2" style={{ gap: 16 }}>
          <div className="field"><label htmlFor="a">{t.account.age}</label><input id="a" className="input" inputMode="numeric" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></div>
          <div className="field"><label htmlFor="p">{t.account.phone}</label><input id="p" className="input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="l">{t.account.language}</label>
          <select id="l" className="input" value={form.preferred_language} onChange={(e) => setForm({ ...form, preferred_language: e.target.value as Lang })}>
            {LANGS.map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
          </select>
        </div>
        <label className="check">
          <input type="checkbox" checked={form.email_reports} onChange={(e) => setForm({ ...form, email_reports: e.target.checked })} />
          <span>{t.account.emailReports}</span>
        </label>
        {user?.app_metadata?.provider !== "google" && <div className="field"><label htmlFor="pw">{t.auth.password} (min 8)</label><input id="pw" className="input" type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></div>}
        {msg && <div className="alert alert-ok" role="status">{msg}</div>}
        <button className="btn btn-primary">{t.account.save}</button>
      </form>
    </div>
  );
}
