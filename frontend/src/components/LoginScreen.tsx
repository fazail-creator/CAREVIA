import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Hand,
  Moon,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAccessibility } from "../context/AccessibilityContext";
import type { TranslationKey } from "../i18n/translations";
import { api } from "../lib/api";
import { PublicGslVideoModal } from "./PublicGslVideoModal";
import type { Persona } from "../types/carevia";

interface LoginScreenProps {
  personas: Persona[];
  loading: boolean;
  error: string | null;
  onLogin: (persona: Persona) => void;
  onOpenRegister: () => void;
  onOpenAccessibility: () => void;
  onInstallApp: () => void;
  showInstallButton: boolean;
  onRetry: () => void;
}

interface HeroSlide {
  src: string;
  alt: string;
  objectPosition: string;
  eyebrowKey: TranslationKey;
  headlineKey: TranslationKey;
  copyKey: TranslationKey;
  caption: string;
  credit: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    src: "/slides/slide-mobility.jpg",
    alt: "A Ghanaian man riding a hand-powered tricycle wheelchair along a red-earth road in Ghana",
    objectPosition: "center 38%",
    eyebrowKey: "slide1Eyebrow",
    headlineKey: "slide1Headline",
    copyKey: "slide1Copy",
    caption: "Ghana · Independent mobility & fair working capital",
    credit: "Photo: Amuzujoe · CC BY-SA 4.0",
  },
  {
    src: "/slides/slide-vision.jpg",
    alt: "A visually impaired man in traditional attire walking independently with a white cane on a sunlit street in Ghana",
    objectPosition: "center 32%",
    eyebrowKey: "slide2Eyebrow",
    headlineKey: "slide2Headline",
    copyKey: "slide2Copy",
    caption: "Ghana · Independent navigation & spoken financial control",
    credit: "Photo: Amuzujoe · CC BY-SA 4.0",
  },
  {
    src: "/slides/slide-gsl.jpg",
    alt: "A Ghanaian sign language communicator signing Ghanaian Sign Language during a workshop in Winneba, Ghana",
    objectPosition: "center 24%",
    eyebrowKey: "slide3Eyebrow",
    headlineKey: "slide3Headline",
    copyKey: "slide3Copy",
    caption: "Winneba, Ghana · Ghanaian Sign Language accessibility",
    credit: "Photo: Uprising Man · CC BY-SA 4.0",
  },
];

const SLIDE_INTERVAL_MS = 6500;

function getInitials(name: string): string {
  const parts = name.replace(/^(Dr\.|Mrs\.|Mr\.|Ms\.)\s*/i, "").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase();
}

function getRoleSummary(p: Persona): string {
  if (p.role === "admin") return "Carevia Admin · Governance, KYC & Appeals";
  if (p.role === "lender") return "Bonzali Rural Bank · Underwriting Portal";
  if (p.role === "dacf_officer") return "Tamale DACF · Grant & Impact Portal";
  if (p.accessibility.audio_guide) return `${p.district} · ${p.business_type} · Audio Mode`;
  if (p.accessibility.sign_language_mode) return `${p.district} · ${p.business_type} · GSL Mode`;
  return `${p.district} · ${p.business_type}`;
}

