import { stations, trains, flights } from './mockData.js';
import { say, type Language } from './prompts.js';
import type { Slots } from './understanding.js';

export type FieldStatus =
  | 'missing'
  | 'collected'
  | 'validated'
  | 'invalid'
  | 'ambiguous'
  | 'not_applicable';

export interface FieldState<T = any> {
  value: T | null;
  normalized?: T | null;
  status: FieldStatus;
  clarificationPrompt?: string;
  errorMessage?: string;
  lastUpdated?: number;
}

export type BookingType = 'train' | 'flight';

export interface Passenger {
  name: string;
  age?: number;
  gender?: string;
  berthPreference?: string;
}

export interface BookingSchemaField {
  name: string;
  mandatory: boolean;
  priority: number;
  questionId: string;
  promptKey: string;
}

export interface BookingSchema {
  type: BookingType;
  fields: BookingSchemaField[];
}

export const trainBookingSchema: BookingSchema = {
  type: 'train',
  fields: [
    { name: 'bookingType', mandatory: true, priority: 1, questionId: 'ask_booking_type', promptKey: 'askBookingType' },
    { name: 'origin', mandatory: true, priority: 2, questionId: 'ask_origin', promptKey: 'askSource' },
    { name: 'destination', mandatory: true, priority: 3, questionId: 'ask_destination', promptKey: 'askDestination' },
    { name: 'travelDate', mandatory: true, priority: 4, questionId: 'ask_date', promptKey: 'askDate' },
    { name: 'passengerCount', mandatory: true, priority: 5, questionId: 'ask_passenger_count', promptKey: 'askPassengerCount' },
    { name: 'travelClass', mandatory: false, priority: 6, questionId: 'ask_class', promptKey: 'askClassTrain' }
  ]
};

export const flightBookingSchema: BookingSchema = {
  type: 'flight',
  fields: [
    { name: 'bookingType', mandatory: true, priority: 1, questionId: 'ask_booking_type', promptKey: 'askBookingType' },
    { name: 'origin', mandatory: true, priority: 2, questionId: 'ask_origin', promptKey: 'askSource' },
    { name: 'destination', mandatory: true, priority: 3, questionId: 'ask_destination', promptKey: 'askDestination' },
    { name: 'travelDate', mandatory: true, priority: 4, questionId: 'ask_date', promptKey: 'askDate' },
    { name: 'passengerCount', mandatory: true, priority: 5, questionId: 'ask_passenger_count', promptKey: 'askPassengerCount' },
    { name: 'travelClass', mandatory: false, priority: 6, questionId: 'ask_class', promptKey: 'askClassFlight' }
  ]
};

export function createFieldState<T>(
  initialValue: T | null = null,
  initialStatus: FieldStatus = 'missing',
  normalized: T | null = initialValue
): FieldState<T> {
  return {
    value: initialValue,
    normalized: normalized ?? initialValue,
    status: initialStatus,
    clarificationPrompt: undefined,
    errorMessage: undefined,
    lastUpdated: Date.now()
  };
}

export interface DetailedBookingState {
  sessionId: string;
  bookingType: BookingType | null;
  language: Language;
  origin: string | null;
  destination: string | null;
  travelDate: string | null;
  passengerCount: number | null;
  travelClass: string | null;
  fields: {
    origin: FieldState<string>;
    destination: FieldState<string>;
    travelDate: FieldState<string>;
    passengerCount: FieldState<number>;
    travelClass: FieldState<string>;
  };
  getFieldState(field: string): FieldState<any>;
  preferences: Record<string, any>;
  passengers: Passenger[];
  currentPassengerIndex: number;
  selectedOption: any | null;
  availableOptions: any[];
  fare: number | null;
  paymentStatus: 'not_started' | 'pending' | 'success' | 'failed' | 'cancelled';
  missingFields: string[];
  currentQuestionId: string | null;
  currentStep: string;
  searchStatus: 'not_started' | 'ready' | 'in_progress' | 'completed' | 'invalidated';
  bookingStatus:
    | 'collecting_details'
    | 'search_ready'
    | 'options_presented'
    | 'collecting_passengers'
    | 'confirming'
    | 'payment'
    | 'booked'
    | 'cancelled';
  // History & tracking
  questionHistory: string[];
  lastAnsweredQuestion: string | null;
  fieldHistory: Array<{ field: string; value: any; timestamp: number }>;
  searchResultVersion: number;
  toJSON(): any;
}

