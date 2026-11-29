export type Language = 'en' | 'hi' | 'bn' | 'ta' | 'te';

export const locale: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
  ta: 'ta-IN',
  te: 'te-IN'
};

export const examplePhrases: Record<Language, [string, string, string]> = {
  hi: [
    'कोलकाता से दिल्ली ट्रेन बुक करो',
    'मेरी ट्रेन लेट है क्या?',
    'बुकिंग खुलने पर याद दिलाओ'
  ],
  bn: [
    'কলকাতা থেকে দিল্লির ট্রেন বুক করো',
    'আমার ট্রেন কি লেট?',
    'বুকিং খুললে মনে করিয়ে দাও'
  ],
  ta: [
    'கொல்கத்தாவிலிருந்து டெல்லிக்கு ரயில் புக் செய்',
    'என் ரயில் தாமதமா?',
    'புக்கிங் திறந்ததும் நினைவூட்டு'
  ],
  te: [
    'సికింద్రాబాద్ నుండి ఢిల్లీ రైలు బుక్ చేయండి',
    'నా రైలు ఆలస్యంగా ఉందా?',
    'బుకింగ్ తెరిచినప్పుడు గుర్తు చేయండి'
  ],
  en: [
    'Book a train from Kolkata to Delhi',
    'Is my train late?',
    'Remind me when booking opens'
  ]
};

