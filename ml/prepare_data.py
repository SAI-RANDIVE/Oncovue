"""
Build a clean, de-duplicated, leakage-free training manifest from the raw Kaggle datasets.

Target (binary screening label):
    1 = suspicious   -> biopsy-confirmed neoplastic (PhotoMOCI) / malignant lesions (Karnataka set) / cancer (lips & tongue)
    0 = not suspicious -> aphthous & traumatic ulcers (PhotoMOCI), benign lesions, healthy mouths, benign tongue conditions

Steps
  1. Collect records from every source with their original label (and lesion bounding box when available).
  2. Perceptual-hash every image and group near-duplicates (several Kaggle uploads re-share the same pictures).
     Groups with conflicting labels are dropped; a group always lands in ONE split -> no train/test leakage.
  3. Down-sample the very large, pre-augmented tongue set so it cannot dominate.
  4. Resize to max 768px, save to data/processed/images, stratified group split 70/15/15.

Usage:  python ml/prepare_data.py
"""
from __future__ import annotations

import collections
import json
import os
import random
from pathlib import Path

import imagehash
import numpy as np
import pandas as pd
from PIL import Image, ImageOps
from tqdm import tqdm

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"
IMG_OUT = OUT / "images"
MAX_SIDE = 768
HAMMING_DUP = 6  # phash distance at or below this = same picture (resized / re-compressed / lightly edited)
SEED = 42

TONGUE_CAPS = {  # after de-duplication
    "Healthy Tongue": 260,
    "Geographic Tongue": 60,
    "Tongue Ulcer": 60,
    "Black Hairy Tongue": 40,
    "Median Rhomboid": 40,
    "Ankyloglossia": 40,
}


def walk_images(folder: Path):
    exts = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff"}
    for p in sorted(folder.rglob("*")):
        if p.suffix.lower() in exts and p.is_file():
            yield p


def collect() -> list[dict]:
    recs: list[dict] = []

    # --- PhotoMOCI (University of Pisa / Palermo, histopathology-confirmed, COCO bboxes) ---
    pm = RAW / "photomoci"
    coco_path = next(pm.rglob("dataset.json"))
    coco = json.loads(coco_path.read_text(encoding="utf-8"))
    cats = {c["id"]: c["name"] for c in coco["categories"]}
    files = {p.name: p for p in walk_images(pm)}
    official = {}  # authors' published split -> results comparable with the PhotoMOCI paper
    for split in ("train", "val", "test"):
        for im in json.loads((pm / f"{split}.json").read_text(encoding="utf-8"))["images"]:
            official[im["file_name"]] = split
    anns = collections.defaultdict(list)
    for a in coco["annotations"]:
        anns[a["image_id"]].append(a)
    for im in coco["images"]:
        a = anns.get(im["id"])
        p = files.get(im["file_name"])
        if not a or p is None:
            continue
        names = {cats[x["category_id"]] for x in a}
        target = 1 if "neoplastic" in names else 0
        xs = [x["bbox"] for x in a]  # [x, y, w, h] in original pixels
        x0 = min(b[0] for b in xs); y0 = min(b[1] for b in xs)
        x1 = max(b[0] + b[2] for b in xs); y1 = max(b[1] + b[3] for b in xs)
        recs.append(dict(path=str(p), source="photomoci", orig_label="+".join(sorted(names)), target=target,
                         split=official.get(im["file_name"]), bbox=[x0 / im["width"], y0 / im["height"], x1 / im["width"], y1 / im["height"]]))

    # --- Oral Lesions Malignancy (Karnataka, India; ORIGINAL images only - augmented copies would leak) ---
    gb = RAW / "gobara"
    for sub, t in [("benign_lesions", 0), ("malignant_lesions", 1)]:
        for p in walk_images(next(gb.rglob(sub))):
            if "augmented" in str(p):
                continue
            recs.append(dict(path=str(p), source="karnataka", orig_label=sub, target=t, bbox=None))

    # --- Oral cancer lips & tongue (web collected) ---
    sh = RAW / "shivam"
    for sub, t in [("cancer", 1), ("non-cancer", 0)]:
        for p in walk_images(next(x for x in sh.rglob(sub) if x.is_dir() and x.name == sub)):
            recs.append(dict(path=str(p), source="lips_tongue", orig_label=sub, target=t, bbox=None))

    # --- Tongue conditions (healthy + benign conditions) ---
    tg = RAW / "tongue"
    for cls in TONGUE_CAPS:
        for d in tg.rglob(cls):
            if d.is_dir():
                for p in walk_images(d):
                    recs.append(dict(path=str(p), source="tongue", orig_label=cls, target=0, bbox=None))
    return recs


