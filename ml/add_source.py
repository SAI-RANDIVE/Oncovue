"""
Create data/processed_v2 = data/processed (unchanged rows & splits) + new unique images from an extra source.
Existing train/val/test assignments are kept exactly, so v1 and v2 models are compared on the same original test set.

  python ml/add_source.py zaidpy data/external/zaidpy
"""
import json
import random
import shutil
import sys
from pathlib import Path

import imagehash
import numpy as np
import pandas as pd
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SRC, EXT = sys.argv[1], Path(sys.argv[2])
OLD, NEW = ROOT / "data" / "processed", ROOT / "data" / "processed_v2"
HAM, MIN_SIDE, MAX_SIDE = 6, 200, 768

old = pd.read_csv(OLD / "manifest.csv", keep_default_na=False)
(NEW / "images").mkdir(parents=True, exist_ok=True)
for f in old.file:
    dst = NEW / "images" / f
    if not dst.exists():
        shutil.copy(OLD / "images" / f, dst)

known = [imagehash.phash(Image.open(OLD / "images" / f).convert("RGB")) for f in old.file]
known_bits = np.array([h.hash.flatten() for h in known], dtype=np.int16)

added, stats = [], {"dup_existing": 0, "dup_within": 0, "too_small": 0, "conflict": 0}
seen: list[tuple[imagehash.ImageHash, int]] = []
for p in sorted(EXT.rglob("*")):
    if p.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
        continue
    target = 0 if "NON" in p.parent.name.upper() else 1
    try:
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
    except Exception:
        continue
    if min(im.size) < MIN_SIDE:
        stats["too_small"] += 1; continue
    h = imagehash.phash(im)
    if (np.abs(known_bits - h.hash.flatten().astype(np.int16)).sum(1) <= HAM).any():
        stats["dup_existing"] += 1; continue
    clash = [t for s, t in seen if (h - s) <= HAM]
    if clash:
        stats["dup_within" if clash[0] == target else "conflict"] += 1; continue
    seen.append((h, target))
    im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    name = f"{SRC}_{len(added):05d}.jpg"
    im.save(NEW / "images" / name, quality=94)
    added.append(dict(file=name, source=SRC, orig_label="cancer" if target else "non_cancer", target=target, bbox="",
                      original_path=str(p.resolve().relative_to(ROOT))))

random.seed(42)
for t in (0, 1):
    items = [r for r in added if r["target"] == t]
    random.shuffle(items)
    n = len(items); nt = round(n * 0.15); nv = round(n * 0.15)
    for i, r in enumerate(items):
        r["split"] = "test" if i < nt else "val" if i < nt + nv else "train"

new = pd.concat([old, pd.DataFrame(added)], ignore_index=True)
new.to_csv(NEW / "manifest.csv", index=False)
summary = new.groupby(["split", "source", "target"]).size().unstack(fill_value=0)
(NEW / "summary.txt").write_text(summary.to_string() + "\n\n" + json.dumps(stats))
print(summary); print(stats, "added", len(added))
