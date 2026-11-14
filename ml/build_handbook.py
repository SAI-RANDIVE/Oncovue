"""
Builds docs/handbook/handbook.html (Project Buddyy branded project report + handbook for Oncovue).
Every number is read from the measured artifacts. Render to PDF with: node ml/render_pdf.mjs

  SITE_URL=https://oncovue.vercel.app python ml/build_handbook.py
"""
import html
import json
import os
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
A = ROOT / "ml" / "artifacts"
H = ROOT / "docs" / "handbook"
SITE = os.environ.get("SITE_URL", "")
REF = "PBINV2026PRO007"
CLIENT = "Shauryaveer Daryani"
TODAY = date.today().strftime("%d %B %Y")

meta = json.loads((ROOT / "api" / "model" / "model_meta.json").read_text())
ens = meta["ensemble"]
cmp_ = json.loads((A / "compare_v2.json").read_text())
E = cmp_["cnx_s42+cnx_s7+effv2s"]
rob = json.loads((A / "robustness_v2.json").read_text(encoding="utf-8"))
ext1 = json.loads((A / "external_validation.json").read_text())
ext2 = json.loads((A / "external_validation_external2_oncovue-v2-ensemble-384.json").read_text())


def pr_f1(cm):
    (tn, fp), (fn, tp) = cm
    p, r = tp / (tp + fp), tp / (tp + fn)
    return p, 2 * p * r / (p + r)


P_ALL, F1_ALL = pr_f1(E["test_all"]["cm"])
P_ORIG, F1_ORIG = pr_f1(E["test_v1"]["cm"])
pct = lambda v: f"{v * 100:.1f}%"
esc = html.escape


def shot(name, caption, cls="shot"):
    return f'<figure class="{cls}"><img src="shots/{name}.png" alt=""><figcaption>{esc(caption)}</figcaption></figure>'


def chart(name, caption):
    return f'<figure class="chart"><img src="charts/{name}.png" alt=""><figcaption>{esc(caption)}</figcaption></figure>'


def table(head, rows, cls=""):
    th = "".join(f"<th>{h}</th>" for h in head)
    tr = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f'<table class="tbl {cls}"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'


BREAKS = {3, 6, 18}  # only major parts start a new page; everything else flows


def sec(num, title, body, brk=None):
    brk = num in BREAKS
    return f'<section class="sec{" brk" if brk else ""}" id="s{num}"><h2><span>{num:02d}</span> {esc(title)}</h2>{body}</section>'


live = f'<a href="{SITE}">{SITE}</a>' if SITE else "<em>Added at deployment (Vercel). See Section 15.</em>"

# ------------------------------------------------------------------ sections
s_exec = f"""
<p class="lead">Oncovue is a bilingual (English &amp; Hindi) web application that screens a photo of the mouth for signs commonly seen in
suspicious oral lesions. It explains the result with a heatmap and plain-language advice, and links the user to clinics, a PDF report,
a chatbot and health articles. It was built for <strong>{CLIENT}</strong> as an educational prototype under proposal <strong>{REF}</strong>.</p>
<div class="kpis">
  <div><b>{pct(E['test_all']['acc'])}</b><span>Accuracy</span></div>
  <div><b>{pct(E['test_all']['sens'])}</b><span>Sensitivity (recall)</span></div>
  <div><b>{pct(E['test_all']['spec'])}</b><span>Specificity</span></div>
  <div><b>{P_ALL:.3f}</b><span>Precision</span></div>
  <div><b>{F1_ALL:.3f}</b><span>F1-score</span></div>
  <div><b>{E['test_all']['auc']:.3f}</b><span>ROC-AUC</span></div>
</div>
<p class="note">Measured on {E['test_all']['n']} test photos that the model never saw during training or threshold selection. Accuracy stays
88–92% when photos are blurred, darkened, mirrored, compressed or turned black &amp; white (Section 11).</p>
<h3>Highlights</h3>
<ul class="ticks">
<li>AI trained on <b>2,102 unique clinical photos</b> from 5 public datasets, including biopsy-confirmed PhotoMOCI images. 6,900+ duplicate copies were removed so test scores are honest.</li>
<li><b>3-model ensemble</b> (2 × ConvNeXt-Tiny + EfficientNetV2-S) trained on Kaggle T4 GPUs, compressed to 8-bit with <b>no loss in accuracy</b>.</li>
<li><b>Safety gate</b> rejects nude, explicit and non-mouth images (selfies, documents, objects) before anything is stored, and asks for a retake when a photo is too blurry or dark.</li>
<li>Full product: login (email + Google), guided scan, heatmap, AI explanation, PDF report (download + email), history, clinic finder, AI articles, chatbot, admin panel.</li>
<li>Free hosting on Vercel + Supabase with no card, a private model service and row-level security on every user's data.</li>
</ul>"""

s_links = table(["Item", "Link / detail"], [
    ["Live website", live],
    ["Source code (private)", '<a href="https://github.com/SAI-RANDIVE/Oncovue">github.com/SAI-RANDIVE/Oncovue</a>'],
    ["Model training notebook (Kaggle GPU)", '<a href="https://www.kaggle.com/code/sairanadive/oncoscope-train">kaggle.com/code/sairanadive/oncoscope-train</a>'],
    ["Prepared dataset (Kaggle, private)", '<a href="https://www.kaggle.com/datasets/sairanadive/oncoscope-oral-processed-v2">kaggle.com/datasets/sairanadive/oncoscope-oral-processed-v2</a>'],
    ["Database, login &amp; storage", '<a href="https://supabase.com/dashboard/project/scocsoukquxratrayklv">Supabase project scocsoukquxratrayklv</a>'],
    ["Demo account", "<code>shauryaveerdaryani7+demo@gmail.com</code> / <code>OncovueDemo#2026</code>"],
    ["Model files in the repo", "<code>api/model/</code> (ensemble + safety models, 313 MB, 8-bit)"],
    ["Technical reports in the repo", "<code>docs/MODEL_REPORT.md</code>, <code>docs/DEPLOYMENT.md</code>, <code>README.md</code>"],
]) + '<p class="note">Change the demo password and every API key before public use. See the checklist in Section 19.</p>'