export class BookingStateStore implements DetailedBookingState {
  sessionId: string;
  bookingType: BookingType | null;
  language: Language;
  private _origin: FieldState<string>;
  private _destination: FieldState<string>;
  private _travelDate: FieldState<string>;
  private _passengerCount: FieldState<number>;
  private _travelClass: FieldState<string>;
  preferences: Record<string, any>;
  passengers: Passenger[];
  currentPassengerIndex: number;
  selectedOption: any | null;
  availableOptions: any[];
  fare: number | null;
  paymentStatus: 'not_started' | 'pending' | 'success' | 'failed' | 'cancelled';
  missingFields: string[];
  currentQuestionId: string | null;
  currentStep: string;
  searchStatus: 'not_started' | 'ready' | 'in_progress' | 'completed' | 'invalidated';
  bookingStatus:
    | 'collecting_details'
    | 'search_ready'
    | 'options_presented'
    | 'collecting_passengers'
    | 'confirming'
    | 'payment'
    | 'booked'
    | 'cancelled';
  questionHistory: string[];
  lastAnsweredQuestion: string | null;
  fieldHistory: Array<{ field: string; value: any; timestamp: number }>;
  searchResultVersion: number;

  constructor(sessionId: string, language: Language = 'en') {
    this.sessionId = sessionId;
    this.bookingType = null;
    this.language = language;
    this._origin = createFieldState<string>(null, 'missing');
    this._destination = createFieldState<string>(null, 'missing');
    this._travelDate = createFieldState<string>(null, 'missing');
    this._passengerCount = createFieldState<number>(null, 'missing');
    this._travelClass = createFieldState<string>(null, 'not_applicable');
    this.preferences = {};
    this.passengers = [];
    this.currentPassengerIndex = 0;
    this.selectedOption = null;
    this.availableOptions = [];
    this.fare = null;
    this.paymentStatus = 'not_started';
    this.missingFields = ['bookingType', 'origin', 'destination', 'travelDate', 'passengerCount'];
    this.currentQuestionId = null;
    this.currentStep = 'booking_intent';
    this.searchStatus = 'not_started';
    this.bookingStatus = 'collecting_details';
    this.questionHistory = [];
    this.lastAnsweredQuestion = null;
    this.fieldHistory = [];
    this.searchResultVersion = 0;
  }

  get origin(): string | null {
    return this._origin.value;
  }
  set origin(v: any) {
    if (v && typeof v === 'object' && 'status' in v) {
      this._origin = v;
    } else {
      const strVal = v ? String(v) : null;
      this._origin.value = strVal;
      this._origin.normalized = strVal;
      this._origin.status = strVal ? 'validated' : 'missing';
      this._origin.lastUpdated = Date.now();
    }
  }

  get destination(): string | null {
    return this._destination.value;
  }
  set destination(v: any) {
    if (v && typeof v === 'object' && 'status' in v) {
      this._destination = v;
    } else {
      const strVal = v ? String(v) : null;
      this._destination.value = strVal;
      this._destination.normalized = strVal;
      this._destination.status = strVal ? 'validated' : 'missing';
      this._destination.lastUpdated = Date.now();
    }
  }

  get travelDate(): string | null {
    return this._travelDate.value;
  }
  set travelDate(v: any) {
    if (v && typeof v === 'object' && 'status' in v) {
      this._travelDate = v;
    } else {
      const strVal = v ? String(v) : null;
      this._travelDate.value = strVal;
      this._travelDate.status = strVal ? 'validated' : 'missing';
      this._travelDate.lastUpdated = Date.now();
    }
  }

  get passengerCount(): number | null {
    return this._passengerCount.value;
  }
  set passengerCount(v: any) {
    if (v && typeof v === 'object' && 'status' in v) {
      this._passengerCount = v;
    } else {
      const numVal = v !== null && v !== undefined && !isNaN(Number(v)) ? Number(v) : null;
      this._passengerCount.value = numVal;
      this._passengerCount.status = numVal ? 'validated' : 'missing';
      this._passengerCount.lastUpdated = Date.now();
    }
  }

