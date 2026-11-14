// Oncovue presentation deck (Project Buddyy branding). Numbers mirror ml/artifacts/*.json.
// usage (needs pptxgenjs):  node ml/build_deck.js  ->  docs/Oncovue_Presentation.pptx
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..");
const SHOT = (n) => path.join(ROOT, "docs", "handbook", "shots", `${n}.png`);
const LOGO = path.join(ROOT, "docs", "handbook", "pb-logo.png");
const OUT = process.argv[2] || path.join(ROOT, "docs", "Oncovue_Presentation.pptx");

const THEME = {
  name: "Project Buddyy",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1B2A44", lt1: "FFFFFF", dk2: "0D2347", lt2: "F2F6FC",
    accent1: "0A7CF0", accent2: "FFB020", accent3: "1A9C57", accent4: "C0392B", accent5: "14336A", accent6: "78D0CD",
    hlink: "0A7CF0", folHlink: "14336A",
  },
};
const HEX = THEME.colors;

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = "Oncovue — AI-Powered Oral Cancer Risk Assessment";
  pres.author = "Project Buddyy";
  pres.company = "Project Buddyy";
  const C = pres.SchemeColor;

  // ---------------------------------------------------------------- layouts
  pres.defineSlideMaster({
    title: "DARK",
    background: { color: C.text2 },
    objects: [],
    slideNumber: { x: 12.3, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent6 },
  });
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: C.background1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.4, w: 12.1, h: 0.85, fontFace: THEME.headFontFace, fontSize: 30, bold: true, color: C.text2, align: "left", valign: "middle", margin: 0 }, text: "" } },
      { text: { text: "Oncovue  ·  Project Buddyy", options: { x: 0.6, y: 6.98, w: 6, h: 0.3, fontSize: 10, color: "7A879C", margin: 0 } } },
    ],
    slideNumber: { x: 12.3, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: "7A879C" },
  });

  const content = (title, section) => {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
    s.addText(title, { placeholder: "title" });
    return s;
  };
  const card = (s, x, y, w, h, name, fill = C.background2) =>
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill }, objectName: name });
  const badge = (s, x, y, label, fill = C.accent1, color = C.background1, d = 0.5) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill } });
    s.addText(label, { x, y, w: d, h: d, align: "center", valign: "middle", fontSize: 14, bold: true, color, margin: 0, isTextBox: true });
  };
  const shot = (s, name, x, y, w, h, alt) =>
    s.addImage({ path: SHOT(name), x, y, w, h, sizing: { type: "cover", w, h }, rounding: false, altText: alt, objectName: alt });

  // ---------------------------------------------------------------- 1. title
  pres.addSection({ title: "Introduction" });
  let s = pres.addSlide({ masterName: "DARK", sectionTitle: "Introduction" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.75, y: 0.55, w: 1.1, h: 1.1, rectRadius: 0.15, fill: { color: C.background1 }, line: { color: C.background1 }, objectName: "Logo tile" });
  s.addImage({ path: LOGO, x: 0.85, y: 0.65, w: 0.9, h: 0.9, altText: "Project Buddyy logo" });
  s.addText("PROJECT BUDDYY  ·  FINAL-YEAR & ACADEMIC PROJECT DEVELOPMENT", { x: 2.1, y: 0.85, w: 8, h: 0.5, fontSize: 12, bold: true, color: C.accent6, charSpacing: 2, margin: 0, isTextBox: true });
  s.addText("Oncovue", { x: 0.75, y: 2.0, w: 7.2, h: 1.2, fontFace: THEME.headFontFace, fontSize: 66, bold: true, color: C.background1, margin: 0, isTextBox: true });
  s.addText("AI-Powered Oral Cancer Risk Assessment Web Application", { x: 0.75, y: 3.2, w: 7.0, h: 0.9, fontSize: 22, color: "CADCFC", margin: 0, isTextBox: true });
  s.addText([
    { text: "Prepared for  ", options: { color: C.accent6 } }, { text: "Shauryaveer Daryani", options: { bold: true, color: C.background1, breakLine: true } },
    { text: "Proposal ref  ", options: { color: C.accent6 } }, { text: "PBINV2026PRO007", options: { color: C.background1, breakLine: true } },
    { text: "Live  ", options: { color: C.accent6 } }, { text: "oncovue.vercel.app", options: { color: C.accent2, bold: true, hyperlink: { url: "https://oncovue.vercel.app" } } },
  ], { x: 0.75, y: 4.55, w: 6.8, h: 1.3, fontSize: 16, paraSpaceAfter: 6, margin: 0, isTextBox: true });
  s.addImage({ path: SHOT("result"), x: 7.95, y: 1.55, w: 4.85, h: 3.6, sizing: { type: "cover", w: 4.85, h: 3.6 }, altText: "Oncovue result screen" });
  s.addImage({ path: SHOT("m_result"), x: 11.25, y: 3.35, w: 1.65, h: 3.25, sizing: { type: "cover", w: 1.65, h: 3.25 }, altText: "Oncovue on a phone (Hindi)" });
  s.addNotes("Oncovue is an AI-assisted oral cancer screening web app built by Project Buddyy for Shauryaveer Daryani under proposal PBINV2026PRO007. It is live at oncovue.vercel.app and works in English and Hindi.");

  // ---------------------------------------------------------------- 2. need
  s = content("Oral cancer in India: common, and often found late", "Introduction");
  const stats = [["1,43,759", "new lip & oral-cavity cancer cases in India (2022)"], ["79,979", "deaths in India from oral cancer (2022)"], ["~10%", "of all cancers in India are oral cancers"]];
  stats.forEach(([n, l], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.55, 3.8, 2.3, `Stat ${i + 1}`);
    s.addText(n, { x: x + 0.3, y: 1.75, w: 3.3, h: 1.1, fontFace: THEME.headFontFace, fontSize: 48, bold: true, color: C.accent1, margin: 0, isTextBox: true });
    s.addText(l, { x: x + 0.3, y: 2.85, w: 3.3, h: 0.8, fontSize: 15, color: C.text1, margin: 0, isTextBox: true });
  });
  s.addText([
    { text: "Strongly linked to gutka, kharra, mawa, areca nut, smoking and alcohol: large groups at known risk", options: { bullet: true, breakLine: true } },
    { text: "The mouth is visible to the naked eye, yet many people reach a specialist only at an advanced stage", options: { bullet: true, breakLine: true } },
    { text: "Oncovue lowers the barrier to the first check: a phone photo, a clear result, a report and the nearest clinic", options: { bullet: true, bold: true } },
  ], { x: 0.6, y: 4.2, w: 12.1, h: 2.0, fontSize: 17, color: C.text1, paraSpaceAfter: 10, margin: 0, isTextBox: true });
  s.addText("Sources: GLOBOCAN 2022 analysis (ecancermedicalscience, art. 2162); World Cancer Research Fund; WHO oral health fact sheet", { x: 0.6, y: 6.45, w: 12.1, h: 0.35, fontSize: 10, italic: true, color: "7A879C", margin: 0, isTextBox: true });
  s.addNotes("India had about 143,759 new oral cancer cases and 79,979 deaths in 2022. Tobacco and areca nut are the main risks. Early detection makes treatment simpler and more successful, and that is the gap Oncovue addresses.");

  // ---------------------------------------------------------------- 3. solution
  pres.addSection({ title: "Product" });
  s = content("A photo, four questions, a clear answer", "Product");
  shot(s, "home", 0.6, 1.5, 6.2, 3.95, "Home page");
  const steps = [["1", "Upload a mouth photo", "Checked for safety and quality first"], ["2", "Answer 4 quick questions", "Location, symptoms, duration, habits"], ["3", "See the result", "Low / Some / High concern, score and heatmap"], ["4", "Act on it", "PDF report, email, clinic finder, chatbot"]];
  steps.forEach(([n, h, d], i) => {
    const y = 1.5 + i * 1.02;
    badge(s, 7.25, y + 0.1, n);
    s.addText(h, { x: 7.95, y, w: 4.8, h: 0.45, fontSize: 18, bold: true, color: C.text2, margin: 0, isTextBox: true });
    s.addText(d, { x: 7.95, y: y + 0.45, w: 4.8, h: 0.4, fontSize: 14, color: "4A5872", margin: 0, isTextBox: true });
  });
  s.addText("English + हिन्दी  ·  works on any phone or laptop browser  ·  no app install", { x: 0.6, y: 5.75, w: 12.1, h: 0.45, fontSize: 16, italic: true, color: C.accent1, margin: 0, isTextBox: true });
  s.addNotes("The user journey matches the proposal: upload, questionnaire, AI result, report and history. Chatbot and clinic finder are available at any time.");

  // ---------------------------------------------------------------- 4. walkthrough
  s = content("What the user sees", "Product");
  [["result_full", "Result with AI explanation & suggestions"], ["report", "Bilingual PDF report (download or email)"], ["articles", "AI-written health articles"]].forEach(([n, cap], i) => {
    const x = 0.6 + i * 4.1;
    shot(s, n, x, 1.5, 3.8, 4.2, cap);
    s.addText(cap, { x, y: 5.8, w: 3.8, h: 0.5, fontSize: 14, color: C.text1, align: "center", margin: 0, isTextBox: true });
  });
  s.addNotes("Every scan gives a heatmap of where the model looked, a plain-language explanation and personalised suggestions. Reports can be downloaded or emailed automatically in English or Hindi.");

  // ---------------------------------------------------------------- 5. delivered
  s = content("Everything in the proposal delivered, plus extras", "Product");
  const delivered = ["Login & registration (+ Google)", "Oral image upload with checks", "AI image analysis + heatmap", "Health questionnaire", "Scan history", "Downloadable PDF report", "English & Hindi interface", "Oral-health chatbot", "Clinic finder with map", "Admin access"];
  delivered.forEach((t, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 0.6 + col * 4.0, y = 1.5 + row * 0.92;
    card(s, x, y, 3.8, 0.78, `Delivered ${i + 1}`);
    badge(s, x + 0.15, y + 0.17, "✓", C.accent3, C.background1, 0.44);
    s.addText(t, { x: x + 0.75, y: y + 0.1, w: 2.95, h: 0.58, fontSize: 15, color: C.text1, valign: "middle", margin: 0, isTextBox: true });
  });
  card(s, 8.8, 1.5, 3.9, 4.6, "Extras card", C.text2);
  s.addText("Extras delivered", { x: 9.1, y: 1.7, w: 3.4, h: 0.5, fontSize: 20, bold: true, color: C.accent2, margin: 0, isTextBox: true });
  s.addText([
    { text: "AI health articles (8 topics + any topic)", options: { bullet: true, breakLine: true } },
    { text: "Gemini photo explanation", options: { bullet: true, breakLine: true } },
    { text: "Automatic email of PDF reports", options: { bullet: true, breakLine: true } },
    { text: "Safety gate for random & explicit photos", options: { bullet: true, breakLine: true } },
    { text: "\"How the AI works\" page, privacy & terms", options: { bullet: true, breakLine: true } },
    { text: "Splash animation & full footer", options: { bullet: true } },
  ], { x: 9.1, y: 2.3, w: 3.4, h: 3.6, fontSize: 15, color: C.background1, paraSpaceAfter: 8, margin: 0, isTextBox: true });
  s.addNotes("All ten features from the proposal are live. Marathi was removed at the client's request; English and Hindi cover the whole app. Six extras were added beyond scope.");

  // ---------------------------------------------------------------- 6. how it works
  pres.addSection({ title: "Technology" });
  s = content("How a photo is analysed", "Technology");
  const flow = [["Safety gate", "CLIP + NSFW models reject explicit or non-mouth photos"], ["Quality gate", "Too dark, bright, blurry or small: ask to retake"], ["3-model AI", "2 × ConvNeXt-Tiny + EfficientNetV2-S, photo + mirror"], ["Heatmap", "Shows the area that drove the result"], ["Familiarity check", "Flags photos unlike the training data"], ["Result", "Score 0–100 → Low / Some / High concern"]];
  flow.forEach(([h, d], i) => {
    const x = 0.6 + i * 2.05;
    card(s, x, 1.7, 1.85, 3.2, `Step ${i + 1}`);
    badge(s, x + 0.65, 1.9, String(i + 1), i === 2 ? C.accent2 : C.accent1, i === 2 ? C.text2 : C.background1, 0.55);
    s.addText(h, { x: x + 0.12, y: 2.6, w: 1.61, h: 0.75, fontSize: 16, bold: true, color: C.text2, align: "center", margin: 0, isTextBox: true });
    s.addText(d, { x: x + 0.12, y: 3.35, w: 1.61, h: 1.45, fontSize: 13, color: "4A5872", align: "center", margin: 0, isTextBox: true });
  });
  s.addText([
    { text: "Nothing is stored ", options: { bold: true } },
    { text: "unless the photo passes every check. Photos go to Google Gemini only if the user taps \"Explain this photo\"." },
  ], { x: 0.6, y: 5.3, w: 12.1, h: 0.6, fontSize: 16, color: C.text1, margin: 0, isTextBox: true });
  s.addNotes("Six stages run on every upload. The safety and quality gates mean random, explicit or unusable photos never get a misleading score.");

  // ---------------------------------------------------------------- 7. architecture & stack
  s = content("Architecture and technology stack", "Technology");
  const boxes = [
    [0.6, 2.6, 2.1, 1.3, "User's browser", "phone / laptop", C.background2, C.text2],
    [3.3, 1.6, 3.4, 1.4, "Website · Next.js 16", "pages, login, chatbot, articles, email", C.accent1, C.background1],
    [3.3, 3.5, 3.4, 1.4, "AI service · FastAPI + ONNX", "private, called only by the website", C.text2, C.background1],
    [7.4, 1.25, 2.6, 1.05, "Supabase", "login, database, private photos", C.background2, C.text2],
    [7.4, 2.45, 2.6, 1.05, "Google Gemini", "chatbot, articles, explanation", C.background2, C.text2],
    [7.4, 3.65, 2.6, 1.05, "Gmail SMTP", "PDF reports by email", C.background2, C.text2],
    [7.4, 4.85, 2.6, 1.05, "OpenStreetMap", "clinic map & search", C.background2, C.text2],
  ];
  boxes.forEach(([x, y, w, h, t, d, fill, col], i) => {
    card(s, x, y, w, h, `Arch ${i + 1}`, fill);
    s.addText([{ text: t, options: { bold: true, fontSize: 15, breakLine: true } }, { text: d, options: { fontSize: 12 } }], { x: x + 0.12, y, w: w - 0.24, h, color: col, align: "center", valign: "middle", margin: 0, isTextBox: true });
  });
  [[2.7, 3.25, 3.3, 2.3], [5.0, 3.0, 5.0, 3.5], [6.7, 2.3, 7.4, 1.78], [6.7, 2.3, 7.4, 2.98], [6.7, 2.3, 7.4, 4.18]].forEach(([x1, y1, x2, y2]) => {
    // shapes need a positive size: draw upward arrows as a flipped box
    s.addShape(pres.shapes.LINE, { x: x1, y: Math.min(y1, y2), w: Math.max(x2 - x1, 0.01), h: Math.max(Math.abs(y2 - y1), 0.01), flipV: y2 < y1, line: { color: "7A879C", width: 1.25, endArrowType: "triangle" } });
  });
  s.addText([
    { text: "Hosting: ", options: { bold: true, color: C.text2 } }, { text: "Vercel (website public, AI private) + Supabase", options: { breakLine: true } },
    { text: "Training: ", options: { bold: true, color: C.text2 } }, { text: "PyTorch + timm on Kaggle T4 GPU", options: { breakLine: true } },
    { text: "Inference: ", options: { bold: true, color: C.text2 } }, { text: "ONNX Runtime on CPU, 8-bit models", options: { breakLine: true } },
    { text: "Security: ", options: { bold: true, color: C.text2 } }, { text: "row-level security, signed links, rate limits", options: { breakLine: true } },
    { text: "Cost today: ", options: { bold: true, color: C.text2 } }, { text: "₹0 / month, no card" },
  ], { x: 10.35, y: 1.25, w: 2.4, h: 4.65, fontSize: 13, color: C.text1, paraSpaceAfter: 8, margin: 0, valign: "top", isTextBox: true });
  s.addNotes("Only the website is public. The AI service has no public address; Vercel connects it privately to the website. Supabase handles login, the database with row-level security, and private photo storage.");

  // ---------------------------------------------------------------- 8. data & training
  s = content("Data and training: 2,102 clean photos from 5 datasets", "Technology");
  s.addChart(pres.charts.BAR, [
    { name: "Not suspicious", labels: ["PhotoMOCI (biopsy)", "Karnataka mobile", "Oral cancer set", "Tongue conditions", "Lips & tongue"], values: [435, 165, 316, 500, 42] },
    { name: "Suspicious", labels: ["PhotoMOCI (biopsy)", "Karnataka mobile", "Oral cancer set", "Tongue conditions", "Lips & tongue"], values: [214, 158, 211, 0, 61] },
  ], {
    x: 0.6, y: 1.45, w: 7.4, h: 4.7, barDir: "bar", barGrouping: "stacked", chartColors: [HEX.accent3, HEX.accent4],
    showTitle: true, title: "Unique images per source", titleFontSize: 14, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    showLegend: true, legendPos: "b", legendFontSize: 12, legendFontFace: "+mn-lt",
    catAxisLabelColor: "4A5872", valAxisLabelColor: "4A5872", catAxisLabelFontSize: 12, valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
    valGridLine: { color: "E6EAF2", size: 1 }, catGridLine: { style: "none" }, catAxisOrientation: "maxMin",
    showValue: true, dataLabelPosition: "ctr", dataLabelColor: "FFFFFF", dataLabelFontSize: 10, dataLabelFontFace: "+mn-lt",
  });
  [["6,925", "duplicate copies removed, so no photo leaks between training and testing"], ["13", "augmentations: blur, black & white, WhatsApp-style compression, low light…"], ["3 models", "trained on Kaggle's free T4 GPU, about 40 min each"]].forEach(([n, d], i) => {
    const y = 1.55 + i * 1.55;
    card(s, 8.45, y, 4.25, 1.35, `Data fact ${i + 1}`);
    s.addText(n, { x: 8.7, y: y + 0.1, w: 3.8, h: 0.6, fontFace: THEME.headFontFace, fontSize: 28, bold: true, color: C.accent1, margin: 0, isTextBox: true });
    s.addText(d, { x: 8.7, y: y + 0.68, w: 3.8, h: 0.6, fontSize: 13, color: C.text1, margin: 0, isTextBox: true });
  });
  s.addNotes("Training data comes from five public Kaggle datasets, including biopsy-confirmed PhotoMOCI images and a mobile-phone set from Karnataka. Duplicates were removed with perceptual hashing so test results are honest.");

  // ---------------------------------------------------------------- 9. results
  pres.addSection({ title: "Results" });
  s = content("Results on 318 photos the model never saw", "Results");
  [["92.1%", "Accuracy"], ["90.9%", "Sensitivity"], ["92.7%", "Specificity"], ["0.958", "ROC-AUC"]].forEach(([n, l], i) => {
    const y = 1.5 + i * 1.18;
    s.addText(n, { x: 0.6, y, w: 3.0, h: 0.75, fontFace: THEME.headFontFace, fontSize: 40, bold: true, color: i === 0 ? C.accent1 : C.text2, margin: 0, isTextBox: true });
    s.addText(l, { x: 0.6, y: y + 0.72, w: 3.0, h: 0.35, fontSize: 14, color: "4A5872", margin: 0, isTextBox: true });
  });
  s.addChart(pres.charts.BAR, [
    { name: "Accuracy", labels: ["Previous model", "EfficientNetV2-S", "ConvNeXt-Tiny", "Oncovue ensemble"], values: [83.3, 86.8, 90.6, 92.1] },
    { name: "Specificity", labels: ["Previous model", "EfficientNetV2-S", "ConvNeXt-Tiny", "Oncovue ensemble"], values: [77.6, 82.2, 89.5, 92.7] },
    { name: "Sensitivity", labels: ["Previous model", "EfficientNetV2-S", "ConvNeXt-Tiny", "Oncovue ensemble"], values: [96.0, 97.0, 92.9, 90.9] },
  ], {
    x: 3.9, y: 1.4, w: 8.8, h: 4.85, barDir: "col", barGrouping: "clustered", chartColors: [HEX.dk2, HEX.accent3, HEX.accent1],
    showTitle: true, title: "Model comparison (%)", titleFontSize: 14, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    valAxisMinVal: 60, valAxisMaxVal: 100, showLegend: true, legendPos: "b", legendFontSize: 12, legendFontFace: "+mn-lt",
    catAxisLabelColor: "4A5872", valAxisLabelColor: "4A5872", catAxisLabelFontSize: 12, valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
    valGridLine: { color: "E6EAF2", size: 1 }, catGridLine: { style: "none" },
    showValue: true, dataLabelPosition: "outEnd", dataLabelColor: "4A5872", dataLabelFontSize: 9, dataLabelFontFace: "+mn-lt", dataLabelFormatCode: "0",
  });
  s.addText("Precision 0.849  ·  F1-score 0.878  ·  91.9% of suspicious photos flagged at Some or High concern", { x: 0.6, y: 6.4, w: 12.1, h: 0.4, fontSize: 13, italic: true, color: "4A5872", margin: 0, isTextBox: true });
  s.addNotes("The 3-model ensemble gives the best balance: 92.1% accuracy and 0.958 AUC. Thresholds were chosen on validation photos only, and the test photos were never used for training.");

  // ---------------------------------------------------------------- 10. robustness
  s = content("Works on real phone photos", "Results");
  const rob = [["Original", 92.1], ["Mirrored", 92.1], ["Upside down", 91.5], ["Rotated 20°", 91.5], ["Dark (−35%)", 91.8], ["Low resolution", 91.8], ["Mild blur", 91.5], ["Warm light", 91.2], ["Motion blur", 90.9], ["WhatsApp JPEG", 90.9], ["Camera noise", 90.9], ["Strong blur", 90.6], ["Bright (+30%)", 90.2], ["Black & white", 88.0]];
  s.addChart(pres.charts.BAR, [{ name: "Accuracy %", labels: rob.map((r) => r[0]), values: rob.map((r) => r[1]) }], {
    x: 0.6, y: 1.4, w: 8.2, h: 5.35, barDir: "bar", chartColors: [HEX.accent1], valAxisMinVal: 80, valAxisMaxVal: 95,
    showLegend: false, showTitle: true, title: "Accuracy on 318 test photos under each condition (%)", titleFontSize: 14, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: "4A5872", valAxisLabelColor: "4A5872", catAxisLabelFontSize: 11, valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
    valGridLine: { color: "E6EAF2", size: 1 }, catGridLine: { style: "none" }, catAxisOrientation: "maxMin",
    showValue: true, dataLabelPosition: "outEnd", dataLabelColor: "4A5872", dataLabelFontSize: 10, dataLabelFontFace: "+mn-lt", dataLabelFormatCode: "0.0",
  });
  [["88–92%", "accuracy under all 13 kinds of damage"], ["≥ 0.944", "AUC in every condition"], ["Retake", "very blurry, dark or tiny photos get a retake request instead of a guess"]].forEach(([n, d], i) => {
    const y = 1.55 + i * 1.7;
    card(s, 9.2, y, 3.5, 1.5, `Robust fact ${i + 1}`);
    s.addText(n, { x: 9.45, y: y + 0.1, w: 3.0, h: 0.6, fontFace: THEME.headFontFace, fontSize: 28, bold: true, color: C.accent1, margin: 0, isTextBox: true });
    s.addText(d, { x: 9.45, y: y + 0.72, w: 3.0, h: 0.7, fontSize: 13, color: C.text1, margin: 0, isTextBox: true });
  });
  s.addNotes("The same test photos were deliberately damaged the way phone photos often are. Accuracy stays between 88 and 92 percent; black and white is the hardest because colour helps separate red and white patches.");

  // ---------------------------------------------------------------- 11. safety & trust
  s = content("Safe, private and responsible by design", "Results");
  const safe = [["Explicit & random photos blocked", "Two AI models stop nude, explicit and non-mouth images before anything is stored"], ["Each user sees only their data", "Database row-level security, private photo storage, short-lived links"], ["Private AI service", "No public address; only the website can call it, with a secret key"], ["Fair use protected", "Rate limits on scans, chat, email and AI explanations"], ["Honest about AI", "Disclaimer on every screen and report; Gemini never changes the score"], ["Helplines built in", "Tobacco quitline 1800-11-2356, Tele-MANAS 14416, emergency 112"]];
  safe.forEach(([h, d], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 0.6 + col * 4.1, y = 1.55 + row * 2.45;
    card(s, x, y, 3.85, 2.2, `Safety ${i + 1}`);
    badge(s, x + 0.25, y + 0.25, String(i + 1), C.text2, C.background1, 0.5);
    s.addText(h, { x: x + 0.9, y: y + 0.2, w: 2.8, h: 0.65, fontSize: 16, bold: true, color: C.text2, valign: "middle", margin: 0, isTextBox: true });
    s.addText(d, { x: x + 0.25, y: y + 0.95, w: 3.4, h: 1.1, fontSize: 14, color: C.text1, margin: 0, isTextBox: true });
  });
  s.addNotes("Safety and privacy were designed in from the start. Photos are only sent to Google Gemini when the user asks for an explanation.");

  // ---------------------------------------------------------------- 12. novelty
  pres.addSection({ title: "Growth" });
  s = content("What makes Oncovue different", "Growth");
  const nov = [["Explains, not just scores", "Heatmap, plain-language description and personal next steps"], ["Questionnaire + image", "Risk factors shown alongside the score, as dentists reason"], ["Leak-free, honest evaluation", "Duplicates removed; outside-data results reported openly"], ["Proven on real phone photos", "13 damage types tested; 8-bit model with identical accuracy"], ["Bilingual end to end", "App, reports, chatbot and articles in English and Hindi"], ["Free to run", "Entire stack on free tiers, no credit card"]];
  nov.forEach(([h, d], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 0.6 + col * 6.15, y = 1.55 + row * 1.6;
    card(s, x, y, 5.95, 1.4, `Novelty ${i + 1}`);
    badge(s, x + 0.25, y + 0.42, String(i + 1), C.accent2, C.text2, 0.56);
    s.addText(h, { x: x + 1.05, y: y + 0.15, w: 4.7, h: 0.5, fontSize: 18, bold: true, color: C.text2, margin: 0, isTextBox: true });
    s.addText(d, { x: x + 1.05, y: y + 0.65, w: 4.7, h: 0.6, fontSize: 14, color: C.text1, margin: 0, isTextBox: true });
  });
  s.addNotes("Most student screening apps score any image and report inflated accuracy. Oncovue explains its result, rejects unsafe or unusable photos, and was evaluated without data leakage.");

  // ---------------------------------------------------------------- 13. costs
  s = content("Running cost today and when it grows", "Growth");
  const tiers = [["Today: demo & viva", "₹0", "per month", ["Vercel Hobby (free)", "Supabase Free", "Gemini free tier", "Gmail SMTP"], C.background2, C.text2], ["College / NGO pilot", "≈ ₹4–5k", "per month", ["Vercel Pro $20", "Supabase Pro $25", "Instant first scan, daily backups", "Optional domain ≈ ₹1k / year"], C.accent1, C.background1], ["Production scale", "≈ ₹10–35k", "per month", ["Dedicated AI server", "Bigger database & storage", "Gemini with live search", "Monitoring & support"], C.text2, C.background1]];
  tiers.forEach(([h, price, per, items, fill, col], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.5, 3.85, 4.75, `Tier ${i + 1}`, fill);
    s.addText(h, { x: x + 0.3, y: 1.7, w: 3.3, h: 0.45, fontSize: 17, bold: true, color: col, margin: 0, isTextBox: true });
    s.addText(price, { x: x + 0.3, y: 2.2, w: 3.3, h: 0.8, fontFace: THEME.headFontFace, fontSize: 38, bold: true, color: i === 0 ? C.accent1 : C.accent2, margin: 0, isTextBox: true });
    s.addText(per, { x: x + 0.3, y: 2.95, w: 3.3, h: 0.35, fontSize: 13, color: col, margin: 0, isTextBox: true });
    s.addText(items.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < items.length - 1 } })), { x: x + 0.3, y: 3.5, w: 3.3, h: 2.5, fontSize: 16, color: col, paraSpaceAfter: 10, margin: 0, valign: "top", isTextBox: true });
  });
  s.addText("Provider list prices, about ₹85 per US$; usage-based items depend on traffic.", { x: 0.6, y: 6.45, w: 12.1, h: 0.35, fontSize: 11, italic: true, color: "7A879C", margin: 0, isTextBox: true });
  s.addNotes("Today the whole system runs free. A pilot in a college or NGO costs about four to five thousand rupees a month on Pro plans. Production scale depends on traffic.");

  // ---------------------------------------------------------------- 14. roadmap
  s = content("What more can be done: roadmap", "Growth");
  const road = [["Pilot", "1–3 months", "Dental colleges & screening camps; consented, specialist-labelled photos"], ["Model v3", "", "More Indian clinic photos; palate & throat views; pre-cancer classes; multi-photo scan"], ["Clinic workflow", "", "Dentist review dashboard, referrals, WhatsApp report sharing"], ["Compliance", "", "DPDP Act privacy, India-region data, CDSCO guidance"], ["Scale", "", "Dedicated AI servers, offline mode, Marathi, Tamil, Bengali and more"]];
  s.addShape(pres.shapes.LINE, { x: 0.9, y: 2.25, w: 11.6, h: 0.01, line: { color: "C9D3E3", width: 2 } });
  road.forEach(([h, t, d], i) => {
    const x = 0.6 + i * 2.45;
    badge(s, x + 0.05, 2.07, String(i + 1), i === 0 ? C.accent2 : C.accent1, i === 0 ? C.text2 : C.background1, 0.56);
    s.addText(h, { x, y: 2.85, w: 2.25, h: 0.5, fontSize: 18, bold: true, color: C.text2, margin: 0, isTextBox: true });
    if (t) s.addText(t, { x, y: 3.32, w: 2.25, h: 0.35, fontSize: 13, italic: true, color: C.accent1, margin: 0, isTextBox: true });
    s.addText(d, { x, y: 3.7, w: 2.25, h: 1.9, fontSize: 16, color: C.text1, margin: 0, valign: "top", isTextBox: true });
  });
  card(s, 0.6, 5.75, 12.1, 0.85, "Roadmap note");
  s.addText("Oncovue is complete as proposed. These steps would take it from a strong academic prototype to a real-world screening service.", { x: 0.85, y: 5.75, w: 11.6, h: 0.85, fontSize: 15, color: C.text2, valign: "middle", margin: 0, isTextBox: true });
  s.addNotes("Each step builds on the working prototype. The first is a pilot with a dental college, which also provides the labelled data for model v3.");

  // ---------------------------------------------------------------- 15. thank you
  pres.addSection({ title: "Close" });
  s = pres.addSlide({ masterName: "DARK", sectionTitle: "Close" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.75, y: 0.55, w: 1.0, h: 1.0, rectRadius: 0.15, fill: { color: C.background1 }, line: { color: C.background1 }, objectName: "Logo tile" });
  s.addImage({ path: LOGO, x: 0.84, y: 0.64, w: 0.82, h: 0.82, altText: "Project Buddyy logo" });
  s.addText("Thank you", { x: 0.75, y: 1.9, w: 8, h: 1.1, fontFace: THEME.headFontFace, fontSize: 60, bold: true, color: C.background1, margin: 0, isTextBox: true });
  s.addText("Try it live and share your feedback", { x: 0.75, y: 3.0, w: 8, h: 0.6, fontSize: 22, color: "CADCFC", margin: 0, isTextBox: true });
  s.addText([
    { text: "Website  ", options: { color: C.accent6 } }, { text: "oncovue.vercel.app", options: { bold: true, color: C.accent2, hyperlink: { url: "https://oncovue.vercel.app" }, breakLine: true } },
    { text: "Report  ", options: { color: C.accent6 } }, { text: "Oncovue Project Report & Handbook (PDF)", options: { color: C.background1, breakLine: true } },
    { text: "Code  ", options: { color: C.accent6 } }, { text: "Private GitHub repository (access on request)", options: { color: C.background1 } },
  ], { x: 0.75, y: 4.0, w: 7.5, h: 1.6, fontSize: 17, paraSpaceAfter: 8, margin: 0, isTextBox: true });
  s.addText("Project Buddyy  ·  Your Project Our Priority", { x: 0.75, y: 6.55, w: 7, h: 0.4, fontSize: 13, color: C.accent6, margin: 0, isTextBox: true });
  s.addImage({ path: SHOT("splash"), x: 8.6, y: 1.4, w: 4.2, h: 3.0, sizing: { type: "cover", w: 4.2, h: 3.0 }, altText: "Oncovue splash screen" });
  s.addText("Educational prototype: results are preliminary and do not replace a dentist or doctor.", { x: 8.6, y: 4.6, w: 4.2, h: 0.8, fontSize: 12, italic: true, color: "CADCFC", margin: 0, isTextBox: true });
  s.addNotes("Thank you. The live link, the handbook and the source code are ready for review.");

  await pres.writeFile({ fileName: OUT });
  const { applyTheme } = require(process.env.APPLY_THEME);
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
