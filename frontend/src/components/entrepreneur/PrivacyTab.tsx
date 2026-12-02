import React, { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { EntrepreneurDashboard } from "../../types/carevia";

interface PrivacyTabProps {
  dashboard: EntrepreneurDashboard;
  onRefresh: () => Promise<void>;
}

export function PrivacyTab({ dashboard, onRefresh }: PrivacyTabProps) {
  const { t, announce } = useAccessibility();
  const { user, complaints } = dashboard;

  const [momoSync, setMomoSync] = useState(user.consent.consent_momo_sync);
  const [shareLenders, setShareLenders] = useState(user.consent.consent_share_with_lenders);
  const [shareBooks, setShareBooks] = useState(user.consent.consent_share_bookkeeping);
  const [shareAccom, setShareAccom] = useState(user.consent.consent_share_accommodations);
  const [preferredAccom, setPreferredAccom] = useState(user.consent.preferred_accommodation || "");
  const [savingConsent, setSavingConsent] = useState(false);

  const [asstName, setAsstName] = useState(user.trusted_assistant.assistant_name || "");
  const [asstPhone, setAsstPhone] = useState(user.trusted_assistant.assistant_phone || "");
  const [asstPerm, setAsstPerm] = useState<"none" | "view_only" | "prepare_only">(
    user.trusted_assistant.assistant_permission
  );
  const [savingAsst, setSavingAsst] = useState(false);

  const [cmpCategory, setCmpCategory] = useState<
    "loan_appeal" | "accessibility" | "transaction" | "assistant_misuse"
  >("loan_appeal");
  const [cmpMessage, setCmpMessage] = useState("");
  const [savingCmp, setSavingCmp] = useState(false);

  const handleSaveConsent = async () => {
    setSavingConsent(true);
    try {
      await api.updateConsent(user.id, {
        consent_momo_sync: momoSync,
        consent_share_with_lenders: shareLenders,
        consent_share_bookkeeping: shareBooks,
        consent_share_accommodations: shareAccom,
        preferred_accommodation: preferredAccom.trim() || null,
      });
      await onRefresh();
      announce("Consent Updated", "Data sharing permissions saved to audit log.", "success");
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not save consent.", "warning");
    } finally {
      setSavingConsent(false);
    }
  };

  const handleSaveAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAsst(true);
    try {
      await api.updateTrustedAssistant(user.id, {
        assistant_name: asstName.trim() || null,
        assistant_phone: asstPhone.trim() || null,
        assistant_permission: asstPerm,
      });
      await onRefresh();
      announce(
        "Trusted Assistant Updated",
        asstPerm === "none"
          ? "Assistant access revoked."
          : `${asstName || "Assistant"} set to ${asstPerm.replace("_", " ")} (zero PIN access).`,
        "success"
      );
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not save assistant.", "warning");
    } finally {
      setSavingAsst(false);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cmpMessage.trim().length < 5) return;
    setSavingCmp(true);
    try {
      const res = await api.logComplaint({
        user_id: user.id,
        category: cmpCategory,
        message: cmpMessage.trim(),
      });
      setCmpMessage("");
      await onRefresh();
      announce(`Ticket Logged (${res.reference_number})`, "Tracked appeal submitted with SMS receipt.", "success");
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not submit appeal.", "warning");
    } finally {
      setSavingCmp(false);
    }
  };

  return (
    <div className="section-stack">
      {/* Privacy Firewall Banner */}
      <section className="panel panel-dark" aria-label="Disability Privacy Lock">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <span className="label-overline">
              <Lock size={12} aria-hidden="true" /> {t("privacyArchLabel")}
            </span>
            <h2 className="panel-title" style={{ fontSize: "1.15rem", marginTop: 6 }}>
              {t("disabilityStrictlyPrivate")}
            </h2>
            <p className="panel-sub" style={{ maxWidth: 660 }}>
              Self-declared profile: <strong style={{ color: "#fff" }}>{user.disability_type || "Not declared"}</strong>
              {user.opd_member_id ? ` · OPD ID: ${user.opd_member_id}` : ""}.
            </p>
          </div>
          <span className="tag tag-dark">
            <ShieldCheck size={13} aria-hidden="true" /> {t("enforcedAtApi")}
          </span>
        </div>
      </section>

      <div className="grid-2">
        {/* Granular Consent */}
        <section className="panel" aria-label={t("consentSharingTitle")}>
          <div className="panel-header" style={{ marginBottom: 10 }}>
            <div>
              <h2 className="panel-title">{t("consentSharingTitle")}</h2>
              <p className="panel-sub">{t("consentSharingSub")}</p>
            </div>
          </div>

          <div style={{ borderTop: "1px solid var(--border)", marginBottom: 14 }}>
            <label className="switch-row">
              <div>
                <strong>Auto-Record Linked MoMo Inflows</strong>
                <span>Read-only customer receipts feed your Trust Score.</span>
              </div>
              <input type="checkbox" checked={momoSync} onChange={(e) => setMomoSync(e.target.checked)} />
            </label>

            <label className="switch-row">
              <div>
                <strong>Share Trust Passport with Partner Lenders</strong>
                <span>Required when applying for working capital credit.</span>
              </div>
              <input type="checkbox" checked={shareLenders} onChange={(e) => setShareLenders(e.target.checked)} />
            </label>

            <label className="switch-row">
              <div>
                <strong>Include Daily Bookkeeping Summary</strong>
                <span>Shares net cash flow with disability access costs protected.</span>
              </div>
              <input type="checkbox" checked={shareBooks} onChange={(e) => setShareBooks(e.target.checked)} />
            </label>

            <label className="switch-row">
              <div>
                <strong>Share Communication Accommodation Only</strong>
                <span>Shares preferred channel (such as SMS only), never diagnosis.</span>
              </div>
              <input type="checkbox" checked={shareAccom} onChange={(e) => setShareAccom(e.target.checked)} />
            </label>
          </div>

          <div className="field">
            <label htmlFor="pv-accom">Preferred Communication / Branch Accommodation</label>
            <input
              id="pv-accom"
              type="text"
              placeholder="e.g. SMS only, no voice calls"
              value={preferredAccom}
              onChange={(e) => setPreferredAccom(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={savingConsent}
            onClick={handleSaveConsent}
          >
            {savingConsent ? "…" : t("saveConsentBtn")}
          </button>
        </section>

        {/* Right Column: Trusted Assistant + Appeals */}
        <div className="section-stack">
          <section className="panel" aria-label={t("trustedAssistantTitle")}>
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="panel-title">{t("trustedAssistantTitle")}</h2>
                <p className="panel-sub">{t("trustedAssistantSub")}</p>
              </div>
            </div>

            <form onSubmit={handleSaveAssistant}>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="asst-name">Assistant Name</label>
                  <input
                    id="asst-name"
                    type="text"
                    placeholder="Ibrahim Alhassan"
                    value={asstName}
                    onChange={(e) => setAsstName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="asst-phone">Assistant Phone</label>
                  <input
                    id="asst-phone"
                    type="tel"
                    placeholder="0244000000"
                    value={asstPhone}
                    onChange={(e) => setAsstPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="asst-perm">Permission Scope</label>
                <select
                  id="asst-perm"
                  value={asstPerm}
                  onChange={(e) => setAsstPerm(e.target.value as "none" | "view_only" | "prepare_only")}
                >
                  <option value="none">None (Independent Only)</option>
                  <option value="view_only">View Only (Read balances, no actions)</option>
                  <option value="prepare_only">Prepare Only (Draft entries, you confirm with PIN)</option>
                </select>
              </div>

              <button type="submit" className="btn btn-secondary btn-block" disabled={savingAsst}>
                {savingAsst ? "…" : t("saveAssistantBtn")}
              </button>
            </form>
          </section>

          <section className="panel" aria-label={t("appealsTitle")}>
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="panel-title">{t("appealsTitle")}</h2>
                <p className="panel-sub">{t("appealsSub")}</p>
              </div>
            </div>

            <form onSubmit={handleSubmitComplaint}>
              <div className="field">
                <label htmlFor="cmp-cat">Category</label>
                <select
                  id="cmp-cat"
                  value={cmpCategory}
                  onChange={(e) =>
                    setCmpCategory(
                      e.target.value as "loan_appeal" | "accessibility" | "transaction" | "assistant_misuse"
                    )
                  }
                >
                  <option value="loan_appeal">Loan Decision Appeal</option>
                  <option value="accessibility">Accessibility Barrier</option>
                  <option value="transaction">MoMo / Transaction Query</option>
                  <option value="assistant_misuse">Assistant Misuse Report</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="cmp-msg">Details</label>
                <textarea
                  id="cmp-msg"
                  rows={2}
                  placeholder="Describe your appeal or issue..."
                  value={cmpMessage}
                  onChange={(e) => setCmpMessage(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-secondary btn-block" disabled={savingCmp}>
                {savingCmp ? "…" : t("submitTicketBtn")}
              </button>
            </form>

            {complaints.length > 0 && (
              <div style={{ marginTop: 14, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                {complaints.map((c) => (
                  <div key={c.id} className="ledger-row-item">
                    <div>
                      <strong className="mono-ref">{c.reference_number}</strong>
                      <p className="panel-sub">{c.message}</p>
                    </div>
                    <span className="tag">{c.status}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