// Spoken text written separately with natural contractions and conversational touches (<20 words)
export const spokenPrompts: Record<Language, Record<string, string | string[]>> = {
  en: {
    recoveryPromptAlt: "I'm still with you. Try a nearby date, class, or travel mode.",
    turnUnavailable: 'The connection stopped responding. Please reconnect before continuing.',
    replyAgain: 'I’m here to help. Say that once more, or tap one of the choices.',
    emptyNoRoute: 'I don’t have direct {mode} from {source} to {destination} in this demo. Try another route or travel mode.',
    emptyClass: 'That class isn’t listed for {mode} from {source} to {destination}. Try another class or travel mode.',
    emptySoldOut: 'No {class} seats from {source} to {destination} on {date}. Try another date or class.',
    emptyWindow: 'Train booking for {date} isn’t open yet. Try a later date or set an alert.',
    recoveryPrompt: 'Try a nearby date, another class, or switch between trains and flights.',
    greeting: "Namaste! I'm VoiceYatra. I can book trains, flights, or check delays. Where shall we go?",
    askBookingType: 'Would you like to book a train ticket or a flight ticket?',
    askPassengerCount: 'How many passengers will be travelling?',
    askClassTrain: 'Would you prefer Sleeper or AC class?',
    askClassFlight: 'Would you prefer Economy or Business class?',
    datePast: 'That date has already passed. Which upcoming date would you like to travel?',
    optionsFound: 'I found {count} suitable options. First is {train} departing at {time}, fare {fare} rupees. Shall I select this?',
    passengerProgress: "Let's enter details for passenger {current} of {total}. What is their full name?",
    summaryMulti: 'Booking summary: {source} to {destination} on {date}. {passengers} passenger(s) in {train} {class}. Total fare {fare} rupees. Proceed to payment?',
    paymentPrompt: 'Total fare is {fare} rupees. Would you like to pay now via UPI or card?',
    paymentSuccess: 'Payment of {fare} rupees verified! Your ticket is booked. PNR is {pnr}.',
    paymentFailed: 'Payment could not be completed. Would you like to try again or cancel?',
    correctionConfirm: 'Understood, updated your {field} to {value}. Continuing your booking.',
    route: 'Sure, {source} to {destination} on {date}. Correct?',
    askSource: 'Got it. Where are you starting from?',
    askDestination: 'Understood. Where would you like to go?',
    askDate: 'Sure. Which date would you like to travel?',
    askConfirmRoute: '{source} to {destination} on {date}. Is that right?',
    availability: 'Found three trains. Shall I read them out?',
    notOpen: 'Booking opens {date}. Should I set a reminder?',
    alertDone: "Done! I'll remind you an hour before booking opens.",
    chooseTrain: 'Which train would you prefer?',
    trainConfirm: '{train}, {class}, leaves at {time}. Sounds good?',
    askName: "Sure. What is the passenger's name?",
    spell: 'I heard {letters}. Is that correct?',
    spellAgain: 'Sorry about that. Please spell the name letter by letter.',
    askAge: "Got it. What is the passenger's age?",
    confirmAge: 'Age {age}. Correct?',
    askGender: "And what is the passenger's gender?",
    confirmGender: '{gender}. Right?',
    summary: 'Okay, {source} to {destination}, {train} {class}. {name}, age {age}. Fare {fare} rupees. Say confirm to book.',
    confirmRisk: 'Please say confirm to book, or say change to edit.',
    booked: 'Great! Your ticket is booked. PNR is {pnr}.',
    delay: 'Ek minute... {train} is running {delay} minutes late. New departure {time}, platform {platform}.',
    flight: 'Cheapest flight is {airline} at {time} for {fare} rupees. Want to book it?',
    cancelAsk: 'Cancel this booking? Please say yes or no.',
    cancelled: 'Okay, cancelled that step.',
    repeat: 'I said: {last}',
    help: 'I can book trains and flights and check delays. Which one would you like?',
    didNotHear: [
      "Sorry, I couldn't hear you clearly. Could you say that again?",
      "Pardon me, it's a bit noisy. Please say that once more.",
      'I missed that. Could you repeat, please?'
    ],
    noMatch: [
      "I didn't quite catch that. Could you say it another way?",
      'Could you rephrase that? Happy to help.',
      'Sorry, please tell me your starting station or query.'
    ],
    languageAsk: 'Shall I continue in {language}?',
    sttFallback: 'Voice recognition is unavailable right now. You can type below.',
    wrongDate: 'Sorry about that. Which date would you like?',
    acknowledgement: ['Got it.', 'Okay.', 'Sure.', 'One moment.']
  },

  hi: {
    recoveryPromptAlt: 'मैं यहीं हूँ। पास की तारीख, दूसरी क्लास या यात्रा का साधन चुनें।',
    turnUnavailable: 'कनेक्शन से जवाब नहीं आया। आगे बढ़ने से पहले फिर से जुड़ें।',
    replyAgain: 'मैं मदद के लिए यहीं हूँ। फिर से कहें या कोई विकल्प दबाएँ।',
    emptyNoRoute: 'इस डेमो में {source} से {destination} तक सीधी {mode} नहीं है। दूसरा रास्ता या यात्रा का साधन चुनें।',
    emptyClass: '{source} से {destination} की {mode} में यह क्लास नहीं है। दूसरी क्लास या साधन चुनें।',
    emptySoldOut: '{date} को {source} से {destination} तक {class} सीटें नहीं हैं। दूसरी तारीख या क्लास चुनें।',
    emptyWindow: '{date} की ट्रेन बुकिंग अभी नहीं खुली है। बाद की तारीख चुनें या अलर्ट लगाएँ।',
    recoveryPrompt: 'पास की तारीख, दूसरी क्लास या ट्रेन और फ्लाइट में से चुनें।',
    greeting: 'नमस्ते! मैं वॉइस यात्रा हूँ। ट्रेन, फ्लाइट बुक कर सकता हूँ। कहाँ चलेंगे?',
    askBookingType: 'क्या आप ट्रेन टिकट बुक करना चाहते हैं या फ्लाइट टिकट?',
    askPassengerCount: 'कितने यात्री यात्रा करेंगे?',
    askClassTrain: 'आप स्लीपर क्लास पसंद करेंगे या एसी क्लास?',
    askClassFlight: 'आप इकोनॉमी क्लास पसंद करेंगे या बिज़नेस क्लास?',
    datePast: 'वह तारीख बीत चुकी है। आप आने वाली किस तारीख को यात्रा करना चाहेंगे?',
    optionsFound: 'मुझे {count} विकल्प मिले हैं। पहली {train} {time} बजे है, किराया {fare} रुपये। क्या इसे चुनें?',
    passengerProgress: 'यात्री {current} (कुल {total}) का विवरण दर्ज करते हैं। उनका पूरा नाम क्या है?',
    summaryMulti: 'बुकिंग विवरण: {source} से {destination}, {date}। {passengers} यात्री, {train} {class}। कुल किराया {fare} रुपये। क्या भुगतान करें?',
    paymentPrompt: 'कुल किराया {fare} रुपये है। क्या आप अभी यूपीआई या कार्ड से भुगतान करना चाहते हैं?',
    paymentSuccess: 'रुपये {fare} का भुगतान सफल रहा! आपकी टिकट बुक हो गई है। पीएनआर है {pnr}।',
    paymentFailed: 'भुगतान पूरा नहीं हो सका। क्या दोबारा प्रयास करेंगे या रद्द करें?',
    correctionConfirm: 'समझ गया, आपका {field} बदलकर {value} कर दिया है। बुकिंग जारी रखते हैं।',
    route: 'हाँ, {source} से {destination}, {date}। सही है ना?',
    askSource: 'ठीक है। आप कहाँ से यात्रा शुरू करेंगे?',
    askDestination: 'समझा। आप कहाँ जाना चाहते हैं?',
    askDate: 'हाँ। आप किस तारीख़ को चलेंगे?',
    askConfirmRoute: '{source} से {destination}, {date}। क्या यह सही है?',
    availability: 'तीन ट्रेन विकल्प मिले हैं। क्या पढ़कर सुनाऊँ?',
    notOpen: 'बुकिंग {date} को खुलेगी। क्या याद दिला दूँ?',
    alertDone: 'बिल्कुल! बुकिंग खुलने से एक घंटे पहले याद दिला दूँगा।',
    chooseTrain: 'आप कौन सी ट्रेन लेना चाहेंगे?',
    trainConfirm: '{train}, {class}, प्रस्थान {time}। ठीक है?',
    askName: 'हाँ। यात्री का नाम बताइए?',
    spell: 'मैंने {letters} सुना। सही है ना?',
    spellAgain: 'माफ़ कीजिए। कृपया अपना नाम एक-एक अक्षर करके बोलें।',
    askAge: 'समझ गया। यात्री की उम्र क्या है?',
    confirmAge: 'उम्र {age} साल। सही है?',
    askGender: 'और यात्री का लिंग क्या है?',
    confirmGender: '{gender}। सही है ना?',
    summary: 'ठीक है, {source} से {destination}, {train} {class}। {name}, उम्र {age}। किराया {fare} रुपये। बुक करने के लिए पुष्टि कहें।',
    confirmRisk: 'बुक करने के लिए पुष्टि कहें, या बदलने के लिए बदलें कहें।',
    booked: 'बधाई हो! आपकी यात्रा बुक हो गई। पीएनआर है {pnr}।',
    delay: 'एक मिनट... {train} {delay} मिनट देर से चल रही है। नया समय {time}, प्लेटफ़ॉर्म {platform}।',
    flight: 'सबसे सस्ती उड़ान {airline} की {time} बजे {fare} रुपये में है। क्या बुक करें?',
    cancelAsk: 'क्या यह यात्रा रद्द करें? हाँ या नहीं कहें।',
    cancelled: 'ठीक है, यह कदम रद्द कर दिया।',
    repeat: 'मैंने कहा: {last}',
    help: 'मैं ट्रेन, फ्लाइट बुक कर सकता हूँ और देरी बता सकता हूँ। क्या करना चाहेंगे?',
    didNotHear: [
      'माफ़ कीजिए, आवाज़ साफ़ नहीं आई। क्या फिर से कहेंगे?',
      'सुन नहीं पाया। कृपया एक बार फिर बोलिए।',
      'माफ़ी चाहता हूँ, समझ नहीं आया। दोबारा बताएँगे?'
    ],
    noMatch: [
      'मुझे यह समझ नहीं आया। दूसरे तरीके से कहेंगे?',
      'माफ़ कीजिए, फिर से बताइए कहाँ से कहाँ जाना है?',
      'कृपया अपना जवाब थोड़े अलग शब्दों में बोलें।'
    ],
    languageAsk: 'क्या मैं हिंदी में जारी रखूँ?',
    sttFallback: 'आवाज़ पहचान उपलब्ध नहीं है। नीचे लिख सकते हैं।',
    wrongDate: 'माफ़ कीजिए। कौन सी तारीख़?',
    acknowledgement: ['ठीक है।', 'हाँ जी।', 'बिल्कुल।', 'एक पल।']
  },

  bn: {
    recoveryPromptAlt: 'আমি শুনছি। কাছের তারিখ, অন্য ক্লাস বা যাতায়াত বেছে নিন।',
    turnUnavailable: 'সংযোগ থেকে উত্তর আসেনি। এগোনোর আগে আবার সংযোগ করুন।',
    replyAgain: 'আমি সাহায্য করতে আছি। আবার বলুন বা একটি বিকল্প চাপুন।',
    emptyNoRoute: 'এই ডেমোতে {source} থেকে {destination} সরাসরি {mode} নেই। অন্য পথ বা যাতায়াত বেছে নিন।',
    emptyClass: '{source} থেকে {destination} {mode}-এ এই ক্লাস নেই। অন্য ক্লাস বা যাতায়াত বেছে নিন।',
    emptySoldOut: '{date} তারিখে {source} থেকে {destination} {class} আসন নেই। অন্য তারিখ বা ক্লাস দেখুন।',
    emptyWindow: '{date} তারিখের ট্রেন বুকিং এখনও খোলেনি। পরের তারিখ নিন বা অ্যালার্ট দিন।',
    recoveryPrompt: 'কাছের তারিখ, অন্য ক্লাস, বা ট্রেন-বিমানের মধ্যে বেছে নিন।',
    greeting: 'নমস্কার! আমি ভয়েসযাত্রা। ট্রেন ও ফ্লাইট বুক করতে পারি। কোথায় যেতে চান?',
    askBookingType: 'আপনি কি ট্রেনের টিকিট বুক করতে চান নাকি বিমানের?',
    askPassengerCount: 'কতজন যাত্রী ভ্রমণ করবেন?',
    askClassTrain: 'আপনি কি স্লিপার নাকি এসি ক্লাস পছন্দ করবেন?',
    askClassFlight: 'আপনি কি ইকোনমি নাকি বিজনেস ক্লাস পছন্দ করবেন?',
    datePast: 'সেই তারিখটি পেরিয়ে গেছে। আপনি সামনের কোন তারিখে ভ্রমণ করতে চান?',
    optionsFound: 'আমি {count}টি অপশন পেয়েছি। প্রথমটি {train}, সময় {time}, ভাড়া {fare} টাকা। এটি কি বাছব?',
    passengerProgress: 'যাত্রী {current} (মোট {total})-এর বিবরণ নিচ্ছি। তাঁর পুরো নাম কি?',
    summaryMulti: 'বুকিং বিবরণ: {source} থেকে {destination}, {date}। {passengers} জন যাত্রী, {train} {class}। মোট ভাড়া {fare} টাকা। পেমেন্ট করবেন?',
    paymentPrompt: 'মোট ভাড়া {fare} টাকা। আপনি কি এখনই ইউপিআই বা কার্ড দিয়ে পেমেন্ট করতে চান?',
    paymentSuccess: '{fare} টাকা পেমেন্ট সফল হয়েছে! আপনার টিকিট বুক হয়ে গেছে। পিএনআর হল {pnr}।',
    paymentFailed: 'পেমেন্ট সম্পন্ন করা যায়নি। আপনি কি আবার চেষ্টা করবেন নাকি বাতিল করবেন?',
    correctionConfirm: 'বুঝতে পেরেছি, আপনার {field} পরিবর্তন করে {value} করা হয়েছে।',
    route: 'হ্যাঁ, {source} থেকে {destination}, {date}। ঠিক তো?',
    askSource: 'ঠিক আছে। কোথা থেকে যাত্রা শুরু করবেন?',
    askDestination: 'বুঝেছি। কোথায় যেতে চান?',
    askDate: 'নিশ্চয়ই। কোন তারিখে যেতে চান?',
    askConfirmRoute: '{source} থেকে {destination}, {date}। ঠিক আছে?',
    availability: 'তিনটি ট্রেন পেয়েছি। পড়ে শোনাব কি?',
    notOpen: 'বুকিং {date} তারিখে খুলবে। মনে করিয়ে দেব?',
    alertDone: 'ঠিক আছে! বুকিং খোলার এক ঘণ্টা আগে মনে করিয়ে দেব।',
    chooseTrain: 'কোন ট্রেনটি নিতে চান?',
    trainConfirm: '{train}, {class}, ছাড়বে {time}। চলবে?',
    askName: 'হ্যাঁ। যাত্রীর নাম কী?',
    spell: 'আমি {letters} শুনেছি। ঠিক তো?',
    spellAgain: 'দুঃখিত। দয়া করে নামটি অক্ষরে অক্ষরে বলুন।',
    askAge: 'ঠিক আছে। যাত্রীর বয়স কত?',
    confirmAge: 'বয়স {age}। ঠিক তো?',
    askGender: 'যাত্রীর লিঙ্গ কী?',
    confirmGender: '{gender}। ঠিক?',
    summary: 'ঠিক আছে, {source} থেকে {destination}, {train} {class}। {name}, বয়স {age}। ভাড়া {fare} টাকা। বুক করতে নিশ্চিত বলুন।',
    confirmRisk: 'বুক করতে নিশ্চিত বলুন, বা বদলাতে পরিবর্তন বলুন।',
    booked: 'অভিনন্দন! আপনার যাত্রা বুক হয়েছে। পিএনআর {pnr}।',
    delay: 'একটু দেখছি... {train} {delay} মিনিট দেরিতে চলছে। নতুন সময় {time}, প্ল্যাটফর্ম {platform}।',
    flight: 'সবচেয়ে সস্তা ফ্লাইট {airline}, {time}টায় {fare} টাকা। বুক করবেন?',
    cancelAsk: 'এই যাত্রা বাতিল করবেন? হ্যাঁ বা না বলুন।',
    cancelled: 'ঠিক আছে, এই ধাপটি বাতিল করলাম।',
    repeat: 'আমি বলেছিলাম: {last}',
    help: 'আমি ট্রেন ও বিমান বুকিং এবং দেরির খবর দিতে পারি। কী করতে চান?',
    didNotHear: [
      'দুঃখিত, ঠিকমতো শুনতে পাইনি। আরেকবার বলবেন?',
      'শুনতে ভুল হয়েছে। দয়া করে আবার বলুন।',
      'ক্ষমা করবেন, বুঝতে পারিনি। আরেকবার বলুন তো?'
    ],
    noMatch: [
      'বুঝতে পারিনি। একটু অন্যভাবে বলবেন?',
      'দুঃখিত, কোথা থেকে কোথায় যাবেন আরেকবার বলুন?',
      'দয়া করে বাক্যটি সহজ করে বলুন।'
    ],
    languageAsk: 'আমি কি বাংলায় চালিয়ে যাব?',
    sttFallback: 'ভয়েস শনাক্ত করা যাচ্ছে না। নিচে লিখুন।',
    wrongDate: 'দুঃখিত। কোন তারিখে যেতে চান?',
    acknowledgement: ['ঠিক আছে।', 'নিশ্চয়ই।', 'একটু অপেক্ষা।']
  },

  ta: {
    recoveryPromptAlt: 'நான் கேட்கிறேன். அருகிலுள்ள தேதி, வேறு வகுப்பு அல்லது பயணத்தைத் தேர்ந்தெடுங்கள்.',
    turnUnavailable: 'இணைப்பிலிருந்து பதில் வரவில்லை. தொடர்வதற்கு முன் மீண்டும் இணையுங்கள்.',
    replyAgain: 'உதவ நான் இருக்கிறேன். மீண்டும் சொல்லுங்கள் அல்லது ஒரு விருப்பத்தைத் தேர்ந்தெடுங்கள்.',
    emptyNoRoute: 'இந்த டெமோவில் {source} முதல் {destination} வரை நேரடி {mode} இல்லை. வேறு வழி அல்லது பயணத்தைத் தேர்ந்தெடுங்கள்.',
    emptyClass: '{source} முதல் {destination} {mode}-இல் இந்த வகுப்பு இல்லை. வேறு வகுப்பு அல்லது பயணத்தைத் தேர்ந்தெடுங்கள்.',
    emptySoldOut: '{date} அன்று {source} முதல் {destination} வரை {class} இருக்கைகள் இல்லை. வேறு தேதி அல்லது வகுப்பைத் தேர்ந்தெடுங்கள்.',
    emptyWindow: '{date}க்கான ரயில் முன்பதிவு இன்னும் திறக்கவில்லை. பின்னர் தேதியைத் தேர்ந்தெடுக்கவும் அல்லது நினைவூட்டலை அமைக்கவும்.',
    recoveryPrompt: 'அருகிலுள்ள தேதி, வேறு வகுப்பு, அல்லது ரயில்/விமானத்தைத் தேர்ந்தெடுங்கள்.',
    greeting: 'வணக்கம்! நான் வாய்ஸ்யாத்ரா. ரயில், விமானம் முன்பதிவு செய்ய உதவவா? எங்கே செல்லலாம்?',
    askBookingType: 'ரயில் டிக்கெட் புக் செய்ய விரும்புகிறீர்களா அல்லது விமான டிக்கெட்டா?',
    askPassengerCount: 'எத்தனை பயணிகள் பயணம் செய்வார்கள்?',
    askClassTrain: 'ஸ்லீப்பர் வகுப்பை விரும்புகிறீர்களா அல்லது ஏசி வகுப்பா?',
    askClassFlight: 'எகானமி வகுப்பை விரும்புகிறீர்களா அல்லது பிசினஸ் வகுப்பா?',
    datePast: 'அந்த தேதி முடிந்துவிட்டது. இனிவரும் எந்த தேதியில் பயணம் செய்ய விரும்புகிறீர்கள்?',
    optionsFound: 'நான் {count} விருப்பங்களைக் கண்டறிந்தேன். முதலாவது {train} {time} மணிக்கு, கட்டணம் {fare} ரூபாய். இதை தேர்ந்தெடுக்கவா?',
    passengerProgress: 'பயணி {current}/{total} விவரங்களை உள்ளிடுவோம். அவர்களின் முழு பெயர் என்ன?',
    summaryMulti: 'முன்பதிவு சுருக்கம்: {source} முதல் {destination}, {date}. {passengers} பயணிகள், {train} {class}. மொத்த கட்டணம் {fare} ரூபாய். பணம் செலுத்தலாமா?',
    paymentPrompt: 'மொத்த கட்டணம் {fare} ரூபாய். இப்போது UPI அல்லது கார்டு மூலம் செலுத்த விரும்புகிறீர்களா?',
    paymentSuccess: '{fare} ரூபாய் கட்டணம் வெற்றிகரமாக செலுத்தப்பட்டது! உங்கள் டிக்கெட் புக் செய்யப்பட்டது. PNR எண் {pnr}.',
    paymentFailed: 'பணம் செலுத்த முடியவில்லை. மீண்டும் முயற்சிக்கவா அல்லது ரத்து செய்யவா?',
    correctionConfirm: 'புரிந்தது, உங்கள் {field} {value} என மாற்றப்பட்டது.',
    route: 'சரி, {source} முதல் {destination}, {date}. சரியா?',
    askSource: 'சரி. எங்கிருந்து புறப்படுகிறீர்கள்?',
    askDestination: 'புரிந்தது. எங்கே செல்ல வேண்டும்?',
    askDate: 'சரி. எந்தத் தேதியில் பயணம்?',
    askConfirmRoute: '{source} முதல் {destination}, {date}. இது சரியா?',
    availability: 'மூன்று ரயில்கள் உள்ளன. படித்துச் சொல்லவா?',
    notOpen: 'முன்பதிவு {date} அன்று தொடங்கும். நினைவூட்டவா?',
    alertDone: 'சரி! முன்பதிவு தொடங்குவதற்கு ஒரு மணி நேரம் முன் நினைவூட்டுகிறேன்.',
    chooseTrain: 'எந்த ரயிலைத் தேர்வு செய்கிறீர்கள்?',
    trainConfirm: '{train}, {class}, புறப்படும் நேரம் {time}. சரியா?',
    askName: 'சரி. பயணியின் பெயர் என்ன?',
    spell: '{letters} என்று கேட்டேன். சரியா?',
    spellAgain: 'மன்னிக்கவும். பெயரை எழுத்து எழுத்தாகச் சொல்லுங்கள்.',
    askAge: 'சரி. பயணியின் வயது என்ன?',
    confirmAge: 'வயது {age}. சரியா?',
    askGender: 'பயணியின் பாலினம் என்ன?',
    confirmGender: '{gender}. சரியா?',
    summary: 'சரி, {source} முதல் {destination}, {train} {class}. {name}, வயது {age}. கட்டணம் {fare} ரூபாய். முன்பதிவு செய்ய உறுதி சொல்லுங்கள்.',
    confirmRisk: 'முன்பதிவு செய்ய உறுதி சொல்லுங்கள், மாற்ற மாற்று சொல்லுங்கள்.',
    booked: 'அருமை! டிக்கெட் முன்பதிவு முடிந்தது. உங்கள் PNR {pnr}.',
    delay: 'ஒரு நிமிடம்... {train} {delay} நிமிடம் தாமதம். புதிய நேரம் {time}, நடைமேடை {platform}.',
    flight: 'குறைந்த கட்டண விமானம் {airline}, {time} மணிக்கு {fare} ரூபாய். புக் செய்யவா?',
    cancelAsk: 'இந்தப் பயணத்தை ரத்து செய்யவா? ஆம் அல்லது இல்லை சொல்லுங்கள்.',
    cancelled: 'சரி, இந்தப் படியை ரத்து செய்தேன்.',
    repeat: 'நான் சொன்னது: {last}',
    help: 'ரயில், விமானம் முன்பதிவு செய்யவும் தாமதம் அறியவும் உதவுவேன். என்ன வேண்டும்?',
    didNotHear: [
      'மன்னிக்கவும், சரியாகக் கேட்கவில்லை. மீண்டும் சொல்வீர்களா?',
      'கேட்க முடியவில்லை. தயவுசெய்து மீண்டும் சொல்லுங்கள்.',
      'மன்னிக்கவும், புரியவில்லை. இன்னொரு முறை சொல்ல முடியுமா?'
    ],
    noMatch: [
      'புரியவில்லை. வேறு விதமாகச் சொல்லுங்கள்.',
      'மன்னிக்கவும், எங்கிருந்து எங்கு செல்ல வேண்டும் என்று மீண்டும் சொல்லுங்கள்.',
      'தயவுசெய்து சுருக்கமாகச் சொல்லுங்கள்.'
    ],
    languageAsk: 'தமிழில் தொடரலாமா?',
    sttFallback: 'குரல் அறிதல் கிடைக்கவில்லை. கீழே தட்டச்சு செய்யுங்கள்.',
    wrongDate: 'மன்னிக்கவும். எந்தத் தேதி?',
    acknowledgement: ['சரி.', 'புரிந்தது.', 'ஒரு நிமிடம்.']
  },

  te: {
    recoveryPromptAlt: 'నేను వింటున్నాను. దగ్గరి తేదీ, మరో తరగతి లేదా ప్రయాణాన్ని ఎంచుకోండి.',
    replyAgain: 'సహాయం చేయడానికి ఉన్నాను. మళ్లీ చెప్పండి లేదా ఒక ఎంపికను నొక్కండి.',
    emptyNoRoute: 'ఈ డెమోలో {source} నుంచి {destination} వరకు నేరుగా {mode} లేదు. మరో మార్గం లేదా ప్రయాణాన్ని ఎంచుకోండి.',
    emptyClass: '{source} నుంచి {destination} {mode}లో ఈ తరగతి లేదు. మరో తరగతి లేదా ప్రయాణాన్ని ఎంచుకోండి.',
    emptySoldOut: '{date}న {source} నుంచి {destination} వరకు {class} సీట్లు లేవు. మరో తేదీ లేదా తరగతిని ఎంచుకోండి.',
    emptyWindow: '{date}కి రైలు బుకింగ్ ఇంకా ప్రారంభం కాలేదు. తర్వాతి తేదీ ఎంచుకోండి లేదా అలర్ట్ పెట్టండి.',
    recoveryPrompt: 'దగ్గరి తేదీ, మరో తరగతి, లేదా రైలు/విమానాన్ని ఎంచుకోండి.',
    greeting: 'నమస్కారం! నేను వాయిస్ యాత్రను. రైలు లేదా విమాన టికెట్లు బుక్ చేయగలను. ఎక్కడికి వెళ్లాలి?',
    askBookingType: 'మీరు రైలు టికెట్ బుక్ చేయాలనుకుంటున్నారా లేదా విమాన టికెట్ బుక్ చేయాలనుకుంటున్నారా?',
    askPassengerCount: 'ఎంతమంది ప్రయాణికులు ప్రయాణిస్తారు?',
    askClassTrain: 'మీరు స్లీపర్ క్లాస్ ఇష్టపడతారా లేదా ఏసీ క్లాస్ ఇష్టపడతారా?',
    askClassFlight: 'మీరు ఎకానమీ క్లాస్ ఇష్టపడతారా లేదా బిజినెస్ క్లాస్ ఇష్టపడతారా?',
    datePast: 'ఆ తేదీ ఇప్పటికే గడిచిపోయింది. రాబోయే ఏ తేదీన ప్రయాణించాలనుకుంటున్నారు?',
    optionsFound: 'నాకు {count} ఎంపికలు దొరికాయి. మొదటిది {train} {time} కి, ఛార్జీ {fare} రూపాయలు. దీన్ని ఎంచుకోవాలా?',
    passengerProgress: 'ప్రయాణికుడు {current}/{total} వివరాలు నమోదు చేద్దాం. వారి పూర్తి పేరు ఏమిటి?',
    summaryMulti: 'బుకింగ్ వివరాలు: {source} నుండి {destination}, {date}. {passengers} ప్రయాణికులు, {train} {class}. మొత్తం ఛార్జీ {fare} రూపాయలు. చెల్లింపు చేయమంటారా?',
    paymentPrompt: 'మొత్తం ఛార్జీ {fare} రూపాయలు. మీరు ఇప్పుడు UPI లేదా కార్డు ద్వారా చెల్లించాలనుకుంటున్నారా?',
    paymentSuccess: '{fare} రూపాయల చెల్లింపు పూర్తయింది! మీ టికెట్ బుక్ అయింది. PNR నంబర్ {pnr}.',
    paymentFailed: 'చెల్లింపు పూర్తి కాలేదు. మళ్ళీ ప్రయత్నించాలా లేదా రద్దు చేయాలా?',
    correctionConfirm: 'అర్థమైంది, మీ {field} {value} గా మార్చబడింది.',
    route: 'సరే, {source} నుండి {destination}, {date}. సరియైనదేనా?',
    askSource: 'సరే. మీరు ఎక్కడి నుండి బయలుదేరాలనుకుంటున్నారు?',
    askDestination: 'అర్థమైంది. మీరు ఎక్కడికి వెళ్లాలి?',
    askDate: 'సరే. మీరు ఏ తేదీన ప్రయాణించాలనుకుంటున్నారు?',
    askConfirmRoute: '{source} నుండి {destination}, {date}. ఇది సరైనదేనా?',
    availability: 'మూడు రైళ్లు అందుబాటులో ఉన్నాయి. చదివి వినిపించమంటారా?',
    notOpen: 'బుకింగ్ {date} తేదీన తెరుచుకుంటుంది. గుర్తు చేయమంటారా?',
    alertDone: 'సరే! బుకింగ్ తెరవడానికి ఒక గంట ముందు మీకు గుర్తు చేస్తాను.',
    chooseTrain: 'మీరు ఏ రైలును ఎంచుకుంటారు?',
    trainConfirm: '{train}, {class}, బయలుదేరే సమయం {time}. సరేనా?',
    askName: 'సరే. ప్రయాణికుడి పేరు ఏమిటి?',
    spell: 'నేను {letters} అని విన్నాను. సరియైనదేనా?',
    spellAgain: 'క్షమించండి. దయచేసి పేరును అక్షరం అక్షరంగా చెప్పండి.',
    askAge: 'సరే. ప్రయాణికుడి వయస్సు ఎంత?',
    confirmAge: 'వయస్సు {age}. సరియైనదేనా?',
    askGender: 'ప్రయాణికుడి లింగం ఏమిటి?',
    confirmGender: '{gender}. సరియైనదేనా?',
    summary: 'సరే, {source} నుండి {destination}, {train} {class}. {name}, వయస్సు {age}. ఛార్జీ {fare} రూపాయలు. బుక్ చేయడానికి ధృవీకరించండి అని చెప్పండి.',
    confirmRisk: 'బుక్ చేయడానికి ధృవీకరించండి అని చెప్పండి, మార్చడానికి మార్చు అని చెప్పండి.',
    booked: 'అభినందనలు! మీ ప్రయాణం బుక్ అయింది. PNR నంబర్ {pnr}.',
    delay: 'ఒక నిమిషం... {train} {delay} నిమిషాలు ఆలస్యంగా నడుస్తోంది. కొత్త సమయం {time}, ప్లాట్‌ఫారమ్ {platform}.',
    flight: 'అత్యల్ప ఛార్జీ విమానం {airline}, {time} గంటలకు {fare} రూపాయలు. బుక్ చేయమంటారా?',
    cancelAsk: 'ఈ ప్రయాణాన్ని రద్దు చేయాలా? అవును లేదా కాదు అని చెప్పండి.',
    cancelled: 'సరే, ఆ దశను రద్దు చేశాను.',
    repeat: 'నేను చెప్పింది: {last}',
    help: 'నేను రైళ్లు, విమానాలు బుక్ చేయగలను మరియు ఆలస్యం వివరాలు చెప్పగలను. మీకేం కావాలి?',
    didNotHear: [
      'క్షమించండి, సరిగ్గా వినిపించలేదు. మళ్ళీ చెప్పగలరా?',
      'వినపడలేదు. దయచేసి మళ్ళీ చెప్పండి.',
      'క్షమించండి, అర్థం కాలేదు. ఇంకోసారి చెప్తారా?'
    ],
    noMatch: [
      'అర్థం కాలేదు. వేరే విధంగా చెప్పండి.',
      'క్షమించండి, ఎక్కడి నుండి ఎక్కడికి వెళ్ళాలో మళ్ళీ చెప్పండి.',
      'దయచేసి క్లుప్తంగా చెప్పండి.'
    ],
    languageAsk: 'తెలుగులో కొనసాగించమంటారా?',
    sttFallback: 'వాయిస్ గుర్తింపు అందుబాటులో లేదు. కింద టైప్ చేయండి.',
    wrongDate: 'క్షమించండి. ఏ తేదీన ప్రయాణించాలి?',
    acknowledgement: ['సరే.', 'అర్థమైంది.', 'ఒక క్షణం.']
  }
};

