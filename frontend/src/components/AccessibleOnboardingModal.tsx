import React, { useState } from "react";
import { CheckCircle2, Lock, MessageSquare, ShieldCheck, X } from "lucide-react";
import { useAccessibility } from "../context/AccessibilityContext";
import { api } from "../lib/api";
import type { Persona } from "../types/carevia";

interface AccessibleOnboardingModalProps {
  onClose: () => void;
  onRegistered: (user: Persona) => void;
}

export function AccessibleOnboardingModal({
  onClose,
  onRegistered,
}: AccessibleOnboardingModalProps) {
  const { settings, announce, updateSetting } = useAccessibility();
  const [step, setStep] = useState<1 | 2>(1);

  const [language, setLanguage] = useState<"en" | "dag">(settings.language);
  const [audioGuide, setAudioGuide] = useState(settings.audio_guide);
  const [gslMode, setGslMode] = useState(settings.sign_language_mode);
  const [highContrast, setHighContrast] = useState(settings.high_contrast);
  const [textScale, setTextScale] = useState<100 | 150 | 200>(settings.text_scale);
  const [easyRead, setEasyRead] = useState(settings.easy_read);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [otpSentMsg, setOtpSentMsg] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [pin, setPin] = useState("1234");
  const [district, setDistrict] = useState("Tamale");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("Shea Butter Processing");
  const [ghanaCard, setGhanaCard] = useState("GHA-729001122-4");
  const [walletProvider, setWalletProvider] = useState<"MTN MoMo" | "Telecel Cash" | "AT Money">("MTN MoMo");
  const [consentMoMo, setConsentMoMo] = useState(true);
  const [disabilityType, setDisabilityType] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyStep1 = async () => {
    await updateSetting("language", language);
    await updateSetting("audio_guide", audioGuide);
    await updateSetting("sign_language_mode", gslMode);
    await updateSetting("high_contrast", highContrast);
    await updateSetting("text_scale", textScale);
    await updateSetting("easy_read", easyRead);
    setStep(2);
  };

  const handleSendOtp = async () => {
    setError(null);
    if (phone.trim().length < 9) {
      setError("Enter a valid Ghana phone number (e.g. 0244555666).");
      return;
    }
    try {
      const res = await api.sendOtp(phone.trim());
      setOtpSentMsg(res.message);
      setOtpCode(res.demo_otp);
      announce("SMS Verification Sent", `Code ${res.demo_otp} sent by SMS only.`, "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send SMS OTP");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !phone.trim() || !businessName.trim()) {
      setError("Please enter your full name, phone number, and business name.");
      return;
    }
    if (otpCode.trim().length < 4) {
      setError("Request and verify your SMS code first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.register({
        full_name: fullName.trim(),
        phone: phone.trim(),
        pin: pin.trim(),
        district,
        gender: "Female",
        ghana_card: ghanaCard.trim() || null,
        business_name: businessName.trim(),
        business_type: businessType,
        disability_type: disabilityType || null,
        language,
        audio_guide: audioGuide,
        sign_language_mode: gslMode,
        high_contrast: highContrast,
        text_scale: textScale,
        easy_read: easyRead,
        wallet_provider: walletProvider,
        consent_momo_sync: consentMoMo,
      });
      announce(
        "Account Created",
        `Welcome ${res.user.full_name}. ${walletProvider} linked with read-only inflow consent.`,
        "success",
        audioGuide
      );
      onRegistered(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="panel-header" style={{ marginBottom: 18 }}>
          <div>
            <span className="label-overline">Accessible Account Opening</span>
            <h2 id="onboarding-title" className="panel-title" style={{ fontSize: "1.2rem", marginTop: 4 }}>
              Open your Carevia Financial Passport
            </h2>
            <p className="panel-sub">
              Set your accessibility preferences first. SMS-only verification (never voice calls).
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="segmented" style={{ marginBottom: 20 }}>
          <button type="button" className={step === 1 ? "active" : ""} onClick={() => setStep(1)}>
            1. Accessibility Setup
          </button>
          <button type="button" className={step === 2 ? "active" : ""} onClick={() => setStep(2)}>
            2. Identity & MoMo Link
          </button>
        </div>

        {step === 1 ? (
          <div>
            <div style={{ borderTop: "1px solid var(--border)", marginBottom: 16 }}>
              <label className="switch-row">
                <div>
                  <strong>Spoken Audio Guide (Blind / Low Vision)</strong>
                  <span>Reads balances, scores, and confirmations aloud automatically.</span>
                </div>
                <input
                  type="checkbox"
                  checked={audioGuide}
                  onChange={(e) => setAudioGuide(e.target.checked)}
                />
              </label>

              <label className="switch-row">
                <div>
                  <strong>Deaf / Ghanaian Sign Language (GSL) Mode</strong>
                  <span>Visual & haptic alerts, SMS-only verification, captioned GSL loan terms.</span>
                </div>
                <input
                  type="checkbox"
                  checked={gslMode}
                  onChange={(e) => setGslMode(e.target.checked)}
                />
              </label>

              <label className="switch-row">
                <div>
                  <strong>High Contrast (WCAG AAA)</strong>
                  <span>High-visibility dark surface with bold contrast ratios.</span>
                </div>
                <input
                  type="checkbox"
                  checked={highContrast}
                  onChange={(e) => setHighContrast(e.target.checked)}
                />
              </label>

              <label className="switch-row">
                <div>
                  <strong>Easy Read</strong>
                  <span>Short plain sentences and generous spacing.</span>
                </div>
                <input
                  type="checkbox"
                  checked={easyRead}
                  onChange={(e) => setEasyRead(e.target.checked)}
                />
              </label>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="onboard-lang">Language</label>
                <select
                  id="onboard-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "en" | "dag")}
                >
                  <option value="en">English (Ghana)</option>
                  <option value="dag">Dagbani (Northern Ghana)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="onboard-scale">Text Size</label>
                <select
                  id="onboard-scale"
                  value={textScale}
                  onChange={(e) => setTextScale(Number(e.target.value) as 100 | 150 | 200)}
                >
                  <option value={100}>100% Standard</option>
                  <option value={150}>150% Large</option>
                  <option value={200}>200% Extra Large</option>
                </select>
              </div>
            </div>

            <button type="button" className="btn btn-primary btn-block" onClick={applyStep1}>
              Continue to Identity & Wallet →
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && (
              <div className="notice-bar red" role="alert" style={{ marginBottom: 14 }}>
                {error}
              </div>
            )}

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="reg-name">Full Name</label>
                <input
                  id="reg-name"
                  type="text"
                  placeholder="Mariama Sulemana"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="reg-district">District</label>
                <select id="reg-district" value={district} onChange={(e) => setDistrict(e.target.value)}>
                  <option value="Tamale">Tamale</option>
                  <option value="Savelugu">Savelugu</option>
                  <option value="Yendi">Yendi</option>
                  <option value="Tolon">Tolon</option>
                  <option value="Bolgatanga">Bolgatanga</option>
                  <option value="Wa">Wa</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="reg-phone">Phone / MoMo Number</label>
                <div className="inline-group">
                  <input
                    id="reg-phone"
                    type="tel"
                    placeholder="0244555666"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleSendOtp}>
                    <MessageSquare size={14} aria-hidden="true" />
                    <span>SMS Code</span>
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="reg-otp">SMS Verification Code</label>
                <input
                  id="reg-otp"
                  type="text"
                  placeholder="4829"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  required
                />
              </div>
            </div>

            {otpSentMsg && (
              <div className="notice-bar green" role="status" style={{ marginBottom: 14 }}>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{otpSentMsg}</span>
              </div>
            )}

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="reg-biz-name">Enterprise Name</label>
                <input
                  id="reg-biz-name"
                  type="text"
                  placeholder="Mariama Groundnut Oil"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="reg-biz-type">Sector</label>
                <select
                  id="reg-biz-type"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                >
                  <option value="Shea Butter Processing">Shea Butter Processing</option>
                  <option value="Tailoring & Fashion">Tailoring & Fashion</option>
                  <option value="Retail Provisions">Retail Provisions</option>
                  <option value="Agro-Processing">Agro-Processing</option>
                  <option value="Smock Weaving">Smock Weaving</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="reg-wallet">Linked Mobile Wallet</label>
                <select
                  id="reg-wallet"
                  value={walletProvider}
                  onChange={(e) =>
                    setWalletProvider(e.target.value as "MTN MoMo" | "Telecel Cash" | "AT Money")
                  }
                >
                  <option value="MTN MoMo">MTN MoMo</option>
                  <option value="Telecel Cash">Telecel Cash</option>
                  <option value="AT Money">AT Money</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="reg-pin">4-Digit Carevia PIN</label>
                <input
                  id="reg-pin"
                  type="password"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="reg-ghana-card">Ghana Card (Optional KYC)</label>
              <input
                id="reg-ghana-card"
                type="text"
                value={ghanaCard}
                onChange={(e) => setGhanaCard(e.target.value)}
              />
            </div>

            <label className="switch-row" style={{ borderTop: "1px solid var(--border)", marginBottom: 14 }}>
              <div>
                <strong>Auto-record verified MoMo inflows (read-only)</strong>
                <span>Builds your Trust Passport automatically. Carevia never sees your MoMo PIN.</span>
              </div>
              <input
                type="checkbox"
                checked={consentMoMo}
                onChange={(e) => setConsentMoMo(e.target.checked)}
              />
            </label>

            <div className="inset-box" style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Lock size={15} aria-hidden="true" />
                <strong style={{ fontSize: "0.84rem" }}>Optional Disability Profile (Strictly Private)</strong>
              </div>
              <p className="panel-sub" style={{ marginBottom: 10 }}>
                Excluded from scoring (0% weight) and stripped from Lender API responses.
              </p>
              <div className="field" style={{ marginBottom: 0 }}>
                <select
                  aria-label="Optional disability profile"
                  value={disabilityType}
                  onChange={(e) => setDisabilityType(e.target.value)}
                >
                  <option value="">Prefer not to declare</option>
                  <option value="Mobility (Wheelchair / Crutches)">Mobility (Wheelchair / Crutches)</option>
                  <option value="Blind / Low Vision">Blind / Low Vision</option>
                  <option value="Deaf / Hard of Hearing">Deaf / Hard of Hearing</option>
                  <option value="Albinism / Visual Sensitivity">Albinism / Visual Sensitivity</option>
                </select>
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, justifyContent: "space-between" }}>
              <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>
                ← Back
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <ShieldCheck size={16} aria-hidden="true" />
                <span>{submitting ? "Creating..." : "Create Account"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
