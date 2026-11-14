"use client";
import { useEffect, useRef, useState } from "react";
import { useApp } from "./AppProvider";
import { Markdown } from "./Markdown";

type Msg = { role: "user" | "assistant"; content: string };

export function ChatWidget() {
  const { t, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const open = () => setOpen(true);
    window.addEventListener("open-chat", open);
    return () => window.removeEventListener("open-chat", open);
  }, []);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user" as const, content: q }];
    setMsgs(next); setText(""); setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next, lang }) });
      const data = await res.json();
      setMsgs([...next, { role: "assistant", content: data.reply ?? t.chat.error }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: t.chat.error }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="chat-fab" aria-label={t.chat.title} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? (
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden><path d="M5 5l12 12M17 5L5 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 3 13.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><circle cx="8.5" cy="9.5" r="1" fill="currentColor" /><circle cx="12" cy="9.5" r="1" fill="currentColor" /><circle cx="15.5" cy="9.5" r="1" fill="currentColor" /></svg>
        )}
      </button>
      {open && (
        <section className="chat-panel fade-in" aria-label={t.chat.title}>
          <header>
            <strong>{t.chat.title}</strong>
            <span className="small muted">{t.disclaimer.short}</span>
          </header>
          <div className="chat-list" ref={list}>
            <div className="msg bot">{t.chat.hello}</div>
            {msgs.map((m, i) => m.role === "user"
              ? <div key={i} className="msg me">{m.content}</div>
              : <Markdown key={i} text={m.content} className="msg bot md" />)}
            {busy && <div className="msg bot"><span className="dots"><i /><i /><i /></span></div>}
          </div>
          <form onSubmit={send}>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.chat.placeholder} maxLength={800} aria-label={t.chat.placeholder} />
            <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>{t.chat.send}</button>
          </form>
        </section>
      )}
      <style>{`
        .chat-fab { position: fixed; right: 20px; bottom: 20px; z-index: 50; width: 56px; height: 56px; border-radius: 50%; border: 0; background: #fff; color: #0c0c0c; display: grid; place-items: center; cursor: pointer; box-shadow: 0 0 0 1.5px transparent, 0 10px 30px -8px rgba(0,0,0,.7); } .chat-fab::after { content: ''; position: absolute; inset: -2px; border-radius: 50%; background: var(--grad-solid); z-index: -1; }
        .chat-panel { position: fixed; right: 20px; bottom: 88px; z-index: 50; width: min(380px, calc(100vw - 32px)); height: min(540px, calc(100dvh - 120px)); display: flex; flex-direction: column; background: #0d0d0d; border: 1px solid var(--hairline-2); border-radius: 18px; box-shadow: 0 30px 80px -20px rgba(0,0,0,.8); overflow: hidden; }
        .chat-panel header { padding: 14px 16px; border-bottom: 1px solid var(--line); display: grid; gap: 2px; background: #111; position: relative; } .chat-panel header::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: var(--grad); }
        .chat-list { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
        .msg { max-width: 86%; padding: 10px 13px; border-radius: 14px; font-size: .93rem; white-space: pre-wrap; line-height: 1.5; }
        .msg.bot { background: #1c1c1c; color: #efefef; border-bottom-left-radius: 4px; }
        .msg.md { white-space: normal; } .msg.md p { margin: 0 0 .5em; } .msg.md p:last-child, .msg.md ul:last-child, .msg.md ol:last-child { margin-bottom: 0; } .msg.md ul, .msg.md ol { margin: 0 0 .5em; padding-left: 1.15em; list-style: disc; } .msg.md ol { list-style: decimal; } .msg.md li { margin: .15em 0; } .msg.md strong { color: #fff; } .msg.md a { color: var(--teal-l); } .msg.md h2, .msg.md h3 { font-size: 1rem; margin: .4em 0 .3em; }
        .msg.me { align-self: flex-end; background: #fff; color: #0c0c0c; border-bottom-right-radius: 4px; }
        .chat-panel form { display: flex; gap: 8px; padding: 10px; border-top: 1px solid var(--line); }
        .chat-panel .input { padding: 10px 12px; }
        .dots { display: inline-flex; gap: 4px; } .dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); animation: blink 1s infinite; } .dots i:nth-child(2) { animation-delay: .15s } .dots i:nth-child(3) { animation-delay: .3s }
        @keyframes blink { 0%,100% { opacity: .25 } 50% { opacity: 1 } }
        @media (max-width: 520px) { .chat-fab { right: 14px; bottom: 14px; } .chat-panel { right: 16px; bottom: 80px; } }
      `}</style>
    </>
  );
}