// Short, hand-written alternatives keep common prompts conversational while
// leaving the deterministic controller's on-screen text and decisions intact.
const conversationalVariants: Partial<Record<Language, Record<string, string[]>>> = {
  en: {
    askBookingType: ['Would you like a train or a flight?', 'Are you booking a train or flying?', 'Which would you prefer, train or flight?', 'How would you like to travel: by train or plane?', 'Shall I look for a train or a flight?'],
    askSource: ['Where will you start your journey?', 'Which station or city are you leaving from?', 'Where are you travelling from?', 'What is your starting city?', 'Where will you be setting off from?'],
    askDestination: ['Where would you like to travel to?', 'Which city are you heading to?', 'What is your destination?', 'Where should I look for your trip?', 'Which place would you like to reach?'],
    askDate: ['When would you like to travel?', 'What date should I check?', 'Which day are you planning to leave?', 'When are you thinking of going?', 'What travel date works for you?'],
    askClassTrain: ['Would you like Sleeper or AC?', 'Which train class should I check: Sleeper or AC?', 'Do you prefer Sleeper or an AC class?', 'Should I look for Sleeper or AC seats?', 'Which sounds better, Sleeper or AC?'],
    askClassFlight: ['Would you like Economy or Business?', 'Which cabin do you prefer, Economy or Business?', 'Should I look for Economy or Business?', 'Would Economy or Business suit you?', 'Which cabin should I check, Economy or Business?'],
    askPassengerCount: ['How many people are travelling?', 'How many passengers should I include?', 'How many seats do you need?', 'How many travellers are in your group?', 'How many people should I book for?'],
    askPassengerCategories: ['How many adults, children and infants?', 'Please tell me the number of adults, children and infants.', 'How many adults and children are travelling?', 'What are the adult, child and infant counts?', 'How many travellers in each age group?'],
    askTripType: ['Is this one way or a round trip?', 'Will you return on another date?', 'Are you travelling one way or coming back too?', 'Should I book only the onward trip or a return?', 'Do you need a return journey?'],
    askReturnDate: ['When would you like to return?', 'What date will you come back?', 'Which day should I check for your return?', 'When is your return journey?', 'What is the return travel date?'],
    chooseTrain: ['Which train would you like?', 'Which option should I select?', 'Would you prefer the first, second or third train?', 'Tell me the train name or option number.', 'Which train works for you?'],
    chooseFlight: ['Which flight would you like?', 'Which option should I select?', 'Would you prefer the first, second or third flight?', 'Tell me the airline or option number.', 'Which flight works for you?'],
    askName: ['What is the passenger’s full name?', 'Please tell me the traveller’s name.', 'What name should I enter?', 'May I have the passenger’s full name?', 'Who is travelling? Please say their full name.'],
    askAge: ['How old is the passenger?', 'What is the traveller’s age?', 'Please tell me the passenger’s age.', 'What age should I enter?', 'How many years old is the passenger?'],
    askGender: ['What is the passenger’s gender?', 'Please tell me the traveller’s gender.', 'Which gender should I enter for the passenger?', 'How should I record the passenger’s gender?', 'What gender should I select?']
  },
  hi: {
    askBookingType: ['ट्रेन से जाना है या हवाई जहाज़ से?', 'आप ट्रेन बुक करेंगे या फ्लाइट?', 'ट्रेन चाहिए या फ्लाइट?', 'आप ट्रेन से सफ़र करेंगे या विमान से?', 'ट्रेन देखूँ या फ्लाइट?'],
    askSource: ['आपकी यात्रा कहाँ से शुरू होगी?', 'आप किस शहर या स्टेशन से निकलेंगे?', 'आप कहाँ से चलेंगे?', 'आपका शुरुआती शहर कौन सा है?', 'आप कहाँ से रवाना होंगे?'],
    askDestination: ['आप किस शहर जाना चाहते हैं?', 'आपकी मंज़िल क्या है?', 'कहाँ जाना है?', 'आप कहाँ पहुँचना चाहेंगे?', 'किस शहर के लिए देखूँ?'],
    askDate: ['आप कब जाना चाहेंगे?', 'किस तारीख़ की यात्रा देखूँ?', 'आप किस दिन निकलेंगे?', 'आपकी यात्रा की तारीख़ क्या है?', 'कब का टिकट देखना है?'],
    askClassTrain: ['स्लीपर चाहिए या एसी?', 'ट्रेन में कौन सी क्लास देखूँ, स्लीपर या एसी?', 'आप स्लीपर लेंगे या एसी?', 'स्लीपर सीट देखूँ या एसी?', 'कौन सी क्लास पसंद है, स्लीपर या एसी?'],
    askClassFlight: ['इकोनॉमी चाहिए या बिज़नेस?', 'आप कौन सी कैबिन पसंद करेंगे, इकोनॉमी या बिज़नेस?', 'इकोनॉमी देखूँ या बिज़नेस?', 'फ्लाइट में इकोनॉमी लेंगे या बिज़नेस?', 'कौन सी कैबिन देखूँ, इकोनॉमी या बिज़नेस?'],
    askPassengerCount: ['कितने लोग यात्रा करेंगे?', 'कितने यात्रियों के लिए टिकट देखूँ?', 'आपके साथ कितने यात्री हैं?', 'कितनी सीटें चाहिए?', 'कितने लोगों की बुकिंग करनी है?'],
    askPassengerCategories: ['कितने वयस्क, बच्चे और शिशु हैं?', 'वयस्कों, बच्चों और शिशुओं की संख्या बताइए।', 'कितने बड़े और कितने बच्चे यात्रा करेंगे?', 'हर उम्र के यात्रियों की संख्या क्या है?', 'कितने वयस्क और बच्चे साथ जा रहे हैं?'],
    askTripType: ['एक तरफ़ की यात्रा है या आना-जाना?', 'क्या वापसी की यात्रा भी चाहिए?', 'सिर्फ़ जाना है या लौटना भी है?', 'क्या वापसी का टिकट भी देखूँ?', 'आप एक तरफ़ जाएंगे या वापस भी आएंगे?'],
    askReturnDate: ['आप कब लौटना चाहेंगे?', 'वापसी की तारीख़ क्या होगी?', 'किस दिन की वापसी देखूँ?', 'आपकी लौटने की यात्रा कब है?', 'वापसी के लिए कौन सी तारीख़ ठीक है?'],
    chooseTrain: ['आप कौन सी ट्रेन चुनेंगे?', 'कौन सा विकल्प चुनूँ?', 'पहली, दूसरी या तीसरी ट्रेन पसंद है?', 'ट्रेन का नाम या विकल्प संख्या बताइए।', 'कौन सी ट्रेन आपके लिए ठीक है?'],
    chooseFlight: ['आप कौन सी फ्लाइट चुनेंगे?', 'कौन सा विकल्प चुनूँ?', 'पहली, दूसरी या तीसरी फ्लाइट पसंद है?', 'एयरलाइन या विकल्प संख्या बताइए।', 'कौन सी फ्लाइट आपके लिए ठीक है?'],
    askName: ['यात्री का पूरा नाम क्या है?', 'यात्रा करने वाले का नाम बताइए।', 'कौन सा नाम दर्ज करूँ?', 'यात्री का पूरा नाम बता देंगे?', 'कौन यात्रा करेगा? पूरा नाम बताइए।'],
    askAge: ['यात्री की उम्र कितनी है?', 'यात्रा करने वाले की आयु बताइए।', 'कौन सी उम्र दर्ज करूँ?', 'यात्री कितने साल के हैं?', 'यात्री की उम्र क्या लिखूँ?'],
    askGender: ['यात्री का लिंग क्या है?', 'यात्रा करने वाले का लिंग बताइए।', 'यात्री के लिए कौन सा लिंग दर्ज करूँ?', 'यात्री का लिंग कैसे दर्ज करूँ?', 'कौन सा लिंग चुनूँ?']
  },
  bn: {
    askBookingType: ['ট্রেনে যাবেন, নাকি বিমানে?', 'ট্রেন বুক করবেন, নাকি ফ্লাইট?', 'কোনটি চাই, ট্রেন না বিমান?', 'রেলে যাবেন, নাকি উড়োজাহাজে?', 'ট্রেনের টিকিট দেখব, না ফ্লাইট?'],
    askSource: ['আপনার যাত্রা কোথা থেকে শুরু হবে?', 'কোন শহর বা স্টেশন থেকে রওনা দেবেন?', 'কোথা থেকে যাবেন?', 'আপনি কোন শহর থেকে যাত্রা করবেন?', 'কোথা থেকে রওনা হতে চান?'],
    askDestination: ['কোন শহরে যেতে চান?', 'আপনার গন্তব্য কোথায়?', 'কোথায় যাবেন?', 'কোন শহরে পৌঁছাতে চান?', 'কোথায় যাওয়ার টিকিট দেখব?'],
    askDate: ['কবে যেতে চান?', 'কোন তারিখের যাত্রা দেখব?', 'কোন দিন রওনা দেবেন?', 'যাত্রার তারিখটি কী?', 'কবে রওনা হতে চান?'],
    askClassTrain: ['স্লিপার নাকি এসি চান?', 'ট্রেনে কোন ক্লাস দেখব, স্লিপার না এসি?', 'আপনি স্লিপার নেবেন, না এসি?', 'স্লিপার দেখব, নাকি এসি?', 'কোন ক্লাসে যেতে চান, স্লিপার না এসি?'],
    askClassFlight: ['ইকোনমি নাকি বিজনেস চান?', 'কোন কেবিন পছন্দ, ইকোনমি না বিজনেস?', 'ইকোনমি দেখব, নাকি বিজনেস?', 'ফ্লাইটে ইকোনমি নেবেন, না বিজনেস?', 'কোন কেবিন দেখব, ইকোনমি না বিজনেস?'],
    askPassengerCount: ['কতজন ভ্রমণ করবেন?', 'কতজন যাত্রীর টিকিট দেখব?', 'আপনার সঙ্গে কতজন আছেন?', 'কতটি আসন লাগবে?', 'কতজনের বুকিং করব?'],
    askPassengerCategories: ['কতজন প্রাপ্তবয়স্ক, শিশু ও নবজাতক?', 'প্রাপ্তবয়স্ক, শিশু ও নবজাতকের সংখ্যা বলুন।', 'কতজন বড় আর কতজন শিশু যাবেন?', 'বয়স অনুযায়ী যাত্রীর সংখ্যা কত?', 'কতজন প্রাপ্তবয়স্ক ও শিশু যাচ্ছেন?'],
    askTripType: ['একমুখী যাত্রা, নাকি যাওয়া-আসা?', 'ফেরার যাত্রাও কি লাগবে?', 'শুধু যাবেন, নাকি ফিরেও আসবেন?', 'ফেরার টিকিটও কি দেখব?', 'আপনি একদিকে যাবেন, নাকি ফিরবেনও?'],
    askReturnDate: ['কবে ফিরতে চান?', 'ফেরার তারিখ কী?', 'কোন দিনের ফেরার যাত্রা দেখব?', 'আপনার ফেরার যাত্রা কবে?', 'ফেরার জন্য কোন তারিখ ঠিক?'],
    chooseTrain: ['কোন ট্রেনটি নেবেন?', 'কোন বিকল্পটি বেছে নেব?', 'প্রথম, দ্বিতীয় না তৃতীয় ট্রেনটি চান?', 'ট্রেনের নাম বা বিকল্প নম্বর বলুন।', 'কোন ট্রেনটি আপনার সুবিধা?'],
    chooseFlight: ['কোন ফ্লাইটটি নেবেন?', 'কোন বিকল্পটি বেছে নেব?', 'প্রথম, দ্বিতীয় না তৃতীয় ফ্লাইটটি চান?', 'এয়ারলাইন বা বিকল্প নম্বর বলুন।', 'কোন ফ্লাইটটি আপনার সুবিধা?'],
    askName: ['যাত্রীর পুরো নাম কী?', 'যিনি ভ্রমণ করবেন তাঁর নাম বলুন।', 'কোন নামটি লিখব?', 'যাত্রীর পুরো নাম বলবেন?', 'কে ভ্রমণ করবেন? পুরো নাম বলুন।'],
    askAge: ['যাত্রীর বয়স কত?', 'ভ্রমণকারীর বয়স বলুন।', 'কোন বয়সটি লিখব?', 'যাত্রীর বয়স কত বছর?', 'যাত্রীর বয়স কী লিখব?'],
    askGender: ['যাত্রীর লিঙ্গ কী?', 'ভ্রমণকারীর লিঙ্গ বলুন।', 'যাত্রীর জন্য কোন লিঙ্গটি লিখব?', 'যাত্রীর লিঙ্গ কীভাবে নথিভুক্ত করব?', 'কোন লিঙ্গটি বেছে নেব?']
  },
  ta: {
    askBookingType: ['ரயிலில் செல்லவா, விமானத்தில் செல்லவா?', 'ரயில் பதிவு வேண்டுமா, விமானமா?', 'ரயிலா, விமானமா?', 'ரயிலில் பயணம் செய்யவா, பறந்து செல்லவா?', 'ரயில் டிக்கெட் பார்க்கவா, விமானமா?'],
    askSource: ['உங்கள் பயணம் எங்கிருந்து தொடங்கும்?', 'எந்த நகரம் அல்லது நிலையத்திலிருந்து புறப்படுவீர்கள்?', 'எங்கிருந்து செல்லப் போகிறீர்கள்?', 'எந்த ஊரிலிருந்து பயணம் தொடங்கும்?', 'எங்கிருந்து புறப்படுவீர்கள்?'],
    askDestination: ['எந்த நகரத்திற்குச் செல்ல விரும்புகிறீர்கள்?', 'உங்கள் சேருமிடம் எது?', 'எங்கே செல்ல வேண்டும்?', 'எந்த ஊரை அடைய விரும்புகிறீர்கள்?', 'எந்த நகரத்திற்கான பயணத்தைப் பார்க்கலாம்?'],
    askDate: ['எப்போது பயணம் செய்ய விரும்புகிறீர்கள்?', 'எந்த தேதியைப் பார்க்கலாம்?', 'எந்த நாளில் புறப்படுவீர்கள்?', 'உங்கள் பயணத் தேதி என்ன?', 'எப்போது புறப்பட நினைக்கிறீர்கள்?'],
    askClassTrain: ['ஸ்லீப்பரா, ஏ.சி.யா?', 'ரயிலில் எந்த வகுப்பு பார்க்கலாம், ஸ்லீப்பரா அல்லது ஏ.சி.யா?', 'ஸ்லீப்பர் வேண்டுமா, ஏ.சி. வேண்டுமா?', 'ஸ்லீப்பர் இருக்கையா, ஏ.சி.யா?', 'எந்த வகுப்பு விருப்பம், ஸ்லீப்பரா அல்லது ஏ.சி.யா?'],
    askClassFlight: ['எகானமியா, பிசினஸா?', 'எந்த கேபின் விருப்பம், எகானமியா அல்லது பிசினஸா?', 'எகானமி பார்க்கவா, பிசினஸா?', 'விமானத்தில் எகானமி வேண்டுமா, பிசினஸா?', 'எந்த கேபினைப் பார்க்கலாம், எகானமியா அல்லது பிசினஸா?'],
    askPassengerCount: ['எத்தனை பேர் பயணம் செய்கிறீர்கள்?', 'எத்தனை பயணிகளுக்குப் பார்க்கலாம்?', 'உங்களுடன் எத்தனை பேர் வருகிறார்கள்?', 'எத்தனை இருக்கைகள் வேண்டும்?', 'எத்தனை பேருக்கு பதிவு செய்ய வேண்டும்?'],
    askPassengerCategories: ['எத்தனை பெரியவர்கள், குழந்தைகள், கைக்குழந்தைகள்?', 'பெரியவர்கள், குழந்தைகள், கைக்குழந்தைகளின் எண்ணிக்கையைச் சொல்லுங்கள்.', 'எத்தனை பெரியவர்கள், எத்தனை குழந்தைகள்?', 'வயது வகைப்படி பயணிகள் எத்தனை பேர்?', 'எத்தனை பெரியவர்களும் குழந்தைகளும் வருகிறார்கள்?'],
    askTripType: ['ஒருவழிப் பயணமா அல்லது சென்று திரும்புவதா?', 'திரும்பும் பயணமும் வேண்டுமா?', 'செல்வது மட்டும் தானா, திரும்பவும் வருவீர்களா?', 'திரும்பும் டிக்கெட்டையும் பார்க்கவா?', 'ஒருவழியாகச் செல்வீர்களா, திரும்பியும் வருவீர்களா?'],
    askReturnDate: ['எப்போது திரும்ப விரும்புகிறீர்கள்?', 'திரும்பும் தேதி என்ன?', 'எந்த நாளுக்குத் திரும்பும் பயணத்தைப் பார்க்கலாம்?', 'உங்கள் திரும்பும் பயணம் எப்போது?', 'திரும்ப எந்த தேதி சரியாக இருக்கும்?'],
    chooseTrain: ['எந்த ரயிலைத் தேர்வு செய்கிறீர்கள்?', 'எந்த விருப்பத்தைத் தேர்வு செய்யலாம்?', 'முதல், இரண்டாவது அல்லது மூன்றாவது ரயிலா?', 'ரயில் பெயர் அல்லது விருப்ப எண்ணைச் சொல்லுங்கள்.', 'எந்த ரயில் உங்களுக்கு ஏற்றது?'],
    chooseFlight: ['எந்த விமானத்தைத் தேர்வு செய்கிறீர்கள்?', 'எந்த விருப்பத்தைத் தேர்வு செய்யலாம்?', 'முதல், இரண்டாவது அல்லது மூன்றாவது விமானமா?', 'விமான நிறுவனம் அல்லது விருப்ப எண்ணைச் சொல்லுங்கள்.', 'எந்த விமானம் உங்களுக்கு ஏற்றது?'],
    askName: ['பயணியின் முழுப் பெயர் என்ன?', 'பயணம் செய்பவரின் பெயரைச் சொல்லுங்கள்.', 'எந்தப் பெயரை உள்ளிடலாம்?', 'பயணியின் முழுப் பெயரைச் சொல்ல முடியுமா?', 'யார் பயணம் செய்கிறார்கள்? முழுப் பெயரைச் சொல்லுங்கள்.'],
    askAge: ['பயணியின் வயது என்ன?', 'பயணம் செய்பவரின் வயதைச் சொல்லுங்கள்.', 'எந்த வயதை உள்ளிடலாம்?', 'பயணிக்கு எத்தனை வயது?', 'பயணியின் வயதை எப்படிப் பதிவு செய்யலாம்?'],
    askGender: ['பயணியின் பாலினம் என்ன?', 'பயணம் செய்பவரின் பாலினத்தைச் சொல்லுங்கள்.', 'பயணிக்கு எந்தப் பாலினத்தைப் பதிவு செய்யலாம்?', 'பயணியின் பாலினத்தை எப்படிப் பதிவு செய்யலாம்?', 'எந்தப் பாலினத்தைத் தேர்வு செய்யலாம்?']
  },
  te: {
    askBookingType: ['రైలులో వెళ్లాలా, విమానంలో వెళ్లాలా?', 'రైలు టికెట్ కావాలా, విమానమా?', 'రైలా, విమానమా?'],
    askSource: ['మీ ప్రయాణం ఎక్కడి నుంచి మొదలవుతుంది?', 'ఏ నగరం లేదా స్టేషన్ నుంచి బయలుదేరుతారు?', 'ఎక్కడి నుంచి వెళ్తారు?'],
    askDestination: ['ఏ నగరానికి వెళ్లాలనుకుంటున్నారు?', 'మీ గమ్యం ఎక్కడ?', 'ఎక్కడికి వెళ్లాలి?'],
    askDate: ['ఎప్పుడు ప్రయాణించాలనుకుంటున్నారు?', 'ఏ తేదీ చూడాలి?', 'ఏ రోజు బయలుదేరుతారు?'],
    askClassTrain: ['స్లీపరా, ఏసీనా?', 'రైలులో ఏ క్లాస్ చూడాలి, స్లీపరా లేదా ఏసీనా?', 'స్లీపర్ కావాలా, ఏసీ కావాలా?'],
    askClassFlight: ['ఎకానమీనా, బిజినెస్‌నా?', 'ఏ క్యాబిన్ కావాలి, ఎకానమీనా లేదా బిజినెస్‌నా?', 'ఎకానమీ చూడాలా, బిజినెస్‌నా?']
  }
};

