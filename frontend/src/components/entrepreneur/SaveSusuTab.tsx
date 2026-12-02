import React, { useState } from "react";
import { Plus, Users, X } from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { EntrepreneurDashboard } from "../../types/carevia";

interface SaveSusuTabProps {
  dashboard: EntrepreneurDashboard;
  onRefresh: () => Promise<void>;
}

export function SaveSusuTab({ dashboard, onRefresh }: SaveSusuTabProps) {
  const { settings, t, announce } = useAccessibility();
  const { user, savings_goals: goals, susu_groups: groups, wallet } = dashboard;

  const [pin, setPin] = useState("1234");
  const [depositAmounts, setDepositAmounts] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showNewGoal, setShowNewGoal] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("800");
  const [goalAuto, setGoalAuto] = useState("30");

  const totalSaved = goals.reduce((acc, g) => acc + g.current_amount, 0);

  const handleDeposit = async (goalId: number, goalTitle: string, defaultAmt: number) => {
    const amount = Number(depositAmounts[goalId] || defaultAmt);
    if (!amount || amount <= 0) return;
    setBusyId(`dep-${goalId}`);
    const oldScore = dashboard.trust_passport.score;
    try {
      const res = await api.depositSavings({ user_id: user.id, goal_id: goalId, amount, pin });
      await onRefresh();
      announce(
        `Saved GHS ${amount.toFixed(2)} (${res.momo_ref})`,
        `Deposited to ${goalTitle}. Trust Score: ${oldScore} → ${res.trust_passport.score}.`,
        "success",
        settings.audio_guide
      );
    } catch (err) {
      announce("Deposit failed", err instanceof Error ? err.message : "Unable to deposit.", "warning");
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdraw = async (goalId: number, goalTitle: string, maxAmt: number) => {
    const amount = Math.min(Number(depositAmounts[goalId] || 20), maxAmt);
    if (!amount || amount <= 0) return;
    setBusyId(`wd-${goalId}`);
    try {
      const res = await api.withdrawSavings({
        user_id: user.id,
        goal_id: goalId,
        amount,
        pin,
        emergency_override: true,
      });
      await onRefresh();
      announce(
        `Withdrew GHS ${amount.toFixed(2)} (${res.momo_ref})`,
        `Transferred back to your ${wallet?.provider || "MoMo"} wallet from ${goalTitle}.`,
        "info",
        settings.audio_guide
      );
    } catch (err) {
      announce("Withdrawal failed", err instanceof Error ? err.message : "Unable to withdraw.", "warning");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName.trim()) return;
    setBusyId("create-goal");
    try {
      await api.createSavingsGoal({
        user_id: user.id,
        name: goalName.trim(),
        target_amount: Number(goalTarget) || 800,
        auto_amount: Number(goalAuto) || 25,
      });
      setGoalName("");
      setShowNewGoal(false);
      await onRefresh();
      announce("Goal Created", `${goalName.trim()} added to your savings portfolio.`, "success");
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not create goal.", "warning");
    } finally {
      setBusyId(null);
    }
  };

  const handleSusuContribute = async (groupId: number, groupName: string, amount: number) => {
    setBusyId(`susu-${groupId}`);
    const oldScore = dashboard.trust_passport.score;
    try {
      const res = await api.contributeSusu({ user_id: user.id, group_id: groupId, amount, pin });
      await onRefresh();
      announce(
        `Susu Verified (${res.momo_ref})`,
        `GHS ${amount.toFixed(2)} recorded in ${groupName}. Trust Score: ${oldScore} → ${res.trust_passport.score}.`,
        "success",
        settings.audio_guide
      );
    } catch (err) {
      announce("Contribution failed", err instanceof Error ? err.message : "Could not contribute.", "warning");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="section-stack">
      {/* Top Portfolio Summary */}
      <section className="grid-3" aria-label="Savings portfolio metrics">
        <div className="metric-card">
          <span className="label-overline">{t("totalGoalSavings")}</span>
          <span className="metric-card-val tabular">
            GHS {totalSaved.toLocaleString("en-GH", { minimumFractionDigits: 2 })}
          </span>
          <span className="metric-card-note">{t("totalGoalSavingsNote")}</span>
        </div>

        <div className="metric-card">
          <span className="label-overline">{t("availableWallet")} {wallet?.provider || "MoMo"}</span>
          <span className="metric-card-val tabular">
            GHS {(wallet?.simulated_balance ?? 0).toLocaleString("en-GH", { minimumFractionDigits: 2 })}
          </span>
          <span className="metric-card-note">{t("linkedFundingSource")}</span>
        </div>

        <div className="metric-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <span className="label-overline">{t("authorizationPin")}</span>
          <div className="inline-group" style={{ marginTop: 8 }}>
            <input
              aria-label="Carevia authorization PIN"
              type="password"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              style={{
                width: 90,
                minHeight: 38,
                padding: "6px 10px",
                borderRadius: 8,
                border: "1px solid var(--border-strong)",
                background: "var(--surface)",
                color: "var(--ink-900)",
              }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowNewGoal(true)}
            >
              <Plus size={14} aria-hidden="true" /> {t("newGoalBtn")}
            </button>
          </div>
        </div>
      </section>

      {/* Savings Goals Grid */}
      <section className="panel" aria-label={t("personalSavingsGoals")}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">{t("personalSavingsGoals")}</h2>
            <p className="panel-sub">{t("personalSavingsSub")}</p>
          </div>
          <span className="tag">Hard Proof · 35 pts</span>
        </div>

        <div className="grid-2">
          {goals.map((g) => {
            const pct = Math.min(100, Math.round((g.current_amount / Math.max(g.target_amount, 1)) * 100));
            const inputVal = depositAmounts[g.id] ?? String(g.auto_amount || 20);
            return (
              <div key={g.id} className="inset-box" style={{ background: "var(--surface)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: "0.94rem" }}>{g.name}</strong>
                    <p className="panel-sub tabular">
                      GHS {g.current_amount.toFixed(2)} of GHS {g.target_amount.toFixed(2)} ({pct}%)
                    </p>
                  </div>
                  <span className="tag tag-gold">{g.streak_weeks}w streak</span>
                </div>

                <div className="meter-track" style={{ margin: "12px 0 14px" }}>
                  <div className="meter-fill green" style={{ width: `${pct}%` }} />
                </div>

                <div className="inline-group">
                  <input
                    type="number"
                    min="5"
                    aria-label={`Deposit amount for ${g.name}`}
                    value={inputVal}
                    onChange={(e) => setDepositAmounts((prev) => ({ ...prev, [g.id]: e.target.value }))}
                    style={{
                      minHeight: 40,
                      padding: "6px 10px",
                      borderRadius: 8,
                      border: "1px solid var(--border-strong)",
                      background: "var(--surface)",
                      color: "var(--ink-900)",
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busyId === `dep-${g.id}`}
                    onClick={() => handleDeposit(g.id, g.name, g.auto_amount || 20)}
                  >
                    {busyId === `dep-${g.id}` ? "…" : `${t("depositBtn")} GHS ${inputVal}`}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId === `wd-${g.id}` || g.current_amount <= 0}
                    onClick={() => handleWithdraw(g.id, g.name, g.current_amount)}
                  >
                    {t("withdrawBtn")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Digital Susu / VSLA Groups */}
      <section className="panel" aria-label={t("digitalSusuLedgers")}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">{t("digitalSusuLedgers")}</h2>
            <p className="panel-sub">{t("digitalSusuSub")}</p>
          </div>
          <span className="tag tag-green">Social Proof · 20 pts</span>
        </div>

        <div className="grid-2">
          {groups.map((grp) => (
            <div key={grp.id} className="inset-box" style={{ background: "var(--surface)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div>
                  <strong style={{ fontSize: "0.92rem" }}>{grp.name}</strong>
                  <p className="panel-sub">
                    {grp.district} · Leader: {grp.leader_name}
                  </p>
                </div>
                <span className="tag tag-green">{t("endorsedTag")}</span>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  margin: "12px 0",
                  padding: "10px 0",
                  borderTop: "1px solid var(--border)",
                  borderBottom: "1px solid var(--border)",
                  fontSize: "0.82rem",
                }}
              >
                <span>
                  <Users size={13} aria-hidden="true" /> {grp.member_count} ·{" "}
                  <strong className="tabular">GHS {grp.pool_balance.toLocaleString()}</strong>
                </span>
                <span className="tabular">
                  <strong>{grp.my_contributions_count}x (GHS {grp.my_contributions_total})</strong>
                </span>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block btn-sm"
                disabled={busyId === `susu-${grp.id}`}
                onClick={() => handleSusuContribute(grp.id, grp.name, grp.contribution_amount)}
              >
                {busyId === `susu-${grp.id}`
                  ? "…"
                  : `${t("contributeBtn")} GHS ${grp.contribution_amount} (${grp.cycle_label})`}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* New Goal Modal */}
      {showNewGoal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewGoal(false);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: 440 }}>
            <div className="panel-header">
              <h2 className="panel-title">Create Savings Goal</h2>
              <button type="button" className="icon-btn" onClick={() => setShowNewGoal(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateGoal}>
              <div className="field">
                <label htmlFor="ng-name">Goal Title</label>
                <input
                  id="ng-name"
                  type="text"
                  placeholder="e.g. Solar Sewing Motor"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  required
                />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="ng-target">Target (GHS)</label>
                  <input
                    id="ng-target"
                    type="number"
                    min="50"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="ng-auto">Weekly Amount (GHS)</label>
                  <input
                    id="ng-auto"
                    type="number"
                    min="5"
                    value={goalAuto}
                    onChange={(e) => setGoalAuto(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={busyId === "create-goal"}>
                Create Goal
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
