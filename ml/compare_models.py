"""
Compare trained ONNX models (and averaged ensembles) on the SAME validation/test images of data/processed_v2.
Thresholds are chosen on validation only (same rules as train.py), then reported on:
  * test_v1     – the original 239 test images (comparable with every earlier model)
  * test_zaidpy – the 79 test images from the added source
  * test_all    – both

  python ml/compare_models.py name=path/to/run_dir [name=...]    ->  ml/artifacts/compare_v2.json
"""
import itertools
import json
import os
import sys
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
import pandas as pd
from sklearn.metrics import roc_auc_score, roc_curve

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "processed_v2"
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)


def prep(path: Path, size: int) -> np.ndarray:
    rgb = cv2.cvtColor(cv2.imread(str(path)), cv2.COLOR_BGR2RGB)
    h, w = rgb.shape[:2]
    s = size / max(h, w)
    nh, nw = round(h * s), round(w * s)
    img = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR)
    c = np.zeros((size, size, 3), np.uint8)
    t, l = (size - nh) // 2, (size - nw) // 2
    c[t:t + nh, l:l + nw] = img
    return ((c.astype(np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)


def probs(run_dir: Path, files: list[str]) -> np.ndarray:
    cache = run_dir / "_probs_v2.npy"
    if cache.exists():
        return np.load(cache)
    meta = json.loads((run_dir / "model_meta.json").read_text()) if (run_dir / "model_meta.json").exists() else {}
    size = int(meta.get("img_size", 384))
    so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get("THREADS", 8))
    sess = ort.InferenceSession(str(run_dir / "model.onnx"), so, providers=["CPUExecutionProvider"])
    name = sess.get_inputs()[0].name
    out = []
    for i in range(0, len(files), 8):
        x = np.stack([prep(DATA / "images" / f, size) for f in files[i:i + 8]])
        x = np.concatenate([x, x[..., ::-1]])                     # mirror TTA
        z = sess.run(None, {name: np.ascontiguousarray(x)})[0]
        p = np.exp(z - z.max(1, keepdims=True)); p = (p / p.sum(1, keepdims=True))[:, 1]
        out.extend(((p[:len(p) // 2] + p[len(p) // 2:]) / 2).tolist())
        print(f"\r{run_dir.name}: {i + 8}/{len(files)}", end="", flush=True)
    print()
    out = np.array(out, np.float32); np.save(cache, out)
    return out


def thresholds(y, p):
    fpr, tpr, thr = roc_curve(y, p)
    hi = float(thr[np.argmax(tpr - fpr)])
    ok = np.where(tpr >= 0.90)[0]
    mod = float(min(thr[ok[0]], hi)) if len(ok) else hi
    return min(hi, 0.999), mod


def report(y, p, hi, mod):
    pred = p >= hi; tp = int((pred & (y == 1)).sum()); tn = int((~pred & (y == 0)).sum())
    fp = int((pred & (y == 0)).sum()); fn = int((~pred & (y == 1)).sum())
    flag = p >= mod
    return dict(n=int(len(y)), auc=round(float(roc_auc_score(y, p)), 4), acc=round((tp + tn) / len(y), 4),
                sens=round(tp / max(tp + fn, 1), 4), spec=round(tn / max(tn + fp, 1), 4),
                sens_some_or_high=round(float(flag[y == 1].mean()), 4), spec_some_or_high=round(float((~flag[y == 0]).mean()), 4),
                cm=[[tn, fp], [fn, tp]])


def main():
    runs = dict(a.split("=", 1) for a in sys.argv[1:])
    m = pd.read_csv(DATA / "manifest.csv", keep_default_na=False)
    m = m[m.split.isin(["val", "test"])].reset_index(drop=True)
    files, y = m.file.tolist(), m.target.to_numpy()
    P = {k: probs(Path(v), files) for k, v in runs.items()}
    for r in range(2, len(runs) + 1):
        for combo in itertools.combinations([k for k in runs if k != "v1_deployed"], r):
            P["+".join(combo)] = np.mean([P[k] for k in combo], 0)
    val = (m.split == "val").to_numpy()
    sets = {"test_v1": (m.split == "test") & (m.source != "zaidpy"), "test_zaidpy": (m.split == "test") & (m.source == "zaidpy"),
            "test_all": m.split == "test"}
    res = {}
    for k, p in P.items():
        hi, mod = thresholds(y[val], p[val])
        res[k] = dict(threshold_high=round(hi, 4), threshold_some=round(mod, 4),
                      val=report(y[val], p[val], hi, mod), **{s: report(y[msk.to_numpy()], p[msk.to_numpy()], hi, mod) for s, msk in sets.items()})
    (ROOT / "ml" / "artifacts" / os.environ.get("OUT", "compare_v2.json")).write_text(json.dumps(res, indent=1))
    print(f"{'model':42s} {'thrH':>6s} | {'v1 acc':>6s} {'auc':>6s} {'sens':>6s} {'spec':>6s} | {'zaid acc':>8s} {'auc':>6s} | {'all acc':>7s} {'auc':>6s} {'sens*':>6s}")
    for k, r in sorted(res.items(), key=lambda kv: -kv[1]["test_all"]["auc"]):
        a, z, t = r["test_v1"], r["test_zaidpy"], r["test_all"]
        print(f"{k:42s} {r['threshold_high']:6.3f} | {a['acc']:6.3f} {a['auc']:6.3f} {a['sens']:6.3f} {a['spec']:6.3f} | {z['acc']:8.3f} {z['auc']:6.3f} | {t['acc']:7.3f} {t['auc']:6.3f} {t['sens_some_or_high']:6.3f}")


if __name__ == "__main__":
    main()
