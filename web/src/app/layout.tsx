import type { Metadata, Viewport } from "next";
import { Inter, Mukta } from "next/font/google";
import { cookies } from "next/headers";
import { AppProvider } from "@/components/AppProvider";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ChatWidget } from "@/components/ChatWidget";
import { isLang } from "@/lib/i18n";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter" });
const deva = Mukta({ subsets: ["devanagari", "latin"], weight: ["400", "500", "600"], variable: "--font-deva" });

export const metadata: Metadata = {
  title: { default: "Oncovue — Look closer. Act early.", template: "%s · Oncovue" },
  description: "Educational AI prototype for preliminary oral lesion screening, in English and Hindi.",
};

export const viewport: Viewport = { themeColor: "#0c0c0c", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Before first paint: (1) splash on the first page load of a browser session, (2) arms the home entrance
// choreography. Both are skipped for reduced motion and have failsafes.
const BOOT_SCRIPT = `(function(){try{var d=document.documentElement,rm=matchMedia('(prefers-reduced-motion: reduce)').matches,sp=false;
try{if(!rm&&!sessionStorage.getItem('ov-splash')){sp=true;sessionStorage.setItem('ov-splash','1');}}catch(e){}
if(sp){d.classList.add('is-splash');var go=function(){setTimeout(function(){d.classList.add('is-splash-out')},1750);setTimeout(function(){d.classList.remove('is-splash','is-splash-out');window.__splashDone=1;dispatchEvent(new Event('splash-done'))},2350);};requestAnimationFrame(function(){requestAnimationFrame(go)});}else{window.__splashDone=1;}
if(location.pathname==='/'&&!rm){d.classList.add('entrance','entrance-s2');setTimeout(function(){d.classList.remove('entrance');d.classList.add('hero-ready')},sp?5800:3500);}}catch(e){}})();`;

// Inlined so the splash paints correctly before the main stylesheet arrives.
const SPLASH_CSS = `html{background:#0c0c0c}.splash { display: none; } html.is-splash .splash { display: grid; position: fixed; inset: 0; z-index: 9999; place-items: center; background: radial-gradient(60% 50% at 50% 46%, #151515 0%, #0c0c0c 70%); } html.is-splash body { overflow: hidden; } html.is-splash-out .splash { animation: splash-out 0.6s cubic-bezier(0.16,1,0.3,1) forwards; } .splash-inner { display: grid; justify-items: center; gap: 22px; } .splash-mark { width: 88px; height: 88px; overflow: visible; } .splash-mark line { stroke-dasharray: 13; stroke-dashoffset: 13; animation: ray-draw 0.5s cubic-bezier(0.22,1,0.36,1) forwards; } .splash-mark circle { transform-origin: 26px 26px; transform: scale(0); animation: core-pop 0.7s cubic-bezier(0.22,1,0.36,1) 0.05s forwards, core-breathe 2.4s ease-in-out 0.8s infinite; } .splash-word { display: flex; font-size: clamp(1.9rem, 4vw, 2.6rem); font-weight: 500; letter-spacing: -0.03em; color: #fafafa; overflow: hidden; padding-bottom: 4px; } .splash-word span { display: inline-block; transform: translateY(110%); animation: rise 0.7s cubic-bezier(0.16,1,0.3,1) forwards; } .splash-bar { width: 140px; height: 2px; border-radius: 2px; background: linear-gradient(90deg,rgba(255,232,120,0) 0%,#ffe776 6%,#ffd400 26%,#ffd000 42%,#c9c93c 60%,#86ca8a 74%,#78d0cd 88%,rgba(120,208,205,.55) 100%); transform-origin: left; transform: scaleX(0); animation: bar-grow 1.05s cubic-bezier(0.16,1,0.3,1) 0.6s forwards; } @keyframes ray-draw { to { stroke-dashoffset: 0; } } @keyframes core-pop { to { transform: scale(1); } } @keyframes core-breathe { 50% { transform: scale(0.88); } } @keyframes rise { to { transform: none; } } @keyframes bar-grow { to { transform: scaleX(1); } } @keyframes splash-out { to { opacity: 0; transform: scale(1.04); filter: blur(6px); visibility: hidden; } } @media (prefers-reduced-motion: reduce){html.is-splash .splash{display:none}}`;

function Splash() {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 24;
    return [26 + 10.4 * Math.cos(a), 26 + 10.4 * Math.sin(a), 26 + 22.6 * Math.cos(a), 26 + 22.6 * Math.sin(a)].map((v) => v.toFixed(2));
  });
  return (
    <div className="splash" aria-hidden="true">
      <div className="splash-inner">
        <svg className="splash-mark" viewBox="0 0 52 52">
          <g stroke="#f4f4f4" strokeWidth="1.4" strokeLinecap="round">
            {rays.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} style={{ animationDelay: `${120 + i * 22}ms` }} />)}
          </g>
          <circle cx="26" cy="26" r="7.4" fill="#fbfbfb" />
        </svg>
        <div className="splash-word">{"Oncovue".split("").map((c, i) => <span key={i} style={{ animationDelay: `${520 + i * 45}ms` }}>{c}</span>)}</div>
        <div className="splash-bar" />
      </div>
    </div>
  );
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const c = (await cookies()).get("lang")?.value;
  const lang = isLang(c) ? c : "en";
  return (
    <html lang={lang} className={`${inter.variable} ${deva.variable}`} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: SPLASH_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <Splash />
        <AppProvider initialLang={lang}>
          <Header />
          <main className="page">{children}</main>
          <Footer />
          <ChatWidget />
        </AppProvider>
      </body>
    </html>
  );
}
