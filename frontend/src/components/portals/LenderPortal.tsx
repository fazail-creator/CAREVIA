import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Lock, Mic, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { FairnessMetricsResponse, LenderBlindApplication, Persona } from "../../types/carevia";

interface LenderPortalProps {
  lenderUser: Persona;
}

const REASON_CODES = [
  "STRONG_MOMO_AND_SAVINGS_TRACK_RECORD",
  "VERIFIED_SUSU_SOCIAL_PROOF_AND_SAFE_AFFORDABILITY",
  "INSUFFICIENT_VERIFIED_INFLOW_BUILD_30_DAYS",
  "REQUESTED_INSTALMENT_EXCEEDS_35PCT_SAFE_CEILING",
];

export function LenderPortal({ lenderUser }: LenderPortalProps) {
  const { t, announce } = useAccessibility();
  const [applications, setApplications] = useState<LenderBlindApplication[]>([]);
  const [fairness, setFairness] = useState<FairnessMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [reasonByLoan, setReasonByLoan] = useState<Record<number, string>>({});
  const [commentByLoan, setCommentByLoan] = useState<Record<number, string>>({});
  const [decidingId, setDecidingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [apps, metrics] = await Promise.all([
        api.listLenderApplications(),
        api.getFairnessMetrics(),
      ]);
      setApplications(apps);
      setFairness(metrics);
    } catch (err) {
      announce("Load error", err instanceof Error ? err.message : "Could not load underwriting queue.", "warning");
    } finally {
      setLoading(false);
    }
  }, [announce]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDecision = async (app: LenderBlindApplication, decision: "approved" | "declined") => {
    const reasonCode =
      reasonByLoan[app.loan_id] ||
      (decision === "approved"
        ? "STRONG_MOMO_AND_SAVINGS_TRACK_RECORD"
        : "INSUFFICIENT_VERIFIED_INFLOW_BUILD_30_DAYS");
    const comment =
      (commentByLoan[app.loan_id] || "").trim() ||
      (decision === "approved"
        ? `Approved on Verified Trust Score ${app.score_at_application}/100 and safe affordability. Instant disbursement to ${app.wallet_provider || "MoMo"}.`
        : "Build 2 additional weeks of verified MoMo savings and reapply.");

    setDecidingId(app.loan_id);
    try {
      const res = await api.decideLoan(app.loan_id, {
        decision,
        reason_code: reasonCode,
        lender_comment: comment,
        reviewer_name: lenderUser.full_name,
      });
      await loadData();
      announce(
        decision === "approved" ? "Loan Approved & Disbursed" : "Application Declined",
        decision === "approved"
          ? `GHS ${app.amount.toLocaleString()} sent to ${app.applicant_name} (${String(res.disbursed_momo_ref || "")}).`
          : `Mandatory reason code ${reasonCode} logged and sent via SMS.`,
        decision === "approved" ? "success" : "info"
      );
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Decision failed.", "warning");
    } finally {
      setDecidingId(null);
    }
  };

  return (
    <div className="section-stack">
      {/* Institutional Bias-Firewall Header */}
      <section className="panel panel-dark" aria-label="Bias Firewall Enforcement">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <span className="label-overline">
              <Lock size={12} aria-hidden="true" /> LP-01 Blind-to-Disability Underwriting API
            </span>
            <h2 className="panel-title" style={{ fontSize: "1.2rem", marginTop: 6 }}>
              {t("lenderBannerTitle")}
            </h2>
            <p className="panel-sub" style={{ maxWidth: 680 }}>
              {t("lenderBannerSub")}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ background: "rgba(255,255,255,0.08)", color: "#fff", borderColor: "rgba(255,255,255,0.2)" }}
            onClick={loadData}
          >
            <RefreshCw size={14} aria-hidden="true" /> {t("refreshBtn")}
          </button>
        </div>
      </section>

      {fairness && (
        <section className="grid-4" aria-label="Underwriting parity metrics">
          <div className="metric-card">
            <span className="label-overline">{t("metricDisabilityWeight")}</span>
            <span className="metric-card-val tabular">{fairness.summary.disability_score_weight_pct}%</span>
          </div>
          <div className="metric-card">
            <span className="label-overline">{t("pricingParityGap")}</span>
            <span className="metric-card-val tabular">{fairness.summary.pricing_parity_gap_pct}%</span>
          </div>
          <div className="metric-card">
            <span className="label-overline">{t("approvalRate")}</span>
            <span className="metric-card-val tabular">{fairness.summary.approval_rate_pct}%</span>
          </div>
          <div className="metric-card">
            <span className="label-overline">{t("verifiedMoMoLedger")}</span>
            <span className="metric-card-val tabular">{fairness.summary.verified_momo_transactions}</span>
          </div>
        </section>
      )}

      {loading ? (
        <div className="panel">Loading applications…</div>
      ) : applications.length === 0 ? (
        <div className="panel">
          <h3 className="panel-title">No pending applications</h3>
          <p className="panel-sub">
            Switch to an entrepreneur account, submit a working capital application, and return here to underwrite it live.
          </p>
        </div>
      ) : (
        <div className="grid-2">
          {applications.map((app) => {
            const isPending = app.status === "pending";
            return (
              <article key={app.loan_id} className="panel" aria-label={`Application ${app.loan_id}`}>
                <div className="panel-header" style={{ marginBottom: 12 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <h3 className="panel-title">{app.applicant_name}</h3>
                      <span
                        className={`tag ${
                          app.status === "approved" || app.status === "repaid"
                            ? "tag-green"
                            : app.status === "declined"
                              ? "tag-red"
                              : "tag-gold"
                        }`}
                      >
                        {app.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="panel-sub">
                      {app.district} · {app.business_name} ({app.business_type})
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span className="label-overline">Trust Score</span>
                    <strong className="tabular" style={{ fontSize: "1.25rem" }}>
                      {app.trust_passport.score}/100
                    </strong>
                  </div>
                </div>

                {/* Clean Bank Compliance Indicator */}
                <div className="notice-bar green" style={{ alignItems: "center", marginBottom: 14 }}>
                  <ShieldCheck size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span style={{ fontSize: "0.8rem" }}>
                    <strong>{t("redactedProofLabel")}</strong>
                  </span>
                </div>

                <table className="ledger-table" style={{ marginBottom: 12 }}>
                  <tbody>
                    <tr>
                      <td style={{ color: "var(--ink-500)" }}>Requested Facility</td>
                      <td className="tabular" style={{ textAlign: "right", fontWeight: 700 }}>
                        GHS {app.amount.toLocaleString()} ({app.tenor_months}m · {app.repayment_pattern})
                      </td>
                    </tr>
                    <tr>
                      <td style={{ color: "var(--ink-500)" }}>Instalment & Guardrail</td>
                      <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                        GHS {app.instalment_amount.toFixed(2)} · {app.affordability_status.toUpperCase()}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ color: "var(--ink-500)" }}>Purpose</td>
                      <td style={{ textAlign: "right" }}>{app.purpose}</td>
                    </tr>
                    {app.accommodation_needed && (
                      <tr>
                        <td style={{ color: "var(--ink-500)" }}>Communication Pref</td>
                        <td style={{ textAlign: "right" }}>{app.accommodation_needed}</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                  {app.kyc_verified && <span className="tag tag-green">Ghana Card KYC</span>}
                  {app.wallet_linked && <span className="tag">{app.wallet_provider} Verified</span>}
                  {app.include_micro_insurance && <span className="tag tag-green">Credit-Life Insured</span>}
                </div>

                {(app.voice_note_path || app.voice_note_transcript) && (
                  <div className="inset-box" style={{ marginBottom: 14 }}>
                    <span className="label-overline">
                      <Mic size={12} aria-hidden="true" /> Applicant Voice Pitch
                    </span>
                    {app.voice_note_path && (
                      <audio controls src={app.voice_note_path} style={{ width: "100%", marginTop: 8 }} />
                    )}
                    {app.voice_note_transcript && (
                      <p className="panel-sub" style={{ marginTop: 6 }}>{app.voice_note_transcript}</p>
                    )}
                  </div>
                )}

                {/* Compact 3-Layer Meters */}
                <div className="meter-list" style={{ gap: 10, marginBottom: 16 }}>
                  {app.trust_passport.factors.map((f) => (
                    <div key={f.key}>
                      <div className="meter-row-top" style={{ fontSize: "0.78rem" }}>
                        <span>{f.label}</span>
                        <strong className="tabular">
                          {f.score}/{f.max_score}
                        </strong>
                      </div>
                      <div className="meter-track" style={{ height: 5 }}>
                        <div
                          className="meter-fill"
                          style={{ width: `${Math.round((f.score / f.max_score) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {isPending ? (
                  <div className="inset-box">
                    <div className="field">
                      <label htmlFor={`rc-${app.loan_id}`}>Mandatory Reason Code (LP-02)</label>
                      <select
                        id={`rc-${app.loan_id}`}
                        value={reasonByLoan[app.loan_id] || REASON_CODES[0]}
                        onChange={(e) =>
                          setReasonByLoan((prev) => ({ ...prev, [app.loan_id]: e.target.value }))
                        }
                      >
                        {REASON_CODES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor={`cm-${app.loan_id}`}>Underwriter Note (Sent via SMS)</label>
                      <textarea
                        id={`cm-${app.loan_id}`}
                        rows={2}
                        placeholder="Written basis for decision..."
                        value={commentByLoan[app.loan_id] || ""}
                        onChange={(e) =>
                          setCommentByLoan((prev) => ({ ...prev, [app.loan_id]: e.target.value }))
                        }
                      />
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={decidingId === app.loan_id}
                        onClick={() => handleDecision(app, "approved")}
                      >
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>{decidingId === app.loan_id ? "…" : t("approveDisburseBtn")}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={decidingId === app.loan_id}
                        onClick={() => handleDecision(app, "declined")}
                      >
                        <XCircle size={15} aria-hidden="true" /> {t("declineBtn")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="notice-bar green">
                    <span>
                      <strong>
                        {app.status.toUpperCase()} ({app.reason_code})
                      </strong>{" "}
                      by {app.reviewed_by}
                      {app.disbursed_momo_ref ? ` · ${app.disbursed_momo_ref}` : ""} — {app.lender_comment}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