export const prompts: Record<Language, Record<string, string>> = {
  en: {
    welcome: 'Your journey, in your words.',
    valueLine: 'Book trains and check delays by voice, in Hindi, Bengali, Tamil or English.',
    heroBadge: 'INDIA · TRAIN FIRST',
    brand: 'VoiceYatra',
    assistantSub: 'VOICE TRAVEL ASSISTANT',

    statusSarvam: 'Sarvam active',
    statusSarvamTip: 'Using Sarvam AI Saaras v4 STT & Bulbul neural voices',
    statusBrowser: 'Browser voice',
    statusBrowserTip: 'Using local Web Speech API fallback',
    statusOffline: 'Offline demo mode',
    statusOfflineTip: 'Operating in keyless demo mode with simulated responses',
    readyWhenYouAre: 'Ready when you are',

    mockDataBadge: '● MOCK DATA',
    footerSimulated: 'Works with simulated travel data',
    footerMadeFor: 'Made for journeys across India',

    micTapToSpeak: 'Tap to speak',
    micListening: 'Listening…',
    micThinking: 'Thinking…',
    micSpeaking: 'Speaking…',
    trySaying: 'Try saying',

    tickets: 'Tickets',
    noTickets: 'No booked tickets yet',
    ticketsModalTitle: 'Booked Mock Tickets',
    close: 'Close',
    demoMode: 'Demo mode',
    reset: 'Reset demo',
    guided: '60-sec guided demo',
    dark: 'Dark mode',
    light: 'Light mode',
    exportLogs: 'Export conversation log',
    languageName: 'English',

    options: 'Choose an option',
    nextDay: 'next day',
    confirm: 'Confirm and book',
    edit: 'Edit',
    copy: 'Copy PNR',
    share: 'Share ticket',
    copied: 'Copied',
    alerts: 'Reminders',
    type: 'Type or choose a phrase',
    send: 'Send',
    retry: 'Try again',
    fallback: 'Tap a choice or type your answer.',
    hide: 'Hide',
    replay: 'Replay speech',
    bookingOpens: 'Booking opens',
    readyToBook: 'Ready to book?',
    journeyBooked: 'Journey booked',
    mockConfirmation: 'Mock confirmation',
    yourPnr: 'YOUR PNR',

    greeting: 'Namaste! I can book trains and flights and tell you about delays. What would you like?',
    askBookingType: 'Would you like to book a train ticket or a flight ticket?',
    askPassengerCount: 'How many passengers will be travelling?',
    askClassTrain: 'Would you prefer Sleeper or AC class?',
    askClassFlight: 'Would you prefer Economy or Business class?',
    datePast: 'That date has already passed. Which upcoming date would you like to travel?',
    optionsFound: 'I found {count} suitable options for your journey.',
    passengerProgress: "Let's enter details for passenger {current} of {total}.",
    summaryMulti: 'Booking summary: {source} to {destination} on {date}. Total fare {fare} rupees.',
    paymentPrompt: 'Total fare is {fare} rupees. Please confirm payment via UPI or card.',
    paymentSuccess: 'Payment verified! Your ticket is confirmed. PNR: {pnr}.',
    paymentFailed: 'Payment failed. Would you like to retry?',
    paymentDataOnScreen: 'Enter payment details on screen. Never say card or account details aloud.',
    correctionConfirm: 'Updated {field} to {value}.',
    route: '{source} to {destination}, {date}. Correct?',
    askSource: 'Where are you starting from?',
    askDestination: 'Where would you like to go?',
    askDate: 'Which date would you like to travel?',
    askConfirmRoute: '{source} to {destination}, {date}. Is that correct?',
    availability: 'Here are three simulated trains. Shall I read them?',
    notOpen: 'Booking opens {date}. Shall I set a reminder?',
    alertDone: 'Done. I’ll remind you an hour before booking opens.',
    chooseTrain: 'Which train would you like?',
    trainConfirm: '{train}, {class}, departs {time}. Correct?',
    askName: 'Passenger name?',
    spell: 'I heard {letters}. Is that correct?',
    spellAgain: 'Please spell your name, one letter at a time.',
    askAge: 'What is the passenger’s age?',
    confirmAge: 'Age {age}. Correct?',
    askGender: 'What is the passenger’s gender?',
    confirmGender: '{gender}. Correct?',
    summary: '{source} to {destination}, {date}. {train} {class}. {name}, age {age}. Fare {fare} rupees. Say confirm to book.',
    confirmRisk: 'Please say confirm to book, or change to edit.',
    booked: 'Booked. Your PNR is {pnr}.',
    delay: '{train} is running {delay} minutes late. New departure {time}, platform {platform}.',
    flight: 'Cheapest is {airline}, {time}, {fare} rupees. Want it?',
    cancelAsk: 'Cancel this trip? Please say yes or no.',
    cancelled: 'Okay, I cancelled that step.',
    repeat: 'I said: {last}',
    help: 'I can book trains and flights and tell you about delays. Which one?',
    didNotHear: 'I couldn’t hear you. Please say it again.',
    noMatch: 'I couldn’t find that. Please say it another way.',
    languageAsk: 'Shall I continue in {language}?',
    network: 'Network is slow. Trying again.',
    offline: 'Offline demo mode is active.',
    nameCorrection: 'Please spell your name, one letter at a time.',
    sttFallback: 'Voice recognition is unavailable. You can type below.',
    wrongDate: 'Sorry. Which date would you like?',
    fareBadge: 'Demo: simulated travel data'
  },

  hi: {
    welcome: 'आपकी यात्रा, आपकी भाषा में।',
    valueLine: 'हिंदी, बंगाली, तमिल या अंग्रेज़ी में बोलकर ट्रेन बुक करें और देरी जानें।',
    heroBadge: 'भारत · ट्रेन प्रथम',
    brand: 'वॉइस यात्रा',
    assistantSub: 'आवाज़ यात्रा सहायक',

    statusSarvam: 'सर्वम सक्रिय',
    statusSarvamTip: 'सर्वम एआई सारस v4 STT और बुलबुल न्यूरल वॉयस सक्रिय है',
    statusBrowser: 'ब्राउज़र आवाज़',
    statusBrowserTip: 'लोकल वेब स्पीच एपीआई का उपयोग कर रहा है',
    statusOffline: 'ऑफ़लाइन डेमो मोड',
    statusOfflineTip: 'सिम्युलेटेड प्रतिक्रियाओं के साथ की-लेस डेमो मोड',
    readyWhenYouAre: 'आप जब कहें तब तैयार',

    mockDataBadge: '● नकली डेटा',
    footerSimulated: 'सिम्युलेटेड यात्रा डेटा के साथ काम करता है',
    footerMadeFor: 'भारत भर की यात्राओं के लिए निर्मित',

    micTapToSpeak: 'बोलने के लिए दबाएँ',
    micListening: 'सुन रहा हूँ…',
    micThinking: 'सोच रहा हूँ…',
    micSpeaking: 'बोल रहा हूँ…',
    trySaying: 'बोलकर देखें',

    tickets: 'टिकट',
    noTickets: 'अभी कोई बुक किया गया टिकट नहीं है',
    ticketsModalTitle: 'बुक किए गए नकली टिकट',
    close: 'बंद करें',
    demoMode: 'डेमो मोड',
    reset: 'डेमो रीसेट करें',
    guided: '60 सेकंड का गाइडेड डेमो',
    dark: 'डार्क मोड',
    light: 'लाइट मोड',
    exportLogs: 'बातचीत लॉग डाउनलोड करें',
    languageName: 'हिन्दी',

    options: 'विकल्प चुनें',
    nextDay: 'अगले दिन',
    confirm: 'पुष्टि करें और बुक करें',
    edit: 'बदलें',
    copy: 'पीएनआर कॉपी करें',
    share: 'टिकट साझा करें',
    copied: 'कॉपी हो गया',
    alerts: 'याद दिलाना',
    type: 'टाइप करें या एक वाक्य चुनें',
    send: 'भेजें',
    retry: 'फिर से प्रयास करें',
    fallback: 'एक विकल्प चुनें या अपना उत्तर लिखें।',
    hide: 'छिपाएँ',
    replay: 'दोबारा सुनें',
    bookingOpens: 'बुकिंग खुलने का समय',
    readyToBook: 'क्या बुक करने के लिए तैयार हैं?',
    journeyBooked: 'यात्रा बुक हो गई',
    mockConfirmation: 'सिम्युलेटेड पुष्टि',
    yourPnr: 'आपका पीएनआर',

    greeting: 'नमस्ते! मैं ट्रेन और फ्लाइट बुक कर सकता हूँ और देरी बता सकता हूँ। क्या करना चाहेंगे?',
    askBookingType: 'क्या आप ट्रेन टिकट बुक करना चाहते हैं या फ्लाइट टिकट?',
    askPassengerCount: 'कितने यात्री यात्रा करेंगे?',
    askClassTrain: 'आप स्लीपर क्लास पसंद करेंगे या एसी क्लास?',
    askClassFlight: 'आप इकोनॉमी क्लास पसंद करेंगे या बिज़नेस क्लास?',
    datePast: 'वह तारीख बीत चुकी है। कृपया आने वाली तारीख़ बताएँ।',
    optionsFound: 'मुझे आपकी यात्रा के लिए उपयुक्त विकल्प मिले हैं।',
    passengerProgress: 'यात्री {current} का विवरण दर्ज करें।',
    summaryMulti: 'बुकिंग विवरण: {source} से {destination}, {date}। कुल किराया {fare} रुपये।',
    paymentPrompt: 'कुल किराया {fare} रुपये है। यूपीआई या कार्ड से भुगतान करें।',
    paymentSuccess: 'भुगतान सफल रहा! आपकी टिकट बुक हो गई। पीएनआर: {pnr}',
    paymentFailed: 'भुगतान विफल रहा। क्या पुनः प्रयास करेंगे?',
    paymentDataOnScreen: 'भुगतान का विवरण स्क्रीन पर भरें। कार्ड या खाते का विवरण बोलकर न बताएं।',
    correctionConfirm: '{field} बदलकर {value} कर दिया गया है।',
    route: '{source} से {destination}, {date}। सही है ना?',
    askSource: 'आप कहाँ से यात्रा शुरू करेंगे?',
    askDestination: 'आप कहाँ जाना चाहते हैं?',
    askDate: 'आप किस तारीख़ को चलेंगे?',
    askConfirmRoute: '{source} से {destination}, {date}। क्या यह सही है?',
    availability: 'ये तीन ट्रेन विकल्प उपलब्ध हैं। क्या पढ़कर सुनाऊँ?',
    notOpen: 'बुकिंग {date} को खुलेगी। क्या याद दिला दूँ?',
    alertDone: 'हो गया। बुकिंग खुलने से एक घंटे पहले याद दिला दूँगा।',
    chooseTrain: 'आप कौन सी ट्रेन लेना चाहेंगे?',
    trainConfirm: '{train}, {class}, प्रस्थान {time}। ठीक है?',
    askName: 'यात्री का नाम बताइए?',
    spell: 'मैंने {letters} सुना। सही है ना?',
    spellAgain: 'कृपया अपना नाम एक-एक अक्षर करके बोलें।',
    askAge: 'यात्री की उम्र क्या है?',
    confirmAge: 'उम्र {age} साल। सही है?',
    askGender: 'यात्री का लिंग क्या है?',
    confirmGender: '{gender}। सही है ना?',
    summary: '{source} से {destination}, {date}। {train} {class}। {name}, उम्र {age}। किराया {fare} रुपये। बुक करने के लिए पुष्टि कहें।',
    confirmRisk: 'बुक करने के लिए पुष्टि कहें, या बदलने के लिए बदलें कहें।',
    booked: 'आपकी यात्रा बुक हो गई। पीएनआर है {pnr}।',
    delay: '{train} {delay} मिनट देर से चल रही है। नया समय {time}, प्लेटफ़ॉर्म {platform}।',
    flight: 'सबसे सस्ती उड़ान {airline} की {time} बजे {fare} रुपये में है। क्या बुक करें?',
    cancelAsk: 'क्या यह यात्रा रद्द करें? हाँ या नहीं कहें।',
    cancelled: 'ठीक है, यह कदम रद्द कर दिया।',
    repeat: 'मैंने कहा: {last}',
    help: 'मैं ट्रेन, फ्लाइट बुक कर सकता हूँ और देरी बता सकता हूँ। क्या करना चाहेंगे?',
    didNotHear: 'आवाज़ साफ़ नहीं आई। कृपया दोबारा बोलिए।',
    noMatch: 'मुझे समझ नहीं आया। कृपया दूसरे तरीके से कहें।',
    languageAsk: 'क्या मैं हिंदी में जारी रखूँ?',
    network: 'नेटवर्क धीमा है। दोबारा कोशिश कर रहे हैं।',
    offline: 'ऑफ़लाइन डेमो मोड सक्रिय है।',
    nameCorrection: 'कृपया अपना नाम एक-एक अक्षर करके बोलें।',
    sttFallback: 'आवाज़ पहचान उपलब्ध नहीं है। नीचे लिख सकते हैं।',
    wrongDate: 'माफ़ कीजिए। कौन सी तारीख़?',
    fareBadge: 'डेमो: सिम्युलेटेड यात्रा डेटा'
  },

  bn: {
    welcome: 'আপনার যাত্রা, আপনার ভাষায়।',
    valueLine: 'বাংলা, হিন্দি, তামিল বা ইংরেজিতে কথা বলে ট্রেন বুক করুন ও দেরির খবর জানুন।',
    heroBadge: 'ভারত · রেল প্রথম',
    brand: 'ভয়েসযাত্রা',
    assistantSub: 'ভয়েস ভ্রমণ সহায়ক',

    statusSarvam: 'সারভম সক্রিয়',
    statusSarvamTip: 'সারভম এআই সারস v4 STT এবং বুলবুল নিউরাল ভয়েস সক্রিয়',
    statusBrowser: 'ব্রাউজার ভয়েস',
    statusBrowserTip: 'লোকাল ওয়েব স্পিচ এপিআই ব্যবহার করা হচ্ছে',
    statusOffline: 'অফলাইন ডেমো মোড',
    statusOfflineTip: 'সিমুলেটেড উত্তরের সাথে কি-লেস ডেমো মোড',
    readyWhenYouAre: 'আপনি বললেই তৈরি',

    mockDataBadge: '● ডেমো ডেটা',
    footerSimulated: 'সিমুলেটেড ভ্রমণ ডেটার সাথে কাজ করে',
    footerMadeFor: 'ভারত জুড়ে যাত্রার জন্য নির্মিত',

    micTapToSpeak: 'কথা বলতে চাপ দিন',
    micListening: 'শুনছি…',
    micThinking: 'ভাবছি…',
    micSpeaking: 'বলছি…',
    trySaying: 'বলে দেখুন',

    tickets: 'টিকিট',
    noTickets: 'এখনও কোনো টিকিট বুক করা হয়নি',
    ticketsModalTitle: 'বুক করা ডেমো টিকিট',
    close: 'বন্ধ করুন',
    demoMode: 'ডেমো মোড',
    reset: 'রিসেট ডেমো',
    guided: '৬০ সেকেন্ডের নির্দেশিত ডেমো',
    dark: 'ডার্ক মোড',
    light: 'লাইট মোড',
    exportLogs: 'কথোপকথন ডাউনলোড করুন',
    languageName: 'বাংলা',

    options: 'বিকল্প বেছে নিন',
    nextDay: 'পরের দিন',
    confirm: 'নিশ্চিত করুন ও বুক করুন',
    edit: 'পরিবর্তন করুন',
    copy: 'পিএনআর কপি করুন',
    share: 'টিকিট শেয়ার করুন',
    copied: 'কপি হয়েছে',
    alerts: 'স্মারক',
    type: 'টাইপ করুন বা একটি বাক্য বাছুন',
    send: 'পাঠান',
    retry: 'আবার চেষ্টা করুন',
    fallback: 'একটি বিকল্প বাছুন বা উত্তর লিখুন।',
    hide: 'লুকান',
    replay: 'আবার শুনুন',
    bookingOpens: 'বুকিং খোলার সময়',
    readyToBook: 'বুক করতে প্রস্তুত?',
    journeyBooked: 'যাত্রা বুক হয়েছে',
    mockConfirmation: 'সিমুলেটেড নিশ্চিতকরণ',
    yourPnr: 'আপনার পিএনআর',

    greeting: 'নমস্কার! আমি ট্রেন ও বিমান বুক করতে পারি এবং দেরির খবর দিতে পারি। কী করতে চান?',
    askBookingType: 'আপনি কি ট্রেনের টিকিট বুক করতে চান নাকি বিমানের?',
    askPassengerCount: 'কতজন যাত্রী ভ্রমণ করবেন?',
    askClassTrain: 'আপনি কি স্লিপার নাকি এসি ক্লাস পছন্দ করবেন?',
    askClassFlight: 'আপনি কি ইকোনমি নাকি বিজনেস ক্লাস পছন্দ করবেন?',
    datePast: 'সেই তারিখটি পেরিয়ে গেছে। অনুগ্রহ করে সামনের তারিখ বলুন।',
    optionsFound: 'আপনার ভ্রমণের জন্য উপযুক্ত বিকল্প পেয়েছি।',
    passengerProgress: 'যাত্রী {current}-এর বিবরণ লিখুন।',
    summaryMulti: 'বুকিং বিবরণ: {source} থেকে {destination}, {date}। মোট ভাড়া {fare} টাকা।',
    paymentPrompt: 'মোট ভাড়া {fare} টাকা। ইউপিআই বা কার্ড দিয়ে পেমেন্ট করুন।',
    paymentSuccess: 'পেমেন্ট সফল হয়েছে! টিকিট বুকিং সম্পন্ন। পিএনআর: {pnr}',
    paymentFailed: 'পেমেন্ট করা যায়নি। আবার চেষ্টা করবেন?',
    paymentDataOnScreen: 'পেমেন্টের তথ্য স্ক্রিনে লিখুন। কার্ড বা অ্যাকাউন্টের তথ্য মুখে বলবেন না।',
    correctionConfirm: '{field} পরিবর্তন করে {value} করা হয়েছে।',
    route: '{source} থেকে {destination}, {date}। ঠিক তো?',
    askSource: 'কোথা থেকে যাত্রা শুরু করবেন?',
    askDestination: 'কোথায় যেতে চান?',
    askDate: 'কোন তারিখে যেতে চান?',
    askConfirmRoute: '{source} থেকে {destination}, {date}। ঠিক আছে?',
    availability: 'এই তিনটি ট্রেনের বিকল্প রয়েছে। পড়ে শোনাব কি?',
    notOpen: 'বুকিং {date} তারিখে খুলবে। মনে করিয়ে দেব?',
    alertDone: 'ঠিক আছে। বুকিং খোলার এক ঘণ্টা আগে মনে করিয়ে দেব।',
    chooseTrain: 'কোন ট্রেনটি নিতে চান?',
    trainConfirm: '{train}, {class}, ছাড়বে {time}। চলবে?',
    askName: 'যাত্রীর নাম কী?',
    spell: 'আমি {letters} শুনেছি। ঠিক তো?',
    spellAgain: 'দয়া করে নামটি অক্ষরে অক্ষরে বলুন।',
    askAge: 'যাত্রীর বয়স কত?',
    confirmAge: 'বয়স {age}। ঠিক তো?',
    askGender: 'যাত্রীর লিঙ্গ কী?',
    confirmGender: '{gender}। ঠিক?',
    summary: '{source} থেকে {destination}, {date}। {train} {class}। {name}, বয়স {age}। ভাড়া {fare} টাকা। বুক করতে নিশ্চিত বলুন।',
    confirmRisk: 'বুক করতে নিশ্চিত বলুন, বা বদলাতে পরিবর্তন বলুন।',
    booked: 'আপনার যাত্রা বুক হয়েছে। পিএনআর {pnr}।',
    delay: '{train} {delay} মিনিট দেরিতে চলছে। নতুন সময় {time}, প্ল্যাটফর্ম {platform}।',
    flight: 'সবচেয়ে সস্তা ফ্লাইট {airline}, {time}টায় {fare} টাকা। বুক করবেন?',
    cancelAsk: 'এই যাত্রা বাতিল করবেন? হ্যাঁ বা না বলুন।',
    cancelled: 'ঠিক আছে, এই ধাপটি বাতিল করলাম।',
    repeat: 'আমি বলেছিলাম: {last}',
    help: 'আমি ট্রেন ও বিমান বুকিং এবং দেরির খবর দিতে পারি। কী করতে চান?',
    didNotHear: 'ঠিকমতো শুনতে পাইনি। দয়া করে আবার বলুন।',
    noMatch: 'বুঝতে পারিনি। একটু অন্যভাবে বলবেন?',
    languageAsk: 'আমি কি বাংলায় চালিয়ে যাব?',
    network: 'নেটওয়ার্ক ধীরগতির। আবার চেষ্টা করা হচ্ছে।',
    offline: 'অফলাইন ডেমো মোড চলছে।',
    nameCorrection: 'দয়া করে নামটি অক্ষরে অক্ষরে বলুন।',
    sttFallback: 'ভয়েস শনাক্ত করা যাচ্ছে না। নিচে লিখুন।',
    wrongDate: 'দুঃখিত। কোন তারিখে যেতে চান?',
    fareBadge: 'ডেমো: সিমুলেটেড ভ্রমণ ডেটা'
  },

  ta: {
    welcome: 'உங்கள் பயணம், உங்கள் மொழியில்.',
    valueLine: 'தமிழ், இந்தி, வங்காளி அல்லது ஆங்கிலத்தில் குரல் மூலம் ரயில் புக் செய்து தாமதத்தை அறியுங்கள்.',
    heroBadge: 'இந்தியா · ரயில் முதன்மை',
    brand: 'வாய்ஸ்யாத்ரா',
    assistantSub: 'குரல் வழி பயண உதவியாளர்',

    statusSarvam: 'சார்வம் செயலில்',
    statusSarvamTip: 'சார்வம் AI சாரஸ் v4 STT மற்றும் புல்புல் நியூரல் குரல் செயலில் உள்ளது',
    statusBrowser: 'உலாவி குரல்',
    statusBrowserTip: 'உள்ளூர் வெப் ஸ்பீச் ஏபிஐ பயன்படுத்துகிறது',
    statusOffline: 'ஆஃப்லைன் டெமோ',
    statusOfflineTip: 'மாதிரி பதில்களுடன் கீ-லெஸ் டெமோ முறை',
    readyWhenYouAre: 'நீங்கள் தயாராகும்போது தயார்',

    mockDataBadge: '● மாதிரி தரவு',
    footerSimulated: 'மாதிரி பயணத் தகவல்களுடன் இயங்குகிறது',
    footerMadeFor: 'இந்தியா முழுமைக்குமான பயணங்களுக்காக உருவாக்கப்பட்டது',

    micTapToSpeak: 'பேச தட்டவும்',
    micListening: 'கேட்கிறது…',
    micThinking: 'யோசிக்கிறது…',
    micSpeaking: 'பேசுகிறது…',
    trySaying: 'பேசிப் பாருங்கள்',

    tickets: 'டிக்கெட்டுகள்',
    noTickets: 'இன்னும் டிக்கெட் எதுவும் புக் செய்யப்படவில்லை',
    ticketsModalTitle: 'புக் செய்யப்பட்ட மாதிரி டிக்கெட்டுகள்',
    close: 'மூடு',
    demoMode: 'டெமோ பயன்முறை',
    reset: 'டெமோவை மீட்டமைக்க',
    guided: '60 வினாடி வழிகாட்டப்பட்ட டெமோ',
    dark: 'டார்க் பயன்முறை',
    light: 'லைட் பயன்முறை',
    exportLogs: 'உரையாடல் பதிவிறக்கம்',
    languageName: 'தமிழ்',

    options: 'விருப்பத்தைத் தேர்வு செய்க',
    nextDay: 'அடுத்த நாள்',
    confirm: 'உறுதி செய்து முன்பதிவு செய்',
    edit: 'திருத்து',
    copy: 'PNR நகலெடு',
    share: 'டிக்கெட்டைப் பகிர்',
    copied: 'நகலெடுக்கப்பட்டது',
    alerts: 'நினைவூட்டல்கள்',
    type: 'தட்டச்சு செய்யவும் அல்லது தேர்வு செய்யவும்',
    send: 'அனுப்பு',
    retry: 'மீண்டும் முயற்சி செய்',
    fallback: 'ஒரு தேர்வைத் தட்டவும் அல்லது பதிலை தட்டச்சு செய்யவும்.',
    hide: 'மறைக்க',
    replay: 'மீண்டும் கேள்',
    bookingOpens: 'முன்பதிவு தொடங்கும் நேரம்',
    readyToBook: 'முன்பதிவு செய்ய தயாரா?',
    journeyBooked: 'பயணம் முன்பதிவு செய்யப்பட்டது',
    mockConfirmation: 'மாதிரி உறுதிப்படுத்தல்',
    yourPnr: 'உங்கள் PNR',

    greeting: 'வணக்கம்! நான் ரயில், விமானம் முன்பதிவு செய்யவும் தாமதம் அறியவும் உதவுவேன். என்ன செய்ய வேண்டும்?',
    askBookingType: 'ரயில் டிக்கெட் புக் செய்ய விரும்புகிறீர்களா அல்லது விமான டிக்கெட்டா?',
    askPassengerCount: 'எத்தனை பயணிகள் பயணம் செய்வார்கள்?',
    askClassTrain: 'ஸ்லீப்பர் வகுப்பை விரும்புகிறீர்களா அல்லது ஏசி வகுப்பா?',
    askClassFlight: 'எகானமி வகுப்பை விரும்புகிறீர்களா அல்லது பிசினஸ் வகுப்பா?',
    datePast: 'அந்த தேதி முடிந்துவிட்டது. இனிவரும் தேதியைக் குறிப்பிடுங்கள்.',
    optionsFound: 'உங்கள் பயணத்திற்கு ஏற்ற விருப்பங்கள் கிடைத்துள்ளன.',
    passengerProgress: 'பயணி {current} விவரங்களை உள்ளிடவும்.',
    summaryMulti: 'முன்பதிவு சுருக்கம்: {source} முதல் {destination}, {date}. மொத்த கட்டணம் {fare} ரூபாய்.',
    paymentPrompt: 'மொத்த கட்டணம் {fare} ரூபாய். UPI அல்லது கார்டு மூலம் செலுத்தவும்.',
    paymentSuccess: 'கட்டணம் செலுத்தப்பட்டது! டிக்கெட் உறுதியானது. PNR: {pnr}',
    paymentFailed: 'கட்டணம் செலுத்த முடியவில்லை. மீண்டும் முயற்சிக்கவா?',
    paymentDataOnScreen: 'கட்டண விவரங்களைத் திரையில் உள்ளிடுங்கள். அட்டை அல்லது கணக்கு விவரங்களைச் சொல்ல வேண்டாம்.',
    correctionConfirm: '{field} {value} என மாற்றப்பட்டது.',
    route: '{source} முதல் {destination}, {date}. சரியா?',
    askSource: 'எங்கிருந்து புறப்படுகிறீர்கள்?',
    askDestination: 'எங்கே செல்ல வேண்டும்?',
    askDate: 'எந்தத் தேதியில் பயணம்?',
    askConfirmRoute: '{source} முதல் {destination}, {date}. இது சரியா?',
    availability: 'இந்த மூன்று ரயில்கள் கிடைக்கின்றன. படித்துச் சொல்லவா?',
    notOpen: 'முன்பதிவு {date} அன்று தொடங்கும். நினைவூட்டவா?',
    alertDone: 'சரி. முன்பதிவு தொடங்குவதற்கு ஒரு மணி நேரம் முன் நினைவூட்டுவேன்.',
    chooseTrain: 'எந்த ரயிலைத் தேர்வு செய்கிறீர்கள்?',
    trainConfirm: '{train}, {class}, புறப்படும் நேரம் {time}. சரியா?',
    askName: 'பயணியின் பெயர் என்ன?',
    spell: '{letters} என்று கேட்டேன். சரியா?',
    spellAgain: 'பெயரை எழுத்து எழுத்தாகச் சொல்லுங்கள்.',
    askAge: 'பயணியின் வயது என்ன?',
    confirmAge: 'வயது {age}. சரியா?',
    askGender: 'பயணியின் பாலினம் என்ன?',
    confirmGender: '{gender}. சரியா?',
    summary: '{source} முதல் {destination}, {date}. {train} {class}. {name}, வயது {age}. கட்டணம் {fare} ரூபாய். முன்பதிவு செய்ய உறுதி சொல்லுங்கள்.',
    confirmRisk: 'முன்பதிவு செய்ய உறுதி சொல்லுங்கள், மாற்ற மாற்று சொல்லுங்கள்.',
    booked: 'பயணம் முன்பதிவு முடிந்தது. உங்கள் PNR {pnr}.',
    delay: '{train} {delay} நிமிடம் தாமதமாக இயங்குகிறது. புதிய நேரம் {time}, நடைமேடை {platform}.',
    flight: 'குறைந்த கட்டண விமானம் {airline}, {time} மணிக்கு {fare} ரூபாய். புக் செய்யவா?',
    cancelAsk: 'இந்தப் பயணத்தை ரத்து செய்யவா? ஆம் அல்லது இல்லை சொல்லுங்கள்.',
    cancelled: 'சரி, இந்தப் படியை ரத்து செய்தேன்.',
    repeat: 'நான் சொன்னது: {last}',
    help: 'ரயில், விமானம் முன்பதிவு செய்யவும் தாமதம் அறியவும் உதவுவேன். என்ன வேண்டும்?',
    didNotHear: 'சரியாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள்.',
    noMatch: 'புரியவில்லை. வேறு விதமாகச் சொல்லுங்கள்.',
    languageAsk: 'தமிழில் தொடரலாமா?',
    network: 'இணைப்பு மெதுவாக உள்ளது. மீண்டும் முயற்சிக்கிறது.',
    offline: 'ஆஃப்லைன் டெமோ பயன்முறை இயங்குகிறது.',
    nameCorrection: 'பெயரை எழுத்து எழுத்தாகச் சொல்லுங்கள்.',
    sttFallback: 'குரல் அறிதல் கிடைக்கவில்லை. கீழே தட்டச்சு செய்யுங்கள்.',
    wrongDate: 'மன்னிக்கவும். எந்தத் தேதி?',
    fareBadge: 'டெமோ: மாதிரி பயணத் தரவு'
  },

  te: {
    welcome: 'మీ ప్రయాణం, మీ మాటల్లో.',
    valueLine: 'తెలుగు, హిందీ, బెంగాలీ, తమిళం లేదా ఇంగ్లీషులో వాయిస్‌తో టికెట్లు బుక్ చేయండి.',
    heroBadge: 'భారత్ · రైలు ప్రథమం',
    brand: 'వాయిస్ యాత్ర',
    assistantSub: 'వాయిస్ ప్రయాణ సహాయకుడు',

    statusSarvam: 'సర్వం క్రియాశీలం',
    statusSarvamTip: 'సర్వం AI సారస్ v4 STT & బుల్‌బుల్ న్యూరల్ వాయిస్',
    statusBrowser: 'బ్రౌజర్ వాయిస్',
    statusBrowserTip: 'స్థానిక వెబ్ స్పీచ్ API',
    statusOffline: 'ఆఫ్‌లైన్ డెమో మోడ్',
    statusOfflineTip: 'సిమ్యులేటెడ్ ప్రతిస్పందనలతో కీ-లెస్ డెమో',
    readyWhenYouAre: 'మీరు సిద్ధంగా ఉన్నప్పుడు సిద్ధం',

    mockDataBadge: '● మాక్ డేటా',
    footerSimulated: 'సిమ్యులేటెడ్ ప్రయాణ డేటాతో పనిచేస్తుంది',
    footerMadeFor: 'భారతదేశం అంతటా ప్రయాణాల కోసం రూపొందించబడింది',

    micTapToSpeak: 'మాట్లాడటానికి నొక్కండి',
    micListening: 'వింటున్నాను…',
    micThinking: 'ఆలోచిస్తున్నాను…',
    micSpeaking: 'మాట్లాడుతున్నాను…',
    trySaying: 'ఇలా మాట్లాడి చూడండి',

    tickets: 'టికెట్లు',
    noTickets: 'ఇంకా బుక్ చేసిన టికెట్లు లేవు',
    ticketsModalTitle: 'బుక్ చేయబడిన మాక్ టికెట్లు',
    close: 'మూసివేయి',
    demoMode: 'డెమో మోడ్',
    reset: 'రీసెట్',
    guided: '60 సెకన్ల గైడెడ్ డెమో',
    dark: 'డార్క్ మోడ్',
    light: 'లైట్ మోడ్',
    exportLogs: 'లాగ్ డౌన్‌లోడ్',
    languageName: 'తెలుగు',

    options: 'ఎంపికను ఎంచుకోండి',
    nextDay: 'మరుసటి రోజు',
    confirm: 'ధృవీకరించి బుక్ చేయండి',
    edit: 'మార్చు',
    copy: 'PNR కాపీ చేయండి',
    share: 'టికెట్ షేర్ చేయండి',
    copied: 'కాపీ చేయబడింది',
    alerts: 'గుర్తుచేసేవి',
    type: 'టైప్ చేయండి లేదా ఎంచుకోండి',
    send: 'పంపు',
    retry: 'మళ్ళీ ప్రయత్నించండి',
    fallback: 'ఎంపికను నొక్కండి లేదా టైప్ చేయండి.',
    hide: 'దాచు',
    replay: 'మళ్ళీ వినండి',
    bookingOpens: 'బుకింగ్ తెరిచే సమయం',
    readyToBook: 'బుక్ చేయడానికి సిద్ధమా?',
    journeyBooked: 'ప్రయాణం బుక్ అయింది',
    mockConfirmation: 'సిమ్యులేటెడ్ నిర్ధారణ',
    yourPnr: 'మీ PNR',

    greeting: 'నమస్కారం! నేను రైళ్లు, విమానాలు బుక్ చేయగలను మరియు ఆలస్యం వివరాలు చెప్పగలను. మీకేం కావాలి?',
    askBookingType: 'మీరు రైలు టికెట్ బుక్ చేయాలనుకుంటున్నారా లేదా విమాన టికెట్ బుక్ చేయాలనుకుంటున్నారా?',
    askPassengerCount: 'ఎంతమంది ప్రయాణికులు ప్రయాణిస్తారు?',
    askClassTrain: 'మీరు స్లీపర్ క్లాస్ ఇష్టపడతారా లేదా ఏసీ క్లాస్ ఇష్టపడతారా?',
    askClassFlight: 'మీరు ఎకానమీ క్లాస్ ఇష్టపడతారా లేదా బిజినెస్ క్లాస్ ఇష్టపడతారా?',
    datePast: 'ఆ తేదీ ఇప్పటికే గడిచిపోయింది. రాబోయే తేదీని తెలపండి.',
    optionsFound: 'మీ ప్రయాణానికి అనువైన ఎంపికలు దొరికాయి.',
    passengerProgress: 'ప్రయాణికుడు {current} వివరాలు నమోదు చేయండి.',
    summaryMulti: 'బుకింగ్ వివరాలు: {source} నుండి {destination}, {date}. మొత్తం ఛార్జీ {fare} రూపాయలు.',
    paymentPrompt: 'మొత్తం ఛార్జీ {fare} రూపాయలు. UPI లేదా కార్డు ద్వారా చెల్లించండి.',
    paymentSuccess: 'చెల్లింపు పూర్తయింది! టికెట్ ధృవీకరించబడింది. PNR: {pnr}',
    paymentFailed: 'చెల్లింపు విఫలమైంది. మళ్ళీ ప్రయత్నించాలా?',
    paymentDataOnScreen: 'చెల్లింపు వివరాలను స్క్రీన్‌పై నమోదు చేయండి. కార్డ్ లేదా ఖాతా వివరాలు చెప్పవద్దు.',
    correctionConfirm: '{field} {value} గా మార్చబడింది.',
    route: '{source} నుండి {destination}, {date}. సరియైనదేనా?',
    askSource: 'మీరు ఎక్కడి నుండి బయలుదేరాలనుకుంటున్నారు?',
    askDestination: 'మీరు ఎక్కడికి వెళ్లాలి?',
    askDate: 'మీరు ఏ తేదీన ప్రయాణించాలనుకుంటున్నారు?',
    askConfirmRoute: '{source} నుండి {destination}, {date}. ఇది సరైనదేనా?',
    availability: 'మూడు రైళ్లు అందుబాటులో ఉన్నాయి. చదివి వినిపించమంటారా?',
    notOpen: 'బుకింగ్ {date} తేదీన తెరుచుకుంటుంది. గుర్తు చేయమంటారా?',
    alertDone: 'సరే. బుకింగ్ తెరవడానికి ఒక గంట ముందు గుర్తు చేస్తాను.',
    chooseTrain: 'మీరు ఏ రైలును ఎంచుకుంటారు?',
    trainConfirm: '{train}, {class}, బయలుదేరే సమయం {time}. సరేనా?',
    askName: 'ప్రయాణికుడి పేరు ఏమిటి?',
    spell: 'నేను {letters} అని విన్నాను. సరియైనదేనా?',
    spellAgain: 'దయచేసి పేరును అక్షరం అక్షరంగా చెప్పండి.',
    askAge: 'ప్రయాణికుడి వయస్సు ఎంత?',
    confirmAge: 'వయస్సు {age}. సరియైనదేనా?',
    askGender: 'ప్రయాణికుడి లింగం ఏమిటి?',
    confirmGender: '{gender}. సరియైనదేనా?',
    summary: '{source} నుండి {destination}, {date}. {train} {class}. {name}, వయస్సు {age}. ఛార్జీ {fare} రూపాయలు. బుక్ చేయడానికి ధృవీకరించండి అని చెప్పండి.',
    confirmRisk: 'బుక్ చేయడానికి ధృవీకరించండి అని చెప్పండి, మార్చడానికి మార్చు అని చెప్పండి.',
    booked: 'మీ ప్రయాణం బుక్ అయింది. PNR నంబర్ {pnr}.',
    delay: '{train} {delay} నిమిషాలు ఆలస్యంగా నడుస్తోంది. కొత్త సమయం {time}, ప్లాట్‌ఫారమ్ {platform}.',
    flight: 'అత్యల్ప ఛార్జీ విమానం {airline}, {time} గంటలకు {fare} రూపాయలు. బుక్ చేయమంటారా?',
    cancelAsk: 'ఈ ప్రయాణాన్ని రద్దు చేయాలా? అవును లేదా కాదు అని చెప్పండి.',
    cancelled: 'సరే, ఆ దశను రద్దు చేశాను.',
    repeat: 'నేను చెప్పింది: {last}',
    help: 'నేను రైళ్లు, విమానాలు బుక్ చేయగలను మరియు ఆలస్యం వివరాలు చెప్పగలను. మీకేం కావాలి?',
    didNotHear: 'సరిగ్గా వినిపించలేదు. దయచేసి మళ్ళీ చెప్పండి.',
    noMatch: 'అర్థం కాలేదు. వేరే విధంగా చెప్పండి.',
    languageAsk: 'తెలుగులో కొనసాగించమంటారా?',
    network: 'నెట్‌వర్క్ నెమ్మదిగా ఉంది. మళ్ళీ ప్రయత్నిస్తున్నాము.',
    offline: 'ఆఫ్‌లైన్ డెమో మోడ్ నడుస్తోంది.',
    nameCorrection: 'దయచేసి పేరును అక్షరం అక్షరంగా చెప్పండి.',
    sttFallback: 'వాయిస్ గుర్తింపు అందుబాటులో లేదు. కింద టైప్ చేయండి.',
    wrongDate: 'క్షమించండి. ఏ తేదీన ప్రయాణించాలి?',
    fareBadge: 'డెమో: సిమ్యులేటెడ్ ప్రయాణ డేటా'
  }
};

