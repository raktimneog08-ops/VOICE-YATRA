import { stations, trains, flights } from './mockData.js';
import type { Language } from './prompts.js';

export type Intent =
  | 'BOOK_TRAIN'
  | 'CHECK_AVAILABILITY'
  | 'SET_ALERT'
  | 'DELAY_STATUS'
  | 'BOOK_FLIGHT'
  | 'YES'
  | 'NO'
  | 'CORRECTION'
  | 'REPEAT'
  | 'CANCEL'
  | 'CHANGE_LANGUAGE'
  | 'HELP'
  | 'PAY_NOW'
  | 'SELECT_OPTION'
  | 'UNKNOWN';

export type Slots = {
  booking_type?: 'train' | 'flight';
  source?: string;
  destination?: string;
  station_name?: string;
  date?: string;
  date_range?: { start: string; end: string };
  is_past_date?: boolean;
  passenger_count?: number;
  passenger_categories?: { adults: number; children: number; infants: number };
  trip_type?: 'one_way' | 'round_trip';
  return_date?: string;
  class?: string;
  passenger_name?: string;
  age?: number;
  gender?: string;
  train_choice?: string;
  flight_choice?: string;
  language?: Language;
  selected_index?: number;
  is_correction?: boolean;
  correction_field?: 'destination' | 'source' | 'date' | 'passenger_count' | 'class';
  correction_value?: any;
};

export type DateRange = { start: string; end: string };

export function parseDateRangeDetail(text: string): DateRange | undefined {
  const todayText = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const today = new Date(`${todayText}T12:00:00+05:30`);
  const toIso = (date: Date) => date.toISOString().slice(0, 10);
  const rangeMatch = text.toLowerCase().match(/(?:between\s+)?(\d{1,2})(?:st|nd|rd|th)?\s*(?:to|through|until|[-–])\s*(\d{1,2})(?:st|nd|rd|th)?\s*(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|october|oct|november|nov|december|dec)\b(?:\s+(\d{4}))?/i);
  if (rangeMatch) {
    const months: Record<string, number> = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
    const firstDay = Number(rangeMatch[1]); const lastDay = Number(rangeMatch[2]);
    const month = months[rangeMatch[3].toLowerCase()];
    let year = Number(rangeMatch[4] || today.getFullYear());
    if (!rangeMatch[4] && month < today.getMonth() + 1) year++;
    let first = new Date(Date.UTC(year, month - 1, firstDay));
    const last = new Date(Date.UTC(year, month - 1, lastDay));
    if (!rangeMatch[4] && first > last) first = new Date(Date.UTC(year - 1, month - 1, firstDay));
    if (first.getUTCDate() !== firstDay || last.getUTCDate() !== lastDay || toIso(last) < todayText) return undefined;
    return { start: toIso(first), end: toIso(last) };
  }
  const start = new Date(today);
  if (/\bnext\s+week\b/i.test(text)) {
    const daysToMonday = (8 - today.getDay()) % 7 || 7;
    start.setDate(today.getDate() + daysToMonday);
    const end = new Date(start); end.setDate(start.getDate() + 6);
    return { start: toIso(start), end: toIso(end) };
  }
  if (/\bthis\s+weekend\b/i.test(text)) {
    const daysToSaturday = (6 - today.getDay() + 7) % 7 || 7;
    start.setDate(today.getDate() + daysToSaturday);
    const end = new Date(start); end.setDate(start.getDate() + 1);
    return { start: toIso(start), end: toIso(end) };
  }
  return undefined;
}

