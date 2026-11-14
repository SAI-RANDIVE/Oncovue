"use client";
import Link from "next/link";
import { useApp } from "@/components/AppProvider";
import S from "@/lib/modelStats.json";

type M = { acc?: number; accuracy?: number; auc?: number; sens?: number; sensitivity?: number; spec?: number; specificity?: number };
const pct = (v?: number | null) => (v == null ? "—" : `${(v * 100).toFixed(1)}%`);

const T = {
  en: {
    eyebrow: "Technical overview", title: "How the AI works",
    lead: "Every number on this page was measured on photos the model never trained on. Nothing here is a guess.",
    flowTitle: "What happens to a photo",
    flow: [
      ["Safety check", "Two AI models (CLIP + an explicit-content detector) reject nude, explicit or non-mouth images, such as selfies, documents, buildings or random objects. Rejected photos are never stored."],
      ["Quality check", "Photos that are too small, too dark, over-exposed or too blurry are rejected with a specific \"please retake\" message instead of being scored."],
      ["AI analysis", "Three neural networks (2 × ConvNeXt-Tiny + EfficientNetV2-S) each look at the photo and at its mirror image; the six scores are averaged. A heatmap shows which area drove the result."],
      ["Familiarity check", "If the photo is too unlike anything in the training data, the app says so instead of guessing."],
      ["Result", "Score 0–100 → Low, Some or High concern, plus the person's risk factors, suggestions and a PDF report."],
    ],
    levelsTitle: "Result levels",
    levels: (h: number, s: number) => [["High concern", `score ≥ ${Math.round(h * 100)}`, "Balanced point: best overall accuracy on validation photos."], ["Some concern", `${Math.round(s * 100)}–${Math.round(h * 100) - 1}`, "Screening point: catches ≥ 90% of suspicious validation lesions."], ["Low concern", `< ${Math.round(s * 100)}`, "Still see a dentist if anything lasts more than 2 weeks."]],
    dataTitle: "Training data",
    data: "2,102 unique clinical photos from 5 public datasets, including PhotoMOCI (every diagnosis confirmed by biopsy) and an Indian mobile-phone dataset from Karnataka. 6,900+ near-duplicate copies were removed first, so the same picture can never appear in both training and testing.",
    accTitle: "Accuracy on unseen test photos",
    accNote: (n: number) => `${n} test photos, never used for training or for choosing thresholds.`,
    cols: ["Model", "Accuracy", "Sensitivity", "Specificity", "AUC"],
    names: { v1_deployed: "Previous model (v1)", cnx_s42: "ConvNeXt-Tiny alone", effv2s: "EfficientNetV2-S alone", "cnx_s42+cnx_s7+effv2s": "Oncovue (3-model ensemble)" } as Record<string, string>,
    glossary: "Sensitivity = share of suspicious lesions rated High. Specificity = share of non-suspicious photos rated Low/Some. AUC = how well scores separate the two groups (1.0 is perfect, 0.5 is guessing).",
    robTitle: "Real-world photo conditions",
    robNote: "The same test photos, deliberately damaged the way phone photos often are. \"Retake asked\" is how often the quality check would ask for a new photo instead of scoring it.",
    robCols: ["Condition", "Accuracy", "AUC", "Avg score: suspicious / not", "Retake asked"],
    extTitle: "Photos from outside our datasets",
    ext: "We also ran the full app pipeline on public datasets that were never used for training, after removing any photo similar to our training images:",
    extNote: "Honest reading: on carefully labelled hospital photos the model scores about 85–92%. The newest outside set is small (93 new photos) and web-collected, and its \"cancer\" folder includes harmless conditions (e.g. geographic tongue, ulcers, normal tonsils), while many \"normal\" photos are textbook close-ups with arrows. Some misses are real, mostly throat and palate views, which are rare in the training data. Expect lower accuracy on unusual photos, which is why the app never replaces a dentist.",
    limTitle: "What it cannot do",
    lim: [
      "It is not 100% accurate, and no screening tool is. Roughly 1 in 10 suspicious lesions is still rated below High.",
      "It sees a single photo. Lesions at the back of the mouth or under the tongue may not be visible.",
      "Pre-cancer conditions (leukoplakia, OSMF) are not separate categories.",
      "Training photos come from a limited number of hospitals and cameras.",
      "AI explanations and articles are written by Google Gemini, which is not validated for medical use.",
    ],
    back: "Start a scan",
  },
  hi: {
    eyebrow: "तकनीकी जानकारी", title: "AI कैसे काम करता है",
    lead: "इस पेज का हर आँकड़ा उन फ़ोटो पर मापा गया है जिन पर मॉडल को कभी प्रशिक्षित नहीं किया गया। यहाँ कुछ भी अनुमान नहीं है।",
    flowTitle: "फ़ोटो के साथ क्या होता है",
    flow: [
      ["सुरक्षा जाँच", "दो AI मॉडल (CLIP + अश्लील सामग्री पहचानने वाला मॉडल) अश्लील या मुँह के अलावा दूसरी तस्वीरें (सेल्फ़ी, दस्तावेज़, इमारत आदि) अस्वीकार करते हैं। ऐसी फ़ोटो कभी सेव नहीं होतीं।"],
      ["गुणवत्ता जाँच", "बहुत छोटी, अँधेरी, ज़्यादा चमकीली या धुंधली फ़ोटो पर स्कोर नहीं दिया जाता — दोबारा फ़ोटो लेने का संदेश दिखता है।"],
      ["AI विश्लेषण", "तीन न्यूरल नेटवर्क (2 × ConvNeXt-Tiny + EfficientNetV2-S) फ़ोटो और उसकी उलटी (मिरर) छवि देखते हैं; छह स्कोर का औसत लिया जाता है। हीटमैप दिखाता है कि किस हिस्से से परिणाम बना।"],
      ["परिचय जाँच", "अगर फ़ोटो प्रशिक्षण डेटा से बहुत अलग हो, तो ऐप अनुमान लगाने के बजाय यह बता देता है।"],
      ["परिणाम", "स्कोर 0–100 → कम, कुछ या अधिक चिंता; साथ में जोखिम कारक, सुझाव और PDF रिपोर्ट।"],
    ],
    levelsTitle: "परिणाम के स्तर",
    levels: (h: number, s: number) => [["अधिक चिंता", `स्कोर ≥ ${Math.round(h * 100)}`, "संतुलित बिंदु: वैलिडेशन फ़ोटो पर सबसे अच्छी कुल सटीकता।"], ["कुछ चिंता", `${Math.round(s * 100)}–${Math.round(h * 100) - 1}`, "स्क्रीनिंग बिंदु: वैलिडेशन के ≥ 90% संदिग्ध घाव पकड़ता है।"], ["कम चिंता", `< ${Math.round(s * 100)}`, "2 हफ़्ते से ज़्यादा रहने वाली किसी भी समस्या के लिए डेंटिस्ट को ज़रूर दिखाएँ।"]],
    dataTitle: "प्रशिक्षण डेटा",
    data: "5 सार्वजनिक डेटासेट से 2,102 अलग-अलग क्लिनिकल फ़ोटो — इनमें PhotoMOCI (हर निदान बायोप्सी से पक्का) और कर्नाटक का मोबाइल-फ़ोन डेटासेट शामिल है। पहले 6,900+ मिलती-जुलती कॉपियाँ हटाई गईं, ताकि एक ही तस्वीर प्रशिक्षण और परीक्षण दोनों में न आए।",
    accTitle: "अनदेखी टेस्ट फ़ोटो पर सटीकता",
    accNote: (n: number) => `${n} टेस्ट फ़ोटो — प्रशिक्षण या थ्रेशोल्ड चुनने में कभी उपयोग नहीं हुईं।`,
    cols: ["मॉडल", "सटीकता", "संवेदनशीलता", "विशिष्टता", "AUC"],
    names: { v1_deployed: "पिछला मॉडल (v1)", cnx_s42: "केवल ConvNeXt-Tiny", effv2s: "केवल EfficientNetV2-S", "cnx_s42+cnx_s7+effv2s": "Oncovue (3 मॉडल का समूह)" } as Record<string, string>,
    glossary: "संवेदनशीलता = संदिग्ध घावों में से कितने 'अधिक' आए। विशिष्टता = सामान्य फ़ोटो में से कितनी 'कम/कुछ' आईं। AUC = स्कोर दोनों समूहों को कितना अलग करता है (1.0 = पूर्ण, 0.5 = अंदाज़ा)।",
    robTitle: "असली फ़ोटो जैसी स्थितियाँ",
    robNote: "वही टेस्ट फ़ोटो, जानबूझकर वैसे ख़राब की गईं जैसे फ़ोन की फ़ोटो अक्सर होती हैं। \"दोबारा फ़ोटो\" = कितनी बार गुणवत्ता जाँच स्कोर देने के बजाय नई फ़ोटो माँगेगी।",
    robCols: ["स्थिति", "सटीकता", "AUC", "औसत स्कोर: संदिग्ध / सामान्य", "दोबारा फ़ोटो"],
    extTitle: "हमारे डेटासेट के बाहर की फ़ोटो",
    ext: "हमने पूरे ऐप को उन सार्वजनिक डेटासेट पर भी चलाया जो प्रशिक्षण में कभी उपयोग नहीं हुए (प्रशिक्षण से मिलती-जुलती फ़ोटो हटाने के बाद):",
    extNote: "ईमानदार आकलन: अस्पताल की सावधानी से लेबल की गई फ़ोटो पर मॉडल लगभग 85–92% सही है। सबसे नया बाहरी सेट छोटा (93 नई फ़ोटो) और इंटरनेट से जुटाया गया है — इसके \"कैंसर\" फ़ोल्डर में हानिरहित स्थितियाँ भी हैं (जैसे जियोग्राफ़िक टंग, छाले, सामान्य टॉन्सिल) और कई \"सामान्य\" फ़ोटो तीर लगी किताबी तस्वीरें हैं। कुछ चूक असली हैं — ज़्यादातर गले और तालू की फ़ोटो, जो प्रशिक्षण में कम हैं। असामान्य फ़ोटो पर सटीकता कम हो सकती है — इसीलिए ऐप डेंटिस्ट की जगह नहीं लेता।",
    limTitle: "यह क्या नहीं कर सकता",
    lim: [
      "यह 100% सही नहीं है — कोई भी स्क्रीनिंग टूल नहीं होता। लगभग 10 में से 1 संदिग्ध घाव अब भी 'अधिक' से नीचे आता है।",
      "यह केवल एक फ़ोटो देखता है — मुँह के पिछले हिस्से या जीभ के नीचे के घाव छूट सकते हैं।",
      "कैंसर-पूर्व स्थितियाँ (ल्यूकोप्लाकिया, OSMF) अलग श्रेणी नहीं हैं।",
      "प्रशिक्षण फ़ोटो कुछ ही अस्पतालों और कैमरों से हैं।",
      "AI व्याख्या और लेख Google Gemini लिखता है, जो चिकित्सा उपयोग के लिए प्रमाणित नहीं है।",
    ],
    back: "जाँच शुरू करें",
  },
};

