import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useAccessibility } from "../../context/AccessibilityContext";
import { api } from "../../lib/api";
import type { AdminOverviewResponse, IndividualProgressItem, Persona } from "../../types/carevia";
import {
  AdminLoansView,
  AdminPartnersView,
  AdminSavingsView,
  AdminUsersView,
} from "./admin/AdminOpsViews";
import {
  AdminAuditLogsView,
  AdminComplaintsView,
  AdminContentA11yView,
  AdminDacfOversightView,
  AdminImpactView,
  AdminSettingsView,
} from "./admin/AdminImpactViews";

export type AdminSection =
  | "dashboard"
  | "users"
  | "partners"
  | "loans"
  | "savings"
  | "dacf"
  | "complaints"
  | "impact"
  | "content"
  | "audit"
  | "settings";

interface AdminPortalProps {
  adminUser: Persona;
  activeSection: AdminSection;
  onNavigateSection?: (section: AdminSection) => void;
  onPersonasChanged?: () => Promise<unknown>;
}

const PERSON_COLORS = ["#047857", "#D9820B", "#2563EB", "#7C3AED", "#DB2777", "#0891B2"];

const PILLAR_LEGEND = [
  { key: "savings", label: "MoMo Savings (35)", color: "#047857" },
  { key: "momo", label: "MoMo Inflows (25)", color: "#0EA5E9" },
  { key: "susu", label: "Digital Susu (20)", color: "#D9820B" },
  { key: "bookkeeping", label: "Daily Records (10)", color: "#6366F1" },
  { key: "repayment", label: "Repayments (10)", color: "#14B8A6" },
] as const;

