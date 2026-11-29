import { trains, flights, stations, stationDisplayName, sameStationOrCity } from './mockData.js';
import { logVoiceDebug, suggestClosestPlace } from './testRoutes.js';
import { formatSpokenDate, say, saySpoken, spokenVariantCount, type Language } from './prompts.js';
import type { Intent, Slots } from './understanding.js';
import { parseDateDetail, parsePassengerCount, station } from './understanding.js';
import {
  createInitialBookingState,
  getNextQuestion,
  updateBookingStateFromSlots,
  invalidateSearchResults,
  type DetailedBookingState,
  type FieldState,
  type QuestionResult,
  type Passenger
} from './questionEngine.js';

export type State =
  | 'S0_INTENT'
  | 'S1'
  | 'S1_ORIGIN'
  | 'S1_DESTINATION'
  | 'S1_DATE'
  | 'S1_CONFIRM'
  | 'S2'
  | 'S2_RECOVERY'
  | 'S3'
  | 'S4'
  | 'S4_CONFIRM'
  | 'S5_COUNT'
  | 'S5_CLASS'
  | 'S5_NAME'
  | 'S5_NAME_CONFIRM'
  | 'S5_AGE'
  | 'S5_AGE_CONFIRM'
  | 'S5_GENDER'
  | 'S5_GENDER_CONFIRM'
  | 'S6'
  | 'S6_PAYMENT'
  | 'S7'
  | 'S8'
  | 'S9'
  | 'CANCEL_CONFIRM';

export type { Passenger };
export type BookingState = DetailedBookingState;

export type Session = {
  id: string;
  state: State;
  language: Language;
  activeTask?: 'booking' | 'delay' | 'payment' | 'ticket';
  voiceProfile?: { speaker: string; model: string; pace: number; languageCode: string };
  timers?: { paymentExpiresAt?: number };
  previousLanguage?: Language;
  pendingLanguageConfirm?: boolean;
  languageCandidate?: Language;
  languageCandidateCount?: number;
  modeSpecified?: boolean;
  trip: {
    kind: 'train' | 'flight';
    tripType?: 'one_way'|'round_trip';
    returnDate?: string;
    source?: string;
    destination?: string;
    date?: string;
    dateRange?: { start: string; end: string };
    class?: string;
    train?: string;
    fare?: number;
    fareBreakdown?: { baseFare: number; taxes: number; convenienceFee: number; total: number };
    passengerName?: string;
    age?: number;
    gender?: string;
    pnr?: string;
    passengerCount?: number;
    passengerCategories?: NonNullable<Slots['passenger_categories']>;
    passengers?: Passenger[];
  };
  bookingState: BookingState;
  lastReply: string;
  lastIntent?: Intent;
  failures: Record<string, number>;
  lastConfirmedState?: State;
  pendingQuestion?: { slot: 'mode' | 'source' | 'destination' | 'date' | 'passenger_count' | 'class' | 'passenger_name' | 'age' | 'gender' | 'confirmation' | 'train_choice' | 'recovery'; state: State };
  history?: Array<{ user: string; assistant: string; state: State; language: Language }>;
  taskStack?: Array<{ kind: 'booking'; state: State; pendingQuestion?: Session['pendingQuestion'] }>;
  questionAttempts?: Record<string, number>;
  pendingDefaultOrigin?: string;
  frameSummary?: { mode?: 'train' | 'flight'; source?: string; destination?: string; date?: string; dateRange?: { start: string; end: string }; passengers?: number; class?: string };
};

export type Turn = { intent: Intent; slots: Slots; language: Language; confidence: number };
type SearchOption = { name: string; departure: string; arrival?: string; duration?: string; arrivalDayOffset?: number; serviceNumber?: string; baggage?: string; stops?: number; refundRules?: string; fareBreakdown?: { baseFare:number; taxes:number; convenienceFee:number; total:number }; id?: string; class: string; fare: number; seats?: number; waitlist?: number; availability?: string };
const scaleFareBreakdown = (value: SearchOption['fareBreakdown'], count: number) => value ? ({
  baseFare: value.baseFare * count,
  taxes: value.taxes * count,
  convenienceFee: value.convenienceFee * count,
  total: value.total * count
}) : undefined;
type SearchInventory = (trip: Session['trip']) => SearchOption[];
const trainClasses = ['SL', '3AC', '2AC', '1AC'];
type RecoveryChoice = { label: string; utterance: string };
const originChipCodes = ['KOAA', 'CSMT', 'MAS', 'SBC', 'SC'] as const;
const stationCoordinates: Record<string, [number, number]> = {
  HWH: [22.59, 88.34], KOAA: [22.57, 88.37], NDLS: [28.64, 77.22], MAS: [13.08, 80.27],
  CSMT: [18.94, 72.84], PNBE: [25.60, 85.14], SBC: [12.98, 77.57], NJP: [26.68, 88.44],
  GHY: [26.18, 91.75], SC: [17.44, 78.50]
};
function originChoices(destination: string | undefined, language: Language): RecoveryChoice[] {
  const fixed = [...originChipCodes];
  const destCoords = destination ? stationCoordinates[destination] : undefined;
  const nearest = destCoords
    ? stations.filter(candidate => candidate.code !== destination && !fixed.includes(candidate.code as typeof originChipCodes[number]) && stationCoordinates[candidate.code])
      .sort((a, b) => {
        const distance = (point: [number, number]) => Math.hypot(point[0] - destCoords[0], point[1] - destCoords[1]);
        return distance(stationCoordinates[a.code]) - distance(stationCoordinates[b.code]);
      })[0]?.code
    : undefined;
  const codes = [...fixed, ...(nearest ? [nearest] : [])];
  const names: Record<string, Partial<Record<Language, string>>> = {
    SC: { en: 'Hyderabad', hi: 'हैदराबाद', bn: 'হায়দরাবাদ', ta: 'ஹைதராபாத்' }
  };
  return [...new Set(codes)].map(code => ({ label: names[code]?.[language] ?? stationDisplayName(code, language), utterance: names[code]?.en ?? stationDisplayName(code, 'en') }));
}
const routeDisplayName = (code: string, language: Language) => code === 'NDLS'
  ? ({ en: 'Delhi', hi: 'दिल्ली', bn: 'দিল্লি', ta: 'டெல்லி', te: 'ఢిల్లీ' } as const)[language]
  : stationDisplayName(code, language);
const mapClassForMode = (mode: 'train' | 'flight', cabin?: string): string | undefined => {
  if (!cabin) return undefined;
  if (mode === 'train') {
    if (trainClasses.includes(cabin)) return cabin;
    if (cabin === 'Economy') return '3AC';
    if (cabin === 'Business') return '1AC';
    return undefined;
  }
  if (cabin === 'Economy' || cabin === 'Business') return cabin;
  if (cabin === '1AC') return 'Business';
  if (cabin === '2AC' || cabin === '3AC') return 'Economy';
  return undefined;
};

const fmt = (iso: string) => {
  if (!iso || typeof iso !== 'string') return '';
  try {
    const d = new Date(iso.includes('T') ? iso : `${iso}T12:00:00+05:30`);
    if (isNaN(d.getTime())) return iso;
    const formatted = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'long',
      timeZone: 'Asia/Kolkata'
    }).format(d);
    return `${formatted} ${iso.slice(0, 4)}`;
  } catch {
    return iso;
  }
};

const addDays = (iso: string, n: number) => {
  if (!iso || typeof iso !== 'string') return '';
  try {
    const d = new Date(iso.includes('T') ? iso : `${iso}T12:00:00+05:30`);
    if (isNaN(d.getTime())) return iso;
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  } catch {
    return iso;
  }
};

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

function syncState(session: Session) {
  const b = session.bookingState;
  const t = session.trip;

  if (b.bookingType) t.kind = b.bookingType;
  if (b.origin) t.source = b.origin;
  if (b.destination) t.destination = b.destination;
  if (b.travelDate) t.date = b.travelDate;
  if (b.travelClass) t.class = b.travelClass;
  if (b.fare) t.fare = b.fare;
  if (b.selectedOption?.name) t.train = b.selectedOption.name;
  if (b.passengerCount) t.passengerCount = b.passengerCount;

  if (t.source && !b.origin) b.origin = t.source;
  if (t.destination && !b.destination) b.destination = t.destination;
  if (t.date && !b.travelDate) b.travelDate = t.date;
  if (t.class && !b.travelClass) b.travelClass = t.class;
  if (t.kind && !b.bookingType) b.bookingType = t.kind;
  if (t.passengerCount && !b.passengerCount) b.passengerCount = t.passengerCount;

  if (t.train && !b.selectedOption) {
    const match = trains.find(x => x.name === t.train) || flights.find(x => x.name === t.train);
    b.selectedOption = match || { name: t.train, fare: t.fare || 1850 };
  }
  if (t.passengerName && b.passengers.length === 0) {
    b.passengers.push({ name: t.passengerName, age: t.age, gender: t.gender });
  }

  if (b.passengers.length > 0) {
    t.passengers = b.passengers;
    const curr = b.passengers[b.currentPassengerIndex] || b.passengers[0];
    if (curr?.name) t.passengerName = curr.name;
    if (curr?.age) t.age = curr.age;
    if (curr?.gender) t.gender = curr.gender;
  }

  b.missingFields = [];
  if (!b.bookingType) b.missingFields.push('bookingType');
  if (!b.origin) b.missingFields.push('origin');
  if (!b.destination) b.missingFields.push('destination');
  if (!b.travelDate) b.missingFields.push('travelDate');
  if (!b.passengerCount) b.missingFields.push('passengerCount');
  if (!b.travelClass) b.missingFields.push('travelClass');
}

const blank = (language: Language): Session => {
  const bState = createInitialBookingState(crypto.randomUUID?.() ?? String(Date.now()), language);
  bState.bookingType = 'train';
  return {
    id: bState.sessionId,
    state: 'S1',
    language,
    activeTask: 'booking',
    trip: { kind: 'train' },
    bookingState: bState,
    lastReply: say(language, 'greeting'),
    failures: {}
  };
};