export function parseDateDetail(text: string, options: { allowDayOnly?: boolean } = {}): { date?: string; isPast?: boolean } {
  const validDate = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  };
  const digits = text
    .replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d)))
    .replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[௦-௯]/g, d => String('௦௧௨௩௪௫௬௭௮௯'.indexOf(d)))
    .replace(/[౦-౯]/g, d => String('౦౧౨౩౪౫౬౭౮౯'.indexOf(d)));
  const s = digits.toLowerCase();
  const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const now = new Date(todayIso + 'T00:00:00Z');
  const add = (n: number) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  // Past dates
  if (/\b(yesterday|past)\b|গতকাল|நேற்று|నిన్న/.test(s)) {
    return { date: add(-1), isPast: true };
  }

  if (/\b(aaj|inniku)\b/.test(s)) return { date: add(0), isPast: false };

  // Relative tomorrow / day after tomorrow
  if (/\b(day after tomorrow|parson|porshu)\b|परसों|পরশু|நாளை மறுநாள்|ఎల్లుండి/.test(s)) {
    return { date: add(2), isPast: false };
  }
  if (/\b(tomorrow|kal|naalai)\b|कल|আগামীকাল|কাল|நாளை|రేపు/.test(s)) {
    return { date: add(1), isPast: false };
  }

  // Weekdays (0: Sunday, 1: Monday, ... 6: Saturday)
  const weekdayMap: Record<string, number> = {
    sunday: 0, रविवार: 0, রবিবার: 0, ஞாயிறு: 0, ఆదివారం: 0,
    monday: 1, somvar: 1, সোমবার: 1, திங்கள்: 1, సోమవారం: 1,
    tuesday: 2, मंगलवार: 2, মঙ্গলবার: 2, செவ்வாய்: 2, మంగళవారం: 2,
    wednesday: 3, बुधवार: 3, বুধবার: 3, புதன்: 3, బుధవారం: 3,
    thursday: 4, गुरुवार: 4, बृहस्पतिवार: 4, வியாழன்: 4, గురువారం: 4,
    friday: 5, शुक्रवार: 5, শুক্রবার: 5, வெள்ளி: 5, శుక్రవారం: 5,
    saturday: 6, शनिवार: 6, শনিবার: 6, சனி: 6, శనివారం: 6
  };

  for (const [name, targetDay] of Object.entries(weekdayMap)) {
    if (s.includes(name)) {
    const isNext = s.includes('next') || s.includes('agle') || s.includes('अगले') || s.includes('পরের') || s.includes('அடுத்த') || s.includes('వచ్చే');
      const currentDay = now.getUTCDay();
      let diff = targetDay - currentDay;
      if (diff <= 0) diff += 7;
      if (isNext) diff += 7;
      return { date: add(diff), isPast: false };
    }
  }

  // Month map across en, hi, bn, ta, te
  const monthMap: Record<string, number> = {
    january: 1, jan: 1, जनवरी: 1, জানুয়ারি: 1, ஜனவரி: 1, జనవరి: 1,
    february: 2, feb: 2, फ़रवरी: 2, फरवरी: 2, ফেব্রুয়ারি: 2, பிப்ரவரி: 2, ఫిబ్రవరి: 2,
    march: 3, mar: 3, मार्च: 3, মার্চ: 3, மார்ச்: 3, మార్చి: 3,
    april: 4, apr: 4, अप्रैल: 4, এপ্রিল: 4, ஏப்ரல்: 4, ఏప్రిల్: 4,
    may: 5, मई: 5, মে: 5, மே: 5, మే: 5,
    june: 6, jun: 6, जून: 6, জুন: 6, ஜூன்: 6, జూన్: 6,
    july: 7, jul: 7, जुलाई: 7, জুলাই: 7, ஜூலை: 7, జూలై: 7,
    august: 8, aug: 8, अगस्त: 8, আগস্ট: 8, ஆகஸ்ட்: 8, ఆగస్టు: 8,
    september: 9, sep: 9, सितंबर: 9, সেপ্টেম্বর: 9, செப்டம்பர்: 9, సెప్టెంబరు: 9,
    october: 10, oct: 10, अक्टूबर: 10, অক্টোবর: 10, அக்டோபர்: 10, అక్టోబరు: 10,
    november: 11, nov: 11, नवंबर: 11, নভেম্বর: 11, நவம்பர்: 11, నవంబరు: 11,
    december: 12, dec: 12, दिसंबर: 12, ডিসেম্বর: 12, டிசம்பர்: 12, డిసెంబరు: 12
  };
  const monthPattern = Object.keys(monthMap)
    .sort((a, b) => b.length - a.length)
    .join('|');

  const ordinalDayMap: Record<string, number> = {
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
    eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, seventeen: 17,
    eighteenth: 18, nineteenth: 19, twentieth: 20,
    'twenty-first': 21, 'twenty first': 21, 'twenty-second': 22, 'twenty second': 22,
    'twenty-third': 23, 'twenty third': 23, 'twenty-fourth': 24, 'twenty fourth': 24,
    'twenty-fifth': 25, 'twenty fifth': 25, 'twenty-sixth': 26, 'twenty sixth': 26,
    'twenty-seventh': 27, 'twenty seventh': 27, 'twenty-eighth': 28, 'twenty eighth': 28,
    'twenty-ninth': 29, 'twenty ninth': 29, thirtieth: 30,
    'thirty-first': 31, 'thirty first': 31
  };
  const ordinalWordPattern = Object.keys(ordinalDayMap)
    .sort((a, b) => b.length - a.length)
    .join('|');
  const parseDayToken = (raw: string): number => {
    const cleaned = raw.trim().toLowerCase().replace(/(?:st|nd|rd|th)$/i, '');
    if (/^\d{1,2}$/.test(cleaned)) return Number(cleaned);
    return ordinalDayMap[raw.trim().toLowerCase()] ?? 0;
  };
  const resolveMonthYear = (mon: number, explicitYear?: string): number => {
    if (explicitYear) return Number(explicitYear);
    let year = now.getUTCFullYear();
    if (mon < now.getUTCMonth() + 1) year++;
    return year;
  };

  const m1 = s.match(
    new RegExp(`\\b(\\d{1,2}(?:st|nd|rd|th)?|${ordinalWordPattern})\\s*(?:of\\s+)?(${monthPattern})(?:\\s+(\\d{4}))?\\b`, 'i')
  );
  if (m1) {
    const day = parseDayToken(m1[1]);
    const mon = monthMap[m1[2].toLowerCase()];
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12) {
      const year = resolveMonthYear(mon, m1[3]);
      const dateStr = `${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return validDate(dateStr) ? { date: dateStr, isPast: dateStr < todayIso } : {};
    }
  }

  const m2 = s.match(
    new RegExp(`\\b(${monthPattern})\\s*(?:the\\s+)?(\\d{1,2}(?:st|nd|rd|th)?|${ordinalWordPattern})(?:\\s+(\\d{4}))?\\b`, 'i')
  );
  if (m2) {
    const mon = monthMap[m2[1].toLowerCase()];
    const day = parseDayToken(m2[2]);
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12) {
      const year = resolveMonthYear(mon, m2[3]);
      const dateStr = `${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return validDate(dateStr) ? { date: dateStr, isPast: dateStr < todayIso } : {};
    }
  }

  const iso = s.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (iso) return validDate(iso[0]) ? { date: iso[0], isPast: iso[0] < todayIso } : {};
  const numeric = s.match(/\b(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{4}))?/);
  if (numeric) {
    let y = Number(numeric[3] || now.getUTCFullYear());
    const mo = Number(numeric[2]);
    if (!numeric[3] && mo < now.getUTCMonth() + 1) y++;
    const dateStr = `${y}-${String(mo).padStart(2, '0')}-${String(Number(numeric[1])).padStart(2, '0')}`;
    return validDate(dateStr) ? { date: dateStr, isPast: dateStr < todayIso } : {};
  }

  if (options.allowDayOnly) {
    const stripped = s.trim().replace(/^(?:on\s+)?(?:the\s+)?/i, '').replace(/[.!?]+$/, '').trim();
    const dayMatch = stripped.match(new RegExp(`^(\\d{1,2}(?:st|nd|rd|th)?|${ordinalWordPattern})$`, 'i'));
    const day = dayMatch ? parseDayToken(dayMatch[1]) : 0;
    if (day >= 1 && day <= 31) {
      for (let offset = 0; offset <= 12; offset++) {
        const monthDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
        const year = monthDate.getUTCFullYear();
        const month = monthDate.getUTCMonth() + 1;
        const candidate = new Date(Date.UTC(year, month - 1, day));
        if (candidate.getUTCMonth() + 1 !== month) continue;
        const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        if (isoDate >= todayIso) return { date: isoDate, isPast: false };
      }
    }
  }

  return {};
}