function TrajectoryLineChart({
  individuals,
  selectedUserId,
  onSelectUser,
}: {
  individuals: IndividualProgressItem[];
  selectedUserId: number | null;
  onSelectUser: (id: number | null) => void;
}) {
  if (individuals.length === 0) return null;

  const width = 540;
  const height = 240;
  const padL = 38;
  const padR = 24;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const labels = individuals[0].score_history.map((p) => p.label);
  const xFor = (i: number) => padL + (i / Math.max(1, labels.length - 1)) * plotW;
  const yFor = (score: number) => padT + plotH - (Math.max(0, Math.min(100, score)) / 100) * plotH;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="admin-chart-svg"
        role="img"
        aria-label="Line chart of individual Fair Trust Score progression over time"
      >
        {[0, 20, 40, 60, 80, 100].map((val) => {
          const y = yFor(val);
          const isTier = val === 40 || val === 60 || val === 80;
          return (
            <g key={val}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity={isTier ? 0.22 : 0.08}
                strokeDasharray={isTier ? "4 4" : undefined}
              />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {val}
              </text>
            </g>
          );
        })}

        <text x={width - padR} y={yFor(80) - 4} textAnchor="end" className="chart-tier-label">
          Growth (80+)
        </text>
        <text x={width - padR} y={yFor(60) - 4} textAnchor="end" className="chart-tier-label">
          Standard (60+)
        </text>
        <text x={width - padR} y={yFor(40) - 4} textAnchor="end" className="chart-tier-label">
          Starter (40+)
        </text>

        {labels.map((lbl, i) => (
          <text key={lbl} x={xFor(i)} y={height - 10} textAnchor="middle" className="chart-axis-text">
            {lbl}
          </text>
        ))}

        {individuals.map((person, idx) => {
          const color = PERSON_COLORS[idx % PERSON_COLORS.length];
          const isDimmed = selectedUserId !== null && selectedUserId !== person.user_id;
          const pointsStr = person.score_history
            .map((pt, i) => `${xFor(i).toFixed(1)},${yFor(pt.score).toFixed(1)}`)
            .join(" ");
          const last = person.score_history[person.score_history.length - 1];

          return (
            <g
              key={person.user_id}
              opacity={isDimmed ? 0.24 : 1}
              style={{ cursor: "pointer", transition: "opacity 0.2s ease" }}
              onClick={() =>
                onSelectUser(selectedUserId === person.user_id ? null : person.user_id)
              }
            >
              <polyline
                fill="none"
                stroke={color}
                strokeWidth={selectedUserId === person.user_id ? 3.5 : 2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={pointsStr}
              />
              {person.score_history.map((pt, i) => (
                <circle
                  key={`${person.user_id}-${pt.label}`}
                  cx={xFor(i)}
                  cy={yFor(pt.score)}
                  r={i === person.score_history.length - 1 ? 5 : 3.2}
                  fill={color}
                  stroke="var(--surface)"
                  strokeWidth="1.5"
                >
                  <title>{`${person.full_name} · ${pt.label}: ${pt.score}/100`}</title>
                </circle>
              ))}
              <text
                x={xFor(person.score_history.length - 1) + 7}
                y={yFor(last.score) + 4}
                className="chart-endpoint-text"
                fill={color}
              >
                {last.score}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="chart-legend-row" role="group" aria-label="Filter trajectory by individual">
        {individuals.map((person, idx) => {
          const color = PERSON_COLORS[idx % PERSON_COLORS.length];
          const active = selectedUserId === person.user_id;
          return (
            <button
              key={person.user_id}
              type="button"
              className={`chart-legend-chip ${active ? "active" : ""}`}
              onClick={() => onSelectUser(active ? null : person.user_id)}
            >
              <span className="legend-swatch" style={{ background: color }} />
              <span>{person.full_name.split(" ")[0]}</span>
              <strong className="tabular">{person.trust_score}</strong>
            </button>
          );
        })}
        {selectedUserId !== null && (
          <button
            type="button"
            className="chart-legend-chip"
            onClick={() => onSelectUser(null)}
          >
            Show All
          </button>
        )}
      </div>
    </div>
  );
}

export function AdminPortal({ adminUser, activeSection, onNavigateSection, onPersonasChanged }: AdminPortalProps) {
  const { announce } = useAccessibility();
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminOverview(adminUser.id);
      setData(res);
      if (onPersonasChanged) {
        void onPersonasChanged();
      }
    } catch (err) {
      announce(
        "Admin Load Error",
        err instanceof Error ? err.message : "Could not load Carevia Super Admin data.",
        "warning"
      );
    } finally {
      setLoading(false);
    }
  }, [adminUser.id, announce, onPersonasChanged]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading && !data) {
    return <div className="panel">Loading Carevia Super Admin Console…</div>;
  }

  if (!data) {
    return (
      <div className="panel">
        <p className="panel-sub" style={{ marginBottom: 12 }}>
          Unable to load Super Admin telemetry. Verify active Super Admin authorization and retry.
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void loadData()}>
          Retry
        </button>
      </div>
    );
  }

  const { kpis, fairness_checks, individual_progress, audit_logs } = data;
  const maxMoMoVolume = Math.max(1, ...individual_progress.map((i) => i.verified_momo_inflows));

  return (
    <div className="section-stack">
      {/* Institutional Command Banner */}
      <section className="panel panel-dark" aria-label="Carevia Super Admin Governance">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <span className="label-overline">
              <ShieldCheck size={12} aria-hidden="true" /> Super Admin · Role-Based Oversight &amp; Fairness Governance
            </span>
            <h2 className="panel-title" style={{ fontSize: "1.18rem", marginTop: 6 }}>
              Carevia Ecosystem Command Center
            </h2>
            <p className="panel-sub" style={{ maxWidth: 720 }}>
              Non-custodial platform oversight across users, licensed lenders, partner-held savings,
              DACF disability-fund grants, complaints, fairness compliance, and tamper-evident audit logs.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="tag" style={{ background: "rgba(16,185,129,0.16)", color: "#6ee7b7", borderColor: "rgba(16,185,129,0.35)" }}>
              RBAC Verified · {data.authenticated_admin.full_name}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ background: "rgba(255,255,255,0.08)", color: "#fff", borderColor: "rgba(255,255,255,0.2)" }}
              onClick={() => void loadData()}
            >
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 1: DASHBOARD OVERVIEW (9 Summary Cards + 3 Individual Progress Charts) */}
      {activeSection === "dashboard" && (
        <>
          <section className="grid-3" aria-label="Core Ecosystem Summary Metrics">
            <div className="metric-card">
              <span className="label-overline">Total Registered Users</span>
              <span className="metric-card-val tabular">{kpis.total_users}</span>
              <span className="metric-card-note">
                {kpis.entrepreneurs} Entrepreneurs · {kpis.partner_lenders} Bank · {kpis.dacf_officers} DACF
              </span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Active Users</span>
              <span className="metric-card-val tabular">{kpis.active_users}</span>
              <span className="metric-card-note">
                {kpis.active_partners} active ecosystem partners
              </span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Total Partner-Held Savings</span>
              <span className="metric-card-val tabular">
                GHS {kpis.partner_held_savings_ghs.toLocaleString("en-GH", { minimumFractionDigits: 2 })}
              </span>
              <span className="metric-card-note">
                Held by regulated MoMo / Bank partners (non-custodial)
              </span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Total Loan Applications</span>
              <span className="metric-card-val tabular">{kpis.total_loans}</span>
              <span className="metric-card-note">
                Approval rate: {kpis.approval_rate_pct}% · 0% disability bias
              </span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Pending Loan Applications</span>
              <span className="metric-card-val tabular">{kpis.pending_loans}</span>
              <span className="metric-card-note">Awaiting licensed Rural Bank decision</span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Approved &amp; Repaid Loans</span>
              <span className="metric-card-val tabular">{kpis.approved_loans}</span>
              <span className="metric-card-note">
                {kpis.dacf_graduated}/{kpis.dacf_grants} DACF recipients graduated
              </span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Total Loan Value</span>
              <span className="metric-card-val tabular">
                GHS {kpis.total_loan_value_ghs.toLocaleString()}
              </span>
              <span className="metric-card-note">
                Verified MoMo volume: GHS {kpis.verified_momo_volume_ghs.toLocaleString()}
              </span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Repayment Performance</span>
              <span className="metric-card-val tabular" style={{ color: "var(--green)" }}>
                {kpis.repayment_performance_pct}%
              </span>
              <span className="metric-card-note">
                {kpis.active_insurance} active micro-insurance cover(s)
              </span>
            </div>

            <div className="metric-card">
              <span className="label-overline">Open Complaints</span>
              <span className="metric-card-val tabular">{kpis.open_complaints}</span>
              <span className="metric-card-note">
                {kpis.open_complaints > 0 ? "Action required in Complaints & Support" : "All tickets resolved"}
              </span>
            </div>
          </section>

          {/* Individual Progress Charts */}
          <div className="grid-2">
            {/* CHART 1: Stacked Horizontal Trust Score Breakdown by Individual */}
            <section className="panel" aria-label="Individual Trust Score Composition Chart">
              <div className="panel-header" style={{ marginBottom: 14 }}>
                <div>
                  <h2 className="panel-title">
                    <BarChart3 size={16} aria-hidden="true" /> Individual Trust Score Breakdown (0–100)
                  </h2>
                  <p className="panel-sub">
                    Stacked 5-pillar score composition per entrepreneur with credit-tier thresholds.
                  </p>
                </div>
              </div>

              <div className="chart-legend-row" style={{ marginBottom: 14 }}>
                {PILLAR_LEGEND.map((p) => (
                  <span key={p.key} className="chart-legend-static">
                    <span className="legend-swatch" style={{ background: p.color }} />
                    <span>{p.label}</span>
                  </span>
                ))}
              </div>

              <div className="stacked-chart-list">
                {individual_progress.map((person) => {
                  const isFocused = selectedUserId === null || selectedUserId === person.user_id;
                  return (
                    <button
                      key={person.user_id}
                      type="button"
                      className={`stacked-person-row ${selectedUserId === person.user_id ? "selected" : ""}`}
                      style={{ opacity: isFocused ? 1 : 0.45 }}
                      onClick={() =>
                        setSelectedUserId(selectedUserId === person.user_id ? null : person.user_id)
                      }
                    >
                      <div className="stacked-row-head">
                        <div>
                          <strong>{person.full_name}</strong>
                          <span className="stacked-row-sub">
                            {person.district} · {person.business_type}
                          </span>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <strong className="tabular">{person.trust_score}/100</strong>
                          <span className="stacked-row-sub">{person.score_band}</span>
                        </div>
                      </div>

                      <div className="stacked-bar-canvas" aria-label={`${person.full_name} score ${person.trust_score} out of 100`}>
                        <span className="tier-marker" style={{ left: "40%" }} title="Starter Credit (40)" />
                        <span className="tier-marker" style={{ left: "60%" }} title="Standard Credit (60)" />
                        <span className="tier-marker" style={{ left: "80%" }} title="Growth Partner (80)" />

                        <div
                          className="stacked-seg"
                          style={{ width: `${person.factors.savings}%`, background: "#047857" }}
                          title={`MoMo Savings: ${person.factors.savings}/35`}
                        />
                        <div
                          className="stacked-seg"
                          style={{ width: `${person.factors.momo}%`, background: "#0EA5E9" }}
                          title={`MoMo Inflows: ${person.factors.momo}/25`}
                        />
                        <div
                          className="stacked-seg"
                          style={{ width: `${person.factors.susu}%`, background: "#D9820B" }}
                          title={`Digital Susu: ${person.factors.susu}/20`}
                        />
                        <div
                          className="stacked-seg"
                          style={{ width: `${person.factors.bookkeeping}%`, background: "#6366F1" }}
                          title={`Daily Records: ${person.factors.bookkeeping}/10`}
                        />
                        <div
                          className="stacked-seg"
                          style={{ width: `${person.factors.repayment}%`, background: "#14B8A6" }}
                          title={`Repayments: ${person.factors.repayment}/10`}
                        />
                      </div>
                    </button>
                  );
                })}

                <div className="stacked-axis-scale tabular" aria-hidden="true">
                  <span>0</span>
                  <span style={{ left: "40%" }}>40 · Starter</span>
                  <span style={{ left: "60%" }}>60 · Standard</span>
                  <span style={{ left: "80%" }}>80 · Growth</span>
                  <span style={{ left: "100%" }}>100</span>
                </div>
              </div>
            </section>

            {/* CHART 2: Multi-Line Growth Trajectory Chart */}
            <section className="panel" aria-label="Individual Growth Trajectory Chart">
              <div className="panel-header" style={{ marginBottom: 10 }}>
                <div>
                  <h2 className="panel-title">
                    <TrendingUp size={16} aria-hidden="true" /> Individual Score Progression Over Time
                  </h2>
                  <p className="panel-sub">
                    Click any individual below to isolate their journey from onboarding to bankability.
                  </p>
                </div>
              </div>

              <TrajectoryLineChart
                individuals={individual_progress}
                selectedUserId={selectedUserId}
                onSelectUser={setSelectedUserId}
              />
            </section>
          </div>

          {/* CHART 3: Savings Goal Completion & Verified Financial Volume per Individual */}
          <section className="panel" aria-label="Savings Goal Attainment and Verified Volume Chart">
            <div className="panel-header" style={{ marginBottom: 14 }}>
              <div>
                <h2 className="panel-title">
                  Individual Savings Goals, MoMo Inflows &amp; DACF Graduation
                </h2>
                <p className="panel-sub">
                  Side-by-side comparison of goal attainment, verified cash-flow volume, and institutional milestones.
                </p>
              </div>
            </div>

            <div className="grid-3">
              {individual_progress.map((person, idx) => {
                const color = PERSON_COLORS[idx % PERSON_COLORS.length];
                const momoPct = Math.round((person.verified_momo_inflows / maxMoMoVolume) * 100);
                return (
                  <div
                    key={person.user_id}
                    className={`inset-box progress-person-card ${
                      selectedUserId === person.user_id ? "highlighted" : ""
                    }`}
                    style={{ background: "var(--surface)" }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div>
                        <strong style={{ fontSize: "0.92rem" }}>{person.full_name}</strong>
                        <p className="panel-sub">{person.district} · {person.business_name}</p>
                      </div>
                      <span
                        className={`tag ${
                          person.dacf_status === "graduated_to_credit"
                            ? "tag-green"
                            : person.dacf_status === "none"
                              ? ""
                              : "tag-gold"
                        }`}
                      >
                        {person.dacf_status === "none"
                          ? "DIRECT"
                          : person.dacf_status.replace(/_/g, " ").toUpperCase()}
                      </span>
                    </div>

                    <div style={{ marginTop: 14 }}>
                      <div className="meter-row-top" style={{ fontSize: "0.78rem" }}>
                        <span>Savings Goal Attainment</span>
                        <strong className="tabular">{person.savings_goal_pct}%</strong>
                      </div>
                      <div className="meter-track">
                        <div
                          className="meter-fill"
                          style={{ width: `${person.savings_goal_pct}%`, background: color }}
                        />
                      </div>
                      <span style={{ fontSize: "0.72rem", color: "var(--ink-500)" }} className="tabular">
                        GHS {person.total_saved.toLocaleString()} / GHS {person.total_goal_target.toLocaleString()}
                      </span>
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <div className="meter-row-top" style={{ fontSize: "0.78rem" }}>
                        <span>Verified MoMo Inflows</span>
                        <strong className="tabular">
                          GHS {person.verified_momo_inflows.toLocaleString()}
                        </strong>
                      </div>
                      <div className="meter-track">
                        <div className="meter-fill green" style={{ width: `${momoPct}%` }} />
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: 12,
                        paddingTop: 10,
                        borderTop: "1px solid var(--border)",
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.75rem",
                        color: "var(--ink-500)",
                      }}
                      className="tabular"
                    >
                      <span>
                        Credit: <strong style={{ color: "var(--ink-900)" }}>GHS {person.loans_approved_ghs.toLocaleString()}</strong>
                      </span>
                      <span>
                        Cover: <strong style={{ color: "var(--ink-900)" }}>{person.active_policies} active</strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Fairness Rules & Recent Audit Snapshot */}
          <div className="grid-2-asym">
            <section className="panel" aria-label="Automated Fairness Compliance">
              <div className="panel-header" style={{ marginBottom: 12 }}>
                <div>
                  <h2 className="panel-title">Fairness &amp; Non-Discrimination Rules</h2>
                  <p className="panel-sub">Continuously enforced across scoring and lender APIs</p>
                </div>
                <span className="tag tag-green">0% Parity Gap</span>
              </div>

              <div className="grid-2">
                {fairness_checks.map((chk, idx) => (
                  <div key={idx} className="inset-box">
                    <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--green)", fontSize: "0.78rem", fontWeight: 700 }}>
                      <CheckCircle2 size={14} aria-hidden="true" /> {chk.status}
                    </div>
                    <p className="panel-sub" style={{ marginTop: 6, fontSize: "0.8rem" }}>{chk.rule}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel" aria-label="Recent Platform Activity">
              <div className="panel-header" style={{ marginBottom: 8 }}>
                <h2 className="panel-title">Recent Audit Events</h2>
                {onNavigateSection ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onNavigateSection("audit")}
                  >
                    View all ({audit_logs.length})
                  </button>
                ) : (
                  <span className="tag">{audit_logs.length} events</span>
                )}
              </div>
              <div>
                {audit_logs.slice(0, 6).map((log) => (
                  <div key={log.id} className="ledger-row-item">
                    <div>
                      <strong className="mono-ref" style={{ color: "var(--ink-900)" }}>{log.action}</strong>
                      <p className="panel-sub">{log.details}</p>
                    </div>
                    <span className="tag">{log.actor_role}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {/* SECTIONS 2–11 */}
      {activeSection === "users" && (
        <AdminUsersView adminUser={adminUser} users={data.users} onReload={loadData} />
      )}
      {activeSection === "partners" && (
        <AdminPartnersView adminUser={adminUser} partners={data.partners} onReload={loadData} />
      )}
      {activeSection === "loans" && <AdminLoansView loans={data.loans} />}
      {activeSection === "savings" && <AdminSavingsView savings={data.savings} />}
      {activeSection === "dacf" && <AdminDacfOversightView grants={data.dacf_grants} />}
      {activeSection === "complaints" && (
        <AdminComplaintsView adminUser={adminUser} complaints={data.complaints} onReload={loadData} />
      )}
      {activeSection === "impact" && (
        <AdminImpactView impact={data.impact_report} fairnessChecks={fairness_checks} />
      )}
      {activeSection === "content" && <AdminContentA11yView items={data.content_catalog} />}
      {activeSection === "audit" && <AdminAuditLogsView logs={data.audit_logs} />}
      {activeSection === "settings" && <AdminSettingsView />}
    </div>
  );
}
