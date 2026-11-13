# Oncovue — Deployment & handover guide

Three parts are hosted separately:

| Part | What it is | Recommended host | Cost |
|---|---|---|---|
| `web/` | Next.js website + server routes (login, scans, chatbot, articles, email) | **Vercel** | Free (Hobby) |
| `api/` | Python model service (3-model ensemble + safety gate, ~1.2 GB RAM) | **Hugging Face Spaces** (Docker) | Free (2 vCPU, 16 GB) |
| Database / login / photo storage | Supabase project `scocsoukquxratrayklv` (already set up) | **Supabase** | Free |

### Why these hosts (Railway / Render / Vercel compared)

| Host | Website (Next.js) | Model API (needs ~1.2 GB RAM) | Notes |
|---|---|---|---|
| **Vercel** | ✅ Best: made by the Next.js team, free, auto-deploys from GitHub | ❌ Can't run a 300 MB Python model | Hobby plan is for non-commercial use; client business use → Pro ($20/mo) |
| **Hugging Face Spaces** | — | ✅ Free 16 GB CPU container | Sleeps after ~48 h idle; first scan after sleep takes ~1 min |
| **Railway** | ✅ Works | ✅ Works (Dockerfile) | No free tier: Hobby $5/mo + usage; the API alone is roughly $10–20/mo. Never sleeps |
| **Render** | ✅ Free static/web service | ❌ Free tier is 512 MB RAM (too small); needs Standard 2 GB ≈ $25/mo | Free services sleep after 15 min |
| **Google Cloud Run** | ✅ Works | ✅ Works with 2 GiB memory; free tier covers light traffic | Needs a billing account (card) even within the free tier; cold start ~20 s |

**Recommendation:** Vercel (website) + Hugging Face Spaces (model API) + Supabase. Total ₹0/month.
If the client wants no sleep or cold starts, move only the API to Railway (~$10–20/month).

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
   `.gitignore` already keeps out every secret (`.env`, `.env.local`, `api/.env`), datasets, virtual environments and the
   large model files (`*.onnx`). The model files are uploaded straight to Hugging Face in step 3.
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

## 4. Model API → Hugging Face Spaces (free)

1. https://huggingface.co → **New Space** → name `oncovue-api`, SDK **Docker**, hardware **CPU basic (free)**, visibility **Private**.
2. Upload the `api/` folder contents, including the large model files:
   ```bash
   pip install -U huggingface_hub
   huggingface-cli login                                   # paste a "write" token from hf.co/settings/tokens
   huggingface-cli upload <hf-username>/oncovue-api ./api . --repo-type=space --exclude ".venv/*" ".env" "__pycache__/*"
   ```
   This must include `model/model.onnx`, `model/ensemble/*.onnx`, `model/train_embeddings.npy`, `model/model_meta.json` and `model/gate/*`.
3. Space **Settings → Variables and secrets**:
   - Secret `ML_API_KEY` = a long random string, the same value as in Vercel
   - Variable `CORS_ORIGINS` = `https://oncovue.vercel.app`
4. Wait for the build (about 5 min), then open `https://<hf-username>-oncovue-api.hf.space/health`. It should return
   `{"ok":true,"model":"oncovue-v2-ensemble-384"}`.

*Railway alternative:* New Project → Deploy from GitHub repo → root directory `api` (it uses the Dockerfile) → set the same
two variables → upload the model files via a Railway volume, or commit them with Git LFS on a separate deploy branch.

## 5. Website → Vercel (free)

1. https://vercel.com → **Add New → Project** → import the GitHub repo → **Root Directory: `web`** → Framework: Next.js.
2. **Environment Variables**: copy every line from `web/.env.local`, with these changes:
   - `ML_API_URL` = `https://<hf-username>-oncovue-api.hf.space`
   - `NEXT_PUBLIC_SITE_URL` = `https://oncovue.vercel.app` (your real domain)
   - `GUEST_MODE=0` and `NEXT_PUBLIC_GUEST_MODE=0`
3. Deploy. Then put the final URL in Supabase (step 2.1), Google (step 3.1) and Hugging Face `CORS_ORIGINS` (step 4.3).
4. Optional custom domain: Vercel → Project → **Settings → Domains**.

Every `git push` to `main` redeploys the website automatically.

## 6. Environment variables (reference)

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | web | Supabase project (publishable key is safe in the browser; data is protected by RLS) |
| `NEXT_PUBLIC_SITE_URL` | web | Link used in report emails |
| `ML_API_URL`, `ML_API_KEY` | web + api | Model service address and shared secret |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODEL_FAST` | web | Chatbot (fast model), Articles and photo explanation (smart model) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | web | Emailing PDF reports (Gmail App Password) |
| `GUEST_MODE`, `NEXT_PUBLIC_GUEST_MODE` | web | `1` only for demos without login. Keep `0` in production |
| `CORS_ORIGINS` | api | Website URL allowed to call the API |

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
      Vercel, Hugging Face and the Supabase dashboard.
- [ ] Generate a fresh `ML_API_KEY` (`python -c "import secrets;print(secrets.token_urlsafe(32))"`) and set it in both Vercel and Hugging Face.
- [ ] `GUEST_MODE=0` in production.
- [ ] Delete the demo account (`shauryaveerdaryani7+demo@gmail.com`) from Supabase → Authentication → Users if not needed.
- [ ] Supabase free projects pause after 7 days without activity. Open the dashboard or the site weekly, or upgrade.