export function LoginScreen({
  personas,
  loading,
  error,
  onLogin,
  onOpenRegister,
  onOpenAccessibility,
  onInstallApp,
  showInstallButton,
  onRetry,
}: LoginScreenProps) {
  const { settings, theme, t, toggleTheme, updateSetting } = useAccessibility();
  const [phone, setPhone] = useState("0244100001");
  const [pin, setPin] = useState("1234");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [slideIdx, setSlideIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showGslVideo, setShowGslVideo] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setIsPaused(true);
    }
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [isPaused]);

  const activeSlide = HERO_SLIDES[slideIdx];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleaned = phone.trim().replace(/\s+/g, "");
    const cleanedPin = pin.trim();
    if (cleanedPin.length < 4) {
      setFormError("Enter your 4-digit Carevia PIN (default demo PIN is 1234).");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.login(cleaned, cleanedPin);
      onLogin(res.user);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Could not sign in. Check your phone number and 4-digit PIN."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      {/* Left Column: Sign-In */}
      <main id="main-content" className="auth-left" aria-label={t("loginHeading")}>
        <div className="auth-top-bar">
          <div className="brand-wordmark">
            <div className="brand-square" aria-hidden="true">
              <Check size={18} strokeWidth={3} />
            </div>
            <div className="brand-text-group">
              <span className="brand-title">{t("brandName")}</span>
              <span className="brand-caption">{t("brandCaption")}</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? t("a11yLightMode") : t("a11yDarkMode")}
              title={theme === "dark" ? t("a11yLightMode") : t("a11yDarkMode")}
            >
              {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>
            {showInstallButton && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onInstallApp}
                title={t("installApp")}
              >
                <Download size={14} aria-hidden="true" />
                <span>{t("installApp")}</span>
              </button>
            )}
            <button
              type="button"
              data-silent-click="true"
              className={`btn btn-sm ${settings.audio_guide ? "btn-primary" : "btn-ghost"}`}
              aria-pressed={settings.audio_guide}
              onClick={() =>
                updateSetting(
                  "audio_guide",
                  !settings.audio_guide,
                  !settings.audio_guide
                    ? "Voice Guide turned on. Welcome to Carevia. Every click, form field, and demo account will be spoken aloud."
                    : "Voice Guide turned off."
                )
              }
            >
              {settings.audio_guide ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
              <span>{settings.audio_guide ? t("voiceOn") : t("voiceBtn")}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenAccessibility}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>{t("accessibilityBtn")}</span>
            </button>
          </div>
        </div>

        <div className="auth-form-container">
          <h1 className="auth-heading">{t("loginHeading")}</h1>
          <p className="auth-sub">{t("loginSub")}</p>

          {/* Public View Ghanaian Sign Language (GSL) Explainer Video Card */}
          <button
            type="button"
            className="public-gsl-video-card"
            onClick={() => setShowGslVideo(true)}
            aria-label={t("loginGslTitle")}
          >
            <span className="public-gsl-thumb" aria-hidden="true">
              <Play size={16} fill="currentColor" />
              <span>0:44</span>
            </span>
            <span className="public-gsl-meta">
              <strong>
                <Hand size={14} aria-hidden="true" /> {t("loginGslTitle")}
              </strong>
              <span>{t("loginGslSub")}</span>
            </span>
          </button>

          {(error || formError) && (
            <div className="notice-bar red" role="alert" style={{ marginBottom: 16 }}>
              <span>{formError || error}</span>
              {error && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
                  Retry
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-phone">{t("loginPhoneLabel")}</label>
              <input
                id="login-phone"
                type="tel"
                autoComplete="tel"
                placeholder="0244 100 001"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-pin">{t("loginPinLabel")}</label>
              <input
                id="login-pin"
                type="password"
                maxLength={6}
                autoComplete="current-password"
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={loading || submitting || personas.length === 0}
              style={{ marginTop: 6 }}
            >
              <span>{loading || submitting ? t("loginConnecting") : t("loginSignInBtn")}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>

          <div
            style={{
              marginTop: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.84rem",
            }}
          >
            <span style={{ color: "var(--ink-500)" }}>{t("loginNewToCarevia")}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: "var(--ink-950)", fontWeight: 600 }}
              onClick={onOpenRegister}
            >
              {t("loginCreateAccount")}
            </button>
          </div>

          <div className="auth-divider">{t("loginQuickDemo")}</div>
          <div className="demo-accounts-grid" aria-label={t("loginQuickDemo")}>
            {personas.map((p) => {
              const suspended = p.is_active === false;
              return (
                <button
                  key={p.id}
                  type="button"
                  className="demo-account-row"
                  disabled={suspended}
                  style={suspended ? { opacity: 0.55, cursor: "not-allowed" } : undefined}
                  onClick={() => {
                    if (suspended) {
                      setFormError(`${p.full_name}'s account is currently suspended by Super Admin.`);
                      return;
                    }
                    onLogin(p);
                  }}
                >
                  <div className="demo-account-left">
                    <span className="avatar-circle" aria-hidden="true">
                      {getInitials(p.full_name)}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <span className="demo-account-name">
                        {p.full_name} {suspended ? "(Suspended)" : ""}
                      </span>
                      <span className="demo-account-role">{getRoleSummary(p)}</span>
                    </div>
                  </div>
                  <ChevronRight size={16} style={{ color: "var(--ink-400)", flexShrink: 0 }} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        <footer className="auth-footer">
          <span>{t("loginFooterLeft")}</span>
          <span>{t("loginFooterRight")}</span>
        </footer>
      </main>

      {/* Right Column: Editorial Real-Life Documentary Slideshow */}
      <aside
        className="auth-right auth-right-slideshow"
        aria-roledescription="carousel"
        aria-label="Entrepreneurs and accessibility inclusion in Ghana"
      >
        <div className="slideshow-bg-layer" aria-hidden="true">
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              className={`slideshow-img ${idx === slideIdx ? "is-active" : ""}`}
              style={{ objectPosition: slide.objectPosition }}
              loading={idx === 0 ? "eager" : "lazy"}
            />
          ))}
          <div className="slideshow-scrim" />
        </div>

        <div className="slideshow-top">
          <span className="tag tag-dark">{t("loginRightBadge")}</span>

          <div className="slideshow-controls" aria-label="Slideshow controls">
            <button
              type="button"
              className="slide-gsl-cta"
              onClick={() => setShowGslVideo(true)}
            >
              <Hand size={14} aria-hidden="true" />
              <span>{t("loginGslVideoBtn")}</span>
            </button>
            <button
              type="button"
              className="slide-ctrl-btn"
              onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
              aria-label="Previous photo"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="slide-ctrl-btn"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? "Play slideshow" : "Pause slideshow"}
            >
              {isPaused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="slide-ctrl-btn"
              onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
              aria-label="Next photo"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="auth-right-content slideshow-overlay-content">
          <div className="auth-eyebrow">{t(activeSlide.eyebrowKey)}</div>
          <h2 className="auth-hero-title">{t(activeSlide.headlineKey)}</h2>
          <p className="auth-hero-copy">{t(activeSlide.copyKey)}</p>

          <div className="auth-metrics-strip">
            <div>
              <span className="auth-metric-val tabular">0%</span>
              <span className="auth-metric-label">{t("metricDisabilityWeight")}</span>
            </div>
            <div>
              <span className="auth-metric-val">3-Layer</span>
              <span className="auth-metric-label">{t("metricThreeLayer")}</span>
            </div>
            <div>
              <span className="auth-metric-val">GHS</span>
              <span className="auth-metric-label">{t("metricWalletsLinked")}</span>
            </div>
          </div>
        </div>

        <div className="slideshow-bottom">
          <div className="slide-progress-bars" role="tablist" aria-label="Choose slide">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.src}
                type="button"
                role="tab"
                aria-selected={idx === slideIdx}
                aria-label={`Slide ${idx + 1}: ${s.caption}`}
                className={`slide-bar-track ${idx === slideIdx ? "active" : ""} ${idx < slideIdx ? "visited" : ""}`}
                onClick={() => setSlideIdx(idx)}
              >
                <span
                  key={idx === slideIdx ? `fill-${slideIdx}-${isPaused}` : `idle-${idx}`}
                  className={`slide-bar-fill ${idx === slideIdx && !isPaused ? "animating" : ""}`}
                />
              </button>
            ))}
          </div>

          <div className="slideshow-caption-row">
            <span>{activeSlide.caption}</span>
            <span className="slideshow-credit">{activeSlide.credit}</span>
          </div>
        </div>
      </aside>

      {showGslVideo && <PublicGslVideoModal onClose={() => setShowGslVideo(false)} />}
    </div>
  );
}
