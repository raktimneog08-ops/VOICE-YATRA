import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  LoaderCircle,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Ticket
} from 'lucide-react';
import type { Language, Session } from './types';
import { bookingLabels, languageNames } from './bookingLabels';
import { stationDisplayName } from '../../server/src/mockData';
import {
  DEMO_BANKS,
  computeItemizedBreakdown,
  detectCardBrand,
  formatCardNumberInput,
  formatCountdown,
  formatExpiryInput,
  getLuhnStatus,
  isDemoOtpAccepted,
  otpAttemptsLocked,
  validatePaymentDetails,
  type PaymentMethod
} from './checkout/paymentValidation';
import { checkoutLabels, availablePaymentMethods, fareBreakdownLabels } from './checkoutPrompts';

const CHECKOUT_WINDOW_SECONDS = 5 * 60;
const UPI_PENDING_SECONDS = 3;

/**
 * Authentication gate wrapping the assistant experience.
 * Styled with the refined light slate/emerald palette.
 */
export function AccountGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'login' | 'ready'>('loading');
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('vy-language') ?? navigator.language.split('-')[0];
    return Object.prototype.hasOwnProperty.call(languageNames, saved) ? (saved as Language) : 'en';
  });
  const copy = bookingLabels[language];

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => setState(r.ok ? 'ready' : 'login'))
      .catch(() => setState('login'));
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    try {
      const r = await fetch('/api/auth/' + (register ? 'register' : 'login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, preferredLanguage: language })
      });
      if (!r.ok) throw new Error();
      localStorage.setItem('vy-language', language);
      setState('ready');
    } catch {
      setError(copy.authError);
    }
  }

  if (state === 'ready') return <>{children}</>;

  return (
    <main
      className="app min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center p-4"
      lang={language}
    >
      <section className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-md p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">VoiceYatra</h1>
            <p className="text-xs text-slate-500 mt-0.5">Voice-first simulated travel booking</p>
          </div>
          <select
            aria-label="Language"
            value={language}
            onChange={event => {
              setLanguage(event.target.value as Language);
              setError('');
            }}
            className="text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          >
            {Object.entries(languageNames).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {state === 'loading' ? (
          <div className="flex items-center gap-2.5 py-6 text-sm text-slate-500">
            <LoaderCircle className="animate-spin text-emerald-700" size={18} />
            <span>{copy.opening}</span>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-800">
              {register ? copy.registerTitle : copy.signinTitle}
            </h2>

            {register && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600">{copy.name}</span>
                <input
                  name="name"
                  required
                  autoComplete="name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">{copy.email}</span>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">{copy.password}</span>
              <input
                name="password"
                type="password"
                required
                autoComplete={register ? 'new-password' : 'current-password'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
              >
                {error}
              </p>
            )}

            <div className="space-y-2.5 pt-1">
              <button className="confirm-button w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold py-2.5 px-4 shadow-sm transition-colors">
                {register ? copy.register : copy.signin}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegister(!register);
                  setError('');
                }}
                className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium py-2.5 px-4 transition-colors"
              >
                {register ? copy.useExisting : copy.register}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}

/**
 * Inline simulated payment checkout rendered inside the scrollable chat feed.
 * Supports UPI (regex validation + 3s simulated pending state), Card (real-time
 * Luhn validation + 3DS OTP step), Net Banking, 5-minute session countdown
 * with expiry recovery, itemized fare breakdown, and retryable error states.
 */
export function Checkout({
  session,
  onComplete,
  onReturnToReview,
  onSessionRefresh
}: {
  session: Session;
  onComplete: () => void;
  onReturnToReview: (session: Session) => void;
  onSessionRefresh?: (session: Session) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [scenario, setScenario] = useState<'approve' | 'decline' | 'wait' | 'cancel'>('approve');
  const [status, setStatus] = useState<string>('CREATED');

  // Sensitive payment inputs remain strictly in component state and are never sent to the server.
  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [otp, setOtp] = useState('');
  const [bank, setBank] = useState<string>(DEMO_BANKS[0].id);

  const [otpRequired, setOtpRequired] = useState(false);
  const [otpFailures, setOtpFailures] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [restartingSession, setRestartingSession] = useState(false);

  const clockOffsetMs = useRef(0);

  // 5-minute countdown synchronized with server-side paymentExpiresAt deadline
  const computeRemainingSeconds = (expiresAt?: number) => {
    const now = Date.now() + clockOffsetMs.current;
    const deadline = expiresAt ?? now + CHECKOUT_WINDOW_SECONDS * 1000;
    return Math.min(CHECKOUT_WINDOW_SECONDS, Math.max(0, Math.ceil((deadline - now) / 1000)));
  };
  const [seconds, setSeconds] = useState(() => computeRemainingSeconds(session.timers?.paymentExpiresAt));

  // Simulated 3-second UPI pending verification state
  const [upiApprovalPending, setUpiApprovalPending] = useState(false);
  const [upiSeconds, setUpiSeconds] = useState(UPI_PENDING_SECONDS);

  const attempt = useRef(crypto.randomUUID());
  const paymentInFlight = useRef(false);

  useEffect(() => {
    setSeconds(computeRemainingSeconds(session.timers?.paymentExpiresAt));
  }, [session.timers?.paymentExpiresAt]);

  // 1-second session countdown timer
  useEffect(() => {
    if (seconds <= 0 || status === 'SIMULATED_SUCCESS') return;
    const timer = window.setInterval(() => {
      setSeconds(value => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [seconds > 0, status]);

  // Abort any pending transaction immediately when countdown reaches zero
  useEffect(() => {
    if (seconds === 0 && status !== 'SIMULATED_SUCCESS') {
      setUpiApprovalPending(false);
      setStatus('EXPIRED');
    }
  }, [seconds, status]);

  const trip = session.trip;
  const count = trip.passengerCount || 1;
  const labels = checkoutLabels[session.language];
  const copy = bookingLabels[session.language];
  const outcomes = {
    approve: copy.approve,
    decline: copy.decline,
    wait: copy.wait,
    cancel: copy.cancelPayment
  };
  const fare = trip.fare || 0;
  const breakdown = computeItemizedBreakdown(fare, count, trip.fareBreakdown);
  const formatMoney = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

  const luhnStatus = getLuhnStatus(cardNumber);
  const cardBrand = detectCardBrand(cardNumber);
  const upiFormatValid = /^[\w.-]{2,256}@[A-Za-z0-9.-]{2,64}$/.test(upiId.trim());

  /** Sends the simulated payment outcome to the server using idempotency key. */
  async function submitToServer(explicitScenario?: 'approve' | 'decline' | 'wait' | 'cancel') {
    if (seconds <= 0) {
      setUpiApprovalPending(false);
      setStatus('EXPIRED');
      return;
    }
    if (paymentInFlight.current) return;
    paymentInFlight.current = true;
    setStatus('PROCESSING');
    setErrorMessage('');

    try {
      // Only mock choices are sent. UPI, card, CVV, expiry and OTP remain in component memory.
      const upiScenario =
        method === 'upi'
          ? (
              {
                'success@demo': 'approve',
                'fail@demo': 'decline',
                'timeout@demo': 'wait'
              } as Record<string, 'approve' | 'decline' | 'wait'>
            )[upiId.trim().toLowerCase()]
          : undefined;
      const cardDigits = cardNumber.replace(/\D/g, '');
      const cardScenario =
        method === 'card'
          ? cardDigits === '4000000000000002'
            ? 'decline'
            : cardDigits === '4111111111111111'
              ? 'approve'
              : undefined
          : undefined;
      const selectedScenario = explicitScenario || upiScenario || cardScenario || scenario;

      const response = await fetch('/api/payments/' + session.id, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method,
          scenario: selectedScenario,
          attempt: attempt.current
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || copy.paymentError);
      }

      setStatus(data.status);
      // Generate fresh idempotency key for any subsequent retry attempt
      attempt.current = crypto.randomUUID();
      setUpiApprovalPending(false);

      if (data.status === 'SIMULATED_SUCCESS') {
        setUpiId('');
        setCardNumber('');
        setExpiry('');
        setCvv('');
        setOtp('');
        setOtpRequired(false);
        onComplete();
      } else if (data.status === 'SIMULATED_FAILURE') {
        setErrorMessage(copy.declined);
      } else if (data.status === 'CANCELLED') {
        setErrorMessage(copy.paymentCancelled);
      }
    } catch (err) {
      setUpiApprovalPending(false);
      setStatus('ERROR');
      setErrorMessage(err instanceof Error && err.message ? err.message : copy.paymentError);
    } finally {
      paymentInFlight.current = false;
    }
  }

  /** Handles form submission across UPI, Card (+OTP), and Net Banking flows. */
  async function process(upiDecision?: 'approve' | 'decline' | 'wait') {
    setErrorMessage('');
    if (seconds <= 0) {
      setUpiApprovalPending(false);
      setStatus('EXPIRED');
      return;
    }

    if (method === 'upi' && !upiDecision) {
      const validation = validatePaymentDetails({ method: 'upi', upiId });
      if (!validation.ok) {
        setErrorMessage(labels.invalidUpi);
        return;
      }
      // Enter 3-second simulated pending verification state before resolving
      setUpiSeconds(UPI_PENDING_SECONDS);
      setUpiApprovalPending(true);
      setStatus('PENDING');
      return;
    }

    if (method === 'upi' && upiDecision) {
      setUpiApprovalPending(false);
      await submitToServer(upiDecision);
      return;
    }

    if (method === 'card' && !otpRequired) {
      const stepValidation = validatePaymentDetails({
        method: 'card',
        cardNumber,
        expiry,
        cvv,
        requireOtp: false
      });
      if (!stepValidation.ok) {
        if (stepValidation.reason === 'cardNumber') setErrorMessage(labels.invalidCard);
        else if (stepValidation.reason === 'expiry') setErrorMessage(labels.invalidExpiry);
        else if (stepValidation.reason === 'cvv') setErrorMessage(labels.invalidCvv);
        else setErrorMessage(labels.invalid);
        return;
      }
      setOtpRequired(true);
      setOtp('');
      return;
    }

    if (method === 'card' && otpRequired) {
      if (otpAttemptsLocked(otpFailures)) {
        setStatus('OTP_LOCKED');
        setErrorMessage(labels.otpLocked);
        return;
      }
      if (!isDemoOtpAccepted(otp)) {
        const failures = otpFailures + 1;
        setOtpFailures(failures);
        setOtp('');
        if (otpAttemptsLocked(failures)) {
          setStatus('OTP_LOCKED');
          setErrorMessage(labels.otpLocked);
        } else {
          const remaining = 3 - failures;
          setErrorMessage(`${labels.wrongOtp} (${remaining} left)`);
        }
        return;
      }
    }

    const finalValidation = validatePaymentDetails({
      method,
      upiId,
      cardNumber,
      expiry,
      cvv,
      otp,
      bank,
      requireOtp: otpRequired
    });
    if (!finalValidation.ok) {
      setErrorMessage(labels.invalid);
      return;
    }

    await submitToServer();
  }

  // 3-second simulated UPI pending timer: counts down 3 -> 2 -> 1 -> auto-resolves
  useEffect(() => {
    if (!upiApprovalPending) return;
    if (seconds <= 0) {
      setUpiApprovalPending(false);
      setStatus('EXPIRED');
      return;
    }
    const timer = window.setInterval(() => {
      setUpiSeconds(value => {
        if (value <= 1) {
          window.clearInterval(timer);
          setUpiApprovalPending(false);
          const normalized = upiId.trim().toLowerCase();
          const autoDecision: 'approve' | 'decline' | 'wait' =
            normalized === 'fail@demo'
              ? 'decline'
              : normalized === 'timeout@demo'
                ? 'wait'
                : scenario === 'decline'
                  ? 'decline'
                  : scenario === 'wait'
                    ? 'wait'
                    : 'approve';
          void submitToServer(autoDecision);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [upiApprovalPending]);

  /** Refreshes an expired 5-minute payment session without losing booking details. */
  async function retryExpiredSession() {
    setRestartingSession(true);
    setErrorMessage('');
    try {
      const response = await fetch('/api/payments/' + session.id + '/restart', { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data.session) throw new Error(data.message || copy.paymentError);
      if (typeof data.serverTime === 'number') {
        clockOffsetMs.current = data.serverTime - Date.now();
      }
      attempt.current = crypto.randomUUID();
      setStatus('CREATED');
      setOtpRequired(false);
      setOtpFailures(0);
      setUpiApprovalPending(false);
      setSeconds(
        typeof data.expiresInSeconds === 'number'
          ? data.expiresInSeconds
          : computeRemainingSeconds(data.session.timers?.paymentExpiresAt)
      );
      onSessionRefresh?.(data.session);
    } catch {
      setErrorMessage(copy.paymentError);
    } finally {
      setRestartingSession(false);
    }
  }

  /** Cancels checkout and returns cleanly to the S6 review card. */
  async function returnToReview() {
    try {
      const response = await fetch('/api/payments/' + session.id + '/review', { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data.session) throw new Error('review unavailable');
      setUpiApprovalPending(false);
      onReturnToReview(data.session);
    } catch {
      setStatus('ERROR');
      setErrorMessage(copy.paymentError);
    }
  }

  function handleMethodSwitch(nextMethod: PaymentMethod) {
    setMethod(nextMethod);
    setOtpRequired(false);
    setUpiApprovalPending(false);
    setErrorMessage('');
    if (status === 'OTP_LOCKED' || status === 'ERROR' || status === 'SIMULATED_FAILURE' || status === 'CANCELLED') {
      setStatus('CREATED');
    }
  }

  const isExpired = status === 'EXPIRED' || seconds === 0;
  const isLowTime = seconds > 0 && seconds <= 60;
  const isBusy = status === 'PROCESSING' || status === 'SIMULATED_SUCCESS' || isExpired;

  return (
    <section
      className="confirm-card w-full bg-white rounded-2xl border border-slate-200 shadow-md p-5 sm:p-6 text-slate-800 space-y-5"
      lang={session.language}
      aria-label={labels.title}
    >
      {/* Header + 5-Minute Countdown Badge */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              <Lock size={15} />
            </span>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 m-0">{labels.title}</h2>
          </div>
          <p className="text-xs text-slate-500 m-0">
            {stationDisplayName(trip.source || '', session.language)} →{' '}
            {stationDisplayName(trip.destination || '', session.language)} · {trip.date}
          </p>
          <p className="text-xs font-medium text-slate-600 m-0">
            {trip.train} · {trip.class} · {count} {copy.passengers}
          </p>
        </div>

        <div
          role="timer"
          aria-live="off"
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
            isExpired
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : isLowTime
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          <Clock size={14} />
          <span>
            {labels.timeLeft}: <span className="font-mono">{formatCountdown(seconds)}</span>
          </span>
        </div>
      </div>

      {/* Itemized Fare Breakdown */}
      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {labels.fareSummary}
        </div>
        <div className="space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center justify-between">
            <span>{fareBreakdownLabels[session.language].base}</span>
            <span className="font-medium text-slate-800">{formatMoney(breakdown.baseFare)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>{fareBreakdownLabels[session.language].taxes}</span>
            <span className="font-medium text-slate-800">{formatMoney(breakdown.taxes)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>{labels.fee}</span>
            <span className="font-medium text-slate-800">{formatMoney(breakdown.convenienceFee)}</span>
          </div>
          <div className="border-t border-slate-200 pt-2 mt-2 flex items-center justify-between text-base font-bold text-slate-900">
            <span>{labels.total}</span>
            <span className="text-emerald-700">{formatMoney(breakdown.total)}</span>
          </div>
        </div>
      </div>

      {/* Simulated Security Note */}
      <div className="flex items-start gap-2 text-xs text-slate-500 bg-indigo-50/50 border border-indigo-100 rounded-xl px-3.5 py-2.5">
        <ShieldCheck size={16} className="text-indigo-600 shrink-0 mt-0.5" />
        <span>
          {labels.note} {labels.enterOnScreen}
        </span>
      </div>

      {/* Expired Session State with Retry Button */}
      {isExpired ? (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 p-4 space-y-3 text-slate-800"
        >
          <div className="flex items-center gap-2 text-rose-700 font-semibold text-sm">
            <AlertCircle size={18} />
            <span>{labels.expired}</span>
          </div>
          <p className="text-xs text-rose-700/90 m-0">{labels.expiredDetail}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={restartingSession}
              onClick={() => void retryExpiredSession()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 shadow-sm transition-colors"
            >
              {restartingSession ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <RefreshCw size={16} />
              )}
              <span>{labels.retrySession}</span>
            </button>
          </div>
        </div>
      ) : (
        <fieldset disabled={isBusy} className="space-y-4 border-0 p-0 m-0 min-w-0">
          {/* Segmented Payment Method Tabs */}
          <div
            className="payment-tabs grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1"
            role="group"
            aria-label={labels.method}
          >
            {(['upi', 'card', 'netbanking'] as const).map(value => {
              const active = method === value;
              const Icon = value === 'upi' ? Smartphone : value === 'card' ? CreditCard : Landmark;
              return (
                <label
                  key={value}
                  className={`relative flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs sm:text-sm font-medium cursor-pointer transition-all ${
                    active
                      ? 'selected bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment-method"
                    value={value}
                    checked={active}
                    onChange={e => handleMethodSwitch(e.target.value as PaymentMethod)}
                    className="sr-only"
                  />
                  <Icon size={15} className={active ? 'text-emerald-700' : 'text-slate-400'} />
                  <span className="truncate">{copy[value]}</span>
                </label>
              );
            })}
          </div>

          <label className="dev-only block space-y-1 text-xs text-slate-600">
            <span>{labels.method}</span>
            <select
              value={method}
              onChange={e => handleMethodSwitch(e.target.value as PaymentMethod)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
            >
              <option value="upi">{copy.upi}</option>
              <option value="card">{copy.card}</option>
              <option value="netbanking">{copy.netbanking}</option>
            </select>
          </label>

          <small className="payment-methods-note block text-xs text-slate-500">
            {availablePaymentMethods[session.language]}
          </small>

          {/* UPI Payment Form */}
          {method === 'upi' && (
            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>{labels.upiId}</span>
                  {upiId.trim().length > 0 && upiFormatValid && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 size={13} /> Valid UPI format
                    </span>
                  )}
                </span>
                <input
                  name="upi-id"
                  value={upiId}
                  onChange={e => {
                    setUpiId(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="name@okaxis"
                  autoComplete="off"
                  inputMode="email"
                  disabled={upiApprovalPending}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </label>
              <p className="text-xs text-slate-500 m-0">{labels.upiHint}</p>

              {/* 3-Second Simulated Pending Verification Banner */}
              {upiApprovalPending && (
                <div
                  role="group"
                  aria-label="UPI demo approval"
                  className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <LoaderCircle className="animate-spin text-indigo-600" size={18} />
                      <div>
                        <p className="text-sm font-semibold text-slate-800 m-0">
                          {labels.upiPendingTitle}
                        </p>
                        <p className="text-xs text-slate-600 m-0">
                          {labels.upiPendingBody} ({upiSeconds}s)
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-indigo-700 bg-white px-2.5 py-1 rounded-full border border-indigo-200">
                      00:0{upiSeconds}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void process('approve')}
                      className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3 py-1.5 transition-colors"
                    >
                      {copy.approve}
                    </button>
                    <button
                      type="button"
                      onClick={() => void process('decline')}
                      className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-1.5 transition-colors"
                    >
                      {copy.decline}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Card Payment Form (Real-time Luhn + Simulated OTP Step) */}
          {method === 'card' && (
            <div className="space-y-3">
              {!otpRequired ? (
                <>
                  <label className="block space-y-1.5">
                    <span className="flex items-center justify-between text-xs font-medium text-slate-600">
                      <span>{labels.cardNumber}</span>
                      <span className="text-[11px] font-semibold text-slate-500">{cardBrand}</span>
                    </span>
                    <input
                      name="card-number"
                      value={cardNumber}
                      onChange={e => {
                        setCardNumber(formatCardNumberInput(e.target.value));
                        if (errorMessage) setErrorMessage('');
                      }}
                      placeholder="4111 1111 1111 1111"
                      autoComplete="cc-number"
                      inputMode="numeric"
                      className={`w-full rounded-xl border bg-slate-50/50 px-3.5 py-2.5 text-sm font-mono text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                        luhnStatus === 'valid'
                          ? 'border-emerald-300 focus:border-emerald-600 focus:ring-emerald-600/20'
                          : luhnStatus === 'invalid'
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                            : 'border-slate-200 focus:border-emerald-600 focus:ring-emerald-600/20'
                      }`}
                    />
                    {luhnStatus === 'valid' && (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                        <CheckCircle2 size={13} /> {labels.validCard}
                      </span>
                    )}
                    {luhnStatus === 'invalid' && (
                      <span className="inline-flex items-center gap-1 text-xs text-rose-600 font-medium">
                        <AlertCircle size={13} /> {labels.invalidCard}
                      </span>
                    )}
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-slate-600">{labels.expiry}</span>
                      <input
                        name="card-expiry"
                        value={expiry}
                        onChange={e => {
                          setExpiry(formatExpiryInput(e.target.value, expiry));
                          if (errorMessage) setErrorMessage('');
                        }}
                        placeholder="MM/YY"
                        autoComplete="cc-exp"
                        inputMode="numeric"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-mono text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-slate-600">{labels.cvv}</span>
                      <input
                        name="card-cvv"
                        type="password"
                        value={cvv}
                        onChange={e => {
                          setCvv(e.target.value.replace(/\D/g, '').slice(0, 4));
                          if (errorMessage) setErrorMessage('');
                        }}
                        placeholder="123"
                        autoComplete="cc-csc"
                        inputMode="numeric"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-mono text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                    </label>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      {cardBrand} •••• {cardNumber.replace(/\D/g, '').slice(-4)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpRequired(false);
                        setOtp('');
                        setOtpFailures(0);
                        setErrorMessage('');
                        setStatus('CREATED');
                      }}
                      className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium"
                    >
                      <ArrowLeft size={13} /> {labels.backToCard}
                    </button>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">{labels.otp}</span>
                    <input
                      name="3ds-otp"
                      value={otp}
                      onChange={e => {
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (errorMessage) setErrorMessage('');
                      }}
                      placeholder="123456"
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      disabled={otpAttemptsLocked(otpFailures)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono tracking-widest text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                    />
                  </label>
                  <p className="text-xs text-slate-500 m-0">{labels.otpHint}</p>
                </div>
              )}
            </div>
          )}

          {/* Net Banking Form */}
          {method === 'netbanking' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">{labels.bank}</span>
              <select
                value={bank}
                onChange={e => setBank(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {DEMO_BANKS.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="dev-only block space-y-1 text-xs text-slate-600">
            <span>{labels.outcome}</span>
            <select
              value={scenario}
              onChange={e =>
                setScenario(e.target.value as 'approve' | 'decline' | 'wait' | 'cancel')
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
            >
              {Object.entries(outcomes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          {/* User-friendly validation or failure alert */}
          {errorMessage && (
            <p
              role="alert"
              className="flex items-start gap-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 m-0"
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </p>
          )}

          {/* Primary Submit / Retry CTA */}
          {!upiApprovalPending && (
            <button
              type="button"
              className="confirm-button w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold py-3 px-4 shadow-sm transition-colors flex items-center justify-center gap-2"
              disabled={method === 'card' && otpRequired && otpAttemptsLocked(otpFailures)}
              onClick={() => void process()}
            >
              {status === 'PROCESSING' && <LoaderCircle size={16} className="animate-spin" />}
              <span>
                {method === 'card' && !otpRequired
                  ? labels.continue3ds
                  : status === 'CREATED'
                    ? `${labels.submit} · ${formatMoney(breakdown.total)}`
                    : labels.retry}
              </span>
            </button>
          )}
        </fieldset>
      )}

      {/* Live Status Output + Return to Review */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <output aria-live="polite" className="text-xs font-medium text-slate-600">
          {isExpired ? labels.expiredDetail : paymentLabel(status, copy)}
        </output>
        <button
          type="button"
          className="toolbar-btn rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium px-3 py-2 transition-colors"
          onClick={() => void returnToReview()}
        >
          {labels.returnReview}
        </button>
      </div>
    </section>
  );
}

type RecordRow = {
  id: string;
  session_id: string | null;
  prototype_ref: string;
  origin: string;
  destination: string;
  travel_date: string;
  return_date: string | null;
  service_name: string;
  travel_class: string;
  passenger_count: number;
  payment_status: string;
  booking_status: string;
  receipt_json: string;
  total_fare: number;
};

function paymentLabel(status: string, copy: typeof bookingLabels.en) {
  switch (status) {
    case 'PROCESSING':
      return copy.processing;
    case 'SIMULATED_SUCCESS':
      return copy.paid;
    case 'SIMULATED_FAILURE':
      return copy.declined;
    case 'PENDING':
      return copy.pending;
    case 'CANCELLED':
      return copy.paymentCancelled;
    case 'ERROR':
      return copy.paymentError;
    default:
      return '';
  }
}

/**
 * Displays the user's simulated booking history, receipts, resume links, and cancellations.
 */
export function History({
  language,
  onResume,
  onCancel
}: {
  language: Language;
  onResume: (id: string) => void;
  onCancel: (id: string | null) => void;
}) {
  const copy = bookingLabels[language];
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState<keyof typeof copy | ''>('loading');

  useEffect(() => {
    fetch('/api/payments/history')
      .then(async r => {
        if (!r.ok) throw Error();
        const data = await r.json();
        setRows(data);
        setMessage(data.length ? '' : 'empty');
      })
      .catch(() => setMessage('loadError'));
  }, []);

  function download(row: RecordRow) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(JSON.parse(row.receipt_json), null, 2)], {
        type: 'application/json'
      })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = row.prototype_ref + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function cancel(row: RecordRow) {
    if (!window.confirm(copy.confirmCancel)) return;
    try {
      const response = await fetch(
        '/api/payments/history/' + encodeURIComponent(row.id) + '/cancel',
        { method: 'POST' }
      );
      if (!response.ok) throw new Error();
      setRows(current =>
        current.map(item =>
          item.id === row.id ? { ...item, booking_status: 'PROTOTYPE_CANCELLED' } : item
        )
      );
      setMessage('cancelled');
      onCancel(row.session_id);
    } catch {
      setMessage('cancelError');
    }
  }

  return (
    <section className="space-y-3">
      <input
        placeholder={copy.filterPlaceholder}
        aria-label={copy.filter}
        value={filter}
        onChange={e => setFilter(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
      />
      {message && (
        <p role="status" className="text-sm text-slate-500">
          {copy[message]}
        </p>
      )}
      <div className="space-y-2.5">
        {rows
          .filter(row =>
            [row.prototype_ref, row.origin, row.destination, row.service_name, row.booking_status]
              .join(' ')
              .toLowerCase()
              .includes(filter.toLowerCase())
          )
          .map(row => (
            <details
              key={row.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm text-slate-700"
            >
              <summary className="font-semibold text-slate-800 cursor-pointer flex items-center gap-2">
                <Ticket size={15} className="text-emerald-700 shrink-0" />
                <span>
                  {row.origin} → {row.destination} · {row.travel_date}
                </span>
              </summary>
              <div className="mt-3 pt-2.5 border-t border-slate-200/80 space-y-1.5 text-xs text-slate-600">
                <p className="m-0">
                  {row.service_name} · {row.travel_class} · {copy.passengers} {row.passenger_count}
                </p>
                {row.return_date && (
                  <p className="m-0">
                    {copy.returnDate} {row.return_date}
                  </p>
                )}
                <p className="font-mono text-slate-700 m-0">
                  {row.prototype_ref} · ₹{row.total_fare}
                </p>
                <p className="font-medium text-slate-700 m-0">
                  {row.booking_status === 'PROTOTYPE_CONFIRMED'
                    ? copy.confirmed
                    : row.booking_status === 'PROTOTYPE_CANCELLED'
                      ? copy.reservationCancelled
                      : copy.awaiting}{' '}
                  · {paymentLabel(row.payment_status, copy)}
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  {row.receipt_json && (
                    <button
                      onClick={() => download(row)}
                      className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-1.5"
                    >
                      {copy.receipt}
                    </button>
                  )}
                  {row.session_id && row.booking_status === 'AWAITING_PAYMENT' && (
                    <button
                      onClick={() => onResume(row.session_id!)}
                      className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium px-3 py-1.5"
                    >
                      {copy.resume}
                    </button>
                  )}
                  {row.booking_status === 'PROTOTYPE_CONFIRMED' && (
                    <button
                      onClick={() => void cancel(row)}
                      className="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium px-3 py-1.5"
                    >
                      {copy.cancel}
                    </button>
                  )}
                </div>
              </div>
            </details>
          ))}
      </div>
    </section>
  );
}
