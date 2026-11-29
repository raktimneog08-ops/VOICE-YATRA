import { GoogleGenAI, Type, FunctionCallingConfigMode } from '@google/genai';
import { localUnderstand, station, type Intent } from './understanding.js';
import type { Session, Turn } from './stateMachine.js';
import { searchMessages } from './prompts.js';
import { TEST_ROUTES } from './testRoutes.js';
import { safeLog } from './utils/redact.js';
import { phraseControllerAct } from './responseLayer.js';
import { z } from 'zod';

const intents: Intent[] = ['BOOK_TRAIN','BOOK_FLIGHT','CHECK_AVAILABILITY','DELAY_STATUS','SET_ALERT','YES','NO','REPEAT','HELP','CORRECTION','CANCEL','CHANGE_LANGUAGE','SELECT_OPTION','UNKNOWN'];
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';
const GEMINI_CIRCUIT_MS = 60_000;
const MAX_INTERACTIVE_RETRY_AFTER_MS = 1_200;
const DEFAULT_RETRY_BACKOFF_MS = 250;
type RequestMeta = { status?: number; retryAfterMs?: number };
type GeminiProvider = { ai: GoogleGenAI; model: string; sessionId: string; meta: RequestMeta };
type GeminiReservation = { provider?: GeminiProvider; reason?: string; quotaLimit?: boolean; callCapReached?: boolean };
class GeminiQuotaError extends Error {
  constructor(readonly status: number, readonly retryAfterMs?: number, message = `Gemini HTTP ${status}`) { super(message); }
}
let geminiCircuitOpenUntil = 0;
const sessionCallCounts = new Map<string, { count: number; lastUsedAt: number }>();
const sessionCallCap = () => {
  const configured = Number.parseInt(process.env.GEMINI_SESSION_CALL_CAP ?? '12', 10);
  return Number.isFinite(configured) ? Math.max(1, Math.min(100, configured)) : 12;
};
function parseRetryAfter(response: Response) {
  const millis = response.headers.get('retry-after-ms');
  if (millis && Number.isFinite(Number(millis))) return Math.max(0, Number(millis));
  const value = response.headers.get('retry-after');
  if (!value) return undefined;
  if (/^\d+(?:\.\d+)?$/.test(value.trim())) return Math.max(0, Number(value) * 1_000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}
function openGeminiCircuit(status: number, retryAfterMs?: number) {
  geminiCircuitOpenUntil = Date.now() + GEMINI_CIRCUIT_MS;
  safeLog.warn('GEMINI_QUOTA_CIRCUIT_OPEN', { status, retryAfterMs, durationMs: GEMINI_CIRCUIT_MS });
}
export function resetAgentRequestWindowForTests() {
  geminiCircuitOpenUntil = 0;
  sessionCallCounts.clear();
}
export function geminiSessionStatus(sessionId: string) {
  const count = sessionCallCounts.get(sessionId)?.count ?? 0;
  const quotaLimit = geminiCircuitOpenUntil > Date.now();
  return {
    model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    quotaLimit,
    circuitOpenUntil: quotaLimit ? geminiCircuitOpenUntil : undefined,
    callCapReached: count >= sessionCallCap(),
    calls: count,
    callCap: sessionCallCap()
  };
}
function reserveRequest(sessionId = 'anonymous'): GeminiReservation {
  if (geminiCircuitOpenUntil > Date.now()) {
    return { reason: 'Gemini quota circuit is open', quotaLimit: true };
  }
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || process.env.GEMINI_ENABLED === 'false') return { reason: 'Gemini is disabled or credentials are unavailable' };
  const prior = sessionCallCounts.get(sessionId);
  if ((prior?.count ?? 0) >= sessionCallCap()) return { reason: 'Gemini per-session call cap reached', callCapReached: true };
  const meta: RequestMeta = {};
  const fetchWithTelemetry: typeof fetch = async (input, init) => {
    const response = await globalThis.fetch(input, init);
    meta.status = response.status;
    meta.retryAfterMs = parseRetryAfter(response);
    return response;
  };
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 5_000, retryOptions: { attempts: 1 }, fetch: fetchWithTelemetry } });
  return { provider: { ai, model, sessionId, meta } };
}
function statusFromError(error: unknown, meta: RequestMeta) {
  if (meta.status) return meta.status;
  return error && typeof error === 'object' && 'status' in error
    ? Number((error as { status?: unknown }).status) || undefined
    : undefined;
}
function isQuotaOrServerError(status?: number) { return status === 429 || (status !== undefined && status >= 500); }
function consumeSessionCall(sessionId: string) {
  const now = Date.now();
  for (const [key, entry] of sessionCallCounts) if (now - entry.lastUsedAt > 60 * 60_000) sessionCallCounts.delete(key);
  const prior = sessionCallCounts.get(sessionId) ?? { count: 0, lastUsedAt: now };
  if (prior.count >= sessionCallCap()) throw new Error('Gemini per-session call cap reached');
  sessionCallCounts.set(sessionId, { count: prior.count + 1, lastUsedAt: now });
}
async function generateWithQuotaRecovery<T>(provider: GeminiProvider, operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    consumeSessionCall(provider.sessionId);
    provider.meta.status = undefined;
    provider.meta.retryAfterMs = undefined;
    try {
      return await operation();
    } catch (error) {
      const status = statusFromError(error, provider.meta);
      if (!isQuotaOrServerError(status)) throw error;
      const retryAfterMs = provider.meta.retryAfterMs;
      if (attempt === 0 && retryAfterMs !== undefined && retryAfterMs <= MAX_INTERACTIVE_RETRY_AFTER_MS) {
        await new Promise(resolve => setTimeout(resolve, retryAfterMs));
      } else if (attempt === 0 && retryAfterMs === undefined) {
        await new Promise(resolve => setTimeout(resolve, DEFAULT_RETRY_BACKOFF_MS));
      } else {
        openGeminiCircuit(status!, retryAfterMs);
        throw new GeminiQuotaError(status!, retryAfterMs, retryAfterMs !== undefined && retryAfterMs > MAX_INTERACTIVE_RETRY_AFTER_MS
          ? `Gemini HTTP ${status}; retry deferred because Retry-After exceeds the interactive wait budget`
          : `Gemini HTTP ${status}; retry failed`);
      }
    }
  }
  throw new Error('Gemini recovery retry exhausted');
}
const calendarDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const languages = ['hi', 'bn', 'ta', 'en'] as const;
type GeminiArgs = Record<string, unknown> & { intent: Intent; language: Session['language'] };
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(calendarDate, 'Must be a valid ISO calendar date');
export const geminiInterpretationSchema = z.object({
  intent: z.string().refine((value): value is Intent => intents.includes(value as Intent)),
  language: z.enum(languages),
  booking_type: z.enum(['train', 'flight']).optional(),
  source: z.string().max(80).optional(),
  destination: z.string().max(80).optional(),
  date: isoDateSchema.optional(),
  class: z.string().max(80).optional(),
  return_date: isoDateSchema.optional(),
  date_range: z.object({ start: isoDateSchema, end: isoDateSchema }).strict()
    .refine(range => range.start <= range.end, 'Date range must be ordered').optional(),
  passenger_count: z.number().int().min(1).max(9).optional(),
  trip_type: z.enum(['one_way', 'round_trip']).optional(),
  selected_index: z.number().int().min(0).max(7).optional()
}).strict();
export type InterpreterTelemetry = {
  interpreter: 'gemini' | 'local';
  latencyMs: number;
  schemaValidated: boolean;
  repairRetry: boolean;
  fallbackReason: string | null;
  extractedSlots: Turn['slots'];
  model?: string;
  quotaLimit?: boolean;
  quotaError?: number;
  circuitOpenUntil?: number;
  callCapReached?: boolean;
  retryCount?: number;
};
type PlannedTurn = { turn: Turn; mode: 'gemini' | 'local' | 'guided'; telemetry: InterpreterTelemetry };
function validateInterpretation(value: unknown): { args?: GeminiArgs; error?: string } {
  const parsed = geminiInterpretationSchema.safeParse(value);
  return parsed.success
    ? { args: parsed.data as GeminiArgs }
    : { error: parsed.error.issues.map(issue => `${issue.path.join('.') || 'response'}: ${issue.message}`).join('; ') };
}
export async function planTurn(session: Session, text: string): Promise<PlannedTurn> {
  const startedAt = Date.now();
  const local = localUnderstand(text, session.language, session.pendingQuestion?.slot);
  let schemaValidated = false;
  let repairRetry = false;
  let fallbackReason: string | null = null;
  let quotaLimit = false;
  let quotaError: number | undefined;
  let callCapReached = false;
  let retryCount = 0;
  let modelUsed: string | undefined;
  const finish = (mode: PlannedTurn['mode'], turn: Turn, reason: string | null = fallbackReason): PlannedTurn => ({
    turn,
    mode,
    telemetry: {
      interpreter: mode === 'gemini' ? 'gemini' : 'local', latencyMs: Date.now() - startedAt,
      schemaValidated, repairRetry, fallbackReason: reason, extractedSlots: { ...turn.slots }, model: modelUsed,
      quotaLimit, quotaError, circuitOpenUntil: quotaLimit ? geminiCircuitOpenUntil : undefined, callCapReached, retryCount
    }
  });
  const fallback = (reason: string) => finish('guided', local, reason);
  // Passenger details, checkout decisions and identifiers stay on the server.
  const passengerDetails = /^S5_(NAME|AGE|GENDER)|^S[67]/.test(session.state);
  if (passengerDetails || local.slots.is_correction || /\d{5}|@|(?:my name|passenger name|passport|card number)/i.test(text)) return fallback('sensitive or correction turn uses deterministic local interpretation');
  const activeModeSwitch = session.state !== 'S0_INTENT' && local.slots.booking_type && local.slots.booking_type !== session.trip.kind;
  const wantsGemini = local.confidence < 0.72 || local.intent === 'UNKNOWN' || Boolean(activeModeSwitch);
  if (!wantsGemini) {
    fallbackReason = null;
    return finish('local', local, null);
  }
  const reservation = reserveRequest(session.id);
  const provider = reservation.provider;
  if (!provider) {
    fallbackReason = reservation.reason ?? 'Gemini is unavailable';
    quotaLimit = Boolean(reservation.quotaLimit);
    callCapReached = Boolean(reservation.callCapReached);
    return fallback(fallbackReason);
  }
  modelUsed = provider.model;
  const today = new Date().toLocaleDateString('en-CA', { timeZone:'Asia/Kolkata' });
  const testRouteHint = TEST_ROUTES.map(r => `${r.from}(${r.fromCode})->${r.to}(${r.toCode})`).join(', ');
  const context = {
    text: text.slice(0, 500), state: session.state, pendingQuestion: session.pendingQuestion,
    language: session.language, origin: session.trip.source, destination: session.trip.destination,
    frame: { mode: session.trip.kind, source: session.trip.source, destination: session.trip.destination, date: session.trip.date, dateRange: session.trip.dateRange, passengers: session.trip.passengerCount, class: session.trip.class },
    date: session.trip.date, tripType: session.trip.tripType, returnDate: session.trip.returnDate, today,
    knownRoutes: testRouteHint,
    recentTurns: (session.history ?? []).slice(-8).map(turn => ({ user: turn.user.slice(0, 120), assistant: turn.assistant.slice(0, 160), state: turn.state, language: turn.language })),
    options: session.bookingState.availableOptions.slice(0, 8).map(({ name, departure, class: cabin, fare }) => ({ name, departure, cabin, fare }))
  };
  const systemInstruction = 'Interpret every user turn using the entire booking frame, pending question, and recent conversation. Global requests such as switching train/flight, correcting route/date, going back, cancelling, repeating, help, delay, and language change take priority over the pending question. Extract every explicitly stated slot on every turn, including destination-only requests and mode changes. Never invent a source or make source and destination equal unless explicitly requested; never assume train when mode is missing. You MUST extract the travel date from natural-language and ordinal expressions (e.g., "Second", "2nd", "2nd of Jan", "Second January", "First of January") and normalize to valid ISO YYYY-MM-DD without requiring the user to state the year (using the upcoming calendar occurrence relative to today, e.g., 2027 for January when today is late 2026). Once frame.date is populated or extracted, do not treat it as missing; preserve it so the controller confirms the date and proceeds to available trains/flights. Never claim availability or confirm a booking. In a selection step, only choose a listed option. Call interpret_turn once and match the schema.';
  let repairFeedback: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const beforeCalls = sessionCallCounts.get(session.id)?.count ?? 0;
      const response = await generateWithQuotaRecovery(provider, () => provider.ai.models.generateContent({
        model: provider.model, contents: JSON.stringify(repairFeedback ? { ...context, repairFeedback } : context),
        config:{systemInstruction, tools:[{functionDeclarations:[{name:'interpret_turn',parameters:{type:Type.OBJECT, required:['intent','language'],properties:{
          intent:{type:Type.STRING,enum:intents},language:{type:Type.STRING,enum:[...languages]},booking_type:{type:Type.STRING,enum:['train','flight']},
          source:{type:Type.STRING},destination:{type:Type.STRING},date:{type:Type.STRING},class:{type:Type.STRING},passenger_count:{type:Type.INTEGER},
          trip_type:{type:Type.STRING,enum:['one_way','round_trip']},return_date:{type:Type.STRING},date_range:{type:Type.OBJECT,properties:{start:{type:Type.STRING},end:{type:Type.STRING}},required:['start','end']},selected_index:{type:Type.INTEGER}
        }}}]}],toolConfig:{functionCallingConfig:{mode:FunctionCallingConfigMode.ANY,allowedFunctionNames:['interpret_turn']}}}
      }));
      retryCount += Math.max(0, (sessionCallCounts.get(session.id)?.count ?? beforeCalls) - beforeCalls - 1);
      const calls=response.functionCalls ?? [];
      if (calls.length !== 1 || calls[0].name !== 'interpret_turn') {
        fallbackReason = calls.length === 0 ? 'Gemini returned empty output' : 'Gemini returned malformed function output';
        if (attempt === 1) safeLog.warn('GEMINI_FALLBACK', { reason: fallbackReason, latencyMs: Date.now() - startedAt, repairRetry });
        else repairRetry = true;
        repairFeedback = 'Return exactly one interpret_turn function call.';
        continue;
      }
      const validated = validateInterpretation(calls[0].args);
      if (!validated.args) {
        fallbackReason = validated.error ?? 'The response did not match the schema.';
        repairFeedback = fallbackReason;
        if (attempt === 1) safeLog.warn('GEMINI_FALLBACK', { reason: fallbackReason, latencyMs: Date.now() - startedAt, repairRetry });
        else repairRetry = true;
        continue;
      }
      schemaValidated = true;
      const args = validated.args;
    const slots={...local.slots};
    if (args.booking_type === 'train' || args.booking_type === 'flight') slots.booking_type = args.booking_type;
    for (const key of ['source', 'destination'] as const) {
      if (typeof args[key] === 'string') {
        const code = station(args[key] as string);
        if (code) slots[key] = code;
      }
    }
    if (typeof args.class === 'string' && args.class.length <= 80) slots.class = args.class;
      if (calendarDate(args.date)) {
        slots.date = args.date;
        slots.is_past_date = args.date < today;
    }
    if (calendarDate(args.return_date) && args.return_date >= today) slots.return_date = args.return_date;
    if (args.date_range && typeof args.date_range === 'object' && 'start' in args.date_range && 'end' in args.date_range && calendarDate(args.date_range.start) && calendarDate(args.date_range.end) && args.date_range.start <= args.date_range.end) slots.date_range ??= { start: args.date_range.start, end: args.date_range.end };
    if (args.trip_type === 'one_way' || args.trip_type === 'round_trip') slots.trip_type = args.trip_type;
    if(typeof args.passenger_count==='number' && Number.isInteger(args.passenger_count) && args.passenger_count>=1 && args.passenger_count<=9) slots.passenger_count=args.passenger_count;
    if (args.intent === 'SELECT_OPTION' && ['S2', 'S4', 'S9'].includes(session.state) &&
        typeof args.selected_index === 'number' && Number.isInteger(args.selected_index) &&
        args.selected_index >= 0 && args.selected_index < Math.min(8, session.bookingState.availableOptions.length)) {
      const proposed = session.bookingState.availableOptions[args.selected_index];
      if (typeof proposed?.name === 'string') slots.train_choice = proposed.name;
    }
      const globalLocalIntent = local.slots.booking_type || local.intent === 'DELAY_STATUS' || local.intent === 'CHANGE_LANGUAGE' || local.intent === 'CANCEL' || local.intent === 'REPEAT' || local.intent === 'HELP' || local.slots.is_correction;
      return finish('gemini', {intent:globalLocalIntent ? local.intent : args.intent,language:args.language,slots,confidence:local.confidence}, null);
    } catch (error) {
      // One recovery boundary: provider failures return deterministic local understanding.
      const status = statusFromError(error, provider.meta);
      if (error instanceof GeminiQuotaError || isQuotaOrServerError(status)) {
        quotaLimit = true;
        quotaError = status;
        retryCount = Math.max(retryCount, 1);
      }
      if (error instanceof Error && error.message.includes('call cap')) callCapReached = true;
      fallbackReason = status ? `Gemini HTTP ${status}` : `Gemini ${error instanceof Error ? error.name : 'request failed'}`;
      if (error instanceof GeminiQuotaError && error.message.includes('Retry-After')) fallbackReason = error.message;
      safeLog.warn(quotaLimit ? 'GEMINI_QUOTA_FALLBACK' : 'GEMINI_FALLBACK', { reason: fallbackReason, status, model: provider.model, retryCount, retryAfterMs: provider.meta.retryAfterMs, circuitOpenUntil: geminiCircuitOpenUntil || undefined, latencyMs: Date.now() - startedAt, schemaValidated, repairRetry });
      return fallback(fallbackReason);
    }
  }
  return fallback(fallbackReason ?? 'Gemini output remained invalid after one repair');
}