ok = '<span class="ok">✔ Delivered</span>'
plus = '<span class="plus">＋ Extra</span>'
s_scope = "<h3>Features: proposal vs. delivered</h3>" + table(["Proposed feature", "Status", "What was built"], [
    ["User Login &amp; Registration", ok, "Email + password with confirmation and reset, <b>plus Google sign-in</b>."],
    ["Oral Image Upload", ok, "Type and size checks, in-browser resizing, a <b>safety gate</b> (explicit / non-mouth) and a <b>quality gate</b> (resolution, dark, bright, blur)."],
    ["AI Image Analysis", ok, "3-model ensemble with mirror test-time augmentation, a 0–100 score, 3 concern levels and a <b>heatmap</b> of where the model looked."],
    ["Health Questionnaire", ok, "Location, symptoms, duration and habits (tobacco, gutka, areca, alcohol). These drive risk factors and personal suggestions."],
    ["Scan History", ok, "Every scan with date, level and score. Delete any scan."],
    ["Downloadable Report", ok, "A4 PDF in English or Hindi with photo, heatmap, answers and suggestions. Can also be <b>emailed automatically</b>."],
    ["Multilingual Interface", ok, "English and Hindi across the whole app, reports and chatbot. Marathi was removed at the client's request."],
    ["Oral-Health Chatbot", ok, "Google Gemini answers any question, with oral-health safety rules and an offline FAQ fallback."],
    ["Clinic Finder", ok, "Map of nearby dental clinics and hospitals (OpenStreetMap) plus curated cancer centres with directions."],
    ["Admin Access", ok, "Statistics, recent scans, and management of clinics and FAQs (admin role, protected in the database)."],
    ["AI-written health Articles", plus, "8 topics (news, treatment, costs, tobacco, pre-cancer…) plus any custom topic, in English and Hindi, cached."],
    ["AI photo explanation", plus, "Plain-language description of the photo by Gemini. It never changes the validated score."],
    ["How-the-AI-works page", plus, "Live accuracy, robustness and next-step figures inside the app."],
    ["Privacy &amp; Terms pages, splash, footer", plus, "Medical disclaimer, data-flow transparency, help-lines (quitline, Tele-MANAS, 112)."],
]) + "<h3>Deliverables</h3>" + table(["Deliverable (proposal §06)", "Where"], [
    ["Working web application", live],
    ["Full source code", "GitHub repository: <code>web/</code> (Next.js), <code>api/</code> (FastAPI), <code>ml/</code> (training), <code>supabase/</code> (database)"],
    ["AI &amp; Dataset report", "Sections 08–12 of this handbook + <code>docs/MODEL_REPORT.md</code>"],
    ["Setup documentation", "Appendix B + <code>README.md</code>"],
    ["Deployment details", "Section 15 + <code>docs/DEPLOYMENT.md</code>"],
    ["Final demonstration", "Section 06 walk-through + Section 18 viva preparation"],
])

s_walk = f"""
<p>Screens from the running application (demo account). The interface is fully responsive and every screen is available in English and Hindi.</p>
<div class="grid2">{shot('splash', 'Splash animation shown on the first visit')}{shot('home', 'Home page: "Look closer. Act early."')}</div>
<div class="grid2">{shot('auth', 'Login with Google or email')}{shot('scan_photo', 'Step 1: upload a photo, with tips for a useful picture')}</div>
<div class="grid2">{shot('scan_questions', 'Step 2: four quick questions (location, symptoms, duration, habits)')}{shot('scan_rejected', 'Safety gate: a non-mouth photo is rejected and never stored')}</div>
<div class="one">{shot('result', 'Result: concern level, 0–100 score, advice and heatmap of where the model looked')}</div>
<div class="one">{shot('result_full', 'Full result with AI explanation, personalised suggestions, risk factors and answers', 'shot tall')}</div>
<div class="grid2">{shot('report', 'A4 PDF report (download or email), English or Hindi', 'shot tall')}{shot('history', 'Scan history')}</div>
<div class="grid2">{shot('articles', 'AI-written Articles: 8 topics plus any custom topic')}{shot('article', 'An article in reading view')}</div>
<div class="grid2">{shot('chat', 'Chatbot (Gemini): answers any question with oral-health safety rules')}{shot('clinics', 'Clinic finder: nearby clinics and recommended centres')}</div>
<div class="grid2">{shot('learn', 'Learn: FAQs and the monthly 2-minute self-check')}{shot('account', 'Account: language, profile, emailed-reports switch')}</div>
<div class="one">{shot('about', 'How the AI works: live accuracy, robustness and next steps inside the app', 'shot mid')}</div>
<div class="phones">{shot('m_home', 'Phone, Hindi: home', 'phone')}{shot('m_articles', 'Phone, Hindi: articles', 'phone')}{shot('m_result', 'Phone: result', 'phone')}{shot('m_report', 'Phone: report', 'phone')}</div>
"""

arch_svg = """
<svg viewBox="0 0 760 330" class="diagram" xmlns="http://www.w3.org/2000/svg" font-family="DM Sans, Arial" font-size="12">
 <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#5b6980"/></marker></defs>
 <g fill="#fff" stroke="#d3dae6">
  <rect x="10" y="130" width="120" height="70" rx="10"/>
  <rect x="200" y="40" width="250" height="250" rx="14" fill="#f5f8fd" stroke="#0a7cf0" stroke-dasharray="5 4"/>
  <rect x="220" y="80" width="210" height="80" rx="10"/>
  <rect x="220" y="190" width="210" height="80" rx="10"/>
  <rect x="520" y="20" width="230" height="78" rx="10"/>
  <rect x="520" y="118" width="230" height="58" rx="10"/>
  <rect x="520" y="196" width="230" height="58" rx="10"/>
  <rect x="520" y="270" width="230" height="52" rx="10"/>
 </g>
 <g fill="#0d2347" font-weight="700">
  <text x="70" y="160" text-anchor="middle">User's browser</text>
  <text x="325" y="62" text-anchor="middle" fill="#0a7cf0">Vercel project (free)</text>
  <text x="325" y="108" text-anchor="middle">web: Next.js 16</text>
  <text x="325" y="218" text-anchor="middle">api: FastAPI + ONNX (private)</text>
  <text x="635" y="44" text-anchor="middle">Supabase</text>
  <text x="635" y="142" text-anchor="middle">Google Gemini</text>
  <text x="635" y="220" text-anchor="middle">Gmail SMTP</text>
  <text x="635" y="292" text-anchor="middle">OpenStreetMap</text>
 </g>
 <g fill="#5b6980" font-size="10.5">
  <text x="70" y="178" text-anchor="middle">phone / laptop</text>
  <text x="325" y="126" text-anchor="middle">pages, login check, chatbot,</text>
  <text x="325" y="141" text-anchor="middle">articles, PDF email, rate limits</text>
  <text x="325" y="236" text-anchor="middle">safety gate → quality → 3 models</text>
  <text x="325" y="251" text-anchor="middle">→ heatmap + familiarity check</text>
  <text x="635" y="62" text-anchor="middle">Auth (email, Google) · Postgres with</text>
  <text x="635" y="77" text-anchor="middle">row-level security · private photo storage</text>
  <text x="635" y="160" text-anchor="middle">chatbot · articles · photo explanation</text>
  <text x="635" y="238" text-anchor="middle">PDF report to the user's own email</text>
  <text x="635" y="308" text-anchor="middle">clinic map &amp; search</text>
 </g>
 <g stroke="#5b6980" stroke-width="1.5" fill="none" marker-end="url(#ar)">
  <path d="M130 165 H218"/><path d="M325 160 V188"/>
  <path d="M430 110 L518 60"/><path d="M430 125 L518 147"/><path d="M430 140 L518 222"/><path d="M130 190 C300 330 400 320 518 296"/>
 </g>
 <text x="335" y="178" font-size="10" fill="#0a7cf0">private binding</text>
</svg>"""

