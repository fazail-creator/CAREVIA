import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { getT, type TranslationKey } from "../i18n/translations";
import type { AccessibilitySettings, LanguageCode } from "../types/carevia";

export type SpeechRatePreset = 0.85 | 1.0 | 1.15 | 1.35 | 1.6;
export type ThemeMode = "light" | "dark";

export const SPEECH_RATE_PRESETS: { value: SpeechRatePreset; label: string; wpmHint: string }[] = [
  { value: 0.85, label: "0.85×", wpmHint: "Slow · ~145 WPM" },
  { value: 1.0, label: "1.0×", wpmHint: "Standard (W3C Default) · ~165 WPM" },
  { value: 1.15, label: "1.15×", wpmHint: "Brisk · ~195 WPM" },
  { value: 1.35, label: "1.35×", wpmHint: "Fast · ~235 WPM" },
  { value: 1.6, label: "1.6×", wpmHint: "Screen Reader · ~290 WPM" },
];

export interface VisualToast {
  id: number;
  title: string;
  message: string;
  tone: "success" | "info" | "warning";
}

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  theme: ThemeMode;
  speechRate: SpeechRatePreset;
  isSpeaking: boolean;
  liveAnnouncement: string;
  gslText: string;
  gslNonce: number;
  toast: VisualToast | null;
  t: (key: TranslationKey) => string;
  hydrateFromUser: (userId: number, serverSettings: AccessibilitySettings) => void;
  updateSetting: <K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K],
    announceText?: string
  ) => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSpeechRate: (rate: SpeechRatePreset) => void;
  sendToGsl: (text: string) => void;
  cycleTextScale: () => Promise<void>;
  toggleLanguage: () => Promise<void>;
  speak: (text: string, force?: boolean) => void;
  stopSpeaking: () => void;
  announce: (title: string, message: string, tone?: "success" | "info" | "warning", forceSpeak?: boolean) => void;
  dismissToast: () => void;
}

const DEFAULT_SETTINGS: AccessibilitySettings = {
  language: "en",
  audio_guide: false,
  sign_language_mode: false,
  high_contrast: false,
  text_scale: 100,
  easy_read: false,
  notification_channel: "sms",
};

const RATE_STORAGE_KEY = "carevia_speech_rate_v2";
const THEME_STORAGE_KEY = "carevia_theme_v1";

function loadSavedTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function loadSavedRate(): SpeechRatePreset {
  if (typeof window === "undefined") return 1.0;
  const raw = Number(window.localStorage.getItem(RATE_STORAGE_KEY));
  if ([0.85, 1, 1.15, 1.35, 1.6].includes(raw)) {
    return raw as SpeechRatePreset;
  }
  return 1.0; // W3C Web Speech API industry standard default (~165 WPM)
}

/**
 * Formats fintech symbols and abbreviations for natural, clear TTS pronunciation.
 */
