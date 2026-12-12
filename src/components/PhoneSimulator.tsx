import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  Check,
  Copy,
  History,
  Home,
  Lock,
  Mic,
  MicOff,
  Settings,
  Trash2,
} from 'lucide-react';

interface HistoryItem {
  id: string;
  text: string;
  languageName: string;
  words: number;
  speakingSeconds: number;
  timestamp: number;
}

interface DayStat {
  label: string;
  words: number;
  speakingSeconds: number;
}

interface SimulatorSettings {
  opacity: number; // 10..100
  sizeDp: number; // 44..76
  typingSpeedWpm: number; // 15..80
  autoStopSec: number; // 1.0..4.0
  startOnBoot: boolean;
  preferOnDevice: boolean;
}

const STORAGE_KEY = 'voicebubble_preview_state_v1';

const SAMPLE_DICTATIONS = [
  {
    label: 'Indian English',
    languageName: 'English (India)',
    text: 'Please share the updated schedule by 5 pm today, I will review it before our evening call.',
    speakingSeconds: 5,
  },
  {
    label: 'Hindi (Devanagari)',
    languageName: 'Hindi',
    text: 'मैं अभी रास्ते में हूँ, दस मिनट में पहुँच जाऊँगा।',
    speakingSeconds: 4,
  },
  {
    label: 'Tamil',
    languageName: 'Tamil',
    text: 'நாளை காலை பத்து மணிக்கு சந்திப்போம், ஆவணங்களை எடுத்து வாருங்கள்.',
    speakingSeconds: 5,
  },
  {
    label: 'Telugu',
    languageName: 'Telugu',
    text: 'ఈ రోజు సాయంత్రం మీటింగ్ సమయం మార్చారా, దయచేసి చెప్పండి.',
    speakingSeconds: 5,
  },
  {
    label: 'Kannada',
    languageName: 'Kannada',
    text: 'ನಾನು ಈಗ ಕಚೇರಿಯಿಂದ ಹೊರಡುತ್ತಿದ್ದೇನೆ, ಸ್ವಲ್ಪ ಹೊತ್ತಿನಲ್ಲಿ ಕರೆ ಮಾಡುತ್ತೇನೆ.',
    speakingSeconds: 5,
  },
];

const INITIAL_HISTORY: HistoryItem[] = [
  {
    id: 'h-1',
    text: 'Good morning, let us finalize the Mumbai trip itinerary after lunch today.',
    languageName: 'English (India)',
    words: 12,
    speakingSeconds: 5,
    timestamp: Date.now() - 1000 * 60 * 18,
  },
  {
    id: 'h-2',
    text: 'क्या आप आज शाम को फ़ाइल भेज सकते हैं?',
    languageName: 'Hindi',
    words: 9,
    speakingSeconds: 4,
    timestamp: Date.now() - 1000 * 60 * 95,
  },
  {
    id: 'h-3',
    text: 'Thanks for sending the invoice, I have forwarded it to the accounts team.',
    languageName: 'English (India)',
    words: 13,
    speakingSeconds: 5,
    timestamp: Date.now() - 1000 * 60 * 240,
  },
];

const INITIAL_WEEK_DAYS: DayStat[] = [
  { label: 'Sat', words: 420, speakingSeconds: 175 },
  { label: 'Sun', words: 310, speakingSeconds: 130 },
  { label: 'Mon', words: 680, speakingSeconds: 270 },
  { label: 'Tue', words: 590, speakingSeconds: 245 },
  { label: 'Wed', words: 740, speakingSeconds: 295 },
  { label: 'Thu', words: 510, speakingSeconds: 210 },
  { label: 'Fri', words: 365, speakingSeconds: 145 },
];

function calculateSavedSeconds(words: number, speakingSeconds: number, wpm: number): number {
  if (words <= 0) return 0;
  const typingSeconds = (words / Math.max(10, wpm)) * 60;
  return Math.max(0, Math.round(typingSeconds - speakingSeconds));
}

function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 minutes';
  if (totalSeconds < 60) return `${totalSeconds} seconds`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  }
  if (hours > 0) {
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
}