  get travelClass(): string | null {
    return this._travelClass.value;
  }
  set travelClass(v: any) {
    if (v && typeof v === 'object' && 'status' in v) {
      this._travelClass = v;
    } else {
      const strVal = v ? String(v) : null;
      this._travelClass.value = strVal;
      this._travelClass.status = strVal ? 'validated' : 'not_applicable';
      this._travelClass.lastUpdated = Date.now();
    }
  }

  get fields() {
    return {
      origin: this._origin,
      destination: this._destination,
      travelDate: this._travelDate,
      passengerCount: this._passengerCount,
      travelClass: this._travelClass
    };
  }

  getFieldState(field: string): FieldState<any> {
    if (field === 'origin') return this._origin;
    if (field === 'destination') return this._destination;
    if (field === 'travelDate') return this._travelDate;
    if (field === 'passengerCount') return this._passengerCount;
    if (field === 'travelClass') return this._travelClass;
    return createFieldState(null, 'missing');
  }

  toJSON() {
    return {
      sessionId: this.sessionId,
      bookingType: this.bookingType,
      language: this.language,
      origin: {
        value: this._origin.value,
        normalized: this._origin.normalized,
        status: this._origin.status
      },
      destination: {
        value: this._destination.value,
        normalized: this._destination.normalized,
        status: this._destination.status
      },
      travelDate: {
        value: this._travelDate.value,
        status: this._travelDate.status
      },
      passengerCount: {
        value: this._passengerCount.value,
        status: this._passengerCount.status
      },
      travelClass: {
        value: this._travelClass.value,
        status: this._travelClass.status
      },
      preferences: this.preferences,
      missingFields: this.missingFields,
      currentQuestionId: this.currentQuestionId,
      currentStep: this.currentStep,
      searchStatus: this.searchStatus,
      bookingStatus: this.bookingStatus
    };
  }

  toFullState(): Record<string, unknown> {
    return {
      sessionId: this.sessionId,
      bookingType: this.bookingType,
      language: this.language,
      fields: {
        origin: { ...this._origin },
        destination: { ...this._destination },
        travelDate: { ...this._travelDate },
        passengerCount: { ...this._passengerCount },
        travelClass: { ...this._travelClass }
      },
      preferences: this.preferences,
      passengers: this.passengers,
      currentPassengerIndex: this.currentPassengerIndex,
      selectedOption: this.selectedOption,
      availableOptions: this.availableOptions,
      fare: this.fare,
      paymentStatus: this.paymentStatus,
      missingFields: this.missingFields,
      currentQuestionId: this.currentQuestionId,
      currentStep: this.currentStep,
      searchStatus: this.searchStatus,
      bookingStatus: this.bookingStatus,
      questionHistory: this.questionHistory,
      lastAnsweredQuestion: this.lastAnsweredQuestion,
      fieldHistory: this.fieldHistory,
      searchResultVersion: this.searchResultVersion
    };
  }