function normalizeForSpeech(raw: string): string {
  return raw
    .replace(/GHS\s*([0-9][0-9,]*(?:\.[0-9]+)?)/gi, "$1 Ghana Cedis")
    .replace(/\bMoMo\b/g, "Mobile Money")
    .replace(/\bDACF\b/g, "District Disability Fund")
    .replace(/\bKYC\b/g, "K Y C")
    .replace(/\bGSL\b/g, "Ghanaian Sign Language")
    .replace(/(\d+)\s*\/\s*(\d+)/g, "$1 out of $2")
    .replace(/[→➔]/g, " to ")
    .replace(/[·•|]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Picks the clearest, loudest, most natural English voice available on the OS/browser.
 * Avoids muffled fallback voices caused by unsupported locale tags like `en-GH`.
 */
function pickBestEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const preferredNames = [
    "Google UK English Female",
    "Google US English",
    "Samantha",
    "Daniel",
    "Karen",
    "Moira",
    "Serena",
    "Microsoft Aria",
    "Microsoft Jenny",
    "Microsoft Sonia",
  ];
  for (const name of preferredNames) {
    const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (match) return match;
  }
  const enLocal = voices.find((v) => v.lang.toLowerCase().startsWith("en") && v.localService);
  if (enLocal) return enLocal;
  return voices.find((v) => v.lang.toLowerCase().startsWith("en")) || voices[0];
}

/**
 * Extracts a concise, TalkBack/VoiceOver-style spoken label from any clicked UI element.
 */
function getElementAnnouncement(target: HTMLElement): string | null {
  if (target.closest("[data-silent-click='true']")) return null;

  // 1. Interactive controls (button, link, input, select, textarea, tab, switch)
  const interactive = target.closest(
    "button, a, input, select, textarea, label, [role='button'], [role='tab'], [role='menuitem']"
  ) as HTMLElement | null;

  if (interactive) {
    if (interactive.dataset.silentClick === "true") return null;

    // Input / Select / Textarea
    if (interactive instanceof HTMLInputElement) {
      const associatedLabel = interactive.id
        ? document.querySelector(`label[for="${CSS.escape(interactive.id)}"]`)?.textContent?.trim()
        : interactive.closest("label")?.querySelector("strong")?.textContent?.trim();
      const name = interactive.getAttribute("aria-label") || associatedLabel || interactive.placeholder || "Input";

      if (interactive.type === "checkbox") {
        return `${name}, ${interactive.checked ? "checked" : "unchecked"}`;
      }
      if (interactive.type === "password") {
        return `${name}, PIN field, masked for privacy`;
      }
      const val = interactive.value ? `, current value ${interactive.value}` : "";
      return `${name}, field${val}`;
    }

    if (interactive instanceof HTMLSelectElement) {
      const associatedLabel = interactive.id
        ? document.querySelector(`label[for="${CSS.escape(interactive.id)}"]`)?.textContent?.trim()
        : "";
      const name = interactive.getAttribute("aria-label") || associatedLabel || "Selection";
      const chosen = interactive.options[interactive.selectedIndex]?.text || "";
      return `${name}, ${chosen}`;
    }

    if (interactive instanceof HTMLTextAreaElement) {
      const associatedLabel = interactive.id
        ? document.querySelector(`label[for="${CSS.escape(interactive.id)}"]`)?.textContent?.trim()
        : "";
      return `${interactive.getAttribute("aria-label") || associatedLabel || "Text area"}, text field`;
    }

    // Labels wrapping a checkbox (let the checkbox's own change/click announce cleanly)
    if (interactive instanceof HTMLLabelElement && interactive.querySelector("input[type='checkbox']")) {
      const cb = interactive.querySelector("input[type='checkbox']") as HTMLInputElement;
      const title = interactive.querySelector("strong")?.textContent?.trim() || interactive.textContent?.trim() || "";
      // On label click, checkbox flips immediately after, so report upcoming state
      return `${title}, ${!cb.checked ? "checked" : "unchecked"}`;
    }

    // Buttons / Links / Tabs
    const ariaLabel = interactive.getAttribute("aria-label");
    const text = (ariaLabel || interactive.innerText || interactive.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) return null;
    // Don't read "Stop" aloud when cancelling speech
    if (/^stop$/i.test(text)) return null;

    const pressed = interactive.getAttribute("aria-pressed");
    const selected = interactive.getAttribute("aria-selected");
    const state =
      pressed === "true" || selected === "true"
        ? ", selected"
        : pressed === "false"
          ? ", not selected"
          : "";
    return `${text}${state}`;
  }

  // 2. Non-button readable financial blocks (clicking any metric card, balance hero, ledger row, or panel reads it!)
  const readableBlock = target.closest(
    ".metric-card, .ledger-row-item, .panel-dark, .notice-bar, .a11y-context-strip, .inset-box, .panel"
  ) as HTMLElement | null;

  if (readableBlock) {
    const rawText = (readableBlock.innerText || readableBlock.textContent || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!rawText) return null;
    // Keep card click readouts crisp & focused (max ~240 chars so it's never overwhelming)
    return rawText.length > 240 ? `${rawText.slice(0, 240)}` : rawText;
  }

  return null;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_SETTINGS);
  const [theme, setThemeState] = useState<ThemeMode>(loadSavedTheme);
  const [speechRate, setSpeechRateState] = useState<SpeechRatePreset>(loadSavedRate);
  const [activeUserId, setActiveUserId] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [gslText, setGslText] = useState("Welcome to Carevia Fair Financial Passport");
  const [gslNonce, setGslNonce] = useState(0);
  const [toast, setToast] = useState<VisualToast | null>(null);

  const sendToGsl = useCallback((text: string) => {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;
    setGslText(clean);
    setGslNonce((n) => n + 1);
  }, []);

  const toastTimerRef = useRef<number | null>(null);
  const selectedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const lastExplicitSpeakAtRef = useRef<number>(0);

  // Load & cache the clearest available browser/OS voice
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const refreshVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      selectedVoiceRef.current = pickBestEnglishVoice(voices);
    };
    refreshVoices();
    window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", refreshVoices);
    };
  }, []);

  // Sync accessibility attributes & theme to <html> + PWA theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.language === "dag" ? "dag" : "en";
    root.dataset.theme = theme;
    root.dataset.contrast = settings.high_contrast ? "high" : "standard";
    root.dataset.textScale = String(settings.text_scale);
    root.dataset.easyRead = settings.easy_read ? "true" : "false";
    root.dataset.gsl = settings.sign_language_mode ? "true" : "false";

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", settings.high_contrast ? "#06080A" : theme === "dark" ? "#090F17" : "#0B131E");
    }
  }, [settings, theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      }
      return next;
    });
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakInternal = useCallback(
    (text: string, force: boolean, overrideRate?: number) => {
      const cleaned = normalizeForSpeech(text);
      if (!cleaned) return;

      // Always populate ARIA live region for Android TalkBack / iOS VoiceOver
      setLiveAnnouncement(cleaned);

      if (!force && !settings.audio_guide) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleaned);
        if (selectedVoiceRef.current) {
          utterance.voice = selectedVoiceRef.current;
          utterance.lang = selectedVoiceRef.current.lang;
        } else {
          utterance.lang = "en-GB";
        }
        utterance.volume = 1.0; // Full clarity & loudness
        utterance.pitch = 1.0;
        // W3C default 1.0x (~165 WPM); slightly gentler 0.9x in Easy Read when at default
        const effectiveRate = overrideRate ?? (settings.easy_read && speechRate === 1.0 ? 0.9 : speechRate);
        utterance.rate = effectiveRate;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [settings.audio_guide, settings.easy_read, speechRate]
  );

  const speak = useCallback(
    (text: string, force = false) => {
      lastExplicitSpeakAtRef.current = Date.now();
      speakInternal(text, force);
    },
    [speakInternal]
  );

  const setSpeechRate = useCallback(
    (rate: SpeechRatePreset) => {
      setSpeechRateState(rate);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(RATE_STORAGE_KEY, String(rate));
      }
      lastExplicitSpeakAtRef.current = Date.now();
      speakInternal(`Voice speed set to ${rate} times.`, true, rate);
    },
    [speakInternal]
  );

  // GLOBAL CLICK & CONTROL NARRATOR (Feeds Audio Guide AND/OR GSL Interpreter Window!)
  useEffect(() => {
    if (!settings.audio_guide && !settings.sign_language_mode) return;

    const handleGlobalClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      // Ignore clicks inside the GSL floating window itself so controls don't re-trigger translation
      if (target.closest("[data-gsl-widget='true']")) return;

      const phrase = getElementAnnouncement(target);
      if (!phrase) return;

      if (settings.sign_language_mode) {
        sendToGsl(phrase);
      }

      if (settings.audio_guide) {
        const clickTime = Date.now();
        window.setTimeout(() => {
          if (lastExplicitSpeakAtRef.current >= clickTime) return;
          speakInternal(phrase, true);
        }, 65);
      }
    };

    const handleGlobalChange = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (!target || target.closest("[data-gsl-widget='true']")) return;
      if (target instanceof HTMLSelectElement) {
        const phrase = getElementAnnouncement(target);
        if (phrase) {
          if (settings.sign_language_mode) sendToGsl(phrase);
          if (settings.audio_guide) {
            lastExplicitSpeakAtRef.current = Date.now();
            speakInternal(phrase, true);
          }
        }
      }
    };

    const handleKeyboardFocus = (ev: FocusEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target || target.closest("[data-gsl-widget='true']") || !target.matches(":focus-visible")) return;
      const phrase = getElementAnnouncement(target);
      if (phrase) {
        if (settings.sign_language_mode) sendToGsl(phrase);
        if (settings.audio_guide) speakInternal(phrase, true);
      }
    };

    document.addEventListener("click", handleGlobalClick, true);
    document.addEventListener("change", handleGlobalChange, true);
    document.addEventListener("focusin", handleKeyboardFocus, true);
    return () => {
      document.removeEventListener("click", handleGlobalClick, true);
      document.removeEventListener("change", handleGlobalChange, true);
      document.removeEventListener("focusin", handleKeyboardFocus, true);
    };
  }, [settings.audio_guide, settings.sign_language_mode, sendToGsl, speakInternal]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  const announce = useCallback(
    (title: string, message: string, tone: "success" | "info" | "warning" = "info", forceSpeak = false) => {
      const nextToast: VisualToast = { id: Date.now(), title, message, tone };
      setToast(nextToast);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast((cur) => (cur?.id === nextToast.id ? null : cur));
      }, settings.sign_language_mode ? 7000 : 4800);

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(settings.sign_language_mode ? [80, 40, 80] : 40);
        } catch {
          // ignore
        }
      }

      if (settings.sign_language_mode) {
        sendToGsl(`${title}. ${message}`);
      }
      speak(`${title}. ${message}`, forceSpeak);
    },
    [settings.sign_language_mode, sendToGsl, speak]
  );

  const hydrateFromUser = useCallback((userId: number, serverSettings: AccessibilitySettings) => {
    setActiveUserId(userId);
    setSettings({
      ...DEFAULT_SETTINGS,
      ...serverSettings,
      language: serverSettings.language === "dag" ? "dag" : "en",
      text_scale:
        serverSettings.text_scale === 200
          ? 200
          : serverSettings.text_scale === 150
            ? 150
            : 100,
    });
  }, []);

  const updateSetting = useCallback(
    async <K extends keyof AccessibilitySettings>(
      key: K,
      value: AccessibilitySettings[K],
      announceText?: string
    ) => {
      setSettings((prev) => ({ ...prev, [key]: value }));

      if (key === "audio_guide" && value === false) {
        stopSpeaking();
      }

      if (announceText) {
        const shouldForceSpeak = key === "audio_guide" && value === true;
        announce("Accessibility updated", announceText, "info", shouldForceSpeak);
      }

      if (activeUserId) {
        try {
          await api.updateAccessibility(activeUserId, { [key]: value });
        } catch {
          // optimistic state preserved
        }
      }
    },
    [activeUserId, announce, stopSpeaking]
  );

  const cycleTextScale = useCallback(async () => {
    const next: 100 | 150 | 200 =
      settings.text_scale === 100 ? 150 : settings.text_scale === 150 ? 200 : 100;
    await updateSetting("text_scale", next, `Text size set to ${next} percent.`);
  }, [settings.text_scale, updateSetting]);

  const toggleLanguage = useCallback(async () => {
    const next: LanguageCode = settings.language === "en" ? "dag" : "en";
    await updateSetting(
      "language",
      next,
      next === "dag" ? "Language switched to Dagbani." : "Language switched to English."
    );
  }, [settings.language, updateSetting]);

  const t = useMemo(() => getT(settings.language), [settings.language]);

  const value = useMemo<AccessibilityContextValue>(
    () => ({
      settings,
      theme,
      speechRate,
      isSpeaking,
      liveAnnouncement,
      gslText,
      gslNonce,
      toast,
      t,
      hydrateFromUser,
      updateSetting,
      setTheme,
      toggleTheme,
      setSpeechRate,
      sendToGsl,
      cycleTextScale,
      toggleLanguage,
      speak,
      stopSpeaking,
      announce,
      dismissToast,
    }),
    [
      settings,
      theme,
      speechRate,
      isSpeaking,
      liveAnnouncement,
      gslText,
      gslNonce,
      toast,
      t,
      hydrateFromUser,
      updateSetting,
      setTheme,
      toggleTheme,
      setSpeechRate,
      sendToGsl,
      cycleTextScale,
      toggleLanguage,
      speak,
      stopSpeaking,
      announce,
      dismissToast,
    ]
  );

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error("useAccessibility must be used inside AccessibilityProvider");
  }
  return ctx;
}
