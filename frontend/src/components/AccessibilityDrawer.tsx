import {
  BookOpen,
  Contrast,
  Gauge,
  Hand,
  Languages,
  Moon,
  Play,
  Square,
  Sun,
  Type,
  Volume2,
  X,
} from "lucide-react";
import { SPEECH_RATE_PRESETS, useAccessibility } from "../context/AccessibilityContext";

interface AccessibilityDrawerProps {
  onClose: () => void;
  onReadScreen: () => void;
}

export function AccessibilityDrawer({ onClose, onReadScreen }: AccessibilityDrawerProps) {
  const {
    settings,
    theme,
    speechRate,
    isSpeaking,
    t,
    updateSetting,
    setTheme,
    setSpeechRate,
    toggleLanguage,
    stopSpeaking,
  } = useAccessibility();

  const activePreset = SPEECH_RATE_PRESETS.find((p) => p.value === speechRate);

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <div>
            <h2 id="a11y-drawer-title">{t("a11yDrawerTitle")}</h2>
            <p className="panel-sub">{t("a11yDrawerSub")}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close accessibility settings"
          >
            <X size={18} />
          </button>
        </div>

        {/* Spoken Audio Action */}
        <div className="inset-box">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div>
              <strong style={{ fontSize: "0.86rem" }}>{t("a11yReadAloudTitle")}</strong>
              <p className="panel-sub" style={{ marginTop: 2 }}>
                {t("a11yReadAloudSub")}
              </p>
            </div>
            <button
              type="button"
              data-silent-click="true"
              className="btn btn-primary btn-sm"
              onClick={() => (isSpeaking ? stopSpeaking() : onReadScreen())}
            >
              {isSpeaking ? <Square size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              <span>{isSpeaking ? t("stopBtn") : t("a11yReadNow")}</span>
            </button>
          </div>
        </div>

        {/* Voice Speed Presets */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
            <span className="label-overline">
              <Gauge size={13} aria-hidden="true" /> {t("a11yVoiceSpeed")}
            </span>
            <span style={{ fontSize: "0.74rem", color: "var(--ink-500)" }}>
              {activePreset?.wpmHint}
            </span>
          </div>
          <div className="segmented" role="group" aria-label={t("a11yVoiceSpeed")}>
            {SPEECH_RATE_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                data-silent-click="true"
                className={speechRate === preset.value ? "active" : ""}
                onClick={() => setSpeechRate(preset.value)}
                title={preset.wpmHint}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Appearance Theme (Light / Dark) */}
        <div>
          <span className="label-overline" style={{ marginBottom: 8 }}>
            {theme === "dark" ? <Moon size={13} aria-hidden="true" /> : <Sun size={13} aria-hidden="true" />}{" "}
            {t("a11yAppearance")}
          </span>
          <div className="segmented" role="group" aria-label={t("a11yAppearance")}>
            <button
              type="button"
              className={theme === "light" ? "active" : ""}
              onClick={() => setTheme("light")}
            >
              {t("a11yLightMode")}
            </button>
            <button
              type="button"
              className={theme === "dark" ? "active" : ""}
              onClick={() => setTheme("dark")}
            >
              {t("a11yDarkMode")}
            </button>
          </div>
        </div>

        {/* Language Toggle */}
        <div>
          <span className="label-overline" style={{ marginBottom: 8 }}>
            <Languages size={13} aria-hidden="true" /> {t("a11yLanguage")}
          </span>
          <div className="segmented" role="group" aria-label={t("a11yLanguage")}>
            <button
              type="button"
              className={settings.language === "en" ? "active" : ""}
              onClick={() => {
                if (settings.language !== "en") void toggleLanguage();
              }}
            >
              English (Ghana)
            </button>
            <button
              type="button"
              className={settings.language === "dag" ? "active" : ""}
              onClick={() => {
                if (settings.language !== "dag") void toggleLanguage();
              }}
            >
              Dagbani
            </button>
          </div>
        </div>

        {/* Text Scale */}
        <div>
          <span className="label-overline" style={{ marginBottom: 8 }}>
            <Type size={13} aria-hidden="true" /> {t("a11yTextSize")}
          </span>
          <div className="segmented" role="group" aria-label={t("a11yTextSize")}>
            {([100, 150, 200] as const).map((scale) => (
              <button
                key={scale}
                type="button"
                className={settings.text_scale === scale ? "active" : ""}
                onClick={() =>
                  updateSetting("text_scale", scale, `Text size set to ${scale} percent.`)
                }
              >
                {scale}%
              </button>
            ))}
          </div>
        </div>

        {/* Switches */}
        <div style={{ borderTop: "1px solid var(--border)" }}>
          <label className="switch-row">
            <div>
              <strong>
                <Volume2 size={14} aria-hidden="true" /> {t("a11yClickVoiceTitle")}
              </strong>
              <span>{t("a11yClickVoiceSub")}</span>
            </div>
            <input
              type="checkbox"
              checked={settings.audio_guide}
              onChange={(e) =>
                updateSetting(
                  "audio_guide",
                  e.target.checked,
                  e.target.checked
                    ? "Audio Guide enabled. Every button, tab, and dashboard card will now be spoken aloud."
                    : "Audio Guide disabled."
                )
              }
            />
          </label>

          <label className="switch-row">
            <div>
              <strong>
                <Hand size={14} aria-hidden="true" /> {t("a11yGslTitle")}
              </strong>
              <span>{t("a11yGslSub")}</span>
            </div>
            <input
              type="checkbox"
              checked={settings.sign_language_mode}
              onChange={(e) =>
                updateSetting(
                  "sign_language_mode",
                  e.target.checked,
                  e.target.checked ? "Deaf and GSL visual mode enabled." : "GSL mode disabled."
                )
              }
            />
          </label>

          <label className="switch-row">
            <div>
              <strong>
                <Contrast size={14} aria-hidden="true" /> {t("a11yContrastTitle")}
              </strong>
              <span>{t("a11yContrastSub")}</span>
            </div>
            <input
              type="checkbox"
              checked={settings.high_contrast}
              onChange={(e) =>
                updateSetting(
                  "high_contrast",
                  e.target.checked,
                  e.target.checked ? "High contrast enabled." : "Standard theme enabled."
                )
              }
            />
          </label>

          <label className="switch-row">
            <div>
              <strong>
                <BookOpen size={14} aria-hidden="true" /> {t("a11yEasyReadTitle")}
              </strong>
              <span>{t("a11yEasyReadSub")}</span>
            </div>
            <input
              type="checkbox"
              checked={settings.easy_read}
              onChange={(e) =>
                updateSetting(
                  "easy_read",
                  e.target.checked,
                  e.target.checked ? "Easy Read enabled." : "Standard reading mode enabled."
                )
              }
            />
          </label>
        </div>

        <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
          {t("doneBtn")}
        </button>
      </div>
    </div>
  );
}
