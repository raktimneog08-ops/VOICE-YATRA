export type Language = 'en' | 'hi' | 'bn' | 'ta' | 'te';
export type State = string;
export type Passenger = { name: string; age?: number; gender?: string; berthPreference?: string };
export type Session = {
  id: string;
  state: State;
  language: Language;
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
  class?: string;
  fare: number;
  seats?: number;
  waitlist?: number;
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
