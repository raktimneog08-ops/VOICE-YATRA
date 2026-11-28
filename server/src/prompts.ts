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

export const prompts: Record<Language, Record<string, string>> = {
  en: {
    welcome: 'Your journey, in your words.',
    valueLine: 'Book trains and check delays by voice, in Hindi, Bengali, Tamil or English.',
    heroBadge: 'INDIA · TRAIN FIRST',
    brand: 'VoiceYatra',
    assistantSub: 'VOICE TRAVEL ASSISTANT',

    statusSarvam: 'Sarvam active',
    statusSarvamTip: 'Using Sarvam AI Saaras v4 STT & Bulbul neural voices',
    statusWhisper: 'Whisper active',
    statusWhisperTip: 'Using server-side Groq Whisper for speech recognition',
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
    statusWhisper: 'व्हिस्पर सक्रिय',
    statusWhisperTip: 'आवाज़ पहचान के लिए सर्वर-साइड व्हिस्पर सक्रिय है',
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
    statusWhisper: 'হুইস্পার সক্রিয়',
    statusWhisperTip: 'ভয়েস চেনার জন্য সার্ভার-সাইড হুইস্পার সক্রিয়',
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
    statusWhisper: 'விஸ்பர் செயலில்',
    statusWhisperTip: 'குரல் அறிதலுக்கான சர்வர் விஸ்பர் செயலில் உள்ளது',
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
    statusWhisper: 'విస్పర్ క్రియాశీలం',
    statusWhisperTip: 'సర్వర్-సైడ్ గ్రోక్ విస్పర్',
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
  const m = isoOrStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const day = parseInt(m[3], 10);
    const month = parseInt(m[2], 10);
    const months: Record<Language, string[]> = {
      hi: ['', 'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
      bn: ['', 'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
      ta: ['', 'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'],
      te: ['', 'జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెప్టెంబరు', 'అక్టోబరు', 'నవంబరు', 'డిసెంబరు'],
      en: ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    };
    const monthName = months[language]?.[month] || months.en[month];
    if (language === 'bn') {
      const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
      const bnDay = String(day).split('').map(d => bnDigits[parseInt(d, 10)]).join('');
      return `${bnDay} ${monthName}`;
    }
    return `${day} ${monthName}`;
  }
  return isoOrStr;
}

export function say(
  language: Language,
  key: string,
  values: Record<string, string | number | undefined> = {}
): string {
  const candidate = prompts[language]?.[key] ?? prompts.en[key] ?? key;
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
  const candidate = spokenPrompts[language]?.[key] ?? prompts[language]?.[key] ?? prompts.en[key] ?? key;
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

export function formatForSpeech(text: string, language: Language): string {
  if (!text) return '';
  let out = text;
  out = out.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, m => formatSpokenDate(m, language));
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
