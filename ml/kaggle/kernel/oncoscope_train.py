from __future__ import annotations
# ==== Oncovue GPU training (auto-generated from ml/train.py) ====
import glob, os, subprocess, sys
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "albumentations==2.0.8", "onnx", "onnxscript", "timm>=1.0.15"], check=False)
_m = glob.glob("/kaggle/input/**/manifest.csv", recursive=True)
assert _m, "dataset not mounted"
os.environ["ONCO_DATA"] = os.path.dirname(_m[0])
os.environ["ONCO_OUT"] = "/kaggle/working/artifacts"
print("data at", os.environ["ONCO_DATA"], flush=True)
"""
Fine-tune a pretrained image classifier for oral-lesion screening and export a lightweight ONNX model.

  python ml/train.py --backbone efficientnet_b0 --img 320 --epochs 30          # CPU-friendly (laptop)
  python ml/train.py --backbone tf_efficientnetv2_s --img 384 --epochs 40      # stronger (Kaggle GPU)

Outputs (ml/artifacts/<run>/):
  model.onnx        logits + embedding + class-activation map (heatmap) in one graph
  model_meta.json   preprocessing, labels, decision thresholds, out-of-distribution gate stats
  metrics.json      accuracy / precision / recall / F1 / specificity / ROC-AUC, confusion matrix, per-source and robustness results
  confusion_matrix.png, roc.png, training_log.csv
"""

import argparse
import json
import math
import os
import random
import time
from pathlib import Path

import albumentations as A
import cv2
import numpy as np
import pandas as pd
import timm
import torch
import torch.nn as nn
import torch.nn.functional as F
from albumentations.pytorch import ToTensorV2
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score, recall_score,
                             roc_auc_score, roc_curve)
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.environ.get("ONCO_DATA", ROOT / "data" / "processed"))
ARTIFACTS = Path(os.environ.get("ONCO_OUT", ROOT / "ml" / "artifacts"))
LABELS = ["not_suspicious", "suspicious"]
MEAN, STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)


# ----------------------------------------------------------------------------- augmentation
def train_tf(size: int) -> A.Compose:
    """Real-world phone-photo variability: orientation, framing, lighting, blur, colour loss, compression, noise."""
    return A.Compose([
        A.RandomResizedCrop(size=(size, size), scale=(0.45, 1.0), ratio=(0.75, 1.33)),
        A.HorizontalFlip(p=0.5),
        A.VerticalFlip(p=0.2),                                   # upper/lower jaw, mirrored selfies
        A.Affine(rotate=(-30, 30), scale=(0.85, 1.15), translate_percent=(-0.06, 0.06), p=0.6),
        A.Perspective(scale=(0.02, 0.06), p=0.2),
        A.OneOf([                                                # lighting (dim room, flash, torch-light)
            A.RandomBrightnessContrast(brightness_limit=0.3, contrast_limit=0.3),
            A.RandomGamma(gamma_limit=(65, 150)),
            A.CLAHE(clip_limit=3.0),
        ], p=0.7),
        A.OneOf([                                                # colour casts from different cameras / white balance
            A.HueSaturationValue(hue_shift_limit=6, sat_shift_limit=25, val_shift_limit=15),
            A.ColorJitter(brightness=0.1, contrast=0.1, saturation=0.25, hue=0.02),
            A.RGBShift(r_shift_limit=12, g_shift_limit=12, b_shift_limit=12),
        ], p=0.5),
        A.ToGray(p=0.08),                                        # black & white images
        A.OneOf([                                                # blurry / shaky / out-of-focus phone shots
            A.GaussianBlur(blur_limit=(3, 7)),
            A.MotionBlur(blur_limit=(3, 9)),
            A.Defocus(radius=(1, 3)),
        ], p=0.3),
        A.OneOf([                                                # sensor noise in low light
            A.GaussNoise(std_range=(0.02, 0.08)),
            A.ISONoise(color_shift=(0.01, 0.04), intensity=(0.1, 0.4)),
        ], p=0.25),
        A.Downscale(scale_range=(0.35, 0.8), p=0.15),            # low-resolution cameras / thumbnails
        A.ImageCompression(quality_range=(30, 95), p=0.4),       # WhatsApp / heavy JPEG
        A.RandomShadow(p=0.1),
        A.CoarseDropout(num_holes_range=(1, 4), hole_height_range=(0.05, 0.15), hole_width_range=(0.05, 0.15), p=0.2),
        A.Normalize(mean=MEAN, std=STD),
        ToTensorV2(),
    ])


