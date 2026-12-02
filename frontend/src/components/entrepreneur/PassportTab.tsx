import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Link2,
  MessageSquareText,
  RefreshCw,
  Smartphone,
  Volume2,
  X,
} from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { EntrepreneurDashboard } from "../../types/carevia";

interface PassportTabProps {
  dashboard: EntrepreneurDashboard;
  onRefresh: () => Promise<void>;
  onJumpTab: (tab: "save" | "records" | "credit") => void;
}

export function PassportTab({ dashboard, onRefresh, onJumpTab }: PassportTabProps) {
  const { settings, t, announce, speak } = useAccessibility();
  const { user, trust_passport: passport, wallet, transactions, notifications } = dashboard;

  const [showMoMoModal, setShowMoMoModal] = useState(false);
  const [inflowAmount, setInflowAmount] = useState("180");
  const [counterparty, setCounterparty] = useState(`${user.district} Market Customer`);
  const [inflowDesc, setInflowDesc] = useState(
    user.business_type ? `${user.business_type} MoMo Order` : "Customer Payment"
  );
  const [syncing, setSyncing] = useState(false);

  const [showWalletLinker, setShowWalletLinker] = useState(false);
  const [provider, setProvider] = useState<"MTN MoMo" | "Telecel Cash" | "AT Money">(
    (wallet?.provider as "MTN MoMo" | "Telecel Cash" | "AT Money") || "MTN MoMo"
  );
  const [walletPhone, setWalletPhone] = useState(wallet?.wallet_phone || user.phone);
  const [linking, setLinking] = useState(false);

  const [ledgerView, setLedgerView] = useState<"transactions" | "sms">("transactions");

  const scorePct = Math.max(0, Math.min(100, passport.score));
  const circumference = 2 * Math.PI * 40;
  const dashOffset = circumference - (scorePct / 100) * circumference;

  const handleSimulateMoMo = async (presetAmount?: number) => {
    const amt = presetAmount ?? Number(inflowAmount);
    if (!amt || amt <= 0) return;
    setSyncing(true);
    const oldScore = passport.score;
    try {
      const res = await api.simulateMoMoInflow({
        user_id: user.id,
        amount: amt,
        counterparty: counterparty.trim() || `${user.district} Buyer`,
        description: inflowDesc.trim() || "Verified MoMo Inflow",
      });
      await onRefresh();
      setShowMoMoModal(false);
      const newScore = res.trust_passport.score;
      const diff = newScore - oldScore;
      announce(
        `MoMo Inflow Verified (${res.momo_ref})`,
        `GHS ${amt.toFixed(2)} recorded automatically. Trust Score: ${oldScore} → ${newScore}${diff > 0 ? ` (+${diff})` : ""} (${res.trust_passport.band}).`,
        "success",
        settings.audio_guide
      );
    } catch (err) {
      announce("Sync failed", err instanceof Error ? err.message : "Unable to sync payment.", "warning");
    } finally {
      setSyncing(false);
    }
  };

  const handleLinkWallet = async () => {
    setLinking(true);
    try {
      await api.linkWallet(user.id, {
        provider,
        wallet_phone: walletPhone.trim(),
        auto_record_consent: true,
      });
      await onRefresh();
      setShowWalletLinker(false);
      announce(
        `${provider} Connected`,
        `Read-only MoMo inflow sync enabled on ${walletPhone}. Carevia never asks for your MoMo PIN.`,
        "success"
      );
    } catch (err) {
      announce("Wallet update failed", err instanceof Error ? err.message : "Could not link wallet.", "warning");
    } finally {
      setLinking(false);
    }
  };

  const speakPassport = () => {
    const breakdown = passport.factors
      .map((f) => `${f.label}: ${f.score} of ${f.max_score}`)
      .join(". ");
    speak(
      `${user.full_name}, ${user.business_name}. ` +
        `Linked ${wallet?.provider ?? "MoMo"} balance is ${wallet?.simulated_balance.toFixed(2) ?? "0"} Ghana Cedis. ` +
        `Fair Trust Score ${passport.score} out of 100, ${passport.band}. Disability weight zero percent. ` +
        `Recommended credit up to ${passport.max_recommended_loan} Ghana Cedis. ${breakdown}`,
      true
    );
  };

  return (
    <div className="section-stack">
      {/* 1. PORTFOLIO & TRUST PASSPORT HERO (Dark Institutional Panel) */}
      <section className="panel panel-dark" aria-label="Account balance and trust passport">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
            flexWrap: "wrap",
          }}
        >
          <div>
            <span className="label-overline">
              {wallet ? `${wallet.provider} · ${wallet.wallet_phone}` : "Linked Mobile Wallet"}
            </span>
            <p className="balance-figure tabular">
              GHS {wallet ? wallet.simulated_balance.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
              <span className="tag tag-dark">{passport.band}</span>
              <span className="tag tag-dark">{t("disabilityWeightZero")}</span>
              {user.kyc_verified && <span className="tag tag-dark">{t("ghanaCardKyc")}</span>}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div className="score-ring-box" aria-label={`${t("fairTrustScore")} ${passport.score} out of 100`}>
              <svg viewBox="0 0 96 96" className="score-ring-svg" aria-hidden="true">
                <circle cx="48" cy="48" r="40" className="score-ring-track" />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  className="score-ring-progress"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="score-ring-center">
                <strong>{passport.score}</strong>
                <span>/ 100</span>
              </div>
            </div>
            <div>
              <span className="label-overline">{t("fairTrustScore")}</span>
              <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "rgba(255,255,255,0.82)" }}>
                {t("creditTierLabel")}: <strong className="tabular">GHS {passport.max_recommended_loan.toLocaleString()}</strong>
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
                {t("safeCeilingLabel")}: GHS {passport.safe_monthly_instalment.toFixed(0)}/mo
              </p>
            </div>
          </div>
        </div>

        {/* Clean Action Strip */}
        <div
          style={{
            marginTop: 22,
            paddingTop: 18,
            borderTop: "1px solid rgba(255,255,255,0.12)",
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => setShowMoMoModal(true)}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>{t("recordMoMoInflow")}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ background: "rgba(255,255,255,0.08)", color: "#fff", borderColor: "rgba(255,255,255,0.2)" }}
            onClick={() => onJumpTab("save")}
          >
            {t("depositToSavings")}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ background: "rgba(255,255,255,0.08)", color: "#fff", borderColor: "rgba(255,255,255,0.2)" }}
            onClick={() => onJumpTab("credit")}
          >
            {t("applyForCredit")}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ background: "transparent", color: "rgba(255,255,255,0.85)", borderColor: "rgba(255,255,255,0.18)" }}
            onClick={speakPassport}
          >
            <Volume2 size={15} aria-hidden="true" />
            <span>{t("speakSummary")}</span>
          </button>
        </div>
      </section>

      {/* 2. KEY INSTITUTIONAL METRICS (3-Column Calm Strip) */}
      <section className="grid-3" aria-label="Financial readiness metrics">
        <div className="metric-card">
          <span className="label-overline">{t("verifiedSavings")}</span>
          <span className="metric-card-val tabular">
            GHS {passport.cashflow_summary.total_saved.toLocaleString("en-GH", { minimumFractionDigits: 2 })}
          </span>
          <span className="metric-card-note">{t("verifiedSavingsNote")}</span>
        </div>

        <div className="metric-card">
          <span className="label-overline">{t("verifiedMoMoInflows")}</span>
          <span className="metric-card-val tabular">
            GHS {passport.cashflow_summary.verified_momo_inflows.toLocaleString("en-GH", { minimumFractionDigits: 2 })}
          </span>
          <span className="metric-card-note">{t("verifiedMoMoInflowsNote")}</span>
        </div>

        <div className="metric-card">
          <span className="label-overline">{t("unlockedAccess")}</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
            <span className={`tag ${passport.unlocked_access.savings ? "tag-green" : ""}`}>
              <CheckCircle2 size={12} aria-hidden="true" /> {t("unlockedSavings")}
            </span>
            <span className={`tag ${passport.unlocked_access.micro_insurance ? "tag-green" : ""}`}>
              <CheckCircle2 size={12} aria-hidden="true" /> {t("unlockedInsurance")}
            </span>
            <span className={`tag ${passport.unlocked_access.fair_credit ? "tag-green" : ""}`}>
              <CheckCircle2 size={12} aria-hidden="true" /> {t("unlockedCredit")}
            </span>
          </div>
        </div>
      </section>

      {/* 3. ASYMMETRIC MAIN GRID: 3-LAYER TRUST SCORE + LINKED WALLET & LEDGER */}
      <div className="grid-2-asym">
        {/* Left: Transparent 3-Layer Scoring Breakdown */}
        <section className="panel" aria-label={t("explainableBreakdown")}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">{t("explainableBreakdown")}</h2>
              <p className="panel-sub">
                {settings.easy_read ? t("explainableBreakdownEasy") : t("explainableBreakdownSub")}
              </p>
            </div>
            <span className="tag tag-green">FC-01 Verified</span>
          </div>

          <div className="meter-list">
            {passport.factors.map((f) => {
              const pct = Math.round((f.score / f.max_score) * 100);
              return (
                <div key={f.key}>
                  <div className="meter-row-top">
                    <div>
                      <strong style={{ fontWeight: 600 }}>{f.label}</strong>
                      <span style={{ marginLeft: 8, fontSize: "0.74rem", color: "var(--ink-500)" }}>
                        {f.trust_layer}
                      </span>
                    </div>
                    <strong className="tabular" style={{ fontSize: "0.84rem" }}>
                      {f.score} / {f.max_score}
                    </strong>
                  </div>
                  <div
                    className="meter-track"
                    role="progressbar"
                    aria-valuenow={f.score}
                    aria-valuemin={0}
                    aria-valuemax={f.max_score}
                    aria-label={f.label}
                  >
                    <div className={`meter-fill ${pct >= 75 ? "green" : ""}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="panel-sub" style={{ fontSize: "0.77rem", marginTop: 4 }}>
                    {f.summary}
                  </p>
                </div>
              );
            })}
          </div>

          {passport.tips.length > 0 && (
            <div className="inset-box" style={{ marginTop: 18 }}>
              <span className="label-overline" style={{ marginBottom: 6 }}>{t("howToGrowScore")}</span>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.82rem", color: "var(--ink-700)" }}>
                {passport.tips.map((tip, idx) => (
                  <li key={idx} style={{ marginBottom: 4 }}>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Right: Connected Wallet + Quick MoMo Demo Trigger */}
        <div className="section-stack">
          <section className="panel" aria-label={t("linkedMobileWallet")}>
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="panel-title">{t("linkedMobileWallet")}</h2>
                <p className="panel-sub">{t("linkedWalletSub")}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowWalletLinker((v) => !v)}
              >
                <Link2 size={14} aria-hidden="true" />
                <span>{showWalletLinker ? t("cancelBtn") : t("changeBtn")}</span>
              </button>
            </div>

            <div className="inset-box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Smartphone size={18} style={{ color: "var(--ink-700)" }} aria-hidden="true" />
                <div>
                  <strong style={{ display: "block", fontSize: "0.88rem" }}>
                    {wallet?.provider || "MTN MoMo"}
                  </strong>
                  <span className="mono-ref">{wallet?.wallet_phone || user.phone}</span>
                </div>
              </div>
              <span className="tag tag-green">{t("autoSyncOn")}</span>
            </div>

            {showWalletLinker && (
              <div style={{ marginTop: 14 }}>
                <div className="field">
                  <label htmlFor="switch-provider">Network</label>
                  <select
                    id="switch-provider"
                    value={provider}
                    onChange={(e) => setProvider(e.target.value as "MTN MoMo" | "Telecel Cash" | "AT Money")}
                  >
                    <option value="MTN MoMo">MTN MoMo</option>
                    <option value="Telecel Cash">Telecel Cash</option>
                    <option value="AT Money">AT Money</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="switch-phone">Wallet Number</label>
                  <input
                    id="switch-phone"
                    type="tel"
                    value={walletPhone}
                    onChange={(e) => setWalletPhone(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={handleLinkWallet}
                  disabled={linking}
                >
                  {linking ? "Saving..." : `Link ${provider}`}
                </button>
              </div>
            )}

            {/* Subtle, clean Demo Inflow Presets */}
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
              <span className="label-overline" style={{ marginBottom: 8 }}>
                {t("simulateMoMoLabel")}
              </span>
              <div className="preset-row">
                {[80, 180, 240].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="preset-btn tabular"
                    disabled={syncing}
                    onClick={() => handleSimulateMoMo(amt)}
                  >
                    + GHS {amt}
                  </button>
                ))}
                <button
                  type="button"
                  className="preset-btn"
                  onClick={() => setShowMoMoModal(true)}
                >
                  {t("customBtn")}
                </button>
              </div>
            </div>
          </section>

          {/* Activity & SMS Receipts Panel */}
          <section className="panel" aria-label={t("recentActivity")}>
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <h2 className="panel-title">{t("recentActivity")}</h2>
              <div className="segmented" style={{ width: "auto" }}>
                <button
                  type="button"
                  className={ledgerView === "transactions" ? "active" : ""}
                  onClick={() => setLedgerView("transactions")}
                >
                  {t("momoLedgerTab")}
                </button>
                <button
                  type="button"
                  className={ledgerView === "sms" ? "active" : ""}
                  onClick={() => setLedgerView("sms")}
                >
                  <MessageSquareText size={13} aria-hidden="true" /> {t("smsTab")} ({notifications.length})
                </button>
              </div>
            </div>

            {ledgerView === "transactions" ? (
              <div>
                {transactions.slice(0, 6).map((tx) => {
                  const isIn = tx.direction === "in";
                  return (
                    <div key={tx.id} className="ledger-row-item">
                      <div className="ledger-left">
                        <span className={`tx-dot ${isIn ? "in" : ""}`} aria-hidden="true">
                          {isIn ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: "block", fontSize: "0.86rem" }}>
                            {tx.counterparty}
                          </strong>
                          <span style={{ display: "block", fontSize: "0.75rem", color: "var(--ink-500)" }}>
                            {tx.description}
                          </span>
                          <span className="mono-ref">{tx.momo_ref}</span>
                        </div>
                      </div>
                      <div className="ledger-right">
                        <div className={isIn ? "amt-in" : "amt-out"}>
                          {isIn ? "+" : "-"}GHS {tx.amount.toFixed(2)}
                        </div>
                        <span style={{ fontSize: "0.7rem", color: "var(--ink-500)" }}>
                          {tx.source === "verified_momo" ? "Verified MoMo" : "Cash"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div>
                {notifications.slice(0, 6).map((n) => (
                  <div key={n.id} className="ledger-row-item" style={{ alignItems: "flex-start" }}>
                    <div>
                      <strong style={{ display: "block", fontSize: "0.84rem" }}>{n.title}</strong>
                      <p className="panel-sub" style={{ fontSize: "0.78rem" }}>{n.message}</p>
                    </div>
                    <span className="tag">{n.channel.toUpperCase()}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Modal for Custom Customer MoMo Inflow */}
      {showMoMoModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="momo-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMoMoModal(false);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: 460 }}>
            <div className="panel-header">
              <div>
                <h2 id="momo-modal-title" className="panel-title">Record Incoming MoMo Payment</h2>
                <p className="panel-sub">
                  Simulates an external customer payment into {wallet?.provider || "MTN MoMo"} and updates your Trust Score live.
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setShowMoMoModal(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="field">
              <label htmlFor="momo-amt">Amount (GHS)</label>
              <input
                id="momo-amt"
                type="number"
                min="1"
                value={inflowAmount}
                onChange={(e) => setInflowAmount(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="momo-sender">Customer / Counterparty</label>
              <input
                id="momo-sender"
                type="text"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="momo-desc">Reference Description</label>
              <input
                id="momo-desc"
                type="text"
                value={inflowDesc}
                onChange={(e) => setInflowDesc(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={syncing}
              onClick={() => handleSimulateMoMo()}
            >
              {syncing ? "Recording..." : `Record GHS ${inflowAmount || 0} Payment`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