const dialogRecoveryPrompts: Partial<Record<Language, Record<string, string>>> = {
  en: {
    recoveryPromptAlt: "I'm still with you. Try a nearby date, class, or travel mode.",
    replyAgain: 'I’m here to help. Say that once more, or tap one of the choices.',
    dateRangePrompt: 'I’ll check {start} through {end}. Which day works for you?',
    originAck: 'Got it, {facts}.', originRetry: 'Where will you be leaving from? For example, Kolkata or Mumbai.',
    originChips: 'Which city should I use as your starting point? Choose one below.', originDefault: 'Shall I use {station}?',
    originRange: 'Got it, {range}. I’ll check {range} once I know where you’re leaving from. Choose an origin below.',
    switchTrainAck: 'Sure, trains it is.', switchFlightAck: 'Sure, flights it is.', switchConfirmQuestion: 'Is that correct?',
    languageSwitched: 'Okay, I’ll speak in English now.', dateRangeResults: 'Got it, {start} to {end}. I found the day-by-day options.',
    emptyNoRoute: 'I don’t have direct {mode} from {source} to {destination} in this demo. Try another route or travel mode.',
    emptyClass: 'That class isn’t listed for {mode} from {source} to {destination}. Try another class or travel mode.',
    emptySoldOut: 'No {class} seats from {source} to {destination} on {date}. Try another date or class.',
    emptyWindow: 'Train booking for {date} isn’t open yet. Try a later date or set an alert.',
    recoveryPrompt: 'Try a nearby date, another class, or switch between trains and flights.',
    routeSameOrigin: "You're already going to {station}. Where are you leaving from?",
    routeSameDestination: "You're already leaving from {station}. Where would you like to go?",
    routeSameStation: 'Your start and destination are both {station}. Choose a different starting station.',
    switchToFlightClass: 'Okay, switching to flights. {source} to {destination}, {date}, {passengers} passenger. Which cabin: Economy or Business?',
    switchToTrainClass: 'Okay, switching to trains. {source} to {destination}, {date}, {passengers} passenger. Which class: Sleeper or AC?',
    incompleteMode: 'I only caught “{heard}”. Train or flight?',
    askModeAgain: 'I noted {source} to {destination}. Please choose train or flight.', askModeChoices: 'Choose one: train or flight. You can tap a choice.', askModeStartOver: 'Train or flight? Tap one, or say go back or start over.', askModeStartOver2: 'I still need the travel type: train or flight. Tap one, go back, or start over.',
    passengerCountOnly: 'Just you, or more people? For example: one, two, or three people.',
    passengerCountRetry: 'How many people? For example: one, two, or three.',
    passengerCountChoices: 'Choose one of these: one, two, or three people.',
    passengerCountDefault: 'Shall I choose one passenger? Say yes or tap a choice. You can go back or start over.'
    ,classRetry: 'Which class would you like? For example: Sleeper or AC.',
    classChoices: 'Choose one: Sleeper, 3AC, 2AC, or 1AC.',
    classDefault: 'Shall I choose Sleeper? Say yes or tap a choice. You can go back or start over.',
    classRetryFlight: 'Which cabin would you like? For example: Economy or Business.', classChoicesFlight: 'Choose one cabin: Economy or Business.', classDefaultFlight: 'Shall I choose Economy? Say yes or tap a choice. You can go back or start over.', incompleteClass: 'I only caught “{heard}”. Please finish your choice: Economy or Business.'
  },
  hi: {
    recoveryPromptAlt: 'मैं यहीं हूँ। पास की तारीख, दूसरी क्लास या यात्रा का साधन चुनें।',
    replyAgain: 'मैं मदद के लिए यहीं हूँ। फिर से कहें या कोई विकल्प दबाएँ।',
    dateRangePrompt: 'मैं {start} से {end} तक देखता हूँ। कौन-सा दिन ठीक रहेगा?',
    originAck: 'समझ गया, {facts}।', originRetry: 'आप कहाँ से निकलेंगे? जैसे, कोलकाता या मुंबई।',
    originChips: 'शुरुआती शहर कौन-सा रखें? नीचे से चुनें।', originDefault: 'क्या {station} से शुरू करूँ?',
    originRange: 'समझ गया, {range}। कहाँ से निकलेंगे, यह बताते ही मैं {range} की जाँच करूँगा। नीचे से शहर चुनें।',
    switchTrainAck: 'ज़रूर, अब ट्रेन देखते हैं।', switchFlightAck: 'ज़रूर, अब फ्लाइट देखते हैं।', switchConfirmQuestion: 'क्या यह सही है?',
    languageSwitched: 'ठीक है, अब मैं हिंदी में बात करूँगा।', dateRangeResults: 'समझ गया, {start} से {end} तक। हर दिन के विकल्प मिल गए हैं।',
    emptyNoRoute: 'इस डेमो में {source} से {destination} तक सीधी {mode} नहीं है। दूसरा रास्ता या यात्रा का साधन चुनें।',
    emptyClass: '{source} से {destination} की {mode} में यह क्लास नहीं है। दूसरी क्लास या साधन चुनें।',
    emptySoldOut: '{date} को {source} से {destination} तक {class} सीटें नहीं हैं। दूसरी तारीख या क्लास चुनें।',
    emptyWindow: '{date} की ट्रेन बुकिंग अभी नहीं खुली है। बाद की तारीख चुनें या अलर्ट लगाएँ।',
    recoveryPrompt: 'पास की तारीख, दूसरी क्लास या ट्रेन और फ्लाइट में से चुनें।',
    routeSameOrigin: 'आप {station} जा रहे हैं। आप कहाँ से निकलेंगे?',
    routeSameDestination: 'आप {station} से निकल रहे हैं। कहाँ जाना है?',
    routeSameStation: 'शुरुआत और मंज़िल दोनों {station} हैं। कृपया अलग शुरुआती स्टेशन चुनें।',
    switchToFlightClass: 'ठीक है, अब उड़ानें देखते हैं। {source} से {destination}, {date}, {passengers} यात्री। इकोनॉमी या बिज़नेस?',
    switchToTrainClass: 'ठीक है, अब ट्रेन देखते हैं। {source} से {destination}, {date}, {passengers} यात्री। स्लीपर या एसी?',
    incompleteMode: 'मैंने सिर्फ़ “{heard}” सुना। ट्रेन या फ्लाइट?',
    askModeAgain: 'मैंने {source} से {destination} नोट किया। ट्रेन या फ्लाइट चुनें।', askModeChoices: 'एक चुनें: ट्रेन या फ्लाइट। विकल्प दबा सकते हैं।', askModeStartOver: 'ट्रेन या फ्लाइट? विकल्प दबाएँ, पीछे जाएँ या फिर से शुरू करें।', askModeStartOver2: 'यात्रा का प्रकार चुनें: ट्रेन या फ्लाइट। विकल्प दबाएँ, पीछे जाएँ या फिर से शुरू करें।',
    passengerCountOnly: 'सिर्फ़ आप या और लोग भी? जैसे: एक, दो या तीन यात्री।',
    passengerCountRetry: 'कितने लोग? जैसे: एक, दो या तीन यात्री।',
    passengerCountChoices: 'इनमें से चुनें: एक, दो या तीन यात्री।',
    passengerCountDefault: 'क्या एक यात्री चुनूँ? हाँ कहें या विकल्प दबाएँ। पीछे जाएँ या फिर से शुरू करें।'
    ,classRetry: 'कौन-सी क्लास चाहिए? जैसे: स्लीपर या एसी।',
    classChoices: 'चुनें: स्लीपर, 3 एसी, 2 एसी या 1 एसी।',
    classDefault: 'क्या स्लीपर चुनूँ? हाँ कहें या विकल्प दबाएँ। पीछे जाएँ या फिर से शुरू करें।',
    classRetryFlight: 'कौन-सी केबिन चाहिए? जैसे: इकोनॉमी या बिज़नेस।', classChoicesFlight: 'एक चुनें: इकोनॉमी या बिज़नेस।', classDefaultFlight: 'क्या इकोनॉमी चुनूँ? हाँ कहें या विकल्प दबाएँ। पीछे जाएँ या फिर से शुरू करें।', incompleteClass: 'मैंने सिर्फ़ “{heard}” सुना। इकोनॉमी या बिज़नेस में से चुनें।'
  },
  bn: {
    recoveryPromptAlt: 'আমি শুনছি। কাছের তারিখ, অন্য ক্লাস বা যাতায়াত বেছে নিন।',
    replyAgain: 'আমি সাহায্য করতে আছি। আবার বলুন বা একটি বিকল্প চাপুন।',
    dateRangePrompt: 'আমি {start} থেকে {end} পর্যন্ত দেখছি। কোন দিনটি আপনার জন্য ঠিক?',
    originAck: 'বুঝেছি, {facts}।', originRetry: 'আপনি কোথা থেকে রওনা দেবেন? যেমন, কলকাতা বা মুম্বই।',
    originChips: 'শুরুর শহর কোনটি হবে? নিচে একটি বেছে নিন।', originDefault: '{station} থেকে শুরু করব?',
    originRange: 'বুঝেছি, {range}। কোথা থেকে যাবেন জানালে {range} খুঁজব। নিচে শুরুর শহর বেছে নিন।',
    switchTrainAck: 'ঠিক আছে, ট্রেনই দেখছি।', switchFlightAck: 'ঠিক আছে, বিমান দেখছি।', switchConfirmQuestion: 'এটা কি ঠিক?',
    languageSwitched: 'ঠিক আছে, এবার বাংলায় বলব।', dateRangeResults: 'বুঝেছি, {start} থেকে {end} পর্যন্ত। প্রতিদিনের বিকল্প পেয়েছি।',
    emptyNoRoute: 'এই ডেমোতে {source} থেকে {destination} সরাসরি {mode} নেই। অন্য পথ বা যাতায়াত বেছে নিন।',
    emptyClass: '{source} থেকে {destination} {mode}-এ এই ক্লাস নেই। অন্য ক্লাস বা যাতায়াত বেছে নিন।',
    emptySoldOut: '{date} তারিখে {source} থেকে {destination} {class} আসন নেই। অন্য তারিখ বা ক্লাস দেখুন।',
    emptyWindow: '{date} তারিখের ট্রেন বুকিং এখনও খোলেনি। পরের তারিখ নিন বা অ্যালার্ট দিন।',
    recoveryPrompt: 'কাছের তারিখ, অন্য ক্লাস, বা ট্রেন-বিমানের মধ্যে বেছে নিন।',
    routeSameOrigin: 'আপনি {station} যাচ্ছেন। কোথা থেকে রওনা দেবেন?',
    routeSameDestination: 'আপনি {station} থেকে রওনা দিচ্ছেন। কোথায় যাবেন?',
    routeSameStation: 'শুরু ও গন্তব্য দুটোই {station}। অন্য একটি শুরুর স্টেশন বেছে নিন।',
    switchToFlightClass: 'ঠিক আছে, এবার বিমান দেখি। {source} থেকে {destination}, {date}, {passengers} জন। ইকোনমি না বিজনেস?',
    switchToTrainClass: 'ঠিক আছে, এবার ট্রেন দেখি। {source} থেকে {destination}, {date}, {passengers} জন। স্লিপার না এসি?',
    incompleteMode: 'আমি শুধু “{heard}” শুনেছি। ট্রেন না বিমান?',
    askModeAgain: '{source} থেকে {destination} বুঝেছি। ট্রেন না বিমান বেছে নিন।', askModeChoices: 'একটি বেছে নিন: ট্রেন বা বিমান। বিকল্প চাপতে পারেন।', askModeStartOver: 'ট্রেন না বিমান? বিকল্প চাপুন, পিছনে যান বা আবার শুরু করুন।', askModeStartOver2: 'যাত্রার ধরন দরকার: ট্রেন বা বিমান। বিকল্প চাপুন, পিছনে যান বা আবার শুরু করুন।',
    passengerCountOnly: 'শুধু আপনি, নাকি আরও কেউ? যেমন: এক, দুই বা তিনজন।',
    passengerCountRetry: 'কতজন? যেমন: এক, দুই বা তিনজন।',
    passengerCountChoices: 'বেছে নিন: এক, দুই বা তিনজন।',
    passengerCountDefault: 'একজন বেছে নেব? হ্যাঁ বলুন বা বিকল্প চাপুন। পিছনে যান বা আবার শুরু করুন।'
    ,classRetry: 'কোন ক্লাস চান? যেমন: স্লিপার বা এসি।',
    classChoices: 'বেছে নিন: স্লিপার, 3AC, 2AC বা 1AC।',
    classDefault: 'স্লিপার বেছে নেব? হ্যাঁ বলুন বা বিকল্প চাপুন। পিছনে যান বা আবার শুরু করুন।',
    classRetryFlight: 'কোন কেবিন চান? যেমন: ইকোনমি বা বিজনেস।', classChoicesFlight: 'বেছে নিন: ইকোনমি বা বিজনেস।', classDefaultFlight: 'ইকোনমি বেছে নেব? হ্যাঁ বলুন বা বিকল্প চাপুন। পিছনে যান বা আবার শুরু করুন।', incompleteClass: 'আমি শুধু “{heard}” শুনেছি। ইকোনমি বা বিজনেস বলুন।'
  },
  ta: {
    recoveryPromptAlt: 'நான் கேட்கிறேன். அருகிலுள்ள தேதி, வேறு வகுப்பு அல்லது பயணத்தைத் தேர்ந்தெடுங்கள்.',
    replyAgain: 'உதவ நான் இருக்கிறேன். மீண்டும் சொல்லுங்கள் அல்லது ஒரு விருப்பத்தைத் தேர்ந்தெடுங்கள்.',
    dateRangePrompt: '{start} முதல் {end} வரை பார்க்கிறேன். எந்த நாள் உங்களுக்கு ஏற்றது?',
    originAck: 'சரி, {facts}.', originRetry: 'எங்கிருந்து புறப்படுவீர்கள்? உதாரணம், கொல்கத்தா அல்லது மும்பை.',
    originChips: 'தொடங்கும் நகரத்தைத் தேர்ந்தெடுங்கள். கீழே ஒன்றைத் தட்டுங்கள்.', originDefault: '{station}லிருந்து தொடங்கலாமா?',
    originRange: 'சரி, {range}. புறப்படும் இடத்தைச் சொன்னதும் {range} தேதிகளைப் பார்ப்பேன். கீழே நகரத்தைத் தேர்ந்தெடுங்கள்.',
    switchTrainAck: 'சரி, ரயில்களைப் பார்க்கலாம்.', switchFlightAck: 'சரி, விமானங்களைப் பார்க்கலாம்.', switchConfirmQuestion: 'இது சரிதானா?',
    languageSwitched: 'சரி, இனி தமிழில் பேசுகிறேன்.', dateRangeResults: 'சரி, {start} முதல் {end} வரை. ஒவ்வொரு நாளுக்குமான தேர்வுகள் கிடைத்துள்ளன.',
    emptyNoRoute: 'இந்த டெமோவில் {source} முதல் {destination} வரை நேரடி {mode} இல்லை. வேறு வழி அல்லது பயணத்தைத் தேர்ந்தெடுங்கள்.',
    emptyClass: '{source} முதல் {destination} {mode}-இல் இந்த வகுப்பு இல்லை. வேறு வகுப்பு அல்லது பயணத்தைத் தேர்ந்தெடுங்கள்.',
    emptySoldOut: '{date} அன்று {source} முதல் {destination} வரை {class} இருக்கைகள் இல்லை. வேறு தேதி அல்லது வகுப்பைத் தேர்ந்தெடுங்கள்.',
    emptyWindow: '{date}க்கான ரயில் முன்பதிவு இன்னும் திறக்கவில்லை. பின்னர் தேதியைத் தேர்ந்தெடுக்கவும் அல்லது நினைவூட்டலை அமைக்கவும்.',
    recoveryPrompt: 'அருகிலுள்ள தேதி, வேறு வகுப்பு, அல்லது ரயில்/விமானத்தைத் தேர்ந்தெடுங்கள்.',
    routeSameOrigin: 'நீங்கள் {station} செல்கிறீர்கள். எங்கிருந்து புறப்படுவீர்கள்?',
    routeSameDestination: 'நீங்கள் {station} இலிருந்து புறப்படுகிறீர்கள். எங்கு செல்ல விரும்புகிறீர்கள்?',
    routeSameStation: 'தொடக்கமும் சேருமிடமும் {station} ஆக உள்ளன. வேறு தொடக்க நிலையத்தைத் தேர்ந்தெடுங்கள்.',
    switchToFlightClass: 'சரி, விமானங்களுக்கு மாறுகிறேன். {source} முதல் {destination}, {date}, {passengers} பயணி. எகானமி அல்லது பிசினஸ்?',
    switchToTrainClass: 'சரி, ரயில்களுக்கு மாறுகிறேன். {source} முதல் {destination}, {date}, {passengers} பயணி. ஸ்லீப்பர் அல்லது ஏசி?',
    incompleteMode: '“{heard}” மட்டும் கேட்டது. ரயிலா விமானமா?',
    askModeAgain: '{source} முதல் {destination} என்று புரிந்தது. ரயிலா விமானமா தேர்வு செய்யுங்கள்.', askModeChoices: 'ஒன்றைத் தேர்வு செய்யுங்கள்: ரயில் அல்லது விமானம். தேர்வைத் தட்டலாம்.', askModeStartOver: 'ரயிலா விமானமா? தேர்வைத் தட்டுங்கள், பின்னால் செல்லுங்கள் அல்லது புதிதாகத் தொடங்குங்கள்.', askModeStartOver2: 'பயண வகையைத் தேர்வு செய்யுங்கள்: ரயில் அல்லது விமானம். பின்னால் செல்லலாம் அல்லது புதிதாகத் தொடங்கலாம்.',
    passengerCountOnly: 'நீங்கள் மட்டும் தானா, வேறு யாராவது உள்ளார்களா? ஒன்று, இரண்டு அல்லது மூன்று என்று சொல்லுங்கள்.',
    passengerCountRetry: 'எத்தனை பேர்? உதாரணம்: ஒன்று, இரண்டு அல்லது மூன்று.',
    passengerCountChoices: 'ஒன்று, இரண்டு அல்லது மூன்றில் ஒன்றைத் தேர்வு செய்யுங்கள்.',
    passengerCountDefault: 'ஒரு பயணியைத் தேர்வு செய்யவா? ஆம் சொல்லுங்கள் அல்லது தேர்வைத் தட்டுங்கள். பின்னால் செல்லலாம் அல்லது புதிதாகத் தொடங்கலாம்.'
    ,classRetry: 'எந்த வகுப்பு வேண்டும்? உதாரணம்: ஸ்லீப்பர் அல்லது ஏசி.',
    classChoices: 'ஒன்றைத் தேர்வு செய்யுங்கள்: ஸ்லீப்பர், 3AC, 2AC அல்லது 1AC.',
    classDefault: 'ஸ்லீப்பரைத் தேர்வு செய்யவா? ஆம் சொல்லுங்கள் அல்லது தேர்வைத் தட்டுங்கள். பின்னால் செல்லலாம் அல்லது புதிதாகத் தொடங்கலாம்.',
    classRetryFlight: 'எந்த கேபின் வேண்டும்? உதாரணம்: எகானமி அல்லது பிசினஸ்.', classChoicesFlight: 'ஒன்றைத் தேர்வு செய்யுங்கள்: எகானமி அல்லது பிசினஸ்.', classDefaultFlight: 'எகானமியைத் தேர்வு செய்யவா? ஆம் சொல்லுங்கள் அல்லது தேர்வைத் தட்டுங்கள். பின்னால் செல்லலாம் அல்லது புதிதாகத் தொடங்கலாம்.', incompleteClass: '“{heard}” மட்டும் கேட்டது. எகானமி அல்லது பிசினஸ் என்று சொல்லுங்கள்.'
  },
  te: {
    recoveryPromptAlt: 'నేను వింటున్నాను. దగ్గరి తేదీ, మరో తరగతి లేదా ప్రయాణాన్ని ఎంచుకోండి.',
    replyAgain: 'సహాయం చేయడానికి ఉన్నాను. మళ్లీ చెప్పండి లేదా ఒక ఎంపికను నొక్కండి.',
    dateRangePrompt: '{start} నుంచి {end} వరకు చూస్తాను. మీకు ఏ రోజు సరిపోతుంది?',
    emptyNoRoute: 'ఈ డెమోలో {source} నుంచి {destination} వరకు నేరుగా {mode} లేదు. మరో మార్గం లేదా ప్రయాణాన్ని ఎంచుకోండి.',
    emptyClass: '{source} నుంచి {destination} {mode}లో ఈ తరగతి లేదు. మరో తరగతి లేదా ప్రయాణాన్ని ఎంచుకోండి.',
    emptySoldOut: '{date}న {source} నుంచి {destination} వరకు {class} సీట్లు లేవు. మరో తేదీ లేదా తరగతిని ఎంచుకోండి.',
    emptyWindow: '{date}కి రైలు బుకింగ్ ఇంకా ప్రారంభం కాలేదు. తర్వాతి తేదీ ఎంచుకోండి లేదా అలర్ట్ పెట్టండి.',
    recoveryPrompt: 'దగ్గరి తేదీ, మరో తరగతి, లేదా రైలు/విమానాన్ని ఎంచుకోండి.',
    routeSameOrigin: 'మీరు {station} వెళ్తున్నారు. ఎక్కడి నుంచి బయలుదేరుతారు?',
    routeSameDestination: 'మీరు {station} నుంచి బయలుదేరుతున్నారు. ఎక్కడికి వెళ్లాలి?',
    routeSameStation: 'ప్రారంభం, గమ్యం రెండూ {station}. వేరే ప్రారంభ స్టేషన్‌ను ఎంచుకోండి.',
    switchToFlightClass: 'సరే, విమానాలకు మారుతున్నాను. {source} నుంచి {destination}, {date}, {passengers} ప్రయాణికుడు. ఎకానమీ లేదా బిజినెస్?',
    switchToTrainClass: 'సరే, రైళ్లకు మారుతున్నాను. {source} నుంచి {destination}, {date}, {passengers} ప్రయాణికుడు. స్లీపర్ లేదా ఏసీ?',
    incompleteMode: '“{heard}” మాత్రమే విన్నాను. రైలా లేదా విమానమా?',
    askModeAgain: '{source} నుంచి {destination} అని గుర్తించాను. రైలు లేదా విమానం ఎంచుకోండి.', askModeChoices: 'ఎంచుకోండి: రైలు లేదా విమానం. ఎంపికను నొక్కవచ్చు.', askModeStartOver: 'రైలా లేదా విమానమా? వెనక్కి వెళ్లండి లేదా మొదలుపెట్టండి.', askModeStartOver2: 'ప్రయాణ రకాన్ని ఎంచుకోండి: రైలు లేదా విమానం. వెనక్కి వెళ్లండి లేదా మొదలుపెట్టండి.',
    passengerCountOnly: 'మీరు ఒక్కరేనా, లేక మరెవరైనా ఉన్నారా? ఒకటి, రెండు లేదా ముగ్గురు అని చెప్పండి.',
    passengerCountRetry: 'ఎంతమంది? ఉదాహరణ: ఒకరు, ఇద్దరు లేదా ముగ్గురు.',
    passengerCountChoices: 'ఒకటి, రెండు లేదా ముగ్గురిలో ఎంచుకోండి.',
    passengerCountDefault: 'ఒక ప్రయాణికుడిని ఎంచుకోవాలా? అవును చెప్పండి లేదా ఎంచుకోండి. వెనక్కి వెళ్లండి లేదా మొదలుపెట్టండి.'
    ,classRetry: 'ఏ తరగతి కావాలి? ఉదాహరణ: స్లీపర్ లేదా ఏసీ.',
    classChoices: 'ఎంచుకోండి: స్లీపర్, 3AC, 2AC లేదా 1AC.',
    classDefault: 'స్లీపర్ ఎంచుకోవాలా? అవును చెప్పండి లేదా ఎంచుకోండి. వెనక్కి వెళ్లండి లేదా మొదలుపెట్టండి.',
    classRetryFlight: 'ఏ క్యాబిన్ కావాలి? ఉదాహరణ: ఎకానమీ లేదా బిజినెస్.', classChoicesFlight: 'ఎంచుకోండి: ఎకానమీ లేదా బిజినెస్.', classDefaultFlight: 'ఎకానమీ ఎంచుకోవాలా? అవును చెప్పండి లేదా ఎంచుకోండి. వెనక్కి వెళ్లండి లేదా మొదలుపెట్టండి.', incompleteClass: '“{heard}” మాత్రమే విన్నాను. ఎకానమీ లేదా బిజినెస్ చెప్పండి.'
  }
};

