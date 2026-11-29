export type Language = 'en' | 'hi' | 'bn' | 'ta' | 'te';
export type State = string;
export type Passenger = { name: string; age?: number; gender?: string; berthPreference?: string };
export type Session = {
  id: string;
  state: State;
  language: Language;
  activeTask?: 'booking' | 'delay' | 'payment' | 'ticket';
  voiceProfile?: { speaker: string; model: string; pace: number; languageCode: string };
  timers?: { paymentExpiresAt?: number };
  trip: {
    kind: 'train' | 'flight';
    source?: string;
    destination?: string;
    date?: string;
    class?: string;
    train?: string;
    fare?: number;
    fareBreakdown?: { baseFare: number; taxes: number; convenienceFee: number; total: number };
    passengerName?: string;
    age?: number;
    gender?: string;
    pnr?: string;
    passengerCount?: number;
    passengers?: Passenger[];
  };
  bookingState?: any;
  lastReply: string;
  failures: Record<string, number>;
};
export type Option = {
  name: string;
  number?: string;
  departure: string;
  arrival?: string;
  duration?: string;
  arrivalDayOffset?: number;
  serviceNumber?: string;
  baggage?: string;
  stops?: number;
  refundRules?: string;
  id?: string;
  class?: string;
  fare: number;
  seats?: number;
  waitlist?: number;
  availability?: string;
  delay?: number;
  platform?: number;
  classes?: Record<string, { fare: number; seats: number; waitlist?: number }>;
};
export type Message = {
  role: 'assistant' | 'user';
  text: string;
  letters?: string;
  animated?: boolean;
  spokenText?: string;
  audioBase64?: string;
  audioCached?: boolean;
  audioProvider?: 'sarvam' | 'browser';
  audioSpeaker?: string;
  audioFallbackReason?: string;
  streamUrl?: string;
};

export interface VoiceMetadata {
  id: string;
  name: string;
  gender: 'female' | 'male';
  style: string;
  model: string;
  languages: string[];
  recommended?: boolean;
}

export interface VoiceSettings {
  ttsProvider: 'sarvam' | 'browser';
  model: string;
  selectedSpeaker: string;
  pace: number;
}
