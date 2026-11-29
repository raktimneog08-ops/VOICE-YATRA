export type MicPolicy = 'auto' | 'manual';

export type AutoMicContext = {
  expectsUserResponse?: boolean;
  micPolicy?: MicPolicy;
  autoMicEnabled: boolean;
  offline: boolean;
  micUnavailable: boolean;
  permissionDenied: boolean;
  cancelled: boolean;
  recording: boolean;
  busy: boolean;
  state?: string;
};

const MANUAL_ONLY_STATES = new Set(['S6_PAYMENT', 'S7', 'S8']);

/**
 * Determines whether the microphone should auto-open after an assistant TTS turn.
 * Keeps mic manual for informational, error, payment, and confirmation turns.
 */
export function shouldAutoOpenMic(ctx: AutoMicContext): boolean {
  if (!ctx.autoMicEnabled) return false;
  if (ctx.cancelled || ctx.offline || ctx.micUnavailable || ctx.permissionDenied) return false;
  if (ctx.recording || ctx.busy) return false;
  if (ctx.state && MANUAL_ONLY_STATES.has(ctx.state)) return false;
  if (ctx.micPolicy === 'manual') return false;
  return ctx.expectsUserResponse === true;
}