  static fromFullState(raw: any, fallbackSessionId = '', fallbackLanguage: Language = 'en'): BookingStateStore {
    const store = new BookingStateStore(
      typeof raw?.sessionId === 'string' && raw.sessionId ? raw.sessionId : fallbackSessionId,
      (raw?.language as Language) || fallbackLanguage
    );
    if (!raw || typeof raw !== 'object') return store;

    store.bookingType = raw.bookingType === 'train' || raw.bookingType === 'flight' ? raw.bookingType : null;

    if (raw.fields && typeof raw.fields === 'object') {
      if (raw.fields.origin && typeof raw.fields.origin === 'object') {
        store.origin = { ...createFieldState<string>(null, 'missing'), ...raw.fields.origin };
      }
      if (raw.fields.destination && typeof raw.fields.destination === 'object') {
        store.destination = { ...createFieldState<string>(null, 'missing'), ...raw.fields.destination };
      }
      if (raw.fields.travelDate && typeof raw.fields.travelDate === 'object') {
        store.travelDate = { ...createFieldState<string>(null, 'missing'), ...raw.fields.travelDate };
      }
      if (raw.fields.passengerCount && typeof raw.fields.passengerCount === 'object') {
        store.passengerCount = { ...createFieldState<number>(null, 'missing'), ...raw.fields.passengerCount };
      }
      if (raw.fields.travelClass && typeof raw.fields.travelClass === 'object') {
        store.travelClass = { ...createFieldState<string>(null, 'not_applicable'), ...raw.fields.travelClass };
      }
    } else {
      if (raw.origin !== undefined) store.origin = raw.origin;
      if (raw.destination !== undefined) store.destination = raw.destination;
      if (raw.travelDate !== undefined) store.travelDate = raw.travelDate;
      if (raw.passengerCount !== undefined) store.passengerCount = raw.passengerCount;
      if (raw.travelClass !== undefined) store.travelClass = raw.travelClass;
    }

    if (raw.preferences && typeof raw.preferences === 'object') store.preferences = raw.preferences;
    if (Array.isArray(raw.passengers)) store.passengers = raw.passengers;
    if (typeof raw.currentPassengerIndex === 'number') store.currentPassengerIndex = raw.currentPassengerIndex;
    if ('selectedOption' in raw) store.selectedOption = raw.selectedOption ?? null;
    if (Array.isArray(raw.availableOptions)) store.availableOptions = raw.availableOptions;
    if (typeof raw.fare === 'number' || raw.fare === null) store.fare = raw.fare ?? null;
    if (typeof raw.paymentStatus === 'string') store.paymentStatus = raw.paymentStatus;
    if (Array.isArray(raw.missingFields)) store.missingFields = raw.missingFields;
    if ('currentQuestionId' in raw) store.currentQuestionId = raw.currentQuestionId ?? null;
    if (typeof raw.currentStep === 'string') store.currentStep = raw.currentStep;
    if (typeof raw.searchStatus === 'string') store.searchStatus = raw.searchStatus;
    if (typeof raw.bookingStatus === 'string') store.bookingStatus = raw.bookingStatus;
    if (Array.isArray(raw.questionHistory)) store.questionHistory = raw.questionHistory;
    if ('lastAnsweredQuestion' in raw) store.lastAnsweredQuestion = raw.lastAnsweredQuestion ?? null;
    if (Array.isArray(raw.fieldHistory)) store.fieldHistory = raw.fieldHistory;
    if (typeof raw.searchResultVersion === 'number') store.searchResultVersion = raw.searchResultVersion;

    return store;
  }
}

export function serializeBookingState(state: DetailedBookingState): Record<string, unknown> {
  if (state instanceof BookingStateStore) {
    return state.toFullState();
  }
  return BookingStateStore.fromFullState(state, state.sessionId, state.language).toFullState();
}

export function deserializeBookingState(
  raw: unknown,
  fallbackSessionId = '',
  fallbackLanguage: Language = 'en'
): DetailedBookingState {
  return BookingStateStore.fromFullState(raw, fallbackSessionId, fallbackLanguage);
}

export type QuestionAction =
  | 'ASK_QUESTION'
  | 'ASK_CLARIFICATION'
  | 'ASK_CORRECTION'
  | 'UPDATE_STATE'
  | 'CONFIRM_DETAILS'
  | 'SEARCH_READY'
  | 'CHANGE_BOOKING_TYPE'
  | 'CANCEL_BOOKING_FLOW';

export interface QuestionResult {
  action: QuestionAction;
  field: string | null;
  questionId: string | null;
  language: Language;
  nextQuestion: string | null;
  stateUpdates?: Partial<DetailedBookingState>;
  missingFields: string[];
  requiresClarification: boolean;
  searchReady: boolean;
}

export function createInitialBookingState(sessionId: string, language: Language = 'en'): DetailedBookingState {
  return new BookingStateStore(sessionId, language);
}

// Station / Airport resolution helper
export interface ResolvedLocation {
  resolved: boolean;
  name?: string;
  code?: string;
  ambiguous?: boolean;
  clarificationPrompt?: string;
}