def phash_all(recs):
    keep = []
    for r in tqdm(recs, desc="hashing"):
        try:
            with Image.open(r["path"]) as im:
                im = ImageOps.exif_transpose(im).convert("RGB")
                if min(im.size) < 64:
                    continue
                r["w"], r["h"] = im.size
                r["phash"] = int(str(imagehash.phash(im, hash_size=8)), 16)
                keep.append(r)
        except Exception as e:  # corrupt file
            print("skip", r["path"], e)
    return keep


def group_duplicates(recs):
    n = len(recs)
    bits = np.array([[(r["phash"] >> i) & 1 for i in range(64)] for r in recs], dtype=np.float32)
    parent = list(range(n))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    inv = 1.0 - bits
    chunk = 1024
    for s in tqdm(range(0, n, chunk), desc="dedup"):
        b = bits[s:s + chunk]
        dist = b @ inv.T + (1.0 - b) @ bits.T  # hamming distance
        ii, jj = np.where(dist <= HAMMING_DUP)
        for i, j in zip(ii + s, jj):
            if i < j:
                ra, rb = find(i), find(j)
                if ra != rb:
                    parent[rb] = ra
    for i, r in enumerate(recs):
        r["group"] = find(i)
    return recs


def main():
    random.seed(SEED)
    recs = phash_all(collect())
    print("collected", collections.Counter((r["source"], r["target"]) for r in recs))
    recs = group_duplicates(recs)

    groups = collections.defaultdict(list)
    for r in recs:
        groups[r["group"]].append(r)
    clean, conflicts, dups = [], 0, 0
    src_rank = {"photomoci": 0, "karnataka": 1, "lips_tongue": 2, "tongue": 3}
    for g, members in groups.items():
        if len({m["target"] for m in members}) > 1:
            conflicts += 1
            continue
        # keep one representative per duplicate group (prefer the clinical source & largest image)
        members.sort(key=lambda m: (src_rank[m["source"]], -(m["w"] * m["h"])))
        clean.append(members[0])
        dups += len(members) - 1
    print(f"duplicates removed: {dups}, conflicting groups dropped: {conflicts}")

    # cap tongue classes
    final, by_cls = [], collections.defaultdict(list)
    for r in clean:
        if r["source"] == "tongue":
            by_cls[r["orig_label"]].append(r)
        else:
            final.append(r)
    for cls, items in by_cls.items():
        random.shuffle(items)
        final.extend(items[: TONGUE_CAPS[cls]])

    # stratified split on (source, target); each record is its own de-duplicated group now
    strata = collections.defaultdict(list)
    for r in final:
        strata[(r["source"], r["target"])].append(r)
    for key, items in strata.items():
        random.shuffle(items)
        n = len(items)
        n_test = max(1, round(n * 0.15)); n_val = max(1, round(n * 0.15))
        if all(r.get("split") for r in items):  # PhotoMOCI keeps its official split
            continue
        for i, r in enumerate(items):
            r["split"] = "test" if i < n_test else "val" if i < n_test + n_val else "train"

    IMG_OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for k, r in enumerate(tqdm(final, desc="resizing")):
        with Image.open(r["path"]) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
            name = f"{r['source']}_{k:05d}.jpg"
            im.save(IMG_OUT / name, quality=94)
        rows.append(dict(file=name, source=r["source"], orig_label=r["orig_label"], target=r["target"],
                         split=r["split"], bbox=json.dumps(r["bbox"]) if r["bbox"] else "",
                         original_path=os.path.relpath(r["path"], ROOT)))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "manifest.csv", index=False)
    summary = df.groupby(["split", "source", "target"]).size().unstack(fill_value=0)
    print(summary)
    print(df.groupby(["split", "target"]).size().unstack(fill_value=0))
    (OUT / "summary.txt").write_text(summary.to_string() + f"\n\nduplicates removed: {dups}\nconflicting groups dropped: {conflicts}\n")


if __name__ == "__main__":
    main()
