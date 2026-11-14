# Oncovue — Deployment & handover guide

Everything runs on free tiers, with no credit card needed:

| Part | What it is | Host |
|---|---|---|
| `web/` | Next.js website + server routes (login, scans, chatbot, articles, email) | **Vercel**, public service `web` |
| `api/` | Python model service (3-model ensemble, 8-bit, + safety gate; ~313 MB of models) | **Vercel**, private service `api` in the **same project** |
| Database / login / photo storage | Supabase project `scocsoukquxratrayklv` (already set up) | **Supabase** |

The root `vercel.json` defines the two Vercel **Services**. Only `web` is public. `api` has no public URL; Vercel injects its
private address into the website as `ML_API_URL` (a "binding"), so nobody else can call the model.

The models were compressed to 8-bit (`ml/quantize_models.py`) so they fit Vercel's free function size limit and GitHub's
100 MB file limit. On all 318 test photos the scores are unchanged: 92.1 % accuracy, AUC 0.958, the same as the full-size models
(`ml/artifacts/compare_v2_int8.json`).

**Trade-off:** the model service sleeps when idle. The first scan after a quiet period takes ~10–20 s (cold start), later
scans ~3–6 s. The website waits up to 90 s, so the user just sees "Analysing…".

### Other hosts compared (if the client later wants no cold starts)

| Host | Model API (~1.2 GB RAM) | Cost |
|---|---|---|
| Vercel Services (current) | ✅ 2 GB / 1 vCPU functions | Free (Hobby, non-commercial). Pro $20/mo for business use |
| Railway | ✅ always on | ~$10–20/mo |
| Google Cloud Run | ✅ 2 GiB | Free tier, but needs a billing card |
| Render | ❌ free 512 MB too small; Standard 2 GB ≈ $25/mo | — |
| Hugging Face Spaces | Docker Spaces are no longer free | — |

`api/Dockerfile` still works for Railway / Cloud Run / any Docker host.

---

## 1. Put the code on GitHub (private repo)

1. github.com → **New repository** → name `oncovue` → **Private** → do not add a README → Create.
2. In a terminal in the project folder (`E:\Cancer`):
   ```bash
   git add .
   git commit -m "Oncovue: oral screening web app, model API, training pipeline"
   git branch -M main
   git remote add origin https://github.com/<your-username>/oncovue.git
   git push -u origin main
   ```
   `.gitignore` keeps out every secret (`.env`, `.env.local`, `api/.env`), datasets and virtual environments.
   The 8-bit model files in `api/model/` are committed on purpose (Vercel builds from the repo), so keep the repo **private**.
3. To hand over to the client: repo **Settings → Collaborators → Add people** (their GitHub username), or
   **Settings → Transfer ownership** to move the repo into their account.

## 2. Supabase (already configured: tables, security rules, storage, FAQs, centres)

Dashboard: https://supabase.com/dashboard/project/scocsoukquxratrayklv

1. **Authentication → URL Configuration**
   - Site URL: your Vercel URL (e.g. `https://oncovue.vercel.app`); use `http://localhost:3000` until you deploy.
   - Redirect URLs: add `http://localhost:3000/**` and `https://oncovue.vercel.app/**`.