export const stationI18n: Record<Language, Record<string, string>> = {
  hi: {
    'Kolkata': 'कोलकाता',
    'Howrah': 'हावड़ा',
    'Haora': 'हावड़ा',
    'New Delhi': 'नई दिल्ली',
    'Delhi': 'दिल्ली',
    'Mumbai': 'मुंबई',
    'Chennai': 'चेन्नई',
    'Bengaluru': 'बेंगलुरु',
    'Patna': 'पटना',
    'New Jalpaiguri': 'न्यू जलपाईगुड़ी',
    'Siliguri': 'सिलीगुड़ी',
    'Guwahati': 'गुवाहाटी',
    'Secunderabad': 'सिकंदराबाद'
  },
  bn: {
    'Kolkata': 'কলকাতা',
    'Howrah': 'হাওড়া',
    'Haora': 'হাওড়া',
    'New Delhi': 'নয়াদিল্লি',
    'Delhi': 'দিল্লি',
    'Mumbai': 'মুম্বই',
    'Chennai': 'চেন্নাই',
    'Bengaluru': 'বেঙ্গালুরু',
    'Patna': 'পাটনা',
    'New Jalpaiguri': 'নিউ জলপাইগুড়ি',
    'Siliguri': 'শিলিগুড়ি',
    'Guwahati': 'গুয়াহাটি',
    'Secunderabad': 'সেকেন্দ্রাবাদ'
  },
  ta: {
    'Kolkata': 'கொல்கத்தா',
    'Howrah': 'ஹவுரா',
    'Haora': 'ஹவுரா',
    'New Delhi': 'புது தில்லி',
    'Delhi': 'டெல்லி',
    'Mumbai': 'மும்பை',
    'Chennai': 'சென்னை',
    'Bengaluru': 'பெங்களூரு',
    'Patna': 'பாட்னா',
    'New Jalpaiguri': 'நியூ ஜல்பைகுரி',
    'Siliguri': 'சிலிகுரி',
    'Guwahati': 'குவஹாத்தி',
    'Secunderabad': 'செகந்திராபாத்'
  },
  te: {
    'Kolkata': 'కోల్‌కతా',
    'Howrah': 'హౌరా',
    'Haora': 'హౌరా',
    'New Delhi': 'న్యూ ఢిల్లీ',
    'Delhi': 'ఢిల్లీ',
    'Mumbai': 'ముంబై',
    'Chennai': 'చెన్నై',
    'Bengaluru': 'బెంగళూరు',
    'Patna': 'పాట్నా',
    'New Jalpaiguri': 'న్యూ జల్పైగురి',
    'Siliguri': 'సిలిగురి',
    'Guwahati': 'గౌహతి',
    'Secunderabad': 'సికింద్రాబాద్'
  },
  en: {
    'Kolkata': 'Kolkata',
    'Howrah': 'Howrah',
    'Haora': 'Howrah',
    'New Delhi': 'New Delhi',
    'Delhi': 'Delhi',
    'Mumbai': 'Mumbai',
    'Chennai': 'Chennai',
    'Bengaluru': 'Bengaluru',
    'Patna': 'Patna',
    'New Jalpaiguri': 'New Jalpaiguri',
    'Siliguri': 'Siliguri',
    'Guwahati': 'Guwahati',
    'Secunderabad': 'Secunderabad'
  }
};