type Ext = { dataset?: string; evaluated?: number; unique_new_images?: number; roc_auc?: number | null; high_threshold?: { accuracy: number; sensitivity: number; specificity: number }; moderate_or_high?: { sensitivity: number } };

export default function AboutPage() {
  const { lang } = useApp();
  const t = T[lang];
  const stats = S as unknown as {
    thresholds: { high: number; some: number }; test_all: M & { n: number };
    compare: Record<string, { all: M }>; robustness: Record<string, M & { mean_score_suspicious: number; mean_score_not_suspicious: number; retake_requested: number }>;
    external_new: Ext; external_v1: Ext;
  };
  const ext = [
    stats.external_new?.evaluated ? { name: lang === "hi" ? "इंटरनेट से जुटाया गया नया सेट (वर्तमान मॉडल)" : "Web-collected set, Kaggle 2025 (current model)", e: stats.external_new } : null,
    stats.external_v1?.evaluated ? { name: lang === "hi" ? "zaidpy डेटासेट (v1 मॉडल, बाद में प्रशिक्षण में जोड़ा गया)" : "zaidpy dataset (v1 model, later added to training)", e: stats.external_v1 } : null,
  ].filter(Boolean) as { name: string; e: Ext }[];

  return (
    <div className="wrap page-head about" style={{ paddingBottom: 48 }}>
      <p className="eyebrow">{t.eyebrow}</p>
      <h1 className="page-title">{t.title}</h1>
      <p className="lead muted" style={{ maxWidth: 680 }}>{t.lead}</p>

      <div className="kpis">
        {[[pct(stats.test_all.acc), lang === "hi" ? "सटीकता" : "Accuracy"], [pct(stats.test_all.sens), lang === "hi" ? "संवेदनशीलता" : "Sensitivity"], [pct(stats.test_all.spec), lang === "hi" ? "विशिष्टता" : "Specificity"], [stats.test_all.auc?.toFixed(3), "AUC"]].map(([v, l]) => (
          <div key={l} className="card kpi"><div className="kpi-v">{v}</div><div className="small muted">{l}</div></div>
        ))}
      </div>
      <p className="small muted">{t.accNote(stats.test_all.n)}</p>

      <section className="sec">
        <h2 className="h3">{t.flowTitle}</h2>
        <ol className="flow">
          {t.flow.map(([h, p], i) => <li key={i} className="card pad"><span className="step">{i + 1}</span><div><strong>{h}</strong><p>{p}</p></div></li>)}
        </ol>
      </section>

      <section className="sec grid-2">
        <div>
          <h2 className="h3">{t.levelsTitle}</h2>
          <table className="tbl"><tbody>
            {t.levels(stats.thresholds.high, stats.thresholds.some).map(([a, b, c], i) => (
              <tr key={i}><td><span className={`badge level-${["high", "moderate", "low"][i]}`}>{a}</span></td><td className="num">{b}</td><td className="muted">{c}</td></tr>
            ))}
          </tbody></table>
        </div>
        <div><h2 className="h3">{t.dataTitle}</h2><p className="muted">{t.data}</p></div>
      </section>

      <section className="sec">
        <h2 className="h3">{t.accTitle}</h2>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {["v1_deployed", "cnx_s42", "effv2s", "cnx_s42+cnx_s7+effv2s"].filter((k) => stats.compare[k]).map((k) => {
              const r = stats.compare[k].all; const main = k.includes("+");
              return <tr key={k} className={main ? "hl" : ""}><td>{t.names[k]}</td><td className="num">{pct(r.acc)}</td><td className="num">{pct(r.sens)}</td><td className="num">{pct(r.spec)}</td><td className="num">{r.auc?.toFixed(3)}</td></tr>;
            })}
          </tbody>
        </table></div>
        <p className="small muted">{t.glossary}</p>
      </section>

      {Object.keys(stats.robustness).length > 0 && (
        <section className="sec">
          <h2 className="h3">{t.robTitle}</h2>
          <p className="small muted">{t.robNote}</p>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr>{t.robCols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {Object.entries(stats.robustness).map(([k, r]) => (
                <tr key={k}><td>{k}</td><td className="num">{pct(r.accuracy)}</td><td className="num">{r.auc?.toFixed(3)}</td><td className="num">{Math.round(r.mean_score_suspicious)} / {Math.round(r.mean_score_not_suspicious)}</td><td className="num">{pct(r.retake_requested)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </section>
      )}

      {ext.length > 0 && (
        <section className="sec">
          <h2 className="h3">{t.extTitle}</h2>
          <p className="small muted">{t.ext}</p>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>{lang === "hi" ? "डेटासेट" : "Dataset"}</th><th>{lang === "hi" ? "जाँची गई फ़ोटो" : "Photos scored"}</th>{t.cols.slice(1).map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {ext.map(({ name, e }) => (
                <tr key={name}><td>{name}</td><td className="num">{e.evaluated}</td><td className="num">{pct(e.high_threshold?.accuracy)}</td><td className="num">{pct(e.high_threshold?.sensitivity)}</td><td className="num">{pct(e.high_threshold?.specificity)}</td><td className="num">{e.roc_auc?.toFixed(3) ?? "—"}</td></tr>
              ))}
            </tbody>
          </table></div>
          <p className="small muted" style={{ maxWidth: 820 }}>{t.extNote}</p>
        </section>
      )}

      <section className="sec">
        <h2 className="h3">{t.limTitle}</h2>
        <ul className="lim">{t.lim.map((l) => <li key={l}>{l}</li>)}</ul>
      </section>

      <Link href="/scan" className="btn btn-primary" style={{ marginTop: 12 }}>{t.back}</Link>

      <style>{`
        .about .sec { margin-top: 44px; }
        .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-top: 28px; }
        .kpi { padding: 20px; } .kpi-v { font-size: clamp(1.6rem, 3vw, 2.2rem); font-weight: 500; letter-spacing: -.02em; color: var(--heading); font-variant-numeric: tabular-nums; }
        .flow { list-style: none; padding: 0; margin: 16px 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 14px; }
        .flow li { display: flex; gap: 12px; align-items: flex-start; }
        .flow p { margin: 6px 0 0; color: var(--subtitle); font-size: .92rem; }
        .step { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: .82rem; font-weight: 600; color: #0c0c0c; background: var(--grad-solid); }
        .tbl-wrap { overflow-x: auto; margin-top: 12px; border: 1px solid var(--hairline); border-radius: 14px; }
        .tbl { width: 100%; border-collapse: collapse; font-size: .93rem; }
        .tbl th, .tbl td { text-align: left; padding: 11px 14px; border-bottom: 1px solid var(--hairline); vertical-align: top; }
        .tbl th { color: var(--nav); font-weight: 500; font-size: .84rem; white-space: nowrap; }
        .tbl tr:last-child td { border-bottom: 0; }
        .tbl .num, .tbl .badge { font-variant-numeric: tabular-nums; white-space: nowrap; }
        .tbl tr.hl td { background: rgba(255, 212, 0, .05); color: var(--heading); font-weight: 500; }
        .lim { padding-left: 1.2em; list-style: disc; color: var(--subtitle); display: grid; gap: 8px; }
        @media (max-width: 700px) { .kpis { grid-template-columns: 1fr 1fr; } }
      `}</style>
    </div>
  );
}
