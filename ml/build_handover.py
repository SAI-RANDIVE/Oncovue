"""
CONFIDENTIAL: builds handover/Oncovue_Access_and_Handover.html (+ PDF via ml/render_pdf.mjs).
Secret values are read from web/.env.local and an optional handover/extra.env, never hard-coded here.
handover/ is git-ignored.

  python ml/build_handover.py && node ml/render_pdf.mjs handover/Oncovue_Access_and_Handover.html handover/Oncovue_Access_and_Handover.pdf
"""
import html
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "handover"
OUT.mkdir(exist_ok=True)


def read_env(p):
    d = {}
    if p.exists():
        for line in p.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                d[k.strip()] = v.strip()
    return d


env = read_env(ROOT / "web" / ".env.local")
extra = read_env(OUT / "extra.env")   # GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SUPABASE_DB_PASSWORD, DEMO_PASSWORD ...
e = html.escape
val = lambda k, src=None: f"<code>{e((src or env).get(k, '—'))}</code>"
SITE = "https://oncovue.vercel.app"


def table(head, rows):
    th = "".join(f"<th>{h}</th>" for h in head)
    tr = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f'<table class="tbl"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'


accounts = table(["Service", "Link", "Login / account", "Used for"], [
    ["Live website", f'<a href="{SITE}">{SITE}</a>', "Demo: <code>shauryaveerdaryani7+demo@gmail.com</code> / " + val("DEMO_PASSWORD", extra), "The app itself"],
    ["GitHub (code)", '<a href="https://github.com/SAI-RANDIVE/Oncovue">github.com/SAI-RANDIVE/Oncovue</a>', "GitHub user <code>SAI-RANDIVE</code> (private repo)", "Source code + 8-bit model files; every push redeploys"],
    ["Vercel (hosting)", '<a href="https://vercel.com/dashboard">vercel.com/dashboard</a>', "Sign in with GitHub <code>SAI-RANDIVE</code>; project <code>oncovue</code>", "Website (public) + AI service (private)"],
    ["Supabase (database, login, photos)", '<a href="https://supabase.com/dashboard/project/scocsoukquxratrayklv">project scocsoukquxratrayklv</a>', "Supabase account that created the project; region: Sydney (ap-southeast-2)", "Auth, Postgres (RLS), private storage bucket <code>scans</code>"],
    ["Google Cloud (OAuth + Gemini)", '<a href="https://console.cloud.google.com/auth/clients">console.cloud.google.com</a>', "Google account that owns project no. <code>832184778594</code>", "Google sign-in client; Gemini API key"],
    ["Google AI Studio (Gemini key)", '<a href="https://aistudio.google.com/apikey">aistudio.google.com/apikey</a>', "Same Google account", "Chatbot, articles, photo explanation"],
    ["Gmail (sending email)", '<a href="https://myaccount.google.com/apppasswords">App passwords</a>', f"{val('SMTP_USER')}", "PDF reports by email; Supabase auth emails (custom SMTP)"],
    ["Kaggle (training)", '<a href="https://www.kaggle.com/code/sairanadive/oncoscope-train">kaggle.com/sairanadive</a>', "Kaggle user <code>sairanadive</code>", "GPU training notebook + private datasets"],
])