export function parseDate(text: string): string | undefined {
  return parseDateDetail(text).date;
}

export function station(text: string): string | undefined {
  const normalized = text.toLocaleLowerCase();
  for (const st of stations) {
    for (const a of st.aliases) {
      if (normalized.includes(a.toLocaleLowerCase())) return st.code;
    }
  }
  if (normalized.includes('दिल्ली') || normalized.includes('দিল্লি') || normalized.includes('டெல்லி') || normalized.includes('ఢిల్లీ')) return 'NDLS';
  if (normalized.includes('कोलकाता') || normalized.includes('কলকাতা') || normalized.includes('கொல்கத்தா') || normalized.includes('కోల్‌కతা')) return 'KOAA';
  if (normalized.includes('हावड़ा') || normalized.includes('হাওড়া') || normalized.includes('ஹவுரா') || normalized.includes('ஹௌரா') || normalized.includes('హౌరా') || normalized.includes('haora')) return 'HWH';
  if (normalized.includes('సిలిగురి') || normalized.includes('শিলিগুড়ি') || normalized.includes('सिलीगुड़ी') || normalized.includes('siliguri')) return 'NJP';
  if (normalized.includes('గౌహతి') || normalized.includes('গুয়াহাটি') || normalized.includes('गुवाहाटी') || normalized.includes('guwahati') || normalized.includes('gauhati')) return 'GHY';
  return undefined;
}

