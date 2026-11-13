"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "./AppProvider";
import { LANGS, LANG_LABEL } from "@/lib/i18n";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Radial "scope" mark: 24 rays around a solid core. */
export function LogoMark({ className = "logo-mark", color = "#f4f4f4" }: { className?: string; color?: string }) {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 24;
    return { x1: 26 + 10.4 * Math.cos(a), y1: 26 + 10.4 * Math.sin(a), x2: 26 + 22.6 * Math.cos(a), y2: 26 + 22.6 * Math.sin(a) };
  });
  return (
    <svg className={className} viewBox="0 0 52 52" aria-hidden>
      <g stroke={color} strokeWidth="1.4" strokeLinecap="round">
        {rays.map((r, i) => <line key={i} x1={r.x1.toFixed(2)} y1={r.y1.toFixed(2)} x2={r.x2.toFixed(2)} y2={r.y2.toFixed(2)} />)}
      </g>
      <circle cx="26" cy="26" r="7.4" fill={color === "#f4f4f4" ? "#fbfbfb" : color} />
    </svg>
  );
}

export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang } = useApp();
  const router = useRouter();
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label="Language">
      {LANGS.map((l) => (
        <button key={l} aria-pressed={lang === l} onClick={() => { setLang(l); router.refresh(); }} lang={l}>{LANG_LABEL[l]}</button>
      ))}
    </div>
  );
}

export function Header() {
  const { t, user, profile } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links: [string, string][] = [["/scan", t.nav.scan], ["/scans", t.nav.history], ["/clinics", t.nav.clinics], ["/articles", t.nav.articles], ["/learn", t.nav.learn]];
  if (profile?.role === "admin") links.push(["/admin", t.nav.admin]);

  useEffect(() => {
    document.body.classList.toggle("menu-open", open);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth > 1024 && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
  }, [open]);

  async function logout() {
    await supabaseBrowser().auth.signOut();
    setOpen(false);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional: a full load drops pages the router cached while signed in
    location.assign("/");
  }
  const current = (href: string) => (path === href || (href !== "/scan" && path.startsWith(href + "/")) ? "page" : undefined);

  return (
    <>
      <header className="site-header">
        <div className="wrap topbar">
          <Link href="/" className="logo" aria-label="Oncovue home" data-enter="logo">
            <LogoMark /><span>{t.brand}</span>
          </Link>
          <ul className="nav-links">
            {links.map(([href, label]) => <li key={href} data-enter="nav"><Link href={href} aria-current={current(href)}>{label}</Link></li>)}
          </ul>
          <div className="nav-right" data-enter="cta">
            <LangSwitch />
            {user ? (
              <>
                <Link href="/account" className="btn btn-ghost btn-sm" title={user.email ?? ""}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="avatar" style={{ width: 20, height: 20, margin: "-2px 0" }} referrerPolicy="no-referrer" /> : null}
                  {t.nav.account}
                </Link>
                <button className="btn btn-ghost btn-sm" onClick={logout}>{t.nav.logout}</button>
              </>
            ) : <Link href="/auth" className="btn btn-white">{t.nav.login}</Link>}
          </div>
          <button className="burger" aria-label="Menu" aria-expanded={open} aria-controls="navOverlay" onClick={() => setOpen(!open)}>
            <span /><span /><span />
          </button>
        </div>
      </header>

      <div id="navOverlay" className={`nav-overlay ${open ? "open" : ""}`} role="dialog" aria-modal="true" aria-hidden={!open}>
        <button className="burger close" aria-label="Close" aria-expanded={true} onClick={() => setOpen(false)}><span /><span /><span /></button>
        <ul onClick={(e) => (e.target as HTMLElement).tagName === "A" && setOpen(false)}>
          {links.map(([href, label]) => <li key={href}><Link href={href} tabIndex={open ? 0 : -1}>{label}</Link></li>)}
          {user && <li><Link href="/account" tabIndex={open ? 0 : -1}>{t.nav.account}</Link></li>}
        </ul>
        <div className="foot">
          <LangSwitch />
          <div className="bar" />
          {user ? (
            <button className="btn btn-white" style={{ width: "100%" }} onClick={logout}>{t.nav.logout}</button>
          ) : (
            <Link href="/auth" className="btn btn-white" style={{ width: "100%" }} onClick={() => setOpen(false)}>{t.nav.login}</Link>
          )}
        </div>
      </div>
    </>
  );
}