export const PhoneSimulator: React.FC = () => {
  const [tab, setTab] = useState<'home' | 'history' | 'settings'>('home');
  const [showStats, setShowStats] = useState(false);

  const [permissions, setPermissions] = useState({
    overlay: true,
    mic: true,
    notif: true,
    accessibility: true,
  });

  const [bubbleActive, setBubbleActive] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [simulateBlockedField, setSimulateBlockedField] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [testText, setTestText] = useState('Hi team, ');

  const [settings, setSettings] = useState<SimulatorSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.settings) return parsed.settings;
      }
    } catch {
      // Ignore storage errors
    }
    return {
      opacity: 90,
      sizeDp: 56,
      typingSpeedWpm: 35,
      autoStopSec: 2.0,
      startOnBoot: true,
      preferOnDevice: true,
    };
  });

  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.history)) return parsed.history;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_HISTORY;
  });

  const [weekDays, setWeekDays] = useState<DayStat[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.weekDays)) return parsed.weekDays;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_WEEK_DAYS;
  });

  // Floating bubble position inside the phone screen
  const phoneRef = useRef<HTMLDivElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const [bubblePos, setBubblePos] = useState({ x: 266, y: 270 });
  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startPointerX: number;
    startPointerY: number;
    startX: number;
    startY: number;
  }>({
    dragging: false,
    moved: false,
    startPointerX: 0,
    startPointerY: 0,
    startX: 0,
    startY: 0,
  });

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const sampleTimerRef = useRef<number | null>(null);
  const sampleIndexRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ settings, history: history.slice(0, 50), weekDays })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, history, weekDays]);

  useEffect(() => {
    return () => {
      if (sampleTimerRef.current) window.clearTimeout(sampleTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2400);
  };

  const commitDictation = (text: string, languageName: string, speakingSeconds: number) => {
    const clean = text.trim();
    if (!clean) return;
    const words = clean.split(/\s+/).filter(Boolean).length;

    // Insert at cursor or fall back to clipboard toast if blocked field is simulated
    if (simulateBlockedField || !permissions.accessibility) {
      navigator.clipboard?.writeText(clean).catch(() => {});
      showToast('Copied, tap Paste');
    } else {
      const el = textAreaRef.current;
      if (el && tab === 'home' && !showStats) {
        const start = el.selectionStart ?? testText.length;
        const end = el.selectionEnd ?? testText.length;
        const before = testText.slice(0, start);
        const after = testText.slice(end);
        const leadSpace = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
        const trailSpace = after.length > 0 && !/^\s/.test(after) ? ' ' : '';
        const inserted = `${leadSpace}${clean}${trailSpace}`;
        const nextText = `${before}${inserted}${after}`;
        setTestText(nextText);
        requestAnimationFrame(() => {
          const nextCursor = start + inserted.length;
          el.focus();
          el.setSelectionRange(nextCursor, nextCursor);
        });
        showToast(`Inserted at cursor (${languageName})`);
      } else {
        setTestText((prev) => {
          const leadSpace = prev.length > 0 && !/\s$/.test(prev) ? ' ' : '';
          return `${prev}${leadSpace}${clean}`;
        });
        showToast(`Inserted (${languageName})`);
      }
    }

    const newEntry: HistoryItem = {
      id: `h-${Date.now()}`,
      text: clean,
      languageName,
      words,
      speakingSeconds,
      timestamp: Date.now(),
    };
    setHistory((prev) => [newEntry, ...prev].slice(0, 50));
    setWeekDays((prev) =>
      prev.map((d, idx) =>
        idx === prev.length - 1
          ? { ...d, words: d.words + words, speakingSeconds: d.speakingSeconds + speakingSeconds }
          : d
      )
    );
  };

  const stopListening = () => {
    setIsListening(false);
    if (sampleTimerRef.current) {
      window.clearTimeout(sampleTimerRef.current);
      sampleTimerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    recognitionRef.current = null;
  };

  const triggerSampleDictation = (sampleIndex?: number) => {
    const idx =
      typeof sampleIndex === 'number'
        ? sampleIndex
        : sampleIndexRef.current++ % SAMPLE_DICTATIONS.length;
    const sample = SAMPLE_DICTATIONS[idx];
    setIsListening(true);
    if (sampleTimerRef.current) window.clearTimeout(sampleTimerRef.current);
    sampleTimerRef.current = window.setTimeout(() => {
      setIsListening(false);
      commitDictation(sample.text, sample.languageName, sample.speakingSeconds);
    }, Math.min(1800, settings.autoStopSec * 650));
  };

  const handleBubbleTap = () => {
    if (!permissions.mic) {
      showToast('Microphone permission is off');
      return;
    }
    if (isListening) {
      stopListening();
      return;
    }

    const win = window as SpeechRecognitionWindow;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-IN';
        rec.interimResults = false;
        rec.continuous = false;
        const startedAt = Date.now();
        let received = false;

        rec.onresult = (event) => {
          received = true;
          const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
          const secs = Math.max(2, Math.round((Date.now() - startedAt) / 1000));
          setIsListening(false);
          if (transcript) {
            const isDevanagari = /[\u0900-\u097F]/.test(transcript);
            commitDictation(transcript, isDevanagari ? 'Hindi' : 'English (India)', secs);
          }
        };
        rec.onerror = () => {
          if (!received) {
            // Fall back smoothly to interactive Indian-language demo if iframe mic is blocked
            triggerSampleDictation();
          }
        };
        rec.onend = () => {
          if (!received && recognitionRef.current === rec) {
            setIsListening(false);
          }
        };
        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
        return;
      } catch {
        // Fall through to simulated dictation
      }
    }

    triggerSampleDictation();
  };

  // Drag + edge snap handlers inside the phone frame
  const handleBubblePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startX: bubblePos.x,
      startY: bubblePos.y,
    };
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.dragging || !phoneRef.current) return;
    const dx = e.clientX - dragRef.current.startPointerX;
    const dy = e.clientY - dragRef.current.startPointerY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      dragRef.current.moved = true;
    }
    const bounds = phoneRef.current.getBoundingClientRect();
    const maxX = bounds.width - settings.sizeDp - 8;
    const maxY = bounds.height - settings.sizeDp - 72;
    setBubblePos({
      x: Math.max(8, Math.min(maxX, dragRef.current.startX + dx)),
      y: Math.max(44, Math.min(maxY, dragRef.current.startY + dy)),
    });
  };

  const handleBubblePointerUp = () => {
    if (!dragRef.current.dragging) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;

    if (!wasMoved) {
      handleBubbleTap();
      return;
    }

    if (phoneRef.current) {
      const bounds = phoneRef.current.getBoundingClientRect();
      const center = bubblePos.x + settings.sizeDp / 2;
      const snapRight = center >= bounds.width / 2;
      setBubblePos((prev) => ({
        ...prev,
        x: snapRight ? bounds.width - settings.sizeDp - 10 : 10,
      }));
    }
  };

  // Stats computation matching DictationRepository.kt
  const stats = useMemo(() => {
    const wpm = settings.typingSpeedWpm;
    const today = weekDays[weekDays.length - 1];
    const todaySaved = calculateSavedSeconds(today.words, today.speakingSeconds, wpm);

    const weekWords = weekDays.reduce((acc, d) => acc + d.words, 0);
    const weekSpeak = weekDays.reduce((acc, d) => acc + d.speakingSeconds, 0);
    const weekSaved = calculateSavedSeconds(weekWords, weekSpeak, wpm);

    // Representative monthly/all-time baseline plus live week
    const monthWords = weekWords + 6840;
    const monthSpeak = weekSpeak + 2810;
    const monthSaved = calculateSavedSeconds(monthWords, monthSpeak, wpm);

    const allWords = monthWords + 12450;
    const allSpeak = monthSpeak + 5020;
    const allSaved = calculateSavedSeconds(allWords, allSpeak, wpm);

    const dayBars = weekDays.map((d) => ({
      label: d.label,
      savedSeconds: calculateSavedSeconds(d.words, d.speakingSeconds, wpm),
    }));
    const maxBarSec = Math.max(60, ...dayBars.map((b) => b.savedSeconds));

    return {
      daysUsed: 24,
      totalSessions: 142 + Math.max(0, history.length - INITIAL_HISTORY.length),
      totalWords: allWords,
      totalSpeakSec: allSpeak,
      todaySaved,
      weekSaved,
      monthSaved,
      allSaved,
      dayBars,
      maxBarSec,
    };
  }, [weekDays, settings.typingSpeedWpm, history.length]);

  const readyForBubble = permissions.overlay && permissions.mic;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left column: Interactive Android phone preview */}
      <div className="lg:col-span-5 flex flex-col items-center">
        <div
          ref={phoneRef}
          className="relative w-full max-w-[348px] h-[680px] rounded-[36px] bg-[#F8F9FC] border-[7px] border-slate-900 shadow-xl overflow-hidden flex flex-col select-none"
        >
          {/* Phone status bar */}
          <div className="h-8 px-5 bg-[#F8F9FC] flex items-center justify-between text-[11px] font-medium text-slate-600 shrink-0 tabular-nums">
            <span>9:41</span>
            <div className="w-16 h-4 rounded-full bg-slate-900/90" />
            <span>5G · 92%</span>
          </div>

          {/* Screen content */}
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            {showStats ? (
              <div className="space-y-3.5 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowStats(false)}
                    className="w-9 h-9 rounded-full hover:bg-slate-200/60 flex items-center justify-center text-slate-800 transition-colors"
                    aria-label="Back to Home"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 leading-tight">My stats</h3>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Based on {settings.typingSpeedWpm} words/min typing speed
                    </p>
                  </div>
                </div>

                {/* Highlight card */}
                <div className="rounded-2xl bg-[#4F5BE8] text-white p-4">
                  <p className="text-[11px] text-indigo-100">Total time saved</p>
                  <p className="text-xl font-semibold mt-0.5 tabular-nums">
                    {formatDuration(stats.allSaved)}
                  </p>
                  <p className="text-[11px] text-indigo-200 mt-1">Stored only on your phone.</p>
                </div>

                {/* Breakdown */}
                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">Time saved</p>
                  {[
                    ['Today', formatDuration(stats.todaySaved)],
                    ['This week', formatDuration(stats.weekSaved)],
                    ['This month', formatDuration(stats.monthSaved)],
                    ['All time', formatDuration(stats.allSaved)],
                  ].map(([label, val], idx) => (
                    <div
                      key={label}
                      className={`flex items-center justify-between text-xs ${
                        idx > 0 ? 'pt-2 border-t border-slate-100' : ''
                      }`}
                    >
                      <span className="text-slate-500">{label}</span>
                      <span className="font-semibold text-slate-900 tabular-nums">{val}</span>
                    </div>
                  ))}
                </div>

                {/* 7-day bar chart */}
                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5">
                  <p className="text-xs font-semibold text-slate-900 mb-3">Last 7 days (minutes saved)</p>
                  <div className="h-24 flex items-end justify-between gap-2 px-1">
                    {stats.dayBars.map((bar) => {
                      const pct = Math.max(8, Math.round((bar.savedSeconds / stats.maxBarSec) * 100));
                      return (
                        <div key={bar.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                          <div className="w-full max-w-[20px] h-full bg-[#EEF0FF] rounded-lg flex items-end overflow-hidden">
                            <div
                              className="w-full bg-[#4F5BE8] rounded-lg transition-all duration-300"
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-slate-500">{bar.label}</span>
                          <span className="text-[10px] font-medium text-slate-800 tabular-nums">
                            {Math.floor(bar.savedSeconds / 60)}m
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Totals */}
                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-900">Activity summary</p>
                  {[
                    ['Days used', String(stats.daysUsed)],
                    ['Total dictation sessions', String(stats.totalSessions)],
                    ['Total words dictated', stats.totalWords.toLocaleString()],
                    ['Total time spent speaking', formatDuration(stats.totalSpeakSec)],
                  ].map(([label, val], idx) => (
                    <div
                      key={label}
                      className={`flex items-center justify-between text-xs ${
                        idx > 0 ? 'pt-2 border-t border-slate-100' : ''
                      }`}
                    >
                      <span className="text-slate-500">{label}</span>
                      <span className="font-semibold text-slate-900 tabular-nums">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : tab === 'home' ? (
              <div className="space-y-3.5 pt-1">
                {/* Greeting + My stats */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">Hi Srinath</h3>
                    <p className="text-xs text-slate-500 leading-snug">
                      Speak naturally in English, Hindi, or Indian languages.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowStats(true)}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/90 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <BarChart2 className="w-3.5 h-3.5 text-[#4F5BE8]" />
                    My stats
                  </button>
                </div>

                {/* Bubble control card */}
                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isListening
                          ? 'bg-[#E5484D] text-white'
                          : bubbleActive
                          ? 'bg-[#4F5BE8] text-white'
                          : 'bg-[#EEF0FF] text-[#4F5BE8]'
                      }`}
                    >
                      {bubbleActive ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 leading-tight">
                        {isListening
                          ? 'Listening right now...'
                          : bubbleActive
                          ? 'Floating bubble is active'
                          : 'Floating bubble is off'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        Drag the bubble to any edge. Tap once to speak, tap again or pause to stop.
                      </p>
                    </div>
                  </div>
                  <button
                    disabled={!readyForBubble && !bubbleActive}
                    onClick={() => {
                      if (bubbleActive) {
                        stopListening();
                        setBubbleActive(false);
                      } else {
                        setBubbleActive(true);
                      }
                    }}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold text-white transition-colors ${
                      bubbleActive
                        ? 'bg-slate-900 hover:bg-slate-800'
                        : readyForBubble
                        ? 'bg-[#4F5BE8] hover:bg-[#434ED8]'
                        : 'bg-slate-300 cursor-not-allowed'
                    }`}
                  >
                    {bubbleActive ? 'Hide floating bubble' : 'Show floating bubble'}
                  </button>
                </div>

                {/* On-device privacy note */}
                <div className="rounded-xl bg-[#EEF0FF]/70 px-3 py-2.5 flex items-start gap-2.5">
                  <Lock className="w-3.5 h-3.5 text-[#4F5BE8] mt-0.5 shrink-0" />
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    100% free & private. All settings, history, and stats stay on your phone only. No sign-in, no ads, and no data is sent anywhere.
                  </p>
                </div>

                {/* Test it here */}
                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-900">Test it here</p>
                    {testText.length > 0 && (
                      <button
                        onClick={() => setTestText('')}
                        className="text-[11px] font-medium text-[#4F5BE8] hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    ref={textAreaRef}
                    value={testText}
                    onChange={(e) => setTestText(e.target.value)}
                    rows={3}
                    placeholder="Tap here, then tap the floating bubble to dictate..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#4F5BE8] resize-none select-text"
                  />
                </div>

                {/* Permissions */}
                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">First-time setup</p>
                  {(
                    [
                      ['overlay', '1. Float over other apps'],
                      ['mic', '2. Microphone'],
                      ['notif', '3. Notification'],
                      ['accessibility', '4. Typing helper (Accessibility)'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700 truncate">{label}</span>
                      <button
                        onClick={() =>
                          setPermissions((prev) => ({ ...prev, [key]: !prev[key] }))
                        }
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                          permissions[key]
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'border border-[#4F5BE8] text-[#4F5BE8]'
                        }`}
                      >
                        {permissions[key] ? 'Done' : 'Open'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : tab === 'history' ? (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">Recent dictations</h3>
                    <p className="text-[11px] text-slate-500">Last 50 dictations kept on phone</p>
                  </div>
                  {history.length > 0 && (
                    <button
                      onClick={() => setHistory([])}
                      className="text-xs font-medium text-[#4F5BE8] hover:underline"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {history.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-slate-200/80 p-5 text-center space-y-1">
                    <p className="text-xs font-semibold text-slate-900">No dictations yet</p>
                    <p className="text-[11px] text-slate-500">
                      Tap the floating bubble to record your first note.
                    </p>
                  </div>
                ) : (
                  history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-white border border-slate-200/80 p-3 space-y-2"
                    >
                      <p className="text-xs text-slate-900 leading-relaxed select-text">
                        {item.text}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {item.languageName} · {formatTime(item.timestamp)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              navigator.clipboard?.writeText(item.text).catch(() => {});
                              showToast('Copied to clipboard');
                            }}
                            className="p-1.5 rounded-lg text-[#4F5BE8] hover:bg-indigo-50"
                            aria-label="Copy dictation"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setHistory((prev) => prev.filter((x) => x.id !== item.id))
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Delete dictation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-3.5 pt-1">
                <h3 className="text-base font-semibold text-slate-900">Settings</h3>

                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-900">Bubble opacity</span>
                      <span className="font-semibold text-[#4F5BE8] tabular-nums">
                        {settings.opacity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={settings.opacity}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, opacity: Number(e.target.value) }))
                      }
                      className="w-full accent-[#4F5BE8]"
                    />
                    <p className="text-[10px] text-slate-500">
                      Watch the floating bubble opacity update live.
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-900">Bubble size</span>
                      <span className="font-semibold text-[#4F5BE8] tabular-nums">
                        {settings.sizeDp} dp
                      </span>
                    </div>
                    <input
                      type="range"
                      min={44}
                      max={72}
                      value={settings.sizeDp}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, sizeDp: Number(e.target.value) }))
                      }
                      className="w-full accent-[#4F5BE8]"
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-900">Auto-stop pause</span>
                      <span className="font-semibold text-[#4F5BE8] tabular-nums">
                        {settings.autoStopSec.toFixed(1)} sec
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={4}
                      step={0.5}
                      value={settings.autoStopSec}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, autoStopSec: Number(e.target.value) }))
                      }
                      className="w-full accent-[#4F5BE8]"
                    />
                  </div>

                  <div className="pt-2.5 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-900">Phone typing speed</span>
                      <span className="font-semibold text-[#4F5BE8] tabular-nums">
                        {settings.typingSpeedWpm} WPM
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={80}
                      value={settings.typingSpeedWpm}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, typingSpeedWpm: Number(e.target.value) }))
                      }
                      className="w-full accent-[#4F5BE8]"
                    />
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-900">Start on phone boot</p>
                      <p className="text-[10px] text-slate-500">Show bubble after reboot</p>
                    </div>
                    <button
                      onClick={() =>
                        setSettings((s) => ({ ...s, startOnBoot: !s.startOnBoot }))
                      }
                      className={`w-10 h-6 rounded-full transition-colors p-0.5 ${
                        settings.startOnBoot ? 'bg-[#4F5BE8]' : 'bg-slate-200'
                      }`}
                      aria-label="Toggle start on boot"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          settings.startOnBoot ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-900">Prefer on-device speech</p>
                      <p className="text-[10px] text-slate-500">Offline-first Indian packs</p>
                    </div>
                    <button
                      onClick={() =>
                        setSettings((s) => ({ ...s, preferOnDevice: !s.preferOnDevice }))
                      }
                      className={`w-10 h-6 rounded-full transition-colors p-0.5 ${
                        settings.preferOnDevice ? 'bg-[#4F5BE8]' : 'bg-slate-200'
                      }`}
                      aria-label="Toggle prefer on-device recognition"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          settings.preferOnDevice ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom navigation bar */}
          {!showStats && (
            <div className="h-14 bg-white border-t border-slate-200/80 grid grid-cols-3 shrink-0">
              {(
                [
                  ['home', 'Home', Home],
                  ['history', 'History', History],
                  ['settings', 'Settings', Settings],
                ] as const
              ).map(([id, label, IconComp]) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                      active ? 'text-[#4F5BE8]' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Toast feedback */}
          {toastMessage && (
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 px-3.5 py-2 rounded-xl bg-slate-900/95 text-white text-[11px] font-medium shadow-lg whitespace-nowrap pointer-events-none z-30">
              {toastMessage}
            </div>
          )}

          {/* Draggable floating VoiceBubble overlay */}
          {bubbleActive && (
            <div
              className="absolute z-20 touch-none"
              style={{
                left: `${bubblePos.x}px`,
                top: `${bubblePos.y}px`,
                width: `${settings.sizeDp}px`,
                height: `${settings.sizeDp}px`,
                opacity: settings.opacity / 100,
                transition: dragRef.current.dragging ? 'none' : 'left 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {isListening && (
                <span className="voicebubble-pulse absolute inset-0 rounded-full bg-[#E5484D] pointer-events-none" />
              )}
              <button
                onPointerDown={handleBubblePointerDown}
                onPointerMove={handleBubblePointerMove}
                onPointerUp={handleBubblePointerUp}
                onPointerCancel={handleBubblePointerUp}
                aria-label={isListening ? 'Stop listening' : 'Tap to dictate'}
                className={`relative w-full h-full rounded-full flex items-center justify-center text-white shadow-lg border border-white/30 cursor-grab active:cursor-grabbing transition-colors ${
                  isListening ? 'bg-[#E5484D]' : 'bg-[#4F5BE8] hover:bg-[#434ED8]'
                }`}
              >
                <Mic className="w-1/2 h-1/2" />
              </button>
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500 text-center">
          Drag the bubble anywhere inside the phone to test edge snapping, or tap it to dictate.
        </p>
      </div>

      {/* Right column: Interactive test controls & native Android architecture summary */}
      <div className="lg:col-span-7 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#4F5BE8]">
            Native Android · Kotlin & Jetpack Compose · minSdk 26 · targetSdk 34
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
            VoiceBubble for Srinath
          </h1>
          <p className="text-[15px] text-slate-600 leading-relaxed max-w-2xl">
            A calm, 100% free and on-device floating speech-to-text Android app. Tap the floating mic in WhatsApp, Gmail, Chrome, Word, or Google Docs to speak naturally in Indian English, Hindi, or 8 other Indian languages — typed directly at your cursor in each language’s own script.
          </p>
        </div>

        {/* Quick multilingual dictation triggers for the interactive phone preview */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Try instant multilingual dictation</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap the floating bubble on the phone to use your real microphone, or trigger an Indian-script sample below.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateBlockedField}
                onChange={(e) => setSimulateBlockedField(e.target.checked)}
                className="rounded accent-[#4F5BE8]"
              />
              Simulate banking app fallback
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_DICTATIONS.map((sample, idx) => (
              <button
                key={sample.label}
                onClick={() => {
                  setShowStats(false);
                  setTab('home');
                  setBubbleActive(true);
                  triggerSampleDictation(idx);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-[#EEF0FF] border border-slate-200/80 hover:border-[#4F5BE8]/40 text-xs font-medium text-slate-700 hover:text-[#333CB5] transition-colors whitespace-nowrap"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        {/* Native Android implementation highlights */}
        <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100">
          {[
            {
              title: 'Always-on draggable bubble (SYSTEM_ALERT_WINDOW)',
              detail:
                'Hosted by FloatingBubbleService with FOREGROUND_SERVICE_TYPE_MICROPHONE and FLAG_NOT_FOCUSABLE so tapping never steals cursor focus. Snaps smoothly to the left or right edge and updates opacity (10%–100%) and size live.',
            },
            {
              title: 'Cursor-aware typing in any app (AccessibilityService)',
              detail:
                'VoiceAccessibilityService inserts text at the exact cursor without erasing existing content (ACTION_SET_TEXT + ACTION_SET_SELECTION), falls back to ACTION_PASTE for Google Docs/Word/Chrome, and falls back to a "Copied, tap Paste" toast when a secure app blocks input.',
            },
            {
              title: 'Automatic Indian language detection without a picker',
              detail:
                'Uses Android 13+ EXTRA_ENABLE_LANGUAGE_DETECTION across en-IN, hi-IN, ta-IN, te-IN, kn-IN, ml-IN, mr-IN, bn-IN, gu-IN, and pa-IN with automatic punctuation and on-device preference. Older Android versions automatically try en-IN and fall back to hi-IN.',
            },
            {
              title: 'Private Room + DataStore storage with My Stats',
              detail:
                'Tracks days used, sessions, words, speaking duration, time saved at your configurable WPM (default 35 WPM), 7-day bar chart, and your last 50 dictations — all stored strictly on your phone.',
            },
          ].map((item) => (
            <div key={item.title} className="p-4 flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-[#EEF0FF] text-[#4F5BE8] flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3 h-3" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
