"""
Charts for the Oncovue handbook (Project Buddyy branding). All numbers come from measured artifacts.

  python ml/handbook_charts.py   ->  docs/handbook/charts/*.png
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from sklearn.metrics import confusion_matrix, roc_auc_score, roc_curve  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
A = ROOT / "ml" / "artifacts"
OUT = ROOT / "docs" / "handbook" / "charts"
OUT.mkdir(parents=True, exist_ok=True)

NAVY, BLUE, AMBER, GREEN, RED, MUTED, LINE = "#0d2347", "#0a7cf0", "#ffb020", "#1a9c57", "#c0392b", "#5b6980", "#e6eaf2"
plt.rcParams.update({
    "font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": LINE, "axes.labelcolor": NAVY, "xtick.color": MUTED,
    "ytick.color": MUTED, "axes.titleweight": "bold", "axes.titlesize": 12, "axes.titlecolor": NAVY, "axes.spines.top": False,
    "axes.spines.right": False, "axes.grid": True, "grid.color": LINE, "grid.linewidth": 0.8, "axes.axisbelow": True,
    "figure.dpi": 200, "savefig.bbox": "tight", "savefig.facecolor": "white",
})

meta = json.loads((ROOT / "api" / "model" / "model_meta.json").read_text())
HI, SOME = meta["ensemble"]["threshold_high"], meta["ensemble"]["threshold_some"]


def save(fig, name):
    fig.savefig(OUT / f"{name}.png")
    plt.close(fig)
    print("chart", name)


# ---------------------------------------------------------------- model comparison
cmp_ = json.loads((A / "compare_v2.json").read_text())
names = {"v1_deployed": "Previous (v1)\nConvNeXt-T", "effv2s": "EfficientNetV2-S", "cnx_s42": "ConvNeXt-T", "cnx_s42+cnx_s7+effv2s": "Oncovue\n3-model ensemble"}
metrics = [("acc", "Accuracy"), ("sens", "Sensitivity"), ("spec", "Specificity"), ("auc", "AUC")]
fig, ax = plt.subplots(figsize=(8.6, 3.6))
x = np.arange(len(names)); wd = 0.2
for i, ((k, label), col) in enumerate(zip(metrics, [NAVY, BLUE, GREEN, AMBER])):
    vals = [cmp_[m]["test_all"][k] * 100 for m in names]
    b = ax.bar(x + (i - 1.5) * wd, vals, wd, label=label, color=col)
    for r, v in zip(b, vals):
        ax.text(r.get_x() + r.get_width() / 2, v + 0.6, f"{v:.0f}" if k != "auc" else f"{v / 100:.2f}", ha="center", fontsize=7, color=NAVY)
ax.set_xticks(x, list(names.values())); ax.set_ylim(60, 102); ax.set_ylabel("%  (AUC ×100)")
ax.set_title("Model comparison on 318 unseen test photos")
ax.legend(ncol=4, frameon=False, loc="upper left", fontsize=8)
save(fig, "model_comparison")

# ---------------------------------------------------------------- ensemble ROC / confusion / score distribution
m = pd.read_csv(ROOT / "data" / "processed_v2" / "manifest.csv", keep_default_na=False)
m = m[m.split.isin(["val", "test"])].reset_index(drop=True)
probs = np.mean([np.load(ROOT / "_research" / "quant" / d / "_probs_v2.npy") for d in ("cnx_s42", "cnx_s7", "effv2s")], 0)
test = (m.split == "test").to_numpy()
y, p = m.target.to_numpy()[test], probs[test]

fig, ax = plt.subplots(figsize=(4.4, 4.2))
fpr, tpr, _ = roc_curve(y, p)
ax.plot(fpr, tpr, color=BLUE, lw=2.4, label=f"Oncovue ensemble (AUC {roc_auc_score(y, p):.3f})")
ax.fill_between(fpr, tpr, color=BLUE, alpha=0.08)
ax.plot([0, 1], [0, 1], ls="--", color=MUTED, lw=1, label="Random guess (0.5)")
pred = p >= HI
ax.scatter([1 - (~pred[y == 0]).mean()], [pred[y == 1].mean()], s=60, color=AMBER, zorder=5, edgecolor=NAVY, label="High-concern threshold")
ax.set_xlabel("False-positive rate (1 − specificity)"); ax.set_ylabel("True-positive rate (sensitivity)")
ax.set_title("ROC curve — test set (318)"); ax.legend(frameon=False, fontsize=8, loc="lower right")
save(fig, "roc")

cm = confusion_matrix(y, pred.astype(int))
fig, ax = plt.subplots(figsize=(4.0, 3.6))
ax.imshow(cm, cmap=matplotlib.colors.LinearSegmentedColormap.from_list("pb", ["#f5f8fd", BLUE]))
ax.grid(False)
for (i, j), v in np.ndenumerate(cm):
    ax.text(j, i, f"{v}\n{v / cm[i].sum() * 100:.0f}% of row", ha="center", va="center", fontsize=10, color="white" if v > cm.max() / 2 else NAVY, fontweight="bold")
ax.set_xticks([0, 1], ["Rated Low/Some", "Rated High"]); ax.set_yticks([0, 1], ["Not suspicious", "Suspicious"])
ax.set_xlabel("Oncovue result"); ax.set_ylabel("True label"); ax.set_title("Confusion matrix — test set")
save(fig, "confusion")

fig, ax = plt.subplots(figsize=(8.6, 3.2))
bins = np.linspace(0, 100, 41)
ax.hist(p[y == 0] * 100, bins=bins, color=GREEN, alpha=0.75, label=f"Not suspicious (n={int((y == 0).sum())})")
ax.hist(p[y == 1] * 100, bins=bins, color=RED, alpha=0.7, label=f"Suspicious (n={int((y == 1).sum())})")
top = ax.get_ylim()[1]
for t, lab, c, yy in [(SOME * 100, "Some concern", AMBER, 0.62), (HI * 100, "High concern", RED, 0.48)]:
    ax.axvline(t, color=c, lw=2, ls="--"); ax.text(t + 0.8, top * yy, f"{lab} ≥ {t:.0f}", color=c, fontsize=8, fontweight="bold")
ax.set_xlabel("Oncovue score (0–100)"); ax.set_ylabel("Photos"); ax.set_title("How scores separate the two groups (test set)")
ax.legend(frameon=False, fontsize=8, loc="upper right", bbox_to_anchor=(0.86, 1.0))
save(fig, "score_distribution")

# ---------------------------------------------------------------- robustness
rob = json.loads((A / "robustness_v2.json").read_text(encoding="utf-8"))
labels = list(rob.keys())
acc = [rob[k]["accuracy"] * 100 for k in labels]
ret = [rob[k]["retake_requested"] * 100 for k in labels]
fig, ax = plt.subplots(figsize=(8.6, 4.4))
yy = np.arange(len(labels))[::-1]
ax.barh(yy, acc, color=[NAVY if k == "Original" else BLUE for k in labels], height=0.62, label="Accuracy (all 318 photos scored)")
ax.scatter(ret, yy, color=AMBER, edgecolor=NAVY, zorder=5, s=36, label="App asks to retake (%)")
for yi, a in zip(yy, acc):
    ax.text(a - 1, yi, f"{a:.1f}%", va="center", ha="right", color="white", fontsize=8, fontweight="bold")
ax.set_yticks(yy, labels); ax.set_xlim(0, 102); ax.set_xlabel("%")
ax.set_title("Real-world photo conditions — deployed model")
ax.legend(frameon=False, fontsize=8, loc="lower left", bbox_to_anchor=(0, -0.28), ncol=2)
save(fig, "robustness")

# ---------------------------------------------------------------- dataset composition
full = pd.read_csv(ROOT / "data" / "processed_v2" / "manifest.csv", keep_default_na=False)
src_names = {"photomoci": "PhotoMOCI (biopsy-confirmed)", "karnataka": "Karnataka mobile photos", "zaidpy": "Oral cancer set (zaidpy)", "tongue": "Tongue conditions", "lips_tongue": "Lips & tongue (web)"}
g = full.groupby(["source", "target"]).size().unstack(fill_value=0).loc[list(src_names)]
fig, ax = plt.subplots(figsize=(8.6, 3.0))
yy = np.arange(len(g))[::-1]
ax.barh(yy, g[0], color=GREEN, label="Not suspicious", height=0.6)
ax.barh(yy, g[1], left=g[0], color=RED, label="Suspicious", height=0.6)
for yi, (a, b) in zip(yy, g.to_numpy()):
    ax.text(a + b + 8, yi, f"{a + b}", va="center", fontsize=8, color=NAVY)
ax.set_yticks(yy, [src_names[s] for s in g.index]); ax.set_xlabel("Unique images (after removing duplicates)")
ax.set_title(f"Training data: {len(full):,} unique photos from 5 public datasets")
ax.legend(frameon=False, fontsize=8, loc="lower right")
save(fig, "dataset")

sp = full.groupby(["split", "target"]).size().unstack(fill_value=0).loc[["train", "val", "test"]]
fig, ax = plt.subplots(figsize=(4.2, 3.0))
ax.bar(["Train", "Validation", "Test"], sp[0], color=GREEN, label="Not suspicious")
ax.bar(["Train", "Validation", "Test"], sp[1], bottom=sp[0], color=RED, label="Suspicious")
for i, (a, b) in enumerate(sp.to_numpy()):
    ax.text(i, a + b + 15, f"{a + b}", ha="center", fontsize=9, color=NAVY)
ax.set_title("Split (no photo in two splits)"); ax.legend(frameon=False, fontsize=8)
save(fig, "splits")

# ---------------------------------------------------------------- training curves
fig, ax = plt.subplots(figsize=(8.6, 3.2))
for run, col, lab in [("v2_convnext_tiny_s42", BLUE, "ConvNeXt-T (seed 42)"), ("v2_convnext_tiny_s7", NAVY, "ConvNeXt-T (seed 7)"), ("v2_effv2s_s42", AMBER, "EfficientNetV2-S")]:
    log = pd.read_csv(A / run / "training_log.csv")
    ax.plot(log.epoch, log.val_auc, color=col, lw=2, label=lab)
ax.set_xlabel("Epoch"); ax.set_ylabel("Validation AUC"); ax.set_ylim(0.7, 1.0)
ax.set_title("Training on Kaggle T4 GPU — validation AUC per epoch (early stopping)")
ax.legend(frameon=False, fontsize=8, loc="lower right")
save(fig, "training_curves")

# ---------------------------------------------------------------- external validation
v1 = json.loads((A / "external_validation.json").read_text())
v2 = json.loads((A / "external_validation_external2_oncovue-v2-ensemble-384.json").read_text())
rows = [("Internal test set\n(318, clinical)", cmp_["cnx_s42+cnx_s7+effv2s"]["test_all"]["acc"], cmp_["cnx_s42+cnx_s7+effv2s"]["test_all"]["auc"]),
        ("Outside set A — zaidpy\n(435 new photos, v1 model)", v1["high_threshold"]["accuracy"], v1["roc_auc"]),
        ("Outside set B — web-collected\n(93 new photos, loose labels)", v2["high_threshold"]["accuracy"], v2["roc_auc"])]
fig, ax = plt.subplots(figsize=(8.6, 2.8))
yy = np.arange(len(rows))[::-1]
ax.barh(yy - 0.17, [r[1] * 100 for r in rows], 0.32, color=BLUE, label="Accuracy %")
ax.barh(yy + 0.17, [r[2] * 100 for r in rows], 0.32, color=AMBER, label="AUC ×100")
for yi, r in zip(yy, rows):
    ax.text(r[1] * 100 + 1, yi - 0.17, f"{r[1] * 100:.1f}%", va="center", fontsize=8, color=NAVY)
    ax.text(r[2] * 100 + 1, yi + 0.17, f"{r[2]:.3f}", va="center", fontsize=8, color=NAVY)
ax.set_yticks(yy, [r[0] for r in rows]); ax.set_xlim(0, 110)
ax.set_title("How well it generalises beyond its own data"); ax.legend(frameon=False, fontsize=8, loc="lower right")
save(fig, "external")