export function formatSpokenDate(isoOrStr: string, language: Language): string {
  if (!isoOrStr) return '';
  let date: Date | undefined;
  const iso = isoOrStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) date = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12));
  else {
    const englishDate = isoOrStr.match(/^\s*(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})\s*$/);
    if (englishDate) {
      const monthDate = new Date(`${englishDate[2]} 1, 2000 UTC`);
      if (!Number.isNaN(monthDate.getTime())) date = new Date(Date.UTC(Number(englishDate[3]), monthDate.getUTCMonth(), Number(englishDate[1]), 12));
    }
  }
  if (!date || Number.isNaN(date.getTime())) return isoOrStr;
  return new Intl.DateTimeFormat(locale[language] ?? locale.en, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  }).format(date);
}

export function say(
  language: Language,
  key: string,
  values: Record<string, string | number | undefined> = {}
): string {
  const candidate = prompts[language]?.[key] ?? dialogRecoveryPrompts[language]?.[key] ?? prompts.en[key] ?? dialogRecoveryPrompts.en?.[key] ?? key;
  let out = candidate;
  for (const [k, v] of Object.entries(values)) {
    out = out.split(`{${k}}`).join(String(v ?? ''));
  }
  return out;
}

export function saySpoken(
  language: Language,
  key: string,
  values: Record<string, string | number | undefined> = {},
  variantIndex = 0
): string {
  const candidate = conversationalVariants[language]?.[key] ?? spokenPrompts[language]?.[key] ?? prompts[language]?.[key] ?? prompts.en[key] ?? key;
  let out = Array.isArray(candidate) ? candidate[variantIndex % candidate.length] : candidate;

  const transformedValues: Record<string, string> = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) {
      transformedValues[k] = '';
      continue;
    }
    let str = String(v);
    if (k === 'source' || k === 'destination') {
      str = stationI18n[language]?.[str] ?? str;
    } else if (k === 'date') {
      str = formatSpokenDate(str, language);
    } else if (k === 'pnr') {
      str = str.replace(/\D/g, '').split('').join(' ');
    } else if (k === 'class') {
      if (str === '3AC') str = language === 'hi' ? '3 ए सी' : language === 'bn' ? 'থ্রি এ সি' : language === 'ta' ? '3 ஏ சி' : language === 'te' ? '3 ఏ సి' : 'three A C';
      else if (str === '2AC') str = language === 'hi' ? '2 ए सी' : language === 'bn' ? 'টু এ সি' : language === 'ta' ? '2 ஏ சி' : language === 'te' ? '2 ఏ సి' : 'two A C';
      else if (str === 'SL') str = language === 'hi' ? 'स्लीपर' : language === 'bn' ? 'স্লিপার' : language === 'ta' ? 'ஸ்லீப்பர்' : language === 'te' ? 'స్లీపర్' : 'Sleeper';
    }
    transformedValues[k] = str;
  }

  for (const [k, v] of Object.entries(transformedValues)) {
    out = out.split(`{${k}}`).join(v);
  }

  out = out.replace(/₹\s?/g, '');
  return out;
}

