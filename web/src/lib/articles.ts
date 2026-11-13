import type { Lang } from "./i18n";

export type Article = { title: string; summary: string; body: string; sources: { title: string; uri: string }[]; grounded: boolean; generatedAt: string };

export type Topic = { id: string; icon: string; title: Record<Lang, string>; blurb: Record<Lang, string>; brief: string };

export const TOPICS: Topic[] = [
  {
    id: "latest-news", icon: "◎",
    title: { en: "Oral cancer: latest news & research", hi: "मुँह का कैंसर: ताज़ा ख़बरें और शोध" },
    blurb: { en: "What changed recently in screening, treatment and policy — in India and worldwide.", hi: "जाँच, इलाज और नीति में हाल में क्या बदला — भारत और दुनिया में।" },
    brief: "the most important news and research about oral (mouth) cancer and head-and-neck cancer from roughly the last 6 months, India first, then worldwide. Give each item its month/year.",
  },
  {
    id: "treatment-costs", icon: "₹",
    title: { en: "What does oral cancer treatment cost in India?", hi: "भारत में मुँह के कैंसर के इलाज का ख़र्च कितना है?" },
    blurb: { en: "Typical cost ranges in government and private hospitals, and the schemes that pay for it.", hi: "सरकारी और निजी अस्पतालों में अनुमानित ख़र्च, और मदद करने वाली योजनाएँ।" },
    brief: "the typical costs of oral cancer diagnosis and treatment in India (biopsy, imaging, surgery, radiotherapy, chemotherapy, reconstruction, follow-up) in government vs private hospitals, as ranges in INR with the year of the source; and how patients can pay: Ayushman Bharat PM-JAY, state schemes, government cancer centres, insurance, charitable trusts. Include a markdown table of cost ranges.",
  },
  {
    id: "treatment-options", icon: "✚",
    title: { en: "Treatment options, explained simply", hi: "इलाज के विकल्प, आसान भाषा में" },
    blurb: { en: "Surgery, radiotherapy, chemotherapy and newer therapies — what each involves.", hi: "सर्जरी, रेडियोथेरेपी, कीमोथेरेपी और नई थेरेपी — हर एक में क्या होता है।" },
    brief: "how oral cancer is treated by stage: surgery (including reconstruction), radiotherapy, chemotherapy, immunotherapy/targeted therapy, and rehabilitation (speech, swallowing, dental). What patients and families should ask the doctor.",
  },
  {
    id: "early-signs", icon: "◐",
    title: { en: "Early warning signs & the 2-minute self-check", hi: "शुरुआती चेतावनी संकेत और 2 मिनट की स्व-जाँच" },
    blurb: { en: "What to look for in the mirror, and when a sore needs a dentist.", hi: "आईने में क्या देखें, और कब छाले को डेंटिस्ट को दिखाना ज़रूरी है।" },
    brief: "early warning signs of oral cancer and potentially malignant disorders, a step-by-step monthly mouth self-examination, and the 2-week rule for seeing a dentist. Mention India's national screening programme for oral cancer at Ayushman Arogya Mandirs (health and wellness centres) if current.",
  },
  {
    id: "tobacco-quit", icon: "⊘",
    title: { en: "Tobacco, gutka, areca nut — and how to quit", hi: "तंबाकू, गुटखा, सुपारी — और कैसे छोड़ें" },
    blurb: { en: "Why smokeless tobacco is the biggest risk in India, and proven ways to stop.", hi: "भारत में धुआँ-रहित तंबाकू सबसे बड़ा ख़तरा क्यों है, और छोड़ने के आज़माए हुए तरीके।" },
    brief: "how smokeless tobacco (gutka, khaini, kharra, mawa), areca nut/supari, smoking and alcohol cause oral cancer, how risk drops after quitting, and proven ways to quit in India (national quitline 1800-11-2356, mCessation, nicotine replacement, counselling, tobacco cessation centres).",
  },
  {
    id: "precancer", icon: "◇",
    title: { en: "White patches, red patches & stiff mouth (pre-cancer)", hi: "सफ़ेद दाग, लाल दाग और मुँह का कड़ा होना (कैंसर-पूर्व)" },
    blurb: { en: "Leukoplakia, erythroplakia and oral submucous fibrosis — and why early follow-up matters.", hi: "ल्यूकोप्लाकिया, एरिथ्रोप्लाकिया और ओरल सबम्यूकस फ़ाइब्रोसिस — और जल्दी जाँच क्यों ज़रूरी है।" },
    brief: "oral potentially malignant disorders: leukoplakia, erythroplakia, oral submucous fibrosis (OSMF), lichen planus — what they look like, how often they turn into cancer, how they are diagnosed and monitored, and what patients can do.",
  },
  {
    id: "after-treatment", icon: "❍",
    title: { en: "Life after treatment: food, speech & follow-up", hi: "इलाज के बाद: खाना, बोलना और फ़ॉलो-अप" },
    blurb: { en: "Recovery, nutrition, swallowing and the follow-up schedule survivors need.", hi: "रिकवरी, पोषण, निगलना और ज़रूरी फ़ॉलो-अप।" },
    brief: "life after oral cancer treatment: nutrition and soft-diet tips suited to Indian food, swallowing and speech therapy, dental care and mouth opening exercises, emotional support, and the usual follow-up schedule and warning signs of recurrence.",
  },
  {
    id: "hpv-young", icon: "◌",
    title: { en: "Oral cancer in young adults & HPV", hi: "युवाओं में मुँह का कैंसर और HPV" },
    blurb: { en: "Why younger people are being diagnosed, and what HPV vaccination changes.", hi: "युवाओं में यह क्यों बढ़ रहा है, और HPV टीका क्या बदलता है।" },
    brief: "the rise of oral and oropharyngeal cancer in younger adults, the role of HPV versus tobacco in India, HPV vaccination status in India, and prevention advice for young people.",
  },
];

export const topicById = (id: string) => TOPICS.find((t) => t.id === id);