export async function explainVerifiedSearch(language: Session['language'], optionCount: number, question: string, sessionId = 'anonymous') {
  if (optionCount < 1) return question;
  const reservation = reserveRequest(sessionId);
  const provider = reservation.provider;
  if (!provider) return question;
  const options = searchMessages[language];
  try {
    const response = await generateWithQuotaRecovery(provider, () => provider.ai.models.generateContent({
      model: provider.model,
      contents: JSON.stringify({ optionCount, question, wordingChoices: options }),
      config: {
        systemInstruction: 'Choose a short acknowledgement for these verified search results. Return one exact wording choice.',
        responseMimeType: 'application/json',
        responseSchema: { type: Type.STRING, enum: options }
      }
    }));
    const acknowledgement: unknown = JSON.parse(response.text ?? 'null');
    if (typeof acknowledgement === 'string' && options.includes(acknowledgement)) {
      const reply = acknowledgement + ' ' + question;
      if (reply.split(/\s+/u).length < 20) return reply;
    }
  } catch (error) {
    const status = statusFromError(error, provider.meta);
    if (isQuotaOrServerError(status) || error instanceof GeminiQuotaError) {
      safeLog.warn('GEMINI_QUOTA_FALLBACK', { model: provider.model, status, retryAfterMs: provider.meta.retryAfterMs, circuitOpenUntil: geminiCircuitOpenUntil || undefined, reason: 'search wording used deterministic fallback' });
    }
    // The deterministic question remains usable when generation is unavailable.
  }
  return question;
}

