import { TEST_PLACE_ALIASES } from './testRoutes.js';

const baseStations = [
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

export const stations = [...baseStations, ...TEST_PLACE_ALIASES];

const stationCityGroups: Record<string, string> = {
  HWH: 'Kolkata', KOAA: 'Kolkata', NDLS: 'Delhi', MAS: 'Chennai', CSMT: 'Mumbai',
  PNBE: 'Patna', SBC: 'Bengaluru', NJP: 'Siliguri', GHY: 'Guwahati', SC: 'Hyderabad',
  JP: 'Rajasthan', GGR: 'Gagargaon', GOA: 'Goa', PUNE: 'Pune',
  ADI: 'Ahmedabad', ST: 'Surat', LKO: 'Lucknow', BSB: 'Varanasi', ERS: 'Kochi', TVC: 'Thiruvananthapuram'
};

export function sameStationOrCity(firstCode?: string, secondCode?: string): boolean {
  if (!firstCode || !secondCode) return false;
  if (firstCode === secondCode) return true;
  return Boolean(stationCityGroups[firstCode] && stationCityGroups[firstCode] === stationCityGroups[secondCode]);
}

const localizedStationNames: Record<string, Record<'en' | 'hi' | 'bn' | 'ta' | 'te', string>> = {
  HWH: { en: 'Howrah', hi: 'हावड़ा', bn: 'হাওড়া', ta: 'ஹௌரா', te: 'హౌరా' },
  KOAA: { en: 'Kolkata', hi: 'कोलकाता', bn: 'কলকাতা', ta: 'கொல்கத்தা', te: 'కోల్‌కతా' },
  NDLS: { en: 'New Delhi', hi: 'नई दिल्ली', bn: 'নয়াদিল্লি', ta: 'புது தில்லி', te: 'న్యూ ఢిల్లీ' },
  MAS: { en: 'Chennai', hi: 'चेन्नई', bn: 'சென்னை', ta: 'சென்னை', te: 'చెన్నై' },
  CSMT: { en: 'Mumbai', hi: 'मुंबई', bn: 'মুম্বই', ta: 'மும்பை', te: 'ముంబై' },
  PNBE: { en: 'Patna', hi: 'पटना', bn: 'পাটনা', ta: 'பாட்னா', te: 'పాట్నా' },
  SBC: { en: 'Bengaluru', hi: 'बेंगलुरु', bn: 'বেঙ্গালুরু', ta: 'பெங்களூரு', te: 'బెంగళూరు' },
  NJP: { en: 'New Jalpaiguri', hi: 'न्यू जलपाईगुड़ी', bn: 'নিউ জলপাইগুড়ি', ta: 'நியூ ஜல்பைகுரி', te: 'న్యూ జల్పైగురి' },
  GHY: { en: 'Guwahati', hi: 'गुवाहाटी', bn: 'গুয়াহাটি', ta: 'குவஹாத்தி', te: 'గౌহతి' },
  SC: { en: 'Secunderabad', hi: 'सिकंदराबाद', bn: 'সেকেন্দ্রাবাদ', ta: 'செகந்திராபாத்', te: 'సికింద్రాబాద్' },
  JP: { en: 'Rajasthan', hi: 'राजस्थान', bn: 'রাজস্থান', ta: 'ராஜஸ்தான்', te: 'రాజస్థాన్' },
  GGR: { en: 'Gagargaon', hi: 'गगरगाँव', bn: 'গগরগাঁও', ta: 'ககர்காவ்', te: 'గగర్‌గావ్' },
  GOA: { en: 'Goa', hi: 'गोवा', bn: 'গোয়া', ta: 'கோவா', te: 'గోవా' },
  PUNE: { en: 'Pune', hi: 'पुणे', bn: 'পুনে', ta: 'புனே', te: 'పుణె' },
  ADI: { en: 'Ahmedabad', hi: 'अहमदाबाद', bn: 'আহমেদাবাদ', ta: 'அகமதாபாத்', te: 'అహ్మదాబాద్' },
  ST: { en: 'Surat', hi: 'सूरत', bn: 'সুরাট', ta: 'சூரத்', te: 'సూరత్' },
  LKO: { en: 'Lucknow', hi: 'लखनऊ', bn: 'লখনউ', ta: 'லக்னோ', te: 'లక్నో' },
  BSB: { en: 'Varanasi', hi: 'वाराणसी', bn: 'বারাণসী', ta: 'வாரணாசி', te: 'వారణాసి' },
  ERS: { en: 'Kochi', hi: 'कोच्चि', bn: 'কোচি', ta: 'கொச்சி', te: 'కొచ్చి' },
  TVC: { en: 'Thiruvananthapuram', hi: 'तिरुवनंतपुरम', bn: 'তিরুবনন্তপুরম', ta: 'திருவனந்தபுரம்', te: 'తిరువనంతపురం' }
};

export function stationFromCodeOrAlias(value: string) {
  const normalized = value.trim().toLocaleLowerCase();
  return stations.find(item => item.code.toLocaleLowerCase() === normalized || item.name.toLocaleLowerCase() === normalized || item.aliases.some(alias => alias.toLocaleLowerCase() === normalized));
}

export function stationName(code: string): string {
  return stations.find(item => item.code === code)?.name ?? code;
}

export function stationDisplayName(code: string, language: 'en' | 'hi' | 'bn' | 'ta' | 'te' = 'en'): string {
  return localizedStationNames[code]?.[language] ?? stationName(code);
}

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
