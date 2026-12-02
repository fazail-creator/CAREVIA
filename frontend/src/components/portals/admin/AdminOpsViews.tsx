import React, { useMemo, useState } from "react";
import {
  BadgeCheck,
  Building2,
  CreditCard,
  PiggyBank,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAccessibility } from "../../../context/AccessibilityContext";
import { api } from "../../../lib/api";
import type {
  AdminLoanRow,
  AdminSavingsOverview,
  AdminUserRow,
  PartnerItem,
  Persona,
} from "../../../types/carevia";

const SCORECARD_ROWS = [
  { factor: "Savings Consistency (Verified MoMo)", weight: 35, layer: "Verified Savings" },
  { factor: "MoMo Inflow Stability", weight: 25, layer: "Wallet Activity" },
  { factor: "Group / Digital Susu Record", weight: 20, layer: "Group Savings" },
  { factor: "Daily Bookkeeping Consistency", weight: 10, layer: "Daily Records" },
  { factor: "Repayment History", weight: 10, layer: "Repayment Record" },
];

const PARTNER_TYPE_LABELS: Record<PartnerItem["partner_type"], string> = {
  licensed_lender: "Licensed Lender",
  momo_provider: "Mobile Money Provider",
  dacf_committee: "DACF Committee",
  opd: "Disability Organisation (OPD)",
  insurance_partner: "Micro-Insurance Partner",
};

