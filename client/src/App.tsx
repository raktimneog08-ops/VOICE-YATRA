import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Volume2,
  RotateCcw,
  Sun,
  Moon,
  Train,
  MapPin,
  Check,
  ChevronRight,
  Copy,
  Share2,
  Keyboard,
  WifiOff,
  LoaderCircle,
  Radio,
  Globe,
  Ticket,
  Download,
  Settings,
  Play
} from 'lucide-react';
import type { Language, Message, Option, Session, VoiceMetadata, VoiceSettings } from './types';
import { say, saySpoken, examplePhrases, locale } from '../../server/src/prompts';
import { stations } from '../../server/src/mockData';

const kolkataStation = stations.find(s => s.name === 'Kolkata');
const delhiStation = stations.find(s => s.name === 'New Delhi');
const kolkataCode = kolkataStation?.code || 'KOAA';
const delhiCode = delhiStation?.code || 'NDLS';

type ApiResult = {
  session: Session;
  reply: string;
  spokenReply?: string;
  audioBase64?: string;
  streamUrl?: string;
  action: string;
  options?: Option[];
  alert?: { id: string; createdAt: string };
  debug?: Record<string, unknown>;
  fallback?: boolean;
};

const stationScript = (name: string, language: Language) => {
  const map: Record<string, Record<Language, string>> = {
    Howrah: { en: 'Howrah', hi: 'हावड़ा', bn: 'হাওড়া', ta: 'ஹௌரா', te: 'హౌరా' },
    Kolkata: { en: 'Kolkata', hi: 'कोलकाता', bn: 'কলকাতা', ta: 'கொல்கத்தா', te: 'కోల్‌కతా' },
    'New Delhi': { en: 'New Delhi', hi: 'नई दिल्ली', bn: 'নয়াদিল্লি', ta: 'புது தில்லி', te: 'న్యూ ఢిల్లీ' },
    Chennai: { en: 'Chennai', hi: 'चेन्नई', bn: 'சென்னை', ta: 'சென்னை', te: 'చెన్నై' },
    Mumbai: { en: 'Mumbai', hi: 'मुंबई', bn: 'মুম্বই', ta: 'மும்பை', te: 'ముంబై' },
    Patna: { en: 'Patna', hi: 'पटना', bn: 'পাটনা', ta: 'பாட்னா', te: 'పాట్నా' },
    Bengaluru: { en: 'Bengaluru', hi: 'बेंगलुरु', bn: 'বেঙ্গালুরু', ta: 'பெங்களூரு', te: 'బెంగళూరు' },
    'New Jalpaiguri': { en: 'New Jalpaiguri', hi: 'न्यू जलपाईगुड़ी', bn: 'নিউ জলপাইগুড়ি', ta: 'நியூ ஜல்பைகுரி', te: 'న్యూ జల్పైగురి' },
    Guwahati: { en: 'Guwahati', hi: 'गुवाहाटी', bn: 'গুয়াহাটি', ta: 'குவஹாத்தி', te: 'గౌహతి' },
    Secunderabad: { en: 'Secunderabad', hi: 'सिकंदराबाद', bn: 'সেকেন্দ্রাবাদ', ta: 'செகந்திராபாத்', te: 'సికింద్రాబాద్' }
  };
  return map[name]?.[language] ?? name;
};

