"""
Collect the measured numbers shown on the website's "How the AI works" page into web/src/lib/modelStats.json.
Run after compare_models.py, robustness_v2.py and external_validation.py.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
A = ROOT / "ml" / "artifacts"
meta = json.loads((ROOT / "api" / "model" / "model_meta.json").read_text())
ens = meta["ensemble"]
cmp_ = json.loads((A / "compare_v2.json").read_text())
rob = json.loads((A / "robustness_v2.json").read_text(encoding="utf-8")) if (A / "robustness_v2.json").exists() else {}
ext = {}
for f in sorted(A.glob("external_validation_external2_*.json")):
    ext = json.loads(f.read_text())
v1_ext = json.loads((A / "external_validation.json").read_text()) if (A / "external_validation.json").exists() else {}

out = {
    "model": ens["name"],
    "thresholds": {"high": ens["threshold_high"], "some": ens["threshold_some"]},
    "test_all": ens["test_all_318"],
    "test_original": ens["test_original_239"],
    "compare": {k: {"all": v["test_all"], "original": v["test_v1"]} for k, v in cmp_.items() if k in ("v1_deployed", "cnx_s42", "effv2s", "cnx_s42+cnx_s7+effv2s")},
    "robustness": rob,
    "external_new": ext,
    "external_v1": v1_ext,
}
dst = ROOT / "web" / "src" / "lib" / "modelStats.json"
dst.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
print("wrote", dst)
