# Oncovue — AI-Powered Oral Cancer Risk Assessment (educational prototype)

Upload a photo of a mouth lesion, answer four questions, and get a preliminary AI assessment
(Low / Some / High concern) with a heatmap, personalised suggestions, a plain-language AI explanation,
a downloadable PDF report that can also be emailed automatically, a clinic finder, AI-written health articles
and a chatbot, in English and Hindi. Sign in with email or Google.

**Deploying or handing over? See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).** Model accuracy: [docs/MODEL_REPORT.md](docs/MODEL_REPORT.md).

> **Medical disclaimer:** Oncovue is an educational prototype, not a diagnostic device. The AI result is
> preliminary and cannot confirm or rule out oral cancer. Always consult a qualified dentist or doctor.

## Architecture

```
Browser (Next.js 16, Vercel) ──► /api/analyze (Next route, checks login) ──► Model API (FastAPI + ONNX 3-model ensemble, private Vercel service)
        │                                   │                                   1. safety gate: NSFW ViT + CLIP "is this a mouth?"
        │                                   │                                   2. quality: resolution, darkness, blur
        │                                   │                                   3. ConvNeXt-Tiny ×2 + EfficientNetV2-S, flip TTA + heatmap
        │                                   │                                   4. out-of-distribution check (embedding similarity)
        │                                   ▼
        ├────────────► Supabase: Auth (email + Google) · Postgres (Row Level Security) · private Storage bucket "scans"
        ├── /api/chat, /api/articles, /api/explain ──► Google Gemini (chatbot, articles, photo explanation)
        └── /api/report/email ──► Gmail SMTP (PDF report to the user's own address)
```

Nothing is stored unless the image passes every gate. Each user can only read their own scans (RLS).

| Folder | What |
|---|---|
| `web/` | Next.js app: landing + splash, scan flow, results, AI explanation, history, PDF report (download/email), clinic finder (OpenStreetMap), articles, learn/FAQ, chatbot, admin |
| `api/` | FastAPI inference service + Dockerfile (models in `api/model/`) |
| `ml/` | Data preparation, training, gate calibration, external validation, Kaggle/Colab GPU training |
| `supabase/` | `schema.sql` (tables, RLS, storage) and `seed.sql` (FAQs, centres) |
| `docs/` | Model & dataset report, deployment guide, sample PDF reports |

## 1. Supabase (database, login, storage)

Already set up for project `scocsoukquxratrayklv`: `supabase/schema.sql` and `supabase/seed.sql` have been applied.
For a new project: SQL Editor → run `schema.sql`, then `seed.sql`. Auth URLs, Google provider and SMTP: see `docs/DEPLOYMENT.md`.

## 2. Environment variables

Copy `web/.env.example` → `web/.env.local` and fill it in (full table in `docs/DEPLOYMENT.md`).
`api/.env`: `ML_API_KEY=<same value as the website>` and `CORS_ORIGINS=http://localhost:3000`.

## 3. Run locally (Windows)

```bash
# model API (needs the model files in api/model, they are not in git)
cd api
python -m venv .venv && .venv\Scripts\pip install -r requirements.txt
set -a && . ./.env && set +a                                  # Git Bash: load ML_API_KEY / CORS_ORIGINS
.venv/Scripts/python -m uvicorn app:app --port 8000

# website
cd web
npm install
npm run dev                                                  # http://localhost:3000
```

## 4. Deploy

Vercel (website + private model service, one project) + Supabase, all on free tiers with no card. Step-by-step, including
GitHub, Google sign-in, SMTP and a Railway / Render / Cloud Run comparison: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## 5. Re-training the model

```bash
cd ml && python -m venv .venv && .venv\Scripts\pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
.venv\Scripts\pip install timm albumentations opencv-python-headless scikit-learn pandas matplotlib onnx onnxruntime onnxscript imagehash kaggle transformers
python ml/prepare_data.py                      # downloads must be in data/raw (see docs/MODEL_REPORT.md)
python ml/train.py --backbone efficientnet_b0 --img 256 --epochs 25      # CPU ~1 h
python ml/build_gate.py                        # calibrate the "is this a mouth?" gate
python ml/external_validation.py data/external/zaidpy
```
GPU options: `python ml/kaggle/build_kernel.py && kaggle kernels push -p ml/kaggle/kernel` (Kaggle, 30 h/week free)
or open `ml/colab/Oncovue_Colab.ipynb` in Google Colab (T4) and *Run all*.
Compare runs on identical images: `python ml/compare_models.py v1=ml/artifacts/<run> v2=...` (writes `ml/artifacts/compare_v2.json`).
Deploy: primary model's `model.onnx`, `model_meta.json`, `train_embeddings.npy` → `api/model/`; extra ensemble members → `api/model/ensemble/*.onnx`
(their averaged thresholds go in `model_meta.json` → `ensemble`).