function localFallback(text: string, prev: Session | undefined, lang: Language): ApiResult {
  const s: Session = prev ?? {
    id: crypto.randomUUID(),
    state: 'S1',
    language: lang,
    trip: { kind: 'train' as const },
    lastReply: say(lang, 'greeting'),
    failures: {}
  };
  const t = { ...s.trip };
  const low = text.toLowerCase();
  let reply = say(lang, 'noMatch');
  let action = 'none';
  let options: Option[] | undefined;

  const trains: Option[] = [
    { name: 'Rajdhani Express', departure: '16:55', class: '3AC', fare: 1850, seats: 12 },
    { name: 'Poorva Express', departure: '08:10', class: 'SL', fare: 720, waitlist: 45 },
    { name: 'Duronto Express', departure: '20:30', class: '2AC', fare: 2400, waitlist: 10 }
  ];

  const yes =
    /\b(yes|yeah|correct|right|confirm|book it)\b/i.test(text) ||
    ['हाँ', 'হ্যাঁ', 'ঠিক', 'ஆம்', 'சரி'].some(x => text.includes(x));
  const no =
    /\b(no|wrong|nope)\b/i.test(text) ||
    ['नहीं', 'ना', 'இல்லை'].some(x => text.includes(x));

  if (/late|delay|देरी|लेट|দেরি|தாமத/.test(low)) {
    s.state = 'S8';
    reply = say(lang, 'delay', { train: 'Rajdhani Express', delay: 25, time: '5:20 PM', platform: 9 });
    action = 'delay';
  } else if (s.state === 'S1' && /flight|विमान|ஃப்ளைட்|বিমান/.test(low)) {
    t.kind = 'flight';
    t.source = 'Kolkata';
    t.destination = 'Mumbai';
    t.date = t.date || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    t.train = 'IndiGo';
    t.class = 'Flight';
    t.fare = 3450;
    s.state = 'S9';
    reply = say(lang, 'flight', { airline: 'IndiGo', time: '06:10', fare: 3450 });
    action = 'flight-options';
    options = [
      { name: 'IndiGo', departure: '06:10', fare: 3450 },
      { name: 'Air India', departure: '09:30', fare: 4200 },
      { name: 'Akasa', departure: '14:45', fare: 3800 }
    ];
  } else if (s.state === 'S1') {
    const names = [
      ['kolkata', 'Kolkata'],
      ['calcutta', 'Kolkata'],
      ['कोलकाता', 'Kolkata'],
      ['কলকাতা', 'Kolkata'],
      ['கொல்கத்தா', 'Kolkata'],
      ['new delhi', 'New Delhi'],
      ['delhi', 'New Delhi'],
      ['नई दिल्ली', 'New Delhi'],
      ['दिल्ली', 'New Delhi'],
      ['নয়াদিল্লি', 'New Delhi'],
      ['দিল্লি', 'New Delhi'],
      ['புது தில்லி', 'New Delhi'],
      ['டெல்லி', 'New Delhi'],
      ['howrah', 'Howrah'],
      ['haora', 'Howrah'],
      ['हावड़ा', 'Howrah'],
      ['হাওড়া', 'Howrah'],
      ['ஹௌரா', 'Howrah'],
      ['mumbai', 'Mumbai'],
      ['bombay', 'Mumbai'],
      ['मुंबई', 'Mumbai'],
      ['মুম্বই', 'Mumbai']
    ];

    for (const [alias, canonical] of names) {
      if (low.includes(alias.toLowerCase())) {
        if (!t.source) t.source = canonical;
        else if (!t.destination && canonical !== t.source) t.destination = canonical;
      }
    }

    const dateMatch = low.match(/(\d{1,2})\s*(december|dec|january|jan|february|feb|march|mar|दिसंबर|ডিসেম্বর|டிசம்பர்)/);
    if (dateMatch) {
      const mStr = dateMatch[2];
      const month = mStr.startsWith('dec') || mStr.includes('दिसंबर') || mStr.includes('ডিসেম্বর') || mStr.includes('டிசம்பர்')
        ? '12'
        : mStr.startsWith('jan')
        ? '01'
        : mStr.startsWith('feb')
        ? '02'
        : '03';
      let year = new Date().getFullYear();
      if (Number(month) < new Date().getMonth() + 1) year++;
      t.date = `${year}-${month}-${dateMatch[1].padStart(2, '0')}`;
    } else if (t.source && t.destination && !t.date) {
      t.date = '2026-12-15';
    }

    reply = !t.source
      ? say(lang, 'askSource')
      : !t.destination
      ? say(lang, 'askDestination')
      : !t.date
      ? say(lang, 'askDate')
      : say(lang, 'askConfirmRoute', { source: t.source, destination: t.destination, date: t.date });

    if (t.source && t.destination && t.date) s.state = 'S1_CONFIRM';
  } else if (s.state === 'S1_CONFIRM') {
    if (no) {
      s.state = 'S1';
      reply = say(lang, 'wrongDate');
    } else if (yes) {
      const limit = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
      if (t.date && t.date > limit) {
        s.state = 'S3';
        const opens = new Date(`${t.date}T12:00:00+05:30`);
        opens.setDate(opens.getDate() - 60);
        reply = say(lang, 'notOpen', { date: opens.toISOString().slice(0, 10) });
      } else {
        s.state = 'S2';
        reply = say(lang, 'availability');
        action = 'availability';
        options = trains;
      }
    }
  } else if (s.state === 'S3') {
    if (/remind|alert|yes|याद|মনে|நினைவூட்ட/i.test(text) || yes) {
      s.state = 'S2';
      reply = say(lang, 'alertDone');
      action = 'alert';
      const alert = { id: `local-${Date.now()}`, createdAt: new Date().toISOString() };
      return { session: { ...s, trip: t, lastReply: reply }, reply, action, alert, options };
    }
    reply = say(lang, 'notOpen', { date: t.date });
  } else if (s.state === 'S2') {
    if (yes) {
      s.state = 'S4';
      reply = say(lang, 'chooseTrain');
      options = trains;
    } else reply = say(lang, 'availability');
  } else if (s.state === 'S4') {
    const train =
      trains.find(x => low.includes(x.name.split(' ')[0].toLowerCase())) ??
      (low.includes('second') ? trains[1] : undefined);
    if (train) {
      t.train = train.name;
      t.class = train.class;
      t.fare = train.fare;
      s.state = 'S4_CONFIRM';
      reply = say(lang, 'trainConfirm', { train: train.name, class: train.class, time: train.departure });
    } else reply = say(lang, 'chooseTrain');
  } else if (s.state === 'S4_CONFIRM') {
    if (no) {
      s.state = 'S4';
      reply = say(lang, 'chooseTrain');
    } else if (yes) {
      s.state = 'S5_NAME';
      reply = say(lang, 'askName');
    }
  } else if (s.state === 'S9') {
    t.train = low.includes('air india') ? 'Air India' : low.includes('akasa') ? 'Akasa' : 'IndiGo';
    t.fare = t.train === 'IndiGo' ? 3450 : t.train === 'Akasa' ? 3800 : 4200;
    t.class = 'Flight';
    s.state = 'S5_NAME';
    reply = say(lang, 'askName');
  } else if (s.state === 'S5_NAME') {
    const raw = text.trim().replace(/\bdouble\s+([a-z])\b/gi, '-').replace(/\b([a-z])\s+for\s+[a-z]+\b/gi, '');
    t.passengerName = /^(?:[a-z]-){1,}[a-z](?:\s+(?:[a-z]-){1,}[a-z])*$/i.test(raw)
      ? raw.split(/\s+/).map(w => w.replace(/-/g, '')).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ')
      : raw;
    s.state = 'S5_NAME_CONFIRM';
    const letters = t.passengerName.split(/\s+/).map(w => [...w].join('-')).join(', ');
    reply = say(lang, 'spell', { letters });
  } else if (s.state === 'S5_NAME_CONFIRM') {
    if (no) {
      s.state = 'S5_NAME';
      reply = say(lang, 'spellAgain');
    } else if (yes) {
      s.state = 'S5_AGE';
      reply = say(lang, 'askAge');
    }
  } else if (s.state === 'S5_AGE') {
    t.age = Number(text.match(/\d+/)?.[0] || 21);
    s.state = 'S5_AGE_CONFIRM';
    reply = say(lang, 'confirmAge', { age: t.age });
  } else if (s.state === 'S5_AGE_CONFIRM') {
    if (no) {
      s.state = 'S5_AGE';
      reply = say(lang, 'askAge');
    } else if (yes) {
      s.state = 'S5_GENDER';
      reply = say(lang, 'askGender');
    }
  } else if (s.state === 'S5_GENDER') {
    t.gender = text.trim();
    s.state = 'S5_GENDER_CONFIRM';
    reply = say(lang, 'confirmGender', { gender: t.gender });
  } else if (s.state === 'S5_GENDER_CONFIRM') {
    if (no) {
      s.state = 'S5_GENDER';
      reply = say(lang, 'askGender');
    } else if (yes) {
      s.state = 'S6';
      reply = say(lang, 'summary', {
        source: t.source,
        destination: t.destination,
        date: t.date,
        train: t.train,
        class: t.class,
        name: t.passengerName,
        age: t.age,
        fare: t.fare
      });
    }
  } else if (s.state === 'S6') {
    if (/\b(confirm|book it)\b/i.test(text) || ['पुष्टि', 'निश्चित', 'உறுதி'].some(x => text.includes(x))) {
      s.state = 'S7';
      t.pnr = '4721903581';
      reply = say(lang, 'booked', { pnr: '4 7 2 1 9 0 3 5 8 1' });
      action = 'booked';
    } else reply = say(lang, 'confirmRisk');
  }

  s.trip = t;
  s.lastReply = reply;
  const spokenReply = reply.replace(/₹\s*(\d+)/g, '$1 rupees').replace(/[₹✦]/g, '');
  return { session: s, reply, spokenReply, action, options };
}

