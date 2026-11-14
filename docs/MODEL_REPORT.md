# Oncovue — AI & Dataset Report

Educational prototype for preliminary oral-lesion screening from smartphone / intraoral photographs.
**Not a diagnostic device.** All numbers below are measured on images the model never saw during training.

## 0. Deployed model — version 2 (summary)

**Oncovue v2 = average of three networks** (ConvNeXt-Tiny seed 42 + ConvNeXt-Tiny seed 7 + EfficientNetV2-S, 384 px, mirror TTA),
trained on Kaggle T4 GPUs on **v2 data**: the 1,575 v1 images (splits unchanged) + **527 new unique images** from
`zaidpy/oral-cancer-dataset` (after removing 662 near-duplicates of existing images). Total 2,102 unique images.

All models below were scored on the **same** images; thresholds were chosen on the v2 validation set only (313 images).

| Model | Original test (239) acc | AUC | Sens. | Spec. | New-source test (79) acc | AUC | All test (318) acc | AUC |
|---|---|---|---|---|---|---|---|---|
| v1 ConvNeXt-Tiny (previous) | 82.4 % | 0.944 | 94.0 % | 77.9 % | 86.1 % | 0.973 | 83.3 % | 0.954 |
| v2 ConvNeXt-Tiny s42 | 88.3 % | 0.933 | 89.5 % | 87.8 % | 97.5 % | 0.994 | 90.6 % | 0.955 |
| v2 ConvNeXt-Tiny s7 | 86.6 % | 0.918 | 82.1 % | 88.4 % | 98.7 % | 0.997 | 89.6 % | 0.947 |
| v2 EfficientNetV2-S | 84.1 % | 0.938 | 95.5 % | 79.7 % | 94.9 % | 0.999 | 86.8 % | 0.958 |
| **v2 ensemble (deployed)** | 90.4 % | 0.936 | 86.6 % | 91.9 % | 97.5 % | 0.996 | 92.1 % | 0.958 |

Deployed thresholds: **High ≥ 0.521**, **Some ≥ 0.351** (≥ 90 % of suspicious validation lesions flagged).
On all 318 test images: accuracy **92.1 %**, sensitivity 90.9 %, specificity 92.7 %, AUC 0.958;
Some-or-High catches 91.9 % of suspicious lesions. Confusion matrix (High): TN 203 · FP 16 · FN 9 · TP 90.

Honest notes: on the original 239 images the ensemble's AUC (0.936) is within noise of v1 (0.944) while its accuracy is higher;
the big gain is on photos like the new source. Because the new source is now used for training, section 5's external validation
(85.1 % on 435 unseen images) describes **v1**; a fresh external dataset is needed to re-validate v2. Inference ≈ 2 s per photo
on a laptop CPU (3 models + safety gate), ≈ 1.2 GB RAM. Reproduce with `python ml/compare_models.py`.

### v2 robustness (deployed 8-bit ensemble, 318 test photos, deployed thresholds)

| Condition | Accuracy | AUC | Mean score suspicious / not | Quality gate asks to retake |
|---|---|---|---|---|
| Original | 92.1 % | 0.958 | 83 / 14 | 24 % |
| Mirrored (left-right) | 92.1 % | 0.958 | 83 / 14 | 24 % |
| Upside down | 91.5 % | 0.959 | 82 / 14 | 24 % |
| Rotated 20° | 91.5 % | 0.958 | 84 / 16 | 31 % |
| Black & white | 88.0 % | 0.955 | 81 / 20 | 24 % |
| Mild blur (phone shake) | 91.5 % | 0.955 | 84 / 15 | 98 % |
| Strong blur | 90.6 % | 0.953 | 78 / 13 | 100 % |
| Motion blur | 90.9 % | 0.944 | 74 / 11 | 92 % |
| Dark (−35%) | 91.8 % | 0.957 | 81 / 12 | 51 % |
| Bright (+30%) | 90.2 % | 0.953 | 84 / 16 | 14 % |
| WhatsApp-style JPEG (q=30) | 90.9 % | 0.958 | 83 / 15 | 27 % |
| Low resolution (40%) | 91.8 % | 0.955 | 84 / 14 | 88 % |
| Sensor noise | 90.9 % | 0.957 | 82 / 14 | 2 % |
| Warm colour cast | 91.2 % | 0.958 | 81 / 13 | 24 % |

