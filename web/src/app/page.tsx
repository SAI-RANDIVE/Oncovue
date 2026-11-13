"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useApp } from "@/components/AppProvider";

const REVEAL = "cubic-bezier(0.16, 1, 0.3, 1)";
const LIFT = "cubic-bezier(0.22, 1, 0.36, 1)";

function lift(el: Element | null, delay: number, dist: number, dur: number, D: number, list: Animation[], fade = true) {
  if (!el) return;
  const from: Keyframe = { transform: `translateY(${dist * D}px)` };
  const to: Keyframe = { transform: "none" };
  if (fade) { from.opacity = 0; to.opacity = 1; }
  list.push(el.animate([from, to], { duration: dur, delay, easing: LIFT, fill: "both" }));
}
function maskedLines(lines: Element[], base: number, list: Animation[]) {
  lines.forEach((el, i) =>
    list.push(el.animate(
      [{ opacity: 0, transform: "translateY(108%)" }, { opacity: 1, offset: 0.14 }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 950, delay: base + i * 90, easing: REVEAL, fill: "both" },
    )));
}
function teardown(list: Animation[], cls: string) {
  Promise.allSettled(list.map((a) => a.finished)).then(() => {
    document.documentElement.classList.remove(cls);
    list.forEach((a) => a.cancel());
    if (cls === "entrance") document.documentElement.classList.add("hero-ready");
  });
}

/** Hero timeline (once on load) + section-two reveal on first scroll into view. */
function useEntrance(heroRef: React.RefObject<HTMLElement | null>, twoRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && !root.classList.contains("entrance")) root.classList.add("hero-ready");
    const D = innerWidth <= 680 ? 0.7 : 1;
    let io: IntersectionObserver | undefined;

    if (root.classList.contains("entrance") && heroRef.current) {
      const h = heroRef.current;
      const splash = new Promise<void>((r) => ((window as unknown as { __splashDone?: number }).__splashDone ? r() : addEventListener("splash-done", () => r(), { once: true })));
      Promise.all([splash, Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 400))])]).then(() => {
        const A: Animation[] = [];
        const logo = document.querySelector('[data-enter="logo"]');
        if (logo) A.push(logo.animate([{ opacity: 0, transform: "scale(0.92)" }, { opacity: 1, transform: "scale(1)" }], { duration: 600, easing: LIFT, fill: "both" }));
        document.querySelectorAll('[data-enter="nav"]').forEach((el, i) => lift(el, 100 + i * 50, 10, 500, D, A));
        const burger = document.querySelector(".site-header .burger");
        if (burger && getComputedStyle(burger).display !== "none") lift(burger, 160, 10, 500, D, A);
        lift(document.querySelector('[data-enter="cta"]'), 260, 10, 500, D, A);
        maskedLines([...h.querySelectorAll(".hl-line")], 200, A);
        lift(h.querySelector(".hero-sub"), 520, 14, 650, D, A);
        const shell = h.querySelector(".composer-shell");
        if (shell) A.push(shell.animate([{ opacity: 0, transform: `translateY(${22 * D}px) scale(0.985)` }, { opacity: 1, transform: "none" }], { duration: 950, delay: 640, easing: REVEAL, fill: "both" }));
        lift(h.querySelector(".composer-ph"), 780, 10, 550, D, A);
        h.querySelectorAll(".controls > *").forEach((el, i) => lift(el, 840 + i * 55, 10, 500, D, A));
        const glow = h.querySelector(".composer-glow");
        if (glow) A.push(glow.animate([{ clipPath: "inset(0 40% 0 40%)", opacity: 0 }, { clipPath: "inset(0 0% 0 0%)", opacity: 0.95 }], { duration: 800, delay: 940, easing: REVEAL, fill: "both" }));
        h.querySelectorAll(".trust li").forEach((el, i) => lift(el, 1080 + i * 60, 12, 600, D, A));
        teardown(A, "entrance");
      });
    }

    if (root.classList.contains("entrance-s2") && twoRef.current) {
      const s = twoRef.current;
      io = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io?.disconnect();
        const A: Animation[] = [];
        maskedLines([...s.querySelectorAll(".hl-line")], 0, A);
        lift(s.querySelector(".s2-sub"), 300, 14, 650, D, A);
        const panel = s.querySelector(".panel");
        if (panel) A.push(panel.animate([{ opacity: 0, transform: `translateY(${26 * D}px) scale(0.985)` }, { opacity: 1, transform: "none" }], { duration: 1000, delay: 400, easing: REVEAL, fill: "both" }));
        lift(s.querySelector(".live"), 680, 10, 500, D, A);
        lift(s.querySelector(".chat-card"), 720, 18, 850, D, A, false);
        s.querySelectorAll(".msg-row").forEach((el, i) => lift(el, 880 + i * 65, 10, 500, D, A));
        lift(s.querySelector(".inputbar"), 1240, 10, 500, D, A);
        teardown(A, "entrance-s2");
      }, { rootMargin: "0px 0px -20% 0px", threshold: 0 });
      io.observe(s);
    }
    return () => io?.disconnect();
  }, [heroRef, twoRef]);
}