def eval_tf(size: int, extra: list | None = None) -> A.Compose:
    return A.Compose([
        A.LongestMaxSize(max_size=size),
        A.PadIfNeeded(min_height=size, min_width=size, border_mode=cv2.BORDER_CONSTANT, fill=0),
        *(extra or []),
        A.Normalize(mean=MEAN, std=STD),
        ToTensorV2(),
    ])


# Corruptions used to report robustness on the held-out test set
ROBUSTNESS = {
    "clean": [],
    "horizontal_flip": [A.HorizontalFlip(p=1)],
    "rotate_20": [A.Affine(rotate=20, p=1)],
    "grayscale": [A.ToGray(p=1)],
    "blur": [A.GaussianBlur(blur_limit=(7, 7), p=1)],
    "motion_blur": [A.MotionBlur(blur_limit=(9, 9), p=1)],
    "dark": [A.RandomBrightnessContrast(brightness_limit=(-0.35, -0.35), contrast_limit=0, p=1)],
    "bright": [A.RandomBrightnessContrast(brightness_limit=(0.3, 0.3), contrast_limit=0, p=1)],
    "jpeg_q30": [A.ImageCompression(quality_range=(30, 30), p=1)],
    "low_res": [A.Downscale(scale_range=(0.4, 0.4), p=1)],
    "noise": [A.GaussNoise(std_range=(0.06, 0.06), p=1)],
}


# ----------------------------------------------------------------------------- data
class OralDataset(Dataset):
    def __init__(self, df: pd.DataFrame, tf: A.Compose, lesion_crop_p: float = 0.0, seed_offset: int = 0):
        self.df = df.reset_index(drop=True)
        self.tf = tf
        self.lesion_crop_p = lesion_crop_p
        self.cache: dict[int, np.ndarray] = {}

    def __len__(self):
        return len(self.df)

    def _load(self, i):
        if i not in self.cache:
            img = cv2.imread(str(DATA / "images" / self.df.file[i]), cv2.IMREAD_COLOR)
            self.cache[i] = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        return self.cache[i]

    def __getitem__(self, i):
        img = self._load(i)
        bbox = self.df.bbox[i]
        if self.lesion_crop_p and isinstance(bbox, str) and bbox and random.random() < self.lesion_crop_p:
            # crop around the annotated lesion with random context so the model learns to look at the lesion
            x0, y0, x1, y1 = json.loads(bbox)
            h, w = img.shape[:2]
            m = random.uniform(0.15, 0.8)
            bw, bh = (x1 - x0), (y1 - y0)
            cx0 = max(0, int((x0 - m * bw) * w)); cy0 = max(0, int((y0 - m * bh) * h))
            cx1 = min(w, int((x1 + m * bw) * w)); cy1 = min(h, int((y1 + m * bh) * h))
            if cx1 - cx0 > 32 and cy1 - cy0 > 32:
                img = img[cy0:cy1, cx0:cx1]
        x = self.tf(image=img)["image"]
        return x, int(self.df.target[i])


def make_sampler(df: pd.DataFrame) -> WeightedRandomSampler:
    # balance classes AND stop any single source (e.g. healthy tongues) from dominating an epoch
    key = df.source + "_" + df.target.astype(str)
    w_key = 1.0 / key.map(key.value_counts())
    w_cls = 1.0 / df.target.map(df.target.value_counts())
    w = (w_key ** 0.5) * w_cls
    w = w / w.sum()
    return WeightedRandomSampler(torch.tensor(w.values, dtype=torch.double), num_samples=len(df), replacement=True)