Accuracy stays 88–92 % and AUC ≥ 0.944 under every corruption; black & white is the weakest (colour matters for red/white
patches). Most blurred, dark or low-resolution photos are *not scored at all*: the app asks for a retake. The 24 % retake rate
on clean photos comes from small or soft public-dataset images (`ml/robustness_v2.py`).

**8-bit compression:** `ml/quantize_models.py` (weights-only int8; heatmap head kept float). On the same 318 test photos with the
deployed thresholds the compressed ensemble gives identical results (92.1 % / AUC 0.958; `ml/artifacts/compare_v2_int8.json`).

### v2 external check: web-collected set (Kaggle `muhammadatef` + `edward112`, 2025)

1366 files → 1114 were copies of our training images and 9 copies of each other → 243 new;
150 rejected by the gates (low_resolution 120, blurry 27, not_oral_image 3) → **93 scored**:
accuracy **68.8 %**, sensitivity 64.8 %, specificity 74.4 %, AUC **0.801**.

Error review (`_research/ext_fn.jpg`, `ext_fp.jpg`): this set is web-collected teaching images with loose labels. Its "cancer" folder
contains benign conditions (geographic tongue, aphthous ulcer, normal tonsils, cracked lip) that the model correctly scored low, and
most "normal" false alarms are annotated textbook close-ups of normal anatomy (linea alba, duct openings, lingual veins). Real misses
remain, mainly palate/floor-of-mouth swellings and throat views, which are rare in the training data. Conclusion: on clinically
labelled photos the model is 85–92 % accurate; on unusual or poorly labelled photos expect lower accuracy. **A larger, clinically
labelled external test set is the most valuable next step.**

Sections 3–5 below document the v1 model development and external validation.

## 1. Task definition

Binary screening of a clinical photograph of the oral cavity:

| Label | Includes |
|---|---|
| **Suspicious (1)** | Biopsy-confirmed neoplastic lesions (PhotoMOCI), malignant lesions (Karnataka set), oral cancer (lips/tongue set) |
| **Not suspicious (0)** | Aphthous and traumatic ulcers (biopsy-confirmed), benign lesions, healthy mouths/tongues, benign tongue conditions (geographic tongue, black hairy tongue, median rhomboid glossitis, ankyloglossia, tongue ulcer) |

The model's probability is mapped to three levels using thresholds chosen on the **validation** set only:

| Level | Rule | Purpose |
|---|---|---|
| High concern | p ≥ 0.521 (v2) | Balanced operating point (max Youden index) |
| Some concern | 0.351 ≤ p < 0.521 | Screening point: ≥ 90 % of suspicious validation lesions are flagged |
| Low concern | p < 0.351 | — |

Questionnaire answers (duration ≥ 2 weeks, tobacco/areca/alcohol, red-flag symptoms) are shown as separate
risk factors and drive personalised suggestions; they never silently change the image score.

## 2. Datasets (Kaggle)

| Source | Kaggle ref | Licence | Images used | Notes |
|---|---|---|---|---|
| PhotoMOCI (Univ. Pisa & Palermo, 2021–2025) | `marcoparola7/poci-photographic-oral-cancer-imaging-dataset` | CC BY-ND 4.0 | 669 | Every diagnosis histopathology-confirmed; COCO bounding boxes; **authors' official train/val/test split kept** |
| Oral Lesions: Malignancy Detection (Karnataka, India) | `mohamedgobara/oral-lesions-malignancy-detection-dataset` (Mendeley DOI 10.17632/mhjyrn35p4.2) | Apache-2.0 | 323 | Mobile & intraoral camera photos; **original images only** (the provided "augmented" copies would leak) |
| Oral Cancer (Lips and Tongue) | `shivam17299/oral-cancer-lips-and-tongue-images` | see Kaggle | 131 | Web-collected; adds healthy lips/tongues |
| Tongue disease | `shahriarsultanramit/toung-disease` | unknown | 500 (capped) | Healthy tongue + benign tongue conditions; heavily pre-augmented, so de-duplicated and capped |

