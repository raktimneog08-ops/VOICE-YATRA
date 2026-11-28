# VoiceYatra Demo Script & Hackathon Guide

VoiceYatra is an Indian voice-first train and flight booking assistant powered by **Sarvam AI** (`saaras:v4` Speech-to-Text and `bulbul:v3` Text-to-Speech). It understands Hindi, Bengali, Tamil, and Indian English with natural conversational pacing and human Indian voices.

---

## 1. 60-Second Hackathon Demo Script

You can demonstrate the app live by speaking naturally or tapping the **✨ 60-sec guided demo** button.

### Demo Steps (Hindi Scripted Path)

1. **Open App & Language Selection**
   - Tap the **हिन्दी** chip.
   - *Observe:* Screen immediately translates to Hindi, and Sarvam's natural Indian voice greets: *"नमस्ते! मैं वॉइस यात्रा हूँ। ट्रेन, फ्लाइट बुक कर सकता हूँ। कहाँ चलेंगे?"*
   - Status pill displays **"Sarvam active"** with a radio wave icon.

2. **Trip Request**
   - Tap the hero mic and speak:
     > *"कोलकाता से नई दिल्ली 15 फरवरी को ट्रेन बुक करें"*
   - *Observe:* Audio-reactive waveform pulses under the mic; the live transcript displays in real-time.
   - *Assistant replies:* *"बुकिंग 16 दिसंबर को खुलेगी। क्या याद दिला दूँ?"*

3. **Prebooking Reminder Alert**
   - Say: *"हाँ"* or tap *"बुकिंग खुलने पर याद दिलाओ"*.
   - *Assistant replies:* *"बिल्कुल! बुकिंग खुलने से एक घंटे पहले याद दिला दूँगा।"* An alert card appears with booking reminder time.

4. **Train Selection & Confirmation**
   - Say: *"Rajdhani"*
   - *Assistant replies:* *"Rajdhani Express, 3 ए सी, प्रस्थान 16:55। ठीक है?"*
   - Say: *"हाँ"*

5. **Passenger Name & Spelling Readback**
   - Say: *"Raktim Das"*
   - *Assistant reads back letter-by-letter:* *"मैंने R-A-K-T-I-M D-A-S सुना। सही है ना?"* with animated letters.
   - Say: *"नहीं"*
   - *Assistant apologises warmly:* *"माफ़ कीजिए। कृपया अपना नाम एक-एक अक्षर करके बोलें।"*
   - Say: *"R-A-K-T-I-M D-A-S"* -> Say: *"हाँ"*

6. **Age & Gender**
   - Say: *"21"* -> Say: *"हाँ"* -> Say: *"पुरुष"* -> Say: *"हाँ"*

7. **Final Review & Booking Confirmation**
   - *Assistant speaks summary without raw symbols:* *"ठीक है, Kolkata से New Delhi, Rajdhani Express 3 ए सी। Raktim Das, उम्र 21। किराया 1850 रुपये। बुक करने के लिए पुष्टि कहें।"*
   - Explicit confirmation safeguard: say *"Confirm"* or tap **Confirm and book**.
   - *Observe:* Haptic vibration triggers; ticket card reveals PNR `4721903581` with one-tap copy and share.

8. **Live Barge-In Demonstration**
   - Ask: *"क्या मेरी ट्रेन लेट है?"*
   - As the assistant begins replying (*"एक मिनट... Rajdhani Express 25 मिनट देर से चल रही है..."*), **tap the mic or speak**.
   - *Observe:* The assistant stops talking **instantly** (0ms dead time) and begins listening to your new instruction.

---

## 2. Exact Spoken Phrases by Language

### Hindi (हिन्दी)
- **Train:** "कोलकाता से नई दिल्ली 15 दिसंबर को ट्रेन बुक करें।"
- **Confirm:** "हाँ।" / "Rajdhani।" / "हाँ।"
- **Name:** "Raktim Das।" / "नहीं।" / "R-A-K-T-I-M D-A-S।" / "हाँ।"
- **Details:** "21।" / "हाँ।" / "पुरुष।" / "हाँ।" / "Confirm।"
- **Delay:** "क्या मेरी ट्रेन लेट है?"

### Bengali (বাংলা)
- **Train:** "কলকাতা থেকে New Delhi ১৫ ডিসেম্বর ট্রেন বুক করুন।"
- **Confirm:** "হ্যাঁ।" / "Rajdhani।" / "হ্যাঁ।"
- **Name:** "Raktim Das।" / "না।" / "R-A-K-T-I-M D-A-S।" / "হ্যাঁ।"
- **Details:** "২১।" / "হ্যাঁ।" / "পুরুষ।" / "হ্যাঁ।" / "Confirm।"
- **Delay:** "আমার ট্রেন কি লেট?"

### Tamil (தமிழ்)
- **Train:** "கொல்கத்தாவிலிருந்து Delhiக்கு டிசம்பர் 15 அன்று ரயில் முன்பதிவு செய்யுங்கள்."
- **Confirm:** "ஆம்." / "Rajdhani." / "ஆம்."
- **Name:** "Raktim Das." / "இல்லை." / "R-A-K-T-I-M D-A-S." / "ஆம்."
- **Details:** "21." / "ஆம்." / "ஆண்." / "ஆம்." / "Confirm."
- **Delay:** "என் ரயில் தாமதமா?"

### English
- **Train:** "Book a train from Kolkata to Delhi on 15 December."
- **Confirm:** "Yes." / "Rajdhani." / "Yes."
- **Name:** "Raktim Das." / "No." / "R-A-K-T-I-M, D-A-S." / "Yes."
- **Details:** "21." / "Yes." / "Male." / "Yes." / "Confirm."
- **Delay:** "Is my train late?"

---

## 3. Real-Phone Checklist (Chrome on Android)

- [ ] Open `https://<tunnel-or-lan-ip>:5173` on target Android phone in Chrome.
- [ ] Verify PWA install prompt / add to Home Screen icon.
- [ ] Grant microphone permissions upon first tap.
- [ ] Verify Sarvam neural voice plays cleanly over phone speaker.
- [ ] Test 1.2-second silence auto-stop and second-tap stop.
- [ ] Test barge-in: tap the mic while assistant is speaking and confirm audio cuts out immediately.
- [ ] Check text legibility on mobile width (all labels ≥ 16 px, body ≥ 18 px).
- [ ] Test dark and light mode toggle for high contrast (WCAG AA).
- [ ] Test pre-cached audio playback: confirm response audio starts in < 1 second.

---

## 4. Backup Plan if Venue Audio / Wi-Fi Fails

1. **Venue Noise:**
   - Use the 3 visible **"Try saying"** example chips directly under the hero mic. Tapping any chip runs the exact conversational turn without needing microphone input.
2. **Wi-Fi Down / Airplane Mode:**
   - Turn on Airplane mode. The app switches automatically to **"Offline demo mode"**.
   - Local rule-based parser handles all scripted demo phrases without hitting external APIs.
   - Speech synthesis falls back to device-native browser voice seamlessly.
3. **Microphone Access Denied:**
   - The app automatically reveals the typing input box with Send button.
4. **Reset:**
   - Tap **"Reset demo"** anytime to clear all active sessions, stored alerts, and tickets back to the clean home state.
