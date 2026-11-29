export type PaymentMethod = 'upi' | 'card' | 'netbanking';

export type PaymentDetails = {
  method: PaymentMethod;
  upiId?: string;
  cardNumber?: string;
  expiry?: string;
  cvv?: string;
  otp?: string;
  bank?: string;
  requireOtp?: boolean;
};

export const DEMO_BANKS = [
  { id: 'demo-state-bank', name: 'State Bank of Demo India' },
  { id: 'demo-hdfc', name: 'HDFC Demo Bank' },
  { id: 'demo-icici', name: 'ICICI Demo Bank' },
  { id: 'demo-axis', name: 'Axis Demo Bank' },
  { id: 'demo-cooperative', name: 'Demo Cooperative Bank' },
  { id: 'demo-union', name: 'Union Demo Bank' },
] as const;

export const isDemoOtpAccepted = (otp: string): boolean => otp === '123456';
export const otpAttemptsLocked = (failedAttempts: number): boolean => failedAttempts >= 3;

export function luhnValid(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (!/^\d{12,19}$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index--) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function expiryValid(value: string): boolean {
  const match = value.trim().match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = new Date();
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

export function validatePaymentDetails(details: PaymentDetails): { ok: boolean; reason?: string } {
  if (details.method === 'upi') {
    return /^[\w.-]{2,256}@[A-Za-z0-9.-]{2,64}$/.test(details.upiId?.trim() || '')
      ? { ok: true }
      : { ok: false, reason: 'upi' };
  }
  if (details.method === 'card') {
    if (!luhnValid(details.cardNumber || '')) return { ok: false, reason: 'cardNumber' };
    if (!expiryValid(details.expiry || '')) return { ok: false, reason: 'expiry' };
    if (!/^\d{3,4}$/.test(details.cvv || '')) return { ok: false, reason: 'cvv' };
    if (details.requireOtp !== false && !/^\d{6}$/.test(details.otp || '')) return { ok: false, reason: 'otp' };
    return { ok: true };
  }
  return details.bank?.trim() ? { ok: true } : { ok: false, reason: 'bank' };
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export type LuhnStatus = 'empty' | 'incomplete' | 'valid' | 'invalid';

/** Returns real-time Luhn check status for the card number input. */
export function getLuhnStatus(value: string): LuhnStatus {
  const digits = value.replace(/\D/g, '');
  if (!digits.length) return 'empty';
  if (digits.length < 12) return 'incomplete';
  return luhnValid(digits) ? 'valid' : 'invalid';
}

/** Identifies the simulated card network from leading digits. */
export function detectCardBrand(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return 'Card';
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|222[1-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

/** Formats card digits into 4-digit groups for readable display. */
export function formatCardNumberInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** Formats MM/YY expiry input while preserving smooth deletion. */
export function formatExpiryInput(value: string, previous = ''): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) {
    if (previous.endsWith('/') && value.length < previous.length) return digits;
    return digits.length === 2 && value.length > previous.length ? `${digits}/` : digits;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

/** Computes a consistent itemized INR fare breakdown whose components sum to total. */
export function computeItemizedBreakdown(
  total: number,
  count: number,
  existing?: { baseFare: number; taxes: number; convenienceFee: number; total: number }
): { baseFare: number; taxes: number; convenienceFee: number; total: number } {
  if (existing && existing.total === total && (existing.taxes > 0 || existing.convenienceFee > 0 || total === 0)) {
    return existing;
  }
  if (total <= 0) return { baseFare: 0, taxes: 0, convenienceFee: 0, total: 0 };
  const convenienceFee = total >= 200 ? Math.min(49 * Math.max(1, count), Math.round(total * 0.03)) : 0;
  const taxes = Math.round((total - convenienceFee) * 0.05);
  const baseFare = Math.max(0, total - taxes - convenienceFee);
  return { baseFare, taxes, convenienceFee, total };
}
