"""
Oral-lesion screening inference API (FastAPI + ONNX Runtime, CPU only, ~150 MB RAM).

POST /analyze   multipart "image"  ->  quality checks, oral-photo check, prediction, heatmap
GET  /health

Auth: every request (except /health) must send header  X-API-Key: <ML_API_KEY>
"""
from __future__ import annotations

import base64
import io
import json
import os
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError

try:  # iPhone HEIC photos
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

MODEL_DIR = Path(os.environ.get("MODEL_DIR", Path(__file__).parent / "model"))
API_KEY = os.environ.get("ML_API_KEY", "")
MAX_BYTES = 10 * 1024 * 1024
MIN_SIDE = 200
BLUR_MIN = float(os.environ.get("BLUR_MIN", 35))      # variance of Laplacian on a 512px image
DARK_MAX = 45                                       # mean brightness 0..255
BRIGHT_MIN = 235

meta = json.loads((MODEL_DIR / "model_meta.json").read_text())
sess = ort.InferenceSession(str(MODEL_DIR / "model.onnx"), providers=["CPUExecutionProvider"])
train_emb = np.load(MODEL_DIR / "train_embeddings.npy").astype(np.float32)
SIZE = int(meta["img_size"])
MEAN = np.array(meta["mean"], dtype=np.float32)
STD = np.array(meta["std"], dtype=np.float32)
THR_HIGH = float(meta["threshold_balanced"])
THR_MOD = float(meta["threshold_screening"])
OOD_MIN = float(meta["ood_similarity_p01"]) * float(os.environ.get("OOD_FACTOR", 0.92))
# Optional ensemble: extra ONNX models in model/ensemble/*.onnx (same input size/normalisation). Their mirrored
# probabilities are averaged with the primary model; the primary still provides the heatmap and OOD embedding.
extra_sess = [ort.InferenceSession(str(f), providers=["CPUExecutionProvider"]) for f in sorted((MODEL_DIR / "ensemble").glob("*.onnx"))]
ENS = meta.get("ensemble", {})
if extra_sess and ENS:
    THR_HIGH, THR_MOD = float(ENS["threshold_high"]), float(ENS["threshold_some"])
MODEL_VERSION = ENS.get("name") if extra_sess and ENS else f'{meta["backbone"]}-{SIZE}-{meta.get("created", "")}'

# ---------------------------------------------------------------- safety gate (see ml/build_gate.py)
GATE_DIR = MODEL_DIR / "gate"
gate_cfg = json.loads((GATE_DIR / "gate.json").read_text())
nsfw_sess = ort.InferenceSession(str(GATE_DIR / "nsfw.onnx"), providers=["CPUExecutionProvider"])
clip_sess = ort.InferenceSession(str(GATE_DIR / "clip_vision.onnx"), providers=["CPUExecutionProvider"])
CLIP_OUT = [o.name for o in clip_sess.get_outputs()].index("image_embeds")
clip_text = np.load(GATE_DIR / "clip_text.npy")
clip_labels = np.array(gate_cfg["labels"])
CLIP_MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
CLIP_STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)


def nsfw_score(pil: Image.Image) -> float:
    x = np.asarray(pil.resize((224, 224), Image.BILINEAR), dtype=np.float32) / 255.0
    x = ((x - 0.5) / 0.5).transpose(2, 0, 1)[None]
    z = nsfw_sess.run(None, {"pixel_values": x})[0]
    return float(softmax(z)[0, 1])


def clip_scores(pil: Image.Image) -> tuple[float, float]:
    w, h = pil.size
    s = 224 / min(w, h)
    img = pil.resize((max(224, round(w * s)), max(224, round(h * s))), Image.BICUBIC)
    w, h = img.size
    l, t = (w - 224) // 2, (h - 224) // 2
    x = (np.asarray(img.crop((l, t, l + 224, t + 224)), dtype=np.float32) / 255 - CLIP_MEAN) / CLIP_STD
    e = clip_sess.run(None, {"pixel_values": x.transpose(2, 0, 1)[None]})[CLIP_OUT][0]
    e = e / np.linalg.norm(e)
    p = softmax((100.0 * clip_text @ e)[None])[0]
    return float(p[clip_labels == "oral"].sum()), float(p[clip_labels == "explicit"].sum())


def safety_gate(pil: Image.Image) -> dict:
    """Returns {'ok': bool, 'reason': ...}. Explicit content is rejected before anything else happens."""
    nsfw = nsfw_score(pil)
    oral, explicit = clip_scores(pil)
    info = {"nsfw": round(nsfw, 3), "clip_oral": round(oral, 3), "clip_explicit": round(explicit, 3)}
    # The NSFW ViT alone fires on ~1/3 of genuine mouth close-ups (pink mucosa), so it only counts when CLIP
    # also says "not a mouth". CLIP's explicit vote never exceeded 0.054 on 400 oral photos (see docs/MODEL_REPORT.md).
    if explicit > gate_cfg["clip_explicit_max"] or (nsfw > gate_cfg["nsfw_max"] and oral < gate_cfg["nsfw_oral_override"]):
        return {"ok": False, "reason": "unsafe_content", **info}
    if oral < gate_cfg["clip_oral_min"]:
        return {"ok": False, "reason": "not_oral_image", **info}
    return {"ok": True, **info}