export function hasConversationalVariant(language: Language, key: string): boolean {
  return Boolean(conversationalVariants[language]?.[key]?.length);
}

export function spokenVariantCount(language: Language, key: string): number {
  const candidate = conversationalVariants[language]?.[key] ?? spokenPrompts[language]?.[key] ?? prompts[language]?.[key] ?? prompts.en[key];
  return Array.isArray(candidate) ? candidate.length : candidate ? 1 : 0;
}

export function spokenPromptKeys(language: Language): string[] {
  return [...new Set([
    ...Object.keys(spokenPrompts[language] ?? {}),
    ...Object.keys(conversationalVariants[language] ?? {})
  ])];
}

export function toSpoken(text: string, language: Language): string {
  if (!text) return '';
  let out = text;
  out = out.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, m => formatSpokenDate(m, language));
  out = out.replace(/\b(\d{1,2}\s+[A-Za-z]+,?\s+\d{4})\b/g, m => formatSpokenDate(m, language));
  out = out.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_match, rawHour: string, minute: string) => {
    const hour = Number(rawHour);
    const hour12 = hour % 12 || 12;
    const period = hour < 12
      ? language === 'hi' ? 'सुबह' : language === 'bn' ? 'সকাল' : language === 'ta' ? 'காலை' : 'AM'
      : language === 'hi' ? 'शाम' : language === 'bn' ? 'বিকেল' : language === 'ta' ? 'மாலை' : 'PM';
    return `${hour12}:${minute} ${period}`;
  });
  if (language !== 'en' && stationI18n[language]) {
    for (const [enName, nativeName] of Object.entries(stationI18n[language])) {
      out = out.replace(new RegExp(`\\b${enName}\\b`, 'g'), nativeName);
    }
  }
  if (language === 'hi') {
    out = out.replace(/₹\s*(\d+)/g, '$1 रुपये');
  } else if (language === 'bn') {
    out = out.replace(/₹\s*(\d+)/g, '$1 টাকা');
  } else if (language === 'ta') {
    out = out.replace(/₹\s*(\d+)/g, '$1 ரூபாய்');
  } else if (language === 'te') {
    out = out.replace(/₹\s*(\d+)/g, '$1 రూపాయలు');
  } else {
    out = out.replace(/₹\s*(\d+)/g, '$1 rupees');
  }
  out = out.replace(/\b(\d{10})\b/g, m => m.split('').join(' '));
  out = out.replace(/\b(?:HWH|KOAA|NDLS|MAS|CSMT|PNBE|SBC|DEL|BOM|CCU|MAA|BLR|PAT|GHY|NJP|SC|HYD)\b/g, code => code.split('').join(' '));
  if (language === 'hi') {
    out = out.replace(/\b3AC\b/gi, '3 ए सी').replace(/\b2AC\b/gi, '2 ए सी').replace(/\bSL\b/g, 'स्लीपर');
  } else if (language === 'bn') {
    out = out.replace(/\b3AC\b/gi, 'থ্রি এ সি').replace(/\b2AC\b/gi, 'টু এ সি').replace(/\bSL\b/g, 'স্লিপার');
  } else if (language === 'ta') {
    out = out.replace(/\b3AC\b/gi, '3 ஏ சி').replace(/\b2AC\b/gi, '2 ஏ சி').replace(/\bSL\b/g, 'ஸ்லீப்பர்');
  } else if (language === 'te') {
    out = out.replace(/\b3AC\b/gi, '3 ఏ సి').replace(/\b2AC\b/gi, '2 ఏ సి').replace(/\bSL\b/g, 'స్లీపర్');
  } else {
    out = out.replace(/\b3AC\b/gi, 'three A C').replace(/\b2AC\b/gi, 'two A C').replace(/\bSL\b/g, 'sleeper');
  }
  out = out.replace(/[₹✦●•·]/g, ' ').replace(/\s+/g, ' ');
  return out.trim();
}

export function formatForSpeech(text: string, language: Language): string {
  return toSpoken(text, language);
}

const emptySearch={en:'No {mode} for {source} to {destination} on {date}. Say “change origin” or “change destination”.',hi:'{date} को {source} से {destination} तक {mode} उपलब्ध नहीं हैं। “शुरुआत बदलें” या “मंज़िल बदलें” कहें।',bn:'{date} তারিখে {source} থেকে {destination} পর্যন্ত {mode} নেই। “শুরু বদলান” বা “গন্তব্য বদলান” বলুন।',ta:'{date} அன்று {source} முதல் {destination} வரை {mode} இல்லை. “தொடக்கத்தை மாற்று” அல்லது “சேருமிடத்தை மாற்று” என்று சொல்லுங்கள்.',te:'{date} నాడు {source} నుంచి {destination} వరకు {mode} లేవు. “ప్రారంభ స్థలాన్ని మార్చు” లేదా “గమ్యాన్ని మార్చు” అని చెప్పండి.'};
const passengerCategoryQuestions: Record<Language, string> = {
  en: 'How many adults, children and infants? For example, 2 adults and 1 child.',
  hi: 'कितने वयस्क, बच्चे और शिशु हैं? जैसे, 2 वयस्क और 1 बच्चा।',
  bn: 'কতজন প্রাপ্তবয়স্ক, শিশু ও নবজাতক? যেমন, 2 প্রাপ্তবয়স্ক ও 1 শিশু।',
  ta: 'எத்தனை பெரியவர்கள், குழந்தைகள், சிசுக்கள்? உதாரணம், 2 பெரியவர்கள் மற்றும் 1 குழந்தை.',
  te: 'ఎంత మంది పెద్దలు, పిల్లలు, శిశువులు? ఉదాహరణకు, 2 పెద్దలు, 1 పిల్లలు.'
};
for (const language of Object.keys(passengerCategoryQuestions) as Language[]) {
  prompts[language].askPassengerCategories = passengerCategoryQuestions[language];
}
for(const language of Object.keys(emptySearch) as Language[]) prompts[language].emptySearch=emptySearch[language];

const flightQuestions = {
 en:['One way or round trip?','Which date will you return?','Which flight would you like?'],
 hi:['एक तरफ या वापसी भी?','वापसी किस तारीख को है?','कौन सी उड़ान चुनेंगे?'],
 bn:['একমুখী নাকি ফিরতি যাত্রাও আছে?','কোন তারিখে ফিরবেন?','কোন বিমানটি নেবেন?'],
 ta:['ஒருவழி பயணமா அல்லது திரும்பவும் வேண்டுமா?','திரும்பும் தேதி என்ன?','எந்த விமானம் வேண்டும்?'],
 te:['వన్ వే లేదా తిరుగు ప్రయాణమా?','తిరుగు తేదీ ఏది?','ఏ విమానం కావాలి?']
};
for(const lang of Object.keys(flightQuestions) as Language[]){
 const [askTripType,askReturnDate,chooseFlight]=flightQuestions[lang];
 Object.assign(prompts[lang],{askTripType,askReturnDate,chooseFlight});
}

export const searchMessages = {
  en: ['Seats are available.', 'I found available seats.'],
  hi: ['सीटें उपलब्ध हैं।', 'मुझे उपलब्ध सीटें मिलीं।'],
  bn: ['আসন পাওয়া যাচ্ছে।', 'আমি খালি আসন পেয়েছি।'],
  ta: ['இடங்கள் உள்ளன.', 'காலியான இடங்களைக் கண்டேன்.'],
  te: ['సీట్లు అందుబాటులో ఉన్నాయి.', 'ఖాళీ సీట్లు దొరికాయి.']
} satisfies Record<Language, string[]>;
