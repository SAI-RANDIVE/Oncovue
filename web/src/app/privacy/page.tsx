import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy" };

const en = `Oncovue is an educational oral-health screening prototype. This page explains what we collect, why, and your choices.

## What we collect
- **Account details:** your email address and name. If you sign in with Google, we also receive your Google profile name and photo. Age and phone number are optional.
- **Scans:** the mouth photo you upload, the heatmap generated from it, your answers to the four questions, and the result.
- **Usage limits:** short-lived technical records (such as IP address) used only to stop abuse of the service.

We do **not** sell your data, show advertising, or use your photos to train models without separate, explicit consent.

## Where your data goes
- **Supabase** (database, login and private photo storage, hosted in the cloud and possibly outside India). Each user can see only their own scans.
- **Oncovue model service** checks the photo and computes the result. Photos that fail the safety or quality checks are discarded and never stored.
- **Google Gemini:** only if you tap *Explain this photo*, your photo and answers are sent to Google to write the explanation. The chatbot and Articles send only the text you type.
- **Email (Gmail):** if email reports are switched on in *Account*, your PDF report is emailed to your own registered address.

## Your choices
- Delete any scan at any time from its result page. This removes the photo, heatmap and record.
- Switch emailed reports on or off in *Account*.
- To delete your whole account, contact {{contact}}.

## Security
Photos are stored in a private bucket and shown only through short-lived signed links. Database rules (row-level security) stop users from reading each other's data. Connections are encrypted (HTTPS).

## Children
Oncovue is meant for adults (18+). A parent or guardian should use it on behalf of a child.

## Changes
If this policy changes, the date above will be updated.`;

const hi = `Oncovue मुँह के स्वास्थ्य की जाँच का एक शैक्षणिक प्रोटोटाइप है। यह पेज बताता है कि हम क्या जानकारी लेते हैं, क्यों लेते हैं, और आपके पास क्या विकल्प हैं।

## हम क्या जानकारी लेते हैं
- **खाता:** आपका ईमेल और नाम। Google से लॉग इन करने पर आपका Google नाम और फ़ोटो भी मिलती है। उम्र और फ़ोन देना ज़रूरी नहीं है।
- **जाँच:** आपकी अपलोड की गई मुँह की फ़ोटो, उससे बना हीटमैप, चार सवालों के जवाब और परिणाम।
- **दुरुपयोग रोकना:** कुछ समय के लिए तकनीकी रिकॉर्ड (जैसे IP पता), केवल सेवा के दुरुपयोग को रोकने के लिए।

हम आपका डेटा **बेचते नहीं** हैं और विज्ञापन नहीं दिखाते। आपकी अलग से स्पष्ट अनुमति के बिना आपकी फ़ोटो से मॉडल को प्रशिक्षित नहीं करते।

## डेटा कहाँ जाता है
- **Supabase** (डेटाबेस, लॉग इन और निजी फ़ोटो स्टोरेज, क्लाउड पर, संभवतः भारत के बाहर)। हर उपयोगकर्ता केवल अपनी जाँचें देख सकता है।
- **Oncovue मॉडल सेवा** फ़ोटो की जाँच करके परिणाम बनाती है। सुरक्षा या गुणवत्ता जाँच में असफल फ़ोटो तुरंत हटा दी जाती हैं और सेव नहीं होतीं।
- **Google Gemini:** केवल *फ़ोटो को समझाएँ* दबाने पर आपकी फ़ोटो और जवाब व्याख्या लिखने के लिए Google को भेजे जाते हैं। चैटबॉट और लेखों में केवल आपका लिखा टेक्स्ट जाता है।
- **ईमेल (Gmail):** *खाता* में ईमेल रिपोर्ट चालू होने पर PDF रिपोर्ट आपके अपने पंजीकृत ईमेल पर भेजी जाती है।

## आपके विकल्प
- किसी भी जाँच को उसके परिणाम पेज से कभी भी हटाएँ। इससे फ़ोटो, हीटमैप और रिकॉर्ड हट जाते हैं।
- *खाता* में ईमेल रिपोर्ट चालू या बंद करें।
- पूरा खाता हटाने के लिए {{contact}} से संपर्क करें।

## सुरक्षा
फ़ोटो एक निजी स्टोरेज में रहती हैं और केवल कुछ समय के लिए मान्य लिंक से दिखाई जाती हैं। डेटाबेस के नियम (row-level security) एक उपयोगकर्ता को दूसरे का डेटा देखने से रोकते हैं। सभी कनेक्शन HTTPS से एन्क्रिप्ट रहते हैं।

## बच्चे
Oncovue वयस्कों (18+) के लिए है। बच्चे के लिए माता-पिता या अभिभावक इसका उपयोग करें।`;

export default function PrivacyPage() {
  return <LegalPage title={{ en: "Privacy policy", hi: "गोपनीयता नीति" }} updated="13 Nov 2026" body={{ en, hi }} />;
}
