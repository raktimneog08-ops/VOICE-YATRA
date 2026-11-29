import { uiPrompts } from './uiPrompts';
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
  Play,
  Monitor,
  HelpCircle,
  Bot,
  AlertCircle
} from 'lucide-react';
import type { Language, Message, Option, Session, VoiceMetadata, VoiceSettings } from './types';
import { say, saySpoken, examplePhrases, locale } from '../../server/src/prompts';
import { AccountGate, Checkout, History } from './Checkout';
import { stationDisplayName, stationName, stations } from '../../server/src/mockData';
import { logVoiceClip } from './voice/clipLog';
import { PlaybackQueue } from './voice/playbackQueue';
import { findBrowserVoice } from './voice/browserVoice';
import { bookingLabels } from './bookingLabels';
import { enabledLanguageCodes, languageConfig } from './languages.config';
import { cachePromptAudio, findPromptAudio, getCachedPromptAudio, loadPromptAudioManifest } from './voice/promptAudioCache';
import { shouldAutoOpenMic, type MicPolicy } from './voice/autoMic';

const kolkataStation = stations.find(s => s.name === 'Kolkata');
const delhiStation = stations.find(s => s.name === 'New Delhi');
const kolkataCode = kolkataStation?.code || 'KOAA';
const delhiCode = delhiStation?.code || 'NDLS';

type ApiResult = {
  session: Session;
  reply: string;
  spokenReply?: string;
  audioBase64?: string;
  audioCached?: boolean;
  audioProvider?: 'sarvam' | 'browser';
  audioSpeaker?: string;
  audioFallbackReason?: string;
  streamUrl?: string;
  agentMode?: string;
  telemetry?: { interpreter: 'gemini' | 'local'; latencyMs: number; schemaValidated: boolean; repairRetry: boolean; fallbackReason: string | null; extractedSlots?: Record<string, unknown>; model?: string; quotaLimit?: boolean; quotaError?: number; circuitOpenUntil?: number; callCapReached?: boolean; retryCount?: number };
  action: string;
  expectsUserResponse?: boolean;
  micPolicy?: MicPolicy;
  options?: Option[];
  recoveryChoices?: { label: string; utterance: string }[];
  dateAvailability?: { date: string; available: boolean; optionCount: number; cheapestFare?: number; earliestDeparture?: string; seats?: number; seatStatus: 'AVAILABLE' | 'LOW_STOCK' | 'NO_SERVICE'; class?: string }[];
  alert?: { id: string; createdAt: string };
  debug?: Record<string, unknown>;
  fallback?: boolean;
};
type BuildInfo = { version: string; commit: string; builtAt: string; buildId?: string; mode?: string };
type TestRouteConfig = { id: string; from: string; fromCode: string; to: string; toCode: string };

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
  return stationDisplayName(name, language);
};

function base64ToBlobUrl(base64: string, mime = 'audio/mp3'): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

