"""Generates ml/colab/Oncovue_Colab.ipynb (Colab: Runtime -> Change runtime type -> T4 GPU, then Run all)."""
import json
from pathlib import Path

HERE = Path(__file__).parent
train_src = (HERE.parents[0] / "train.py").read_text(encoding="utf-8")


def md(text):
    return {"cell_type": "markdown", "metadata": {}, "source": text.strip().splitlines(keepends=True)}


def code(text):
    return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": text.strip().splitlines(keepends=True)}


cells = [
    md("""
# Oncovue — model training on Google Colab (free T4 GPU)
1. **Runtime → Change runtime type → T4 GPU**
2. Click the key icon (Secrets) on the left and add `KAGGLE_API_TOKEN` (your `KGAT_...` token) with notebook access ON.
3. **Runtime → Run all**. At the end a zip with `model.onnx`, `model_meta.json`, metrics and plots downloads automatically.
"""),
    code("""
!pip -q install albumentations==2.0.8 timm onnx onnxscript kaggle
import os, torch
from google.colab import userdata
os.environ["KAGGLE_API_TOKEN"] = userdata.get("KAGGLE_API_TOKEN")
print("GPU:", torch.cuda.get_device_name(0) if torch.cuda.is_available() else "NONE - switch runtime to T4 GPU")
"""),
    code("""
!kaggle datasets download sairanadive/oncoscope-oral-processed -p /content/data --unzip -q
!ls /content/data | head; ls /content/data/images | wc -l
os.environ["ONCO_DATA"] = "/content/data"
os.environ["ONCO_OUT"] = "/content/artifacts"
"""),
    code("%%writefile /content/train.py\n" + train_src),
    md("## Train (change backbone / image size here). EfficientNetV2-S @384 ≈ 15 min on T4."),
    code("!cd /content && python train.py --backbone tf_efficientnetv2_s.in21k_ft_in1k --img 384 --epochs 30 --bs 24 --workers 2 --patience 8"),
    code("!cd /content && python train.py --backbone convnext_tiny.fb_in22k_ft_in1k --img 384 --epochs 30 --bs 24 --workers 2 --patience 8"),
    code("""
import glob, json
for m in sorted(glob.glob('/content/artifacts/*/metrics.json')):
    d = json.load(open(m)); t = d['test_balanced']
    print(f"{d['backbone']:40s} acc {t['accuracy']:.3f}  auc {t['roc_auc']:.3f}  sens {t['recall_sensitivity']:.3f}  spec {t['specificity']:.3f}")
!cd /content && zip -qr oncovue_models.zip artifacts -x '*/best.pt'
from google.colab import files; files.download('/content/oncovue_models.zip')
"""),
]
nb = {"cells": cells, "metadata": {"accelerator": "GPU", "colab": {"provenance": []}, "kernelspec": {"name": "python3", "display_name": "Python 3"}},
      "nbformat": 4, "nbformat_minor": 0}
(HERE / "Oncovue_Colab.ipynb").write_text(json.dumps(nb, indent=1), encoding="utf-8")
print("written", HERE / "Oncovue_Colab.ipynb")