export function parsePassengerCount(text: string): number | undefined {
  const s = text.toLowerCase().trim();
  const wordMap: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
    एक: 1, ek: 1, दो: 2, do: 2, तीन: 3, teen: 3, चार: 4, char: 4, पांच: 5,
    এক: 1, একজন: 1, একা: 1, দুই: 2, দুজন: 2, dui: 2, তিন: 3, tin: 3, চার: 4, পাঁচ: 5,
    ஒன்று: 1, ஒருவர்: 1, ondru: 1, இரண்டு: 2, இருவர்: 2, rendu: 2, மூன்று: 3, moonu: 3, நான்கு: 4, naangu: 4, ஐந்து: 5,
    ఒకటి: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5,
    ఒక: 1, ఇద్దరు: 2, ముగ్గురు: 3, నలుగురు: 4
  };

  if (wordMap[s] !== undefined) return wordMap[s];
  if (/^(?:मैं अकेला|मैं अकेली|अकेला|अकेली)$/.test(s)) return 1;

  if (/\b(me and my wife|me and my husband|couple|two of us)\b/i.test(s)) return 2;
  if (/\b(single|alone|just me|myself|only me|ekjon|akela)\b/i.test(s) || /শুধু আমি|আমি একা|நான் மட்டும்/.test(s)) return 1;

  const corr = s.match(/(?:make it|change to|instead of\s+\w+\s+(?:make it|take))\s*(\d+|[a-z\u0900-\u0D7F]+)/i);
  if (corr) {
    const raw = corr[1];
    if (/^\d+$/.test(raw)) return Number(raw);
    if (wordMap[raw]) return wordMap[raw];
  }

  const phrase = s.match(/\b(\d+)\s*(?:passengers?|people|tickets?|seats?|person|यात्री|लोग|टिकट|জন|টি|பயணிகள்|டிக்கெட்|ప్రయాణికులు|టికెట్లు)\b/i);
  if (phrase && Number(phrase[1]) >= 1 && Number(phrase[1]) <= 9) {
    return Number(phrase[1]);
  }

  for (const [w, val] of Object.entries(wordMap)) {
    const regex = new RegExp(`\\b${w}\\s*(?:passengers?|people|tickets?|seats?|person|यात्री|लोग|टिकट|জন|টি|பயணிகள்|டிக்கெட்|ప్రయాణికులు|టికెట్లు)?\\b`, 'i');
    if (regex.test(s)) return val;
  }

  const bare = s.trim().match(/^(\d+)$/);
  if (bare && Number(bare[1]) >= 1 && Number(bare[1]) <= 9) return Number(bare[1]);

  return undefined;
}

export function parseTravelClass(text: string): string | undefined {
  const s = text.toLowerCase();
  if (/\b(1\s?ac|first\s*ac|1st\s*ac|1a|first\s*class)\b/i.test(s) || /प्रथम श्रेणी/.test(s)) return '1AC';
  if (/\b(2\s?ac|second\s*ac|2nd\s*ac|2a)\b/i.test(s) || /द्वितीय श्रेणी/.test(s)) return '2AC';
  if (/\b(3\s?ac|third\s*ac|3rd\s*ac|3a)\b/i.test(s) || /तृतीय श्रेणी/.test(s)) return '3AC';
  if (/\b(sl|sleeper)\b|स्लीपर|স্লিপার|ஸ்லீப்பர்|స్లీపర్/i.test(s)) return 'SL';
  if (/\bac\b|एसी|এসি|ஏசி|ఏసీ/i.test(s)) return '3AC';
  if (/\b(economy|इकोनॉमी|ইকোনমি|எகானமி|ఎకానమీ)\b/i.test(s)) return 'Economy';
  if (/\b(business|बिज़नेस|বিজনেস|பிசினஸ்|బిజినెస్)\b/i.test(s)) return 'Business';
  return undefined;
}