function promptForState(session: Session) {
  const t = session.trip;
  const lang = session.language;
  switch (session.state) {
    case 'S0_INTENT':
      return say(lang, 'askBookingType');
    case 'S1':
    case 'S1_ORIGIN':
      return !t.source
        ? say(lang, 'askSource')
        : !t.destination
        ? say(lang, 'askDestination')
        : !t.date
        ? say(lang, 'askDate')
        : say(lang, 'askConfirmRoute', { source: stationDisplayName(t.source || '', lang), destination: stationDisplayName(t.destination || '', lang), date: t.date });
    case 'S1_DESTINATION':
      return say(lang, 'askDestination');
    case 'S1_DATE':
      return say(lang, 'askDate');
    case 'S1_CONFIRM':
      return say(lang, 'askConfirmRoute', { source: stationDisplayName(t.source || '', lang), destination: stationDisplayName(t.destination || '', lang), date: t.date });
    case 'S2':
      return say(lang, 'availability');
    case 'S2_RECOVERY':
      return say(lang, 'emptySearch', { mode: t.kind === 'flight' ? 'flights' : 'trains', source: t.source ? stationDisplayName(t.source, lang) : '', destination: t.destination ? stationDisplayName(t.destination, lang) : '', date: t.date ? fmt(t.date) : '' });
    case 'S3':
      return say(lang, 'notOpen', { date: t.date ? addDays(t.date, -60) : '' });
    case 'S4':
      return say(lang, 'chooseTrain');
    case 'S4_CONFIRM': {
      const train = trains.find(x => x.name === t.train);
      return say(lang, 'trainConfirm', { train: t.train, class: t.class, time: train?.departure });
    }
    case 'S5_COUNT':
      return say(lang, 'askPassengerCount');
    case 'S5_CLASS':
      return t.kind === 'flight' ? say(lang, 'askClassFlight') : say(lang, 'askClassTrain');
    case 'S5_NAME':
      return session.bookingState.currentPassengerIndex > 0
        ? say(lang, 'passengerProgress', {
            current: session.bookingState.currentPassengerIndex + 1,
            total: session.bookingState.passengerCount || 1
          })
        : say(lang, 'askName');
    case 'S5_NAME_CONFIRM':
      return say(lang, 'spell', {
        letters: t.passengerName?.split(/\s+/).map(w => [...w].join('-')).join(', ')
      });
    case 'S5_AGE':
      return say(lang, 'askAge');
    case 'S5_AGE_CONFIRM':
      return say(lang, 'confirmAge', { age: t.age });
    case 'S5_GENDER':
      return say(lang, 'askGender');
    case 'S5_GENDER_CONFIRM':
      return say(lang, 'confirmGender', { gender: t.gender });
    case 'S6':
      return say(lang, 'summary', {
        source: stationDisplayName(t.source || '', lang),
        destination: stationDisplayName(t.destination || '', lang),
        date: t.date ? fmt(t.date) : '',
        train: t.train,
        class: t.class,
        name: t.passengerName,
        age: t.age,
        fare: t.fare
      });
    case 'S6_PAYMENT':
      return say(lang, 'paymentPrompt', { fare: t.fare });
    case 'S7':
      return say(lang, 'booked', { pnr: t.pnr?.split('').join(' ') });
    case 'S8': {
      const train = trains.find(x => x.name === t.train) ?? trains[0];
      return say(lang, 'delay', { train: train.name, delay: train.delay, time: '5:20 PM', platform: train.platform });
    }
    case 'S9':
      return say(lang, 'flight', { airline: t.train, time: '06:10', fare: t.fare });
    case 'CANCEL_CONFIRM':
      return say(lang, 'cancelAsk');
  }
}

const looksYes = (s: string) =>
  /\b(yes|yeah|yep|correct|right|confirm|book it|sure|proceed|ok|okay)\b/i.test(s) ||
  ['हाँ', 'हां', 'जी', 'ठीक', 'হ্যাঁ', 'ঠিক', 'ஆம்', 'சரி', 'అవును', 'సరే'].some(x => s.includes(x));