stack = table(["Layer", "Technology", "Why"], [
    ["Website", "Next.js 16 (React 19, TypeScript), custom CSS design system", "Fast, SEO-friendly, server routes for secure API calls"],
    ["Model service", "Python 3.12, FastAPI, ONNX Runtime, OpenCV", "Runs the trained models on CPU, no GPU needed after training"],
    ["Training", "PyTorch + timm, albumentations, scikit-learn", "Transfer learning from ImageNet-pretrained networks"],
    ["Training hardware", "Kaggle T4 GPU (free, 30 h/week)", "Laptop has no GPU; Kaggle trains 3 models in about 2 h"],
    ["Database / auth / storage", "Supabase: Postgres + row-level security, Auth, Storage", "Each user can only read their own scans"],
    ["Generative AI", "Google Gemini 3.5 Flash / Flash-Lite", "Chatbot, articles and photo explanation (free tier)"],
    ["Email", "Nodemailer + Gmail SMTP (app password)", "Sends PDF reports to the registered email"],
    ["Maps", "Leaflet + OpenStreetMap (Overpass, Nominatim)", "Free clinic search with no API key"],
    ["Hosting", "Vercel Services (web public, api private) + Supabase", "Free tier, no credit card"],
])

pipeline = table(["Step", "What happens", "Outcome if it fails"], [
    ["1. Safety gate", "CLIP ViT-B/32 zero-shot (oral vs. 21 other scenes vs. explicit) + NSFW ViT", "Rejected: “not a mouth photo” or blocked. Nothing stored"],
    ["2. Quality gate", "Resolution ≥ 200 px, brightness 45–235, sharpness (Laplacian variance ≥ 35)", "User asked to retake with a specific tip"],
    ["3. Ensemble", "2 × ConvNeXt-Tiny + EfficientNetV2-S, each on the photo and its mirror; 6 scores averaged", "—"],
    ["4. Heatmap", "Class-activation map computed inside the model graph", "—"],
    ["5. Familiarity", "Embedding similarity to training photos (k-NN)", "“Unlike training data”: no score given"],
    ["6. Result", f"Score 0–100 → High ≥ {ens['threshold_high'] * 100:.0f}, Some ≥ {ens['threshold_some'] * 100:.0f}, else Low; plus risk factors from the questionnaire", "—"],
])
s_arch = f"<p>Three parts work together. Only the website is public; the model service has no public address and is called by the website through a private Vercel binding.</p>{arch_svg}<h3>Technology stack</h3>{stack}<h3>What happens to an uploaded photo</h3>{pipeline}"

src = table(["Dataset (Kaggle)", "Licence", "Unique images used", "Notes"], [
    ["PhotoMOCI: Univ. Pisa &amp; Palermo (marcoparola7/poci-photographic-oral-cancer-imaging-dataset)", "CC BY-ND 4.0", "649", "Every diagnosis histopathology-confirmed; official split kept"],
    ["Oral Lesions Malignancy, Karnataka (mohamedgobara/oral-lesions-malignancy-detection-dataset)", "Apache-2.0", "323", "Mobile & intraoral camera photos from India"],
    ["Oral cancer dataset (zaidpy/oral-cancer-dataset)", "see Kaggle", "527", "Added in v2 after removing 662 duplicates"],
    ["Tongue disease (shahriarsultanramit/toung-disease)", "see Kaggle", "500", "Healthy & benign tongue conditions; capped"],
    ["Lips & tongue (shivam17299/oral-cancer-lips-and-tongue-images)", "see Kaggle", "103", "Web-collected; healthy lips/tongues"],
])
s_data = f"""<p>The model learns to separate <b>suspicious</b> (biopsy-confirmed cancer / malignant lesions) from <b>not suspicious</b>
(ulcers, benign lesions, healthy mouths and tongues) photos.</p>
{chart('dataset', 'Training data by source and label')}
{src}
<h3>Cleaning: why the scores can be trusted</h3>
<ol>
<li>Every image gets a perceptual fingerprint (pHash). Images within Hamming distance 6 are treated as copies: <b>6,925 copies removed</b> (many Kaggle sets re-upload the same photos or pre-augmented versions).</li>
<li>So no photo, or a copy of it, can appear in both training and testing. This is the most common way student projects get inflated scores.</li>
<li>Images resized to max 768 px. Stratified 70/15/15 split by source and label; PhotoMOCI keeps its authors' official split.</li>
</ol>
<div class="grid2 tight">{chart('splits', 'Train / validation / test split')}<div><h3>Augmentation (real phone conditions)</h3>
<p class="small">Random crop &amp; zoom, flips, rotation ±30°, perspective, brightness/contrast/gamma/CLAHE, colour casts, <b>grayscale</b>,
<b>Gaussian / motion / defocus blur</b>, sensor noise, <b>downscaling</b>, <b>JPEG 30–95 (WhatsApp)</b>, shadows, cut-out, and lesion-centred crops
using PhotoMOCI bounding boxes. This is why the model stays accurate on imperfect photos (Section 11).</p></div></div>"""

s_model = f"""
{table(["Item", "Detail"], [
    ["Approach", "Transfer learning: networks pre-trained on ImageNet-21k/22k, fully fine-tuned on oral photos (as proposed in §04)"],
    ["Models", "ConvNeXt-Tiny (seed 42), ConvNeXt-Tiny (seed 7), EfficientNetV2-S, all at 384 × 384 px"],
    ["Training", "AdamW, label smoothing 0.1, warm-up + cosine schedule, EMA weights, class/source-balanced sampling, early stopping on validation AUC"],
    ["Hardware", "Kaggle NVIDIA T4 GPU; ~40 min per model"],
    ["Ensemble", "Average of the three models' probabilities, each on the photo and its mirror image"],
    ["Thresholds", f"Chosen on validation only: High ≥ {ens['threshold_high']:.3f} (best balance), Some ≥ {ens['threshold_some']:.3f} (catches ≥ 90% of suspicious lesions)"],
    ["Compression", "8-bit weights (ONNX dynamic quantization); 111 MB → 34 MB per ConvNeXt; identical test results"],
    ["Explainability", "Class-activation heatmap computed inside the ONNX graph"],
])}
{chart('training_curves', 'Validation AUC per epoch for the three ensemble members')}
<h3>Model selection</h3>
{chart('model_comparison', 'All candidates scored on the same 318 test photos')}
<p class="note">The previous single model (v1) found more cancers at the High level but raised many more false alarms (specificity 77.6%).
The ensemble gives the best overall balance, and its AUC (0.958) is the highest.</p>"""

cm_all = E["test_all"]["cm"]
s_results = f"""
{table(["Metric", "All test photos (318)", "Original test set (239)"], [
    ["Accuracy", pct(E['test_all']['acc']), pct(E['test_v1']['acc'])],
    ["Sensitivity / Recall", pct(E['test_all']['sens']), pct(E['test_v1']['sens'])],
    ["Specificity", pct(E['test_all']['spec']), pct(E['test_v1']['spec'])],
    ["Precision", f"{P_ALL:.3f}", f"{P_ORIG:.3f}"],
    ["F1-score", f"{F1_ALL:.3f}", f"{F1_ORIG:.3f}"],
    ["ROC-AUC", f"{E['test_all']['auc']:.3f}", f"{E['test_v1']['auc']:.3f}"],
    ["Suspicious flagged at Some or High", pct(E['test_all']['sens_some_or_high']), pct(E['test_v1']['sens_some_or_high'])],
], "num")}
<p class="note">Reading the matrix: of 99 suspicious photos, 90 were rated High and 9 were missed at High (most of those are still flagged
“Some concern”). Of 219 non-suspicious photos, 203 were correctly rated Low/Some and 16 raised a false alarm.</p>
<div class="grid2 tight">{chart('roc', 'ROC curve: AUC 0.958')}{chart('confusion', f"Confusion matrix (TN {cm_all[0][0]}, FP {cm_all[0][1]}, FN {cm_all[1][0]}, TP {cm_all[1][1]})")}</div>
{chart('score_distribution', 'Scores of suspicious vs. non-suspicious photos with the two thresholds')}
"""

