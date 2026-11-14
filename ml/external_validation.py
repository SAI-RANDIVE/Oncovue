"""
External validation: evaluate the deployed pipeline (gate + quality + model, exactly as the API runs it)
on a Kaggle dataset that was NOT used for training, after removing near-duplicates of our training images.

  python ml/external_validation.py data/external/zaidpy
"""
import collections
import json
import sys
from pathlib import Path

import imagehash
import numpy as np
import pandas as pd
from PIL import Image, ImageOps
from sklearn.metrics import accuracy_score, confusion_matrix, roc_auc_score

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
import app as api  # noqa: E402  (loads the exact deployed models + thresholds)

ext_dir = Path(sys.argv[1])
HAM = 8

train_hashes = []
for f in (ROOT / "data" / ("processed_v2" if (ROOT / "data" / "processed_v2").exists() else "processed") / "images").glob("*.jpg"):  # every image the model saw (or was tuned on)
    train_hashes.append(imagehash.phash(Image.open(f).convert("RGB")))
train_bits = np.array([h.hash.flatten() for h in train_hashes], dtype=np.uint8)

rows, seen = [], []
files = [p for p in ext_dir.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}]
stats = collections.Counter()
for p in files:
    label = 0 if any(k in p.parent.name.upper() for k in ("NON", "NORMAL", "HEALTHY", "BENIGN")) else 1
    try:
        pil = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
    except Exception:
        stats["unreadable"] += 1; continue
    h = imagehash.phash(pil)
    bits = h.hash.flatten().astype(np.uint8)
    if (np.abs(train_bits.astype(int) - bits).sum(1) <= HAM).any():
        stats["duplicate_of_training"] += 1; continue
    if any((h - s) <= HAM for s in seen):
        stats["duplicate_within_external"] += 1; continue
    seen.append(h)
    gate = api.safety_gate(pil)
    if not gate["ok"]:
        rows.append(dict(file=str(p), label=label, status=gate["reason"])); continue
    rgb = np.asarray(pil)
    q = api.quality(rgb)
    if q["issues"]:
        rows.append(dict(file=str(p), label=label, status=q["issues"][0])); continue
    x, _ = api.preprocess(rgb)
    lo, emb, _ = api.sess.run(None, {"image": x})
    lf = api.sess.run(None, {"image": x[:, :, :, ::-1].copy()})[0]
    prob = float((api.softmax(lo)[0, 1] + api.softmax(lf)[0, 1]) / 2)
    sim = float(np.sort(api.train_emb @ emb[0])[-5:].mean())
    status = "ok" if sim >= api.OOD_MIN else "not_oral_image"
    rows.append(dict(file=str(p), label=label, status=status, prob=prob))

df = pd.DataFrame(rows)
df.to_csv(ROOT / "ml" / "artifacts" / f"external_rows_{ext_dir.name}.csv", index=False)
ok = df[df.status == "ok"]
y, pr = ok.label.values, ok.prob.values
res = {"dataset": str(ext_dir), "files": len(files), **stats, "unique_new_images": len(df),
       "rejected_by_gates": df[df.status != "ok"].status.value_counts().to_dict(), "evaluated": int(len(ok))}
for name, thr in [("high_threshold", api.THR_HIGH), ("moderate_or_high", api.THR_MOD)]:
    pred = (pr >= thr).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    res[name] = dict(threshold=round(thr, 3), accuracy=round(accuracy_score(y, pred), 4), sensitivity=round(tp / max(tp + fn, 1), 4),
                     specificity=round(tn / max(tn + fp, 1), 4), confusion=[[int(tn), int(fp)], [int(fn), int(tp)]])
res["roc_auc"] = round(roc_auc_score(y, pr), 4) if len(set(y)) > 1 else None
out = ROOT / "ml" / "artifacts" / f"external_validation_{ext_dir.name}_{api.MODEL_VERSION.split('(')[0]}.json"
out.write_text(json.dumps(res, indent=2))
print(json.dumps(res, indent=2))