const explicitConfirm = (s: string) => {
  const normalized = s.trim();
  if (/\b(no|don't|do not|not|never|wrong|cancel|maybe|hmm|uh|um)\b/i.test(normalized)) return false;
  return (
    /^(yes|yeah|yep|confirm|confirm it|yes confirm|i confirm)[.! ]*$/i.test(normalized) ||
    ['हाँ', 'हां', 'जी', 'पुष्टि', 'हां पुष्टि', 'হ্যাঁ', 'নিশ্চিত', 'ஆம்', 'உறுதி', 'అవును', 'ధృవీకరించండి'].some(
      x => normalized === x
    )
  );
};
const sensitivePaymentText = (text: string) =>
  /(?:\d[\s-]*){6,}/.test(text) || /\b(?:card number|cvv|security code|one[- ]?time password|otp|upi id|bank account)\b/i.test(text) || /[\w.-]{2,}@[\w.-]{2,}/.test(text);

const no = (s: string) =>
  /\b(no|nope|wrong|incorrect)\b/i.test(s) ||
  ['नहीं', 'गलत', 'না', 'ভুল', 'இல்லை', 'కాదు', 'వద్దు'].some(x => s.includes(x));

const nameFrom = (s: string, slots: Slots) => {
  let value =
    slots.passenger_name ||
    s
      .trim()
      .replace(/^(my name is|name is|i am|मैं|नाम|আমার নাম|பெயர்|నా పేరు)\s*/i, '')
      .replace(/[.!?]$/, '')
      .trim();
  value = value.replace(/\bdouble\s+([a-z])\b/gi, '$1-$1').replace(/\b([a-z])\s+for\s+[a-z]+\b/gi, '$1');
  if (/^(?:[a-z]-){1,}[a-z](?:\s+(?:[a-z]-){1,}[a-z])*$/i.test(value)) {
    value = value
      .split(/\s+/)
      .map(w => w.replace(/-/g, ''))
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }
  return value;
};

export function newSession(language: Language = 'en') {
  return blank(language);
}

export function recoverFromEmptySearch(session: Session, reason: 'no_route' | 'class_unavailable' | 'booking_window' | 'sold_out' = 'no_route'): string {
  session.trip.train = undefined;
  session.trip.fare = undefined;
  session.trip.fareBreakdown = undefined;
  session.bookingState.selectedOption = null;
  session.bookingState.availableOptions = [];
  session.bookingState.fare = null;
  session.state = session.trip.source && session.trip.destination && session.trip.date ? 'S2_RECOVERY' : 'S1';
  const mode = session.trip.kind === 'flight'
    ? ({ en: 'flights', hi: 'उड़ानें', bn: 'বিমান', ta: 'விமானங்கள்', te: 'విమానాలు' } as const)[session.language]
    : ({ en: 'trains', hi: 'ट्रेनें', bn: 'ট্রেন', ta: 'ரயில்கள்', te: 'రైళ్లు' } as const)[session.language];
  const prompt = reason === 'no_route' ? 'emptyNoRoute' : reason === 'class_unavailable' ? 'emptyClass' : reason === 'booking_window' ? 'emptyWindow' : 'emptySoldOut';
  session.lastReply = say(session.language, prompt, {
    mode, source: stationDisplayName(session.trip.source ?? '', session.language), destination: stationDisplayName(session.trip.destination ?? '', session.language),
    date: session.trip.date ? fmt(session.trip.date) : '', class: session.trip.class ?? ''
  });
  session.pendingQuestion = pendingForState(session.state);
  return session.lastReply;
}

function transitionInner(current: Session | undefined, text: string, turn: Turn, inventory?: SearchInventory) {
  const isFreshSession = !current || (!current.lastIntent && current.state === 'S1' && !current.trip.source && !current.trip.destination && !current.trip.date);
  const adoptDetectedLanguage = !current || (!current.lastIntent && current.state === 'S1' && !current.trip.source && turn.language !== current.language);
  let session = current ?? blank(turn.language);
  session.modeSpecified ??= Boolean(current?.lastIntent && current.state !== 'S0_INTENT');
  if (!session.bookingState) {
    session.bookingState = blank(session.language).bookingState;
  }
  if (turn.intent === 'CHANGE_LANGUAGE') {
    const requested = turn.language || session.language;
    session.language = requested;
    session.pendingLanguageConfirm = false;
    session.previousLanguage = undefined;
    session.languageCandidate = undefined;
    session.languageCandidateCount = 0;
    session.lastReply = say(requested, 'languageSwitched');
    return { session, reply: session.lastReply, action: 'language-switch', promptKey: 'languageSwitched' };
  }
  if (current?.pendingDefaultOrigin) {
    if (looksYes(text)) {
      turn.slots = { ...turn.slots, source: current.pendingDefaultOrigin };
      current.pendingDefaultOrigin = undefined;
    } else if (no(text)) {
      current.pendingDefaultOrigin = undefined;
      current.questionAttempts = { ...current.questionAttempts, source: 1 };
    }
  }
  session.pendingQuestion ??= pendingForState(session.state);
  if (!turn.slots.date && !session.trip.date && session.trip.source && session.trip.destination && session.pendingQuestion?.slot === 'mode') {
    const parsedDate = parseDateDetail(text, { allowDayOnly: true });
    if (parsedDate.date) turn.slots = { ...turn.slots, date: parsedDate.date, is_past_date: parsedDate.isPast };
  }

  // Fill every recognizable frame slot on every turn. The current question
  // only assigns an otherwise ambiguous, single-station answer.
  const pendingSlot = session.pendingQuestion?.slot;
  if (turn.slots.booking_type) session.modeSpecified = true;
  if (turn.slots.date_range) {
    session.trip.dateRange = turn.slots.date_range;
    session.trip.date = undefined;
    session.bookingState.travelDate = null;
  }
  const sourceAnswer = turn.slots.source ?? (pendingSlot === 'source' ? turn.slots.station_name : undefined);
  const destinationAnswer = turn.slots.destination ?? (pendingSlot === 'destination' ? turn.slots.station_name : undefined);
  if (sourceAnswer && sameStationOrCity(sourceAnswer, session.trip.destination)) {
    session.lastReply = say(session.language, 'routeSameOrigin', {
      station: routeDisplayName(session.trip.destination!, session.language)
    });
    session.state = 'S1_ORIGIN';
    session.pendingQuestion = { slot: 'source', state: session.state };
    return { session, reply: session.lastReply, action: 'route-conflict', promptKey: 'routeSameOrigin' };
  }
  if (destinationAnswer && sameStationOrCity(destinationAnswer, session.trip.source)) {
    session.lastReply = say(session.language, 'routeSameDestination', {
      station: stationDisplayName(session.trip.source!, session.language)
    });
    session.state = 'S1_DESTINATION';
    session.pendingQuestion = { slot: 'destination', state: session.state };
    return { session, reply: session.lastReply, action: 'route-conflict', promptKey: 'routeSameDestination' };
  }
  if (sourceAnswer) session.pendingDefaultOrigin = undefined;
  if (turn.slots.source) session.trip.source = session.bookingState.origin = turn.slots.source;
  if (turn.slots.destination && turn.slots.destination !== session.trip.source) session.trip.destination = session.bookingState.destination = turn.slots.destination;
  if (turn.slots.station_name) {
    if (pendingSlot === 'source' && !turn.slots.destination) session.trip.source = session.bookingState.origin = turn.slots.station_name;
    else if (pendingSlot === 'mode' && session.trip.destination && !session.trip.source) session.trip.source = session.bookingState.origin = turn.slots.station_name;
    else if (pendingSlot === 'destination' && !turn.slots.source) session.trip.destination = session.bookingState.destination = turn.slots.station_name;
  }
  // Validate the complete frame as well as the incoming answer. This also
  // protects restored sessions and full-route utterances before any search.
  if (sameStationOrCity(session.trip.source, session.trip.destination)) {
    if (pendingSlot === 'source') {
      session.trip.source = undefined; session.bookingState.origin = null;
      session.lastReply = say(session.language, 'routeSameOrigin', { station: routeDisplayName(session.trip.destination!, session.language) });
      session.state = 'S1_ORIGIN';
      session.pendingQuestion = { slot: 'source', state: session.state };
      return { session, reply: session.lastReply, action: 'route-conflict', promptKey: 'routeSameOrigin' };
    }
    session.trip.destination = undefined; session.bookingState.destination = null;
    session.lastReply = say(session.language, 'routeSameDestination', { station: routeDisplayName(session.trip.source!, session.language) });
    session.state = 'S1_DESTINATION';
    session.pendingQuestion = { slot: 'destination', state: session.state };
    return { session, reply: session.lastReply, action: 'route-conflict', promptKey: 'routeSameDestination' };
  }
  if (turn.slots.date && !turn.slots.is_past_date) {
    session.trip.dateRange = undefined;
    if (session.trip.kind === 'flight' && session.trip.tripType === 'round_trip' && session.trip.date && !session.trip.returnDate) session.trip.returnDate = turn.slots.date;
    else session.trip.date = session.bookingState.travelDate = turn.slots.date;
  }
  if (turn.slots.passenger_count && turn.slots.passenger_count <= 9) session.trip.passengerCount = session.bookingState.passengerCount = turn.slots.passenger_count;
  const compatibleClass = mapClassForMode(turn.slots.booking_type ?? session.trip.kind, turn.slots.class);
  if (compatibleClass) session.trip.class = session.bookingState.travelClass = compatibleClass;
  syncState(session);

  // The active question determines which slot may be filled by a short answer.
  // A date is parsed first, and a name can only be accepted in the name step.
  if (session.pendingQuestion?.slot === 'date' && !turn.slots.date) {
    const parsedDate = parseDateDetail(text);
    if (parsedDate.date) {
      turn.slots = { ...turn.slots, date: parsedDate.date, is_past_date: parsedDate.isPast };
      turn.language = session.language;
    }
  }
  if (session.pendingQuestion?.slot !== 'passenger_name') delete turn.slots.passenger_name;
  if (session.pendingQuestion?.slot === 'passenger_name' && turn.slots.passenger_name) {
    const candidate = turn.slots.passenger_name.trim().toLocaleLowerCase();
    const reserved = /^(?:yes|yeah|yep|correct|no|nope|wrong|हाँ|हां|नहीं|হ্যাঁ|না|ஆம்|இல்லை)$/iu;
    if (reserved.test(candidate) || parseDateDetail(candidate).date || parsePassengerCount(candidate) !== undefined || station(candidate)) delete turn.slots.passenger_name;
  }

  if (adoptDetectedLanguage) {
    session.language = turn.language;
  }
  const lang = session.language;
  session.lastIntent = turn.intent;
  session.frameSummary = {
    mode: session.modeSpecified ? session.trip.kind : undefined, source: session.trip.source, destination: session.trip.destination,
    date: session.trip.date, passengers: session.trip.passengerCount, class: session.trip.class
  };

  if (/\b(start over|start again|new booking)\b/i.test(text)) {
    const fresh = blank(lang);
    session.state = 'S1';
    session.trip = { kind: 'train' };
    session.modeSpecified = false;
    session.bookingState = fresh.bookingState;
    session.pendingQuestion = undefined;
    session.questionAttempts = {};
    session.frameSummary = { mode: 'train' };
    session.lastReply = say(lang, 'askBookingType');
    return { session, reply: session.lastReply, action: 'start-over', promptKey: 'askBookingType', options: ['train', 'flight'] };
  }

  // Preserve an explicit destination while asking the user to choose a mode.
  if (turn.confidence >= 0.25 && !/\bbook\s+a\.?$/i.test(text.trim()) && !turn.slots.booking_type && !session.modeSpecified && session.state === 'S1' && (session.trip.source || session.trip.destination || session.trip.date || turn.intent === 'UNKNOWN')) {
    session.state = 'S0_INTENT';
    session.lastReply = say(lang, 'askBookingType');
    return { session, reply: session.lastReply, action: 'intent-required', promptKey: 'askBookingType', options: ['train', 'flight'] };
  }

  // Mode changes are global: keep route/date/passenger facts, but do not guess
  // that a cabin in one travel mode maps to a class in the other mode.
  if (turn.slots.booking_type && turn.slots.booking_type !== session.trip.kind && session.state !== 'S7' && session.state !== 'S0_INTENT' && !isFreshSession) {
    const mappedClass = undefined;
    session.trip.kind = turn.slots.booking_type;
    session.modeSpecified = true;
    session.bookingState.bookingType = turn.slots.booking_type;
    session.trip.train = undefined;
    session.trip.fare = undefined;
    session.trip.fareBreakdown = undefined;
    session.trip.class = mappedClass;
    session.bookingState.travelClass = mappedClass ?? null;
    session.bookingState.selectedOption = null;
    session.bookingState.availableOptions = [];
    session.trip.tripType = undefined;
    session.trip.returnDate = undefined;
    session.state = 'S1';
    const source = stationDisplayName(session.trip.source ?? '', lang);
    const destination = stationDisplayName(session.trip.destination ?? '', lang);
    const date = session.trip.date ? fmt(session.trip.date) : '';
    const passengers = session.trip.passengerCount ? String(session.trip.passengerCount) : '';
    session.frameSummary = { mode: session.trip.kind, source: session.trip.source, destination: session.trip.destination, date: session.trip.date, passengers: session.trip.passengerCount };
    const key = turn.slots.booking_type === 'flight'
      ? (!session.trip.source ? 'askSource' : !session.trip.destination ? 'askDestination' : !session.trip.date ? 'askDate' : !session.trip.tripType ? 'askTripType' : !session.trip.passengerCount ? 'askPassengerCount' : 'askPassengerCategories')
      : (!session.trip.source ? 'askSource' : !session.trip.destination ? 'askDestination' : !session.trip.date ? 'askDate' : !mappedClass ? 'askClassTrain' : 'askConfirmRoute');
    session.state = key === 'askSource' ? 'S1_ORIGIN' : key === 'askDestination' ? 'S1_DESTINATION' : key === 'askDate' ? 'S1_DATE' : key === 'askConfirmRoute' ? 'S1_CONFIRM' : 'S1';
    session.lastReply = key === 'askConfirmRoute'
      ? say(lang, key, { source, destination, date })
      : say(lang, key);
    session.pendingQuestion = { slot: key === 'askConfirmRoute' ? 'confirmation' : key === 'askSource' ? 'source' : key === 'askDestination' ? 'destination' : key === 'askDate' ? 'date' : key === 'askClassTrain' ? 'class' : 'passenger_count', state: session.state };
    return { session, reply: session.lastReply, action: 'mode-switch', promptKey: key };
  }

  if (turn.slots.booking_type && session.state === 'S0_INTENT') {
    session.trip.kind = turn.slots.booking_type;
    session.modeSpecified = true;
    session.bookingState.bookingType = turn.slots.booking_type;
    if (session.trip.kind === 'flight' && session.trip.source && session.trip.destination && session.trip.date && session.trip.passengerCount) {
      session.state = 'S5_CLASS';
      session.frameSummary = { mode: 'flight', source: session.trip.source, destination: session.trip.destination, date: session.trip.date, passengers: session.trip.passengerCount };
      session.lastReply = say(lang, 'switchToFlightClass', { source: stationDisplayName(session.trip.source, lang), destination: stationDisplayName(session.trip.destination, lang), date: fmt(session.trip.date), passengers: session.trip.passengerCount });
      return { session, reply: session.lastReply, action: 'mode-switch', promptKey: 'switchToFlightClass' };
    }
    session.state = 'S1';
    const missing = !session.trip.source ? 'askSource' : !session.trip.destination ? 'askDestination' : !session.trip.date ? 'askDate' : 'askConfirmRoute';
    session.lastReply = say(lang, missing, { source: stationDisplayName(session.trip.source ?? '', lang), destination: stationDisplayName(session.trip.destination ?? '', lang), date: session.trip.date ? fmt(session.trip.date) : '' });
    return { session, reply: session.lastReply, action: 'intent-set', promptKey: missing };
  }

  if (/\bonly\b\s*[.!?]?$/i.test(text.trim()) && !turn.slots.passenger_count) {
    session.questionAttempts ??= {};
    const attempt = session.questionAttempts.passenger_count = (session.questionAttempts.passenger_count ?? 0) + 1;
    const key = attempt === 1 ? 'passengerCountOnly' : attempt === 2 ? 'passengerCountChoices' : 'passengerCountDefault';
    session.lastReply = say(lang, key);
    return { session, reply: session.lastReply, action: 'route', promptKey: key, ...(attempt >= 2 ? { options: [1, 2, 3] } : {}) };
  }

  if (session.state === 'S0_INTENT' && !turn.slots.booking_type) {
    session.questionAttempts ??= {};
    const attempt = session.questionAttempts.mode = (session.questionAttempts.mode ?? 0) + 1;
    const key = attempt === 1 ? 'askModeAgain' : attempt === 2 ? 'askModeChoices' : attempt % 2 ? 'askModeStartOver' : 'askModeStartOver2';
    session.lastReply = say(lang, key, {
      source: stationDisplayName(session.trip.source ?? '', lang), destination: stationDisplayName(session.trip.destination ?? '', lang),
      date: session.trip.date ? fmt(session.trip.date) : '', passengers: session.trip.passengerCount ?? ''
    });
    return { session, reply: session.lastReply, action: 'intent-required', promptKey: key, options: ['train', 'flight'] };
  }

  session.frameSummary = {
    mode: session.trip.kind, source: session.trip.source, destination: session.trip.destination,
    date: session.trip.date, dateRange: session.trip.dateRange, passengers: session.trip.passengerCount, class: session.trip.class
  };

  if (/\bbook\s+a\.?$/i.test(text.trim())) {
    const heard = text.trim().replace(/[.!?]+$/, '');
    if (session.state === 'S5_CLASS') session.questionAttempts = { ...session.questionAttempts, class: (session.questionAttempts?.class ?? 0) + 1 };
    session.lastReply = say(lang, session.state === 'S5_CLASS' ? 'incompleteClass' : 'incompleteMode', { heard });
    const options = session.state === 'S5_CLASS' ? (session.trip.kind === 'flight' ? ['Economy', 'Business'] : ['Sleeper', '3AC', '2AC', '1AC']) : ['train', 'flight'];
    return { session, reply: session.lastReply, action: 'clarify', promptKey: session.state === 'S5_CLASS' ? 'incompleteClass' : 'incompleteMode', options };
  }

  if (session.state === 'S6_PAYMENT' && sensitivePaymentText(text)) {
    session.lastReply = say(lang, 'paymentDataOnScreen');
    return { session, reply: session.lastReply, action: 'payment-input-blocked', promptKey: 'paymentDataOnScreen' };
  }

  // Confidence check
  const shortNumericAnswer = ['S5_COUNT', 'S5_AGE'].includes(session.state) && /^\d$/.test(text.trim());
  if (turn.confidence < 0.25 || (text.trim().length < 2 && !shortNumericAnswer && !turn.slots.passenger_count)) {
    session.failures[session.state] = (session.failures[session.state] || 0) + 1;
    const promptKey = session.failures[session.state] >= 2 ? 'sttFallback' : 'didNotHear';
    session.lastReply = say(lang, promptKey);
    return { session, reply: session.lastReply, action: 'none', promptKey, fallback: session.failures[session.state] >= 2 };
  }

  // Pending language confirmation
  if (session.pendingLanguageConfirm) {
    if (looksYes(text)) {
      session.pendingLanguageConfirm = false;
      session.previousLanguage = undefined;
      session.lastReply = promptForState(session);
    } else if (no(text)) {
      session.language = session.previousLanguage ?? lang;
      session.pendingLanguageConfirm = false;
      session.previousLanguage = undefined;
      session.lastReply = promptForState(session);
    } else {
      session.lastReply = say(lang, 'languageAsk', {
        language: lang === 'bn' ? 'বাংলা' : lang === 'hi' ? 'हिंदी' : lang === 'ta' ? 'தமிழ்' : lang === 'te' ? 'తెలుగు' : 'English'
      });
    }
    return { session, reply: session.lastReply, action: 'language-confirm', promptKey: 'languageAsk' };
  }

  // Implicit language detection check before booking starts
  const indicScript = /[\u0900-\u097F]/.test(text)
    ? 'hi'
    : /[\u0980-\u09FF]/.test(text)
    ? 'bn'
    : /[\u0B80-\u0BFF]/.test(text)
    ? 'ta'
    : /[\u0C00-\u0C7F]/.test(text)
    ? 'te'
    : undefined;
  if (indicScript && indicScript !== lang) {
    session.languageCandidate = indicScript;
    session.languageCandidateCount = (session.languageCandidateCount || 0) + 1;
    if (session.languageCandidateCount >= 2) {
      session.previousLanguage = lang;
      session.language = indicScript;
      session.pendingLanguageConfirm = true;
      session.languageCandidate = undefined;
      session.languageCandidateCount = 0;
      session.lastReply = say(session.language, 'languageAsk', {
        language: session.language === 'bn' ? 'বাংলা' : session.language === 'hi' ? 'हिंदी' : session.language === 'ta' ? 'தமிழ்' : session.language === 'te' ? 'తెలుగు' : 'English'
      });
      return { session, reply: session.lastReply, action: 'language', promptKey: 'languageAsk' };
    }
  } else {
    session.languageCandidate = undefined;
    session.languageCandidateCount = 0;
  }

  // Repeat
  if (turn.intent === 'REPEAT') {
    session.lastReply = say(lang, 'repeat', { last: session.lastReply });
    return { session, reply: session.lastReply, action: 'none', promptKey: 'repeat' };
  }

  // Go back / Back one step
  if (turn.intent === 'CORRECTION' && /\b(go back|back one step)\b/i.test(text)) {
    const back: Record<State, State> = {
      S0_INTENT: 'S0_INTENT',
      S1: 'S1',
      S1_ORIGIN: 'S1',
      S1_DESTINATION: 'S1_ORIGIN',
      S1_DATE: 'S1_DESTINATION',
      S1_CONFIRM: 'S1',
      S2: 'S1_CONFIRM',
      S2_RECOVERY: 'S1_CONFIRM',
      S3: 'S1_CONFIRM',
      S4: 'S2',
      S4_CONFIRM: 'S4',
      S5_COUNT: 'S1_DATE',
      S5_CLASS: 'S5_COUNT',
      S5_NAME: 'S4_CONFIRM',
      S5_NAME_CONFIRM: 'S5_NAME',
      S5_AGE: 'S5_NAME_CONFIRM',
      S5_AGE_CONFIRM: 'S5_AGE',
      S5_GENDER: 'S5_AGE_CONFIRM',
      S5_GENDER_CONFIRM: 'S5_GENDER',
      S6: 'S5_GENDER_CONFIRM',
      S6_PAYMENT: 'S6',
      S7: 'S1',
      S8: 'S1',
      S9: 'S1',
      CANCEL_CONFIRM: 'S1'
    };
    session.state = back[session.state] ?? 'S1';
    session.lastReply = promptForState(session);
    return { session, reply: session.lastReply, action: 'back' };
  }

  const correction = turn.slots.correction_field;
  const value = turn.slots.correction_value;
  if (turn.slots.is_correction && correction && value && session.state !== 'S7') {
    const { trip, bookingState } = session;
    if (correction === 'date' && (!Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value || value < today())) {
      session.lastReply = say(lang, value < today() ? 'datePast' : 'askDate');
      return { session, reply: session.lastReply, action: 'none' };
    }
    if (correction === 'source') trip.source = bookingState.origin = value;
    if (correction === 'destination') trip.destination = bookingState.destination = value;
    if (correction === 'date') trip.date = bookingState.travelDate = value;
    if (correction === 'class') {
      const classes = trip.kind === 'train' ? trainClasses : ['Economy', 'Business'];
      if (!classes.includes(value)) {
        session.lastReply = say(lang, trip.kind === 'train' ? 'askClassTrain' : 'askClassFlight');
        return { session, reply: session.lastReply, action: 'route' };
      }
      trip.class = bookingState.travelClass = value;
    }
    if (correction === 'passenger_count') {
      trip.passengerCount = bookingState.passengerCount = value;
      trip.passengerCategories = undefined;
      bookingState.passengers = bookingState.passengers.slice(0, value);
    }
    trip.train = undefined;
    trip.fare = undefined;
    trip.fareBreakdown = undefined;
    bookingState.selectedOption = null;
    bookingState.availableOptions = [];
    bookingState.fare = null;
    bookingState.bookingStatus = 'collecting_details';
    bookingState.paymentStatus = 'not_started';
    session.state = trip.kind === 'train' && trip.source && trip.destination && trip.date ? 'S1_CONFIRM' : 'S1';
    if (trip.kind === 'train') {
      syncState(session);
      session.lastReply = promptForState(session);
      return { session, reply: session.lastReply, action: 'route' };
    }
    // Re-evaluate required flight fields without treating the correction as a new answer.
    text = '';
    turn = { ...turn, slots: {} };
  }

  // Help
  if (turn.intent === 'HELP' || (turn.intent === 'UNKNOWN' && (session.state === 'S1' || session.state === 'S0_INTENT') && session.trip.kind!=='flight' && !turn.slots.source && !turn.slots.destination && !turn.slots.date)) {
    session.lastReply = say(lang, 'help');
    return { session, reply: session.lastReply, action: 'none', promptKey: 'help' };
  }

  // Cancel
  if (turn.intent === 'CANCEL') {
    session.state = 'CANCEL_CONFIRM';
    session.lastReply = say(lang, 'cancelAsk');
    return { session, reply: session.lastReply, action: 'none', promptKey: 'cancelAsk' };
  }

  if (session.state === 'CANCEL_CONFIRM') {
    if (looksYes(text)) {
      session.trip = { kind: 'train' };
      session.bookingState = blank(lang).bookingState;
      session.state = 'S1';
      session.lastReply = say(lang, 'cancelled');
      return { session, reply: session.lastReply, action: 'none', promptKey: 'cancelled' };
    } else {
      session.state = session.lastConfirmedState ?? 'S1';
      session.lastReply = say(lang, 'help');
      return { session, reply: session.lastReply, action: 'none', promptKey: 'help' };
    }
  }

  // Delay status
  if (turn.intent === 'DELAY_STATUS') {
    if (session.state !== 'S1' && session.state !== 'S0_INTENT' && session.state !== 'S7' && session.state !== 'S8' && session.state !== 'S9') {
      const top = session.taskStack?.at(-1);
      if (!top || top.state !== session.state) {
        session.taskStack ??= [];
        session.taskStack.push({ kind: 'booking', state: session.state, pendingQuestion: session.pendingQuestion });
      }
    }
    const tr = trains.find(option => option.name === session.trip.train) ?? trains[0];
    session.activeTask = 'delay';
    session.lastReply = say(lang, 'delay', { train: tr.name, delay: tr.delay, time: '5:20 PM', platform: tr.platform });
    return { session, reply: session.lastReply, action: 'delay', promptKey: 'delay' };
  }

  // Resume the suspended booking only on an explicit continue command.
  if (/^(continue|resume|आगे जारी|जारी रखें|চালিয়ে যান|আবার শুরু|தொடரவும்|மீண்டும் தொடரவும்)$/i.test(text.trim())) {
    const task = session.taskStack?.pop();
    if (task?.kind === 'booking') { session.state = task.state; session.activeTask = 'booking'; }
    session.lastReply = promptForState(session);
    return { session, reply: session.lastReply, action: 'resume', promptKey: 'resume' };
  }

  // Empty-search recovery remains a live booking frame. Every slot has
  // already been extracted and applied above; retry with the updated frame.
  if (session.state === 'S2_RECOVERY') {
    if (session.trip.dateRange) {
      session.lastReply = say(lang, 'dateRangePrompt', { start: fmt(session.trip.dateRange.start), end: fmt(session.trip.dateRange.end) });
      return { session, reply: session.lastReply, action: 'date-range-search', promptKey: 'dateRangePrompt' };
    }
    if (turn.slots.source || turn.slots.destination || turn.slots.date || compatibleClass || turn.slots.passenger_count || turn.slots.booking_type) {
      const options = inventory?.(session.trip) ?? [];
      if (options.length) {
        session.state = session.trip.kind === 'flight' ? 'S9' : 'S2';
        session.bookingState.availableOptions = options;
        session.lastReply = say(lang, session.trip.kind === 'flight' ? 'chooseFlight' : 'availability');
        return { session, reply: session.lastReply, action: session.trip.kind === 'flight' ? 'flight-options' : 'availability', promptKey: session.trip.kind === 'flight' ? 'chooseFlight' : 'availability', options };
      }
      session.lastReply = say(lang, 'emptySoldOut', {
        mode: session.trip.kind === 'flight' ? 'flights' : 'trains', source: stationDisplayName(session.trip.source ?? '', lang),
        destination: stationDisplayName(session.trip.destination ?? '', lang), date: session.trip.date ? fmt(session.trip.date) : '', class: session.trip.class ?? ''
      });
      return { session, reply: session.lastReply, action: 'unavailable', promptKey: 'emptySearch' };
    }
    session.lastReply = say(lang, 'recoveryPrompt');
    return { session, reply: session.lastReply, action: 'unavailable', promptKey: 'recoveryPrompt' };
  }

  // Step 1: Identify Booking Intent
  if (session.state === 'S0_INTENT') {
    if (turn.slots.booking_type === 'flight' || turn.intent === 'BOOK_FLIGHT') {
      session.trip.kind = 'flight';
      session.bookingState.bookingType = 'flight';
      session.state = 'S1';
      session.lastReply = say(lang, 'askSource');
      return { session, reply: session.lastReply, action: 'intent-set', promptKey: 'askSource' };
    }
    session.trip.kind = 'train';
    session.bookingState.bookingType = 'train';
    session.state = 'S1';
    session.lastReply = say(lang, 'askSource');
    return { session, reply: session.lastReply, action: 'intent-set', promptKey: 'askSource' };
  }

  // Step 2, 3, 4: Location and Date Collection
  if (session.state === 'S1' || session.state === 'S1_ORIGIN' || session.state === 'S1_DESTINATION' || session.state === 'S1_DATE' || session.state === 'S1_CONFIRM') {
    const date = turn.slots.date;
    if (date && (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) {
      session.lastReply = say(lang, 'askDate');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askDate' };
    }
    if (turn.intent==='BOOK_FLIGHT'||turn.slots.booking_type==='flight'||session.trip.kind==='flight') {
      const t=session.trip;
      t.kind='flight'; session.bookingState.bookingType='flight';
      const slot=turn.slots;
      if(slot.destination)t.destination=slot.destination;
      const station = slot.source ?? slot.station_name;
      if(station && station!==t.destination){
        if(!t.source)t.source=station;
        else if(!t.destination && station!==t.source)t.destination=station;
      }
      if(slot.date && !slot.is_past_date && slot.date !== t.returnDate){if(t.date && t.tripType==='round_trip' && !t.returnDate)t.returnDate=slot.date;else t.date=slot.date;}
      if(/round.trip|return flight|वापसी|ফিরতি|திரும்ப|తిరుగు/i.test(text))t.tripType='round_trip';
      if(/one.way|एक तरफ|একমুখী|ஒருவழி|వన్ వే/i.test(text))t.tripType='one_way';
      if (slot.trip_type) t.tripType = slot.trip_type;
      if (slot.return_date) t.returnDate = slot.return_date;
      if (t.tripType === 'one_way') t.returnDate = undefined;
      if (slot.passenger_categories && slot.passenger_count && slot.passenger_count <= 9 && slot.passenger_categories.adults >= Math.max(1, slot.passenger_categories.infants)) {
        t.passengerCategories = slot.passenger_categories;
        t.passengerCount = slot.passenger_count;
      } else if (!slot.passenger_categories && slot.passenger_count && slot.passenger_count <= 9 && !t.passengerCategories) {
        t.passengerCount = slot.passenger_count;
      }
      if(t.date && t.tripType && !t.passengerCount && /^[1-9]$/.test(text.trim()))t.passengerCount=Number(text);
      if(/economy|इकोनॉमी|ইকোনমি|எகானமி|ఎకానమీ/i.test(text) || slot.class === 'Economy')t.class='Economy';
      if(/business|बिजनेस|বিজনেস|பிசினஸ்|బిజినెస్/i.test(text) || slot.class === 'Business')t.class='Business';
      if(t.returnDate && t.date && t.returnDate<t.date)t.returnDate=undefined;
      const key=!t.source?'askSource':!t.destination?'askDestination':!t.date?'askDate':!t.tripType?'askTripType':t.tripType==='round_trip'&&!t.returnDate?'askReturnDate':!t.passengerCount?'askPassengerCount':!t.passengerCategories?'askPassengerCategories':!t.class?'askClassFlight':'';
      if(key){session.state='S1';session.lastReply=say(lang,key);return {session,reply:session.lastReply,action:'route',promptKey:key};}
      session.bookingState.origin=t.source!;session.bookingState.destination=t.destination!;
      session.bookingState.travelDate=t.date!;session.bookingState.travelClass=t.class!;
      session.bookingState.passengerCount=t.passengerCount!;
      session.state='S9';session.lastReply=say(lang,'chooseFlight');
      return {session,reply:session.lastReply,action:'flight-options',promptKey:'chooseFlight',options:flights};
    }

    // Past date check
    if (turn.slots.is_past_date) {
      session.bookingState.getFieldState('travelDate').status = 'invalid';
      session.lastReply = say(lang, 'datePast');
      return { session, reply: session.lastReply, action: 'none', promptKey: 'datePast' };
    }

    // Update slots via Question Engine
    const slots = { ...turn.slots };
    if (slots.class && !trainClasses.includes(slots.class)) delete slots.class;
    updateBookingStateFromSlots(session.bookingState, slots, text, session.bookingState.currentQuestionId);

    // Update slots
    const stationInput = turn.slots.station_name || turn.slots.source;
    if (session.state === 'S1_DESTINATION' && session.trip.source && stationInput && !turn.slots.destination) {
      if (stationInput !== session.trip.source) {
        session.trip.destination = stationInput;
        session.bookingState.destination = stationInput;
      }
    } else {
      if (turn.slots.source) {
        session.trip.source = turn.slots.source;
        session.bookingState.origin = turn.slots.source;
      }
      if (turn.slots.destination && turn.slots.destination !== session.trip.source) {
        session.trip.destination = turn.slots.destination;
        session.bookingState.destination = turn.slots.destination;
      }
    }
    if (turn.slots.date) {
      session.trip.date = turn.slots.date;
      session.bookingState.travelDate = turn.slots.date;
      session.failures['S1_DATE'] = 0;
    }
    if (turn.slots.passenger_count) {
      session.trip.passengerCount = turn.slots.passenger_count;
      session.bookingState.passengerCount = turn.slots.passenger_count;
    }
    if (slots.class) {
      session.trip.class = slots.class;
      session.bookingState.travelClass = slots.class;
    }

    syncState(session);

    // Ambiguity checks (Section 15 Test 6)
    if (session.bookingState.fields.origin?.status === 'ambiguous') {
      const qResult = getNextQuestion(session.bookingState, lang);
      session.lastReply = qResult.nextQuestion || say(lang, 'askSource');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askSource' };
    }
    if (session.bookingState.fields.destination?.status === 'ambiguous') {
      const qResult = getNextQuestion(session.bookingState, lang);
      session.lastReply = qResult.nextQuestion || say(lang, 'askDestination');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askDestination' };
    }

    // If still in collection
    if (!session.trip.source) {
      session.state = 'S1_ORIGIN';
      session.bookingState.currentQuestionId = 'ask_origin';
      const suggestion = !turn.slots.source ? suggestClosestPlace(text, stations) : undefined;
      if (suggestion && !turn.slots.destination && !turn.slots.date && !turn.slots.booking_type) {
        logVoiceDebug('PLACE_SUGGEST', { input: text, suggestion, slot: 'source' });
        session.lastReply = `I couldn't find that place — did you mean ${suggestion}?`;
        return {
          session,
          reply: session.lastReply,
          action: 'route',
          promptKey: 'placeSuggestion',
          recoveryChoices: [{ label: suggestion, utterance: suggestion }]
        };
      }
      session.lastReply = say(lang, 'askSource');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askSource' };
    }
    if (!session.trip.destination) {
      session.state = 'S1_DESTINATION';
      session.bookingState.currentQuestionId = 'ask_destination';
      const suggestion = !turn.slots.destination ? suggestClosestPlace(text, stations) : undefined;
      if (suggestion && !turn.slots.source && !turn.slots.date && !turn.slots.booking_type) {
        logVoiceDebug('PLACE_SUGGEST', { input: text, suggestion, slot: 'destination' });
        session.lastReply = `I couldn't find that place — did you mean ${suggestion}?`;
        return {
          session,
          reply: session.lastReply,
          action: 'route',
          promptKey: 'askDestination',
          recoveryChoices: [{ label: suggestion, utterance: suggestion }]
        };
      }
      session.lastReply = say(lang, 'askDestination');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askDestination' };
    }
    if (session.trip.dateRange) {
      session.state = 'S2_RECOVERY';
      session.pendingQuestion = { slot: 'recovery', state: session.state };
      session.lastReply = say(lang, 'dateRangePrompt', { start: fmt(session.trip.dateRange.start), end: fmt(session.trip.dateRange.end) });
      return { session, reply: session.lastReply, action: 'date-range-search', promptKey: 'dateRangePrompt' };
    }
    if (!session.trip.date) {
      const wasDateStep = session.state === 'S1_DATE';
      session.state = 'S1_DATE';
      session.bookingState.currentQuestionId = 'ask_date';
      if (wasDateStep) {
        session.failures['S1_DATE'] = (session.failures['S1_DATE'] || 0) + 1;
      }
      const dateAttempts = session.failures['S1_DATE'] || 0;
      if (dateAttempts >= 2) {
        const dateChoicesByLang: Record<Language, Array<{ label: string; utterance: string }>> = {
          en: [
            { label: 'Today', utterance: 'today' },
            { label: 'Tomorrow', utterance: 'tomorrow' },
            { label: 'Next Week', utterance: 'next week' }
          ],
          hi: [
            { label: 'आज', utterance: 'आज' },
            { label: 'कल', utterance: 'कल' },
            { label: 'अगले हफ्ते', utterance: 'next week' }
          ],
          bn: [
            { label: 'আজ', utterance: 'আজ' },
            { label: 'আগামীকাল', utterance: 'আগামীকাল' },
            { label: 'পরের সপ্তাহ', utterance: 'next week' }
          ],
          ta: [
            { label: 'இன்று', utterance: 'இன்னிக்கு' },
            { label: 'நாளை', utterance: 'நாளை' },
            { label: 'அடுத்த வாரம்', utterance: 'next week' }
          ],
          te: [
            { label: 'Today', utterance: 'today' },
            { label: 'Tomorrow', utterance: 'tomorrow' },
            { label: 'Next Week', utterance: 'next week' }
          ]
        };
        const guidance: Record<Language, string> = {
          en: 'Please pick a travel date like "2nd January" or tap Today, Tomorrow, or Next Week below.',
          hi: 'कृपया "2 जनवरी" जैसी तारीख बताएं या नीचे आज, कल या अगले हफ्ते चुनें।',
          bn: 'অনুগ্রহ করে "২ জানুয়ারি" ধরনের তারিখ বলুন বা নিচে আজ, আগামীকাল বা পরের সপ্তাহ বেছে নিন।',
          ta: 'தயவுசெய்து "2 ஜனவரி" போன்ற தேதியைச் சொல்லுங்கள் அல்லது கீழே இன்று, நாளை, அடுத்த வாரம் என்பதைத் தட்டவும்.',
          te: 'Please pick a travel date like "2nd January" or tap Today, Tomorrow, or Next Week below.'
        };
        session.lastReply = guidance[lang];
        return {
          session,
          reply: session.lastReply,
          action: 'route',
          promptKey: 'askDate',
          recoveryChoices: dateChoicesByLang[lang]
        };
      }
      session.lastReply = say(lang, 'askDate');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askDate' };
    }

    // If source, destination, date are complete
    if (session.state !== 'S1_CONFIRM') {
      session.state = 'S1_CONFIRM';
      session.lastReply = say(lang, 'askConfirmRoute', {
        source: stationDisplayName(session.trip.source || '', lang),
        destination: stationDisplayName(session.trip.destination || '', lang),
        date: fmt(session.trip.date)
      });
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askConfirmRoute' };
    }

    // In S1_CONFIRM
    if (session.state === 'S1_CONFIRM') {
      if (turn.slots.source || turn.slots.destination || turn.slots.date) {
        session.lastReply = say(lang, 'askConfirmRoute', {
          source: stationDisplayName(session.trip.source || '', lang),
          destination: stationDisplayName(session.trip.destination || '', lang),
          date: fmt(session.trip.date || '')
        });
        return { session, reply: session.lastReply, action: 'route-corrected', promptKey: 'askConfirmRoute' };
      }
      if (no(text)) {
        session.lastReply = say(lang, 'wrongDate');
        session.state = 'S1';
        return { session, reply: session.lastReply, action: 'none', promptKey: 'wrongDate' };
      }
      if (looksYes(text)) {
        const openDate = addDays(session.trip.date!, -60);
        if (session.trip.date! > addDays(today(), 60)) {
          session.state = 'S3';
          session.lastReply = say(lang, 'notOpen', { date: fmt(openDate) });
          return { session, reply: session.lastReply, action: 'not-open', promptKey: 'notOpen', opensAt: openDate };
        }
        if (!session.trip.passengerCount) {
          session.state = 'S5_COUNT';
          session.bookingState.currentQuestionId = 'ask_passenger_count';
          session.lastReply = say(lang, 'askPassengerCount');
          return { session, reply: session.lastReply, action: 'route', promptKey: 'askPassengerCount' };
        }
        if (!session.trip.class) {
          session.state = 'S5_CLASS';
          session.bookingState.currentQuestionId = 'ask_class';
          session.lastReply = say(lang, 'askClassTrain');
          return { session, reply: session.lastReply, action: 'route', promptKey: 'askClassTrain' };
        }
        session.state = 'S2';
        session.bookingState.availableOptions = trains;
        session.lastReply = say(lang, 'availability');
        return { session, reply: session.lastReply, action: 'availability', promptKey: 'availability', options: trains };
      }
    }
  }

  if (session.state === 'S5_COUNT' || session.state === 'S5_CLASS') {
    if (session.state === 'S5_CLASS') {
      const trainClass = turn.slots.class ?? (session.questionAttempts?.class && session.questionAttempts.class >= 3 && looksYes(text) ? (session.trip.kind === 'flight' ? 'Economy' : 'SL') : undefined);
      const validClasses = session.trip.kind === 'flight' ? ['Economy', 'Business'] : trainClasses;
      if (!trainClass || !validClasses.includes(trainClass)) {
        session.questionAttempts ??= {};
        const attempt = session.questionAttempts.class = (session.questionAttempts.class ?? 0) + 1;
        const key = attempt === 1 ? (session.trip.kind === 'flight' ? 'classRetryFlight' : 'classRetry') : attempt === 2 ? (session.trip.kind === 'flight' ? 'classChoicesFlight' : 'classChoices') : (session.trip.kind === 'flight' ? 'classDefaultFlight' : 'classDefault');
        session.lastReply = say(lang, key);
        return { session, reply: session.lastReply, action: 'route', promptKey: key, ...(attempt >= 2 ? { options: session.trip.kind === 'flight' ? ['Economy', 'Business'] : ['Sleeper', '3AC', '2AC', '1AC'] } : {}) };
      }
      session.trip.class = session.bookingState.travelClass = trainClass;
    } else {
      const count = turn.slots.passenger_count ?? (session.questionAttempts?.passenger_count && session.questionAttempts.passenger_count >= 3 && looksYes(text) ? 1 : undefined);
      if (!count || count < 1 || count > 9) {
        session.questionAttempts ??= {};
        const attempt = session.questionAttempts.passenger_count = (session.questionAttempts.passenger_count ?? 0) + 1;
        const key = attempt === 1 ? 'passengerCountRetry' : attempt === 2 ? 'passengerCountChoices' : 'passengerCountDefault';
        session.lastReply = say(lang, key);
        return { session, reply: session.lastReply, action: 'route', promptKey: key, ...(attempt >= 2 ? { options: [1, 2, 3] } : {}) };
      }
      session.trip.passengerCount = session.bookingState.passengerCount = count;
      if (!session.trip.class) {
        session.state = 'S5_CLASS';
        session.bookingState.currentQuestionId = 'ask_class';
        session.lastReply = promptForState(session);
        return { session, reply: session.lastReply, action: 'route', promptKey: session.trip.kind === 'flight' ? 'askClassFlight' : 'askClassTrain' };
      }
    }
    session.bookingState.currentQuestionId = null;
    if (session.trip.kind === 'flight') {
      session.state = 'S9';
      session.lastReply = say(lang, 'chooseFlight');
      return { session, reply: session.lastReply, action: 'flight-options', promptKey: 'chooseFlight', options: flights };
    }
    session.state = 'S2';
    syncState(session);
    session.lastReply = say(lang, 'availability');
    return { session, reply: session.lastReply, action: 'availability', promptKey: 'availability', options: trains };
  }

  // Pre-booking alert (>60 days)
  if (session.state === 'S3') {
    if (turn.intent === 'SET_ALERT' || looksYes(text)) {
      session.lastReply = say(lang, 'alertDone');
      session.state = 'S2';
      return {
        session,
        reply: session.lastReply,
        action: 'alert',
        promptKey: 'alertDone',
        alert: { source: session.trip.source, destination: session.trip.destination, date: session.trip.date, opensAt: addDays(session.trip.date!, -60) }
      };
    }
    if (no(text)) {
      session.state = 'S1';
      session.lastReply = say(lang, 'help');
      return { session, reply: session.lastReply, action: 'none', promptKey: 'help' };
    }
  }

  // Step 7 & 8: Search Availability & Select Train
  if (session.state === 'S2' || session.state === 'S4' || session.state === 'S4_CONFIRM') {
    if (session.state === 'S2' && (turn.intent === 'YES' || looksYes(text))) {
      session.state = 'S4';
      session.lastReply = say(lang, 'chooseTrain');
      return { session, reply: session.lastReply, action: 'select-train', promptKey: 'chooseTrain', options: trains };
    }

    // Option matching by train name, class, or position
    const requestedClass = turn.slots.class ?? session.trip.class;
    const verified = inventory?.({ ...session.trip, class: requestedClass });
    const position = turn.slots.selected_index;
    const choice = turn.slots.train_choice;
    const selected = verified?.find(option => option.name === choice ||
      text.toLowerCase().includes(option.name.split(' ')[0].toLowerCase())) ??
      (typeof position === 'number' ? verified?.[position] : undefined);
    const t = verified ? selected :
      trains.find(x => text.toLowerCase().includes(x.name.split(' ')[0].toLowerCase())) ??
      (turn.slots.train_choice ? trains.find(x => x.name.toLowerCase().includes(turn.slots.train_choice!.toLowerCase())) : undefined) ??
      (turn.slots.class ? trains.find(x => x.class === turn.slots.class) : undefined) ??
      (typeof turn.slots.selected_index === 'number' ? trains[turn.slots.selected_index] : undefined) ??
      (text.toLowerCase().includes('second') ? trains[1] : undefined) ??
      (text.toLowerCase().includes('first') ? trains[0] : undefined);

    if (t) {
      session.trip.train = t.name;
      session.trip.class = turn.slots.class ?? session.trip.class ?? t.class;
      const fares = 'classes' in t ? t.classes as Record<string,{fare:number}|undefined> : undefined;
      if (verified) session.trip.class = t.class;
      session.bookingState.travelClass = session.trip.class;
      session.trip.fare = (fares?.[session.trip.class]?.fare ?? t.fare) * (session.bookingState.passengerCount || 1);
      session.trip.fareBreakdown = scaleFareBreakdown((t as SearchOption).fareBreakdown, session.bookingState.passengerCount||1)
        ?? {baseFare:session.trip.fare,taxes:0,convenienceFee:0,total:session.trip.fare};
      session.bookingState.selectedOption = t;
      session.bookingState.fare = session.trip.fare;
      session.state = 'S4_CONFIRM';
      syncState(session);
      session.lastReply = say(lang, 'trainConfirm', { train: t.name, class: session.trip.class, time: t.departure });
      return { session, reply: session.lastReply, action: 'train-selected', promptKey: 'trainConfirm' };
    }

    if (session.state === 'S4_CONFIRM') {
      if (no(text)) {
        session.state = 'S4';
        session.lastReply = say(lang, 'chooseTrain');
        return { session, reply: session.lastReply, action: 'none', promptKey: 'chooseTrain' };
      }
      if (looksYes(text)) {
        session.state = 'S5_NAME';
        session.lastConfirmedState = 'S4_CONFIRM';
        session.bookingState.currentPassengerIndex = 0;
        session.lastReply = say(lang, 'askName');
        return { session, reply: session.lastReply, action: 'passenger', promptKey: 'askName' };
      }
    }
  }

  // Step 9: Collect Passenger Information
  if (session.state === 'S5_NAME') {
    const pName = nameFrom(text, turn.slots);
    session.trip.passengerName = pName;
    const currIdx = session.bookingState.currentPassengerIndex || 0;
    if (!session.bookingState.passengers[currIdx]) {
      session.bookingState.passengers[currIdx] = { name: pName };
    } else {
      session.bookingState.passengers[currIdx].name = pName;
    }
    syncState(session);
    session.state = 'S5_NAME_CONFIRM';
    const letters = pName.split(/\s+/).map(word => [...word].map(c => c.toLocaleUpperCase()).join('-')).join(', ');
    session.lastReply = say(lang, 'spell', { letters });
    return { session, reply: session.lastReply, action: 'spell', promptKey: 'spell', letters };
  }

  if (session.state === 'S5_NAME_CONFIRM') {
    if (no(text)) {
      session.state = 'S5_NAME';
      session.lastReply = say(lang, 'spellAgain');
      return { session, reply: session.lastReply, action: 'spell-correction', promptKey: 'spellAgain' };
    }
    if (looksYes(text)) {
      session.state = 'S5_AGE';
      session.lastReply = say(lang, 'askAge');
      return { session, reply: session.lastReply, action: 'age', promptKey: 'askAge' };
    }
  }

  if (session.state === 'S5_AGE') {
    const ageVal = turn.slots.age ?? Number(text.match(/\d+/)?.[0]);
    if (!Number.isInteger(ageVal) || ageVal < 0 || ageVal > 120) {
      session.lastReply = say(lang, 'askAge');
      return { session, reply: session.lastReply, action: 'age', promptKey: 'askAge' };
    }
    session.trip.age = ageVal;
    const currIdx = session.bookingState.currentPassengerIndex || 0;
    if (session.bookingState.passengers[currIdx]) {
      session.bookingState.passengers[currIdx].age = ageVal;
    }
    syncState(session);
    session.state = 'S5_AGE_CONFIRM';
    session.lastReply = say(lang, 'confirmAge', { age: ageVal });
    return { session, reply: session.lastReply, action: 'age-confirm', promptKey: 'confirmAge' };
  }

  if (session.state === 'S5_AGE_CONFIRM') {
    if (no(text)) {
      session.state = 'S5_AGE';
      session.lastReply = say(lang, 'askAge');
      return { session, reply: session.lastReply, action: 'age', promptKey: 'askAge' };
    }
    if (looksYes(text)) {
      session.state = 'S5_GENDER';
      session.lastReply = say(lang, 'askGender');
      return { session, reply: session.lastReply, action: 'gender', promptKey: 'askGender' };
    }
  }

  if (session.state === 'S5_GENDER') {
    const gVal = turn.slots.gender ?? text.trim();
    session.trip.gender = gVal;
    const currIdx = session.bookingState.currentPassengerIndex || 0;
    if (session.bookingState.passengers[currIdx]) {
      session.bookingState.passengers[currIdx].gender = gVal;
    }
    syncState(session);
    session.state = 'S5_GENDER_CONFIRM';
    session.lastReply = say(lang, 'confirmGender', { gender: gVal });
    return { session, reply: session.lastReply, action: 'gender-confirm', promptKey: 'confirmGender' };
  }

  if (session.state === 'S5_GENDER_CONFIRM') {
    if (no(text)) {
      session.state = 'S5_GENDER';
      session.lastReply = say(lang, 'askGender');
      return { session, reply: session.lastReply, action: 'gender', promptKey: 'askGender' };
    }
    if (looksYes(text)) {
      const nextIdx = (session.bookingState.currentPassengerIndex || 0) + 1;
      const totalCount = session.bookingState.passengerCount || 1;
      if (nextIdx < totalCount) {
        // Collect next passenger
        session.bookingState.currentPassengerIndex = nextIdx;
        session.state = 'S5_NAME';
        session.lastReply = say(lang, 'passengerProgress', { current: nextIdx + 1, total: totalCount });
        return { session, reply: session.lastReply, action: 'next-passenger', promptKey: 'passengerProgress' };
      }

      // All passengers collected -> Move to Step 10: Final confirmation summary
      session.state = 'S6';
      session.bookingState.bookingStatus = 'confirming';
      session.lastReply = say(lang, 'summary', {
        source: stationDisplayName(session.trip.source || '', lang),
        destination: stationDisplayName(session.trip.destination || '', lang),
        date: fmt(session.trip.date!),
        train: session.trip.train,
        class: session.trip.class,
        name: session.trip.passengerName,
        age: session.trip.age,
        fare: session.trip.fare
      });
      return { session, reply: session.lastReply, action: 'summary', promptKey: 'summary' };
    }
  }

  // Step 10 & 11: Final Confirmation and Payment
  if (session.state === 'S6') {
    if (explicitConfirm(text) && turn.confidence >= 0.5) {
      session.state = 'S6_PAYMENT';
      session.activeTask = 'payment';
      session.timers ??= {};
      session.timers.paymentExpiresAt ??= Date.now() + 5 * 60 * 1000;
      session.bookingState.bookingStatus='payment';
      session.bookingState.paymentStatus='pending';
      session.lastReply = say(lang,'paymentPrompt',{fare:session.trip.fare});
      return {session,reply:session.lastReply,action:'checkout',promptKey:'paymentPrompt'};
    }
    session.lastReply = say(lang, 'confirmRisk');
    return { session, reply: session.lastReply, action: 'none', promptKey: 'confirmRisk' };
  }

  // Flight Selection
  if (session.state === 'S9') {
    const verified = inventory?.(session.trip);
    const options = verified ?? flights;
    const flight = options.find(x => x.name===turn.slots.train_choice || x.name===turn.slots.flight_choice || text.toLowerCase().includes(x.name.toLowerCase())) ??
      (typeof turn.slots.selected_index === 'number' ? options[turn.slots.selected_index] : undefined) ??
      (explicitConfirm(text) ? options[0] : undefined);
    if(!flight){session.lastReply=say(lang,'chooseFlight');return {session,reply:session.lastReply,action:'flight-options',promptKey:'chooseFlight'};}
    session.trip.train = flight.name;
    const mockFlight = verified ? undefined : flights.find(option => option.name === flight.name);
    const cabin = mockFlight?.classes[session.trip.class === 'Business' ? 'Business' : 'Economy'];
    const fare = cabin ? cabin.fare * (session.trip.tripType==='round_trip' ? 2 : 1) : flight.fare;
    session.trip.fare = fare * (session.trip.passengerCount || 1);
    session.trip.fareBreakdown = scaleFareBreakdown((flight as SearchOption).fareBreakdown, session.trip.passengerCount||1)
      ?? {baseFare:session.trip.fare,taxes:0,convenienceFee:0,total:session.trip.fare};
    session.trip.class ??= 'Economy';
    session.bookingState.selectedOption = flight;
    session.bookingState.fare = session.trip.fare;
    session.state = 'S5_NAME';
    session.bookingState.currentPassengerIndex = 0;
    session.lastReply = say(lang, 'askName');
    return { session, reply: session.lastReply, action: 'flight-selected', promptKey: 'askName' };
  }

  session.failures[session.state] = (session.failures[session.state] || 0) + 1;
  session.lastReply = say(lang, 'noMatch');
  return { session, reply: session.lastReply, action: 'none', promptKey: 'noMatch', fallback: session.failures[session.state] >= 3 };
}

function pendingForState(state: State): Session['pendingQuestion'] {
  const slotByState: Partial<Record<State, NonNullable<Session['pendingQuestion']>['slot']>> = {
    S0_INTENT: 'mode',
    S1: 'source', S1_ORIGIN: 'source', S1_DESTINATION: 'destination', S1_DATE: 'date', S1_CONFIRM: 'confirmation', S2_RECOVERY: 'recovery',
    S5_COUNT: 'passenger_count', S5_CLASS: 'class', S5_NAME: 'passenger_name', S5_NAME_CONFIRM: 'confirmation',
    S5_AGE: 'age', S5_AGE_CONFIRM: 'confirmation', S5_GENDER: 'gender', S5_GENDER_CONFIRM: 'confirmation',
    S6: 'confirmation', S6_PAYMENT: 'confirmation', S4: 'train_choice', S4_CONFIRM: 'confirmation'
  };
  const slot = slotByState[state];
  return slot ? { slot: slot as NonNullable<Session['pendingQuestion']>['slot'], state } : undefined;
}

function localizedPassengerFact(count: number, language: Language, adults?: number): string {
  const words: Record<Language, Record<number, string>> = {
    en: { 1: 'one', 2: 'two', 3: 'three', 4: 'four' },
    hi: { 1: 'एक', 2: 'दो', 3: 'तीन', 4: 'चार' },
    bn: { 1: 'এক', 2: 'দুই', 3: 'তিন', 4: 'চার' },
    ta: { 1: 'ஒன்று', 2: 'இரண்டு', 3: 'மூன்று', 4: 'நான்கு' },
    te: { 1: 'ఒకరు', 2: 'ఇద్దరు', 3: 'ముగ్గురు', 4: 'నలుగురు' }
  };
  const number = words[language][count] ?? String(count);
  if (language === 'hi') return `${number} ${adults !== undefined ? 'वयस्क' : 'यात्री'}`;
  if (language === 'bn') return `${number} ${adults !== undefined ? 'জন প্রাপ্তবয়স্ক' : 'জন যাত্রী'}`;
  if (language === 'ta') return `${number} ${adults !== undefined ? 'வயது வந்தவர்' : 'பயணி'}`;
  if (language === 'te') return `${number} ${adults !== undefined ? 'పెద్దలు' : 'ప్రయాణికులు'}`;
  return `${number} ${adults !== undefined ? (count === 1 ? 'adult' : 'adults') : (count === 1 ? 'passenger' : 'passengers')}`;
}

function localizedClass(value: string, language: Language): string {
  const labels: Record<string, Partial<Record<Language, string>>> = {
    Business: { hi: 'बिज़नेस', bn: 'বিজনেস', ta: 'பிசினஸ்' },
    Economy: { hi: 'इकोनॉमी', bn: 'ইকোনমি', ta: 'எகானமி' },
    Sleeper: { hi: 'स्लीपर', bn: 'স্লিপার', ta: 'ஸ்லீப்பர்' },
    SL: { en: 'Sleeper', hi: 'स्लीपर', bn: 'স্লিপার', ta: 'ஸ்லீப்பர்' },
    '3AC': { hi: '3 एसी', bn: 'থ্রি এ সি', ta: '3 ஏ சி' },
    '2AC': { hi: '2 एसी', bn: 'টু এ সি', ta: '2 ஏ சி' },
    '1AC': { hi: '1 एसी', bn: 'ওয়ান এ সি', ta: '1 ஏ சி' }
  };
  return labels[value]?.[language] ?? value;
}

function slotFacts(slots: Turn['slots'], session: Session): string[] {
  const language = session.language;
  const facts: string[] = [];
  if (slots.source) facts.push(stationDisplayName(slots.source, language));
  if (slots.destination) facts.push(stationDisplayName(slots.destination, language));
  if (slots.date_range) {
    facts.push(`${formatSpokenDate(fmt(slots.date_range.start), language)} – ${formatSpokenDate(fmt(slots.date_range.end), language)}`);
  } else if (slots.date) facts.push(formatSpokenDate(fmt(slots.date), language));
  if (slots.trip_type) facts.push(language === 'hi' ? (slots.trip_type === 'one_way' ? 'एक तरफ़ा' : 'आना-जाना') : language === 'bn' ? (slots.trip_type === 'one_way' ? 'একমুখী' : 'যাওয়া-আসা') : language === 'ta' ? (slots.trip_type === 'one_way' ? 'ஒருவழி' : 'திரும்பும் பயணம்') : (slots.trip_type === 'one_way' ? 'one way' : 'round trip'));
  if (slots.return_date) facts.push(formatSpokenDate(fmt(slots.return_date), language));
  if (slots.passenger_categories) {
    const categories = slots.passenger_categories;
    if (categories.adults) facts.push(localizedPassengerFact(categories.adults, language, categories.adults));
    if (categories.children) facts.push(`${categories.children} ${language === 'hi' ? 'बच्चे' : language === 'bn' ? 'শিশু' : language === 'ta' ? 'குழந்தைகள்' : 'children'}`);
    if (categories.infants) facts.push(`${categories.infants} ${language === 'hi' ? 'शिशु' : language === 'bn' ? 'শিশু' : language === 'ta' ? 'கைக்குழந்தைகள்' : 'infants'}`);
  } else if (slots.passenger_count) facts.push(localizedPassengerFact(slots.passenger_count, language));
  if (slots.class) facts.push(localizedClass(slots.class, language));
  if (slots.booking_type) facts.push(language === 'hi' ? (slots.booking_type === 'train' ? 'ट्रेन' : 'फ्लाइट') : language === 'bn' ? (slots.booking_type === 'train' ? 'ট্রেন' : 'বিমান') : language === 'ta' ? (slots.booking_type === 'train' ? 'ரயில்' : 'விமானம்') : (slots.booking_type === 'train' ? 'trains' : 'flights'));
  return facts;
}

function modeSwitchSummary(session: Session): string {
  const { trip, language } = session;
  const parts: string[] = [];
  if (trip.source && trip.destination) {
    const connector = language === 'hi' ? ' से' : language === 'bn' ? ' থেকে' : language === 'ta' ? ' முதல்' : ' to';
    parts.push(`${stationDisplayName(trip.source, language)}${connector} ${stationDisplayName(trip.destination, language)}`);
  } else if (trip.source) parts.push(stationDisplayName(trip.source, language));
  else if (trip.destination) parts.push(stationDisplayName(trip.destination, language));
  if (trip.date) parts.push(formatSpokenDate(fmt(trip.date), language));
  if (trip.passengerCount) parts.push(localizedPassengerFact(trip.passengerCount, language, trip.passengerCategories?.adults));
  if (trip.class) parts.push(localizedClass(trip.class, language));
  return parts.join(', ');
}

function missingModeSwitchQuestion(session: Session, key: string | undefined): string {
  if (key === 'switchToFlightClass') return say(session.language, 'askClassFlight');
  if (key === 'switchToTrainClass') return say(session.language, 'askClassTrain');
  if (key === 'askConfirmRoute') return say(session.language, 'switchConfirmQuestion');
  return key ? say(session.language, key, {
    source: session.trip.source ? stationDisplayName(session.trip.source, session.language) : '',
    destination: session.trip.destination ? stationDisplayName(session.trip.destination, session.language) : '',
    date: session.trip.date ? fmt(session.trip.date) : ''
  }) : promptForState(session);
}

function nearestOriginCode(destination: string | undefined): string {
  const choices = originChoices(destination, 'en');
  const nearest = choices.at(-1)?.utterance;
  return station(nearest ?? '') ?? 'KOAA';
}

export function computeExpectsUserResponse(params: { state: State; action?: string; promptKey?: string }): boolean {
  const { state, action, promptKey } = params;
  // Terminal, payment-form, informational, and error/notice turns stay manual
  if (state === 'S6_PAYMENT' || state === 'S7' || state === 'S8') return false;
  if (
    action === 'none' ||
    action === 'unavailable' ||
    action === 'cancelled' ||
    action === 'alert' ||
    action === 'delay' ||
    action === 'date-range-search' ||
    action === 'availability' ||
    action === 'flight-options'
  ) {
    return false;
  }
  if (promptKey === 'datePast' || promptKey === 'notOpen' || promptKey === 'emptySearch' || promptKey === 'noMatch') {
    return false;
  }
  return true;
}

type TransitionResult = ReturnType<typeof transitionInner> & {
  recoveryChoices?: RecoveryChoice[];
  expectsUserResponse?: boolean;
  micPolicy?: 'auto' | 'manual';
};

export function transition(current: Session | undefined, text: string, turn: Turn, inventory?: SearchInventory): TransitionResult {
  const priorDefault = current?.pendingDefaultOrigin;
  const result = transitionInner(current, text, turn, inventory) as TransitionResult;
  const { session } = result;
  if (result.action === 'mode-switch') {
    const prefixKey = session.trip.kind === 'train' ? 'switchTrainAck' : 'switchFlightAck';
    const summary = modeSwitchSummary(session);
    const question = missingModeSwitchQuestion(session, result.promptKey);
    result.reply = `${say(session.language, prefixKey)}${summary ? ` ${summary}.` : ''} ${question}`.trim();
    result.promptKey = prefixKey;
  } else if (session.modeSpecified && !session.trip.source && session.trip.destination && ['S1', 'S1_ORIGIN'].includes(session.state) &&
    result.promptKey !== 'placeSuggestion' &&
    !['route-conflict', 'language', 'language-switch', 'language-confirm', 'delay', 'resume', 'back', 'start-over', 'cancelled'].includes(result.action)) {
    const dateRange = session.trip.dateRange;
    const range = dateRange
      ? `${formatSpokenDate(fmt(dateRange.start), session.language)} ${session.language === 'hi' ? 'से' : session.language === 'bn' ? 'থেকে' : session.language === 'ta' ? 'முதல்' : 'to'} ${formatSpokenDate(fmt(dateRange.end), session.language)}`
      : '';
    const initialOriginPrompt = current?.state === 'S0_INTENT' || result.action === 'intent-set';
    if (initialOriginPrompt && !dateRange) {
      const facts = slotFacts(turn.slots, session);
      const ack = facts.length ? `${say(session.language, 'originAck', { facts: facts.join(', ') })} ` : '';
      result.reply = `${ack}${say(session.language, 'askSource')}`;
      result.promptKey = 'originInitial';
    } else if (dateRange) {
      result.reply = say(session.language, 'originRange', { range });
      result.promptKey = 'originRange';
      result.recoveryChoices = originChoices(session.trip.destination, session.language);
    } else {
      const attempt = session.questionAttempts = { ...session.questionAttempts, source: (session.questionAttempts?.source ?? 0) + 1 };
      const count = attempt.source;
      const facts = slotFacts(turn.slots, session);
      const ack = facts.length ? `${say(session.language, 'originAck', { facts: facts.join(', ') })} ` : '';
      if (count === 1) {
        result.reply = `${ack}${say(session.language, 'originRetry')}`;
        result.promptKey = 'originRetry';
      } else if (count === 2) {
        result.reply = `${ack}${say(session.language, 'originChips')}`;
        result.promptKey = 'originChips';
        result.recoveryChoices = originChoices(session.trip.destination, session.language);
      } else {
        const defaultOrigin = priorDefault ?? nearestOriginCode(session.trip.destination);
        session.pendingDefaultOrigin = defaultOrigin;
        result.reply = `${ack}${say(session.language, 'originDefault', { station: stationDisplayName(defaultOrigin, session.language) })}`;
        result.promptKey = 'originDefault';
        result.recoveryChoices = originChoices(session.trip.destination, session.language);
      }
    }
  } else if (result.action === 'date-range-search' && session.trip.dateRange) {
    const range = session.trip.dateRange;
    result.reply = say(session.language, 'dateRangeResults', {
      start: formatSpokenDate(fmt(range.start), session.language),
      end: formatSpokenDate(fmt(range.end), session.language)
    });
    result.promptKey = 'dateRangeResults';
  } else if (turn.slots.class && result.action !== 'language-switch') {
    const fact = slotFacts({ class: turn.slots.class }, session).join(', ');
    result.reply = `${say(session.language, 'originAck', { facts: fact })} ${result.reply}`;
    result.promptKey = 'classCaptured';
  }
  const capturedFacts = slotFacts(turn.slots, session);
  const acknowledgementAtStart = /^(?:Got it\b|I noted\b|Understood\b|Okay\b|Sure\b|Found\b|समझ|समझा|ठीक|ज़रूर|बिल्कुल|बুঝেছি|ঠিক|অবশ্যই|சரி|புரிந்தது|நிச்சயம்)/iu;
  if (capturedFacts.length && result.action !== 'route-conflict' && result.action !== 'language-switch' && !acknowledgementAtStart.test(result.reply)) {
    result.reply = `${say(session.language, 'originAck', { facts: capturedFacts.join(', ') })} ${result.reply}`;
  }
  const previousAssistant = session.history?.at(-1)?.assistant;
  if (previousAssistant && result.reply === previousAssistant) {
    const recentReplies = new Set((session.history ?? []).slice(-5).map(turn => turn.assistant));
    const variantKey = result.promptKey && spokenVariantCount(session.language, result.promptKey) > 1
      ? result.promptKey
      : session.state === 'S2_RECOVERY' ? 'recoveryPromptAlt' : 'replyAgain';
    const variantCount = spokenVariantCount(session.language, variantKey);
    const variants = Array.from({ length: Math.max(1, variantCount) }, (_, index) => saySpoken(session.language, variantKey, {}, index));
    const alternate = variants.find(variant => !recentReplies.has(variant)) ?? variants.find(variant => variant !== previousAssistant) ?? say(session.language, variantKey);
    result.reply = alternate;
  }
  // Keep repeat/replay bound to the final spoken text after acknowledgements,
  // origin recovery, localized phrasing, or consecutive-prompt rotation.
  session.lastReply = result.reply;
  session.pendingQuestion = pendingForState(session.state);
  const expectsUserResponse = computeExpectsUserResponse({
    state: session.state,
    action: result.action,
    promptKey: result.promptKey
  });
  result.expectsUserResponse = expectsUserResponse;
  result.micPolicy = expectsUserResponse ? 'auto' : 'manual';
  logVoiceDebug('MIC_POLICY', { state: session.state, action: result.action, expectsUserResponse, micPolicy: result.micPolicy });
  session.history ??= [];
  const safeUserText = result.session.state === 'S6_PAYMENT' && sensitivePaymentText(text) ? '[payment details omitted]' : text;
  session.history.push({ user: safeUserText, assistant: result.reply, state: session.state, language: session.language });
  if (session.history.length > 8) session.history.splice(0, session.history.length - 8);
  return result;
}