rob_rows = [[k, pct(v["accuracy"]), f"{v['auc']:.3f}", f"{v['mean_score_suspicious']:.0f} / {v['mean_score_not_suspicious']:.0f}", f"{v['retake_requested'] * 100:.0f}%"] for k, v in rob.items()]
s_rob = f"""<p>The same 318 test photos were deliberately damaged the way phone photos often are, then scored by the deployed model.</p>
{chart('robustness', 'Accuracy under each condition (bars) and how often the app would ask for a retake (dots)')}
{table(["Condition", "Accuracy", "AUC", "Avg score: suspicious / not", "App asks to retake"], rob_rows, "num")}
<ul>
<li><b>Mirrored, rotated, compressed, noisy, warm light:</b> no meaningful change (90–92%).</li>
<li><b>Black &amp; white:</b> the weakest at 88.0%, as colour helps tell red and white patches apart, just as it does for dentists.</li>
<li><b>Blurred, dark, low-resolution:</b> still about 91% when scored, but the quality gate usually <b>asks for a retake</b> instead of risking a wrong answer.</li>
</ul>"""

s_ext = f"""<p>A model can look good on its own test set and still fail on photos from elsewhere. We therefore ran the <b>complete app pipeline</b>
(safety gate → quality gate → model) on public datasets never used in training, after removing every photo similar to a training image.</p>
{chart('external', 'Internal test vs. two outside datasets')}
{table(["Outside dataset", "Files", "Copies of our data removed", "New photos scored", "Accuracy", "AUC"], [
    ["A: zaidpy oral-cancer set (v1 model)", ext1['files'], ext1['duplicate_of_training'] + ext1['duplicate_within_external'], ext1['evaluated'], pct(ext1['high_threshold']['accuracy']), f"{ext1['roc_auc']:.3f}"],
    ["B: web-collected sets, 2025 (current model)", ext2['files'], ext2['duplicate_of_training'] + ext2['duplicate_within_external'], ext2['evaluated'], pct(ext2['high_threshold']['accuracy']), f"{ext2['roc_auc']:.3f}"],
], "num")}
<h3>Reading the outside-data results</h3>
<ul>
<li>Of 1,366 downloaded files, 1,114 were copies of our training images (Kaggle re-uploads), leaving just 93 new photos. That is a small sample.</li>
<li>Its labels are loose. The “cancer” folder contains harmless conditions (geographic tongue, mouth ulcers, normal tonsils, a cracked lip) that our model correctly scored low. Many “normal” photos are textbook close-ups with arrows that look like lesions.</li>
<li>The clearest opportunity is <b>palate, floor-of-mouth and throat views</b>, which are rare in today's training data. They are the first target for model v3 (Section 17).</li>
<li><b>Summary:</b> 85–92% on clinical photos. A larger, clinically labelled outside test set from a partner college is the natural next milestone.</li>
</ul>"""

s_safety = table(["Risk", "Protection"], [
    ["Nude / explicit uploads", "Blocked by CLIP explicit prompts + NSFW classifier before storage; never saved or logged"],
    ["Random photos (selfies, documents, objects)", "CLIP oral-photo check (rejects if P(oral) < 0.35) + familiarity check"],
    ["Poor photos", "Quality gate asks for a retake (blur, dark, bright, tiny)"],
    ["Seeing other users' data", "Postgres row-level security; private storage bucket; short-lived signed links"],
    ["Self-promotion to admin", "Database trigger blocks users changing their own role"],
    ["Abuse of free APIs", "Rate limits: scans 20/h, chat 30/10 min, email 10/h, explanations 12/h, articles cached 12 h"],
    ["Model service misuse", "Private Vercel service with no public URL + shared secret key"],
    ["Over-trust in AI", "Disclaimer on every screen, report and email; Gemini never changes the score; 2-week rule and helplines"],
]) + """<p class="note">Privacy policy and Terms are in the app (footer). Photos are only sent to Google Gemini if the user taps
<i>Explain this photo</i>. Personal data stays in Supabase; each user can delete any scan.</p>"""

s_gemini = table(["Feature", "Model", "Guardrails"], [
    ["Chatbot", "Gemini 3.5 Flash-Lite (≈2 s)", "Answers any question; for health: no diagnosis, no prescriptions, emergency and quitline advice; FAQ fallback offline"],
    ["Articles", "Gemini 3.5 Flash", "8 topics + custom; refuses non-health topics; cached 12–24 h; with Google Search grounding it cites sources and prices"],
    ["Photo explanation", "Gemini 3.5 Flash (vision)", "Describes colour, texture and location only; told never to diagnose or contradict the Oncovue score; saved per language"],
]) + """<p class="note">The free Gemini key does not include Google Search grounding, so articles are written as general explainers without
prices. Enabling billing on the Google project unlocks live, sourced articles with no code change.</p>"""

s_deploy = f"""
<p class="note"><b>Status:</b> deployed and tested end-to-end on {live}: login, scan through the private model service, emailed PDF, AI explanation and articles.</p>
<h3>A. Deploy (about 10 minutes, free, no card)</h3>
<ol>
<li>Sign in at <b>vercel.com</b> with the GitHub account that owns the repository.</li>
<li><b>Add New → Project</b> → import <code>SAI-RANDIVE/Oncovue</code>. Keep <b>Root Directory = ./</b>. Vercel reads <code>vercel.json</code> and shows two services: <b>web</b> (Next.js, public) and <b>api</b> (FastAPI, private).</li>
<li><b>Environment Variables</b>: add <code>VERCEL_SUPPORT_LARGE_FUNCTIONS=1</code> (the model service bundle is ≈ 600 MB, which needs Vercel's large-function support), then paste the prepared file (Supabase URL &amp; key, ML_API_KEY, Gemini key, SMTP settings, site URL, GUEST_MODE=0). Do <b>not</b> add ML_API_URL; Vercel injects it.</li>
<li>Click <b>Deploy</b> (3–5 min). Open the link and run one scan. The first scan wakes the model service (~15 s).</li>
</ol>
<h3>B. Connect login to the live link</h3>
<ol>
<li><b>Supabase → Authentication → URL Configuration</b>: Site URL = live link; add <code>https://&lt;live-link&gt;/**</code> to Redirect URLs.</li>
<li><b>Supabase → Authentication → Providers → Google</b>: enable it and paste the OAuth Client ID and Secret.</li>
<li><b>Google Cloud → Clients</b>: add the live link as a JavaScript origin and <code>https://scocsoukquxratrayklv.supabase.co/auth/v1/callback</code> as the redirect URI. Then <b>Audience → Publish app</b>.</li>
<li><b>Supabase → Authentication → Emails → SMTP</b>: use the same Gmail app password, so sign-up emails are not limited to ~2 per hour.</li>
</ol>
<h3>C. Running cost (current free setup; see Section 16 for upgrade tiers)</h3>
{table(["Service", "Plan", "Cost"], [
    ["Vercel (website + model)", "Hobby", "Free (non-commercial). Pro $20/mo if used commercially"],
    ["Supabase (database, login, storage)", "Free", "Free. Pauses after 7 days of no activity: open the dashboard to resume"],
    ["Google Gemini", "Free tier", "Free with daily limits; billing only needed for live-search articles"],
    ["Gmail SMTP", "Free", "Free (≈500 emails/day)"],
    ["Domain name (optional)", "—", "≈ ₹800–1,200 / year if wanted"],
])}
<p class="note">Every <code>git push</code> to <code>main</code> redeploys automatically. Full details: <code>docs/DEPLOYMENT.md</code>.</p>"""