export function resolveLocation(input: string, lang: Language = 'en'): ResolvedLocation {
  if (!input || typeof input !== 'string') return { resolved: false };
  const s = input.trim().toLowerCase();

  // Explicit ambiguity checks:
  // e.g., "central" matches both Mumbai Central (BCT) and Chennai Central (MAS)
  if (/^(central|सेंट्रल|সেন্ট্রাল|சென்ட்ரல்|సెంట్రల్)$/i.test(s)) {
    const clarification =
      lang === 'bn' ? 'আপনি কি মুম্বাই সেন্ট্রাল নাকি চেন্নাই সেন্ট্রাল বোঝাতে চেয়েছেন?' :
      lang === 'hi' ? 'क्या आपका मतलब मुंबई सेंट्रल से है या चेन्नई सेंट्रल से?' :
      lang === 'ta' ? 'மும்பை சென்ட்ரலா அல்லது சென்னை சென்ட்ரலா?' :
      lang === 'te' ? 'మీ ఉద్దేశం ముంబై సెంట్రలా లేదా చెన్నై సెంట్రలా?' :
      'Did you mean Mumbai Central or Chennai Central?';
    return { resolved: false, ambiguous: true, clarificationPrompt: clarification };
  }

  // "jalpaiguri" without "new" or "njp"
  if (/^(jalpaiguri|जलपाईगुड़ी|জলপাইগুড়ি)$/i.test(s)) {
    const clarification =
      lang === 'bn' ? 'আপনি কি শিলিগুড়ির কাছে নিউ জলপাইগুড়ি (NJP) বোঝাতে চেয়েছেন?' :
      lang === 'hi' ? 'क्या आपका मतलब सिलीगुड़ी के पास न्यू जलपाईगुड़ी (NJP) से है?' :
      lang === 'ta' ? 'சிலிகுரி அருகிலுள்ள நியூ ஜல்பைகுரி (NJP) ஐக் குறிப்பிடுகிறீர்களா?' :
      lang === 'te' ? 'మీరు సిలిగురి సమీపంలోని న్యూ జల్పైగురి (NJP) ని సూచిస్తున్నారా?' :
      'Did you mean New Jalpaiguri (NJP) near Siliguri?';
    return { resolved: false, ambiguous: true, clarificationPrompt: clarification };
  }

  // Exact or alias match across stations
  for (const st of stations) {
    if (st.name.toLowerCase() === s || st.code.toLowerCase() === s) {
      return { resolved: true, name: st.name, code: st.code };
    }
    for (const alias of st.aliases) {
      if (alias.toLowerCase() === s || s.includes(alias.toLowerCase())) {
        return { resolved: true, name: st.name, code: st.code };
      }
    }
  }

  // Check substrings
  for (const st of stations) {
    if (st.name.toLowerCase().includes(s) || s.includes(st.name.toLowerCase())) {
      return { resolved: true, name: st.name, code: st.code };
    }
  }

  return { resolved: false };
}

// Invalidate search results on route or date change
export function invalidateSearchResults(state: DetailedBookingState, changedField: string) {
  state.selectedOption = null;
  state.availableOptions = [];
  state.searchStatus = 'invalidated';
  state.searchResultVersion += 1;
  if (state.bookingStatus === 'options_presented' || state.bookingStatus === 'confirming') {
    state.bookingStatus = 'collecting_details';
  }
  state.fieldHistory.push({
    field: changedField,
    value: state.getFieldState(changedField)?.value,
    timestamp: Date.now()
  });
}

// Switch booking type (Train <-> Flight)
export function switchBookingType(state: DetailedBookingState, newType: BookingType) {
  if (state.bookingType === newType) return;
  state.bookingType = newType;
  state.selectedOption = null;
  state.availableOptions = [];
  state.searchStatus = 'invalidated';
  state.searchResultVersion += 1;

  // Invalidate incompatible class
  const classField = state.getFieldState('travelClass');
  if (newType === 'flight') {
    if (classField.value && ['Sleeper', '3AC', '2AC', '1AC', 'SL', 'CC'].includes(classField.value)) {
      state.travelClass = 'Economy';
    }
  } else if (newType === 'train') {
    if (classField.value && ['Economy', 'Premium Economy', 'Business', 'First Class'].includes(classField.value)) {
      state.travelClass = 'Sleeper';
    }
  }

  // Origin, destination, date, passenger count remain intact if valid
  state.fieldHistory.push({
    field: 'bookingType',
    value: newType,
    timestamp: Date.now()
  });
}