# ----------------------------------------------------------------------------- model
class ExportWrapper(nn.Module):
    """logits, L2-normalised embedding (for out-of-distribution gate), class activation map (heatmap)."""

    def __init__(self, m: nn.Module):
        super().__init__()
        self.m = m

    def forward(self, x):
        f = self.m.forward_features(x)                       # B,C,h,w
        emb = self.m.forward_head(f, pre_logits=True)        # B,C
        logits = self.m.get_classifier()(emb)
        w = self.m.get_classifier().weight                   # K,C
        cam = torch.einsum("kc,bchw->bkhw", w, f)
        return logits, F.normalize(emb, dim=1), cam


@torch.no_grad()
def predict(model, loader, device, tta=True):
    model.eval()
    probs, ys = [], []
    for x, y in loader:
        x = x.to(device)
        p = model(x).softmax(1)
        if tta:
            p = (p + model(torch.flip(x, dims=[3])).softmax(1)) / 2
        probs.append(p[:, 1].cpu().numpy()); ys.append(y.numpy())
    return np.concatenate(probs), np.concatenate(ys)


@torch.no_grad()
def embeddings(model, loader, device):
    model.eval()
    out = []
    for x, _ in loader:
        f = model.forward_features(x.to(device))
        out.append(F.normalize(model.forward_head(f, pre_logits=True), dim=1).cpu().numpy())
    return np.concatenate(out)


def metrics_at(y, p, thr):
    pred = (p >= thr).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return dict(threshold=float(thr), accuracy=accuracy_score(y, pred), precision=precision_score(y, pred, zero_division=0),
                recall_sensitivity=recall_score(y, pred, zero_division=0), specificity=tn / max(tn + fp, 1),
                f1=f1_score(y, pred, zero_division=0), confusion_matrix=[[int(tn), int(fp)], [int(fn), int(tp)]],
                roc_auc=roc_auc_score(y, p) if len(set(y)) > 1 else float("nan"))