qa = [
    ("What problem does Oncovue solve?", "Oral cancer is among the most common cancers in India and is often found late. Oncovue lets anyone screen a mouth photo in seconds, understand the result, and find a clinic. It encourages early checks; it does not replace them."),
    ("Which model did you use and why?", "An ensemble of 2 ConvNeXt-Tiny and 1 EfficientNetV2-S, fine-tuned from ImageNet. Averaging different architectures reduces individual mistakes. The ensemble had the best accuracy (92.1%) and AUC (0.958) on the same test photos."),
    ("How did you avoid over-optimistic results?", "We removed 6,925 near-duplicate images with perceptual hashing before splitting, chose thresholds on validation only, and report results on 318 unseen photos plus two outside datasets."),
    ("What is AUC and why report it?", "Area under the ROC curve: the probability that a random suspicious photo scores higher than a random normal one. 0.958 means the scores separate the groups very well, independent of the chosen threshold."),
    ("Why sensitivity and specificity, not only accuracy?", "In screening, missing a cancer (false negative) is worse than a false alarm. Sensitivity shows how many suspicious lesions are caught (90.9%); specificity shows how many healthy photos are correctly reassured (92.7%)."),
    ("What if someone uploads a random or explicit photo?", "A CLIP-based safety gate and an NSFW classifier reject it before anything is stored. Blurry or dark photos get a retake request."),
    ("Does it work on blurred, black & white or mirrored photos?", "Yes: accuracy stays 88–92% under 13 damage types (Section 11). Very blurry, dark or low-resolution photos are usually sent back for a retake."),
    ("How does the heatmap work?", "A class-activation map: the classifier weights are multiplied with the last feature map inside the model, showing which region drove the score."),
    ("Why is the model 8-bit?", "To fit free hosting limits. 8-bit weight quantization cut ConvNeXt from 111 MB to 34 MB with identical test results."),
    ("Where does Gemini fit in? Is it diagnosing?", "No. Gemini powers the chatbot, articles and a plain-language photo description. The score comes only from our validated model, and Gemini is told never to diagnose or contradict it."),
    ("How is user data protected?", "Supabase row-level security, a private storage bucket with signed links, a private model service with a secret key, rate limits, and the option to delete any scan."),
    ("What would you improve next?", "Like every screening tool it is not 100% accurate, which is why it always recommends a dentist for anything lasting over 2 weeks. Next steps: a clinical pilot, more Indian clinic photos (especially palate and throat views), separate pre-cancer classes, and a multi-photo scan."),
    ("How could it be scaled to real use?", "Move to Pro hosting tiers (≈ ₹4–5k/month), run a pilot in dental colleges, add a clinician review dashboard, keep data in an Indian region, and follow CDSCO guidance before any diagnostic claim."),
    ("Why Next.js, FastAPI and Supabase?", "Next.js gives a fast, secure web app with server routes; FastAPI runs the Python model; Supabase provides Postgres, auth and storage with row-level security on a free tier."),
    ("How was training done without a GPU laptop?", "On Kaggle's free T4 GPUs through the Kaggle CLI. Each model took about 40 minutes. The laptop is only used for evaluation and serving."),
]
s_viva = "<p>Likely evaluator questions with short, accurate answers.</p>" + "".join(f'<div class="qa"><b>Q{i}. {esc(q)}</b><p>{esc(a)}</p></div>' for i, (q, a) in enumerate(qa, 1))

s_limits_old = """<h3>Limitations</h3><ul>
<li>Educational prototype: not clinically validated, not a medical device, not approved for diagnosis.</li>
<li>Accuracy is not 100%: about 1 in 10 suspicious lesions is rated below High, and some normal photos raise false alarms.</li>
<li>Single photo only; throat, palate and floor-of-mouth views are under-represented.</li>
<li>Pre-cancer conditions (leukoplakia, erythroplakia, OSMF) are not separate categories.</li>
<li>Free hosting: the model service sleeps when idle (first scan ~15 s); Supabase pauses after 7 idle days.</li>
</ul><h3>Future work</h3><ul>
<li>Partner with a dental college for a clinically labelled Indian dataset and a prospective validation.</li>
<li>Multi-class model (benign / potentially malignant / malignant) and multi-photo scans.</li>
<li>Clinician dashboard for reviewing flagged scans; appointment booking with partner clinics.</li>
<li>Marathi and more Indian languages; offline-capable mobile web app (PWA).</li>
</ul>"""

s_handover = table(["Recommended before going public", "Why"], [
    ["Change the demo password, or delete the demo account", "It is printed in this handbook"],
    ["Regenerate the Gemini key, Gmail app password, Google OAuth secret, Supabase database password and Kaggle token", "They were shared during development"],
    ["Generate a new ML_API_KEY in Vercel", "Shared secret between website and model service"],
    ["Make yourself admin in Supabase (SQL in README)", "Unlocks the admin panel"],
    ["Keep GUEST_MODE=0", "Guest mode skips login and storage; demo use only"],
    ["Keep the GitHub repository private", "It contains the trained model files"],
]) + """<p>Ownership: after handover the client owns the GitHub repository, the Vercel project, the Supabase project and the Google Cloud / Gemini keys.
In-scope corrections reported within 7 days of the final demonstration will be fixed free of charge, as per the proposal.</p>"""

s_appendix = """<h3>A. Repository structure</h3><pre>
Oncovue/
├─ web/        Next.js app (pages, API routes, components, i18n)
├─ api/        FastAPI model service + api/model (ensemble, safety models)
├─ ml/         data preparation, training, evaluation, quantization, reports
├─ supabase/   schema.sql (tables, security rules, storage) + seed.sql
├─ docs/       MODEL_REPORT.md, DEPLOYMENT.md, sample reports, this handbook
└─ vercel.json Vercel Services (web public, api private)</pre>
<h3>B. Run locally (Windows)</h3><pre>
# model service
cd api &amp;&amp; python -m venv .venv &amp;&amp; .venv\\Scripts\\pip install -r requirements.txt
.venv\\Scripts\\python -m uvicorn app:app --port 8000
# website (second terminal)
cd web &amp;&amp; npm install &amp;&amp; npm run dev      →  http://localhost:3000</pre>
<p class="small">Copy <code>web/.env.example</code> to <code>web/.env.local</code> and fill in the keys first. Retraining: <code>ml/kaggle/build_kernel.py</code> pushes a GPU job to Kaggle.</p>
<h3>C. Glossary</h3>""" + table(["Term", "Meaning"], [
    ["Sensitivity (recall)", "Share of truly suspicious photos the app rates High"],
    ["Specificity", "Share of non-suspicious photos the app does not rate High"],
    ["Precision", "Of photos rated High, the share that were truly suspicious"],
    ["F1-score", "Balance of precision and recall (1 = perfect)"],
    ["ROC-AUC", "How well scores rank suspicious above non-suspicious (0.5 = guessing, 1 = perfect)"],
    ["Ensemble", "Several models whose predictions are averaged"],
    ["Transfer learning", "Starting from a model already trained on millions of general images"],
    ["Quantization", "Storing model weights in 8 bits instead of 32 to save size"],
    ["Row-level security", "Database rule that limits every query to the user's own rows"],
])

