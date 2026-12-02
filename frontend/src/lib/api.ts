import type {
  AccessibilitySettings,
  AdminOverviewResponse,
  ConsentSettings,
  DacfGrantItem,
  EntrepreneurDashboard,
  FairnessMetricsResponse,
  LenderBlindApplication,
  LoanPreview,
  Persona,
  TrustPassport,
  TrustedAssistantSettings,
} from "../types/carevia";

const API_BASE = "";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; service: string; fairness_guarantee: string }>("/api/health"),

  listPersonas: () => request<Persona[]>("/api/personas"),

  login: (phone: string, pin: string) =>
    request<{ user: Persona; status: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ phone, pin }),
    }),

  sendOtp: (phone: string) =>
    request<{ phone: string; channel: string; demo_otp: string; message: string }>(
      `/api/auth/send-otp?phone=${encodeURIComponent(phone)}`,
      { method: "POST" }
    ),

  register: (payload: {
    full_name: string;
    phone: string;
    pin: string;
    district: string;
    gender: string;
    ghana_card?: string | null;
    business_name: string;
    business_type: string;
    business_summary?: string | null;
    disability_type?: string | null;
    language: string;
    audio_guide: boolean;
    sign_language_mode: boolean;
    high_contrast: boolean;
    text_scale: number;
    easy_read: boolean;
    wallet_provider: string;
    consent_momo_sync: boolean;
  }) =>
    request<{ user: Persona; message: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getDashboard: (userId: number) =>
    request<EntrepreneurDashboard>(`/api/users/${userId}/dashboard`),

  updateAccessibility: (userId: number, payload: Partial<AccessibilitySettings>) =>
    request<{ user: Persona; message: string }>(`/api/users/${userId}/accessibility`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  updateConsent: (userId: number, payload: Partial<ConsentSettings>) =>
    request<{ user: Persona; message: string }>(`/api/users/${userId}/consent`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  updateTrustedAssistant: (userId: number, payload: TrustedAssistantSettings) =>
    request<{ user: Persona; message: string }>(`/api/users/${userId}/trusted-assistant`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  linkWallet: (userId: number, payload: { provider: string; wallet_phone: string; auto_record_consent: boolean }) =>
    request<Record<string, unknown>>(`/api/wallet/${userId}/link`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  simulateMoMoInflow: (payload: { user_id: number; amount: number; counterparty: string; description: string }) =>
    request<{ momo_ref: string; new_balance: number; trust_passport: TrustPassport; message: string }>(
      "/api/wallet/simulate-inflow",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  createSavingsGoal: (payload: {
    user_id: number;
    name: string;
    target_amount: number;
    target_date?: string;
    frequency?: string;
    auto_amount?: number;
  }) =>
    request<Record<string, unknown>>("/api/savings/goals", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  depositSavings: (payload: { user_id: number; goal_id: number; amount: number; pin: string }) =>
    request<{ momo_ref: string; trust_passport: TrustPassport; message: string }>("/api/savings/deposit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  withdrawSavings: (payload: {
    user_id: number;
    goal_id: number;
    amount: number;
    pin: string;
    emergency_override?: boolean;
  }) =>
    request<{ momo_ref: string; message: string }>("/api/savings/withdraw", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  contributeSusu: (payload: { user_id: number; group_id: number; amount: number; pin: string }) =>
    request<{ momo_ref: string; trust_passport: TrustPassport; message: string }>("/api/susu/contribute", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  addBookkeeping: (payload: {
    user_id: number;
    entry_type: "sale" | "expense";
    amount: number;
    category: string;
    is_disability_access_cost: boolean;
    note?: string;
  }) =>
    request<{ trust_passport: TrustPassport; message: string }>("/api/bookkeeping", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  previewLoan: (params: {
    user_id: number;
    amount: number;
    tenor_months: number;
    repayment_pattern: string;
    include_micro_insurance: boolean;
  }) => {
    const qs = new URLSearchParams({
      user_id: String(params.user_id),
      amount: String(params.amount),
      tenor_months: String(params.tenor_months),
      repayment_pattern: params.repayment_pattern,
      include_micro_insurance: String(params.include_micro_insurance),
    });
    return request<LoanPreview>(`/api/loans/preview?${qs.toString()}`);
  },

  uploadVoiceNote: (file: Blob, filename = "pitch.webm") => {
    const fd = new FormData();
    fd.append("file", file, filename);
    return request<{ voice_note_path: string; filename: string }>("/api/uploads/voice-note", {
      method: "POST",
      body: fd,
    });
  },

  applyLoan: (payload: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/loans/apply", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  repayLoan: (loanId: number, payload: { amount: number; pin: string }) =>
    request<Record<string, unknown>>(`/api/loans/${loanId}/repay`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  enrollInsurance: (payload: {
    user_id: number;
    policy_type: "credit_life" | "business_health_micro";
    monthly_premium: number;
    coverage_amount: number;
    pin: string;
  }) =>
    request<Record<string, unknown>>("/api/insurance/enroll", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listLenderApplications: () => request<LenderBlindApplication[]>("/api/lender/applications"),

  decideLoan: (
    loanId: number,
    payload: { decision: "approved" | "declined"; reason_code: string; lender_comment: string; reviewer_name: string }
  ) =>
    request<Record<string, unknown>>(`/api/lender/applications/${loanId}/decision`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listDacfGrants: () => request<DacfGrantItem[]>("/api/dacf/grants"),

  createDacfGrant: (payload: {
    user_id: number;
    district: string;
    grant_item_or_purpose: string;
    grant_value_ghs: number;
    officer_name: string;
    notes?: string;
  }) =>
    request<Record<string, unknown>>("/api/dacf/grants", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logComplaint: (payload: { user_id: number; category: string; message: string }) =>
    request<{ reference_number: string; status: string }>("/api/complaints", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getFairnessMetrics: () => request<FairnessMetricsResponse>("/api/fairness/metrics"),

  getAdminOverview: (adminUserId: number) =>
    request<AdminOverviewResponse>("/api/admin/overview", {
      headers: { "X-Carevia-User-Id": String(adminUserId) },
    }),

  adminUpdateKyc: (
    adminUserId: number,
    userId: number,
    payload: { kyc_verified: boolean; admin_name: string }
  ) =>
    request<{ user_id: number; kyc_verified: boolean }>(`/api/admin/users/${userId}/kyc`, {
      method: "PUT",
      headers: { "X-Carevia-User-Id": String(adminUserId) },
      body: JSON.stringify(payload),
    }),

  adminUpdateUserStatus: (
    adminUserId: number,
    userId: number,
    payload: { is_active: boolean; reason?: string; admin_name: string }
  ) =>
    request<{ user_id: number; is_active: boolean }>(`/api/admin/users/${userId}/status`, {
      method: "PUT",
      headers: { "X-Carevia-User-Id": String(adminUserId) },
      body: JSON.stringify(payload),
    }),

  adminUpdateUserRole: (
    adminUserId: number,
    userId: number,
    payload: { role: "entrepreneur" | "lender" | "dacf_officer" | "admin"; admin_name: string }
  ) =>
    request<{ user_id: number; role: string }>(`/api/admin/users/${userId}/role`, {
      method: "PUT",
      headers: { "X-Carevia-User-Id": String(adminUserId) },
      body: JSON.stringify(payload),
    }),

  adminCreatePartner: (
    adminUserId: number,
    payload: {
      name: string;
      partner_type: "licensed_lender" | "momo_provider" | "dacf_committee" | "opd" | "insurance_partner";
      district_coverage: string;
      officer_name?: string;
      officer_contact?: string;
      license_ref?: string;
      notes?: string;
      admin_name: string;
    }
  ) =>
    request<{ partner_id: number; name: string }>("/api/admin/partners", {
      method: "POST",
      headers: { "X-Carevia-User-Id": String(adminUserId) },
      body: JSON.stringify(payload),
    }),

  adminUpdatePartner: (
    adminUserId: number,
    partnerId: number,
    payload: { is_active?: boolean; officer_name?: string; notes?: string; admin_name: string }
  ) =>
    request<{ partner_id: number; is_active: boolean }>(`/api/admin/partners/${partnerId}`, {
      method: "PUT",
      headers: { "X-Carevia-User-Id": String(adminUserId) },
      body: JSON.stringify(payload),
    }),

  adminUpdateComplaint: (
    adminUserId: number,
    complaintId: number,
    payload: {
      status: "open" | "in_review" | "escalated" | "resolved";
      priority?: "low" | "medium" | "high" | "urgent";
      assigned_officer?: string;
      resolution_note?: string;
      admin_name: string;
    }
  ) =>
    request<{ complaint_id: number; status: string }>(`/api/admin/complaints/${complaintId}`, {
      method: "PUT",
      headers: { "X-Carevia-User-Id": String(adminUserId) },
      body: JSON.stringify(payload),
    }),

  resetDemo: () => request<{ status: string; message: string }>("/api/demo/reset", { method: "POST" }),
};
