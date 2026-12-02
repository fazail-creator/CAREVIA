import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, PlusCircle, RefreshCw } from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { DacfGrantItem, FairnessMetricsResponse, Persona } from "../../types/carevia";

interface DacfPortalProps {
  officerUser: Persona;
  entrepreneurs: Persona[];
}

export function DacfPortal({ officerUser, entrepreneurs }: DacfPortalProps) {
  const { t, announce } = useAccessibility();
  const [grants, setGrants] = useState<DacfGrantItem[]>([]);
  const [fairness, setFairness] = useState<FairnessMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [recipientId, setRecipientId] = useState<number>(entrepreneurs[1]?.id || entrepreneurs[0]?.id || 2);
  const [district, setDistrict] = useState("Tamale Metro");
  const [purpose, setPurpose] = useState("Starter Shop Stock & MoMo Savings Seed Grant");
  const [valueGhs, setValueGhs] = useState("750");
  const [notes, setNotes] = useState("Onboarded onto Carevia Financial Passport so support continues past one grant.");
  const [disbursing, setDisbursing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [g, m] = await Promise.all([api.listDacfGrants(), api.getFairnessMetrics()]);
      setGrants(g);
      setFairness(m);
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not load DACF data.", "warning");
    } finally {
      setLoading(false);
    }
  }, [announce]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDisburseGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setDisbursing(true);
    try {
      const res = await api.createDacfGrant({
        user_id: recipientId,
        district,
        grant_item_or_purpose: purpose.trim(),
        grant_value_ghs: Number(valueGhs) || 500,
        officer_name: officerUser.full_name,
        notes: notes.trim(),
      });
      await loadData();
      announce(
        "DACF Grant Disbursed",
        `GHS ${Number(valueGhs).toLocaleString()} credited to MoMo (${String(res.momo_ref || "")}) and linked to Carevia.`,
        "success"
      );
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Disbursement failed.", "warning");
    } finally {
      setDisbursing(false);
    }
  };

  return (
    <div className="section-stack">
      <section className="panel panel-dark" aria-label="DACF Pipeline Overview">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <span className="label-overline">District Assemblies Common Fund (DACF)</span>
            <h2 className="panel-title" style={{ fontSize: "1.2rem", marginTop: 6 }}>
              {t("dacfBannerTitle")}
            </h2>
            <p className="panel-sub" style={{ maxWidth: 680 }}>
              {t("dacfBannerSub")}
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
        <section className="grid-4" aria-label="Impact KPIs">
          <div className="metric-card">
            <span className="label-overline">{t("dacfGrantsTracked")}</span>
            <span className="metric-card-val tabular">{fairness.summary.dacf_grants_tracked}</span>
          </div>
          <div className="metric-card">
            <span className="label-overline">{t("graduatedToCredit")}</span>
            <span className="metric-card-val tabular" style={{ color: "var(--green)" }}>
              {fairness.summary.dacf_graduated_to_credit}
            </span>
          </div>
          <div className="metric-card">
            <span className="label-overline">{t("verifiedMoMoVolume")}</span>
            <span className="metric-card-val tabular">
              GHS {fairness.summary.total_momo_volume_ghs.toLocaleString()}
            </span>
          </div>
          <div className="metric-card">
            <span className="label-overline">{t("activeMicroInsurance")}</span>
            <span className="metric-card-val tabular">
              {fairness.summary.active_micro_insurance_policies}
            </span>
          </div>
        </section>
      )}

      <div className="grid-2-asym">
        {/* Beneficiaries Table */}
        <section className="panel" aria-label={t("grantBeneficiaries")}>
          <div className="panel-header" style={{ marginBottom: 10 }}>
            <div>
              <h2 className="panel-title">{t("grantBeneficiaries")}</h2>
              <p className="panel-sub">{t("tabPassportSub")}</p>
            </div>
          </div>

          {loading ? (
            <p className="panel-sub">Loading records…</p>
          ) : (
            <div>
              {grants.map((g) => (
                <div key={g.id} className="ledger-row-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <div>
                      <strong style={{ fontSize: "0.9rem" }}>{g.recipient_name}</strong>
                      <p className="panel-sub">
                        {g.business_name} · {g.district}
                        {g.opd_member_id ? ` · ${g.opd_member_id}` : ""}
                      </p>
                    </div>
                    <span
                      className={`tag ${g.status === "graduated_to_credit" ? "tag-green" : "tag-gold"}`}
                    >
                      {g.status.replace(/_/g, " ").toUpperCase()}
                    </span>
                  </div>

                  <div style={{ fontSize: "0.84rem" }}>
                    {g.grant_item_or_purpose} —{" "}
                    <strong className="tabular">GHS {g.grant_value_ghs.toLocaleString()}</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: "0.78rem", color: "var(--ink-500)" }}>
                    <span className="tabular">
                      Score: <strong style={{ color: "var(--ink-900)" }}>{g.current_trust_score}/100</strong> ({g.current_score_band})
                    </span>
                    <span className="tabular">
                      Verified Saved: <strong style={{ color: "var(--ink-900)" }}>GHS {g.total_saved.toLocaleString()}</strong>
                    </span>
                    {g.momo_ref && <span className="mono-ref">{g.momo_ref}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Disburse New Grant */}
        <section className="panel" aria-label={t("disburseLinkGrant")}>
          <div className="panel-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 className="panel-title">{t("disburseLinkGrant")}</h2>
              <p className="panel-sub">{t("dacfBannerSub")}</p>
            </div>
          </div>

          <form onSubmit={handleDisburseGrant}>
            <div className="field">
              <label htmlFor="dacf-rec">Beneficiary</label>
              <select
                id="dacf-rec"
                value={recipientId}
                onChange={(e) => setRecipientId(Number(e.target.value))}
              >
                {entrepreneurs.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.district})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="dacf-dist">District Assembly</label>
                <input
                  id="dacf-dist"
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="dacf-amt">Value (GHS)</label>
                <input
                  id="dacf-amt"
                  type="number"
                  min="100"
                  value={valueGhs}
                  onChange={(e) => setValueGhs(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="dacf-purp">Grant Item / Purpose</label>
              <input
                id="dacf-purp"
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="dacf-note">Tracking Note</label>
              <textarea
                id="dacf-note"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={disbursing}>
              <PlusCircle size={15} aria-hidden="true" />
              <span>{disbursing ? "…" : t("disburseViaMoMo")}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Compliance & Append-Only Audit Log */}
      {fairness && (
        <section className="panel" aria-label={t("governanceAuditLog")}>
          <div className="panel-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 className="panel-title">{t("governanceAuditLog")}</h2>
            </div>
          </div>

          <div className="grid-4" style={{ marginBottom: 18 }}>
            {fairness.fairness_checks.map((chk, idx) => (
              <div key={idx} className="inset-box">
                <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--green)", fontSize: "0.78rem", fontWeight: 700 }}>
                  <CheckCircle2 size={14} aria-hidden="true" /> {chk.status}
                </div>
                <p className="panel-sub" style={{ marginTop: 6, fontSize: "0.78rem" }}>{chk.rule}</p>
              </div>
            ))}
          </div>

          <div>
            {fairness.audit_logs.slice(0, 8).map((log) => (
              <div key={log.id} className="ledger-row-item">
                <div>
                  <strong className="mono-ref" style={{ color: "var(--ink-900)" }}>{log.action}</strong>
                  <p className="panel-sub">{log.details}</p>
                </div>
                <span className="tag">
                  {log.actor_name} · {log.actor_role}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