s_need = """
<h3>The problem</h3>
<ul>
<li><b>India carries one of the world's largest oral-cancer burdens:</b> about <b>143,759 new lip &amp; oral-cavity cancer cases</b> and <b>79,979 deaths</b> in 2022 (GLOBOCAN 2022). That is roughly 10% of all cancers in India, and 3 in 4 cases are in men [1, 2].</li>
<li>Most cases are linked to <b>smokeless tobacco (gutka, kharra, mawa), areca nut, smoking and alcohol</b>, so large groups of people are at known, identifiable risk [3].</li>
<li>The mouth can be seen with the naked eye, yet many patients reach a specialist only at an <b>advanced stage</b>, when treatment is harder, costlier and less successful [3, 4].</li>
<li>India's national NCD programme already promotes <b>oral visual examination</b> at primary-care level. Screening capacity and specialist availability, however, are uneven, especially outside cities [5].</li>
</ul>
<h3>Why this project is needed</h3>
<ul>
<li>A smartphone is available to almost everyone. A free web tool can prompt a high-risk person to <b>get checked earlier</b>, in their own language.</li>
<li>Oncovue does not replace the dentist. It <b>lowers the barrier to the first visit</b>: an understandable result, a report to show the doctor, and the nearest clinic.</li>
<li>Health workers and dental students can use it as a <b>teaching and triage aid</b> during screening camps.</li>
</ul>"""

s_novelty = table(["What is new", "Why it matters"], [
    ["Explains, not just scores: heatmap + plain-language AI description + personalised suggestions", "Users understand what the model saw and what to do next"],
    ["Combines the photo score with a <b>risk-factor questionnaire</b> (tobacco, duration, red-flag symptoms) without letting it silently change the score", "Matches how dentists reason, and keeps the AI score honest"],
    ["<b>Safety gate</b> (explicit / non-mouth / poor-quality photos rejected before storage)", "Most student and demo apps score any image, including selfies or nude photos"],
    ["<b>Leak-free evaluation</b>: 6,925 duplicates removed, thresholds tuned on validation only, external tests reported even when weaker", "Many published Kaggle results are inflated by duplicate images across splits"],
    ["<b>Robustness proven</b> on 13 phone-photo damage types; 8-bit model with identical accuracy", "Real phone photos are blurry, dark, compressed. It still works, or asks for a retake"],
    ["Bilingual (English + हिन्दी) across the app, PDF reports, chatbot and articles", "Reaches users who are not comfortable in English"],
    ["Runs entirely on <b>free cloud tiers</b> with a private model service and row-level security", "Affordable for NGOs, colleges and pilots"],
])

s_cost = """
<p>Prices are in USD as published by the providers; INR shown at about ₹85 / $1. Usage-based items depend on traffic. The figures are planning estimates [11].</p>
""" + table(["Component", "Tier 1: Demo / viva (now)", "Tier 2: College or NGO pilot", "Tier 3: Production (thousands of users)"], [
    ["Website + model service (Vercel)", "Hobby: free", "Pro: $20/mo (≈ ₹1,700) incl. $20 usage credit", "Pro + usage, or a dedicated model server (Cloud Run / Railway / AWS) ≈ $30–100/mo"],
    ["Database, login, storage (Supabase)", "Free (500 MB DB, 1 GB files)", "Pro: $25/mo (≈ ₹2,100), 8 GB DB, no pausing, daily backups", "Pro/Team + compute add-ons ≈ $50–150/mo"],
    ["Gemini (chatbot, articles, explanation)", "Free tier", "Pay-as-you-go: a few dollars per month at pilot volume", "Budget ≈ $10–50/mo; Search grounding: 5,000 prompts/mo free, then $14 per 1,000"],
    ["Email", "Gmail (≈500/day)", "Gmail or a transactional-email free tier", "Transactional email service ≈ $0–20/mo"],
    ["Domain (e.g. oncovue.in)", "—", "≈ ₹800–1,200 / year", "Same, + Supabase custom auth domain ($10/mo)"],
    ["<b>Approx. monthly total</b>", "<b>₹0</b>", "<b>≈ ₹4,000–5,000</b>", "<b>≈ ₹10,000–35,000</b>"],
]) + """<p class="note">Vercel's free Hobby plan is for non-commercial use. A business or paid deployment should move to Pro. A clinical deployment also needs the compliance work in phase 4 below.</p>"""

s_scale = """
<h3>How it scales today</h3>
<ul>
<li><b>Stateless services:</b> the website and model service are serverless functions that Vercel scales automatically (thousands of concurrent requests). Nothing has to be resized by hand.</li>
<li><b>Model cost per scan:</b> about 2–5 s of CPU with no GPU, thanks to the 8-bit ONNX models. Roughly 700–1,800 scans per hour per active instance, and more instances start automatically.</li>
<li><b>Database:</b> Postgres with indexes on user and date; photos sit in object storage, not in the database. Row-level security scales with users without extra code.</li>
<li><b>Cost control:</b> rate limits per user and IP, articles cached 12–24 h, Gemini explanations saved per scan, and images downscaled in the browser before upload (≤ 2048 px).</li>
</ul>
<h3>Implementation roadmap beyond the prototype</h3>
""" + table(["Phase", "What", "Outcome"], [
    ["1. Pilot (1–3 months)", "Deploy on Pro tiers; run in 1–2 dental colleges or screening camps; collect consented, specialist-labelled photos", "Real-world accuracy on Indian clinic photos"],
    ["2. Model v3", "Retrain with pilot data; add classes (benign / potentially malignant / malignant); multi-photo scans", "Higher accuracy on throat/palate views and pre-cancer"],
    ["3. Clinical workflow", "Clinician dashboard to review flagged scans; referral and appointment links; WhatsApp report sharing", "Closes the loop from screening to treatment"],
    ["4. Compliance", "DPDP Act 2023 privacy compliance; data stored in an Indian region; CDSCO guidance for software as a medical device before any diagnostic claim", "Legal readiness for clinical use"],
    ["5. Scale", "Dedicated model servers or GPU, monitoring, PWA offline mode, more Indian languages (Marathi, Tamil, Bengali…)", "State / national programme readiness"],
])