secrets = table(["Name", "Value", "Where it is set", "How to rotate"], [
    ["NEXT_PUBLIC_SUPABASE_URL", val("NEXT_PUBLIC_SUPABASE_URL"), "Vercel env, web/.env.local", "Fixed per project"],
    ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", val("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), "Vercel env, web/.env.local", "Supabase → Project Settings → API Keys (public by design; safe in browser)"],
    ["Supabase database password", val("SUPABASE_DB_PASSWORD", extra), "Supabase only (used for SQL scripts)", "Supabase → Project Settings → Database → Reset password"],
    ["ML_API_KEY (website ↔ AI service)", val("ML_API_KEY"), "Vercel env (both services read it), web/.env.local, api/.env", "Generate a new random string; update Vercel + both local files"],
    ["GEMINI_API_KEY", val("GEMINI_API_KEY"), "Vercel env, web/.env.local", "AI Studio → API keys → delete + create; update Vercel"],
    ["GEMINI_MODEL / GEMINI_MODEL_FAST", val("GEMINI_MODEL") + " / " + val("GEMINI_MODEL_FAST"), "Vercel env", "Change if Google retires a model"],
    ["SMTP_USER / SMTP_PASS (Gmail app password)", val("SMTP_USER") + "<br>" + val("SMTP_PASS"), "Vercel env, web/.env.local, Supabase SMTP", "Google Account → Security → App passwords → revoke + create"],
    ["Google OAuth Client ID", val("GOOGLE_CLIENT_ID", extra), "Supabase → Auth → Providers → Google", "Google Cloud → Clients (ID is not secret)"],
    ["Google OAuth Client Secret", val("GOOGLE_CLIENT_SECRET", extra), "Supabase → Auth → Providers → Google", "Google Cloud → Clients → add secret, delete old"],
    ["Kaggle API token", "<code>~/.kaggle/access_token</code> on the developer laptop", "Developer laptop only", "kaggle.com → Settings → API → expire + create"],
    ["VERCEL_SUPPORT_LARGE_FUNCTIONS", "<code>1</code>", "Vercel env", "Needed: AI service bundle ≈ 600 MB"],
    ["GUEST_MODE / NEXT_PUBLIC_GUEST_MODE", "<code>0</code>", "Vercel env", "Keep 0 (1 = demo without login)"],
])

handover = table(["#", "Step", "Who", "Done"], [
    ["1", "Client tests the live site using the checklist in section C and shares one consolidated feedback list (within 7 days)", "Client", "☐"],
    ["2", "In-scope corrections completed and redeployed", "Project Buddyy", "☐"],
    ["3", "Final payment (milestone 3 of the proposal: 20% = ₹5,600)", "Client", "☐"],
    ["4", "GitHub: transfer repository to the client (Settings → Transfer ownership) or add client as Admin", "Project Buddyy", "☐"],
    ["5", "Vercel: invite client to the project / transfer project to the client's Vercel account", "Project Buddyy", "☐"],
    ["6", "Supabase: invite client to the organization as Owner (Organization → Team), then remove developer access if wanted", "Project Buddyy", "☐"],
    ["7", "Google Cloud: add client as Owner of project 832184778594 (IAM) or create new OAuth client + Gemini key in the client's account", "Both", "☐"],
    ["8", "Rotate every secret in section B (they were shared during development) and update Vercel env → Redeploy", "Client (with support)", "☐"],
    ["9", "Change or delete the demo account; make the client an admin (SQL below)", "Client", "☐"],
    ["10", "Optional: verify Google branding (\"Sign in to Oncovue\"), add a custom domain, move to Pro tiers for pilots", "Client", "☐"],
])

testing = table(["#", "What to test", "Expected result", "OK?"], [
    ["1", f"Open {SITE} on phone and laptop", "Splash animation, then home page; English/हिन्दी switch works", "☐"],
    ["2", "Sign up with email; then log out and log in. Also try “Continue with Google”", "Confirmation email arrives; login lands on New scan", "☐"],
    ["3", "New scan with a clear mouth photo, answer the 4 questions", "Result in ~5 s (first scan after idle ~15 s): level, score, heatmap, suggestions", "☐"],
    ["4", "Upload a non-mouth photo (selfie, document, flower)", "Rejected with “not a mouth photo”; nothing saved", "☐"],
    ["5", "Upload a very blurry or dark photo", "Asked to retake with a specific tip", "☐"],
    ["6", "Click “Explain this photo”", "Plain-language description appears (Gemini)", "☐"],
    ["7", "Download report; click “Email me this report”", "A4 PDF downloads; email with PDF arrives", "☐"],
    ["8", "My scans; open and delete a scan", "History lists scans; delete removes it", "☐"],
    ["9", "Find a clinic: Use my location / search “Pune”", "Map with nearby clinics + recommended centres", "☐"],
    ["10", "Articles: open a topic; ask for a custom topic", "Article written in ~10–30 s (cached afterwards)", "☐"],
    ["11", "Chatbot: ask an oral-health and a general question", "Helpful answers; no diagnosis", "☐"],
    ["12", "Switch to हिन्दी and repeat a scan + report", "Whole app and PDF in Hindi", "☐"],
    ["13", "Account: change name/language, toggle email reports", "Saved", "☐"],
    ["14", "Admin (after making yourself admin): stats, clinics, FAQs", "Admin dashboard works", "☐"],
])

