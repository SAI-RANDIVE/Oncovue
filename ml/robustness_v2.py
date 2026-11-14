"""
Robustness of the DEPLOYED model (api/model: primary + ensemble members) on the v2 test set (318 images),
using the deployed thresholds, for real-world photo conditions. Also reports how often the app's quality
gate would reject the corrupted photo (asking the user to retake it) instead of scoring it.

  python ml/robustness_v2.py        ->  ml/artifacts/robustness_v2.json
"""
import json
import os
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
import pandas as pd
from sklearn.metrics import roc_auc_score

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "processed_v2"
MODEL = ROOT / "api" / "model"


def quality(rgb):
    """Same rules and constants as api/app.py quality() (retake request instead of a score)."""
    h, w = rgb.shape[:2]
    g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    s = 512 / max(h, w)
    g = cv2.resize(g, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    blur, bright = float(cv2.Laplacian(g, cv2.CV_64F).var()), float(g.mean())
    issues = [k for k, bad in [("low_resolution", min(h, w) < 200), ("too_dark", bright < 45), ("overexposed", bright > 235), ("blurry", blur < 35)] if bad]
    return {"issues": issues}


meta = json.loads((MODEL / "model_meta.json").read_text())
ENS = meta["ensemble"]
HI, SOME = ENS["threshold_high"], ENS["threshold_some"]
MEAN, STD = np.array(meta["mean"], np.float32), np.array(meta["std"], np.float32)
SIZE = int(meta["img_size"])
so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get("THREADS", 8))
sessions = [ort.InferenceSession(str(MODEL / m), so, providers=["CPUExecutionProvider"]) for m in ENS["members"]]
rng = np.random.default_rng(0)


def prep(rgb):
    h, w = rgb.shape[:2]; s = SIZE / max(h, w)
    nh, nw = round(h * s), round(w * s)
    img = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR)
    c = np.zeros((SIZE, SIZE, 3), np.uint8); t, l = (SIZE - nh) // 2, (SIZE - nw) // 2
    c[t:t + nh, l:l + nw] = img
    return ((c.astype(np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)


def motion(img, k=15):
    ker = np.zeros((k, k), np.float32); ker[k // 2] = 1 / k
    return cv2.filter2D(img, -1, ker)


def jpeg(img, q):
    ok, b = cv2.imencode(".jpg", cv2.cvtColor(img, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, q])
    return cv2.cvtColor(cv2.imdecode(b, 1), cv2.COLOR_BGR2RGB)


def rotate(img, deg):
    h, w = img.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), deg, 1.0)
    return cv2.warpAffine(img, M, (w, h), borderMode=cv2.BORDER_REFLECT)


CONDITIONS = {
    "Original": lambda x: x,
    "Mirrored (left-right)": lambda x: x[:, ::-1].copy(),
    "Upside down": lambda x: x[::-1].copy(),
    "Rotated 20°": lambda x: rotate(x, 20),
    "Black & white": lambda x: np.repeat(cv2.cvtColor(x, cv2.COLOR_RGB2GRAY)[..., None], 3, 2),
    "Mild blur (phone shake)": lambda x: cv2.GaussianBlur(x, (0, 0), 1.5),
    "Strong blur": lambda x: cv2.GaussianBlur(x, (0, 0), 4),
    "Motion blur": motion,
    "Dark (−35%)": lambda x: (x * 0.65).astype(np.uint8),
    "Bright (+30%)": lambda x: np.clip(x * 1.3, 0, 255).astype(np.uint8),
    "WhatsApp-style JPEG (q=30)": lambda x: jpeg(x, 30),
    "Low resolution (40%)": lambda x: cv2.resize(cv2.resize(x, None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA), (x.shape[1], x.shape[0])),
    "Sensor noise": lambda x: np.clip(x + rng.normal(0, 12, x.shape), 0, 255).astype(np.uint8),
    "Warm colour cast": lambda x: np.clip(x * np.array([1.15, 1.0, 0.82]), 0, 255).astype(np.uint8),
}


def predict(batch):
    x = np.stack(batch); both = np.ascontiguousarray(np.concatenate([x, x[..., ::-1]]))
    ps = []
    for s in sessions:
        out = s.run(None, {s.get_inputs()[0].name: both})[0]
        p = np.exp(out - out.max(1, keepdims=True)); p = (p / p.sum(1, keepdims=True))[:, 1]
        ps.append((p[:len(x)] + p[len(x):]) / 2)
    return np.mean(ps, 0)


def main():
    m = pd.read_csv(DATA / "manifest.csv", keep_default_na=False)
    m = m[m.split == "test"].reset_index(drop=True)
    y = m.target.to_numpy()
    imgs = [cv2.cvtColor(cv2.imread(str(DATA / "images" / f)), cv2.COLOR_BGR2RGB) for f in m.file]
    part = ROOT / "ml" / "artifacts" / "robustness_v2.partial.json"   # resume support
    res = json.loads(part.read_text(encoding="utf-8")) if part.exists() else {}
    for name, fn in CONDITIONS.items():
        if name in res:
            continue
        cimgs = [fn(im) for im in imgs]
        rejected = np.array([bool(quality(c)["issues"]) for c in cimgs])
        p = []
        for i in range(0, len(cimgs), 8):
            p.extend(predict([prep(c) for c in cimgs[i:i + 8]]).tolist())
        p = np.array(p)
        hi, flag = p >= HI, p >= SOME
        r = dict(
            n=int(len(y)),
            auc=round(float(roc_auc_score(y, p)), 4),
            accuracy=round(float((hi == (y == 1)).mean()), 4),
            sensitivity=round(float(hi[y == 1].mean()), 4),
            specificity=round(float((~hi[y == 0]).mean()), 4),
            flagged_some_or_high=round(float(flag[y == 1].mean()), 4),
            mean_score_suspicious=round(float(p[y == 1].mean() * 100), 1),
            mean_score_not_suspicious=round(float(p[y == 0].mean() * 100), 1),
            retake_requested=round(float(rejected.mean()), 4),
        )
        acc_ok = (hi == (y == 1))[~rejected]
        r["accuracy_on_accepted"] = round(float(acc_ok.mean()), 4) if len(acc_ok) else None
        res[name] = r
        part.write_text(json.dumps(res, indent=1, ensure_ascii=False), encoding="utf-8")
        print(f"{name:28s} acc {r['accuracy']:.3f} auc {r['auc']:.3f} sens {r['sensitivity']:.3f} spec {r['specificity']:.3f} "
              f"some+ {r['flagged_some_or_high']:.3f} scores {r['mean_score_suspicious']:.0f}/{r['mean_score_not_suspicious']:.0f} retake {r['retake_requested']:.2f}", flush=True)
    (ROOT / "ml" / "artifacts" / "robustness_v2.json").write_text(json.dumps(res, indent=1, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