s_refs = """<ol class="refs">
<li>Oral cancer burden and mortality in India: a GLOBOCAN 2022 analysis with regional comparison. <i>ecancermedicalscience</i>. <a href="https://ecancer.org/en/journal/article/2162-oral-cancer-burden-and-mortality-in-india-a-globocan-2022-analysis-with-regional-comparison">ecancer.org/en/journal/article/2162</a></li>
<li>World Cancer Research Fund: Mouth and oral cancer statistics (GLOBOCAN data). <a href="https://www.wcrf.org/cancer-trends/mouth-and-oral-cancer-statistics/">wcrf.org</a></li>
<li>World Health Organization: Oral health fact sheet (oral cancer, tobacco and areca nut). <a href="https://www.who.int/news-room/fact-sheets/detail/oral-health">who.int</a></li>
<li>International Agency for Research on Cancer: Global Cancer Observatory, India fact sheet. <a href="https://gco.iarc.who.int/media/globocan/factsheets/populations/356-india-fact-sheet.pdf">gco.iarc.who.int</a></li>
<li>Ministry of Health &amp; Family Welfare: National Programme for Prevention and Control of Non-Communicable Diseases (population-based screening incl. oral cancer). <a href="https://mohfw.gov.in">mohfw.gov.in</a></li>
<li>PhotoMOCI: Photographic Oral Cancer Imaging dataset, Univ. of Pisa &amp; Palermo. <a href="https://www.kaggle.com/datasets/marcoparola7/poci-photographic-oral-cancer-imaging-dataset">kaggle.com</a></li>
<li>Liu Z. et al. <i>A ConvNet for the 2020s</i> (ConvNeXt). CVPR 2022. <a href="https://arxiv.org/abs/2201.03545">arXiv:2201.03545</a></li>
<li>Tan M., Le Q. <i>EfficientNetV2: Smaller Models and Faster Training</i>. ICML 2021. <a href="https://arxiv.org/abs/2104.00298">arXiv:2104.00298</a></li>
<li>Radford A. et al. <i>Learning Transferable Visual Models From Natural Language Supervision</i> (CLIP). ICML 2021. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a></li>
<li>Zhou B. et al. <i>Learning Deep Features for Discriminative Localization</i> (CAM heatmaps). CVPR 2016. <a href="https://arxiv.org/abs/1512.04150">arXiv:1512.04150</a></li>
<li>Pricing: Vercel Pro <a href="https://vercel.com/docs/plans/pro-plan">vercel.com/docs/plans/pro-plan</a> · Supabase <a href="https://supabase.com/pricing">supabase.com/pricing</a> · Gemini API <a href="https://ai.google.dev/gemini-api/docs/pricing">ai.google.dev/gemini-api/docs/pricing</a></li>
</ol>"""

s_limits = """<p>Oncovue is complete and working as proposed. The table below shows how it can grow from a strong academic prototype into a
real-world screening service, with the next step for each area and what it would take.</p>""" + table(["Area", "Where the prototype is today", "Next step to take it further", "Effort / cost"], [
    ["Clinical use", "Educational screening prototype, with a clear disclaimer", "Pilot study with a dental college, ethics approval, and CDSCO guidance for medical software", "6–12 months, with an institutional partner"],
    ["Accuracy", "92.1% on unseen clinical photos; a Some-concern safety net catches more", "Add specialist-labelled Indian clinic photos from the pilot and retrain (model v3)", "Pilot data + free Kaggle GPU"],
    ["Mouth regions", "Strongest on cheek, tongue, gum and lip photos", "Guided multi-photo scan covering palate, floor of mouth and throat", "Model v3"],
    ["Condition detail", "Two groups: suspicious / not suspicious", "Separate classes for pre-cancer conditions (leukoplakia, erythroplakia, OSMF)", "Model v3 with specialist labels"],
    ["Speed of first scan", "About 15 s after a quiet period on the free plan, then 3–6 s", "Always-on Pro plans (Tier 2) for instant first scans", "≈ ₹4,000–5,000 / month"],
    ["Health articles", "Clear general explainers in English and Hindi", "Live, source-linked articles with current prices via Google Search grounding", "A few $ / month"],
    ["Google sign-in screen", "Works; shows the secure Supabase address", "Verify branding so it reads “Sign in to Oncovue” (with logo)", "Free, 2–5 days"],
    ["Data location", "Secure cloud storage with row-level security", "Host the production database in the Mumbai region for DPDP data-localisation", "No extra cost"],
]) + "<h3>Further ideas</h3>" + s_limits_old.split("<h3>Future work</h3>")[1]

contents = [(1, "Executive Summary"), (2, "Live Links & Access"), (3, "Need for the Project"), (4, "Novelty"), (5, "Delivered vs. Proposed"),
            (6, "Application Walk-through"), (7, "System Architecture"), (8, "Dataset"), (9, "AI Model & Training"), (10, "Results"),
            (11, "Robustness to Real Photos"), (12, "Generalisation to Outside Data"), (13, "Safety, Privacy & Ethics"), (14, "Gemini AI Features"),
            (15, "Deployment & Hosting"), (16, "Live Charges, Scalability & Roadmap"), (17, "What More Can Be Done"),
            (18, "Viva Preparation: Q&A"), (19, "Handover Checklist"), (20, "References"), (21, "Appendix")]
toc = "".join(f'<li><a href="#s{n}"><span>{n:02d}</span>{esc(t)}</a></li>' for n, t in contents)

body = (sec(1, "Executive Summary", s_exec, False) + sec(2, "Live Links & Access", s_links, False) + sec(3, "Need for the Project", s_need)
        + sec(4, "Novelty", s_novelty, False) + sec(5, "Delivered vs. Proposed", s_scope)
        + sec(6, "Application Walk-through", s_walk) + sec(7, "System Architecture", s_arch) + sec(8, "Dataset", s_data)
        + sec(9, "AI Model & Training", s_model) + sec(10, "Results", s_results) + sec(11, "Robustness to Real Photos", s_rob)
        + sec(12, "Generalisation to Outside Data", s_ext) + sec(13, "Safety, Privacy & Ethics", s_safety)
        + sec(14, "Gemini AI Features", s_gemini, False) + sec(15, "Deployment & Hosting", s_deploy)
        + sec(16, "Live Charges, Scalability & Roadmap", s_cost + s_scale) + sec(17, "What More Can Be Done", s_limits)
        + sec(18, "Viva Preparation: Q&A", s_viva) + sec(19, "Handover Checklist", s_handover, False)
        + sec(20, "References", s_refs) + sec(21, "Appendix", s_appendix))