// Recalculate missing mandatory fields for current state
export function recalculateMissingFields(state: DetailedBookingState): string[] {
  const schema = state.bookingType === 'flight' ? flightBookingSchema : trainBookingSchema;
  const missing: string[] = [];

  for (const f of schema.fields) {
    if (!f.mandatory) continue;
    if (f.name === 'bookingType') {
      if (!state.bookingType) missing.push('bookingType');
    } else {
      const fieldObj = state.getFieldState(f.name);
      if (!fieldObj || fieldObj.status !== 'validated') {
        missing.push(f.name);
      }
    }
  }

  state.missingFields = missing;
  return missing;
}

// Intelligent next-question algorithm (Section 4 of Master Prompt)
export function getNextQuestion(state: DetailedBookingState, preferredLanguage?: Language): QuestionResult {
  const lang = preferredLanguage || state.language || 'en';
  state.language = lang;

  // 1. If booking intent / type is completely missing
  if (!state.bookingType) {
    state.currentQuestionId = 'ask_booking_type';
    state.currentStep = 'booking_intent';
    recalculateMissingFields(state);
    return {
      action: 'ASK_QUESTION',
      field: 'bookingType',
      questionId: 'ask_booking_type',
      language: lang,
      nextQuestion: say(lang, 'askBookingType'),
      missingFields: state.missingFields,
      requiresClarification: false,
      searchReady: false
    };
  }

  // 2. Check for invalid fields that require user correction (Section 4 & Section 15 Test 8)
  const fieldsToCheck: Array<{ name: string; obj: FieldState<any>; questionId: string }> = [
    { name: 'origin', obj: state.getFieldState('origin'), questionId: 'correct_origin' },
    { name: 'destination', obj: state.getFieldState('destination'), questionId: 'correct_destination' },
    { name: 'travelDate', obj: state.getFieldState('travelDate'), questionId: 'correct_travelDate' },
    { name: 'passengerCount', obj: state.getFieldState('passengerCount'), questionId: 'correct_passengerCount' }
  ];

  for (const f of fieldsToCheck) {
    if (f.obj.status === 'invalid') {
      state.currentQuestionId = f.questionId;
      state.currentStep = `correct_${f.name}`;
      recalculateMissingFields(state);
      const correctionPrompt =
        f.name === 'travelDate'
          ? (f.obj.errorMessage || say(lang, 'datePast'))
          : (f.obj.errorMessage || `Please correct your ${f.name}.`);

      return {
        action: 'ASK_CORRECTION',
        field: f.name,
        questionId: f.questionId,
        language: lang,
        nextQuestion: correctionPrompt,
        missingFields: state.missingFields,
        requiresClarification: false,
        searchReady: false
      };
    }
  }

  // 3. Check for ambiguous fields that require clarification (Section 4 & Section 15 Test 6)
  for (const f of fieldsToCheck) {
    if (f.obj.status === 'ambiguous') {
      state.currentQuestionId = `clarify_${f.name}`;
      state.currentStep = `clarify_${f.name}`;
      recalculateMissingFields(state);
      const clarPrompt = f.obj.clarificationPrompt || `Could you please clarify your ${f.name}?`;

      return {
        action: 'ASK_CLARIFICATION',
        field: f.name,
        questionId: `clarify_${f.name}`,
        language: lang,
        nextQuestion: clarPrompt,
        missingFields: state.missingFields,
        requiresClarification: true,
        searchReady: false
      };
    }
  }

  // 4. Select highest-priority missing mandatory field
  const missing = recalculateMissingFields(state);
  const schema = state.bookingType === 'flight' ? flightBookingSchema : trainBookingSchema;

  for (const f of schema.fields) {
    if (!f.mandatory) continue;
    if (missing.includes(f.name)) {
      state.currentQuestionId = f.questionId;
      state.currentStep = f.name;

      let qText = '';
      if (f.name === 'origin') qText = say(lang, 'askSource');
      else if (f.name === 'destination') qText = say(lang, 'askDestination');
      else if (f.name === 'travelDate') qText = say(lang, 'askDate');
      else if (f.name === 'passengerCount') qText = say(lang, 'askPassengerCount');
      else qText = say(lang, f.promptKey as any);

      return {
        action: 'ASK_QUESTION',
        field: f.name,
        questionId: f.questionId,
        language: lang,
        nextQuestion: qText,
        missingFields: state.missingFields,
        requiresClarification: false,
        searchReady: false
      };
    }
  }

  // 5. All mandatory search info is available and validated! (Section 3 Stage 7 & Section 15 Test 10)
  state.currentQuestionId = null;
  state.currentStep = 'search_ready';
  state.searchStatus = 'ready';
  state.bookingStatus = 'search_ready';

  return {
    action: 'SEARCH_READY',
    field: null,
    questionId: null,
    language: lang,
    nextQuestion: null,
    missingFields: [],
    requiresClarification: false,
    searchReady: true
  };
}

