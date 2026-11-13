-- Starter content (run after schema.sql). Admins can edit everything later from /admin.

insert into public.faqs (lang, sort, question, answer, keywords) values
('en', 10, 'What is oral cancer?', 'Oral cancer is cancer that starts in the lips, tongue, cheeks, gums, floor or roof of the mouth. In India it is strongly linked to chewing tobacco, gutka, kharra, mawa, areca nut (supari), smoking and alcohol. Found early, it is much easier to treat.', '{cancer,oral,what,mouth}'),
('en', 20, 'What are the early warning signs?', 'A sore or ulcer that does not heal within 2 weeks; a white or red patch; a lump or thickening; difficulty chewing, swallowing or moving the tongue; numbness; loose teeth without reason. If you notice any of these, see a dentist.', '{signs,symptoms,warning,early,patch,ulcer,lump}'),
('en', 30, 'Can this app tell me if I have cancer?', 'No. Oncovue is an educational prototype. It gives a preliminary image-based assessment only and cannot confirm or rule out cancer. Only a clinical examination by a dentist or doctor, and a biopsy when needed, can do that.', '{diagnose,diagnosis,accurate,accuracy,result,trust}'),
('en', 40, 'How do I take a good photo?', 'Use daylight or a bright torch, avoid flash glare, wipe away saliva, pull the lip or cheek aside, hold the phone steady and tap the screen to focus on the area. Fill the frame with the patch or sore.', '{photo,picture,camera,upload,blurry,how}'),
('en', 50, 'What do Low, Some and High concern mean?', 'They describe how strongly the photo resembles suspicious lesions the model was trained on. High concern means please see a specialist within 1–2 weeks. Low concern does not mean you are safe — any sore lasting more than 2 weeks should still be checked.', '{low,high,moderate,concern,score,meaning,result}'),
('en', 60, 'How can I quit tobacco or gutka?', 'Set a quit date, remove tobacco from your home and pocket, tell family and friends, and replace the habit (sugar-free gum, fennel seeds). Call the free national tobacco quitline 1800-11-2356 for counselling.', '{quit,stop,tobacco,gutka,smoking,kharra,mawa}'),
('en', 70, 'Is my photo private?', 'Yes. Photos are stored in private, access-controlled storage. Only you can see your scans and reports. You can delete any scan at any time.', '{privacy,private,data,photo,delete,safe}'),
('hi', 10, 'मुँह का कैंसर क्या है?', 'मुँह का कैंसर होंठ, जीभ, गाल, मसूड़ों, तालू या जीभ के नीचे के हिस्से में होता है। भारत में यह तंबाकू, गुटखा, खर्रा, मावा, सुपारी, धूम्रपान और शराब से जुड़ा है। जल्दी पता चलने पर इलाज आसान होता है।', '{कैंसर,मुँह,क्या}'),
('hi', 20, 'शुरुआती चेतावनी संकेत क्या हैं?', '2 हफ़्ते में ठीक न होने वाला छाला; सफ़ेद या लाल दाग; गाँठ या मोटापन; चबाने, निगलने या जीभ हिलाने में कठिनाई; सुन्नपन; बिना कारण दाँत हिलना। इनमें से कुछ भी दिखे तो डेंटिस्ट को दिखाएँ।', '{संकेत,लक्षण,छाला,दाग,गाँठ}'),
('hi', 30, 'क्या यह ऐप बता सकता है कि मुझे कैंसर है?', 'नहीं। Oncovue एक शैक्षणिक प्रोटोटाइप है। यह केवल फ़ोटो पर आधारित प्रारंभिक आकलन देता है और कैंसर की पुष्टि या खंडन नहीं कर सकता। यह केवल डॉक्टर की जाँच और ज़रूरत हो तो बायोप्सी से ही पता चलता है।', '{निदान,सही,परिणाम,भरोसा}'),
('hi', 40, 'अच्छी फ़ोटो कैसे लें?', 'दिन की रोशनी या तेज़ टॉर्च का उपयोग करें, फ़्लैश की चमक से बचें, लार पोंछें, होंठ या गाल हटाकर दिखाएँ, फ़ोन स्थिर रखें और हिस्से पर टैप करके फ़ोकस करें।', '{फ़ोटो,कैमरा,धुंधली,कैसे}'),
('hi', 50, 'तंबाकू या गुटखा कैसे छोड़ें?', 'छोड़ने की तारीख़ तय करें, घर और जेब से तंबाकू हटाएँ, परिवार को बताएँ और आदत की जगह सौंफ या शुगर-फ़्री च्युइंग गम लें। मुफ़्त राष्ट्रीय तंबाकू क्विटलाइन 1800-11-2356 पर कॉल करें।', '{छोड़ें,तंबाकू,गुटखा,धूम्रपान}');

-- Well-known public / cancer centres (no phone numbers stored; "Directions" opens Google Maps search).
insert into public.clinics (name, kind, city, address) values
('Tata Memorial Hospital', 'cancer_centre', 'Mumbai', 'Parel'),
('Sassoon General Hospital', 'government', 'Pune', 'Near Pune Railway Station'),
('Government Dental College and Hospital', 'government', 'Mumbai', 'Fort'),
('Bharati Vidyapeeth Dental College and Hospital', 'dental', 'Pune', 'Katraj-Dhankawadi');