admin_sql = "update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'CLIENT_EMAIL');"

page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Oncovue — Access &amp; Handover (Confidential)</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700&family=Fraunces:opsz,wght@9..144,700&family=JetBrains+Mono&display=swap" rel="stylesheet">
<style>
@page {{ size: A4; margin: 20mm 14mm 18mm; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ font-family: "DM Sans", Arial, sans-serif; font-size: 9.6pt; color: #1b2a44; line-height: 1.45; margin: 0; }}
h1 {{ font-family: Fraunces, Georgia, serif; color: #0d2347; font-size: 22pt; margin: 0 0 4px; }}
h2 {{ font-family: Fraunces, Georgia, serif; color: #0d2347; font-size: 14pt; margin: 18px 0 8px; padding-bottom: 4px; border-bottom: 2px solid #0a7cf0; break-after: avoid; }}
.conf {{ display: inline-block; background: #c0392b; color: #fff; font-weight: 700; font-size: 8.5pt; letter-spacing: .08em; padding: 3px 8px; border-radius: 4px; }}
.tbl {{ width: 100%; border-collapse: collapse; margin: 6px 0 10px; font-size: 8.8pt; }}
.tbl th {{ background: #14336a; color: #fff; text-align: left; padding: 5px 7px; }}
.tbl td {{ padding: 4px 7px; border-bottom: 1px solid #e6eaf2; vertical-align: top; word-break: break-word; }}
.tbl tr {{ break-inside: avoid; }} .tbl tr:nth-child(even) td {{ background: #f7f9fd; }}
.tbl td:first-child, .tbl th:first-child {{ min-width: 6mm; }}
code {{ font-family: "JetBrains Mono", Consolas, monospace; font-size: 8pt; background: #f2f6fc; padding: 1px 3px; border-radius: 3px; word-break: break-all; }}
a {{ color: #0a7cf0; text-decoration: none; }}
.note {{ background: #fff4dc; border-left: 3px solid #ffb020; padding: 7px 10px; font-size: 9pt; margin: 8px 0; }}
.head {{ display: flex; gap: 14px; align-items: center; margin-bottom: 8px; }} .head img {{ width: 18mm; }}
</style></head><body>
<div class="head"><img src="../docs/handbook/pb-logo.svg" alt=""><div><span class="conf">CONFIDENTIAL — SHARE PRIVATELY</span>
<h1>Oncovue — Access, Keys &amp; Handover</h1><div>Prepared for Shauryaveer Daryani · Proposal PBINV2026PRO007 · {date.today().strftime('%d %B %Y')}</div></div></div>
<div class="note">This sheet contains passwords and API keys. Send it only through a private channel (not a group chat or email thread with others),
and rotate every secret after handover (section D, step 8). Do not upload it to GitHub.</div>
<h2>A. Accounts &amp; logins</h2>{accounts}
<h2>B. API keys &amp; secrets</h2>{secrets}
<h2>C. Client testing checklist</h2>{testing}
<h2>D. Handover checklist</h2>{handover}
<p>Make an account admin (Supabase → SQL Editor):<br><code>{e(admin_sql)}</code></p>
<p class="note">After every change to environment variables in Vercel: Deployments → ⋯ → Redeploy. Supabase free projects pause after 7 days without activity. Open the dashboard to resume.</p>
</body></html>"""
(OUT / "Oncovue_Access_and_Handover.html").write_text(page, encoding="utf-8")
print("wrote", OUT / "Oncovue_Access_and_Handover.html")
missing = [k for k in ("DEMO_PASSWORD", "SUPABASE_DB_PASSWORD", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET") if k not in extra]
if missing:
    print("handover/extra.env is missing:", ", ".join(missing))