const countWordMap: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'छह': 6,
  'এক': 1, 'দুই': 2, 'তিন': 3, 'চার': 4, 'পাঁচ': 5, 'ছয়': 6,
  'ஒன்று': 1, 'இரண்டு': 2, 'மூன்று': 3, 'நான்கு': 4, 'ஐந்து': 5,
  'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5,
  'ఒక': 1, 'ఇద్దరు': 2, 'ముగ్గురు': 3, 'నలుగురు': 4
};

export function parseCountFromText(text: string): number | null {
  if (!text) return null;
  const numMatch = text.match(/\b(\d+)\b/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (n >= 1 && n <= 9) return n;
  }
  const clean = text.replace(/[.!?,\s]/g, '').toLowerCase();
  if (countWordMap[clean]) return countWordMap[clean];
  for (const [w, val] of Object.entries(countWordMap)) {
    if (text.toLowerCase().includes(w.toLowerCase())) return val;
  }
  return null;
}

// Update booking state from slots and context (Section 5, 7, 8, 11)
export function updateBookingStateFromSlots(
  state: DetailedBookingState,
  slots: Slots,
  rawText: string,
  activeQuestionId?: string | null
): void {
  const currentQ = activeQuestionId || state.currentQuestionId;
  const s = rawText.trim();

  // Booking type
  if (slots.booking_type) {
    state.bookingType = slots.booking_type;
  } else if (currentQ === 'ask_booking_type') {
    if (/\b(flight|air|plane|विमान|বিমান|விமானம்|విమానం)\b/i.test(s)) {
      state.bookingType = 'flight';
    } else if (/\b(train|rail|ट्रेन|রেল|ரயில்|రైలు)\b/i.test(s)) {
      state.bookingType = 'train';
    }
  }

  // Short-answer context resolution for origin / destination / count
  const origField = state.getFieldState('origin');
  const destField = state.getFieldState('destination');
  const dateField = state.getFieldState('travelDate');
  const countField = state.getFieldState('passengerCount');

  if (currentQ === 'ask_origin' && !slots.source && !slots.destination) {
    const res = resolveLocation(s, state.language);
    if (res.ambiguous) {
      origField.status = 'ambiguous';
      origField.clarificationPrompt = res.clarificationPrompt;
    } else if (res.resolved && res.name) {
      origField.value = res.name;
      origField.normalized = res.code || res.name;
      origField.status = 'validated';
      origField.lastUpdated = Date.now();
      state.lastAnsweredQuestion = currentQ;
    } else if (slots.station_name) {
      origField.value = slots.station_name;
      origField.normalized = slots.station_name;
      origField.status = 'validated';
      origField.lastUpdated = Date.now();
      state.lastAnsweredQuestion = currentQ;
    }
  }

  if (currentQ === 'ask_destination' && !slots.destination) {
    const candidateText = slots.station_name || slots.source || s;
    const res = resolveLocation(candidateText, state.language);
    if (res.ambiguous) {
      destField.status = 'ambiguous';
      destField.clarificationPrompt = res.clarificationPrompt;
    } else if (res.resolved && res.name) {
      if (res.name === origField.value) {
        destField.status = 'invalid';
        destField.errorMessage = 'Destination cannot be the same as departure location.';
      } else {
        destField.value = res.name;
        destField.normalized = res.code || res.name;
        destField.status = 'validated';
        destField.lastUpdated = Date.now();
        state.lastAnsweredQuestion = currentQ;
      }
    } else if (slots.station_name) {
      if (slots.station_name === origField.value) {
        destField.status = 'invalid';
        destField.errorMessage = 'Destination cannot be the same as departure location.';
      } else {
        destField.value = slots.station_name;
        destField.normalized = slots.station_name;
        destField.status = 'validated';
        destField.lastUpdated = Date.now();
        state.lastAnsweredQuestion = currentQ;
      }
    }
  }

  if (currentQ === 'ask_passenger_count' && !slots.passenger_count) {
    const parsed = parseCountFromText(s);
    if (parsed && parsed > 0 && parsed <= 9) {
      if (countField.value !== parsed) {
        if (countField.status === 'validated') {
          invalidateSearchResults(state, 'passengerCount');
        }
        countField.value = parsed;
        countField.status = 'validated';
        countField.lastUpdated = Date.now();
        state.lastAnsweredQuestion = currentQ;
      }
    }
  }

  // Standard slot assignments
  if (slots.source) {
    const loc = resolveLocation(slots.source, state.language);
    if (loc.ambiguous) {
      origField.status = 'ambiguous';
      origField.clarificationPrompt = loc.clarificationPrompt;
    } else {
      const resolvedName = loc.resolved && loc.name ? loc.name : slots.source;
      const resolvedCode = loc.resolved && loc.code ? loc.code : slots.source;
      if (origField.value !== resolvedName) {
        if (origField.status === 'validated') {
          invalidateSearchResults(state, 'origin');
        }
        origField.value = resolvedName;
        origField.normalized = resolvedCode;
        origField.status = 'validated';
        origField.lastUpdated = Date.now();
      }
    }
  }

  if (slots.destination) {
    const loc = resolveLocation(slots.destination, state.language);
    if (loc.ambiguous) {
      destField.status = 'ambiguous';
      destField.clarificationPrompt = loc.clarificationPrompt;
    } else {
      const resolvedName = loc.resolved && loc.name ? loc.name : slots.destination;
      const resolvedCode = loc.resolved && loc.code ? loc.code : slots.destination;
      if (resolvedName === origField.value) {
        destField.status = 'invalid';
        destField.errorMessage = 'Destination cannot be the same as departure location.';
      } else if (destField.value !== resolvedName) {
        if (destField.status === 'validated') {
          invalidateSearchResults(state, 'destination');
        }
        destField.value = resolvedName;
        destField.normalized = resolvedCode;
        destField.status = 'validated';
        destField.lastUpdated = Date.now();
      }
    }
  }

  // Date parsing & past date validation
  if (slots.date) {
    if (slots.is_past_date) {
      dateField.value = slots.date;
      dateField.status = 'invalid';
      dateField.errorMessage = say(state.language, 'datePast');
    } else {
      if (dateField.value !== slots.date) {
        if (dateField.status === 'validated') {
          invalidateSearchResults(state, 'travelDate');
        }
        dateField.value = slots.date;
        dateField.status = 'validated';
        dateField.lastUpdated = Date.now();
      }
    }
  }

  // Passenger count
  if (slots.passenger_count) {
    if (countField.value !== slots.passenger_count) {
      if (countField.status === 'validated') {
        invalidateSearchResults(state, 'passengerCount');
      }
      countField.value = slots.passenger_count;
      countField.status = 'validated';
      countField.lastUpdated = Date.now();
    }
  }

  // Travel class
  if (slots.class) {
    state.travelClass = slots.class;
  }

  // Correction handling
  if (slots.is_correction && slots.correction_field && slots.correction_value) {
    if (slots.correction_field === 'destination') {
      const loc = resolveLocation(slots.correction_value, state.language);
      const resolvedName = loc.resolved && loc.name ? loc.name : slots.correction_value;
      destField.value = resolvedName;
      destField.status = 'validated';
      invalidateSearchResults(state, 'destination');
    } else if (slots.correction_field === 'source') {
      const loc = resolveLocation(slots.correction_value, state.language);
      const resolvedName = loc.resolved && loc.name ? loc.name : slots.correction_value;
      origField.value = resolvedName;
      origField.status = 'validated';
      invalidateSearchResults(state, 'origin');
    } else if (slots.correction_field === 'date') {
      dateField.value = slots.correction_value;
      dateField.status = 'validated';
      invalidateSearchResults(state, 'travelDate');
    } else if (slots.correction_field === 'passenger_count') {
      countField.value = Number(slots.correction_value);
      countField.status = 'validated';
      invalidateSearchResults(state, 'passengerCount');
    }
  }

  recalculateMissingFields(state);
}
