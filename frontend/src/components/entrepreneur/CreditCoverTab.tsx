import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Hand,
  Mic,
  ShieldCheck,
  Square,
  Umbrella,
  Volume2,
} from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { EntrepreneurDashboard, LoanPreview } from "../../types/carevia";

interface CreditCoverTabProps {
  dashboard: EntrepreneurDashboard;
  onRefresh: () => Promise<void>;
}

const GSL_TERMS_STEPS = [
  {
    step: "1. Clear Total Cost",
    caption: "Principal, interest, fee, and micro-insurance are shown upfront before you confirm.",
    signCue: "GSL: [MONEY] → [COUNT CLEAR] → [ZERO HIDDEN FEE]",
  },
  {
    step: "2. Flexible Market & Harvest Repayments",
    caption: "Choose weekly, monthly, or seasonal instalments within your safe 35% cash-flow limit.",
    signCue: "GSL: [CALENDAR] → [HARVEST / MONTH] → [SAFE LIMIT]",
  },
  {
    step: "3. SMS & Visual Verification Only",
    caption: "Every approval, disbursement reference, and reminder arrives by SMS — never voice-call only.",
    signCue: "GSL: [SMS TEXT] → [CHECK] → [NO VOICE CALL]",
  },
  {
    step: "4. Blind-to-Disability Underwriting",
    caption: "Partner banks never see disability status. Every decision carries a mandatory reason code.",
    signCue: "GSL: [FAIR / EQUAL] → [PRIVATE SHIELD] → [WRITTEN REASON]",
  },
];

