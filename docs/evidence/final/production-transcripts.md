# Earlier conversation replays against the production build

Production URL: http://localhost:4173
Build: v1.0.0 · 7e12dfda22 · 2026-11-29T12:20:41.627Z
Interpreter: deterministic local mode (Gemini disabled for reproducible replay); server and client are the production build.
Five requested conversations plus the late-origin regression use the production `/api/turn` route. Local parser only; live Gemini was unavailable at HTTP 429.

## Regression outcomes

- PASS — Bengali booking switched to Hindi; “kal” filled the pending date: 2026-11-30.
- PASS — Delhi to Delhi returned route-conflict with no options/search.
- PASS — “Book a flight” at the class question preserved KOAA → NDLS, date 2027-01-01, and 1 passenger.
- PASS — Original long date-range conversation retained the frame, explicitly accepted the nearest-origin default (PNBE), and returned 4 day cards.
- PASS — Valid Kolkata → Delhi date range returned 4 day cards.
- PASS — A range entered before the origin displayed 6 origin chips; Kolkata then triggered four day cards immediately.


## Bengali booking, Hindi language switch, and short date answer

A: Namaste! I can book trains and flights and tell you about delays. What would you like?
U: কলকাতা থেকে ট্রেনে যেতে চাই
A: বুঝেছি, কলকাতা, ট্রেন। কোথায় যেতে চান?
U: দিল্লি
A: কোন তারিখের যাত্রা দেখব?
U: switch to Hindi
A: ठीक है, अब मैं हिंदी में बात करूँगा।
U: kal
A: समझ गया, 30 नवंबर 2026। कोलकाता से नई दिल्ली, 30 November 2026। क्या यह सही है?

## Delhi to Delhi asks for a different origin

A: Namaste! I can book trains and flights and tell you about delays. What would you like?
U: take me to delhi
A: Got it, New Delhi. Would you like to book a train ticket or a flight ticket?
U: flight
A: Got it, flights. Where are you starting from?
U: delhi
A: You're already going to Delhi. Where are you leaving from?

## Book a flight at the train class question

A: Namaste! I can book trains and flights and tell you about delays. What would you like?
U: Book a train from Kolkata to Delhi on 1 January
A: Got it, Kolkata, New Delhi, 1 January 2027, trains. Kolkata to New Delhi, 1 January 2027. Is that correct?
U: yes
A: How many passengers should I include?
U: 1
A: Got it, one passenger. Would you prefer Sleeper or AC class?
U: Book a flight
A: Sure, flights it is. Kolkata to New Delhi, 1 January 2027, one passenger. One way or round trip?

## Original between 2 to 5 January transcript

A: Namaste! I can book trains and flights and tell you about delays. What would you like?
U: take me to delhi
A: Got it, New Delhi. Would you like to book a train ticket or a flight ticket?
U: flight
A: Got it, flights. Where are you starting from?
U: delhi
A: You're already going to Delhi. Where are you leaving from?
U: 2 January
A: Got it, 2 January 2027. Where will you be leaving from? For example, Kolkata or Mumbai.
U: one way
A: Got it, one way. Which city should I use as your starting point? Choose one below.
U: 1 adult
A: Got it, one adult. Shall I use Patna?
U: business
A: Got it, Business. Shall I use Patna?
U: book a train ticket than
A: Sure, trains it is. New Delhi, 2 January 2027, one adult. Where are you starting from?
U: sleeper
A: Got it, Sleeper. Shall I use Patna?
U: ac
A: Got it, 3AC. Shall I use Patna?
U: 3 jan
A: Got it, 3 January 2027. Shall I use Patna?
U: yes
A: Got it, Patna. Patna to New Delhi, 3 January 2027. Is that correct?
U: tell me available services in between 2 to 5 January
A: Got it, 2 January 2027 to 5 January 2027. I found the day-by-day options.

## Valid Kolkata to Delhi date-range availability

A: Namaste! I can book trains and flights and tell you about delays. What would you like?
U: Book a train from Kolkata to Delhi between 2 to 5 January
A: Got it, 2 January 2027 to 5 January 2027. I found the day-by-day options.

## Date range waits for origin, then searches as soon as it arrives

A: Namaste! I can book trains and flights and tell you about delays. What would you like?
U: take me to Delhi
A: Got it, New Delhi. Would you like to book a train ticket or a flight ticket?
U: train
A: Got it, trains. Where are you starting from?
U: between 2 to 5 January
A: Got it, 2 January 2027 to 5 January 2027. I’ll check 2 January 2027 to 5 January 2027 once I know where you’re leaving from. Choose an origin below.
U: Kolkata
A: Got it, 2 January 2027 to 5 January 2027. I found the day-by-day options.