### Cleaning (`ml/prepare_data.py`)
1. Perceptual hash (pHash, 64-bit) of every image; images within Hamming distance ≤ 6 are grouped as duplicates.
2. **6,263 duplicates removed** (mostly pre-augmented copies in the tongue set; several Kaggle uploads re-share the same pictures).
   Groups with conflicting labels were dropped (2). Each remaining image is unique → **no train/test leakage**.
3. Resized to max 768 px; stratified split by (source, label) 70/15/15; PhotoMOCI keeps its official split.

| Split | Not suspicious | Suspicious | Total |
|---|---|---|---|
| Train | 800 | 302 | 1,102 |
| Validation | 170 | 64 | 234 |
| Test | 172 | 67 | 239 |

## 3. Model & training (`ml/train.py`)

Three backbones were trained with the identical pipeline and compared on the same held-out test set:

| Backbone (pre-training) | Input | Where trained | Test acc | AUC | Sens. (High) | Spec. |
|---|---|---|---|---|---|---|
| EfficientNet-B0 (ImageNet-1k) | 256 | laptop CPU, ~1 h | 87.9 % | 0.918 | 71.6 % | 94.2 % |
| EfficientNetV2-S (ImageNet-21k) | 384 | Kaggle T4 GPU | 83.3 % | 0.932 | 92.5 % | 79.7 % |
| **ConvNeXt-Tiny (ImageNet-22k) — v1 deployed** | **384** | **Kaggle T4 GPU, ~50 min** | **87.9 %** | **0.944** | **88.1 %** | **87.8 %** |

ConvNeXt-Tiny was selected: best AUC, and it catches far more suspicious lesions at the High level than B0
at the same accuracy — the property that matters most for screening. It also generalised best externally (section 5).

* **Fine-tuning:** whole network, cross-entropy with label smoothing 0.1; AdamW (lr 3e-4, head ×5, wd 0.05),
  2-epoch warm-up + cosine decay, gradient clipping, EMA of weights (0.995), early stopping on validation AUC.
* **Class/source balancing:** weighted sampler so neither the majority class nor any single dataset dominates an epoch.
* **Augmentation (real-world phone conditions):** random resized crop, horizontal/vertical flip, rotation ±30°, perspective,
  brightness/contrast/gamma/CLAHE, colour casts, **grayscale (8 %)**, **Gaussian / motion / defocus blur (30 %)**,
  sensor noise, **downscaling (low-res cameras)**, **JPEG quality 30–95 (WhatsApp)**, shadows, cutout,
  and **lesion-centred crops** using PhotoMOCI bounding boxes (35 %).
* **Inference:** test-time augmentation (original + mirror), ONNX Runtime on CPU (111 MB model, ≈1.5 s per upload
  on a laptop CPU including the safety gate).
* **Explainability:** class-activation heatmap computed inside the ONNX graph (classifier weights × last feature map).
* Reproducible GPU training: Kaggle (`ml/kaggle/build_kernel.py`) or Google Colab (`ml/colab/Oncovue_Colab.ipynb`).

### Decision thresholds (chosen on the validation set only)

| Level | Rule |
|---|---|
| High concern | p ≥ 0.50 (max Youden index) |
| Some concern | 0.193 ≤ p < 0.50 (≥ 90 % of suspicious validation lesions flagged) |
| Low concern | p < 0.193 |

## 4. Results — internal test set (239 unseen images, ConvNeXt-Tiny)

| Metric | High threshold | Some-or-High threshold |
|---|---|---|
| Accuracy | **87.9 %** | 79.1 % |
| Sensitivity (recall) | 88.1 % | **94.0 %** |
| Specificity | 87.8 % | 73.3 % |
| Precision | 73.8 % | — |
| F1-score | 0.803 | — |
| **ROC-AUC** | **0.944** | |

