"""
Builds a single-file Kaggle GPU script from ml/train.py and pushes it.

  python ml/kaggle/build_kernel.py            # writes ml/kaggle/kernel/  (then: kaggle kernels push -p ml/kaggle/kernel)
"""
import json
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
OUT = HERE / "kernel"
OUT.mkdir(exist_ok=True)

DATASET = "sairanadive/oncoscope-oral-processed-v2"
RUNS = [
    # (backbone, img, epochs, batch, seed, run name)
    ("convnext_tiny.fb_in22k_ft_in1k", 384, 30, 24, 42, "v2_convnext_tiny_s42"),
    ("convnext_tiny.fb_in22k_ft_in1k", 384, 30, 24, 7, "v2_convnext_tiny_s7"),
    ("tf_efficientnetv2_s.in21k_ft_in1k", 384, 30, 24, 42, "v2_effv2s_s42"),
]

header = '''from __future__ import annotations
# ==== Oncovue GPU training (auto-generated from ml/train.py) ====
import glob, os, subprocess, sys
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "albumentations==2.0.8", "onnx", "onnxscript", "timm>=1.0.15"], check=False)
_m = glob.glob("/kaggle/input/**/manifest.csv", recursive=True)
assert _m, "dataset not mounted"
os.environ["ONCO_DATA"] = os.path.dirname(_m[0])
os.environ["ONCO_OUT"] = "/kaggle/working/artifacts"
print("data at", os.environ["ONCO_DATA"], flush=True)
'''

body = (ROOT / "ml" / "train.py").read_text(encoding="utf-8")
body = body.replace("from __future__ import annotations\n", "")
body = body.replace('if __name__ == "__main__":\n    main()', "")
runner = "\n\nif __name__ == '__main__':\n    import traceback\n"
for bb, img, ep, bs, seed, run in RUNS:
    runner += (f"    sys.argv = ['train', '--backbone', '{bb}', '--img', '{img}', '--epochs', '{ep}', '--bs', '{bs}', '--workers', '4', '--patience', '8', '--seed', '{seed}', '--run', '{run}']\n"
               f"    try:\n        main()\n    except Exception:\n        traceback.print_exc()\n")

(OUT / "oncoscope_train.py").write_text(header + body + runner, encoding="utf-8")
(OUT / "kernel-metadata.json").write_text(json.dumps({
    "id": "sairanadive/oncoscope-train",
    "title": "oncoscope-train",
    "code_file": "oncoscope_train.py",
    "language": "python",
    "kernel_type": "script",
    "is_private": True,
    "enable_gpu": True,
    "enable_internet": True,
    "dataset_sources": [DATASET],
    "competition_sources": [],
    "kernel_sources": [],
}, indent=2))
print("kernel written to", OUT)