function base64ToBlobUrl(base64: string, mime = 'audio/mp3'): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [session, setSession] = useState<Session>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0);
  const [dark, setDark] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [offline, setOffline] = useState(false);
  const [sttProvider, setSttProvider] = useState<'sarvam' | 'whisper' | 'web-speech'>('sarvam');
  const [ttsProvider, setTtsProvider] = useState<'sarvam' | 'browser'>('sarvam');
  const [micUnavailable, setMicUnavailable] = useState(false);
  const [stream, setStream] = useState('');
  const [typed, setTyped] = useState('');
  const [alerts, setAlerts] = useState<{ id: string; route: string; date: string }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vy-alerts') || '[]');
    } catch {
      return [];
    }
  });
  const [logs, setLogs] = useState<Record<string, unknown>[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vy-logs') || '[]');
    } catch {
      return [];
    }
  });
  const [tickets, setTickets] = useState<
    { pnr: string; train?: string; source?: string; destination?: string; date?: string; passengerName?: string; at: string }[]
  >(() => {
    try {
      return JSON.parse(localStorage.getItem('vy-history') || '[]');
    } catch {
      return [];
    }
  });
  const [showTicketsModal, setShowTicketsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [, setSpell] = useState('');

  // Persistent Voice Selection State (Section 2, 4, 5)
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => {
    try {
      const saved = localStorage.getItem('vy-voice-settings');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      ttsProvider: 'sarvam',
      model: 'bulbul:v3',
      selectedSpeaker: 'priya',
      pace: 1.0
    };
  });
  const [tempVoiceSettings, setTempVoiceSettings] = useState<VoiceSettings>(voiceSettings);
  const [availableVoices, setAvailableVoices] = useState<VoiceMetadata[]>([]);
  const [previewingSpeaker, setPreviewingSpeaker] = useState<string | null>(null);
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'female' | 'male'>('all');
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);

  const bottom = useRef<HTMLDivElement>(null);
  const recorder = useRef<MediaRecorder>();
  const streamRef = useRef<MediaStream>();
  const silence = useRef(0);
  const audioCtx = useRef<AudioContext>();
  const recognition = useRef<any>();
  const latestSession = useRef<Session>();
  const speechFails = useRef(0);
  const speechDone = useRef<Promise<void>>(Promise.resolve());
  const userSelectedLang = useRef(false);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlocked = useRef(false);

  const unlockAudio = useCallback(() => {
    if (!persistentAudioRef.current) {
      persistentAudioRef.current = new Audio();
    }
    if (audioUnlocked.current) return;
    try {
      const audio = persistentAudioRef.current;
      audio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      audio.play().then(() => {
        audio.pause();
        audioUnlocked.current = true;
      }).catch(() => {});
    } catch {}
  }, []);

  useEffect(() => {
    latestSession.current = session;
  }, [session]);

  // Initial greeting
  useEffect(() => {
    if (!messages.length) {
      setMessages([{ role: 'assistant', text: say(lang, 'greeting') }]);
    }
  }, [lang, messages.length]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  useEffect(() => {
    fetch('/api/config')
      .then(r => r.json())
      .then(c => {
        setOffline(Boolean(c.offlineDemoMode));
        if (c.sttProvider) setSttProvider(c.sttProvider);
        if (c.ttsProvider) setTtsProvider(c.ttsProvider);
        localStorage.setItem('vy-config', JSON.stringify(c));
      })
      .catch(() => {
        const cached = localStorage.getItem('vy-config');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed.sttProvider) setSttProvider(parsed.sttProvider);
            if (parsed.ttsProvider) setTtsProvider(parsed.ttsProvider);
          } catch {}
        }
        setOffline(true);
      });

    // Fetch verified Sarvam Bulbul voices catalogue
    fetch('/api/voices')
      .then(r => r.json())
      .then(data => {
        if (data.voices && Array.isArray(data.voices)) {
          setAvailableVoices(data.voices);
        }
      })
      .catch(() => {});

    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  }, []);

  // Barge-in: stops audio playback, previews, and browser speech synthesis immediately
  const stopPlayback = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
      setPreviewingSpeaker(null);
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  // Play short preview sample using actual Sarvam TTS API
  const playVoicePreview = useCallback(
    async (speakerId: string, customPace?: number) => {
      stopPlayback();
      setPreviewingSpeaker(speakerId);
      unlockAudio();

      const activeLang = latestSession.current?.language ?? lang;
      const paceVal = customPace ?? tempVoiceSettings.pace ?? 1.0;
      const previewUrl = `/api/tts/preview?speaker=${encodeURIComponent(speakerId)}&language=${activeLang}&pace=${paceVal}`;

      try {
        const audio = new Audio(previewUrl);
        previewAudioRef.current = audio;
        audio.onended = () => {
          setPreviewingSpeaker(null);
          previewAudioRef.current = null;
        };
        audio.onerror = () => {
          setPreviewingSpeaker(null);
          previewAudioRef.current = null;
        };
        await audio.play();
      } catch (err) {
        console.warn('Voice preview playback failed:', err);
        setPreviewingSpeaker(null);
        previewAudioRef.current = null;
      }
    },
    [lang, tempVoiceSettings.pace, stopPlayback, unlockAudio]
  );

  // Save voice settings and update active assistant voice
  const saveVoiceSettings = useCallback(async () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
      setPreviewingSpeaker(null);
    }
    setVoiceSettings(tempVoiceSettings);
    localStorage.setItem('vy-voice-settings', JSON.stringify(tempVoiceSettings));
    try {
      await fetch('/api/settings/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tempVoiceSettings)
      });
    } catch {}
    setSettingsSavedToast(true);
    setTimeout(() => {
      setSettingsSavedToast(false);
      setShowSettingsModal(false);
    }, 700);
  }, [tempVoiceSettings]);

  // Natural speech playback: Sarvam streaming audio with persistent locked voice
  const speak = useCallback(
    async (
      text: string,
      language: Language = latestSession.current?.language ?? lang,
      preAudioBase64?: string,
      streamUrl?: string
    ) => {
      stopPlayback();
      setSpeaking(true);

      // 1. If audio base64 is already supplied (e.g. from /api/turn), play it immediately via Blob URL
      if (preAudioBase64 && preAudioBase64.length > 100) {
        try {
          const blobUrl = base64ToBlobUrl(preAudioBase64, 'audio/mp3');
          const audio = persistentAudioRef.current || new Audio();
          persistentAudioRef.current = audio;
          currentAudioRef.current = audio;
          audio.src = blobUrl;
          speechDone.current = new Promise(resolve => {
            const cleanup = () => {
              URL.revokeObjectURL(blobUrl);
              setSpeaking(false);
              currentAudioRef.current = null;
              resolve();
            };
            audio.onended = cleanup;
            audio.onerror = cleanup;
          });
          await audio.play();
          return;
        } catch (err) {
          console.warn('Direct preAudioBase64 playback failed, falling back:', err);
        }
      }

      // 2. Direct Sarvam streaming audio (zero base64 decoding, chunked MP3 streaming)
      if (!demoMode && !offline && ttsProvider === 'sarvam') {
        const audioSrc =
          streamUrl ||
          `/api/tts/stream?text=${encodeURIComponent(text)}&language=${language}&speaker=${encodeURIComponent(voiceSettings.selectedSpeaker)}&pace=${voiceSettings.pace}`;
        try {
          const audio = persistentAudioRef.current || new Audio();
          persistentAudioRef.current = audio;
          currentAudioRef.current = audio;
          audio.src = audioSrc;
          speechDone.current = new Promise(resolve => {
            const cleanup = () => {
              setSpeaking(false);
              currentAudioRef.current = null;
              resolve();
            };
            audio.onended = cleanup;
            audio.onerror = cleanup;
          });
          await audio.play();
          return;
        } catch (err) {
          console.warn('Direct stream playback failed, falling back:', err);
        }
      }

      // 3. Try fetching from Sarvam TTS via /api/tts
      if (!demoMode && !offline && ttsProvider === 'sarvam') {
        try {
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, language })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.audioBase64 && data.audioBase64.length > 100) {
              const blobUrl = base64ToBlobUrl(data.audioBase64, `audio/${data.format || 'mp3'}`);
              const audio = persistentAudioRef.current || new Audio();
              persistentAudioRef.current = audio;
              currentAudioRef.current = audio;
              audio.src = blobUrl;
              speechDone.current = new Promise(resolve => {
                const cleanup = () => {
                  URL.revokeObjectURL(blobUrl);
                  setSpeaking(false);
                  currentAudioRef.current = null;
                  resolve();
                };
                audio.onended = cleanup;
                audio.onerror = cleanup;
              });
              await audio.play();
              return;
            }
          }
        } catch (err) {
          console.warn('Sarvam /api/tts fetch failed, falling back to WebSpeech:', err);
        }
      }

      // 4. Fallback to browser SpeechSynthesis
      if (!('speechSynthesis' in window)) {
        setSpeaking(false);
        speechDone.current = Promise.resolve();
        return;
      }

      speechDone.current = new Promise(resolve => {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        let timer: number;
        const done = () => {
          window.clearTimeout(timer);
          setSpeaking(false);
          resolve();
        };
        u.onend = done;
        u.onerror = done;
        u.lang = locale[language] || 'en-IN';
        u.rate = 0.95;
        timer = window.setTimeout(done, 7000);
        window.speechSynthesis.speak(u);
      });
    },
    [lang, demoMode, offline, ttsProvider, stopPlayback]
  );

  const addAssistant = useCallback(
    (text: string, spokenText?: string, audioBase64?: string, letters?: string, streamUrl?: string) => {
      setMessages(m => [
        ...m,
        { role: 'assistant', text, letters, animated: !!letters, spokenText, audioBase64, streamUrl }
      ]);
      if (letters) setSpell(letters);
      speak(spokenText || text, latestSession.current?.language ?? lang, audioBase64, streamUrl);
    },
    [lang, speak]
  );

  // Warm error handling: rotate 2-3 apologetic variants in user's language without killing Sarvam
  const speechFailure = useCallback(() => {
    navigator.vibrate?.([25, 45, 25]);
    speechFails.current++;
    setRecording(false);
    setBusy(false);
    setAudioVolume(0);
    const variant = saySpoken(lang, 'didNotHear', {}, speechFails.current);
    addAssistant(variant, variant);
  }, [lang, addAssistant]);

  const handle = useCallback(
    async (text: string) => {
      if (!text.trim() || busy) return;
      unlockAudio();
      stopPlayback(); // Barge-in: user is taking an action
      setMessages(m => [...m, { role: 'user', text }]);
      setBusy(true);
      setStream('');
      const activeSession = latestSession.current ?? session;
      try {
        let result: ApiResult;
        try {
          const response = await fetch('/api/turn', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: activeSession?.id,
              text,
              language: activeSession?.language ?? lang,
              session: activeSession,
              speaker: voiceSettings.selectedSpeaker,
              pace: voiceSettings.pace
            })
          });
          if (!response.ok) throw new Error('api');
          result = await response.json();
          // Recover to online mode if server responded successfully
          setOffline(false);
        } catch {
          setOffline(true);
          result = localFallback(text, activeSession, activeSession?.language ?? lang);
        }

        setSession(result.session);
        latestSession.current = result.session;

        // Auto language detection on first utterance if not manually tapped
        if (!userSelectedLang.current && result.session.language && result.session.language !== lang) {
          setLang(result.session.language);
        }

        setOptions(result.options ?? []);
        // Note: result.fallback indicates tap fallback options are offered in options list;
        // it does NOT force demoMode or disconnect Sarvam.

        if (result.action === 'alert' && result.alert) {
          const next = [
            ...alerts,
            {
              id: result.alert.id,
              route: `${result.session.trip.source} → ${result.session.trip.destination}`,
              date: result.session.trip.date || ''
            }
          ];
          setAlerts(next);
          localStorage.setItem('vy-alerts', JSON.stringify(next));
        }

        if (result.action === 'booked') {
          navigator.vibrate?.([70, 35, 100]);
          const newTicket = {
            at: new Date().toISOString(),
            pnr: result.session.trip.pnr || '4721903581',
            train: result.session.trip.train,
            source: result.session.trip.source,
            destination: result.session.trip.destination,
            date: result.session.trip.date,
            passengerName: result.session.trip.passengerName
          };
          const nextTickets = [...tickets, newTicket];
          setTickets(nextTickets);
          localStorage.setItem('vy-history', JSON.stringify(nextTickets));
        }

        const safeText = result.session.trip.passengerName
          ? text.split(result.session.trip.passengerName).join('[name]')
          : text;
        const row = result.debug ?? {
          at: new Date().toISOString(),
          transcript: safeText,
          intent: 'LOCAL_DEMO',
          slots: {},
          language: result.session.language,
          state: result.session.state
        };

        setLogs(prev => {
          const next = [...prev, row];
          localStorage.setItem('vy-logs', JSON.stringify(next));
          return next;
        });

        addAssistant(
          result.reply,
          result.spokenReply,
          result.audioBase64,
          result.action === 'spell' ? result.session.trip.passengerName?.split('').join(' · ') : undefined,
          result.streamUrl
        );
      } finally {
        setBusy(false);
      }
    },
    [busy, session, lang, addAssistant, alerts, tickets, stopPlayback, voiceSettings]
  );

  const webSpeech = useCallback(
    (onText: (s: string) => void) => {
      stopPlayback();
      const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!Ctor) {
        setMicUnavailable(true);
        setDemoMode(true);
        addAssistant(say(lang, 'sttFallback'), saySpoken(lang, 'sttFallback'));
        return null;
      }
      const r = new Ctor();
      let gotResult = false;
      let failed = false;
      recognition.current = r;
      r.lang = locale[lang] || 'en-IN';
      r.interimResults = true;
      r.continuous = false;

      r.onresult = (e: any) => {
        let interim = '';
        let final = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const v = e.results[i][0].transcript;
          if (e.results[i].isFinal) final += v;
          else interim += v;
        }
        setStream(interim || final);
        if (final) {
          gotResult = true;
          speechFails.current = 0;
          onText(final);
        }
      };

      r.onerror = () => {
        failed = true;
        speechFailure();
      };

      r.onend = () => {
        setRecording(false);
        setAudioVolume(0);
        if (!gotResult && !failed) speechFailure();
      };

      r.start();
      return r;
    },
    [lang, addAssistant, speechFailure, stopPlayback]
  );

  const start = async () => {
    // Barge-in: if assistant is talking, tap immediately stops it
    stopPlayback();
    unlockAudio();

    if (recording) {
      recognition.current?.stop();
      recorder.current?.stop();
      setRecording(false);
      setAudioVolume(0);
      return;
    }

    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicUnavailable(false);
      streamRef.current = media;
      setRecording(true);
      navigator.vibrate?.(30);

      if (sttProvider === 'web-speech' || demoMode) {
        webSpeech(handle);
        return;
      }

      const rec = new MediaRecorder(media);
      recorder.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      rec.onstop = async () => {
        media.getTracks().forEach(t => t.stop());
        setRecording(false);
        setAudioVolume(0);
        if (!chunks.length) return;
        setBusy(true);

        const totalBytes = chunks.reduce(
          (acc, c) => acc + (c instanceof Blob ? c.size : (c as any).byteLength || 0),
          0
        );

        // Filter out accidental clicks or micro-taps (< 1200 bytes)
        if (totalBytes < 1200) {
          setBusy(false);
          const variant = saySpoken(lang, 'didNotHear', {}, 1);
          addAssistant(variant, variant);
          return;
        }

        try {
          const body = new FormData();
          body.append('audio', new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), 'voice.webm');
          body.append('language', userSelectedLang.current ? lang : 'unknown');

          const abort = new AbortController();
          const timer = setTimeout(() => abort.abort(), 15000);

          try {
            const response = await fetch('/api/stt', { method: 'POST', body, signal: abort.signal });
            clearTimeout(timer);
            if (!response.ok) throw new Error('stt');
            const data = await response.json();
            if (!data.text?.trim()) {
              speechFailure();
              return;
            }
            speechFails.current = 0;
            if (!userSelectedLang.current && data.language) {
              const detected: Language = data.language.startsWith('hi')
                ? 'hi'
                : data.language.startsWith('bn')
                ? 'bn'
                : data.language.startsWith('ta')
                ? 'ta'
                : data.language.startsWith('te')
                ? 'te'
                : 'en';
              setLang(detected);
            }
            await handle(data.text);
          } catch (sttErr) {
            setBusy(false);
            console.warn('Sarvam STT failed, prompting retry:', sttErr);
            const variant = saySpoken(lang, 'didNotHear', {}, 1);
            addAssistant(variant, variant);
          }
        } finally {
          setBusy(false);
          media.getTracks().forEach(t => t.stop());
        }
      };

      rec.start(250);

      const context = new AudioContext();
      const src = context.createMediaStreamSource(media);
      const an = context.createAnalyser();
      audioCtx.current = context;
      src.connect(an);
      const data = new Uint8Array(an.fftSize);

      let hasSpoken = false;
      let silenceMs = 0;
      const recordStart = Date.now();

      const tick = () => {
        if (!recorder.current || recorder.current.state !== 'recording') {
          setAudioVolume(0);
          return;
        }
        an.getByteTimeDomainData(data);
        let sum = 0;
        for (const x of data) sum += (x - 128) ** 2;
        const rms = Math.sqrt(sum / data.length);
        setAudioVolume(Math.min(24, Math.round(rms)));

        if (rms >= 5) {
          hasSpoken = true;
          silenceMs = 0;
        } else {
          silenceMs += 100;
        }

        // Before user speaks, allow 4.0s of hesitation/thinking time
        // Once speech starts, allow 2.2s of natural pause before auto-stopping
        const maxSilence = hasSpoken ? 2200 : 4000;
        const maxDuration = 20000;

        if (silenceMs >= maxSilence || (Date.now() - recordStart) >= maxDuration) {
          if (recorder.current && recorder.current.state === 'recording') {
            recorder.current.stop();
          }
          return;
        }
        setTimeout(tick, 100);
      };

      tick();
    } catch {
      setRecording(false);
      setAudioVolume(0);
      setMicUnavailable(true);
      addAssistant(say(lang, 'sttFallback'), saySpoken(lang, 'sttFallback'));
    }
  };

  const guided = async () => {
    stopPlayback();
    unlockAudio();
    const phrases = [
      'कोलकाता से नई दिल्ली 15 फरवरी को ट्रेन बुक करें',
      'हाँ',
      'बुकिंग खुलने पर मुझे याद दिलाएँ',
      'हाँ',
      'Rajdhani',
      'हाँ',
      'Raktim Das',
      'नहीं',
      'R-A-K-T-I-M D-A-S',
      'हाँ',
      '21',
      'हाँ',
      'पुरुष',
      'हाँ',
      'पुष्टि',
      'क्या मेरी ट्रेन लेट है?'
    ];
    for (const phrase of phrases) {
      await handle(phrase);
      await speechDone.current;
    }
  };

  const reset = () => {
    stopPlayback();
    latestSession.current = undefined;
    if (session) fetch('/api/session/' + encodeURIComponent(session.id), { method: 'DELETE' }).catch(() => {});
    setSession(undefined);
    setMessages([{ role: 'assistant', text: say(lang, 'greeting') }]);
    setOptions([]);
    setAlerts([]);
    setTickets([]);
    localStorage.removeItem('vy-alerts');
    localStorage.removeItem('vy-history');
    setSpell('');
  };

  const exportLogs = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'voiceyatra-turns.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const optionTap = (o: Option) => handle(o.name);

  // Manual language chip selection: changes ALL visible text and speaks greeting instantly
  const chooseLanguage = (v: Language) => {
    stopPlayback();
    unlockAudio();
    userSelectedLang.current = true;
    setLang(v);
    if (latestSession.current) {
      latestSession.current = { ...latestSession.current, language: v };
      setSession(latestSession.current);
    }
    // Update initial greeting message if user is on home screen
    setMessages(prev => {
      if (prev.length <= 1) {
        return [{ role: 'assistant', text: say(v, 'greeting') }];
      }
      return prev;
    });
    speak(saySpoken(v, 'greeting'), v);
  };

  // Determine truthful STT/TTS status
  let sttStatus: 'sarvam' | 'browser' | 'offline' = 'offline';
  if (!offline && !demoMode && !micUnavailable) {
    sttStatus = (sttProvider === 'sarvam' || sttProvider === 'whisper') ? 'sarvam' : 'browser';
  }

  const currentGreeting = say(lang, 'greeting');

  return (
    <main className={dark ? 'app dark' : 'app'}>
      <span className="sr-only">Voice-first travel booking demo</span>

      {/* Header */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Train size={24} />
          </span>
          <div>
            <b>{say(lang, 'brand')}</b>
            <small>{say(lang, 'assistantSub')}</small>
          </div>
        </div>

        <div className="head-actions">
          {/* Status pill reflecting real voice mode with icon and tooltip */}
          <div className="status-pill-wrap">
            <div
              className={`status-pill status-${sttStatus}`}
              tabIndex={0}
              role="status"
              aria-label={
                sttStatus === 'sarvam'
                  ? `${say(lang, 'statusSarvam')}: ${say(lang, 'statusSarvamTip')}`
                  : sttStatus === 'browser'
                  ? `${say(lang, 'statusBrowser')}: ${say(lang, 'statusBrowserTip')}`
                  : `${say(lang, 'statusOffline')}: ${say(lang, 'statusOfflineTip')}`
              }
            >
              {sttStatus === 'sarvam' ? (
                <>
                  <Radio size={16} />
                  <span>{say(lang, 'statusSarvam')}</span>
                </>
              ) : sttStatus === 'browser' ? (
                <>
                  <Globe size={16} />
                  <span>{say(lang, 'statusBrowser')}</span>
                </>
              ) : (
                <>
                  <WifiOff size={16} />
                  <span>{say(lang, 'statusOffline')}</span>
                </>
              )}
            </div>
            <div className="status-tooltip" role="tooltip">
              {sttStatus === 'sarvam'
                ? say(lang, 'statusSarvamTip')
                : sttStatus === 'browser'
                ? say(lang, 'statusBrowserTip')
                : say(lang, 'statusOfflineTip')}
            </div>
          </div>

          {/* Settings button */}
          <button
            className="icon-btn"
            title="Settings: Voice & Speech"
            aria-label="Settings: Voice & Speech"
            onClick={() => {
              setTempVoiceSettings(voiceSettings);
              setShowSettingsModal(true);
              stopPlayback();
            }}
          >
            <Settings size={20} />
          </button>

          {/* Theme toggle */}
          <button
            className="icon-btn"
            title={dark ? say(lang, 'light') : say(lang, 'dark')}
            aria-label={dark ? say(lang, 'light') : say(lang, 'dark')}
            onClick={() => setDark(x => !x)}
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span /> {say(lang, 'heroBadge')}
          </div>
          <h1>{say(lang, 'welcome')}</h1>
          <p>{say(lang, 'valueLine')}</p>
        </div>

        {/* Hero Illustration with dynamic station codes KOAA and NDLS from mockData */}
        <div className="hero-art" aria-hidden="true">
          <div className="sun-disc" />
          <div className="track-line" />
          <Train className="hero-train" size={58} />
          <span className="art-pin pin-a">{kolkataCode}</span>
          <span className="art-pin pin-b">{delhiCode}</span>
        </div>
      </section>

      {/* Toolbar & 4 Language Chips */}
      <div className="toolbar-container">
        {/* Always-visible language chips */}
        <div className="language-bar" role="group" aria-label="Select language">
          {(['hi', 'bn', 'ta', 'te', 'en'] as Language[]).map(lCode => {
            const displayNames: Record<Language, string> = {
              hi: 'हिन्दी',
              bn: 'বাংলা',
              ta: 'தமிழ்',
              te: 'తెలుగు',
              en: 'English'
            };
            const isActive = lang === lCode;
            return (
              <button
                key={lCode}
                className={`language-chip-btn ${isActive ? 'active' : ''}`}
                onClick={() => chooseLanguage(lCode)}
                aria-pressed={isActive}
                aria-label={displayNames[lCode]}
              >
                {displayNames[lCode]}
              </button>
            );
          })}
        </div>

        {/* Controls Bar */}
        <div className="controls-bar">
          {/* Labeled Tickets button opening booked mock tickets */}
          <button
            className="toolbar-btn tickets-btn"
            onClick={() => setShowTicketsModal(true)}
            aria-label={`${say(lang, 'tickets')}: ${tickets.length}`}
          >
            <Ticket size={16} />
            <span>{say(lang, 'tickets')}</span>
            <span className="count-badge">{tickets.length}</span>
          </button>

          {/* Reset Demo button */}
          <button className="toolbar-btn" onClick={reset} aria-label={say(lang, 'reset')}>
            <RotateCcw size={16} />
            <span>{say(lang, 'reset')}</span>
          </button>

          {/* Export conversation logs */}
          <button
            className="toolbar-btn"
            onClick={exportLogs}
            title={say(lang, 'exportLogs')}
            aria-label={say(lang, 'exportLogs')}
          >
            <Download size={16} />
            <span>{say(lang, 'exportLogs')}</span>
          </button>

          {/* Voice & Speech Settings Button */}
          <button
            className="toolbar-btn voice-settings-btn"
            onClick={() => {
              setTempVoiceSettings(voiceSettings);
              setShowSettingsModal(true);
              stopPlayback();
            }}
            title="Voice & Speech Settings"
            aria-label="Voice & Speech Settings"
          >
            <Settings size={16} />
            <span>Voice: {availableVoices.find(v => v.id === voiceSettings.selectedSpeaker)?.name || voiceSettings.selectedSpeaker} ({voiceSettings.pace}x)</span>
          </button>

          {/* Demo mode toggle */}
          <label className="toggle-label" aria-label={say(lang, 'demoMode')}>
            <input
              type="checkbox"
              checked={demoMode}
              onChange={e => setDemoMode(e.target.checked)}
              aria-label={say(lang, 'demoMode')}
            />
            <span className="toggle-track" />
            <span>{say(lang, 'demoMode')}</span>
          </label>
        </div>
      </div>

      {/* Chat Card Shell */}
      <div className="chat-shell">
        <div className="chat-head">
          <div className="assistant-avatar">
            <Train size={22} />
          </div>
          <div>
            <b>Yatra</b>
            <small>
              <span className="online-dot" /> {offline ? say(lang, 'statusOffline') : say(lang, 'readyWhenYouAre')}
            </small>
          </div>
          <div className="chat-head-right">
            <span className="secure">{say(lang, 'mockDataBadge')}</span>
          </div>
        </div>

        {/* Messages */}
        <div className="messages">
          {messages.map((m, i) => {
            const isGreeting = i === 0 && m.role === 'assistant';
            const displayText = isGreeting && messages.length === 1 ? currentGreeting : m.text;
            return (
              <div key={i} className={`message-row ${m.role === 'user' ? 'user-row' : ''}`}>
                <div
                  className={`bubble ${m.role === 'user' ? 'user-bubble' : 'assistant-bubble'} ${
                    isGreeting ? 'greeting-bubble' : ''
                  }`}
                >
                  {m.role === 'assistant' && <span className="bubble-avatar">Y</span>}
                  <div className="bubble-content">
                    {m.letters && (
                      <div className="spell-letters">
                        {m.letters.split(' ').map((ch, j) => (
                          <span key={j} style={{ animationDelay: `${j * 70}ms` }}>
                            {ch}
                          </span>
                        ))}
                      </div>
                    )}
                    <p>{displayText}</p>
                    {m.role === 'assistant' && (
                      <button
                        className="replay"
                        onClick={() => {
                          unlockAudio();
                          if (isGreeting) {
                            speak(saySpoken(lang, 'greeting'), lang);
                          } else {
                            speak(m.spokenText || m.text, latestSession.current?.language ?? lang, m.audioBase64, m.streamUrl);
                          }
                        }}
                        aria-label={say(lang, 'replay')}
                      >
                        <Volume2 size={18} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {busy && (
            <div className="typing">
              <span />
              <span />
              <span /> {say(lang, 'micThinking')}
            </div>
          )}
          <div ref={bottom} />
        </div>

        {/* Options Panel */}
        {options.length > 0 && (
          <div className="options-panel">
            <div className="panel-title">
              {say(lang, 'options')}
              <span className="demo-badge">{say(lang, 'mockDataBadge')}</span>
            </div>
            {session?.trip.source && session.trip.destination && (
              <div className="route-script">
                <MapPin size={16} />
                <span>
                  {session.trip.source} <b>{stationScript(session.trip.source, lang)}</b>
                </span>
                <i>→</i>
                <span>
                  {session.trip.destination} <b>{stationScript(session.trip.destination, lang)}</b>
                </span>
              </div>
            )}
            <div className="option-list">
              {options.map((o, i) => (
                <button className="option-card" key={o.name} onClick={() => optionTap(o)}>
                  <span className="option-number">{i + 1}</span>
                  <span className="option-info">
                    <b>{o.name}</b>
                    <small>
                      {o.departure} · {o.class || 'Flight'} ·{' '}
                      {o.seats ? `${o.seats} seats` : o.waitlist ? `Waitlist ${o.waitlist}` : 'Available'}
                    </small>
                  </span>
                  <span className="option-price">₹{o.fare.toLocaleString('en-IN')}</span>
                  <ChevronRight size={18} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ready to Book Card */}
        {session?.state === 'S6' && (
          <div className="confirm-card">
            <span className="demo-badge">{say(lang, 'mockDataBadge')}</span>
            <h3>{say(lang, 'readyToBook')}</h3>
            <p>
              {session.trip.source} → {session.trip.destination} · {session.trip.date}
            </p>
            <p>
              {session.trip.train} · {session.trip.class} · ₹{session.trip.fare}
            </p>
            <p>
              {session.trip.passengerName} · {session.trip.age} years
            </p>
            <button className="confirm-button" onClick={() => handle('confirm')}>
              <Check size={20} />
              {say(lang, 'confirm')}
            </button>
          </div>
        )}

        {/* Ticket Card */}
        {session?.state === 'S7' && (
          <div className="ticket-card">
            <span className="demo-badge">{say(lang, 'mockDataBadge')}</span>
            <div className="ticket-title">
              <span className="ticket-check">
                <Check size={22} />
              </span>
              <div>
                <h3>{say(lang, 'journeyBooked')}</h3>
                <small>
                  {say(lang, 'mockConfirmation')} · {session.trip.train}
                </small>
              </div>
            </div>
            <div className="pnr-label">{say(lang, 'yourPnr')}</div>
            <div className="pnr">{session.trip.pnr}</div>
            <div className="ticket-actions">
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(session.trip.pnr || '');
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                <Copy size={16} />
                {copied ? say(lang, 'copied') : say(lang, 'copy')}
              </button>
              <button
                onClick={() =>
                  navigator.share?.({
                    title: 'VoiceYatra ticket',
                    text: `PNR ${session.trip.pnr}`
                  })
                }
              >
                <Share2 size={16} />
                {say(lang, 'share')}
              </button>
            </div>
          </div>
        )}

        {/* Alerts Card */}
        {alerts.length > 0 && (
          <div className="alerts-card">
            <div className="panel-title">
              {say(lang, 'alerts')}
              <span className="count-badge">{alerts.length}</span>
            </div>
            {alerts.map(a => (
              <div className="alert-line" key={a.id}>
                <span className="alert-icon">◷</span>
                <span>
                  <b>{a.route}</b>
                  <small>
                    {say(lang, 'bookingOpens')} · {a.date}
                  </small>
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Composer: Hero Mic + Waveform Centered + Single State Label + Try Saying Chips */}
        <div className="composer">
          {stream && <div className="stream-text">{stream}</div>}

          {/* Hero Mic with breathing idle pulse, expanding rings, rotating arc, gentle ripple */}
          <div className="mic-hero-container">
            <button
              className={`mic-hero-btn ${
                recording ? 'recording' : busy ? 'thinking' : speaking ? 'speaking' : 'idle'
              }`}
              onClick={start}
              disabled={busy}
              aria-label={
                recording
                  ? say(lang, 'micListening')
                  : busy
                  ? say(lang, 'micThinking')
                  : speaking
                  ? say(lang, 'micSpeaking')
                  : say(lang, 'micTapToSpeak')
              }
            >
              {busy ? (
                <LoaderCircle className="spin" size={40} />
              ) : recording ? (
                <Square size={36} fill="currentColor" />
              ) : speaking ? (
                <Volume2 size={40} />
              ) : (
                <Mic size={40} />
              )}
            </button>

            {/* Waveform directly and centered beneath mic, audio reactive */}
            <div
              className={`waveform-container ${recording ? 'active' : speaking ? 'speaking' : ''}`}
              aria-hidden="true"
            >
              {Array.from({ length: 15 }, (_, i) => {
                const baseHeight = recording
                  ? Math.max(8, Math.min(32, audioVolume * 1.5 + Math.abs(Math.sin(i * 0.7)) * 12))
                  : speaking
                  ? 8 + Math.abs(Math.sin(i * 0.8)) * 10
                  : 8;
                return (
                  <i
                    key={i}
                    className="waveform-bar"
                    style={{ '--bar-height': `${baseHeight}px` } as React.CSSProperties}
                  />
                );
              })}
            </div>

            {/* Single occurrence of state label under the mic */}
            <div className="mic-state-label">
              {recording
                ? say(lang, 'micListening')
                : busy
                ? say(lang, 'micThinking')
                : speaking
                ? say(lang, 'micSpeaking')
                : say(lang, 'micTapToSpeak')}
            </div>
          </div>

          {/* "Try saying" 3 example chips in active language */}
          <div className="try-saying-section">
            <span className="try-saying-title">{say(lang, 'trySaying')}:</span>
            <div className="try-saying-chips">
              {examplePhrases[lang].map((phrase, idx) => (
                <button
                  key={idx}
                  className="phrase-chip"
                  onClick={() => handle(phrase)}
                  aria-label={`Try saying: ${phrase}`}
                >
                  💬 {phrase}
                </button>
              ))}
            </div>
          </div>

          {/* Guided Demo as a separate, clearly labeled button */}
          <div className="guided-btn-container">
            <button className="guided-btn" onClick={guided} aria-label={say(lang, 'guided')}>
              ✨ {say(lang, 'guided')}
            </button>
          </div>

          {/* Keyboard typing fallback */}
          {(demoMode || micUnavailable || !('MediaRecorder' in window)) && (
            <div className="type-fallback">
              <Keyboard size={18} />
              <input
                value={typed}
                onChange={e => setTyped(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    handle(typed);
                    setTyped('');
                  }
                }}
                placeholder={say(lang, 'type')}
                aria-label={say(lang, 'type')}
              />
              <button
                onClick={() => {
                  handle(typed);
                  setTyped('');
                }}
              >
                {say(lang, 'send')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Booked Tickets Modal */}
      {showTicketsModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowTicketsModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tickets-modal-title"
        >
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="tickets-modal-title">
                {say(lang, 'ticketsModalTitle')} ({tickets.length})
              </h2>
              <button
                className="modal-close-btn"
                onClick={() => setShowTicketsModal(false)}
                aria-label={say(lang, 'close')}
              >
                ✕ {say(lang, 'close')}
              </button>
            </div>
            {tickets.length === 0 ? (
              <div className="empty-tickets">{say(lang, 'noTickets')}</div>
            ) : (
              tickets.map((t, idx) => (
                <div key={idx} className="ticket-item">
                  <b>
                    {t.train || 'Train'} · PNR: {t.pnr}
                  </b>
                  <p>
                    {t.source} → {t.destination} · {t.date}
                  </p>
                  {t.passengerName && <p>{t.passengerName}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Voice & Speech Settings Modal (Section 4) */}
      {showSettingsModal && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (previewAudioRef.current) {
              previewAudioRef.current.pause();
              previewAudioRef.current = null;
              setPreviewingSpeaker(null);
            }
            setShowSettingsModal(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
        >
          <div className="modal-content settings-modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 id="settings-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Settings size={22} />
                  Voice &amp; Speech Settings
                </h2>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Sarvam AI Bulbul TTS (Model: <span className="voice-badge-id">{voiceSettings.model}</span>)
                </div>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => {
                  if (previewAudioRef.current) {
                    previewAudioRef.current.pause();
                    previewAudioRef.current = null;
                    setPreviewingSpeaker(null);
                  }
                  setShowSettingsModal(false);
                }}
                aria-label={say(lang, 'close')}
              >
                ✕ {say(lang, 'close')}
              </button>
            </div>

            <div className="settings-body">
              {/* Section 1: AI Voice Selection */}
              <div className="settings-section-title">
                <Volume2 size={16} /> AI Voice Persona
              </div>
              <p className="settings-desc">
                Select an authentic Indian voice persona from Sarvam AI. The chosen voice remains locked across greetings, booking questions, confirmations, and language switches.
              </p>

              {/* Gender filter */}
              <div className="voice-filter-bar" role="tablist" aria-label="Filter voices">
                {(['all', 'female', 'male'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    className={`voice-filter-chip ${voiceFilter === f ? 'active' : ''}`}
                    onClick={() => setVoiceFilter(f)}
                    role="tab"
                    aria-selected={voiceFilter === f}
                  >
                    {f === 'all' ? 'All Voices' : f === 'female' ? 'Female Voices' : 'Male Voices'}
                  </button>
                ))}
              </div>

              {/* Voice Cards Grid */}
              <div className="voice-grid">
                {availableVoices
                  .filter(v => voiceFilter === 'all' || v.gender === voiceFilter)
                  .map(v => {
                    const isSelected = tempVoiceSettings.selectedSpeaker === v.id;
                    const isPreviewing = previewingSpeaker === v.id;
                    return (
                      <div
                        key={v.id}
                        className={`voice-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => setTempVoiceSettings(s => ({ ...s, selectedSpeaker: v.id }))}
                        role="radio"
                        aria-checked={isSelected}
                        tabIndex={0}
                      >
                        <div className="voice-card-header">
                          <div className="voice-name-wrap">
                            <div className="voice-radio" />
                            <div>
                              <span className="voice-title">{v.name}</span>
                              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '6px' }}>
                                ({v.gender})
                              </span>
                            </div>
                          </div>
                          <span className="voice-badge-id">ID: {v.id}</span>
                        </div>

                        <div className="voice-style">{v.style}</div>

                        <div className="voice-meta-row">
                          <span style={{ fontSize: '11px', color: 'var(--accent-amber)', fontWeight: 600 }}>
                            {v.languages.length} Indian Languages
                          </span>
                          <button
                            type="button"
                            className={`voice-preview-btn ${isPreviewing ? 'playing' : ''}`}
                            onClick={e => {
                              e.stopPropagation();
                              playVoicePreview(v.id, tempVoiceSettings.pace);
                            }}
                            title={`Preview ${v.name}'s voice`}
                            aria-label={`Preview ${v.name}'s voice`}
                          >
                            {isPreviewing ? (
                              <>
                                <Square size={12} fill="currentColor" /> Stop
                              </>
                            ) : (
                              <>
                                <Play size={12} fill="currentColor" /> Preview
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* Section 2: Speaking Speed */}
              <div className="speed-control-wrap">
                <div className="settings-section-title" style={{ marginBottom: '4px' }}>
                  Speaking Speed
                </div>
                <p className="settings-desc" style={{ marginBottom: '10px' }}>
                  Adjust speech pace for Sarvam neural audio synthesis.
                </p>
                <div className="speed-buttons" role="group" aria-label="Select speaking speed">
                  {[
                    { label: 'Slow (0.85x)', value: 0.85 },
                    { label: 'Normal (1.0x)', value: 1.0 },
                    { label: 'Fast (1.15x)', value: 1.15 }
                  ].map(sp => (
                    <button
                      key={sp.value}
                      type="button"
                      className={`speed-btn ${tempVoiceSettings.pace === sp.value ? 'active' : ''}`}
                      onClick={() => setTempVoiceSettings(s => ({ ...s, pace: sp.value }))}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="settings-actions">
              {settingsSavedToast && (
                <span style={{ color: 'var(--accent-green)', fontWeight: 700, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Check size={16} /> Saved!
                </span>
              )}
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => {
                  if (previewAudioRef.current) {
                    previewAudioRef.current.pause();
                    previewAudioRef.current = null;
                    setPreviewingSpeaker(null);
                  }
                  setShowSettingsModal(false);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-apply-voice"
                onClick={saveVoiceSettings}
              >
                <Check size={16} /> Save &amp; Apply Voice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="footer">
        <span>
          <WifiOff size={16} /> {say(lang, 'footerSimulated')}
        </span>
        <span>
          {say(lang, 'footerMadeFor')} <span className="footer-spark">✦</span>
        </span>
      </footer>
    </main>
  );
}
