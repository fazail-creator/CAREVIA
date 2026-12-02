import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Landmark,
  Lock,
  PieChart,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useAccessibility } from "../../../context/AccessibilityContext";
import { api } from "../../../lib/api";
import type {
  AdminAuditRow,
  AdminComplaintRow,
  AdminDacfRow,
  AdminImpactReport,
  ContentCatalogItem,
  Persona,
} from "../../../types/carevia";

export function AdminDacfOversightView({ grants }: { grants: AdminDacfRow[] }) {
  return (
    <div className="section-stack">
      <div className="notice-bar green">
        <Landmark size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <span>
          <strong>Role Boundary Enforced:</strong> Only authorised District Disability Fund (DACF)
          officers approve or disburse disability-fund grants. Super Admin monitors graduation impact
          and fair turnaround times here.
        </span>
      </div>

      <section className="panel" aria-label="DACF Grant Oversight">
        <div className="panel-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="panel-title">Disability Fund (DACF) Grant Oversight ({grants.length})</h2>
            <p className="panel-sub">Live link between DACF disbursements and permanent Carevia credit readiness.</p>
          </div>
        </div>

        <div>
          {grants.map((g) => (
            <div key={g.id} className="ledger-row-item" style={{ flexWrap: "wrap", gap: 10 }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.9rem" }}>{g.recipient_name}</strong>
                  <span className={`tag ${g.status === "graduated_to_credit" ? "tag-green" : "tag-gold"}`}>
                    {g.status.replace(/_/g, " ").toUpperCase()}
                  </span>
                </div>
                <p className="panel-sub">
                  {g.district} · {g.grant_item_or_purpose} · Officer: {g.officer_name}
                  {g.momo_ref ? ` · ${g.momo_ref}` : ""}
                </p>
              </div>
              <div className="ledger-right">
                <strong className="tabular">GHS {g.grant_value_ghs.toLocaleString()}</strong>
                <span style={{ display: "block", fontSize: "0.74rem", color: "var(--ink-500)" }} className="tabular">
                  Live Trust Score: {g.current_trust_score}/100
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminComplaintsView({
  adminUser,
  complaints,
  onReload,
}: {
  adminUser: Persona;
  complaints: AdminComplaintRow[];
  onReload: () => Promise<void>;
}) {
  const { announce } = useAccessibility();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [officers, setOfficers] = useState<Record<number, string>>({});
  const [priorities, setPriorities] = useState<Record<number, AdminComplaintRow["priority"]>>({});

  const updateTicket = async (
    c: AdminComplaintRow,
    nextStatus: "in_review" | "escalated" | "resolved"
  ) => {
    setBusyId(c.id);
    try {
      const note =
        (notes[c.id] || "").trim() ||
        (nextStatus === "resolved"
          ? "Resolved by Carevia Fair-Access Governance Team and confirmed via SMS."
          : nextStatus === "escalated"
            ? "Escalated to Senior Compliance & Partner Bank Liaison for priority 24h resolution."
            : "Assigned to Carevia support officer for review.");
      await api.adminUpdateComplaint(adminUser.id, c.id, {
        status: nextStatus,
        priority: priorities[c.id] || c.priority,
        assigned_officer: officers[c.id] || c.assigned_officer,
        resolution_note: note,
        admin_name: adminUser.full_name,
      });
      await onReload();
      announce(
        `Ticket ${c.reference_number} ${nextStatus.toUpperCase()}`,
        "Updated status, notified user via their preferred accessible channel, and wrote to audit log.",
        "success"
      );
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not update complaint.", "warning");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel" aria-label="Complaints and Support Desk">
      <div className="panel-header" style={{ marginBottom: 14 }}>
        <div>
          <h2 className="panel-title">Complaints, Appeals &amp; Support Desk ({complaints.length})</h2>
          <p className="panel-sub">
            Assign officers, manage priority SLAs, escalate human-review loan appeals, and record resolutions across SMS, WhatsApp, and in-app channels.
          </p>
        </div>
      </div>

      {complaints.length === 0 ? (
        <p className="panel-sub">No support tickets logged.</p>
      ) : (
        <div className="section-stack" style={{ gap: 14 }}>
          {complaints.map((c) => (
            <div key={c.id} className="inset-box" style={{ background: "var(--surface)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                <div>
                  <strong className="mono-ref" style={{ color: "var(--ink-950)" }}>{c.reference_number}</strong>{" "}
                  <strong>· {c.user_name}</strong> ({c.district})
                  <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                    <span className="tag">{c.category}</span>
                    <span className="tag">Channel: {c.channel.toUpperCase()}</span>
                    <span className={`tag ${c.priority === "urgent" || c.priority === "high" ? "tag-gold" : ""}`}>
                      Priority: {c.priority.toUpperCase()}
                    </span>
                    {c.is_overdue && (
                      <span className="tag tag-red">
                        <AlertTriangle size={12} aria-hidden="true" /> OVERDUE
                      </span>
                    )}
                  </div>
                </div>
                <span
                  className={`tag ${
                    c.status === "resolved"
                      ? "tag-green"
                      : c.status === "escalated"
                        ? "tag-red"
                        : "tag-gold"
                  }`}
                >
                  {c.status.toUpperCase()}
                </span>
              </div>

              <p style={{ margin: "10px 0 8px", fontSize: "0.88rem" }}>{c.message}</p>
              <p className="panel-sub" style={{ marginBottom: 10 }}>
                Submitted: {c.created_at?.slice(0, 10) || "N/A"} | Assigned: <strong>{c.assigned_officer}</strong>
                {c.deadline_at ? ` | SLA Deadline: ${c.deadline_at.slice(0, 10)}` : ""}
              </p>

              {c.resolution_note && (
                <div className="notice-bar green" style={{ marginBottom: 10 }}>
                  <span><strong>Resolution Note:</strong> {c.resolution_note}</span>
                </div>
              )}

              {c.status !== "resolved" && (
                <div>
                  <div className="form-grid-2">
                    <div className="field" style={{ marginBottom: 8 }}>
                      <label htmlFor={`asg-${c.id}`}>Assigned Officer</label>
                      <input
                        id={`asg-${c.id}`}
                        type="text"
                        value={officers[c.id] ?? c.assigned_officer}
                        onChange={(e) => setOfficers((p) => ({ ...p, [c.id]: e.target.value }))}
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 8 }}>
                      <label htmlFor={`pri-${c.id}`}>Priority</label>
                      <select
                        id={`pri-${c.id}`}
                        value={priorities[c.id] ?? c.priority}
                        onChange={(e) =>
                          setPriorities((p) => ({
                            ...p,
                            [c.id]: e.target.value as AdminComplaintRow["priority"],
                          }))
                        }
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </div>
                  </div>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <input
                      type="text"
                      placeholder="Write resolution or escalation update (sent via SMS/WhatsApp)…"
                      value={notes[c.id] || ""}
                      onChange={(e) => setNotes((p) => ({ ...p, [c.id]: e.target.value }))}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === c.id}
                      onClick={() => updateTicket(c, "resolved")}
                    >
                      Mark Resolved &amp; Notify
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === c.id}
                      onClick={() => updateTicket(c, "in_review")}
                    >
                      Assign / In Review
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busyId === c.id}
                      onClick={() => updateTicket(c, "escalated")}
                    >
                      Escalate
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminImpactView({
  impact,
  fairnessChecks,
}: {
  impact: AdminImpactReport;
  fairnessChecks: { rule: string; status: string }[];
}) {
  const hm = impact.headline_metrics;
  const maxDist = Math.max(1, ...impact.score_distribution.map((b) => b.count));

  return (
    <div className="section-stack">
      <div className="notice-bar green">
        <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <span>
          <strong>Privacy-Preserving Impact Analytics:</strong> {impact.anonymised_notice}
        </span>
      </div>

      {/* Inclusion KPIs */}
      <section className="grid-3">
        <div className="metric-card">
          <span className="label-overline">Independent Onboarding</span>
          <span className="metric-card-val tabular">{hm.independent_onboarding_pct}%</span>
          <span className="metric-card-note">Completed without assistant</span>
        </div>
        <div className="metric-card">
          <span className="label-overline">Active Savers</span>
          <span className="metric-card-val tabular">{hm.active_savers_pct}%</span>
          <span className="metric-card-note">Consistent MoMo / Susu savings</span>
        </div>
        <div className="metric-card">
          <span className="label-overline">Loan Approval Parity Gap</span>
          <span className="metric-card-val tabular" style={{ color: "var(--green)" }}>
            {hm.loan_approval_gap_pct}%
          </span>
          <span className="metric-card-note">Avg decision time: {hm.avg_loan_decision_hours}h</span>
        </div>
        <div className="metric-card">
          <span className="label-overline">On-Time Repayment Rate</span>
          <span className="metric-card-val tabular">{hm.on_time_repayment_pct}%</span>
        </div>
        <div className="metric-card">
          <span className="label-overline">Complaint Resolution Rate</span>
          <span className="metric-card-val tabular">{hm.complaint_resolution_pct}%</span>
        </div>
        <div className="metric-card">
          <span className="label-overline">Automated Decline Appeals</span>
          <span className="metric-card-val tabular">100% Human</span>
          <span className="metric-card-note">Every decline reviewable &amp; appealable</span>
        </div>
      </section>

      {/* Score Distribution + Fairness Checks */}
      <div className="grid-2">
        <section className="panel" aria-label="Score Distribution">
          <div className="panel-header" style={{ marginBottom: 12 }}>
            <h2 className="panel-title">
              <PieChart size={16} aria-hidden="true" /> Credit Readiness Distribution
            </h2>
          </div>
          <div className="meter-list">
            {impact.score_distribution.map((b) => (
              <div key={b.band}>
                <div className="meter-row-top">
                  <strong>{b.band}</strong>
                  <strong className="tabular">{b.count} entrepreneur(s)</strong>
                </div>
                <div className="meter-track">
                  <div className="meter-fill green" style={{ width: `${Math.round((b.count / maxDist) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" aria-label="Fairness Rule Compliance">
          <div className="panel-header" style={{ marginBottom: 12 }}>
            <h2 className="panel-title">Active Fairness Safeguards</h2>
          </div>
          <div className="section-stack" style={{ gap: 10 }}>
            {fairnessChecks.map((chk, idx) => (
              <div key={idx} className="inset-box">
                <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--green)", fontSize: "0.78rem", fontWeight: 700 }}>
                  <CheckCircle2 size={14} aria-hidden="true" /> {chk.status}
                </div>
                <p className="panel-sub" style={{ marginTop: 4 }}>{chk.rule}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Anonymised Breakdown Tables: District, Gender, Disability Type, Product */}
      <div className="grid-2">
        {[
          { title: "Aggregated by District (Anonymised)", rows: impact.by_district },
          { title: "Aggregated by Gender (Anonymised)", rows: impact.by_gender },
          { title: "Aggregated by Disability Type (Anonymised · Zero PII)", rows: impact.by_disability_type },
        ].map((grp) => (
          <section key={grp.title} className="panel">
            <h3 className="panel-title" style={{ marginBottom: 10 }}>{grp.title}</h3>
            <table className="ledger-table">
              <tbody>
                {grp.rows.map((r) => (
                  <tr key={r.group}>
                    <td><strong>{r.group}</strong></td>
                    <td className="tabular" style={{ color: "var(--ink-500)" }}>{r.count} user(s)</td>
                    <td className="tabular">Avg {r.avg_trust_score}/100</td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                      GHS {r.total_saved_ghs.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}

        <section className="panel">
          <h3 className="panel-title" style={{ marginBottom: 10 }}>Aggregated by Financial Product</h3>
          <table className="ledger-table">
            <tbody>
              {impact.by_product.map((p) => (
                <tr key={p.product}>
                  <td><strong>{p.product}</strong></td>
                  <td className="tabular" style={{ color: "var(--ink-500)" }}>{p.active_users} active</td>
                  <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>
                    GHS {p.volume_ghs.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

export function AdminContentA11yView({ items }: { items: ContentCatalogItem[] }) {
  return (
    <div className="section-stack">
      <section className="panel" aria-label="Content and Accessibility Management">
        <div className="panel-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="panel-title">
              <BookOpen size={16} aria-hidden="true" /> Content, Translations, GSL &amp; Accessibility Registry
            </h2>
            <p className="panel-sub">
              WCAG 2.2 AA/AAA accessibility modules, English &amp; Dagbani dictionaries, Ghanaian Sign Language (gse) guides, and USSD API compatibility.
            </p>
          </div>
          <span className="tag tag-green">WCAG 2.2 AA/AAA</span>
        </div>

        <div>
          {items.map((item) => (
            <div key={item.id} className="ledger-row-item">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.9rem" }}>{item.title}</strong>
                  <span className="tag">{item.category}</span>
                </div>
                <p className="panel-sub">{item.coverage}</p>
              </div>
              <span className="tag tag-green">{item.status}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminAuditLogsView({ logs }: { logs: AdminAuditRow[] }) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actor_name.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        (l.affected_record || "").toLowerCase().includes(q)
    );
  }, [logs, search]);

  return (
    <section className="panel" aria-label="Tamper-Evident Audit Logs">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <ClipboardList size={16} aria-hidden="true" /> Tamper-Evident Audit Logs ({filtered.length})
          </h2>
          <p className="panel-sub">
            Append-only log tracking actor, action, affected record, previous → new state, and assistant-acted flag.
          </p>
        </div>
      </div>

      <div className="admin-filter-bar" style={{ gridTemplateColumns: "1fr" }}>
        <div className="admin-search-wrap">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            placeholder="Filter audit logs by actor, action, record ID, or details…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Filter audit logs"
          />
        </div>
      </div>

      <div>
        {filtered.map((log) => (
          <div key={log.id} className="ledger-row-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 5 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong className="mono-ref" style={{ color: "var(--ink-950)" }}>{log.action}</strong>
                {log.affected_record && <span className="tag">{log.affected_record}</span>}
                {log.acted_via_assistant && <span className="tag tag-gold">Via Trusted Assistant</span>}
              </div>
              <span className="tag">
                {log.actor_name} ({log.actor_role})
              </span>
            </div>
            <p className="panel-sub" style={{ margin: 0 }}>{log.details}</p>
            {(log.previous_value || log.new_value || log.created_at) && (
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: "0.73rem", color: "var(--ink-500)" }}>
                {log.previous_value && <span>Previous: <strong>{log.previous_value}</strong></span>}
                {log.new_value && <span>New: <strong>{log.new_value}</strong></span>}
                {log.created_at && <span>Time: {log.created_at.replace("T", " ").slice(0, 19)} UTC</span>}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export function AdminSettingsView() {
  const guardrails = [
    {
      title: "Disability Weight in Credit Scoring & Pricing (FC-01)",
      value: "0% (Hard-Locked in scoring.py)",
      desc: "Structurally excluded from Trust Score calculation, loan tiers, and interest rates.",
    },
    {
      title: "Blind-to-Disability Lender Serializer (LP-01)",
      value: "ENFORCED",
      desc: "Pydantic LenderBlindApplicantView physically strips disability_type, opd_member_id, and dacf_registered.",
    },
    {
      title: "Anti-Debt-Trap Safe Monthly Instalment Ceiling",
      value: "Max 35% of Observed Inflow",
      desc: "Prevents over-indebtedness across weekly, monthly, and seasonal repayment schedules.",
    },
    {
      title: "Verification Channel Policy (ON-01)",
      value: "SMS & Visual Only (Zero Voice-Call Gates)",
      desc: "Protects Deaf and hard-of-hearing entrepreneurs during onboarding and loan confirmations.",
    },
    {
      title: "Super Admin Backend RBAC Enforcement",
      value: "Active (X-Carevia-User-Id Role Check)",
      desc: "All /api/admin/* endpoints verify active admin privileges server-side and log every action.",
    },
  ];

  return (
    <section className="panel" aria-label="Platform Compliance Settings">
      <div className="panel-header" style={{ marginBottom: 12 }}>
        <div>
          <h2 className="panel-title">
            <Settings size={16} aria-hidden="true" /> Platform Fairness &amp; Security Guardrails
          </h2>
          <p className="panel-sub">
            Core ethical and regulatory safeguards enforced at the Carevia API and database layers.
          </p>
        </div>
        <span className="tag tag-green">
          <Lock size={12} aria-hidden="true" /> Policy Locked
        </span>
      </div>

      <div>
        {guardrails.map((g) => (
          <div key={g.title} className="ledger-row-item" style={{ flexWrap: "wrap", gap: 10 }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <strong style={{ fontSize: "0.9rem" }}>{g.title}</strong>
              <p className="panel-sub">{g.desc}</p>
            </div>
            <span className="tag tag-green">{g.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