app = FastAPI(title="Oral screening model", version="1.0")
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
                   allow_methods=["*"], allow_headers=["*"])


def preprocess(rgb: np.ndarray) -> tuple[np.ndarray, tuple[int, int, int, int]]:
    """Longest side -> SIZE, pad bottom/right with zeros (identical to training eval transform)."""
    h, w = rgb.shape[:2]
    s = SIZE / max(h, w)
    nh, nw = round(h * s), round(w * s)
    img = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR)
    canvas = np.zeros((SIZE, SIZE, 3), dtype=np.uint8)
    top, left = (SIZE - nh) // 2, (SIZE - nw) // 2
    canvas[top:top + nh, left:left + nw] = img
    x = (canvas.astype(np.float32) / 255.0 - MEAN) / STD
    return x.transpose(2, 0, 1)[None], (top, left, nh, nw)


def quality(rgb: np.ndarray) -> dict:
    h, w = rgb.shape[:2]
    g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    s = 512 / max(h, w)
    g = cv2.resize(g, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    blur = float(cv2.Laplacian(g, cv2.CV_64F).var())
    bright = float(g.mean())
    issues = []  # ordered by what the user should fix first (a dark photo also looks "blurry")
    if min(h, w) < MIN_SIDE:
        issues.append("low_resolution")
    if bright < DARK_MAX:
        issues.append("too_dark")
    if bright > BRIGHT_MIN:
        issues.append("overexposed")
    if blur < BLUR_MIN:
        issues.append("blurry")
    return dict(width=w, height=h, sharpness=round(blur, 1), brightness=round(bright, 1), issues=issues)


def heatmap(rgb: np.ndarray, cam: np.ndarray, box) -> str:
    top, left, nh, nw = box
    c = cam.astype(np.float32)
    c = cv2.resize(c, (SIZE, SIZE), interpolation=cv2.INTER_CUBIC)[top:top + nh, left:left + nw]
    c = np.maximum(c, 0)
    c = c / (c.max() + 1e-6)
    h, w = rgb.shape[:2]
    s = 640 / max(h, w)
    base = cv2.resize(rgb, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    c = cv2.resize(c, (base.shape[1], base.shape[0]))
    color = cv2.applyColorMap((c * 255).astype(np.uint8), cv2.COLORMAP_TURBO)[:, :, ::-1]
    alpha = (0.55 * np.clip((c - 0.25) / 0.75, 0, 1))[..., None]
    out = (base * (1 - alpha) + color * alpha).astype(np.uint8)
    ok, buf = cv2.imencode(".jpg", out[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 85])
    return base64.b64encode(buf.tobytes()).decode()


def softmax(z):
    z = z - z.max(axis=1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)


@app.get("/health")
def health():
    return {"ok": True, "model": MODEL_VERSION}


@app.post("/analyze")
async def analyze(image: UploadFile = File(...), x_api_key: str | None = Header(default=None)):
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(401, "invalid api key")
    data = await image.read()
    if len(data) > MAX_BYTES:
        return {"status": "rejected", "reason": "file_too_large"}
    try:
        pil = Image.open(io.BytesIO(data))
        if pil.format not in {"JPEG", "PNG", "WEBP", "MPO", "HEIF", "BMP"}:
            return {"status": "rejected", "reason": "unsupported_type"}
        pil = ImageOps.exif_transpose(pil).convert("RGB")
    except (UnidentifiedImageError, OSError):
        return {"status": "rejected", "reason": "unsupported_type"}
    if max(pil.size) > 4096:
        pil.thumbnail((4096, 4096))
    rgb = np.asarray(pil)

    gate = safety_gate(pil)
    if not gate["ok"]:
        # unsafe images are never stored, logged or analysed further
        return {"status": "rejected", "reason": gate["reason"]}

    q = quality(rgb)
    if q["issues"]:
        return {"status": "rejected", "reason": q["issues"][0], "quality": q}

    x, box = preprocess(rgb)
    logits, emb, cam = sess.run(None, {"image": x})
    logits_f, _, _ = sess.run(None, {"image": x[:, :, :, ::-1].copy()})   # test-time augmentation: mirror
    probs = [(softmax(logits)[0, 1] + softmax(logits_f)[0, 1]) / 2]
    both = np.concatenate([x, x[:, :, :, ::-1]]).copy()
    for es in extra_sess:
        z = es.run(None, {es.get_inputs()[0].name: both})[0]
        probs.append(softmax(z)[:, 1].mean())
    p = float(np.mean(probs))

    sims = np.sort(train_emb @ emb[0])[-int(meta["ood_knn_k"]):]
    similarity = float(sims.mean())
    if similarity < OOD_MIN:
        return {"status": "rejected", "reason": "not_oral_image", "quality": q, "similarity": round(similarity, 3)}

    level = "high" if p >= THR_HIGH else "moderate" if p >= THR_MOD else "low"
    return {
        "status": "ok",
        "probability": round(p, 4),
        "risk_level": level,
        "quality": q,
        "similarity": round(similarity, 3),
        "gate": gate,
        "heatmap_jpeg_base64": heatmap(rgb, cam[0, 1], box),
        "model_version": MODEL_VERSION,
        "thresholds": {"moderate": THR_MOD, "high": THR_HIGH},
    }
