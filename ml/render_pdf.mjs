// Render docs/handbook/handbook.html to PDF with Microsoft Edge (headless, DevTools protocol).
// usage: node ml/render_pdf.mjs [in.html] [out.pdf]
import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const inp = resolve(process.argv[2] ?? "docs/handbook/handbook.html");
const out = resolve(process.argv[3] ?? "docs/Oncovue_Project_Report_Handbook.pdf");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const port = 9700 + Math.floor(Math.random() * 200);
const edge = spawn(EDGE, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "edgepdf-"))}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send("Page.enable");
await send("Page.navigate", { url: pathToFileURL(inp).href });
await sleep(1500);
for (let i = 0; i < 60; i++) {
  const r = await send("Runtime.evaluate", { expression: "document.readyState==='complete' && document.fonts.status==='loaded' && [...document.images].every(i=>i.complete)", returnByValue: true });
  if (r?.result?.value) break;
  await sleep(500);
}
await sleep(800);
const head = `<div style="width:100%;font-family:Arial;font-size:7.5pt;color:#0d2347;padding:0 15mm;display:flex;justify-content:space-between;">
  <b>PROJECT BUDDYY</b><span>Proposal Ref: PBINV2026PRO007 &nbsp;·&nbsp; ${process.env.PDF_TITLE || "Oncovue Project Report"}</span></div>`;
const foot = `<div style="width:100%;font-family:Arial;font-size:7.5pt;color:#5b6980;padding:0 15mm;display:flex;justify-content:space-between;">
  <span><span style="color:#0a7cf0;text-decoration:underline">Project Buddyy</span> &nbsp;|&nbsp; Your Project Our Priority</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;
const r = await send("Page.printToPDF", {
  paperWidth: 8.27, paperHeight: 11.69, printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: head, footerTemplate: foot,
});
if (!r?.data) { console.error("printToPDF failed", r); process.exit(1); }
writeFileSync(out, Buffer.from(r.data, "base64"));
console.log("wrote", out, Math.round(Buffer.from(r.data, "base64").length / 1024), "KB");
ws.close(); edge.kill(); process.exit(0);
