import React, { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, PlusCircle } from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { EntrepreneurDashboard } from "../../types/carevia";

interface RecordsTabProps {
  dashboard: EntrepreneurDashboard;
  onRefresh: () => Promise<void>;
}

const SALE_PRESETS = [
  { label: "Market Sale", amount: 95, category: "Daily Sales" },
  { label: "Wholesale Order", amount: 220, category: "Bulk Order" },
  { label: "Service Income", amount: 140, category: "Service Income" },
];

const EXPENSE_PRESETS = [
  { label: "Raw Stock", amount: 110, category: "Inventory & Stock", access: false },
  { label: "Accessible Transport", amount: 25, category: "Accessible Transport", access: true },
  { label: "Assistive / Helper Cost", amount: 40, category: "Disability Access Cost", access: true },
];

export function RecordsTab({ dashboard, onRefresh }: RecordsTabProps) {
  const { settings, t, announce } = useAccessibility();
  const { user, bookkeeping, trust_passport: passport } = dashboard;
  const cf = passport.cashflow_summary;

  const [entryType, setEntryType] = useState<"sale" | "expense">("sale");
  const [amount, setAmount] = useState("120");
  const [category, setCategory] = useState("Daily Business Sales");
  const [isAccessCost, setIsAccessCost] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const submitEntry = async (override?: {
    entry_type: "sale" | "expense";
    amount: number;
    category: string;
    is_disability_access_cost: boolean;
    note?: string;
  }) => {
    const payload = override ?? {
      entry_type: entryType,
      amount: Number(amount),
      category: category.trim() || (entryType === "sale" ? "Daily Sales" : "Operating Expense"),
      is_disability_access_cost: entryType === "expense" ? isAccessCost : false,
      note: note.trim() || undefined,
    };
    if (!payload.amount || payload.amount <= 0) return;

    setSaving(true);
    const oldScore = passport.score;
    try {
      const res = await api.addBookkeeping({ user_id: user.id, ...payload });
      await onRefresh();
      setNote("");
      announce(
        payload.entry_type === "sale" ? "Sale Recorded" : "Expense Recorded",
        `GHS ${payload.amount.toFixed(2)} (${payload.category}).` +
          (payload.is_disability_access_cost ? " Protected under FC-07 (no score penalty)." : "") +
          ` Trust Score: ${oldScore} → ${res.trust_passport.score}.`,
        "success",
        settings.audio_guide
      );
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not record entry.", "warning");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="section-stack">
      {/* 4-Column Cashflow Summary */}
      <section className="grid-4" aria-label="Cashflow summary">
        <div className="metric-card">
          <span className="label-overline">{t("verifiedMoMoPlusSales")}</span>
          <span className="metric-card-val tabular">
            GHS {(cf.verified_momo_inflows + cf.logged_sales).toLocaleString()}
          </span>
        </div>
        <div className="metric-card">
          <span className="label-overline">{t("operatingCosts")}</span>
          <span className="metric-card-val tabular">
            GHS {cf.business_expenses.toLocaleString()}
          </span>
        </div>
        <div className="metric-card">
          <span className="label-overline">{t("protectedAccessCosts")}</span>
          <span className="metric-card-val tabular" style={{ color: "var(--green)" }}>
            GHS {cf.protected_access_costs.toLocaleString()}
          </span>
          <span className="metric-card-note">{t("fc07ExcludedNote")}</span>
        </div>
        <div className="metric-card">
          <span className="label-overline">{t("totalSavedLabel")}</span>
          <span className="metric-card-val tabular">GHS {cf.total_saved.toLocaleString()}</span>
        </div>
      </section>

      <div className="grid-2-asym">
        {/* Left: 2-Tap Bookkeeping Entry */}
        <section className="panel" aria-label={t("logDailyRecord")}>
          <div className="panel-header">
            <div>
              <h2 className="panel-title">{t("logDailyRecord")}</h2>
              <p className="panel-sub">{t("logDailyRecordSub")}</p>
            </div>
            <span className="tag">FC-07</span>
          </div>

          <span className="label-overline" style={{ marginBottom: 8 }}>{t("quickPresetsLabel")}</span>
          <div className="preset-row" style={{ marginBottom: 10 }}>
            {SALE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="preset-btn tabular"
                disabled={saving}
                onClick={() =>
                  submitEntry({
                    entry_type: "sale",
                    amount: p.amount,
                    category: p.category,
                    is_disability_access_cost: false,
                    note: `Quick log: ${p.label}`,
                  })
                }
              >
                + {p.label} (GHS {p.amount})
              </button>
            ))}
          </div>
          <div className="preset-row" style={{ marginBottom: 18 }}>
            {EXPENSE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="preset-btn tabular"
                disabled={saving}
                onClick={() =>
                  submitEntry({
                    entry_type: "expense",
                    amount: p.amount,
                    category: p.category,
                    is_disability_access_cost: p.access,
                    note: p.access ? "FC-07 protected disability access expense" : `Quick log: ${p.label}`,
                  })
                }
              >
                − {p.label} (GHS {p.amount})
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitEntry();
            }}
            style={{ paddingTop: 16, borderTop: "1px solid var(--border)" }}
          >
            <div className="segmented" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={entryType === "sale" ? "active" : ""}
                onClick={() => {
                  setEntryType("sale");
                  setIsAccessCost(false);
                  setCategory("Daily Business Sales");
                }}
              >
                {t("saleMoneyIn")}
              </button>
              <button
                type="button"
                className={entryType === "expense" ? "active" : ""}
                onClick={() => {
                  setEntryType("expense");
                  setCategory("Inventory & Stock");
                }}
              >
                {t("expenseMoneyOut")}
              </button>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="bk-amt">{t("amountGhsLabel")}</label>
                <input
                  id="bk-amt"
                  type="number"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="bk-cat">{t("categoryLabel")}</label>
                <input
                  id="bk-cat"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                />
              </div>
            </div>

            {entryType === "expense" && (
              <label className="switch-row" style={{ borderTop: "1px solid var(--border)", marginBottom: 12 }}>
                <div>
                  <strong>{t("fc07ToggleTitle")}</strong>
                  <span>{t("fc07ToggleSub")}</span>
                </div>
                <input
                  type="checkbox"
                  checked={isAccessCost}
                  onChange={(e) => setIsAccessCost(e.target.checked)}
                />
              </label>
            )}

            <div className="field">
              <label htmlFor="bk-note">{t("shortNoteOptional")}</label>
              <input
                id="bk-note"
                type="text"
                placeholder="e.g. Sold 3 basins of refined shea butter"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
              <PlusCircle size={16} aria-hidden="true" />
              <span>{saving ? "…" : t("saveRecordBtn")}</span>
            </button>
          </form>
        </section>

        {/* Right: Ledger History */}
        <section className="panel" aria-label={t("businessLedger")}>
          <div className="panel-header" style={{ marginBottom: 8 }}>
            <h2 className="panel-title">{t("businessLedger")}</h2>
            <span className="tag">{bookkeeping.length}</span>
          </div>

          <div>
            {bookkeeping.slice(0, 10).map((b) => {
              const isSale = b.entry_type === "sale";
              return (
                <div key={b.id} className="ledger-row-item">
                  <div className="ledger-left">
                    <span className={`tx-dot ${isSale ? "in" : ""}`} aria-hidden="true">
                      {isSale ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: "block", fontSize: "0.86rem" }}>{b.category}</strong>
                      {b.note && (
                        <span style={{ display: "block", fontSize: "0.75rem", color: "var(--ink-500)" }}>
                          {b.note}
                        </span>
                      )}
                      <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                        <span className="tag">
                          {b.source === "verified_momo" ? "Auto-Synced MoMo" : "Cash Log"}
                        </span>
                        {b.is_disability_access_cost && (
                          <span className="tag tag-gold">FC-07 Protected</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="ledger-right">
                    <span className={isSale ? "amt-in" : "amt-out"}>
                      {isSale ? "+" : "-"}GHS {b.amount.toFixed(2)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
