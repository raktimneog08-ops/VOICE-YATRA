export const stations = [
  { name: 'Howrah', code: 'HWH', aliases: ['Howrah', 'Haora', 'হাওড়া', 'हावड़ा', 'ஹவுரா', 'హౌరా'] },
  { name: 'Kolkata', code: 'KOAA', aliases: ['Kolkata', 'Calcutta', 'কলকাতা', 'कोलकाता', 'கொல்கத்தா', 'కోల్‌కతా'] },
  { name: 'New Delhi', code: 'NDLS', aliases: ['New Delhi', 'Delhi', 'नई दिल्ली', 'दिल्ली', 'নয়াদিল্লি', 'দিল্লি', 'புது தில்லி', 'டெல்லி', 'న్యూ ఢిల్లీ', 'ఢిల్లీ'] },
  { name: 'Chennai', code: 'MAS', aliases: ['Chennai', 'Madras', 'சென்னை', 'चेन्नई', 'சென்னைய', 'చెన్నై'] },
  { name: 'Mumbai', code: 'CSMT', aliases: ['Mumbai', 'Bombay', 'मुंबई', 'মুম্বই', 'மும்பை', 'ముంబై'] },
  { name: 'Patna', code: 'PNBE', aliases: ['Patna', 'पटना', 'পাটনা', 'பாட்னா', 'పాట్నా'] },
  { name: 'Bengaluru', code: 'SBC', aliases: ['Bengaluru', 'Bangalore', 'बेंगलुरु', 'பெங்களூரு', 'বেঙ্গালুরু', 'బెంగళూరు'] },
  { name: 'New Jalpaiguri', code: 'NJP', aliases: ['New Jalpaiguri', 'NJP', 'Siliguri', 'জলপাইগুড়ি', 'सिलीगुड़ी', 'न्यू जलपाईगुड़ी', 'শিলিগুড়ি', 'சிலிகுரி', 'న్యూ జల్పైగురి', 'సిలిగురి'] },
  { name: 'Guwahati', code: 'GHY', aliases: ['Guwahati', 'Gauhati', 'गुवाहाटी', 'গুয়াহাটি', 'குவஹாத்தி', 'గౌహతి'] },
  { name: 'Secunderabad', code: 'SC', aliases: ['Secunderabad', 'Hyderabad', 'सिकंदराबाद', 'हैदराबाद', 'செகந்திராபாத்', 'హైదరాబాద్', 'సికింద్రాబాద్'] }
];

export const trains = [
  {
    name: 'Rajdhani Express',
    number: '12301',
    departure: '16:55',
    arrival: '10:05',
    duration: '17h 10m',
    class: '3AC',
    fare: 1850,
    seats: 12,
    delay: 25,
    platform: 9,
    classes: {
      '3AC': { fare: 1850, seats: 12 },
      '2AC': { fare: 2650, seats: 6 },
      '1AC': { fare: 4450, seats: 2 }
    }
  },
  {
    name: 'Poorva Express',
    number: '12303',
    departure: '08:10',
    arrival: '06:05',
    duration: '21h 55m',
    class: 'SL',
    fare: 720,
    seats: 0,
    waitlist: 45,
    delay: 0,
    platform: 5,
    classes: {
      'SL': { fare: 720, seats: 0, waitlist: 45 },
      '3AC': { fare: 1720, seats: 8 },
      '2AC': { fare: 2480, seats: 4 }
    }
  },
  {
    name: 'Duronto Express',
    number: '12259',
    departure: '20:30',
    arrival: '12:45',
    duration: '16h 15m',
    class: '2AC',
    fare: 2400,
    seats: 0,
    waitlist: 10,
    delay: 0,
    platform: 3,
    classes: {
      'SL': { fare: 690, seats: 18 },
      '3AC': { fare: 1790, seats: 15 },
      '2AC': { fare: 2400, seats: 0, waitlist: 10 }
    }
  }
];

export const flights = [
  {
    name: 'IndiGo',
    number: '6E 205',
    departure: '06:10',
    arrival: '08:45',
    duration: '2h 35m',
    fare: 3450,
    class: 'Economy',
    seats: 18,
    classes: {
      'Economy': { fare: 3450, seats: 18 },
      'Business': { fare: 7800, seats: 4 }
    }
  },
  {
    name: 'Air India',
    number: 'AI 773',
    departure: '09:30',
    arrival: '12:15',
    duration: '2h 45m',
    fare: 4200,
    class: 'Economy',
    seats: 6,
    classes: {
      'Economy': { fare: 4200, seats: 6 },
      'Business': { fare: 9200, seats: 2 }
    }
  },
  {
    name: 'Akasa',
    number: 'QP 1142',
    departure: '14:45',
    arrival: '17:30',
    duration: '2h 45m',
    fare: 3800,
    class: 'Economy',
    seats: 12,
    classes: {
      'Economy': { fare: 3800, seats: 12 },
      'Business': { fare: 8400, seats: 3 }
    }
  }
];

export const vocabulary =
  'Howrah, Haora, Kolkata, New Delhi, Rajdhani, Poorva, Duronto, PNR, 3AC, SL, 2AC, Siliguri, New Jalpaiguri, NJP, Guwahati, Secunderabad';