2. **Authentication → Emails → SMTP Settings** → enable custom SMTP (Supabase's built-in mailer only sends ~2 emails/hour):
   host `smtp.gmail.com`, port `465`, username = the Gmail address, password = the Gmail **App Password**,
   sender name `Oncovue`. Sign-up confirmation and password-reset emails then come from that Gmail.
3. **Make an admin** (after that person has signed in once). In **SQL Editor**:
   ```sql
   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'admin@example.com');
   ```
4. Schema changes later: edit `supabase/schema.sql` (safe to re-run) and run it in the SQL Editor.

## 3. Google sign-in

**Google Cloud Console** (https://console.cloud.google.com, project of the OAuth client):
1. **APIs & Services → Credentials → your OAuth 2.0 Client ID (Web application)**
   - Authorised JavaScript origins: `http://localhost:3000`, `https://oncovue.vercel.app`
   - Authorised redirect URIs: `https://scocsoukquxratrayklv.supabase.co/auth/v1/callback`
2. **Google Auth Platform → Audience**: the app is in *Testing*, so only listed test users can sign in.
   Add test users now, or click **Publish app** for everyone. Only the basic scopes (email, profile) are used, so Google does not require a review.
3. **Branding**: app name *Oncovue*, support email, logo, and links to the home page and privacy page.

**Supabase** → **Authentication → Sign In / Providers → Google** → enable it → paste the **Client ID** and **Client Secret** → Save.
The "Continue with Google" button on `/auth` then works. The user's Google name and photo fill their profile automatically.

## 4. Deploy both services on Vercel (free)

1. https://vercel.com → **Continue with GitHub** (account that owns the repo) → **Add New → Project** → import `Oncovue`.
2. Keep **Root Directory = `./`**. Vercel reads `vercel.json` and shows two services: `web` (Next.js, public) and `api` (FastAPI, internal).
3. **Environment Variables** → add `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` (the model service bundle is ≈ 600 MB; Vercel's large-function support lifts the 500 MB limit) → *Paste .env* → paste `web/.env.local`, then:
   - **remove** `ML_API_URL` (Vercel sets it automatically through the binding)
   - keep `ML_API_KEY` (both services use it: the website sends it, the model service checks it)
   - set `NEXT_PUBLIC_SITE_URL` to the project URL, e.g. `https://oncovue.vercel.app`
   - `GUEST_MODE=0`, `NEXT_PUBLIC_GUEST_MODE=0`
4. **Deploy** (~3–5 min). Open the URL, log in, run a scan. The first scan wakes the model service (~15 s).
5. Then put the URL into Supabase (step 2.1) and Google (step 3.1).

Every `git push` to `main` redeploys both services.

## 5. Updating the model later

Retrain → `python ml/compare_models.py ...` → quantize with
`python ml/quantize_models.py <in.onnx> <out.onnx>` → check accuracy again → copy into `api/model/` → commit → push.

## 6. Environment variables (reference)

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | web | Supabase project (publishable key is safe in the browser; data is protected by RLS) |
| `NEXT_PUBLIC_SITE_URL` | web | Link used in report emails |
| `ML_API_URL` | web | Model service address. Set automatically on Vercel (binding); `http://127.0.0.1:8000` locally |
| `ML_API_KEY` | web + api | Shared secret between website and model service |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODEL_FAST` | web | Chatbot (fast model), Articles and photo explanation (smart model) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | web | Emailing PDF reports (Gmail App Password) |
| `GUEST_MODE`, `NEXT_PUBLIC_GUEST_MODE` | web | `1` only for demos without login. Keep `0` in production |
| `CORS_ORIGINS` | api | Only needed if a browser calls the API directly (not the case on Vercel) |

## 7. Free extras from Google Cloud Console (same project as the OAuth client)

- **Gemini API** (already used): chatbot, Articles and AI photo explanations. Free tier with daily limits.
- **Grounding with Google Search**: lets Articles cite live sources, prices and news. Our current key gets "quota exceeded"
  for search, so articles are written as general explainers without prices. Enabling billing on the project
  (AI Studio → API key → *Set up billing*) unlocks it, and a small free daily allowance applies.
- **Cloud Run**: can host the model API (free tier ≈ 2 million requests/month), but needs a billing account.
- **Google Analytics 4** (free): visitor statistics. Add the measurement ID to the site if the client wants it.
- **Maps Embed API**: free, unlimited embedded maps. We already use OpenStreetMap, so this is optional.
- **reCAPTCHA / Cloud Armor**: bot protection if the site gets abused.

## 8. Before handing to the client: security checklist

- [ ] **Rotate every secret that was shared in chat or screenshots**: Gemini API key, Gmail App Password,
      Google OAuth client secret, Supabase database password, Kaggle token. Put the new values only in `.env.local`,
      Vercel and the Supabase dashboard.
- [ ] Generate a fresh `ML_API_KEY` (`python -c "import secrets;print(secrets.token_urlsafe(32))"`) and set it in Vercel.
- [ ] `GUEST_MODE=0` in production.
- [ ] Delete the demo account (`shauryaveerdaryani7+demo@gmail.com`) from Supabase → Authentication → Users if not needed.
- [ ] Supabase free projects pause after 7 days without activity. Open the dashboard or the site weekly, or upgrade.