def pick_thresholds(y, p):
    fpr, tpr, thr = roc_curve(y, p)
    youden = thr[np.argmax(tpr - fpr)]
    ok = np.where(tpr >= 0.95)[0]                          # screening: catch >=95% of suspicious lesions
    high_sens = thr[ok[0]] if len(ok) else youden
    return float(np.clip(youden, 0.05, 0.95)), float(np.clip(min(high_sens, youden), 0.02, 0.95))


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--backbone", default="efficientnet_b0")
    ap.add_argument("--img", type=int, default=320)
    ap.add_argument("--epochs", type=int, default=30)
    ap.add_argument("--bs", type=int, default=24)
    ap.add_argument("--lr", type=float, default=3e-4)
    ap.add_argument("--wd", type=float, default=0.05)
    ap.add_argument("--patience", type=int, default=8)
    ap.add_argument("--workers", type=int, default=0)
    ap.add_argument("--run", default=None)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--threads", type=int, default=10)  # 10 is fastest on Core Ultra 5 125U (low-power cores slow down 14)
    args = ap.parse_args()

    random.seed(args.seed); np.random.seed(args.seed); torch.manual_seed(args.seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cpu":
        torch.set_num_threads(args.threads)
    run = args.run or f"{args.backbone}_{args.img}"
    out = ARTIFACTS / run
    out.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(DATA / "manifest.csv", keep_default_na=False)
    tr, va, te = (df[df.split == s].reset_index(drop=True) for s in ("train", "val", "test"))
    print(f"device={device} train={len(tr)} val={len(va)} test={len(te)}", flush=True)

    dl_tr = DataLoader(OralDataset(tr, train_tf(args.img), lesion_crop_p=0.35), batch_size=args.bs,
                       sampler=make_sampler(tr), num_workers=args.workers, drop_last=True)
    dl_va = DataLoader(OralDataset(va, eval_tf(args.img)), batch_size=args.bs * 2, num_workers=args.workers)

    model = timm.create_model(args.backbone, pretrained=True, num_classes=2, drop_rate=0.3, drop_path_rate=0.1).to(device)
    model = model.to(memory_format=torch.channels_last)
    ema = timm.utils.ModelEmaV3(model, decay=0.995)
    head = set(id(p) for p in model.get_classifier().parameters())
    opt = torch.optim.AdamW([
        {"params": [p for p in model.parameters() if id(p) not in head], "lr": args.lr},
        {"params": list(model.get_classifier().parameters()), "lr": args.lr * 5},
    ], weight_decay=args.wd)
    steps = args.epochs * len(dl_tr); warm = len(dl_tr) * 2
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (1 + math.cos(math.pi * min(1.0, s / steps))))
    crit = nn.CrossEntropyLoss(label_smoothing=0.1)

    best, bad, log = -1.0, 0, []
    for ep in range(1, args.epochs + 1):
        model.train(); t0 = time.time(); tot = 0.0
        for x, y in dl_tr:
            x, y = x.to(device), y.to(device)
            loss = crit(model(x), y)
            opt.zero_grad(set_to_none=True); loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step(); sched.step(); ema.update(model)
            tot += loss.item() * len(x)
        p, y = predict(ema.module, dl_va, device, tta=False)
        auc = roc_auc_score(y, p); acc = accuracy_score(y, p >= 0.5)
        log.append(dict(epoch=ep, loss=tot / (len(dl_tr) * args.bs), val_auc=auc, val_acc=acc, sec=time.time() - t0))
        print(f"ep {ep:02d} loss {log[-1]['loss']:.4f} val_auc {auc:.4f} val_acc {acc:.4f} ({log[-1]['sec']:.0f}s)", flush=True)
        score = auc + 0.25 * acc
        if score > best:
            best, bad = score, 0
            torch.save(ema.module.state_dict(), out / "best.pt")
        else:
            bad += 1
            if bad >= args.patience:
                print("early stop"); break
    pd.DataFrame(log).to_csv(out / "training_log.csv", index=False)

    # ---------------- evaluation
    model.load_state_dict(torch.load(out / "best.pt", map_location=device)); model.eval()
    pv, yv = predict(model, dl_va, device)
    thr_bal, thr_screen = pick_thresholds(yv, pv)
    dl_te = DataLoader(OralDataset(te, eval_tf(args.img)), batch_size=args.bs * 2)
    pt, yt = predict(model, dl_te, device)
    res = dict(backbone=args.backbone, img=args.img, n_train=len(tr), n_val=len(va), n_test=len(te),
               test_balanced=metrics_at(yt, pt, thr_bal), test_screening=metrics_at(yt, pt, thr_screen),
               val_balanced=metrics_at(yv, pv, thr_bal))
    res["per_source"] = {}
    for s in te.source.unique():
        m = (te.source == s).values
        res["per_source"][s] = dict(n=int(m.sum()), accuracy=float(accuracy_score(yt[m], pt[m] >= thr_bal)))
    res["robustness_accuracy"] = {}
    for name, extra in ROBUSTNESS.items():
        pr, yr = predict(model, DataLoader(OralDataset(te, eval_tf(args.img, extra)), batch_size=args.bs * 2), device)
        res["robustness_accuracy"][name] = dict(accuracy=float(accuracy_score(yr, pr >= thr_bal)),
                                                auc=float(roc_auc_score(yr, pr)))
    (out / "metrics.json").write_text(json.dumps(res, indent=2, default=float))
    print(json.dumps(res["test_balanced"], indent=2, default=float))
    plots(yt, pt, thr_bal, out)

    # ---------------- out-of-distribution gate: cosine similarity of an upload to the training images
    dl_tr_eval = DataLoader(OralDataset(tr, eval_tf(args.img)), batch_size=args.bs * 2)
    e_tr = embeddings(model, dl_tr_eval, device)
    e_va = embeddings(model, dl_va, device)
    k = 5
    sims = np.sort(e_va @ e_tr.T, axis=1)[:, -k:].mean(1)
    np.save(out / "train_embeddings.npy", e_tr.astype(np.float16))

    # ---------------- export ONNX (CPU, opset 17)
    model_cpu = timm.create_model(args.backbone, pretrained=False, num_classes=2)
    model_cpu.load_state_dict(torch.load(out / "best.pt", map_location="cpu")); model_cpu.eval()
    wrap = ExportWrapper(model_cpu).eval()
    dummy = torch.randn(1, 3, args.img, args.img)
    torch.onnx.export(wrap, dummy, out / "model.onnx", input_names=["image"], output_names=["logits", "embedding", "cam"],
                      dynamic_axes={"image": {0: "b"}, "logits": {0: "b"}, "embedding": {0: "b"}, "cam": {0: "b"}},
                      opset_version=17, dynamo=False)
    meta = dict(backbone=args.backbone, img_size=args.img, mean=MEAN, std=STD, labels=LABELS, resize="longest_side_pad",
                threshold_balanced=thr_bal, threshold_screening=thr_screen, ood_knn_k=k,
                ood_similarity_p01=float(np.percentile(sims, 1)), ood_similarity_p05=float(np.percentile(sims, 5)),
                test_metrics=res["test_balanced"], created=time.strftime("%Y-%m-%d %H:%M"))
    (out / "model_meta.json").write_text(json.dumps(meta, indent=2, default=float))
    print("saved", out)


