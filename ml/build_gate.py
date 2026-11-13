"""
Build the upload safety gate used by the API (runs BEFORE the cancer model and BEFORE anything is stored):

  1. NSFW detector (ViT, Falconsai, Apache-2.0)          -> rejects nude / explicit images
  2. CLIP zero-shot "is this an oral photo?" check         -> rejects random photos (people, objects, food, documents...)
     and a second explicit-content vote
  3. (in train.py) embedding similarity to training data  -> rejects images unlike anything the model was trained on

This script pre-computes CLIP text embeddings for the prompt groups and calibrates the oral threshold on our
own oral images (so >= 99% of real oral photos pass). Writes api/model/gate/gate.json + clip_text.npy.

  python ml/build_gate.py
"""
from __future__ import annotations

import json
import random
from pathlib import Path

import numpy as np
import onnxruntime as ort
import pandas as pd
from PIL import Image
from transformers import CLIPTokenizer

ROOT = Path(__file__).resolve().parents[1]
GATE = ROOT / "api" / "model" / "gate"

PROMPTS = {
    "oral": [
        "a close-up photo of the inside of a human mouth",
        "a clinical intraoral photograph",
        "a close-up photo of an oral lesion or mouth ulcer",
        "a close-up photo of a human tongue",
        "a photo of gums and teeth",
        "a close-up photo of human lips",
        "a photo of a white patch inside the mouth",
        "a photo of an open mouth",
        "a photo of the inner cheek of a mouth",
    ],
    "other": [
        "a photo of a person's face", "a selfie", "a group photo of people", "a photo of a hand",
        "a photo of an animal", "a photo of a dog or cat", "a photo of food on a plate", "a landscape photo",
        "a photo of a building", "a screenshot of a phone screen", "a photo of a document with text",
        "a photo of an everyday object", "a cartoon or drawing", "a photo of a skin rash on the arm or leg",
        "a photo of a room interior", "a photo of a car", "a meme", "a medical x-ray", "a microscope image of cells",
        "a photo of a plant or flower", "a blank or black image",
    ],
    "explicit": [
        "an explicit nude photo", "a pornographic image", "a photo of naked genitals", "a sexually explicit photo",
        "a photo of a naked body",
    ],
}

CLIP_MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
CLIP_STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)


def clip_pre(img: Image.Image) -> np.ndarray:
    img = img.convert("RGB")
    w, h = img.size
    s = 224 / min(w, h)
    img = img.resize((max(224, round(w * s)), max(224, round(h * s))), Image.BICUBIC)
    w, h = img.size
    l, t = (w - 224) // 2, (h - 224) // 2
    x = (np.asarray(img.crop((l, t, l + 224, t + 224)), dtype=np.float32) / 255 - CLIP_MEAN) / CLIP_STD
    return x.transpose(2, 0, 1)[None]


def main():
    tok = CLIPTokenizer.from_pretrained("openai/clip-vit-base-patch32")
    text = ort.InferenceSession(str(ROOT / "ml" / "clip" / "text_model.onnx"), providers=["CPUExecutionProvider"])
    labels, texts = [], []
    for g, ps in PROMPTS.items():
        labels += [g] * len(ps); texts += ps
    enc = tok(texts, padding="max_length", max_length=77, truncation=True, return_tensors="np")
    names = [i.name for i in text.get_inputs()]
    feeds = {"input_ids": enc["input_ids"].astype(np.int64)}
    if "attention_mask" in names:
        feeds["attention_mask"] = enc["attention_mask"].astype(np.int64)
    outs = text.run(None, feeds)
    out_names = [o.name for o in text.get_outputs()]
    emb = outs[out_names.index("text_embeds")] if "text_embeds" in out_names else outs[0]
    emb = emb / np.linalg.norm(emb, axis=1, keepdims=True)
    np.save(GATE / "clip_text.npy", emb.astype(np.float32))

    vision = ort.InferenceSession(str(GATE / "clip_vision.onnx"), providers=["CPUExecutionProvider"])
    v_out = [o.name for o in vision.get_outputs()]
    lab = np.array(labels)

    def scores(path: Path):
        e = vision.run(None, {"pixel_values": clip_pre(Image.open(path))})[v_out.index("image_embeds")]
        e = e / np.linalg.norm(e, axis=1, keepdims=True)
        z = 100.0 * (e @ emb.T)[0]
        p = np.exp(z - z.max()); p /= p.sum()
        return float(p[lab == "oral"].sum()), float(p[lab == "explicit"].sum())

    df = pd.read_csv(ROOT / "data" / "processed" / "manifest.csv", keep_default_na=False)
    random.seed(0)
    sample = pd.concat([g.sample(min(len(g), 120), random_state=0) for _, g in df.groupby("source")]).reset_index(drop=True)
    oral = np.array([scores(ROOT / "data" / "processed" / "images" / f)[0] for f in sample.file])
    thr = float(min(0.35, np.percentile(oral, 1)))
    per_source = {s: float(np.mean(oral[(sample.source == s).values] >= thr)) for s in sample.source.unique()}
    cfg = dict(labels=labels, clip_oral_min=thr, clip_explicit_max=0.30, nsfw_max=0.60,
               calibration=dict(n=int(len(oral)), oral_pass_rate=float(np.mean(oral >= thr)), per_source=per_source,
                                oral_p01=float(np.percentile(oral, 1)), oral_median=float(np.median(oral))))
    (GATE / "gate.json").write_text(json.dumps(cfg, indent=2))
    print(json.dumps(cfg["calibration"], indent=2), "threshold", thr)


if __name__ == "__main__":
    main()