export function AdminUsersView({
  adminUser,
  users,
  onReload,
}: {
  adminUser: Persona;
  users: AdminUserRow[];
  onReload: () => Promise<void>;
}) {
  const { announce } = useAccessibility();
  const [query, setQuery] = useState("");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const districts = useMemo(
    () => Array.from(new Set(users.map((u) => u.district).filter(Boolean))).sort(),
    [users]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (districtFilter !== "all" && u.district !== districtFilter) return false;
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "suspended" && u.is_active) return false;
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.business_name || "").toLowerCase().includes(q) ||
        u.district.toLowerCase().includes(q)
      );
    });
  }, [users, query, districtFilter, statusFilter, roleFilter]);

  const handleToggleKyc = async (u: AdminUserRow) => {
    setBusyKey(`kyc-${u.id}`);
    try {
      await api.adminUpdateKyc(adminUser.id, u.id, {
        kyc_verified: !u.kyc_verified,
        admin_name: adminUser.full_name,
      });
      await onReload();
      announce("KYC Updated", `${u.full_name} KYC set to ${!u.kyc_verified ? "VERIFIED" : "UNVERIFIED"}.`, "success");
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not update KYC.", "warning");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleStatus = async (u: AdminUserRow) => {
    setBusyKey(`st-${u.id}`);
    try {
      await api.adminUpdateUserStatus(adminUser.id, u.id, {
        is_active: !u.is_active,
        reason: u.is_active ? "Suspended by Super Admin review" : "Reactivated by Super Admin",
        admin_name: adminUser.full_name,
      });
      await onReload();
      announce(
        "Account Status Updated",
        `${u.full_name} is now ${!u.is_active ? "ACTIVE" : "SUSPENDED"}.`,
        "success"
      );
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not update status.", "warning");
    } finally {
      setBusyKey(null);
    }
  };

  const handleRoleChange = async (
    u: AdminUserRow,
    nextRole: "entrepreneur" | "lender" | "dacf_officer" | "admin"
  ) => {
    setBusyKey(`role-${u.id}`);
    try {
      await api.adminUpdateUserRole(adminUser.id, u.id, {
        role: nextRole,
        admin_name: adminUser.full_name,
      });
      await onReload();
      announce("Role Updated", `${u.full_name} assigned role ${nextRole}.`, "success");
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not update role.", "warning");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="panel" aria-label="User Management">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <Users size={16} aria-hidden="true" /> Registered Users &amp; Role Management ({filtered.length})
          </h2>
          <p className="panel-sub">
            Search, filter by district or account status, verify Ghana Card KYC, activate/suspend accounts, and manage RBAC roles.
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="admin-filter-bar">
        <div className="admin-search-wrap">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search name, phone, business, or district…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search registered users"
          />
        </div>
        <select
          aria-label="Filter by district"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
        >
          <option value="all">All Districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "suspended")}
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="all">All Roles</option>
          <option value="entrepreneur">Entrepreneur</option>
          <option value="lender">Partner Lender</option>
          <option value="dacf_officer">DACF Officer</option>
          <option value="admin">Super Admin</option>
        </select>
      </div>

      <div>
        {filtered.map((u) => (
          <div key={u.id} className="ledger-row-item" style={{ flexWrap: "wrap", gap: 12 }}>
            <div style={{ minWidth: 230, flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <strong style={{ fontSize: "0.9rem" }}>{u.full_name}</strong>
                <span className="tag">{u.role.replace("_", " ").toUpperCase()}</span>
                <span className={`tag ${u.is_active ? "tag-green" : "tag-red"}`}>
                  {u.is_active ? "ACTIVE" : "SUSPENDED"}
                </span>
                {u.kyc_verified ? (
                  <span className="tag tag-green">
                    <BadgeCheck size={12} aria-hidden="true" /> KYC
                  </span>
                ) : (
                  <span className="tag tag-gold">KYC Pending</span>
                )}
              </div>
              <p className="panel-sub">
                {u.district} · {u.business_name || u.business_type} ·{" "}
                <span className="mono-ref">{u.phone}</span>
                {u.ghana_card ? ` · ${u.ghana_card}` : ""}
                {u.created_at ? ` · Joined ${u.created_at.slice(0, 10)}` : ""}
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {u.role === "entrepreneur" && (
                <div style={{ textAlign: "right", fontSize: "0.76rem", marginRight: 6 }}>
                  <div className="tabular">
                    <strong>Score {u.trust_score ?? 0}/100</strong>
                  </div>
                  <div style={{ color: "var(--ink-500)" }}>
                    {u.wallet_provider} · GHS {u.wallet_balance.toFixed(2)}
                  </div>
                </div>
              )}

              <select
                aria-label={`Role for ${u.full_name}`}
                value={u.role}
                disabled={u.id === adminUser.id || busyKey === `role-${u.id}`}
                onChange={(e) =>
                  handleRoleChange(
                    u,
                    e.target.value as "entrepreneur" | "lender" | "dacf_officer" | "admin"
                  )
                }
                style={{
                  minHeight: 36,
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid var(--border-strong)",
                  background: "var(--surface)",
                  color: "var(--ink-900)",
                  fontSize: "0.78rem",
                }}
              >
                <option value="entrepreneur">Entrepreneur</option>
                <option value="lender">Lender</option>
                <option value="dacf_officer">DACF Officer</option>
                <option value="admin">Super Admin</option>
              </select>

              {u.role === "entrepreneur" && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busyKey === `kyc-${u.id}`}
                  onClick={() => handleToggleKyc(u)}
                >
                  {u.kyc_verified ? "Revoke KYC" : "Verify KYC"}
                </button>
              )}

              {u.id !== adminUser.id && (
                <button
                  type="button"
                  className={`btn btn-sm ${u.is_active ? "btn-ghost" : "btn-primary"}`}
                  disabled={busyKey === `st-${u.id}`}
                  onClick={() => handleToggleStatus(u)}
                >
                  {u.is_active ? "Suspend" : "Activate"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AdminPartnersView({
  adminUser,
  partners,
  onReload,
}: {
  adminUser: Persona;
  partners: PartnerItem[];
  onReload: () => Promise<void>;
}) {
  const { announce } = useAccessibility();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [partnerType, setPartnerType] = useState<PartnerItem["partner_type"]>("licensed_lender");
  const [coverage, setCoverage] = useState("Tamale & Northern Region");
  const [officer, setOfficer] = useState("");
  const [contact, setContact] = useState("");
  const [licenseRef, setLicenseRef] = useState("");
  const [notes, setNotes] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusyId("add");
    try {
      await api.adminCreatePartner(adminUser.id, {
        name: name.trim(),
        partner_type: partnerType,
        district_coverage: coverage.trim() || "Northern Ghana",
        officer_name: officer.trim() || undefined,
        officer_contact: contact.trim() || undefined,
        license_ref: licenseRef.trim() || undefined,
        notes: notes.trim() || undefined,
        admin_name: adminUser.full_name,
      });
      setName("");
      setOfficer("");
      setContact("");
      setLicenseRef("");
      setNotes("");
      setShowAdd(false);
      await onReload();
      announce("Partner Approved", `${name.trim()} added to Carevia partner directory.`, "success");
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not add partner.", "warning");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (p: PartnerItem) => {
    setBusyId(`p-${p.id}`);
    try {
      await api.adminUpdatePartner(adminUser.id, p.id, {
        is_active: !p.is_active,
        admin_name: adminUser.full_name,
      });
      await onReload();
      announce("Partner Updated", `${p.name} set to ${!p.is_active ? "ACTIVE" : "INACTIVE"}.`, "success");
    } catch (err) {
      announce("Error", err instanceof Error ? err.message : "Could not update partner.", "warning");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="section-stack">
      <section className="panel" aria-label="Partner Management">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Building2 size={16} aria-hidden="true" /> Approved Partners ({partners.length})
            </h2>
            <p className="panel-sub">
              Manage licensed lenders, Mobile Money providers, DACF committees, OPDs, and micro-insurance underwriters.
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus size={14} aria-hidden="true" /> {showAdd ? "Close Form" : "Add Partner"}
          </button>
        </div>

        {showAdd && (
          <form onSubmit={handleAdd} className="inset-box" style={{ marginBottom: 18 }}>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="pt-name">Institution / Organisation Name</label>
                <input id="pt-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sinapi Aba Trust" />
              </div>
              <div className="field">
                <label htmlFor="pt-type">Partner Category</label>
                <select
                  id="pt-type"
                  value={partnerType}
                  onChange={(e) => setPartnerType(e.target.value as PartnerItem["partner_type"])}
                >
                  <option value="licensed_lender">Licensed Lender (Rural Bank / MFI)</option>
                  <option value="momo_provider">Mobile Money Provider</option>
                  <option value="dacf_committee">Disability Fund Committee (DACF)</option>
                  <option value="opd">Organisation of Persons with Disabilities (OPD)</option>
                  <option value="insurance_partner">Micro-Insurance Partner</option>
                </select>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="pt-cov">District Coverage</label>
                <input id="pt-cov" type="text" value={coverage} onChange={(e) => setCoverage(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="pt-lic">License / Registration Ref</label>
                <input id="pt-lic" type="text" value={licenseRef} onChange={(e) => setLicenseRef(e.target.value)} placeholder="e.g. BOG-MFI-2026" />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="pt-off">Assigned Officer</label>
                <input id="pt-off" type="text" value={officer} onChange={(e) => setOfficer(e.target.value)} placeholder="Officer full name" />
              </div>
              <div className="field">
                <label htmlFor="pt-con">Contact Phone / Email</label>
                <input id="pt-con" type="text" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="0244..." />
              </div>
            </div>
            <div className="field">
              <label htmlFor="pt-notes">Operational Notes</label>
              <input id="pt-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busyId === "add"}>
              {busyId === "add" ? "Saving..." : "Approve & Add Partner"}
            </button>
          </form>
        )}

        <div className="grid-2">
          {partners.map((p) => (
            <div key={p.id} className="inset-box" style={{ background: "var(--surface)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div>
                  <strong style={{ fontSize: "0.94rem" }}>{p.name}</strong>
                  <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                    <span className="tag">{PARTNER_TYPE_LABELS[p.partner_type]}</span>
                    <span className={`tag ${p.is_active ? "tag-green" : "tag-red"}`}>
                      {p.is_active ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busyId === `p-${p.id}`}
                  onClick={() => handleToggleActive(p)}
                >
                  {p.is_active ? "Deactivate" : "Activate"}
                </button>
              </div>
              <p className="panel-sub" style={{ marginTop: 10 }}>
                <strong>Coverage:</strong> {p.district_coverage}
                {p.officer_name ? ` · Officer: ${p.officer_name}` : ""}
                {p.license_ref ? ` · Ref: ${p.license_ref}` : ""}
              </p>
              {p.notes && <p className="panel-sub" style={{ marginTop: 4 }}>{p.notes}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminLoansView({ loans }: { loans: AdminLoanRow[] }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const filtered = loans.filter((l) => statusFilter === "all" || l.status === statusFilter);

  return (
    <div className="section-stack">
      <div className="notice-bar green">
        <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <span>
          <strong>Regulatory Separation Enforced:</strong> Super Admin monitors loan fairness,
          turnaround times, and mandatory reason codes. <strong>Licensed Rural Banks &amp; MFIs</strong>{" "}
          make all lending decisions independently without seeing disability status.
        </span>
      </div>

      {/* Explainable 35/25/20/10/10 Scorecard Table */}
      <section className="panel" aria-label="Carevia Fair Credit Readiness Scorecard">
        <div className="panel-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="panel-title">Carevia Explainable Readiness Scorecard (0–100)</h2>
            <p className="panel-sub">
              Disability status or type is structurally excluded (0% weight) from scoring, limits, and pricing.
            </p>
          </div>
          <span className="tag tag-green">Disability Weight: 0%</span>
        </div>
        <table className="ledger-table">
          <tbody>
            {SCORECARD_ROWS.map((row) => (
              <tr key={row.factor}>
                <td>
                  <strong>{row.factor}</strong>{" "}
                  <span style={{ color: "var(--ink-500)", fontSize: "0.78rem" }}>· {row.layer}</span>
                </td>
                <td className="tabular" style={{ textAlign: "right", fontWeight: 700 }}>
                  {row.weight} pts
                </td>
              </tr>
            ))}
            <tr>
              <td><strong>Total</strong></td>
              <td className="tabular" style={{ textAlign: "right", fontWeight: 700 }}>100 pts</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Loan Applications Monitoring Table */}
      <section className="panel" aria-label="Loan Applications Oversight">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <CreditCard size={16} aria-hidden="true" /> Credit &amp; Loan Portfolio Oversight ({filtered.length})
            </h2>
            <p className="panel-sub">Read-only monitoring across pending, approved, declined, and repaid facilities.</p>
          </div>
          <select
            aria-label="Filter loans by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              minHeight: 38,
              padding: "6px 10px",
              borderRadius: 8,
              border: "1px solid var(--border-strong)",
              background: "var(--surface)",
              color: "var(--ink-900)",
            }}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved / Disbursed</option>
            <option value="repaid">Repaid</option>
            <option value="declined">Declined</option>
          </select>
        </div>

        <div>
          {filtered.map((l) => (
            <div key={l.id} className="ledger-row-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <strong style={{ fontSize: "0.9rem" }}>
                    {l.applicant_name} ({l.district}) ·{" "}
                    <span className="tabular">GHS {l.amount.toLocaleString()}</span>
                  </strong>
                  <p className="panel-sub">
                    Lender: <strong>{l.lender_name}</strong> · {l.tenor_months}m ({l.repayment_pattern}) · Rate {l.interest_rate_pct}% · Score {l.score_at_application}/100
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
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: "0.78rem", color: "var(--ink-500)" }}>
                <span>Applied: {l.created_at?.slice(0, 10) || "N/A"}</span>
                <span>Decided: {l.decided_at?.slice(0, 10) || "Pending"}</span>
                <span className="tabular">
                  Repaid: GHS {l.amount_repaid.toFixed(2)} / GHS {l.total_repayable.toFixed(2)}
                </span>
                {l.reason_code && <span className="mono-ref">Reason: {l.reason_code}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminSavingsView({ savings }: { savings: AdminSavingsOverview }) {
  return (
    <div className="section-stack">
      <div className="notice-bar gold">
        <PiggyBank size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <span>
          <strong>Non-Custodial Architecture:</strong> {savings.custody_notice}
        </span>
      </div>

      <section className="grid-3">
        <div className="metric-card">
          <span className="label-overline">Total Partner-Held Savings</span>
          <span className="metric-card-val tabular">
            GHS {savings.partner_held_total_ghs.toLocaleString("en-GH", { minimumFractionDigits: 2 })}
          </span>
        </div>
        <div className="metric-card">
          <span className="label-overline">Individual Goal Balances</span>
          <span className="metric-card-val tabular">
            GHS {savings.individual_goals_total_ghs.toLocaleString("en-GH", { minimumFractionDigits: 2 })}
          </span>
        </div>
        <div className="metric-card">
          <span className="label-overline">Digital Susu / VSLA Pools</span>
          <span className="metric-card-val tabular">
            GHS {savings.susu_pools_total_ghs.toLocaleString("en-GH", { minimumFractionDigits: 2 })}
          </span>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel" aria-label="Individual Savings Goals Oversight">
          <div className="panel-header" style={{ marginBottom: 8 }}>
            <h2 className="panel-title">Individual Savings Goals ({savings.goals.length})</h2>
          </div>
          <div>
            {savings.goals.map((g) => {
              const pct = Math.min(100, Math.round((g.current_amount / Math.max(1, g.target_amount)) * 100));
              return (
                <div key={g.id} className="ledger-row-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <div>
                      <strong style={{ fontSize: "0.88rem" }}>{g.name}</strong>
                      <p className="panel-sub">{g.owner_name} ({g.district}) · {g.streak_weeks}w streak</p>
                    </div>
                    <strong className="tabular" style={{ fontSize: "0.86rem" }}>
                      GHS {g.current_amount.toFixed(2)} / {g.target_amount.toFixed(0)}
                    </strong>
                  </div>
                  <div className="meter-track">
                    <div className="meter-fill green" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel" aria-label="Digital Susu Groups Oversight">
          <div className="panel-header" style={{ marginBottom: 8 }}>
            <h2 className="panel-title">Digital Susu / VSLA Groups ({savings.susu_groups.length})</h2>
          </div>
          <div>
            {savings.susu_groups.map((grp) => (
              <div key={grp.id} className="ledger-row-item">
                <div>
                  <strong style={{ fontSize: "0.88rem" }}>{grp.name}</strong>
                  <p className="panel-sub">
                    {grp.district} · Leader: {grp.leader_name} · {grp.member_count} members · {grp.cycle_label}
                  </p>
                </div>
                <div className="ledger-right">
                  <strong className="tabular">GHS {grp.pool_balance.toLocaleString()}</strong>
                  <span style={{ display: "block", fontSize: "0.72rem", color: "var(--ink-500)" }}>
                    {grp.contributions_count} verified tx
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
