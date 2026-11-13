"use client";
import Link from "next/link";
import { useApp } from "./AppProvider";
import { LangSwitch, LogoMark } from "./Header";

const F = {
  en: {
    tagline: "AI-assisted oral screening that explains what it sees. Built to help people in India act early.",
    product: "Product", help: "Help & support", legal: "Legal",
    howItWorks: "How the AI works", chat: "Ask the assistant",
    quit: "Quit tobacco (free)", mind: "Tele-MANAS mental health", emergency: "Emergency",
    privacy: "Privacy policy", terms: "Terms of use", disclaimer: "Medical disclaimer",
    academic: "Academic project", made: "Made in India",
    note: "Not a medical device. Results are preliminary and cannot confirm or rule out cancer.",
  },
  hi: {
    tagline: "AI से मुँह की जाँच जो बताती है कि उसने क्या देखा — ताकि भारत में लोग समय पर कदम उठा सकें।",
    product: "सेवाएँ", help: "मदद", legal: "क़ानूनी",
    howItWorks: "AI कैसे काम करता है", chat: "सहायक से पूछें",
    quit: "तंबाकू छोड़ें (मुफ़्त)", mind: "टेली-मानस मानसिक स्वास्थ्य", emergency: "आपातकाल",
    privacy: "गोपनीयता नीति", terms: "उपयोग की शर्तें", disclaimer: "चिकित्सा अस्वीकरण",
    academic: "शैक्षणिक परियोजना", made: "भारत में बना",
    note: "यह चिकित्सा उपकरण नहीं है। परिणाम प्रारंभिक हैं और कैंसर की पुष्टि या खंडन नहीं कर सकते।",
  },
} as const;

export function Footer() {
  const { t, lang } = useApp();
  const f = F[lang];
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="foot-glow" aria-hidden="true" />
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Link href="/" className="logo" aria-label="Oncovue home"><LogoMark /><span>{t.brand}</span></Link>
            <p>{f.tagline}</p>
            <LangSwitch />
          </div>

          <nav aria-label={f.product}>
            <h2>{f.product}</h2>
            <ul>
              <li><Link href="/scan">{t.nav.scan}</Link></li>
              <li><Link href="/scans">{t.nav.history}</Link></li>
              <li><Link href="/articles">{t.nav.articles}</Link></li>
              <li><Link href="/clinics">{t.nav.clinics}</Link></li>
              <li><Link href="/about">{f.howItWorks}</Link></li>
            </ul>
          </nav>

          <nav aria-label={f.help}>
            <h2>{f.help}</h2>
            <ul>
              <li><Link href="/learn">{t.nav.learn}</Link></li>
              <li><button type="button" className="linkish" onClick={() => dispatchEvent(new Event("open-chat"))}>{f.chat}</button></li>
              <li><a href="tel:1800112356">{f.quit} · <span className="num">1800-11-2356</span></a></li>
              <li><a href="tel:14416">{f.mind} · <span className="num">14416</span></a></li>
              <li><a href="tel:112">{f.emergency} · <span className="num">112</span></a></li>
            </ul>
          </nav>

          <nav aria-label={f.legal}>
            <h2>{f.legal}</h2>
            <ul>
              <li><Link href="/privacy">{f.privacy}</Link></li>
              <li><Link href="/terms">{f.terms}</Link></li>
              <li><Link href="/terms#disclaimer">{f.disclaimer}</Link></li>
            </ul>
          </nav>
        </div>

        <div className="foot-note"><span aria-hidden="true">!</span>{f.note}</div>

        <div className="foot-bottom">
          <span>© {year} {t.brand} · {f.academic}</span>
          <span>{f.made}</span>
        </div>
      </div>
    </footer>
  );
}

export function Disclaimer() {
  const { t } = useApp();
  return (
    <div className="disclaimer" role="note">
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden style={{ flex: "none", marginTop: 3 }}>
        <circle cx="10" cy="10" r="8.5" fill="none" stroke="#ffd400" strokeWidth="1.5" />
        <path d="M10 5.5v5.5M10 13.6v.9" stroke="#ffd400" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span>{t.disclaimer.long}</span>
    </div>
  );
}