export function parseBookingType(text: string): 'train' | 'flight' | undefined {
  const s = text.toLowerCase();
  if (/\b(flight|airline|plane|air ticket|flight ticket)\b/i.test(s) || /फ्लाइट|विमान|বিমান|விமானம்|విమానం/.test(s)) return 'flight';
  if (/\b(train|railway|train ticket|rail ticket)\b/i.test(s) || /ट्रेन|रेल|ट्रেন|রயில்|రైలు/.test(s)) return 'train';
  if (/ট্রেন|রেল|ரயில்/.test(s)) return 'train';
  return undefined;
}

export function parseCorrection(text: string): {
  isCorrection: boolean;
  field?: 'destination' | 'source' | 'date' | 'passenger_count' | 'class';
  value?: any;
} {
  const s = text.toLowerCase();
  if (
    /\b(actually|wait|instead of|change (?:the )?(?:destination|origin|source|date|class)|change to|make it|modify|not \w+, but)\b/i.test(s) ||
    /बदल|परिवर्तन|পরিবর্তন|மாற்ற|మార్చు/.test(s)
  ) {
    if (/\b(origin|source|departure station|departure airport)\b/i.test(s)) {
      const origin = station(s.split(/\b(?:origin|source|departure station|departure airport)\b/i).pop() || '');
      if (origin) return { isCorrection: true, field: 'source', value: origin };
    }
    if (/\b(destination|to|going to|जाने की जगह|গন্তব্য|சேருமிடம்|గమ్యం)\b/i.test(s) || /गुवाहाटी|guwahati|siliguri|njp|kolkata|delhi/i.test(s)) {
      const match = s.match(/(?:destination|to|change destination to|make destination|change to)\s+([^,.!?]+)/i);
      const targetText = match ? match[1] : text;
      const dest = station(targetText);
      if (dest) return { isCorrection: true, field: 'destination', value: dest };
    }
    const pCount = parsePassengerCount(text);
    if (pCount && (s.includes('passenger') || s.includes('people') || s.includes('ticket') || s.includes('instead') || s.includes('make it'))) {
      return { isCorrection: true, field: 'passenger_count', value: pCount };
    }
    const dDetail = parseDateDetail(text);
    if (dDetail.date) {
      return { isCorrection: true, field: 'date', value: dDetail.date };
    }
    const cls = parseTravelClass(text);
    if (cls) {
      return { isCorrection: true, field: 'class', value: cls };
    }
    return { isCorrection: true };
  }
  return { isCorrection: false };
}

