import "server-only";
import nodemailer from "nodemailer";

let transport: nodemailer.Transporter | null = null;

export const mailEnabled = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);

function transporter() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

export async function sendMail(m: { to: string; subject: string; html: string; text: string; attachments?: { filename: string; content: Buffer; contentType: string }[] }) {
  return transporter().sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, ...m });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Simple, email-client-safe layout (tables + inline styles). */
export function reportEmail(o: { name: string; level: string; levelText: string; advice: string; date: string; link: string; lang: "en" | "hi" }) {
  const hi = o.lang === "hi";
  const L = hi
    ? { hello: "नमस्ते", intro: "आपकी Oncovue जाँच रिपोर्ट इस ईमेल के साथ PDF में संलग्न है।", result: "परिणाम", open: "ऑनलाइन रिपोर्ट खोलें", disc: "यह एक शैक्षणिक प्रोटोटाइप है, चिकित्सा निदान नहीं। किसी भी चिंता के लिए डेंटिस्ट या डॉक्टर से मिलें।", quit: "तंबाकू छोड़ने में मदद: 1800-11-2356 (मुफ़्त)" }
    : { hello: "Hello", intro: "Your Oncovue screening report is attached to this email as a PDF.", result: "Result", open: "Open the report online", disc: "Oncovue is an educational prototype, not a medical diagnosis. Please see a dentist or doctor about any concern.", quit: "Free help to quit tobacco: 1800-11-2356" };
  const subject = hi ? `आपकी Oncovue रिपोर्ट — ${o.level}` : `Your Oncovue report — ${o.level}`;
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f2;font-family:Arial,Helvetica,sans-serif;color:#222">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0c0c0c;padding:20px 28px;color:#fafafa;font-size:20px;font-weight:bold;letter-spacing:-0.3px">Oncovue</td></tr>
<tr><td style="height:3px;background:linear-gradient(90deg,#ffe776,#ffd400,#c9c93c,#86ca8a,#78d0cd);background-color:#ffd400"></td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 12px;font-size:16px">${L.hello} ${esc(o.name)},</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.55">${L.intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f4;border-radius:10px"><tr><td style="padding:16px 18px">
<div style="font-size:12px;color:#666;text-transform:uppercase;letter-spacing:.6px">${L.result} · ${esc(o.date)}</div>
<div style="font-size:18px;font-weight:bold;margin:6px 0">${esc(o.level)}</div>
<div style="font-size:14px;line-height:1.5;color:#333">${esc(o.levelText)}</div>
<div style="font-size:14px;line-height:1.5;color:#333;margin-top:8px">→ ${esc(o.advice)}</div>
</td></tr></table>
<p style="margin:22px 0"><a href="${esc(o.link)}" style="display:inline-block;background:#0c0c0c;color:#ffffff;text-decoration:none;padding:11px 20px;border-radius:999px;font-size:14px">${L.open}</a></p>
<p style="margin:0 0 8px;font-size:12px;color:#777;line-height:1.5">${L.disc}</p>
<p style="margin:0;font-size:12px;color:#777">${L.quit}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${L.hello} ${o.name},\n\n${L.intro}\n\n${L.result}: ${o.level} (${o.date})\n${o.levelText}\n${o.advice}\n\n${L.open}: ${o.link}\n\n${L.disc}\n${L.quit}`;
  return { subject, html, text };
}