const Icon = {
  plus: <svg viewBox="0 0 24 24" width="44%" height="44%" aria-hidden><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></svg>,
  bulb: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>,
  mic: <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>,
  up: <svg viewBox="0 0 24 24" width="44%" height="44%" aria-hidden><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="#fafafa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};
const TrustIcons = [
  <svg key="0" viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m8.5 12 2.4 2.4 4.6-4.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>,
  <svg key="1" viewBox="0 0 24 24" width="22" height="22" aria-hidden><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>,
  <svg key="2" viewBox="0 0 24 24" width="22" height="22" aria-hidden><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>,
  <svg key="3" viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>,
];

export default function Home() {
  const { t } = useApp();
  const h = t.home;
  const router = useRouter();
  const heroRef = useRef<HTMLElement>(null);
  const twoRef = useRef<HTMLElement>(null);
  useEntrance(heroRef, twoRef);
  const go = () => router.push("/scan");

  return (
    <>
      <section className="section-one" id="home" ref={heroRef}>
        <div className="hero">
          <h1 className="display hero-h1">
            <span className="hl-mask"><span className="hl-line">{h.h1a}</span></span>
            <span className="hl-mask"><span className="hl-line">{h.h1b}</span></span>
          </h1>
          <p className="hero-sub" data-enter>{h.sub} <br />{h.sub2}</p>

          <div className="composer-shell">
            <div className="composer" role="button" tabIndex={0} aria-label={h.start} onClick={go} onKeyDown={(e) => e.key === "Enter" && go()}>
              <span className="composer-glow" aria-hidden />
              <p className="composer-ph">{h.composer}</p>
              <div className="controls" onClick={(e) => e.stopPropagation()}>
                <Link href="/scan" className="chip-ring round" aria-label={h.attach}>{Icon.plus}</Link>
                <Link href="/scan" className="chip-ring pill">{Icon.bulb}<span>{h.guided}</span></Link>
                <span className="spacer" />
                <button className="mic" aria-label={t.chat.title} onClick={() => window.dispatchEvent(new Event("open-chat"))}>{Icon.mic}</button>
                <Link href="/scan" className="send" aria-label={h.start}><span className="send-inner">{Icon.up}</span></Link>
              </div>
            </div>
          </div>

          <ul className="trust">
            {h.trust.map((x, i) => <li key={x}>{TrustIcons[i]}<span>{x}</span></li>)}
          </ul>
        </div>
      </section>

      <section className="section-two" id="features" ref={twoRef}>
        <div className="wrap s2-wrap">
          <h2 className="s2-h2">
            <span className="hl-mask"><span className="hl-line">{h.h2a}</span></span>
            <span className="hl-mask"><span className="hl-line">{h.h2b}</span></span>
          </h2>
          <p className="s2-sub" data-enter>{h.p2a} <br />{h.p2b}</p>

          <div className="panel">
            <div className="live"><span className="live-dot" />{h.live}</div>
            <div className="chat-card">
              <div className="msgs">
                {h.chat.map(([who, text], i) => (
                  <div key={i} className={`msg-row ${who === "u" ? "user" : "ai"}`}>
                    {who === "a" && <span className="av av-ai" aria-hidden />}
                    <div className="bubble">{text}</div>
                    {who === "u" && (
                      <span className="av av-user" aria-hidden>
                        <svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="8.5" r="3.6" fill="none" stroke="#f2f2f2" strokeWidth="1.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" fill="none" stroke="#f2f2f2" strokeWidth="1.5" strokeLinecap="round" /></svg>
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <button className="inputbar" onClick={() => window.dispatchEvent(new Event("open-chat"))}>
                <span className="ib-ph">{h.input}</span>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" fill="#111" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="#111" strokeWidth="1.8" strokeLinecap="round" /></svg>
                <span className="ib-send"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <style>{`
        /* entrance arming (set before paint by layout script) */
        html.entrance [data-enter], html.entrance .section-one .hl-line, html.entrance .composer-shell, html.entrance .trust li, html.entrance .controls > *, html.entrance .composer-ph { opacity: 0; }
        html.entrance .section-one .hl-mask { overflow: hidden; }
        html.entrance-s2 .section-two [data-enter], html.entrance-s2 .section-two .hl-line, html.entrance-s2 .panel { opacity: 0; }
        html.entrance-s2 .section-two .hl-mask { overflow: hidden; }

        .section-one { min-height: calc(100dvh - clamp(60px, 5.2vw, 76px)); display: flex; }
        .hero { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; padding: clamp(40px, 7vh, 96px) clamp(16px, 1.7vw, 28px) clamp(24px, 4vh, 48px); }
        .hero-h1 { font-size: clamp(2rem, 5.263vw, 5.5rem); }
        @media (min-width: 1025px) { .hero-h1 { font-size: clamp(3.25rem, 4.6vw, 4.75rem); } }
        .hl-mask { display: block; padding-bottom: 0.16em; margin-bottom: -0.16em; }
        .hl-line { display: block; }
        .hero-sub { color: var(--subtitle); font-size: clamp(0.95rem, 1.435vw, 1.5rem); line-height: 1.3; letter-spacing: 0.004em; margin: clamp(1.1rem, 2.9vw, 3rem) 0 0; }
        @media (min-width: 1025px) { .hero-sub { font-size: clamp(1.05rem, 1.25vw, 1.35rem); } }

        .composer-shell { width: 100%; display: flex; justify-content: center; isolation: isolate; transform: translate3d(0,0,0); }
        .composer { position: relative; width: clamp(300px, 55vw, 913px); margin-top: clamp(1.2rem, 2.9vw, 3.05rem); text-align: left; cursor: text;
          background: linear-gradient(180deg, rgba(255,255,255,0.028), rgba(255,255,255,0) 42%), #111111; border: 1px solid var(--hairline);
          border-radius: clamp(14px, 1.32vw, 22px); box-shadow: 0 2px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04);
          padding: clamp(16px, 1.9vw, 32px); min-height: clamp(150px, 17.2vw, 288px); display: flex; flex-direction: column; }
        @media (min-width: 1025px) { .composer { width: clamp(560px, 52vw, 820px); min-height: clamp(170px, 15vw, 250px); } }
        @media (max-width: 1024px) and (min-width: 681px) { .composer { width: clamp(320px, 72vw, 760px); } }
        .composer-glow { position: absolute; left: 0; right: 0; top: 0; bottom: calc(-1 * clamp(3px, 0.35vw, 6px)); border-radius: inherit; background: var(--grad-solid); filter: blur(0.4px); opacity: 0.95; z-index: -1; }
        .composer-ph { margin: 0; color: var(--placeholder); font-size: clamp(0.95rem, 1.435vw, 1.5rem); line-height: 1.35; }
        @media (min-width: 1025px) { .composer-ph { font-size: clamp(1rem, 1.2vw, 1.3rem); } }
        .controls { margin-top: auto; padding-top: 18px; display: flex; align-items: center; gap: clamp(8px, 1.08vw, 18px); }
        .controls .round { width: clamp(38px, 3.23vw, 54px); height: clamp(38px, 3.23vw, 54px); display: grid; place-items: center; flex: none; }
        .controls .pill { height: clamp(38px, 3.23vw, 54px); padding: 0 clamp(12px, 1.4vw, 23px); display: inline-flex; align-items: center; gap: 8px; text-decoration: none; font-size: clamp(0.9rem, 1.1vw, 1.2rem); }
        .spacer { flex: 1; }
        .mic { background: none; border: 0; color: #e1e1e1; cursor: pointer; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; }
        .mic:hover { background: rgba(255,255,255,.05); }
        .send { --ring: clamp(1.1px, 0.092vw, 1.53px); position: relative; width: clamp(40px, 3.35vw, 56px); height: clamp(40px, 3.35vw, 56px); border-radius: 50%; padding: var(--ring); background: var(--grad-solid); display: flex; overflow: hidden; flex: none; transition: filter .15s, transform .1s; }
        .send::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: var(--grad-solid); }
        html.hero-ready .send::before { animation: send-ring-sweep 10s linear infinite; }
        @keyframes send-ring-sweep { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .send:hover { filter: brightness(1.08); } .send:active { transform: scale(.95); }
        .send-inner { position: relative; flex: 1; border-radius: 50%; background: #141414; display: grid; place-items: center; }
        @media (max-width: 680px) {
          .composer { width: 100%; }
          .hero-sub br { display: none; } .hero-sub { width: min(100%, 22rem); }
          .controls .round, .send { width: 44px; height: 44px; } .controls .pill { height: 44px; }
        }
        @media (max-width: 360px) { .controls .pill span { display: none; } }

        .trust { list-style: none; margin: auto 0 0; padding: clamp(40px, 7vh, 80px) 0 0; display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(1.2rem, 4vw, 4.2rem); color: #5c5c5c; }
        .trust li { display: inline-flex; align-items: center; gap: 10px; font-size: clamp(0.85rem, 1vw, 1rem); font-weight: 500; }
        @media (max-width: 600px) { .trust { display: grid; grid-template-columns: 1fr 1fr; text-align: left; gap: 18px 16px; } }

        .section-two { min-height: 100dvh; padding: clamp(20px, 3.2vh, 42px) 0 clamp(16px, 2.4vh, 32px); }
        @media (min-width: 1025px) { .section-two { padding-top: clamp(130px, 12.6vw, 210px); } }
        .s2-wrap { max-width: 1300px; padding-left: clamp(16px, 6vw, 91px); padding-right: clamp(16px, 6vw, 91px); }
        .s2-h2 { font-weight: 400; letter-spacing: -0.02em; font-size: clamp(1.6rem, 4.1vw, 3.3rem); line-height: 1.11; color: #fff; }
        .s2-sub { color: #8b8b8d; font-size: clamp(0.82rem, 1.25vw, 1.125rem); margin: 18px 0 0; }
        @media (max-height: 520px) { .s2-sub { display: none; } }
        .panel { position: relative; margin-top: clamp(28px, 4vw, 56px); border-radius: clamp(10px, 1vw, 14px); overflow: hidden; padding: clamp(18px, 3vw, 44px) clamp(14px, 3vw, 44px) clamp(22px, 3.4vw, 48px);
          background:
            radial-gradient(120% 150% at 9% 52%, #d2ae1a 0%, #bf9f28 22%, rgba(175,155,55,0) 56%),
            radial-gradient(120% 150% at 95% 50%, #64a3a2 0%, #4d9494 34%, rgba(70,140,140,0) 64%),
            radial-gradient(80% 110% at 42% 6%, rgba(150,160,55,.55) 0%, rgba(150,160,60,0) 42%),
            linear-gradient(96deg, #c6a119 0%, #b0972a 32%, #7ba184 62%, #509393 100%); }
        .panel::after { content: ""; position: absolute; inset: 0; background: radial-gradient(135% 120% at 50% 50%, transparent 58%, rgba(0,0,0,.30) 100%); pointer-events: none; }
        .live { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; color: #0b0c07; font-weight: 500; font-size: .95rem; margin: 0 auto 14px; max-width: 814px; }
        .live-dot { width: 9px; height: 9px; border-radius: 50%; background: radial-gradient(circle, #6dff73 0%, #23d92c 60%); box-shadow: 0 0 6px rgba(45,220,55,.65); }
        .chat-card { position: relative; z-index: 1; max-width: 814px; margin: 0 auto; background: #0d0d0d; border-radius: clamp(12px, 1.4vw, 18px); padding: clamp(14px, 2vw, 28px); box-shadow: 0 20px 60px -20px rgba(0,0,0,.6); }
        .msgs { display: grid; gap: clamp(10px, 1.2vw, 16px); }
        .msg-row { display: flex; gap: 10px; align-items: flex-end; }
        .msg-row.user { justify-content: flex-end; } .msg-row.ai { justify-content: flex-start; }
        .bubble { background: #1c1c1c; color: #efefef; border-radius: clamp(11px, 1.1vw, 15px); padding: .7em 1em; max-width: 78%; font-size: clamp(0.8rem, 1.12vw, 1.06rem); line-height: 1.42; white-space: pre-line; }
        .av { width: 28px; height: 28px; border-radius: 50%; flex: none; display: grid; place-items: center; }
        .av-user { background: #2a2a2a; }
        .av-ai { background: linear-gradient(105deg, #f5c40a 0%, #dcae3f 40%, #6ac6a0 62%, #22c0cf 100%); }
        .inputbar { margin-top: clamp(16px, 2vw, 26px); width: 100%; height: clamp(40px, 4.4vh, 48px); background: #fdfdfd; border: 0; border-radius: 999px; display: flex; align-items: center; gap: 12px; padding: 0 6px 0 20px; cursor: pointer; font: inherit; }
        .ib-ph { flex: 1; text-align: left; color: #6b6b6d; font-size: .95rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ib-send { width: 34px; height: 34px; border-radius: 50%; background: #0c0c0c; display: grid; place-items: center; flex: none; }
        @media (prefers-reduced-motion: reduce) { html.hero-ready .send::before { animation: none; } }
      `}</style>
    </>
  );
}
