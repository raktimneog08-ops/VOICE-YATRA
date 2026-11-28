import { trains, flights } from './mockData.js';
import { say, type Language } from './prompts.js';
import type { Intent, Slots } from './understanding.js';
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
  previousLanguage?: Language;
  pendingLanguageConfirm?: boolean;
  languageCandidate?: Language;
  languageCandidateCount?: number;
  trip: {
    kind: 'train' | 'flight';
    source?: string;
    destination?: string;
    date?: string;
    class?: string;
    train?: string;
    fare?: number;
    passengerName?: string;
    age?: number;
    gender?: string;
    pnr?: string;
    passengerCount?: number;
    passengers?: Passenger[];
  };
  bookingState: BookingState;
  lastReply: string;
  lastIntent?: Intent;
  failures: Record<string, number>;
  lastConfirmedState?: State;
};

export type Turn = { intent: Intent; slots: Slots; language: Language; confidence: number };

const fmt = (iso: string) => {
  if (!iso || typeof iso !== 'string') return '';
  try {
    const d = new Date(iso.includes('T') ? iso : `${iso}T12:00:00+05:30`);
    if (isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'long',
      timeZone: 'Asia/Kolkata'
    }).format(d);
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
const nextPnr = () => Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join('');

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
        : say(lang, 'askConfirmRoute', { source: t.source, destination: t.destination, date: t.date });
    case 'S1_DESTINATION':
      return say(lang, 'askDestination');
    case 'S1_DATE':
      return say(lang, 'askDate');
    case 'S1_CONFIRM':
      return say(lang, 'askConfirmRoute', { source: t.source, destination: t.destination, date: t.date });
    case 'S2':
      return say(lang, 'availability');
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
        source: t.source,
        destination: t.destination,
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

export function transition(current: Session | undefined, text: string, turn: Turn) {
  let session = current ?? blank(turn.language);
  if (!session.bookingState) {
    session.bookingState = blank(session.language).bookingState;
  }
  syncState(session);

  if (!current || (!current.lastIntent && current.state === 'S1' && !current.trip.source && turn.language !== current.language)) {
    session.language = turn.language;
  }
  const lang = session.language;
  session.lastIntent = turn.intent;

  // Confidence check
  if (turn.confidence < 0.25 || text.trim().length < 2) {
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

  // Explicit language change
  if (turn.intent === 'CHANGE_LANGUAGE') {
    const requested = turn.language || lang;
    session.previousLanguage = lang;
    session.language = requested;
    session.pendingLanguageConfirm = true;
    session.lastReply = say(requested, 'languageAsk', {
      language: requested === 'bn' ? 'বাংলা' : requested === 'hi' ? 'हिंदी' : requested === 'ta' ? 'தமிழ்' : requested === 'te' ? 'తెలుగు' : 'English'
    });
    return { session, reply: session.lastReply, action: 'language', promptKey: 'languageAsk' };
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
  if (indicScript && indicScript !== lang && !session.trip.source) {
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

  // Real-world corrections & interruptions (Rule D & Rule E)
  if (turn.slots.is_correction && session.state !== 'S1' && session.state !== 'S0_INTENT') {
    if (turn.slots.correction_field === 'destination' && turn.slots.correction_value) {
      session.bookingState.destination = turn.slots.correction_value;
      session.trip.destination = turn.slots.correction_value;
      session.bookingState.selectedOption = null;
      session.bookingState.availableOptions = [];
      syncState(session);
      session.state = 'S2';
      session.lastReply = say(lang, 'availability');
      return { session, reply: session.lastReply, action: 'availability', promptKey: 'availability', options: trains };
    }
    if (turn.slots.correction_field === 'passenger_count' && turn.slots.correction_value) {
      session.bookingState.passengerCount = turn.slots.correction_value;
      session.trip.passengerCount = turn.slots.correction_value;
      if (session.trip.fare && session.bookingState.selectedOption) {
        session.trip.fare = (session.bookingState.selectedOption.fare || 1850) * (session.bookingState.passengerCount || 1);
        session.bookingState.fare = session.trip.fare;
      }
      syncState(session);
      session.lastReply = say(lang, 'correctionConfirm', { field: 'passenger count', value: session.bookingState.passengerCount ?? 1 });
      return { session, reply: session.lastReply, action: 'passenger-count-updated', promptKey: 'correctionConfirm' };
    }
    if (turn.slots.correction_field === 'date' && turn.slots.correction_value) {
      session.bookingState.travelDate = turn.slots.correction_value;
      session.trip.date = turn.slots.correction_value;
      session.bookingState.selectedOption = null;
      syncState(session);
      session.state = 'S2';
      session.lastReply = say(lang, 'availability');
      return { session, reply: session.lastReply, action: 'availability', promptKey: 'availability', options: trains };
    }
  }

  // Help
  if (turn.intent === 'HELP' || (turn.intent === 'UNKNOWN' && (session.state === 'S1' || session.state === 'S0_INTENT') && !turn.slots.source && !turn.slots.destination && !turn.slots.date)) {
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
    session.state = 'S8';
    const tr = trains[0];
    session.trip.train = tr.name;
    session.lastReply = say(lang, 'delay', { train: tr.name, delay: tr.delay, time: '5:20 PM', platform: tr.platform });
    return { session, reply: session.lastReply, action: 'delay', promptKey: 'delay' };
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
    // Flight shortcut
    if (turn.intent === 'BOOK_FLIGHT' || turn.slots.booking_type === 'flight') {
      session.trip.kind = 'flight';
      session.bookingState.bookingType = 'flight';
      session.trip.source = turn.slots.source ?? session.trip.source ?? 'Kolkata';
      session.trip.destination = turn.slots.destination ?? session.trip.destination ?? 'Mumbai';
      session.trip.date = turn.slots.date ?? session.trip.date ?? addDays(today(), 7);
      session.state = 'S9';
      const best = flights[0];
      session.trip.train = best.name;
      session.trip.fare = best.fare;
      session.trip.class = 'Flight';
      syncState(session);
      session.lastReply = say(lang, 'flight', { airline: best.name, time: best.departure, fare: best.fare });
      return { session, reply: session.lastReply, action: 'flight-options', promptKey: 'flight', options: flights };
    }

    // Past date check
    if (turn.slots.is_past_date) {
      session.bookingState.getFieldState('travelDate').status = 'invalid';
      session.lastReply = say(lang, 'datePast');
      return { session, reply: session.lastReply, action: 'none', promptKey: 'datePast' };
    }

    // Update slots via Question Engine
    updateBookingStateFromSlots(session.bookingState, turn.slots, text, session.bookingState.currentQuestionId);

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
    }
    if (turn.slots.passenger_count) {
      session.trip.passengerCount = turn.slots.passenger_count;
      session.bookingState.passengerCount = turn.slots.passenger_count;
    }
    if (turn.slots.class) {
      session.trip.class = turn.slots.class;
      session.bookingState.travelClass = turn.slots.class;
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
      session.lastReply = say(lang, 'askSource');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askSource' };
    }
    if (!session.trip.destination) {
      session.state = 'S1_DESTINATION';
      session.bookingState.currentQuestionId = 'ask_destination';
      session.lastReply = say(lang, 'askDestination');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askDestination' };
    }
    if (!session.trip.date) {
      session.state = 'S1_DATE';
      session.bookingState.currentQuestionId = 'ask_date';
      session.lastReply = say(lang, 'askDate');
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askDate' };
    }

    // If source, destination, date are complete
    if (session.state !== 'S1_CONFIRM') {
      session.state = 'S1_CONFIRM';
      session.lastReply = say(lang, 'askConfirmRoute', {
        source: session.trip.source,
        destination: session.trip.destination,
        date: fmt(session.trip.date)
      });
      return { session, reply: session.lastReply, action: 'route', promptKey: 'askConfirmRoute' };
    }

    // In S1_CONFIRM
    if (session.state === 'S1_CONFIRM') {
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
        session.state = 'S2';
        session.bookingState.availableOptions = trains;
        session.lastReply = say(lang, 'availability');
        return { session, reply: session.lastReply, action: 'availability', promptKey: 'availability', options: trains };
      }
    }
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
    const t =
      trains.find(x => text.toLowerCase().includes(x.name.split(' ')[0].toLowerCase())) ??
      (turn.slots.train_choice ? trains.find(x => x.name.toLowerCase().includes(turn.slots.train_choice!.toLowerCase())) : undefined) ??
      (turn.slots.class ? trains.find(x => x.class === turn.slots.class) : undefined) ??
      (typeof turn.slots.selected_index === 'number' ? trains[turn.slots.selected_index] : undefined) ??
      (text.toLowerCase().includes('second') ? trains[1] : undefined) ??
      (text.toLowerCase().includes('first') ? trains[0] : undefined);

    if (t) {
      session.trip.train = t.name;
      session.trip.class = turn.slots.class ?? session.trip.class ?? t.class;
      session.trip.fare = (t.fare || 1850) * (session.bookingState.passengerCount || 1);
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
    const ageVal = turn.slots.age ?? Number(text.match(/\d{1,2}/)?.[0]);
    if (!ageVal) {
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
        source: session.trip.source,
        destination: session.trip.destination,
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
      session.state = 'S7';
      session.trip.pnr = nextPnr();
      session.bookingState.paymentStatus = 'success';
      session.bookingState.bookingStatus = 'booked';
      session.lastReply = say(lang, 'booked', { pnr: session.trip.pnr.split('').join(' ') });
      return { session, reply: session.lastReply, action: 'booked', promptKey: 'booked' };
    }
    session.lastReply = say(lang, 'confirmRisk');
    return { session, reply: session.lastReply, action: 'none', promptKey: 'confirmRisk' };
  }

  // Flight Selection
  if (session.state === 'S9') {
    const flight = flights.find(x => text.toLowerCase().includes(x.name.toLowerCase())) ?? flights[0];
    session.trip.train = flight.name;
    session.trip.fare = flight.fare;
    session.trip.class = 'Flight';
    session.bookingState.selectedOption = flight;
    session.bookingState.fare = flight.fare;
    session.state = 'S5_NAME';
    session.bookingState.currentPassengerIndex = 0;
    session.lastReply = say(lang, 'askName');
    return { session, reply: session.lastReply, action: 'flight-selected', promptKey: 'askName' };
  }

  session.failures[session.state] = (session.failures[session.state] || 0) + 1;
  session.lastReply = say(lang, 'noMatch');
  return { session, reply: session.lastReply, action: 'none', promptKey: 'noMatch', fallback: session.failures[session.state] >= 3 };
}