export async function phraseControllerReply(
  language: Session['language'],
  act: string,
  facts: string[],
  fallbackText: string,
  sessionId = 'anonymous'
) {
  const reservation = reserveRequest(sessionId);
  const provider = reservation.provider;
  const result = provider
    ? await phraseControllerAct(language, facts, fallbackText, async () => {
      const response = await generateWithQuotaRecovery(provider, () => provider.ai.models.generateContent({
        model: provider.model,
        contents: JSON.stringify({ act, language, facts, fallbackText }),
        config: {
          systemInstruction: 'Phrase the controller act warmly and briefly in the exact session language. Return only JSON with language and text. Include every supplied fact. Do not add details. Use only the words and names in fallbackText and facts. Use at most 25 words, at most one question, and no bullets.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              language: { type: Type.STRING, enum: [language] },
              text: { type: Type.STRING }
            },
            required: ['language', 'text']
          }
        }
      }));
      const parsed: unknown = JSON.parse(response.text ?? 'null');
      if (!parsed || typeof parsed !== 'object' || !('language' in parsed) || !('text' in parsed) || typeof parsed.text !== 'string') {
        throw new Error('malformed structured phrase');
      }
      return { language: parsed.language as Session['language'], text: parsed.text };
    })
    : { text: fallbackText, source: 'fallback' as const, fallbackReason: reservation.reason ?? 'Gemini disabled or credentials/model unavailable' };
  const status = provider ? statusFromError(new Error(result.fallbackReason ?? ''), provider.meta) : undefined;
  const quotaLimit = Boolean(reservation.quotaLimit || geminiCircuitOpenUntil > Date.now() || isQuotaOrServerError(status));
  const quotaError = isQuotaOrServerError(status) ? status : undefined;
  safeLog.info('REPLY_PHRASED', { act, language, source: result.source, fallbackReason: result.fallbackReason, model: provider?.model, quotaLimit, quotaError, circuitOpenUntil: geminiCircuitOpenUntil || undefined, facts });
  return { ...result, model: provider?.model ?? (process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL), quotaLimit, quotaError, circuitOpenUntil: quotaLimit ? geminiCircuitOpenUntil : undefined, callCapReached: Boolean(reservation.callCapReached) };
}