export default function App(){ return <AccountGate><Assistant/></AccountGate>; }
function Assistant() {
  const [lang, setLang] = useState<Language>(() => {
    const stored = localStorage.getItem('vy-language');
    return stored && enabledLanguageCodes.includes(stored as Language) ? stored as Language : 'en';
  });
  const [session, setSession] = useState<Session>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [recoveryChoices, setRecoveryChoices] = useState<{ label: string; utterance: string }[]>([]);
  const [dateAvailability, setDateAvailability] = useState<NonNullable<ApiResult['dateAvailability']>>([]);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0);
  const [developerMode, setDeveloperMode] = useState(() => new URLSearchParams(location.search).get('dev') === '1');
  useEffect(() => {
    const toggle = (event: KeyboardEvent) => { if (event.ctrlKey && event.shiftKey && event.code === 'KeyD') { event.preventDefault(); setDeveloperMode(value => !value); } };
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, []);
  const ui = uiPrompts[lang === 'te' ? 'en' : lang];
  const [dark, setDark] = useState(false);
  const [presenterMode, setPresenterMode] = useState(() => localStorage.getItem('vy-presenter-mode') === 'true');
  const [showHowWorks, setShowHowWorks] = useState(false);
  const [interpreter, setInterpreter] = useState('local');
  const [voiceFallback, setVoiceFallback] = useState<string | null>(null);
  const [buildInfo, setBuildInfo] = useState<BuildInfo>();
  const [newVersionAvailable, setNewVersionAvailable] = useState(false);
  const serviceWorkerRegistration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const reloadAfterWorkerActivation = useRef(false);

  const [offline, setOffline] = useState(false);
  const [sttProvider, setSttProvider] = useState<'sarvam' | 'web-speech'>('sarvam');
  const [ttsProvider, setTtsProvider] = useState<'sarvam' | 'browser'>('sarvam');
  const [micUnavailable, setMicUnavailable] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [testRoutes, setTestRoutes] = useState<TestRouteConfig[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [autoMicEnabled, setAutoMicEnabled] = useState<boolean>(() => localStorage.getItem('vy-auto-mic') !== 'false');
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
  const browserVoicesByLanguage = useRef<Partial<Record<Language, SpeechSynthesisVoice>>>({});
  const [previewingSpeaker, setPreviewingSpeaker] = useState<string | null>(null);
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'female' | 'male'>('all');
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);

  const mainRef = useRef<HTMLElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const recorder = useRef<MediaRecorder>();
  const streamRef = useRef<MediaStream>();
  const silence = useRef(0);
  const audioCtx = useRef<AudioContext>();
  const recognition = useRef<any>();
  const latestSession = useRef<Session>();
  const turnInFlight = useRef(false);
  const micTurnTokenRef = useRef(0);
  const autoMicTimerRef = useRef<number | undefined>();
  const permissionDeniedNotified = useRef(false);
  const routeParamApplied = useRef(false);
  const cancelPendingAutoMic = useCallback(() => {
    micTurnTokenRef.current += 1;
    if (autoMicTimerRef.current !== undefined) {
      window.clearTimeout(autoMicTimerRef.current);
      autoMicTimerRef.current = undefined;
    }
  }, []);
  useEffect(() => () => cancelPendingAutoMic(), [cancelPendingAutoMic]);
  async function restore(id:string){
    const response=await fetch('/api/sessions/'+encodeURIComponent(id));
    if(!response.ok)return;
    const {session: saved}=await response.json();
    latestSession.current=saved;setSession(saved);setLang(saved.language);
    setMessages([{role:'assistant',text:saved.lastReply}]);
    sessionStorage.setItem('vy-current',id);
  }
  useEffect(()=>{const id=sessionStorage.getItem('vy-current');if(id)void restore(id).catch(()=>{});},[]);

  const speechFails = useRef(0);
  const speechDone = useRef<Promise<void>>(Promise.resolve());
  const currentAudioDone = useRef<Promise<void>>(Promise.resolve());
  const finishSpeechRef = useRef<() => void>(() => {});
  const playbackQueueRef = useRef(new PlaybackQueue());
  const userSelectedLang = useRef(false);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const finishPreviewRef = useRef<() => void>(() => {});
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
    const panel = mainRef.current;
    if (!panel) return;
    const frame = requestAnimationFrame(() => {
      const behavior: ScrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
      panel.scrollTo({ top: panel.scrollHeight, behavior });
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, busy, session?.state, options.length, dateAvailability.length, recoveryChoices.length, alerts.length, voiceError]);

  useEffect(() => {
    fetch('/api/settings/voice')
      .then(response => {
        if (!response.ok) throw new Error('Voice settings unavailable');
        return response.json();
      })
      .then((settings: VoiceSettings) => {
        setVoiceSettings(settings);
        localStorage.setItem('vy-voice-settings', JSON.stringify(settings));
      })
      .catch(() => {});

    fetch('/api/config')
      .then(r => r.json())
      .then(c => {
        setOffline(Boolean(c.offlineDemoMode));
        if (c.sttProvider) setSttProvider(c.sttProvider);
        if (c.ttsProvider) setTtsProvider(c.ttsProvider);
        if (Array.isArray(c.testRoutes)) {
          setTestRoutes(c.testRoutes);
          if (!routeParamApplied.current) {
            routeParamApplied.current = true;
            const qp = new URLSearchParams(window.location.search).get('routeId');
            const matched = qp ? c.testRoutes.find((r: TestRouteConfig) => r.id.toLowerCase() === qp.toLowerCase()) : undefined;
            if (matched) setSelectedRouteId(matched.id);
          }
        }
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

    void loadPromptAudioManifest();
  }, []);

  useEffect(() => {
    fetch('/api/version', { cache: 'no-store' }).then(response => response.ok ? response.json() : undefined)
      .then((info: BuildInfo | undefined) => { if (info) setBuildInfo(info); }).catch(() => {});
    if (!('serviceWorker' in navigator)) return;
    let disposed = false;
    const onControllerChange = () => {
      if (reloadAfterWorkerActivation.current) window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker.register('/service-worker.js').then(registration => {
      if (disposed) return;
      serviceWorkerRegistration.current = registration;
      const offerWaitingUpdate = () => {
        if (registration.waiting && navigator.serviceWorker.controller) setNewVersionAvailable(true);
      };
      offerWaitingUpdate();
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) setNewVersionAvailable(true);
        });
      });
      void registration.update().catch(() => {});
    }).catch(() => {});
    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const activateAvailableUpdate = () => {
    const waiting = serviceWorkerRegistration.current?.waiting;
    if (!waiting) { window.location.reload(); return; }
    reloadAfterWorkerActivation.current = true;
    waiting.postMessage({ type: 'SKIP_WAITING' });
  };

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const chooseVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return;
      for (const language of enabledLanguageCodes) {
        if (browserVoicesByLanguage.current[language]) continue;
        // Never pin a mismatched English voice for an Indian language. Chrome
        // often populates its native voices asynchronously; voiceschanged can
        // fill this slot later when a matching voice becomes available.
        const match = findBrowserVoice(voices, locale[language] || 'en-IN');
        if (match) browserVoicesByLanguage.current[language] = match;
      }
    };
    chooseVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', chooseVoices);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', chooseVoices);
  }, []);

  // One cancellation path serves queued replies, previews and browser speech.
  const cancelActiveClip = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
      finishPreviewRef.current();
      setPreviewingSpeaker(null);
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    finishSpeechRef.current();
    setSpeaking(false);
  }, []);

  // Barge-in clears pending replies and cancels whichever provider owns playback.
  const stopPlayback = useCallback(() => {
    playbackQueueRef.current.bargeIn();
    cancelActiveClip();
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
      setPreviewingSpeaker(null);
    }
  }, [cancelActiveClip]);

  const clearCacheAndReload = async () => {
    stopPlayback();
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map(name => caches.delete(name)));
    }
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map(registration => registration.unregister()));
    }
    window.location.replace(`${window.location.pathname}?cacheReset=${Date.now()}`);
  };

  // Play short preview sample using actual Sarvam TTS API
  const playVoicePreview = useCallback(
    async (speakerId: string, customPace?: number) => {
      setPreviewingSpeaker(speakerId);
      unlockAudio();

      const activeLang = latestSession.current?.language ?? lang;
      const paceVal = customPace ?? tempVoiceSettings.pace ?? 1.0;
      const previewUrl = `/api/tts/preview?speaker=${encodeURIComponent(speakerId)}&language=${activeLang}&pace=${paceVal}`;

      try {
        await playbackQueueRef.current.enqueue({
          play: () => new Promise<void>(resolve => {
            const audio = new Audio(previewUrl);
            previewAudioRef.current = audio;
            const done = () => {
              setPreviewingSpeaker(null);
              previewAudioRef.current = null;
              finishPreviewRef.current = () => {};
              resolve();
            };
            finishPreviewRef.current = done;
            audio.onended = done;
            audio.onerror = done;
            audio.play().catch(done);
          }),
          stop: () => {
            previewAudioRef.current?.pause();
            if (previewAudioRef.current) previewAudioRef.current.currentTime = 0;
            previewAudioRef.current = null;
            finishPreviewRef.current();
            setPreviewingSpeaker(null);
          }
        });
      } catch (err) {
        console.warn('Voice preview playback failed:', err);
        setPreviewingSpeaker(null);
        previewAudioRef.current = null;
      }
    },
    [lang, tempVoiceSettings.pace, unlockAudio]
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
      streamUrl?: string,
      audioCached?: boolean,
      audioProvider?: 'sarvam' | 'browser',
      audioSpeaker?: string,
      audioFallbackReason?: string
    ) => {
      let aborted = false;
      let requestAbort: AbortController | undefined;
      let requestTimeout: number | undefined;
      const play = async () => {
      setSpeaking(true);
      const clipStartedAt = performance.now();
      const recordClip = (entry: Omit<Parameters<typeof logVoiceClip>[0], 'model' | 'durationMs'> & Partial<Pick<Parameters<typeof logVoiceClip>[0], 'model' | 'durationMs'>>) =>
        logVoiceClip({ ...entry, model: entry.model ?? (entry.provider === 'browser' ? 'Web Speech Synthesis' : voiceSettings.model), durationMs: entry.durationMs ?? Math.round(performance.now() - clipStartedAt) });
      let fallbackReason = audioFallbackReason || (offline ? 'offline mode' : ttsProvider !== 'sarvam' ? 'browser provider selected' : 'no server audio supplied');
      const cachedPrompt = (!navigator.onLine || offline)
        ? findPromptAudio(await loadPromptAudioManifest(), text, language, {
            model: voiceSettings.model, speaker: voiceSettings.selectedSpeaker, pace: voiceSettings.pace
          })
        : undefined;

      // 0. Replay a previously heard scripted line from local Cache Storage when offline.
      if ((!navigator.onLine || offline) && cachedPrompt) {
        const objectUrl = await getCachedPromptAudio(cachedPrompt).catch(() => undefined);
        if (objectUrl) {
          const audio = persistentAudioRef.current || new Audio();
          persistentAudioRef.current = audio;
          currentAudioRef.current = audio;
          audio.src = objectUrl;
          currentAudioDone.current = new Promise(resolve => {
            const cleanup = () => { URL.revokeObjectURL(objectUrl); setSpeaking(false); currentAudioRef.current = null; resolve(); };
            finishSpeechRef.current = cleanup; audio.onended = cleanup; audio.onerror = cleanup;
            window.setTimeout(cleanup, 12000);
          });
          try {
            await audio.play(); await currentAudioDone.current;
            setVoiceFallback(null);
            recordClip({provider:'sarvam',speaker:cachedPrompt.speaker,model:cachedPrompt.model,language,languageCode:locale[language],pace:cachedPrompt.pace,cached:true,fallbackReason:null});
            return;
          } catch {
            fallbackReason = 'local prompt cache playback failed';
            URL.revokeObjectURL(objectUrl);
          }
        }
      }

      // 1. If audio base64 is already supplied (e.g. from /api/turn), play it immediately via Blob URL
      if (preAudioBase64 && preAudioBase64.length > 100) {
        try {
          const blobUrl = base64ToBlobUrl(preAudioBase64, 'audio/mp3');
          const audio = persistentAudioRef.current || new Audio();
          persistentAudioRef.current = audio;
          currentAudioRef.current = audio;
          audio.src = blobUrl;
          let playbackError = false;
          let watchdog = 0;
          currentAudioDone.current = new Promise(resolve => {
            const cleanup = () => {
              window.clearTimeout(watchdog);
              URL.revokeObjectURL(blobUrl);
              setSpeaking(false);
              currentAudioRef.current = null;
              resolve();
            };
            finishSpeechRef.current = cleanup;
            audio.onended = cleanup;
            audio.onerror = () => { playbackError = true; cleanup(); };
            watchdog = window.setTimeout(() => { playbackError = true; cleanup(); }, 12000);
          });
          await audio.play();
          if (audioProvider === 'sarvam') setVoiceFallback(null);
          await currentAudioDone.current;
          void loadPromptAudioManifest().then(manifest => {
            const clip=findPromptAudio(manifest,text,language,{model:voiceSettings.model,speaker:voiceSettings.selectedSpeaker,pace:voiceSettings.pace});
            if(clip) return cachePromptAudio(clip,preAudioBase64);
          }).catch(() => {});
          recordClip({ provider: audioProvider || 'sarvam', speaker: audioSpeaker || voiceSettings.selectedSpeaker, language, languageCode: locale[language], pace: voiceSettings.pace, cached: audioCached ?? false, fallbackReason: null });
          if (aborted) return;
          if (playbackError) throw new Error('server audio playback failed');
          return;
        } catch (err) {
          fallbackReason = `server audio playback failed: ${err instanceof Error ? err.message : 'unknown error'}`;
          recordClip({ provider: audioProvider || 'sarvam', speaker: audioSpeaker || voiceSettings.selectedSpeaker, language, languageCode: locale[language], pace: voiceSettings.pace, cached: audioCached ?? false, fallbackReason });
          console.warn('Direct preAudioBase64 playback failed, falling back:', err);
        }
      }
      if (aborted) return;

      // 2. Direct Sarvam streaming audio (zero base64 decoding, chunked MP3 streaming)
      if (audioProvider !== 'browser' && !audioFallbackReason && !offline && ttsProvider === 'sarvam') {
        const audioSrc =
          streamUrl ||
          `/api/tts/stream?text=${encodeURIComponent(text)}&language=${language}&speaker=${encodeURIComponent(voiceSettings.selectedSpeaker)}&pace=${voiceSettings.pace}`;
        try {
          const audio = persistentAudioRef.current || new Audio();
          persistentAudioRef.current = audio;
          currentAudioRef.current = audio;
          audio.src = audioSrc;
          let playbackError = false;
          let watchdog = 0;
          currentAudioDone.current = new Promise(resolve => {
            const cleanup = () => {
              window.clearTimeout(watchdog);
              setSpeaking(false);
              currentAudioRef.current = null;
              resolve();
            };
            finishSpeechRef.current = cleanup;
            audio.onended = cleanup;
            audio.onerror = () => { playbackError = true; cleanup(); };
            watchdog = window.setTimeout(() => { playbackError = true; cleanup(); }, 12000);
          });
          await audio.play();
          setVoiceFallback(null);
          await currentAudioDone.current;
          recordClip({ provider: 'sarvam', speaker: audioSpeaker || voiceSettings.selectedSpeaker, language, languageCode: locale[language], pace: voiceSettings.pace, cached: Boolean(audioCached), fallbackReason: null });
          if (aborted) return;
          if (playbackError) throw new Error('Sarvam stream playback failed');
          return;
        } catch (err) {
          fallbackReason = `Sarvam stream playback failed: ${err instanceof Error ? err.message : 'unknown error'}`;
          recordClip({ provider: 'sarvam', speaker: audioSpeaker || voiceSettings.selectedSpeaker, language, languageCode: locale[language], pace: voiceSettings.pace, cached: Boolean(audioCached), fallbackReason });
          console.warn('Direct stream playback failed, falling back:', err);
        }
      }
      if (aborted) return;

      // 3. Try fetching from Sarvam TTS via /api/tts
      if (audioProvider !== 'browser' && !audioFallbackReason && !offline && ttsProvider === 'sarvam') {
        try {
          requestAbort = new AbortController();
          requestTimeout = window.setTimeout(() => requestAbort?.abort(), 8000);
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, language }),
            signal: requestAbort.signal
          });
          if (requestTimeout) window.clearTimeout(requestTimeout);
          if (aborted) return;
          if (res.ok) {
            const data = await res.json();
            if (aborted) return;
            if (data.audioBase64 && data.audioBase64.length > 100) {
              const blobUrl = base64ToBlobUrl(data.audioBase64, `audio/${data.format || 'mp3'}`);
              const audio = persistentAudioRef.current || new Audio();
              persistentAudioRef.current = audio;
              currentAudioRef.current = audio;
              audio.src = blobUrl;
              let playbackError = false;
              let watchdog = 0;
              currentAudioDone.current = new Promise(resolve => {
                const cleanup = () => {
                  window.clearTimeout(watchdog);
                  URL.revokeObjectURL(blobUrl);
                  setSpeaking(false);
                  currentAudioRef.current = null;
                  resolve();
                };
                finishSpeechRef.current = cleanup;
                audio.onended = cleanup;
                audio.onerror = () => { playbackError = true; cleanup(); };
                watchdog = window.setTimeout(() => { playbackError = true; cleanup(); }, 12000);
              });
              await audio.play();
              if (data.provider === 'sarvam') setVoiceFallback(null);
              await currentAudioDone.current;
              recordClip({ provider: data.provider === 'sarvam' ? 'sarvam' : 'browser', speaker: data.speaker || voiceSettings.selectedSpeaker, model: data.model || voiceSettings.model, language, languageCode: locale[language], pace: voiceSettings.pace, cached: Boolean(data.cached), fallbackReason: null });
              if (aborted) return;
              if (playbackError) throw new Error('Sarvam clip playback failed');
              return;
            }
            fallbackReason = 'Sarvam TTS returned no audio';
          } else {
            fallbackReason = `Sarvam TTS HTTP ${res.status}`;
          }
        } catch (err) {
          if (requestTimeout) window.clearTimeout(requestTimeout);
          if (aborted) return;
          fallbackReason = `Sarvam TTS request failed: ${err instanceof Error ? err.message : 'network or timeout'}`;
          recordClip({ provider: 'sarvam', speaker: voiceSettings.selectedSpeaker, language, languageCode: locale[language], pace: voiceSettings.pace, cached: false, fallbackReason });
          console.warn('Sarvam /api/tts fetch failed, falling back to WebSpeech:', err);
        }
      }

      // 4. Fallback to browser SpeechSynthesis
      setVoiceFallback(fallbackReason);
      if (!('speechSynthesis' in window)) {
        recordClip({ provider: 'browser', speaker: 'unavailable', language, languageCode: locale[language], pace: voiceSettings.pace, cached: false, fallbackReason: `${fallbackReason}; speech synthesis unavailable` });
        setSpeaking(false);
        currentAudioDone.current = Promise.resolve();
        return;
      }

      currentAudioDone.current = new Promise(resolve => {
        const u = new SpeechSynthesisUtterance(text);
        const browserVoice = browserVoicesByLanguage.current[language];
        const browserFallbackReason = browserVoice && browserVoice.lang.toLowerCase().startsWith((locale[language] || 'en-IN').slice(0, 2).toLowerCase())
          ? fallbackReason
          : `${fallbackReason}; no matching browser voice for ${locale[language] || language}`;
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
        if (browserVoice) u.voice = browserVoice;
        timer = window.setTimeout(done, 7000);
        finishSpeechRef.current = done;
        u.onend = () => { done(); recordClip({ provider: 'browser', speaker: browserVoice?.name || 'browser-default', language, languageCode: locale[language], pace: voiceSettings.pace, cached: false, fallbackReason: browserFallbackReason }); };
        u.onerror = () => { done(); recordClip({ provider: 'browser', speaker: browserVoice?.name || 'browser-default', language, languageCode: locale[language], pace: voiceSettings.pace, cached: false, fallbackReason: browserFallbackReason }); };
        window.speechSynthesis.speak(u);
      });
      await currentAudioDone.current;
      };
      const queuedPlayback = playbackQueueRef.current.enqueue({ play, stop: () => {
        aborted = true;
        requestAbort?.abort();
        if (requestTimeout) window.clearTimeout(requestTimeout);
        cancelActiveClip();
      } });
      speechDone.current = queuedPlayback;
      await queuedPlayback;
    },
    [lang, offline, ttsProvider, cancelActiveClip, voiceSettings.selectedSpeaker, voiceSettings.model, voiceSettings.pace]
  );

  const addAssistant = useCallback(
    (text: string, spokenText?: string, audioBase64?: string, letters?: string, streamUrl?: string, audioCached?: boolean, audioProvider?: 'sarvam' | 'browser', audioSpeaker?: string, audioFallbackReason?: string) => {
      setMessages(m => [
        ...m,
        { role: 'assistant', text, letters, animated: !!letters, spokenText, audioBase64, audioCached, audioProvider, audioSpeaker, audioFallbackReason, streamUrl }
      ]);
      if (letters) setSpell(letters);
      speak(spokenText || text, latestSession.current?.language ?? lang, audioBase64, streamUrl, audioCached, audioProvider, audioSpeaker, audioFallbackReason);
    },
    [lang, speak]
  );

  // Warm error handling: rotate 2-3 apologetic variants in user's language without killing Sarvam
  const speechFailure = useCallback((message = 'Voice input failed, please try again.') => {
    navigator.vibrate?.([25, 45, 25]);
    speechFails.current++;
    setRecording(false);
    setBusy(false);
    setAudioVolume(0);
    setVoiceError(message);
    const variant = saySpoken(lang, 'didNotHear', {}, speechFails.current);
    addAssistant(variant, variant);
  }, [lang, addAssistant]);

  const handle = useCallback(
    async (text: string, fresh = false) => {
      if (!text.trim() || turnInFlight.current) return;
      turnInFlight.current = true;
      cancelPendingAutoMic();
      const myTurnToken = micTurnTokenRef.current;
      unlockAudio();
      stopPlayback(); // Barge-in: user is taking an action
      setMessages(m => [...m, { role: 'user', text }]);
      setBusy(true);
      setStream('');
      const activeSession = fresh ? undefined : latestSession.current ?? session;
      const turnAbort = new AbortController();
      const turnDeadline = window.setTimeout(() => turnAbort.abort(), 15000);
      try {
        let result: ApiResult;
        try {
          const response = await fetch('/api/turn', {
            signal: turnAbort.signal,
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: activeSession?.id,
              text,
              language: fresh ? 'hi' : activeSession?.language ?? lang,
              languageOverride: userSelectedLang.current,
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
          addAssistant(saySpoken(lang, 'turnUnavailable'));
          return;
        }

        setInterpreter(result.telemetry?.quotaLimit ? 'local (Gemini limit)' : result.telemetry?.interpreter ?? (result.agentMode === 'guided' ? 'local' : 'gemini'));
        sessionStorage.setItem("vy-current",result.session.id);
        setSession(result.session);
        latestSession.current = result.session;

        // Auto language detection on first utterance if not manually tapped
        if (!userSelectedLang.current && result.session.language && result.session.language !== lang) {
          setLang(result.session.language);
        }

        setOptions(result.options ?? []);
        setRecoveryChoices(result.recoveryChoices ?? []);
        setDateAvailability(result.dateAvailability ?? []);
        // Note: result.fallback indicates tap fallback options are offered in options list;
        // it does NOT force demoMode or disconnect Sarvam.

        if (result.action === 'alert' && result.alert) {
          const next = [
            ...alerts,
            {
              id: result.alert.id,
              route: `${stationName(result.session.trip.source || '')} → ${stationName(result.session.trip.destination || '')}`,
              date: result.session.trip.date || ''
            }
          ];
          setAlerts(next);
          localStorage.setItem('vy-alerts', JSON.stringify(next));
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
          result.streamUrl,
          result.audioCached,
          result.audioProvider,
          result.audioSpeaker,
          result.audioFallbackReason
        );

        // Conditional auto-mic: open ONLY when assistant explicitly expects a spoken response
        void (async () => {
          await speechDone.current;
          if (micTurnTokenRef.current !== myTurnToken) return;
          let permissionDenied = false;
          try {
            const perm = await navigator.permissions?.query?.({ name: 'microphone' as PermissionName });
            permissionDenied = perm?.state === 'denied';
          } catch {}
          if (permissionDenied && !permissionDeniedNotified.current) {
            permissionDeniedNotified.current = true;
            setVoiceError('Microphone access is denied. Enable mic permission or type below.');
            return;
          }
          const allow = shouldAutoOpenMic({
            expectsUserResponse: result.expectsUserResponse,
            micPolicy: result.micPolicy,
            autoMicEnabled,
            offline: false,
            micUnavailable,
            permissionDenied,
            cancelled: micTurnTokenRef.current !== myTurnToken,
            recording: Boolean(recorder.current || recognition.current),
            busy: turnInFlight.current,
            state: result.session.state
          });
          if (!allow) return;
          autoMicTimerRef.current = window.setTimeout(() => {
            autoMicTimerRef.current = undefined;
            if (micTurnTokenRef.current !== myTurnToken) return;
            void startRef.current?.();
          }, 180);
        })();
      } finally {
        window.clearTimeout(turnDeadline);
        turnInFlight.current = false;
        setBusy(false);
      }
    },
    [busy, session, lang, addAssistant, alerts, stopPlayback, voiceSettings, cancelPendingAutoMic, autoMicEnabled, micUnavailable]
  );

  const routeParamLaunched = useRef(false);
  useEffect(() => {
    if (routeParamLaunched.current || !selectedRouteId || session || testRoutes.length === 0) return;
    const qp = new URLSearchParams(window.location.search).get('routeId');
    if (!qp) return;
    const route = testRoutes.find(r => r.id === selectedRouteId);
    if (!route) return;
    routeParamLaunched.current = true;
    void handle(`Book a train from ${route.from} to ${route.to}`, true);
  }, [selectedRouteId, testRoutes, session, handle]);

  const webSpeech = useCallback(
    (onText: (s: string) => void) => {
      stopPlayback();
      const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!Ctor) {
        setMicUnavailable(true);
        setVoiceError('Voice input is unavailable in this browser. Please type below.');
        addAssistant(say(lang, 'sttFallback'), saySpoken(lang, 'sttFallback'));
        return null;
      }
      try {
        recognition.current?.abort?.();
      } catch {}
      const r = new Ctor();
      let gotResult = false;
      let failed = false;
      let latestTranscript = '';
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
        latestTranscript = (final || interim).trim() || latestTranscript;
        setStream(interim || final);
        if (final.trim()) {
          gotResult = true;
          setVoiceError(null);
          speechFails.current = 0;
          onText(final.trim());
        }
      };

      r.onerror = (e: any) => {
        const errCode = e?.error;
        if (errCode === 'aborted') {
          setRecording(false);
          return;
        }
        failed = true;
        const msg =
          errCode === 'not-allowed' || errCode === 'service-not-allowed'
            ? 'Microphone permission denied. Please allow mic access in browser settings.'
            : errCode === 'no-speech'
            ? 'No speech detected. Tap the mic and speak clearly.'
            : errCode === 'audio-capture'
            ? 'No working microphone detected. Check your mic or type below.'
            : errCode === 'network'
            ? 'Browser speech service is unavailable here. Try Chrome/Edge or type below.'
            : 'Voice input failed, please try again.';
        speechFailure(msg);
      };

      r.onend = () => {
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = undefined;
        setRecording(false);
        setAudioVolume(0);
        if (!gotResult && !failed && latestTranscript.trim()) {
          gotResult = true;
          setVoiceError(null);
          speechFails.current = 0;
          onText(latestTranscript.trim());
          return;
        }
        if (!gotResult && !failed) {
          speechFailure('No speech detected. Tap the mic and speak clearly.');
        }
      };

      try {
        r.start();
      } catch {
        setRecording(false);
        speechFailure('Could not start voice recognition. Please try again.');
        return null;
      }
      return r;
    },
    [lang, addAssistant, speechFailure, stopPlayback]
  );

  const startRef = useRef<(() => Promise<void>) | undefined>();
  const start = async () => {
    // Barge-in: if assistant is talking, tap immediately stops it
    cancelPendingAutoMic();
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
      setVoiceError(null);
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicUnavailable(false);
      setRecording(true);
      navigator.vibrate?.(30);

      if (sttProvider === 'web-speech') {
        // Release getUserMedia stream immediately before SpeechRecognition opens the mic
        media.getTracks().forEach(track => track.stop());
        streamRef.current = undefined;
        if (!webSpeech(handle)) {
          setRecording(false);
        }
        return;
      }

      streamRef.current = media;
      const rec = new MediaRecorder(media);
      recorder.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      rec.onstop = async () => {
        media.getTracks().forEach(t => t.stop());
        streamRef.current = undefined;
        recorder.current = undefined;
        audioCtx.current?.close().catch(() => {});
        audioCtx.current = undefined;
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

        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), 15000);
        try {
          const baseMime = (rec.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
          const ext = baseMime.includes('ogg') ? 'ogg' : baseMime.includes('mp4') ? 'mp4' : baseMime.includes('wav') ? 'wav' : 'webm';
          const body = new FormData();
          body.append('audio', new Blob(chunks, { type: baseMime }), `voice.${ext}`);
          body.append('language', userSelectedLang.current ? lang : 'unknown');

          const response = await fetch('/api/stt', { method: 'POST', body, signal: abort.signal });
          if (!response.ok) {
            const errBody = await response.json().catch(() => ({})) as { code?: string; error?: string; fallback?: boolean };
            const err = new Error(errBody.error || `STT HTTP ${response.status}`) as Error & { status?: number; fallback?: boolean; code?: string };
            err.status = response.status;
            err.fallback = Boolean(errBody.fallback);
            err.code = errBody.code;
            throw err;
          }
          const data = await response.json();
          if (!data.text?.trim()) {
            speechFailure('Voice input was not clear. Please try again.');
            return;
          }
          speechFails.current = 0;
          setVoiceError(null);
          if (!userSelectedLang.current && data.language) {
            const detected: Language = data.language.startsWith('hi')
              ? 'hi'
              : data.language.startsWith('bn')
              ? 'bn'
              : data.language.startsWith('ta')
              ? 'ta'
              : 'en';
            if (!data.language.startsWith('te')) setLang(detected);
          }
          setBusy(false);
          await handle(data.text);
        } catch (sttErr) {
          setBusy(false);
          const { status, fallback } = sttErr as { status?: number; fallback?: boolean };
          console.warn('Sarvam STT failed, attempting fallback:', sttErr);
          if (fallback || status === 503 || status === 502) {
            setSttProvider('web-speech');
            if (webSpeech(handle)) {
              setRecording(true);
              setStream('Switched to browser voice — speak now');
              return;
            }
          }
          setRecording(false);
          setVoiceError('Voice input failed, please try again.');
        } finally {
          clearTimeout(timer);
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
      audioCtx.current?.close().catch(() => {});
      audioCtx.current = undefined;
      setRecording(false);
      setAudioVolume(0);
      setMicUnavailable(true);
      setVoiceError('Microphone is unavailable. Please allow mic access or type below.');
      addAssistant(say(lang, 'sttFallback'), saySpoken(lang, 'sttFallback'));
    }
  };

  startRef.current = start;

  const guided = async () => {
    if (busy || recording) return;
    stopPlayback();
    unlockAudio();
    setLang('hi');
    userSelectedLang.current = false;
    const alertDate = new Date(Date.now() + 70 * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const phrases = [
      `कोलकाता से नई दिल्ली ${alertDate} को ट्रेन बुक करें`,
      'हाँ',
      'हाँ',
      'तारीख बदलकर कल कर दें',
      'हाँ',
      '1',
      '3AC',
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
      'पुष्टि'
    ];
    for (const [index, phrase] of phrases.entries()) {
      await handle(phrase, index === 0);
      await speechDone.current;
    }
  };

  const resetBooking = useCallback((customGreeting?: string) => {
    cancelPendingAutoMic();
    stopPlayback();
    try { recognition.current?.abort?.(); } catch {}
    try { recorder.current?.stop(); } catch {}
    setRecording(false);
    setAudioVolume(0);
    setCopied(false);
    setVoiceError(null);
    latestSession.current = undefined;
    if (session) fetch('/api/session/' + encodeURIComponent(session.id), { method: 'DELETE' }).catch(() => {});
    setSession(undefined);
    setMessages([{ role: 'assistant', text: customGreeting || say(lang, 'greeting') }]);
    setOptions([]);
    setRecoveryChoices([]);
    setDateAvailability([]);
    setAlerts([]);

    localStorage.removeItem('vy-alerts');
    sessionStorage.removeItem('vy-current');
    setSpell('');
  }, [cancelPendingAutoMic, lang, session, stopPlayback]);

  const reset = () => resetBooking();

  const selectTestRoute = (routeId: string) => {
    setSelectedRouteId(routeId);
    const route = testRoutes.find(r => r.id === routeId);
    if (!route) return;
    resetBooking();
    void handle(`Book a train from ${route.from} to ${route.to}`, true);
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
    localStorage.setItem('vy-language', v);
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
  if (!offline && !micUnavailable) {
    sttStatus = sttProvider === 'sarvam' ? 'sarvam' : 'browser';
  }

  const currentGreeting = say(lang, 'greeting');

  return (
    <div className={`min-h-screen w-full flex justify-center ${dark ? 'bg-slate-950' : 'bg-slate-100'}`}>
    <div className={`app flex flex-col h-screen max-h-screen w-full max-w-[480px] mx-auto !p-0 !min-h-0 overflow-hidden sm:border-x sm:shadow-xl bg-slate-50 text-slate-800${dark ? ' dark !bg-slate-900 !text-slate-100 sm:border-slate-800' : ' sm:border-slate-200/80'}${presenterMode ? ' presenter-mode' : ''}${developerMode ? ' dev-mode' : ' judge-mode'}${messages.length > 1 ? ' conversation-active' : ''} stage-${session?.state || 'S0'}`} lang={lang}>
      <span className="sr-only">Voice-first travel booking demo</span>

      {/* Glassmorphic Mobile Header */}
      <header className={`topbar relative z-50 flex-none !max-w-none w-full !px-4 !py-3 !gap-2.5 border-b ${dark ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200'} backdrop-blur-md`}>
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="brand order-1 min-w-0 !mr-0 !gap-2.5">
            <span className="brand-mark !w-9 !h-9 rounded-xl bg-emerald-700 text-white shadow-sm">
              <Train size={18} />
            </span>
            <div className="min-w-0">
              <b className={`!text-base font-bold tracking-tight truncate ${dark ? 'text-slate-100' : 'text-slate-900'}`}>{say(lang, 'brand')}</b>
            </div>
          </div>

          <details className="more-menu order-2 ml-auto relative z-50 shrink-0">
            <summary className={`!px-3 !min-h-[36px] sm:!min-h-[38px] !text-xs sm:!text-sm font-medium whitespace-nowrap rounded-xl border ${dark ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
              {ui.more}
            </summary>
            <div className={`more-content z-[9999] rounded-2xl border shadow-lg ${dark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
              {/* Theme toggle */}
              <button
                className="icon-btn"
                title={dark ? say(lang, 'light') : say(lang, 'dark')}
                aria-label={dark ? say(lang, 'light') : say(lang, 'dark')}
                onClick={() => setDark(x => !x)}
              >
                {dark ? <Sun size={16} /> : <Moon size={16} />}
                <span>{dark ? say(lang, 'light') : say(lang, 'dark')}</span>
              </button>
              <button
                className="toolbar-btn"
                aria-pressed={presenterMode}
                onClick={() => setPresenterMode(value => {
                  localStorage.setItem('vy-presenter-mode', String(!value));
                  return !value;
                })}
              >
                <Monitor size={16} />
                <span>{bookingLabels[lang].presenterMode}</span>
              </button>
              <button
                className="toolbar-btn"
                aria-pressed={autoMicEnabled}
                onClick={() => setAutoMicEnabled(value => {
                  const next = !value;
                  localStorage.setItem('vy-auto-mic', String(next));
                  if (!next) cancelPendingAutoMic();
                  return next;
                })}
              >
                <Mic size={16} />
                <span>Auto-mic: {autoMicEnabled ? 'On' : 'Off'}</span>
              </button>
              {testRoutes.length > 0 && (
                <label className="select-label px-3 py-1.5 w-full justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 shrink-0">Test route</span>
                  <select
                    aria-label="Test route"
                    value={selectedRouteId}
                    onChange={e => selectTestRoute(e.target.value)}
                    className="!min-h-[36px] text-xs rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 max-w-[170px]"
                  >
                    <option value="">Select route…</option>
                    {testRoutes.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.from} → {r.to}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="controls-bar">
                <button className="toolbar-btn" aria-expanded={showHowWorks} onClick={() => setShowHowWorks(value => !value)}>
                  <HelpCircle size={16} />
                  <span>{bookingLabels[lang].howItWorks}</span>
                </button>
                {/* Labeled Tickets button opening booked mock tickets */}
                <button
                  className="toolbar-btn tickets-btn"
                  onClick={() => setShowTicketsModal(true)}
                  aria-label={say(lang, 'tickets')}
                >
                  <Ticket size={16} />
                  <span>{say(lang, 'tickets')}</span>
                </button>

                {/* Reset Demo button */}
                <button className="toolbar-btn" onClick={reset} aria-label={say(lang, 'reset')}>
                  <RotateCcw size={16} />
                  <span>{say(lang, 'reset')}</span>
                </button>

                <div className="dev-only">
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
                </div>

                {/* Voice & Speech Settings Button */}
                <button
                  className="toolbar-btn voice-settings-btn"
                  onClick={() => {
                    setTempVoiceSettings(voiceSettings);
                    setShowSettingsModal(true);
                    stopPlayback();
                  }}
                  title={`Voice: ${availableVoices.find(v => v.id === voiceSettings.selectedSpeaker)?.name || voiceSettings.selectedSpeaker} (${voiceSettings.pace}x), open settings`}
                  aria-label={`Voice: ${availableVoices.find(v => v.id === voiceSettings.selectedSpeaker)?.name || voiceSettings.selectedSpeaker} (${voiceSettings.pace}x), open settings`}
                >
                  <Settings size={16} />
                  <span>Voice: {availableVoices.find(v => v.id === voiceSettings.selectedSpeaker)?.name || voiceSettings.selectedSpeaker} ({voiceSettings.pace}x)</span>
                </button>

                <div className="dev-only" aria-label="Developer panel">
                  <small role="status">Interpreter: {interpreter}</small>
                  {logs.some(row => Boolean((row.interpreterTelemetry as { quotaLimit?: boolean } | undefined)?.quotaLimit)) && (
                    <small role="status">Gemini quota errors: {logs.filter(row => Boolean((row.interpreterTelemetry as { quotaLimit?: boolean } | undefined)?.quotaLimit)).length} · local fallback active when limited</small>
                  )}
                  <small className="build-stamp" data-testid="build-stamp">Build {buildInfo ? `${buildInfo.mode ?? 'unknown'} · v${buildInfo.version} · ${buildInfo.commit} · ${buildInfo.builtAt}` : 'identity unavailable'}</small>
                  <button className="toolbar-btn cache-reload-btn" onClick={() => void clearCacheAndReload()}>Clear cache and reload</button>
                </div>
                {voiceFallback && <small>Browser voice: {voiceFallback}</small>}
              </div>
            </div>
          </details>

          <div
            className={`language-bar order-3 w-full inline-flex items-center !flex-nowrap !overflow-x-auto no-scrollbar !justify-between p-1 rounded-full border ${
              dark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
            }`}
            role="group"
            aria-label="Select language"
          >
            {[...enabledLanguageCodes.filter(code => code !== 'en'), 'en' as Language].map(lCode => {
              const displayName = languageConfig[lCode].nativeName;
              const isActive = lang === lCode;
              return (
                <button
                  key={lCode}
                  className={`language-chip-btn !flex-1 !px-3 !py-1.5 !min-h-[36px] whitespace-nowrap rounded-full text-xs font-semibold transition-all border-0 ${
                    isActive
                      ? dark
                        ? 'active !bg-emerald-700 !text-white shadow-sm'
                        : 'active !bg-white !text-emerald-700 shadow-sm'
                      : dark
                        ? '!bg-transparent !text-slate-300 hover:!text-white'
                        : '!bg-transparent !text-slate-600 hover:!text-slate-900'
                  }`}
                  onClick={() => chooseLanguage(lCode)}
                  aria-pressed={isActive}
                  aria-label={displayName}
                >
                  {displayName}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {newVersionAvailable && (
        <button className="toolbar-btn update-available-btn flex-none mx-auto my-1" onClick={activateAvailableUpdate}>
          New version available, reload
        </button>
      )}

      {/* Scrollable Chat History & Inline Cards */}
      <main
        ref={mainRef}
        className={`relative z-0 flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pt-5 pb-4 ${dark ? 'bg-slate-900' : 'bg-slate-50/70'}`}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
      >
        <div className="w-full space-y-5">
          {/* Hero Section (hides once conversation starts) */}
          <section className="hero !p-0 !m-0">
            <div className="hero-copy pt-1 pb-2 space-y-1.5">
              <h1 className={`!text-xl sm:!text-2xl font-bold tracking-tight !mb-1 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                {say(lang, 'welcome')}
              </h1>
              <p className={`!text-sm !leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                {ui.value}
              </p>
            </div>
          </section>

          {showHowWorks && (
            <aside
              className={`how-it-works !mx-0 !my-0 rounded-2xl border shadow-sm p-4 ${
                dark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
              }`}
              aria-live="polite"
            >
              <strong className="text-sm font-semibold">{bookingLabels[lang].howItWorks}</strong>
              <p className="text-sm text-slate-500 mt-1">{bookingLabels[lang].howItWorksBody}</p>
            </aside>
          )}

          {messages.map((m, i) => {
            const isGreeting = i === 0 && m.role === 'assistant' && (!session || session.state === 'S0');
            const displayText = isGreeting && messages.length === 1 ? currentGreeting : m.text;
            const isUser = m.role === 'user';
            return (
              <div
                key={i}
                className={`message-row flex ${isUser ? 'user-row justify-end' : 'justify-start'} ${i === messages.length - 1 ? 'latest-message' : ''} !mb-0`}
              >
                <div
                  className={`bubble !max-w-[85%] flex items-start gap-2.5 ${isUser ? 'user-bubble' : 'assistant-bubble'} ${
                    isGreeting ? 'greeting-bubble' : ''
                  }`}
                >
                  {!isUser && (
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border mt-0.5 ${
                        dark
                          ? 'bg-emerald-950/60 border-emerald-800 text-emerald-400'
                          : 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                      }`}
                    >
                      <Bot size={15} />
                    </span>
                  )}
                  <div
                    className={`bubble-content min-w-0 break-words [overflow-wrap:anywhere] !py-3 !px-4 shadow-sm transition-shadow ${
                      isUser
                        ? '!bg-slate-800 !text-white !rounded-2xl !rounded-tr-sm !min-h-0 !pr-4'
                        : dark
                          ? '!bg-slate-800 !text-slate-200 border border-slate-700 !rounded-2xl !rounded-tl-sm !min-h-[44px] !pr-11'
                          : '!bg-white !text-slate-700 border border-slate-200/80 !rounded-2xl !rounded-tl-sm !min-h-[44px] !pr-11'
                    }`}
                  >
                    {m.letters && (
                      <div className="spell-letters">
                        {m.letters.split(' ').map((ch, j) => (
                          <span key={j} style={{ animationDelay: `${j * 70}ms` }}>
                            {ch}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="!text-[13px] sm:!text-sm !leading-relaxed m-0">{displayText}</p>
                    {!isUser && (
                      <button
                        className={`replay ${dark ? 'text-slate-400 hover:text-emerald-400' : 'text-slate-400 hover:text-emerald-700'}`}
                        onClick={() => {
                          unlockAudio();
                          if (isGreeting) {
                            speak(saySpoken(lang, 'greeting'), lang);
                          } else {
                            speak(m.spokenText || m.text, latestSession.current?.language ?? lang, m.audioBase64, m.streamUrl, m.audioCached, m.audioProvider, m.audioSpeaker, m.audioFallbackReason);
                          }
                        }}
                        aria-label={say(lang, 'replay')}
                      >
                        <Volume2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {busy && (
            <div className="typing !text-sm px-4 py-2.5 rounded-2xl border border-slate-200/80 shadow-sm w-fit">
              <span />
              <span />
              <span /> {say(lang, 'micThinking')}
            </div>
          )}

          {session && (session.trip.source || session.trip.destination || session.trip.date) && (
            <div
              className={`frame-summary !mx-0 !my-0 rounded-2xl border shadow-sm ${
                dark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
              }`}
              aria-label={ui.understood}
            >
              <strong className="text-xs uppercase tracking-wider text-indigo-600">{ui.understood}</strong>
              <span className="text-sm font-medium">
                {[
                  session.trip.source || session.trip.destination
                    ? `${stationDisplayName(session.trip.source || '', lang)} → ${stationDisplayName(session.trip.destination || '', lang)}`
                    : '',
                  session.trip.date,
                  session.trip.passengerCount && `${session.trip.passengerCount} ${ui.passengers}`,
                  session.trip.kind === 'flight' ? ui.flight : ui.train,
                  session.trip.class
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          )}

          {/* Options Panel */}
          {options.length > 0 && (
            <div
              className={`options-panel !mx-0 !my-0 rounded-2xl border shadow-sm p-4 ${
                dark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}
            >
              <div className="panel-title text-sm font-semibold text-slate-800">
                {say(lang, 'options')}
                <span className="demo-badge">{say(lang, 'mockDataBadge')}</span>
              </div>
              {session?.trip.source && session.trip.destination && (
                <div className="route-script rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <MapPin size={15} className="text-emerald-700" />
                  <span>
                    {stationName(session.trip.source)} {lang !== 'en' && <b>{stationScript(session.trip.source, lang)}</b>}
                  </span>
                  <i>→</i>
                  <span>
                    {stationName(session.trip.destination)} {lang !== 'en' && <b>{stationScript(session.trip.destination, lang)}</b>}
                  </span>
                </div>
              )}
              <div className="option-list">
                {options.map((o, i) => (
                  <button
                    className={`option-card rounded-xl border transition-all shadow-sm hover:shadow ${
                      dark
                        ? 'border-slate-700 bg-slate-900/60 hover:border-emerald-500'
                        : 'border-slate-200 bg-white hover:border-emerald-600'
                    }`}
                    key={o.name}
                    onClick={() => optionTap(o)}
                  >
                    <span className="option-number !bg-emerald-50 !text-emerald-700 border border-emerald-200/70">
                      {i + 1}
                    </span>
                    <span className="option-info">
                      <b className="text-sm font-semibold text-slate-800">
                        {o.name}
                        {(o.serviceNumber || o.number) && (
                          <span className="service-number text-slate-400"> · {o.serviceNumber || o.number}</span>
                        )}
                      </b>
                      <small className="text-xs text-slate-500">
                        {o.departure} → {o.arrival ?? '—'}{o.arrivalDayOffset ? ` · ${say(lang, 'nextDay')}` : ''} · {o.duration ?? ''} · {o.class || ui.flight} ·{' '}
                        {o.seats ? `${o.seats} ${ui.seats}` : o.waitlist ? `${ui.waitlist} ${o.waitlist}` : ui.available}
                      </small>
                    </span>
                    <span className="option-price text-base font-bold text-emerald-700">
                      ₹{o.fare.toLocaleString('en-IN')}
                    </span>
                    <span className="select-label text-xs font-medium text-indigo-600">
                      {ui.select} <ChevronRight size={16} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {dateAvailability.length > 0 && (
            <div
              className={`options-panel !mx-0 !my-0 rounded-2xl border shadow-sm p-4 ${
                dark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}
            >
              <div className="panel-title text-sm font-semibold text-slate-800">
                Availability by day <span className="demo-badge">{say(lang, 'mockDataBadge')}</span>
              </div>
              <div className="option-list">
                {dateAvailability.map(day => (
                  <button
                    key={day.date}
                    className="option-card rounded-xl border border-slate-200 bg-white hover:border-emerald-600 shadow-sm"
                    disabled={!day.available}
                    onClick={() => handle(day.date)}
                  >
                    <span className="option-info">
                      <b className="text-sm font-semibold text-slate-800">{day.date}</b>
                      <small className="text-xs text-slate-500">
                        {day.available
                          ? `${day.optionCount} options · ${day.class} · ${day.seats ?? 0} seats · from ${day.earliestDeparture ?? '—'}`
                          : 'No service'}
                      </small>
                    </span>
                    <span className="option-price text-base font-bold text-emerald-700">
                      {day.available ? `₹${(day.cheapestFare ?? 0).toLocaleString('en-IN')}` : '—'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Ready to Book Review Card (S6) */}
          {session?.state === 'S6' && (
            <div
              className={`confirm-card !mx-0 !my-0 rounded-2xl border shadow-md p-5 space-y-3 ${
                dark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <span className="demo-badge">{say(lang, 'mockDataBadge')}</span>
              <h3 className="text-lg font-bold tracking-tight text-slate-900 m-0">{say(lang, 'readyToBook')}</h3>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1 text-sm text-slate-600">
                <p className="font-semibold text-slate-800 m-0">
                  {stationDisplayName(session.trip.source || '', lang)} → {stationDisplayName(session.trip.destination || '', lang)} · {session.trip.date}
                </p>
                <p className="m-0">
                  {session.trip.train} · {session.trip.class} ·{' '}
                  <span className="font-semibold text-emerald-700">₹{session.trip.fare}</span>
                </p>
                <p className="m-0">
                  {session.trip.passengerName} · {session.trip.age} years
                </p>
              </div>
              <button
                className="confirm-button rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold py-3 shadow-sm transition-colors"
                onClick={() => handle('confirm')}
              >
                <Check size={18} />
                {say(lang, 'confirm')}
              </button>
            </div>
          )}

          {/* Inline Checkout & Digital Boarding Pass Confirmation Card */}
          {session?.state === 'S6_PAYMENT' && (
            <Checkout
              session={session}
              onComplete={() => {
                void restore(session.id);
                const bookedPnr = latestSession.current?.trip?.pnr;
                const thankYou = `Your booking is confirmed! Thank you for booking with VoiceYatra.${bookedPnr ? ` Your PNR is ${bookedPnr.split('').join(' ')}.` : ''}`;
                speak(thankYou, latestSession.current?.language ?? lang);
              }}
              onReturnToReview={reviewSession => {
                setSession(reviewSession);
                latestSession.current = reviewSession;
              }}
              onSessionRefresh={refreshedSession => {
                setSession(refreshedSession);
                latestSession.current = refreshedSession;
              }}
            />
          )}

          {session?.state === 'S7' && Boolean(session?.trip?.pnr) && (
            <div
              className={`ticket-card !mx-0 !my-0 rounded-2xl border shadow-md overflow-hidden !p-0 ${
                dark ? '!bg-slate-800 !border-slate-700 text-slate-100' : '!bg-white !border-slate-200 text-slate-800'
              }`}
              role="region"
              aria-label="Booking confirmation"
            >
              <span className="demo-badge">{say(lang, 'mockDataBadge')}</span>
              {/* Boarding Pass Top Header */}
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 shrink-0">
                    <Check size={20} />
                  </span>
                  <div className="min-w-0">
                    <h3 className={`text-base font-bold tracking-tight m-0 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                      Your booking is confirmed!
                    </h3>
                    <small className="text-xs text-slate-500">
                      Thank you for booking · {session.trip.train}
                    </small>
                  </div>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200/70 rounded-full px-2.5 py-1 shrink-0">
                  Confirmed
                </span>
              </div>

              {/* Boarding Pass Route, Date/Time, Passengers & Fare Summary */}
              <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm border-t border-slate-100 dark:border-slate-700/60">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Route</div>
                  <p className={`font-semibold m-0 mt-1 ${dark ? 'text-slate-100' : 'text-slate-800'}`}>
                    {stationDisplayName(session.trip.source || '', lang)} → {stationDisplayName(session.trip.destination || '', lang)}
                  </p>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Date &amp; Time</div>
                  <p className={`font-medium m-0 mt-1 ${dark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {session.trip.date} · {options.find(o => o.name === session.trip.train)?.departure || 'Scheduled'}
                  </p>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Passengers</div>
                  <p className={`font-medium m-0 mt-1 ${dark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {session.trip.passengerName || 'Passenger'} ({session.trip.passengerCount || 1})
                  </p>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Total Fare</div>
                  <p className="font-semibold text-emerald-700 m-0 mt-1">
                    ₹{session.trip.fare ?? 0}
                  </p>
                </div>
              </div>

              {/* Subtle Dotted Perforation Divider */}
              <div className="relative border-t-2 border-dotted border-slate-200 dark:border-slate-700">
                <span
                  aria-hidden="true"
                  className={`absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full border ${
                    dark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full border ${
                    dark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                />
              </div>

              {/* Boarding Pass PNR Stub & Interactive Actions */}
              <div className={`px-5 py-4 space-y-3 ${dark ? 'bg-slate-900/40' : 'bg-slate-50/70'}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="pnr-label text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                      {ui.reference}
                    </div>
                    <div className={`pnr select-all !text-lg font-mono font-bold tracking-wider !m-0 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                      {session.trip.pnr}
                    </div>
                  </div>
                  <div className="ticket-actions flex items-center gap-2">
                    <button
                      type="button"
                      className="rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold px-3 py-2 shadow-sm transition-colors"
                      onClick={() => {
                        navigator.clipboard?.writeText(session.trip.pnr || '');
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                    >
                      <Copy size={15} />
                      {copied ? say(lang, 'copied') : say(lang, 'copy')}
                    </button>
                    <button
                      type="button"
                      className="rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold px-3 py-2 shadow-sm transition-colors"
                      onClick={() =>
                        navigator.share?.({
                          title: 'VoiceYatra ticket',
                          text: `Prototype reservation ${session.trip.pnr}`
                        })
                      }
                    >
                      <Share2 size={15} />
                      {say(lang, 'share')}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                  <button
                    type="button"
                    onClick={() => resetBooking()}
                    className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-4 py-2.5 shadow-sm transition-colors"
                  >
                    Book another
                  </button>
                  <button
                    type="button"
                    onClick={() => resetBooking()}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold px-4 py-2.5 transition-colors ${
                      dark
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                        : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    Done / Home
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Alerts Card */}
          {alerts.length > 0 && (
            <div
              className={`alerts-card !mx-0 !my-0 rounded-2xl border shadow-sm p-4 ${
                dark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}
            >
              <div className="panel-title text-sm font-semibold text-slate-800">
                {say(lang, 'alerts')}
                <span className="count-badge !bg-indigo-600">{alerts.length}</span>
              </div>
              {alerts.map(a => (
                <div className="alert-line" key={a.id}>
                  <span className="alert-icon !bg-indigo-50 !text-indigo-600">◷</span>
                  <span>
                    <b className="text-sm font-medium text-slate-800">{a.route}</b>
                    <small className="text-xs text-slate-500">
                      {say(lang, 'bookingOpens')} · {a.date}
                    </small>
                  </span>
                </div>
              ))}
            </div>
          )}

          {voiceError && (
            <div
              role="alert"
              className={`mt-2 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium shadow-sm ${
                dark
                  ? 'border-rose-800 bg-rose-950/70 text-rose-200'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <span className="flex items-center gap-2 leading-snug min-w-0">
                <AlertCircle size={17} className="shrink-0" />
                <span>{voiceError}</span>
              </span>
              <button
                type="button"
                onClick={() => setVoiceError(null)}
                className={`!min-h-[44px] !min-w-[44px] shrink-0 flex items-center justify-center rounded-xl text-base font-semibold ${
                  dark ? 'text-rose-300 hover:bg-rose-900/50' : 'text-rose-600 hover:bg-rose-100'
                }`}
                aria-label="Dismiss voice error"
              >
                ×
              </button>
            </div>
          )}

          <div ref={bottom} />
          <div className="footer dev-only !mx-0 !mt-3 !pt-2 border-t border-slate-200 !text-xs text-slate-500 !gap-x-3 !gap-y-1">
            <span>
              <WifiOff size={14} /> {say(lang, 'footerSimulated')}
            </span>
            <a href="/preflight" className="!min-h-0 !py-1 !text-xs text-indigo-600 hover:underline">{bookingLabels[lang].preflight}</a>
            <span className="build-stamp !text-xs" data-testid="build-stamp">
              Build {buildInfo ? `${buildInfo.mode ?? 'unknown'} · v${buildInfo.version} · ${buildInfo.commit} · ${buildInfo.builtAt}` : 'identity unavailable'}
            </span>
            <span>
              {say(lang, 'footerMadeFor')} <span className="footer-spark text-emerald-700">✦</span>
            </span>
          </div>
        </div>
      </main>

      {/* Sticky Solid Footer: Consolidated Pill Input + 48px Mic */}
      <footer
        className={`composer flex-none sticky bottom-0 z-30 !p-3.5 !border-t !border-slate-200 w-full ${
          dark ? '!bg-slate-900 !border-slate-800' : '!bg-white !border-slate-200'
        }`}
      >
        <div className="w-full flex flex-col gap-3">
          {stream && <div className="stream-text !mt-0 text-xs text-emerald-700">{stream}</div>}

          {/* Consolidated pill-shaped input + enlarged 44px Send + 48px Mic */}
          <div
            className={`type-fallback !mt-0 !w-full !max-w-none rounded-full border shadow-sm flex items-center gap-2 !pl-4 !pr-1.5 !py-1.5 min-h-[58px] transition-colors focus-within:ring-2 focus-within:ring-emerald-600/20 focus-within:border-emerald-600 ${
              dark ? '!bg-slate-800 !border-slate-700' : '!bg-slate-50 !border-slate-200'
            }`}
          >
            <Keyboard size={18} className="text-slate-400 shrink-0 hidden sm:block" />
            <input
              value={typed}
              onChange={e => setTyped(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && typed.trim()) {
                  setVoiceError(null);
                  handle(typed);
                  setTyped('');
                }
              }}
              placeholder={recording ? say(lang, 'micListening') : `${say(lang, 'type')} · ${say(lang, 'micTapToSpeak')}`}
              aria-label={say(lang, 'type')}
              className="!text-[15px] !min-h-[44px] flex-1 min-w-0 bg-transparent border-0 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!typed.trim()) return;
                setVoiceError(null);
                handle(typed);
                setTyped('');
              }}
              className="!bg-emerald-700 hover:!bg-emerald-800 !text-white !rounded-full !h-11 !min-h-[44px] !min-w-[44px] !px-4 !text-sm !font-semibold shrink-0 transition-colors"
            >
              {say(lang, 'send')}
            </button>

            <button
              type="button"
              className={`mic-hero-btn !w-12 !h-12 !min-h-[48px] !min-w-[48px] rounded-full shrink-0 flex items-center justify-center transition-all ${
                recording
                  ? 'recording !bg-rose-600 hover:!bg-rose-700 !text-white animate-pulse ring-4 ring-rose-500/25'
                  : busy
                  ? 'thinking !bg-amber-600 !text-white'
                  : speaking
                  ? 'speaking !bg-indigo-600 !text-white'
                  : dark
                  ? 'idle !bg-slate-700 hover:!bg-slate-600 !text-emerald-300 [background-image:none]'
                  : 'idle !text-white'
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
                <LoaderCircle className="spin" size={20} strokeWidth={2.2} />
              ) : recording ? (
                <Square size={17} fill="currentColor" />
              ) : speaking ? (
                <Volume2 size={20} strokeWidth={2.2} />
              ) : (
                <Mic size={20} strokeWidth={2.2} />
              )}
            </button>
            <span className="mic-state-label">
              {recording
                ? say(lang, 'micListening')
                : busy
                ? say(lang, 'micThinking')
                : speaking
                ? say(lang, 'micSpeaking')
                : say(lang, 'micTapToSpeak')}
            </span>
          </div>

          {/* "Try saying" enlarged horizontally scrollable chips (scrollbar visually hidden) */}
          <div className="try-saying-section !mt-0 !items-start w-full gap-1.5">
            {recoveryChoices.length > 0 && (
              <div className="try-saying-chips flex !flex-nowrap overflow-x-auto no-scrollbar !justify-start max-w-full gap-2 py-0.5" aria-label="Suggested alternatives">
                {recoveryChoices.map((choice, index) => (
                  <button
                    key={`${choice.utterance}-${index}`}
                    className="phrase-chip !min-h-[44px] !px-4 !py-2 !text-sm !font-medium whitespace-nowrap shrink-0"
                    onClick={() => handle(choice.utterance)}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            )}
            <span className="try-saying-title !text-xs font-semibold text-slate-500 px-0.5">{say(lang, 'trySaying')}:</span>
            <div className="try-saying-chips flex !flex-nowrap overflow-x-auto no-scrollbar !justify-start items-center max-w-full gap-2 py-0.5" aria-label={say(lang, 'trySaying')}>
              {examplePhrases[lang].map((phrase, idx) => (
                <button
                  key={idx}
                  className="phrase-chip !min-h-[44px] !px-4 !py-2 !text-sm !font-medium whitespace-nowrap shrink-0"
                  onClick={() => handle(phrase)}
                  aria-label={`Try saying: ${phrase}`}
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>

          {/* Guided Demo button */}
          <div className="guided-btn-container !mt-0 flex justify-center">
            <button className="guided-btn !min-h-[44px] !px-4 !py-2 !text-sm" onClick={guided} aria-label={say(lang, 'guided')}>
              ✨ {say(lang, 'guided')}
            </button>
          </div>
        </div>
      </footer>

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
                {say(lang, 'ticketsModalTitle')}
              </h2>
              <button
                className="modal-close-btn"
                onClick={() => setShowTicketsModal(false)}
                aria-label={say(lang, 'close')}
              >
                ✕ {say(lang, 'close')}
              </button>
            </div>
            <History language={lang} onCancel={id => { if (id && id === session?.id) void restore(id); }} onResume={async id=>{const r=await fetch("/api/sessions/"+id);if(r.ok){const data=await r.json();latestSession.current=data.session;setSession(data.session);setShowTicketsModal(false);}}}/>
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

    </div>
    </div>
  );
}
