# VoiceYatra demo

## Pre-demo server wake check

Use the paid Render web service described in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Paid compute does not spin down from inactivity, so no keep-alive ping is needed. About 10 minutes before judges arrive, run this PowerShell command with the deployed HTTPS URL:

```powershell
.\scripts\smoke-render.ps1 -BaseUrl 'https://your-service.onrender.com'
```

It checks `/api/health` and `/api/version`, prints the time to the first health response, then opens `/preflight`. Confirm the build stamp, API, microphone status and offline cache. The hosted service has not been deployed from this workspace, so its deploy/restart startup time is not measured yet. If you temporarily use a Render Free instance, it may sleep after 15 idle minutes and its first wake takes about one minute; wait for the health check and preflight to finish before the demo.

## Train checkout walkthrough

1. Start the app and register a test account.
2. Type or say “Book a train from Kolkata to Delhi tomorrow.”
3. Confirm the journey, answer “1” for the passenger count, choose “3AC”, ask to see availability and choose Rajdhani.
4. Confirm Rajdhani, enter a sample passenger name and confirm its spelling. Enter age and gender and confirm each readback.
5. Say or type “confirm” to open checkout. Choose a simulated authorization outcome and submit.
6. With an approved outcome, open booking history and download the simulated receipt. Reload the page and reopen booking history to verify persistence.
7. Ask “Is my train late?” for the simulated delay. Cancellation is available from confirmed booking history.

For a flight search, try “Book a one-way economy flight from Kolkata to Mumbai tomorrow for 1 adult.” Follow the prompts for any missing details.

The text box supports the same server conversation. Use it when audio is unavailable. The Hindi guided run starts with a trip beyond the booking window, saves an alert, changes the trip to tomorrow, and corrects the passenger name. It stops at checkout for manual authorization. After approving the simulated payment, ask “क्या मेरी ट्रेन लेट है?” to hear the delay.

## Android Chrome checklist

- Open the app over HTTPS and check installation and launch from the home screen.
- Register or sign in, check navigation and verify the text composer works.
- Grant and deny microphone permission in separate runs. Check that typing stays available.
- Try Hindi, Bengali and Tamil voice turns, then change language mid-session. English is also available.
- Check selected Sarvam voice and pace across ten replies. Tap the mic during playback and verify interruption.
- Interrupt connectivity, reconnect and resume the session.
- Complete simulated checkout, download a receipt and reopen history after reload.

These device checks require a real phone and provider access. The automated browser check uses simulated speech.

## Three-minute judge run

Use a test account and the typed/demo controls if the venue is noisy. Travel inventory, fares, delays, payment outcomes and booking references are simulated. Never use a real passenger identity or payment detail.

1. Ask for a train from Kolkata to Delhi tomorrow. Confirm the route.
2. Review the availability card. Choose an available train and class.
3. Enter a sample passenger name. Reject the first spelling readback, spell the name, then accept the corrected readback. Confirm the age and gender.
4. Review the fare breakdown and select **Confirm**.
5. Enter `success@demo`, submit, then tap **Approve** in the 30-second demo approval panel. Show the mock PNR.
6. Ask for delay status. Show the simulated delay and platform.

### Exact phrases by language

Start a fresh demo session for each language. Say these phrases in order, answering the app's single follow-up questions as they appear.

**English**

- “Book a train from Kolkata to Delhi tomorrow.”
- “Yes.”
- “One passenger.” / “3AC.” / “Rajdhani.”
- “Raktim Das.” / “No, spell it: R A K T I M, D A S.” / “Yes.”
- “Twenty one.” / “Yes.” / “Male.” / “Yes.”
- “Confirm.”
- On screen: enter `success@demo`, submit and tap **Approve**.
- “Is my train late?”

**Hindi**

- “कोलकाता से दिल्ली कल ट्रेन बुक करनी है।”
- “हाँ।”
- “एक यात्री।” / “थ्री ए सी।” / “राजधानी।”
- “रक्तिम दास।” / “नहीं, स्पेलिंग: आर ए के टी आई एम, डी ए एस।” / “हाँ।”
- “इक्कीस।” / “हाँ।” / “पुरुष।” / “हाँ।”
- “पक्का करें।”
- स्क्रीन पर `success@demo` भरें, सबमिट करें और **Approve** दबाएँ।
- “क्या मेरी ट्रेन लेट है?”

**Bengali**

- “কলকাতা থেকে দিল্লি কাল ট্রেন বুক করতে চাই।”
- “হ্যাঁ।”
- “একজন যাত্রী।” / “থ্রি এ সি।” / “রাজধানী।”
- “রক্তিম দাস।” / “না, বানান: আর এ কে টি আই এম, ডি এ এস।” / “হ্যাঁ।”
- “একুশ।” / “হ্যাঁ।” / “পুরুষ।” / “হ্যাঁ।”
- “নিশ্চিত করুন।”
- স্ক্রিনে `success@demo` লিখুন, সাবমিট করুন এবং **Approve** চাপুন।
- “আমার ট্রেন কি দেরি করছে?”

**Tamil**

- “கொல்கத்தாவிலிருந்து டெல்லிக்கு நாளை ரயில் பதிவு செய்யுங்கள்.”
- “ஆம்.”
- “ஒரு பயணி.” / “மூன்று ஏசி.” / “ராஜ்தானி.”
- “ரக்திம் தாஸ்.” / “இல்லை, எழுத்துகள்: ஆர் ஏ கே டி ஐ எம், டி ஏ எஸ்.” / “ஆம்.”
- “இருபத்தொன்று.” / “ஆம்.” / “ஆண்.” / “ஆம்.”
- “உறுதிப்படுத்து.”
- திரையில் `success@demo` உள்ளிட்டு, சமர்ப்பித்து **Approve** அழுத்தவும்.
- “என் ரயில் தாமதமாகிறதா?”

### If audio fails

- Tap **Demo mode** and type the same phrase; the local parser keeps the same state machine and mock inventory.
- Use the visible choice chips for mode, class, train and confirmation.
- If a provider is unavailable, the app should show its browser/offline status. The test payment uses the same mock outcome controls and collects no money.
- Use **Reset demo** before restarting a stuck or contaminated run. Do not narrate provider errors as travel facts.

## Real-phone acceptance checklist (Chrome on Android)

- Open the deployed HTTPS URL; install from Chrome and verify the icon, splash and standalone launch.
- At 360 px width, verify safe-area spacing, large mic reach, 44 px controls and readable text; repeat at 390 px.
- Grant microphone access, say the exact English, Hindi, Bengali and Tamil requests above, and check the transcript script and language chip.
- Deny microphone access and confirm typed mode remains available. Enable airplane mode and confirm reset, local mock data and typed demo still work.
- Interrupt a spoken reply with the mic; verify the old audio stops and the new reply starts without overlap.
- Complete a UPI approval, a decline/retry, card OTP success and a net-banking selection. Confirm the eight-minute timer and that no sensitive values appear in logs.
- Verify ticket PNR, receipt download, history reload, alert persistence and simulated delay response.
- Record end-of-utterance latency, cached speech latency, Lighthouse mobile scores, install behavior and any script/font clipping. Browser automation does not count as this physical-device check.