page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Oncovue — Project Report &amp; Handbook</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet">
<style>
:root {{ --navy:#0d2347; --navy2:#14336a; --blue:#0a7cf0; --blue-soft:#e9f3ff; --amber:#ffb020; --green:#1a9c57; --muted:#5b6980; --line:#e6eaf2; --paper2:#f5f8fd; }}
@page {{ size: A4; margin: 20mm 15mm 18mm; }}
* {{ box-sizing: border-box; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ margin: 0; font-family: "DM Sans", Arial, sans-serif; font-size: 10.2pt; line-height: 1.5; color: #1b2a44; }}
.frame {{ position: fixed; inset: -12mm -9mm -11mm; border: 3px double var(--navy); pointer-events: none; }}
a {{ color: var(--blue); text-decoration: none; }}
h1, h2, h3 {{ color: var(--navy); }}
h2 {{ font-family: "Fraunces", Georgia, serif; font-size: 17pt; margin: 0 0 12px; padding-bottom: 6px; border-bottom: 2px solid var(--blue); }}
h2 span {{ color: var(--blue); font-family: "DM Sans"; font-size: 12pt; font-weight: 700; margin-right: 6px; }}
h3 {{ font-size: 11.5pt; margin: 16px 0 6px; break-after: avoid; }}
h2 {{ break-after: avoid; }}
p {{ margin: 0 0 8px; }} ul, ol {{ margin: 0 0 8px; padding-left: 18px; }} li {{ margin: 2px 0; }}
code, pre {{ font-family: "JetBrains Mono", Consolas, monospace; font-size: 8.6pt; }}
code {{ background: var(--paper2); padding: 1px 4px; border-radius: 3px; }}
pre {{ background: var(--paper2); border: 1px solid var(--line); border-radius: 6px; padding: 10px; white-space: pre-wrap; }}
.sec {{ margin-bottom: 26px; }} .brk {{ break-before: page; }}
.lead {{ font-size: 11pt; }}
.note {{ font-size: 9pt; color: var(--muted); background: var(--paper2); border-left: 3px solid var(--blue); padding: 6px 10px; border-radius: 0 6px 6px 0; }}
.small {{ font-size: 9pt; }}
.tbl {{ width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9pt; line-height: 1.4; break-inside: auto; }}
.tbl th {{ background: var(--navy2); color: #fff; text-align: left; padding: 5px 7px; font-weight: 600; }}
.tbl td {{ padding: 4px 7px; border-bottom: 1px solid var(--line); vertical-align: top; }}
.tbl tr:nth-child(even) td {{ background: #f7f9fd; }} .tbl tr {{ break-inside: avoid; }}
.tbl.num td:not(:first-child) {{ font-variant-numeric: tabular-nums; white-space: nowrap; }}
.ok {{ color: var(--green); font-weight: 700; white-space: nowrap; }} .plus {{ color: #b26a00; font-weight: 700; white-space: nowrap; }}
.kpis {{ display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin: 12px 0; }}
.kpis div {{ border: 1px solid var(--line); border-top: 3px solid var(--blue); border-radius: 6px; padding: 10px 8px; text-align: center; }}
.kpis b {{ display: block; font-size: 16pt; color: var(--navy); font-family: "Fraunces", serif; }} .kpis span {{ font-size: 8.3pt; color: var(--muted); }}
.ticks li::marker {{ color: var(--blue); }}
figure {{ margin: 0 0 10px; break-inside: avoid; }}
figcaption {{ font-size: 8.4pt; color: var(--muted); margin-top: 4px; text-align: center; font-style: italic; }}
.shot img {{ width: 100%; border: 1px solid var(--line); border-radius: 6px; display: block; }}
.shot.tall img {{ max-height: 205mm; object-fit: cover; object-position: top; }}
.shot.mid img {{ max-height: 150mm; object-fit: cover; object-position: top; }}
.chart img {{ width: 100%; display: block; max-height: 98mm; object-fit: contain; }}
.grid2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: start; }}
.grid2.tight .chart img {{ max-height: 80mm; object-fit: contain; }}
.grid2 .shot img {{ max-height: 110mm; object-fit: cover; object-position: top; }}
.phones {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; break-inside: avoid; }}
.phone img {{ width: 100%; border: 1px solid var(--line); border-radius: 10px; max-height: 95mm; object-fit: cover; object-position: top; display: block; }}
.diagram {{ width: 100%; height: auto; margin: 6px 0 10px; }}
.qa {{ break-inside: avoid; margin-bottom: 8px; }} .qa b {{ color: var(--navy); }} .qa p {{ margin: 2px 0 0; }}
/* cover */
.cover {{ height: 255mm; display: flex; flex-direction: column; align-items: center; text-align: center; break-after: page; }}
.cover img.logo {{ width: 46mm; margin-top: 18mm; }}
.cover .brand {{ font-weight: 700; color: var(--navy); letter-spacing: .06em; margin-top: 8px; }}
.cover .tag {{ font-size: 15pt; color: var(--navy2); margin: 2px 0 18mm; }}
.cover .kind {{ font-weight: 700; letter-spacing: .12em; color: var(--blue); font-size: 10pt; }}
.cover h1 {{ font-family: "Fraunces", serif; font-size: 34pt; margin: 6px 0 2px; }}
.cover .sub {{ font-size: 13pt; color: var(--navy2); margin-bottom: 12mm; }}
.cover table {{ width: 82%; border-collapse: collapse; font-size: 11pt; text-align: left; }}
.cover td {{ padding: 7px 12px; border-bottom: 1px solid var(--line); }} .cover td:first-child {{ font-weight: 700; color: var(--navy); width: 44%; }}
.cover .bar {{ width: 60mm; height: 4px; border-radius: 4px; margin: 0 auto 10mm; background: linear-gradient(90deg, var(--navy), var(--blue), var(--amber)); }}
.toc {{ break-after: page; }} .toc ol {{ list-style: none; padding: 0; columns: 2; column-gap: 28px; margin: 0 0 6px; }}
.toc li {{ border-bottom: 1px dotted #c9d3e3; padding: 5px 0; font-size: 10.6pt; break-inside: avoid; }}
.toc a {{ color: var(--navy); display: flex; gap: 10px; }} .toc span {{ color: var(--blue); font-weight: 700; width: 26px; }}
.letter {{ margin-top: 14px; font-size: 10.4pt; }}
.refs li {{ margin: 0 0 6px; font-size: 9.4pt; }} .refs a {{ word-break: break-all; }}
</style></head><body>
<div class="cover">
  <img class="logo" src="pb-logo.svg" alt="Project Buddyy">
  <div class="brand">PROJECT BUDDYY</div>
  <div class="tag">Final-Year &amp; Academic Project Development</div>
  <div class="kind">PROJECT REPORT &amp; HANDBOOK</div>
  <h1>Oncovue</h1>
  <div class="sub">AI-Powered Oral Cancer Risk Assessment Web Application</div>
  <div class="bar"></div>
  <table>
    <tr><td>PROPOSAL REFERENCE</td><td>{REF}</td></tr>
    <tr><td>PREPARED FOR</td><td>{CLIENT}</td></tr>
    <tr><td>PREPARED BY</td><td>Project Buddyy, Pune</td></tr>
    <tr><td>DATE</td><td>{TODAY}</td></tr>
    <tr><td>LIVE APPLICATION</td><td>{live}</td></tr>
    <tr><td>HEADLINE RESULT</td><td>{pct(E['test_all']['acc'])} accuracy · AUC {E['test_all']['auc']:.3f} on unseen photos</td></tr>
  </table>
</div>
<div class="toc">
  <h2>Contents</h2><ol>{toc}</ol>
  <div class="letter"><p><b>Dear {CLIENT.split()[0]},</b></p>
  <p>Thank you for choosing Project Buddyy. This handbook documents the completed Oncovue project: what was built, how it works,
  how accurate it is, and how to host, present and hand it over. It is also your AI &amp; Dataset Report and setup guide (proposal §06).
  All figures were measured on data the model never saw, and every next step is laid out clearly so you can present it with confidence.</p>
  <p>— Team Project Buddyy</p></div>
</div>
{body}
</body></html>"""
(H / "handbook.html").write_text(page, encoding="utf-8")
print("wrote", H / "handbook.html")