Confusion matrix (high threshold): TN 151 · FP 21 · FN 8 · TP 59 — `img/confusion_matrix.png`, `img/roc.png`.

Per source (accuracy): PhotoMOCI 84.0 % · Karnataka 87.8 % · Lips/tongue 86.7 % · Tongue conditions 93.3 %.

### Robustness (same test set, corrupted)

| Condition | Accuracy | AUC |
|---|---|---|
| Clean | 87.9 % | 0.944 |
| Mirrored | 87.9 % | 0.944 |
| Rotated 20° | 85.8 % | 0.940 |
| Black & white | 84.1 % | 0.940 |
| Gaussian blur | 85.8 % | 0.937 |
| Motion blur | 87.0 % | 0.935 |
| Dark (−35 %) | 79.9 % | 0.900 |
| Bright (+30 %) | 85.4 % | 0.944 |
| JPEG quality 30 | 85.8 % | 0.932 |
| Low resolution (40 %) | 87.0 % | 0.940 |
| Sensor noise | 85.4 % | 0.945 |

AUC stays ≥ 0.90 under every corruption; very dark photos are the weakest case (the app asks the user to retake them).

## 5. External validation (different Kaggle source, never used in training)

`zaidpy/oral-cancer-dataset` (1,700 files), run through the **exact deployed pipeline** (gates + quality + model):

* 698 images were near-duplicates of our training images and **removed**, 350 duplicated each other → 652 genuinely new images.
* 217 rejected by the quality gate (132 low resolution, 85 blurry), 0 as not-oral → **435 evaluated**.

| Metric | EfficientNet-B0 | **ConvNeXt-Tiny (deployed)** |
|---|---|---|
| Accuracy (High threshold) | 78.3 % | **85.1 %** |
| Sensitivity (High threshold) | 70.5 % | **84.8 %** |
| Specificity (High threshold) | 83.7 % | **85.3 %** |
| Sensitivity (Some-or-High) | 92.0 % | **94.4 %** |
| **ROC-AUC** | 0.873 | **0.944** |

The deployed model keeps its internal-test AUC (0.944) on a completely different image source, which indicates it
learned lesion appearance rather than dataset-specific shortcuts.

## 6. Upload safety gate (`api/app.py`, `ml/build_gate.py`)

Runs **before** quality checks, prediction or storage; rejected images are never saved.

| Check | Model | Rule |
|---|---|---|
| Explicit / nude content | CLIP ViT-B/32 zero-shot + Falconsai NSFW ViT | reject if CLIP explicit > 0.25, or NSFW > 0.9 **and** CLIP-oral < 0.5 |
| Not a mouth photo | CLIP zero-shot (9 oral vs 21 non-oral prompts) | reject if P(oral) < 0.35 |
| Unlike training data | kNN cosine similarity of model embedding | reject if below 92 % of the validation 1st percentile |
| Quality | OpenCV | resolution < 200 px, mean brightness < 45 or > 235, Laplacian variance < 35 |

Calibration on our oral photos: 463/463 pass the oral gate (median P(oral) 0.996); CLIP explicit score never exceeded 0.054.
The NSFW ViT alone fired on 132/400 genuine oral photos (82 % of healthy tongues — pink mucosa resembles skin),
which is why it only counts together with CLIP. Sample checks: building, flower, document and black images → rejected;
blurred and dark photos → rejected with a specific message.

## 7. Limitations

* Accuracy is not 100 % and never will be: about 1 in 8 suspicious lesions is still rated below High.
* Small datasets (≈ 2.1 k unique images) from a few institutions; skin tone, camera and lighting diversity is limited.
* Potentially malignant disorders (leukoplakia, erythroplakia, OSMF) are not separate classes.
* The model sees one photo; lesions in hard-to-photograph sites (posterior tongue, floor of mouth) may be missed.
* Thresholds favour catching suspicious lesions at "Some concern", which means more false alarms by design.