export function CreditCoverTab({ dashboard, onRefresh }: CreditCoverTabProps) {
  const { settings, t, announce, speak } = useAccessibility();
  const { user, trust_passport: passport, loans, insurance_policies: policies } = dashboard;

  const defaultLoanAmt = Math.min(3000, Math.max(500, Math.round(passport.max_recommended_loan / 2 / 100) * 100));
  const [amount, setAmount] = useState(String(user.id === 1 ? 3000 : defaultLoanAmt));
  const [tenorMonths, setTenorMonths] = useState(6);
  const [pattern, setPattern] = useState<"weekly" | "monthly" | "seasonal">(
    user.id === 1 ? "seasonal" : "monthly"
  );
  const [purpose, setPurpose] = useState(
    user.id === 1
      ? "Bulk raw shea nuts and improved roasting drums for peak season"
      : `Working capital stock for ${user.business_name || "enterprise"}`
  );
  const [lenderName, setLenderName] = useState("Bonzali Rural Bank");
  const [includeInsurance, setIncludeInsurance] = useState(true);
  const [pin, setPin] = useState("1234");
  const [accommodation, setAccommodation] = useState(
    user.consent.preferred_accommodation || (settings.sign_language_mode ? "SMS & GSL Captions Only" : "")
  );

  const [preview, setPreview] = useState<LoanPreview | null>(null);
  const [showGslGuide, setShowGslGuide] = useState(settings.sign_language_mode);
  const [gslIndex, setGslIndex] = useState(0);

  const [isRecording, setIsRecording] = useState(false);
  const [voiceNotePath, setVoiceNotePath] = useState<string | null>(null);
  const [voiceLocalUrl, setVoiceLocalUrl] = useState<string | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [enrollingIns, setEnrollingIns] = useState(false);
  const [repayingId, setRepayingId] = useState<number | null>(null);

  useEffect(() => {
    setShowGslGuide(settings.sign_language_mode);
  }, [settings.sign_language_mode]);

  useEffect(() => {
    const numAmt = Number(amount);
    if (!numAmt || numAmt <= 0) return;
    let cancelled = false;
    api
      .previewLoan({
        user_id: user.id,
        amount: numAmt,
        tenor_months: tenorMonths,
        repayment_pattern: pattern,
        include_micro_insurance: includeInsurance,
      })
      .then((res) => {
        if (!cancelled) setPreview(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user.id, amount, tenorMonths, pattern, includeInsurance, passport.score]);

  const startRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      announce("Microphone unavailable", "Use the Sample Voice Pitch button below for demo playback.", "warning");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setVoiceLocalUrl(URL.createObjectURL(blob));
        try {
          const uploaded = await api.uploadVoiceNote(blob, `pitch-${user.id}.webm`);
          setVoiceNotePath(uploaded.voice_note_path);
          if (!voiceTranscript.trim()) {
            setVoiceTranscript(`Voice pitch by ${user.full_name}: Requesting GHS ${amount} for ${purpose}.`);
          }
          announce("Voice Pitch Uploaded", "Audio attachment ready for underwriting review.", "success");
        } catch (err) {
          announce("Upload error", err instanceof Error ? err.message : "Could not upload audio.", "warning");
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      announce("Microphone blocked", "Permission denied. You can attach a sample voice pitch instead.", "warning");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const attachDemoVoicePitch = () => {
    setVoiceTranscript(
      `[Voice Pitch — ${user.full_name}]: "My ${user.business_name || "business"} has steady weekly MoMo inflows and an on-time Susu record. This GHS ${amount} working capital funds bulk stock ahead of peak market demand under a ${pattern} repayment schedule."`
    );
    announce("Voice Pitch Attached", "Transcribed pitch attached for Bonzali Rural Bank review.", "success");
  };

  const speakLoanTerms = () => {
    if (!preview) return;
    speak(
      `Upfront disclosure for ${lenderName}. Principal ${preview.amount} Ghana Cedis. ` +
        `Interest ${preview.interest_amount} Ghana Cedis. Fee ${preview.processing_fee} Ghana Cedis. ` +
        (includeInsurance ? `Micro-insurance ${preview.insurance_premium} Ghana Cedis. ` : "") +
        `Total repayable ${preview.total_repayable} Ghana Cedis in ${preview.instalments_count} ${pattern} instalments of ${preview.instalment_amount} Ghana Cedis. ` +
        `Affordability check: ${preview.affordability_status}. Disability status is not shared.`,
      true
    );
  };

  const handleApplyLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.applyLoan({
        user_id: user.id,
        amount: Number(amount),
        purpose: purpose.trim(),
        repayment_pattern: pattern,
        tenor_months: tenorMonths,
        lender_name: lenderName,
        include_micro_insurance: includeInsurance,
        voice_note_path: voiceNotePath,
        voice_note_transcript: voiceTranscript.trim() || null,
        accommodation_needed: accommodation.trim() || null,
        pin,
      });
      await onRefresh();
      announce(
        "Application Submitted",
        `GHS ${Number(amount).toLocaleString()} request sent to ${lenderName} with disability data redacted.`,
        "success",
        settings.audio_guide
      );
    } catch (err) {
      announce("Submission failed", err instanceof Error ? err.message : "Could not apply.", "warning");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnrollMicroInsurance = async (policyType: "credit_life" | "business_health_micro") => {
    setEnrollingIns(true);
    try {
      const monthly = policyType === "credit_life" ? 8 : 15;
      const cover = policyType === "credit_life" ? 3000 : 2500;
      await api.enrollInsurance({
        user_id: user.id,
        policy_type: policyType,
        monthly_premium: monthly,
        coverage_amount: cover,
        pin,
      });
      await onRefresh();
      announce(
        "Policy Activated",
        `${policyType === "credit_life" ? "Credit-Life" : "Business & Health"} micro-cover active (GHS ${monthly}/mo).`,
        "success",
        settings.audio_guide
      );
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not enroll.", "warning");
    } finally {
      setEnrollingIns(false);
    }
  };

  const handleRepay = async (loanId: number, instalmentAmt: number) => {
    setRepayingId(loanId);
    try {
      await api.repayLoan(loanId, { amount: Math.round(instalmentAmt * 100) / 100, pin });
      await onRefresh();
      announce(
        "Repayment Confirmed",
        `GHS ${instalmentAmt.toFixed(2)} repaid via MoMo. Repayment Reliability updated.`,
        "success",
        settings.audio_guide
      );
    } catch (err) {
      announce("Repayment failed", err instanceof Error ? err.message : "Could not repay.", "warning");
    } finally {
      setRepayingId(null);
    }
  };

  return (
    <div className="section-stack">
      {/* Top Eligibility Strip */}
      <section className="grid-3" aria-label="Credit eligibility">
        <div className="metric-card">
          <span className="label-overline">{t("preQualifiedLimit")}</span>
          <span className="metric-card-val tabular">
            GHS {passport.max_recommended_loan.toLocaleString()}
          </span>
          <span className="metric-card-note">{passport.band} ({passport.score}/100)</span>
        </div>
        <div className="metric-card">
          <span className="label-overline">{t("safeInstalmentCeiling")}</span>
          <span className="metric-card-val tabular">
            GHS {passport.safe_monthly_instalment.toFixed(0)} / mo
          </span>
          <span className="metric-card-note">{t("antiDebtTrapNote")}</span>
        </div>
        <div className="metric-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <span className="label-overline">{t("accessibleTermsGuide")}</span>
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowGslGuide((v) => !v)}
            >
              <Hand size={14} aria-hidden="true" />
              <span>{showGslGuide ? t("hideGslGuide") : t("gslTermsBtn")}</span>
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={speakLoanTerms}>
              <Volume2 size={14} aria-hidden="true" />
              <span>{t("readTermsBtn")}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Captioned GSL Walkthrough (clean institutional card) */}
      {showGslGuide && (
        <section className="panel" aria-label="Captioned Ghanaian Sign Language Loan Guide">
          <div className="panel-header" style={{ marginBottom: 12 }}>
            <div>
              <span className="label-overline">
                Ghanaian Sign Language (GSL) · Step {gslIndex + 1} of {GSL_TERMS_STEPS.length}
              </span>
              <h2 className="panel-title" style={{ marginTop: 4 }}>
                {GSL_TERMS_STEPS[gslIndex].step}
              </h2>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={gslIndex === 0}
                onClick={() => setGslIndex((i) => Math.max(0, i - 1))}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={gslIndex === GSL_TERMS_STEPS.length - 1}
                onClick={() => setGslIndex((i) => Math.min(GSL_TERMS_STEPS.length - 1, i + 1))}
              >
                Next →
              </button>
            </div>
          </div>
          <p style={{ margin: "0 0 8px", fontSize: "0.92rem" }}>{GSL_TERMS_STEPS[gslIndex].caption}</p>
          <p className="mono-ref" style={{ margin: 0 }}>{GSL_TERMS_STEPS[gslIndex].signCue}</p>
        </section>
      )}

      <div className="grid-2-asym">
        {/* Left: Fair Credit Application Builder */}
        <section className="panel" aria-label={t("workingCapitalApp")}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">{t("workingCapitalApp")}</h2>
              <p className="panel-sub">{t("workingCapitalSub")}</p>
            </div>
            <span className="tag tag-green">
              <ShieldCheck size={12} aria-hidden="true" /> {t("disabilityRedacted")}
            </span>
          </div>

          <form onSubmit={handleApplyLoan}>
            <div className="preset-row" style={{ marginBottom: 14 }}>
              {[500, 1500, 3000, 5000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`preset-btn tabular ${Number(amount) === preset ? "selected" : ""}`}
                  onClick={() => setAmount(String(preset))}
                >
                  GHS {preset.toLocaleString()}
                </button>
              ))}
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="cr-amount">{t("amountGhsLabel")}</label>
                <input
                  id="cr-amount"
                  type="number"
                  min="200"
                  step="50"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="cr-lender">{t("partnerInstitution")}</label>
                <select id="cr-lender" value={lenderName} onChange={(e) => setLenderName(e.target.value)}>
                  <option value="Bonzali Rural Bank">Bonzali Rural Bank</option>
                  <option value="Tizaa Rural Bank">Tizaa Rural Bank</option>
                  <option value="Sinapi Aba Trust">Sinapi Aba Trust</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="cr-pattern">{t("repaymentSchedule")}</label>
                <select
                  id="cr-pattern"
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value as "weekly" | "monthly" | "seasonal")}
                >
                  <option value="monthly">Monthly Instalments</option>
                  <option value="weekly">Weekly Market-Day</option>
                  <option value="seasonal">Seasonal / Harvest-Aligned</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="cr-tenor">{t("tenorLabel")}</label>
                <select
                  id="cr-tenor"
                  value={tenorMonths}
                  onChange={(e) => setTenorMonths(Number(e.target.value))}
                >
                  <option value={3}>3 Months</option>
                  <option value={6}>6 Months</option>
                  <option value={9}>9 Months</option>
                  <option value={12}>12 Months</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="cr-purpose">{t("businessPurpose")}</label>
              <input
                id="cr-purpose"
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>

            {/* Voice Pitch Section */}
            <div className="inset-box" style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong style={{ fontSize: "0.84rem" }}>{t("voicePitchTitle")}</strong>
                <div style={{ display: "flex", gap: 8 }}>
                  {!isRecording ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={startRecording}>
                      <Mic size={14} aria-hidden="true" /> {t("recordBtn")}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-gold btn-sm" onClick={stopRecording}>
                      <Square size={14} aria-hidden="true" /> {t("stopBtn")}
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={attachDemoVoicePitch}>
                    {t("attachSampleBtn")}
                  </button>
                </div>
              </div>
              {voiceLocalUrl && (
                <audio controls src={voiceLocalUrl} style={{ width: "100%", marginTop: 10 }} />
              )}
              <div className="field" style={{ marginTop: 10, marginBottom: 0 }}>
                <label htmlFor="cr-transcript">{t("transcriptLabel")}</label>
                <textarea
                  id="cr-transcript"
                  rows={2}
                  placeholder="Optional business context for the underwriting officer..."
                  value={voiceTranscript}
                  onChange={(e) => setVoiceTranscript(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="cr-accom">{t("commPrefLabel")}</label>
              <input
                id="cr-accom"
                type="text"
                placeholder="e.g. SMS only (no voice calls)"
                value={accommodation}
                onChange={(e) => setAccommodation(e.target.value)}
              />
            </div>

            <label className="switch-row" style={{ borderTop: "1px solid var(--border)", marginBottom: 14 }}>
              <div>
                <strong>{t("bundleInsuranceTitle")}</strong>
                <span>{t("bundleInsuranceSub")}</span>
              </div>
              <input
                type="checkbox"
                checked={includeInsurance}
                onChange={(e) => setIncludeInsurance(e.target.checked)}
              />
            </label>

            <div className="form-grid-2" style={{ alignItems: "end" }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="cr-pin">{t("authorizationPin")} (1234)</label>
                <input
                  id="cr-pin"
                  type="password"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? "…" : `${t("submitToLender")} ${lenderName}`}
              </button>
            </div>
          </form>
        </section>

        {/* Right: Live Upfront Cost Disclosure + Micro-Insurance + Applications */}
        <div className="section-stack">
          {preview && (
            <section className="panel" aria-label={t("costDisclosure")}>
              <div className="panel-header" style={{ marginBottom: 12 }}>
                <div>
                  <h2 className="panel-title">{t("costDisclosure")}</h2>
                  <p className="panel-sub">{t("costDisclosureSub")}</p>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={speakLoanTerms}>
                  <Volume2 size={14} aria-hidden="true" /> {t("readTermsBtn")}
                </button>
              </div>

              <table className="ledger-table">
                <tbody>
                  <tr>
                    <td style={{ color: "var(--ink-500)" }}>{t("principalLabel")}</td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                      GHS {preview.amount.toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: "var(--ink-500)" }}>{t("interestLabel")} ({preview.interest_rate_pct}%)</td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                      GHS {preview.interest_amount.toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: "var(--ink-500)" }}>{t("processingFeeLabel")}</td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                      GHS {preview.processing_fee.toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: "var(--ink-500)" }}>{t("microInsuranceProtection")}</td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                      GHS {preview.insurance_premium.toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td><strong>{t("totalRepayableLabel")}</strong></td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 700, fontSize: "1rem" }}>
                      GHS {preview.total_repayable.toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: "var(--ink-500)" }}>
                      {preview.instalments_count} × {pattern} instalment
                    </td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 700 }}>
                      GHS {preview.instalment_amount.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div
                className={`notice-bar ${preview.affordability_status === "safe" ? "green" : "gold"}`}
                style={{ marginTop: 14 }}
              >
                {preview.affordability_status === "safe" ? (
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                )}
                <span>
                  <strong>Affordability ({preview.affordability_status.toUpperCase()}):</strong>{" "}
                  {preview.affordability_note}
                </span>
              </div>
            </section>
          )}

          {/* Micro-Insurance Cover */}
          <section className="panel" aria-label={t("microInsuranceProtection")}>
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="panel-title">{t("microInsuranceProtection")}</h2>
                <p className="panel-sub">{t("microInsuranceSub")}</p>
              </div>
              <Umbrella size={18} style={{ color: "var(--ink-500)" }} aria-hidden="true" />
            </div>

            {policies.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                {policies.map((p) => (
                  <div key={p.id} className="ledger-row-item">
                    <div>
                      <strong style={{ display: "block", fontSize: "0.86rem" }}>
                        {p.policy_type === "credit_life" ? "Credit-Life Cover" : "Business & Hospital Cash"}
                      </strong>
                      <span style={{ fontSize: "0.75rem", color: "var(--ink-500)" }}>
                        {p.provider} · GHS {p.monthly_premium}/mo · Up to GHS {p.coverage_amount.toLocaleString()}
                      </span>
                    </div>
                    <span className="tag tag-green">{p.status.toUpperCase()}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={enrollingIns}
                onClick={() => handleEnrollMicroInsurance("business_health_micro")}
              >
                + Health & Business (GHS 15/mo)
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={enrollingIns}
                onClick={() => handleEnrollMicroInsurance("credit_life")}
              >
                + Credit-Life (GHS 8/mo)
              </button>
            </div>
          </section>

          {/* Applications List */}
          <section className="panel" aria-label={t("creditApplications")}>
            <div className="panel-header" style={{ marginBottom: 8 }}>
              <h2 className="panel-title">{t("creditApplications")} ({loans.length})</h2>
            </div>

            {loans.length === 0 ? (
              <p className="panel-sub">{t("noActiveApps")}</p>
            ) : (
              <div>
                {loans.map((l) => {
                  const remaining = Math.max(0, l.total_repayable - l.amount_repaid);
                  return (
                    <div key={l.id} className="ledger-row-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                        <div>
                          <strong className="tabular" style={{ fontSize: "0.9rem" }}>
                            GHS {l.amount.toLocaleString()} · {l.lender_name}
                          </strong>
                          <p className="panel-sub">
                            {l.purpose} ({l.tenor_months}m · {l.repayment_pattern})
                          </p>
                        </div>
                        <span
                          className={`tag ${
                            l.status === "approved" || l.status === "repaid"
                              ? "tag-green"
                              : l.status === "declined"
                                ? "tag-red"
                                : "tag-gold"
                          }`}
                        >
                          {l.status.toUpperCase()}
                        </span>
                      </div>

                      {l.reason_code && (
                        <div className="inset-box" style={{ fontSize: "0.78rem" }}>
                          <strong>{l.reason_code}:</strong> {l.lender_comment}
                        </div>
                      )}

                      {l.disbursed_momo_ref && (
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <span className="mono-ref">
                            {l.disbursed_momo_ref} · Repaid GHS {l.amount_repaid.toFixed(2)} / {l.total_repayable.toFixed(2)}
                          </span>
                          {l.status === "approved" && remaining > 0 && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={repayingId === l.id}
                              onClick={() => handleRepay(l.id, Math.min(l.instalment_amount, remaining))}
                            >
                              {repayingId === l.id
                                ? "Paying..."
                                : `Repay GHS ${Math.min(l.instalment_amount, remaining).toFixed(2)}`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