def plots(y, p, thr, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    cm = confusion_matrix(y, p >= thr)
    fig, ax = plt.subplots(figsize=(4.2, 3.8))
    ax.imshow(cm, cmap="Blues")
    for (i, j), v in np.ndenumerate(cm):
        ax.text(j, i, str(v), ha="center", va="center", fontsize=14, color="white" if v > cm.max() / 2 else "black")
    ax.set_xticks([0, 1], ["Not suspicious", "Suspicious"]); ax.set_yticks([0, 1], ["Not suspicious", "Suspicious"])
    ax.set_xlabel("Predicted"); ax.set_ylabel("Actual"); ax.set_title("Test set confusion matrix")
    fig.tight_layout(); fig.savefig(out / "confusion_matrix.png", dpi=160); plt.close(fig)
    fpr, tpr, _ = roc_curve(y, p)
    fig, ax = plt.subplots(figsize=(4.2, 3.8))
    ax.plot(fpr, tpr, lw=2, label=f"AUC = {roc_auc_score(y, p):.3f}"); ax.plot([0, 1], [0, 1], "--", c="grey")
    ax.set_xlabel("False positive rate"); ax.set_ylabel("True positive rate (sensitivity)"); ax.legend(loc="lower right")
    ax.set_title("ROC curve (test set)"); fig.tight_layout(); fig.savefig(out / "roc.png", dpi=160); plt.close(fig)





if __name__ == '__main__':
    import traceback
    sys.argv = ['train', '--backbone', 'convnext_tiny.fb_in22k_ft_in1k', '--img', '384', '--epochs', '30', '--bs', '24', '--workers', '4', '--patience', '8', '--seed', '42', '--run', 'v2_convnext_tiny_s42']
    try:
        main()
    except Exception:
        traceback.print_exc()
    sys.argv = ['train', '--backbone', 'convnext_tiny.fb_in22k_ft_in1k', '--img', '384', '--epochs', '30', '--bs', '24', '--workers', '4', '--patience', '8', '--seed', '7', '--run', 'v2_convnext_tiny_s7']
    try:
        main()
    except Exception:
        traceback.print_exc()
    sys.argv = ['train', '--backbone', 'tf_efficientnetv2_s.in21k_ft_in1k', '--img', '384', '--epochs', '30', '--bs', '24', '--workers', '4', '--patience', '8', '--seed', '42', '--run', 'v2_effv2s_s42']
    try:
        main()
    except Exception:
        traceback.print_exc()