export function localUnderstand(
  text: string,
  sessionLanguage: Language = 'en',
  pendingQuestion?: string
): { intent: Intent; slots: Slots; language: Language; confidence: number } {
  const s = text.toLowerCase();
  let language: Language = sessionLanguage;
  if (/[\u0900-\u097f]/.test(text)) language = 'hi';
  else if (/[\u0980-\u09ff]/.test(text)) language = 'bn';
  else if (/[\u0b80-\u0bff]/.test(text)) language = 'ta';
  else if (/[\u0c00-\u0c7f]/.test(text)) language = 'te';
  else if (/\b(english|en)\b/.test(s) || /अंग्रेज़ी|अंग्रेजी|ইংরেজি|ஆங்கிலம்|ఇంగ్లీష్/.test(s)) language = 'en';
  else if (/\b(hindi|हिंदी)\b/.test(s)) language = 'hi';
  else if (/\b(bengali|bangla|বাংলা)\b/.test(s)) language = 'bn';
  else if (/\b(tamil|தமிழ்)\b/.test(s)) language = 'ta';
  else if (/\b(telugu|తెలుగు)\b/.test(s)) language = 'te';

  const has = (...parts: string[]) => parts.some(p => s.includes(p));
  if (has('दोहर', 'फिर से', 'आवाज़ दो', 'আবার', 'পুনরায়', 'மீண்டும்', 'మళ్ళీ')) {
    return { intent: 'REPEAT', slots: { language }, language, confidence: 0.85 };
  }
  if (has('रद्द', 'रद्द करें', 'बातিল', 'বাতিল', 'ரத்து', 'రద్దు')) {
    return { intent: 'CANCEL', slots: { language }, language, confidence: 0.85 };
  }
  if (has('हाँ', 'हां', 'जी', 'ठीक है', 'সঠিক', 'হ্যাঁ', 'ঠিক আছে', 'ஆம்', 'சரி', 'पुष्टि', 'निश्चित', 'உறுதி', 'అవును', 'సరే')) {
    return { intent: 'YES', slots: { language }, language, confidence: 0.85 };
  }
  if (has('नहीं', 'गलत', 'ना', 'ভুল', 'இல்லை', 'కాదు', 'వద్దు')) {
    return { intent: 'NO', slots: { language }, language, confidence: 0.85 };
  }
  if (has('मदद', 'सहायता', 'সাহায্য', 'உதவி', 'సహాయం')) {
    return { intent: 'HELP', slots: { language }, language, confidence: 0.85 };
  }

  let intent: Intent = 'UNKNOWN';
  if (/\b(repeat|again)\b/.test(s)) intent = 'REPEAT';
  else if (/\b(go back|back one step)\b/.test(s) || has('पीछे जाएँ', 'আগের ধাপ', 'பின்னால் செல்ல', 'వెనక్కి'))
    intent = 'CORRECTION';
  else if (/\b(cancel)\b/.test(s)) intent = 'CANCEL';
  else if (
    (/\b(switch|change|speak)\b/.test(s) || has('বাংলায়', 'தமிழில்', 'हिंदी में', 'తెలుగులో', 'बात करो')) &&
    /(language|english|hindi|हिंदी|हिन्दी|bengali|bangla|বাংলা|tamil|தமிழ்|telugu|తెలుగు|भाषा)/.test(s)
  )
    intent = 'CHANGE_LANGUAGE';
  else if (/\b(help)\b/.test(s)) intent = 'HELP';
  else if (/\b(late|delay)\b/.test(s) || has('देरी', 'लेट', 'দেরি', 'লেট', 'தாமத', 'ఆలస్యం')) intent = 'DELAY_STATUS';
  else if (/\b(remind|alert)\b/.test(s) || has('याद दिला', 'याद रखना', 'মনে করিয়ে', 'நினைவூட்ட', 'நினைவூட்டு', 'గుర్తు'))
    intent = 'SET_ALERT';
  else if (/\b(pay|payment|pay now|upi)\b/.test(s) || has('भुगतान', 'पेमेंट', 'পেমেন্ট', 'செலுத்து', 'చెల్లింపు'))
    intent = 'PAY_NOW';
  else if (/\b(flight|cheapest|plane)\b/.test(s) || has('फ्लाइट', 'विमान', 'বিমান', 'விமானம்', 'విమానం', 'सबसे सस्ती'))
    intent = 'BOOK_FLIGHT';
  else if (/\b(yes|yeah|correct|right|confirm|book it|proceed)\b/.test(s)) intent = 'YES';
  else if (/\b(no|nope|wrong)\b/.test(s)) intent = 'NO';
  else if (/\b(train|railway|rail ticket)\b/.test(s) || has('बुक', 'ट्रेन', 'ট্রেন', 'রயில்', 'முன்பதிவு', 'రైలు', 'బుకింగ్'))
    intent = 'BOOK_TRAIN';
  else if (/\b(availability|available|seats)\b/.test(s) || has('खाली', 'सीट', 'আসন', 'இருக்கை', 'సీట్లు'))
    intent = 'CHECK_AVAILABILITY';

  const slots: Slots = { language };

  // Booking type
  const bType = parseBookingType(text);
  if (bType) slots.booking_type = bType;

  // Origin & Destination extraction
  let source: string | undefined;
  let destination: string | undefined;

  const fromToMatch = s.match(/\bfrom\s+([^,.!?]+?)\s+(?:to|till|until)\s+([^,.!?]+)/i);
  if (fromToMatch) {
    const sCandidate = station(fromToMatch[1]);
    const dCandidate = station(fromToMatch[2]);
    if (sCandidate) source = sCandidate;
    if (dCandidate && dCandidate !== source) destination = dCandidate;
  }

  // Postposition matching: "[S1] (se|से|থেকে|லிருந்து|నుండి|to) [S2]"
  if (!source || !destination) {
    const postMatch = s.match(/(?:^|\s)([^,.!?]+?)\s+(?:se|से|থেকে|லிருந்து|నుండి|to)\s+([^,.!?]+)/i);
    if (postMatch) {
      const sCandidate = station(postMatch[1]);
      const dCandidate = station(postMatch[2]);
      if (sCandidate) source = sCandidate;
      if (dCandidate && dCandidate !== source) destination = dCandidate;
    }
  }

  if (!source) {
    const fromOnly = s.match(/\b(?:from|starting from|से शुरू|থেকে|லிருந்து|నుండి)\s+([^,.!?]+)/i);
    if (fromOnly) {
      const sCandidate = station(fromOnly[1]);
      if (sCandidate) source = sCandidate;
    }
  }

  if (!destination) {
    const toOnly = s.match(/\b(?:to|going to|तक|வரை|পর্যন্ত|కి)\s+([^,.!?]+)/i);
    if (toOnly) {
      const dCandidate = station(toOnly[1]);
      if (dCandidate && dCandidate !== source) destination = dCandidate;
    }
  }

  // Fallback: match stations in text
  if (!source && !destination) {
    const found: string[] = [];
    for (const st of stations) {
      for (const a of st.aliases) {
        if (s.includes(a.toLowerCase()) && !found.includes(st.code)) {
          found.push(st.code);
        }
      }
    }
    if (found.length === 1) {
      source = found[0];
    } else if (found.length >= 2) {
      source = found[0];
      destination = found[1];
    }
  }

  if (source) slots.source = source;
  if (destination) slots.destination = destination;
  const singleStation = station(s);
  if (singleStation) slots.station_name = singleStation;
  if (pendingQuestion === 'source' && singleStation && !slots.source && !slots.destination) slots.source = singleStation;

  // Preserve a requested window as a range; don't quietly replace it with the
  // last date that the single-date parser happens to recognize.
  const rangeDetail = parseDateRangeDetail(s);
  if (rangeDetail) slots.date_range = rangeDetail;
  const dateDetail = rangeDetail ? {} : parseDateDetail(s, { allowDayOnly: pendingQuestion === 'date' });
  if (dateDetail.date) {
    slots.date = dateDetail.date;
    slots.is_past_date = dateDetail.isPast;
  }

  // Trip type wording must not be mistaken for a passenger count ("one way").
  const oneWay = /\b(one[\s-]?way|single[\s-]?way|single trip)\b|एकतरफ़ा|एकतरफा|একমুখী|ஒருவழி/u.test(s);
  const roundTrip = /\b(round[\s-]?trip|return trip|there and back)\b|যাওয়া-আসা|திரும்பும் பயணம்/u.test(s);
  if (oneWay) slots.trip_type = 'one_way';
  else if (roundTrip) slots.trip_type = 'round_trip';

  // Passenger count
  const pCount = oneWay || roundTrip ? undefined : parsePassengerCount(text);
  if (pCount) slots.passenger_count = pCount;
  const categories = {
    adults: Number(s.match(/(\d+)\s*(?:adults?|वयस्क|প্রাপ্তবয়স্ক|பெரியவர்கள்?|పెద్దలు)/i)?.[1] ?? 0),
    children: Number(s.match(/(\d+)\s*(?:child(?:ren)?|बच्च[ेा]|শিশু|குழந்தை(?:கள்)?|పిల్లలు)/i)?.[1] ?? 0),
    infants: Number(s.match(/(\d+)\s*(?:infants?|शिशु|নবজাতক|சிசு(?:க்கள்)?|శిశువులు)/i)?.[1] ?? 0)
  };
  const categoryCount = categories.adults + categories.children + categories.infants;
  if (categoryCount) {
    slots.passenger_categories = categories;
    slots.passenger_count = categoryCount <= 9 ? categoryCount : undefined;
  }

  // Travel class
  const travelClass = parseTravelClass(text);
  if (travelClass) slots.class = travelClass;

  // Train / flight choice
  const tr = trains.find(t => s.includes(t.name.split(' ')[0].toLowerCase()));
  if (tr) slots.train_choice = tr.name;
  const airline = flights.find(f => s.includes(f.name.toLowerCase()));
  if (airline) slots.flight_choice = airline.name;

  // Option selection by index (first, second, third, 1, 2, 3)
  if (/\b(first|1st|पहला|প্রথম|முதல்|మొదటి)\b/i.test(s)) slots.selected_index = 0;
  else if (/\b(second|2nd|दूसरा|দ্বিতীয়|இரண்டாவது|రెండవ)\b/i.test(s)) slots.selected_index = 1;
  else if (/\b(third|3rd|तीसरा|তৃতীয়|மூன்றாவது|మూడవ)\b/i.test(s)) slots.selected_index = 2;

  // Corrections
  const correction = parseCorrection(text);
  if (correction.isCorrection) {
    delete slots.source;
    delete slots.destination;
    delete slots.station_name;
    delete slots.date;
    delete slots.is_past_date;
    delete slots.passenger_count;
    delete slots.class;
    slots.is_correction = true;
    slots.correction_field = correction.field;
    slots.correction_value = correction.value;
    if (correction.field === 'source' && correction.value) slots.source = correction.value;
    if (correction.field === 'destination' && correction.value) slots.destination = correction.value;
    if (correction.field === 'date' && correction.value) slots.date = correction.value;
    if (correction.field === 'class' && correction.value) slots.class = correction.value;
    if (correction.field === 'passenger_count' && correction.value) slots.passenger_count = correction.value;
  }

  // Passenger age
  const age = s.match(/\b(?:age|aged|years old)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:years old|साल|বছর|வயது|సంవత్సరాలు)\b/i);
  if (age) slots.age = Number(age[1] || age[2]);
  else if (has('उम्र', 'वयस', 'வயது', 'వయస్సు')) {
    const n = s.match(/\d{1,2}/);
    if (n) slots.age = Number(n[0]);
  } else if (/^\s*\d{1,2}\s*$/.test(s) && !slots.passenger_count) {
    slots.age = Number(s.trim());
  }

  // Passenger gender
  const gender = s.match(/\b(male|female|man|woman)\b/i);
  if (gender) slots.gender = gender[1].toLowerCase();
  else if (has('पुरुष')) slots.gender = 'पुरुष';
  else if (has('महिला')) slots.gender = 'महिला';
  else if (has('পুরুষ')) slots.gender = 'পুরুষ';
  else if (has('பெண்')) slots.gender = 'பெண்';
  else if (has('ஆண்')) slots.gender = 'ஆண்';
  else if (has('పురుషుడు')) slots.gender = 'పురుషుడు';
  else if (has('స్త్రీ')) slots.gender = 'స్త్రీ';

  // Passenger name
  const reservedCandidate = /^(?:aaj|kal|parson|porshu|today|tomorrow|yesterday|agle somvar|परसों|कल|আজ|কাল|পরশু|நாளை|இன்னிக்கு|एक|ek|दो|do|तीन|teen|चार|char|এক|দুই|dui|তিন|tin|চার|ondru|ரண்டு|rendu|மூன்று|moonu|நான்கு|naangu|yes|yeah|no|হ্যাঁ|না|हाँ|नहीं|ஆம்|இல்லை)$/iu;
  if (pendingQuestion === 'passenger_name' && intent === 'UNKNOWN' && /^\s*[\p{L} .'-]{2,40}\s*$/u.test(text) && !reservedCandidate.test(text.trim()) && !parseDateDetail(text).date && !parsePassengerCount(text) && !station(text) && !slots.date && !slots.source && !slots.destination && !slots.class) {
    slots.passenger_name = text.trim();
  }

  if (intent === 'UNKNOWN' && (slots.date || slots.source || slots.destination || slots.passenger_count)) {
    intent = 'BOOK_TRAIN';
  }

  // A single station answer belongs to the question currently on screen. In
  // particular, never reinterpret a Bengali destination answer as a new origin.
  if (pendingQuestion === 'destination' && !slots.destination && slots.station_name) {
    delete slots.source;
    intent = 'UNKNOWN';
  }

  return {
    intent,
    slots,
    language,
    confidence: !text.trim() || /^(hmm+|uh+|um+)$/i.test(text.trim()) ? 0.1 : 0.82
  };
}
