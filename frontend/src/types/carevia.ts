export type LanguageCode = "en" | "dag";

export interface AccessibilitySettings {
  language: LanguageCode;
  audio_guide: boolean;
  sign_language_mode: boolean;
  high_contrast: boolean;
  text_scale: 100 | 150 | 200;
  easy_read: boolean;
  notification_channel: string;
}

export interface ConsentSettings {
  consent_momo_sync: boolean;
  consent_share_with_lenders: boolean;
  consent_share_bookkeeping: boolean;
  consent_share_accommodations: boolean;
  preferred_accommodation: string | null;
}

export interface TrustedAssistantSettings {
  assistant_name: string | null;
  assistant_phone: string | null;
  assistant_permission: "none" | "view_only" | "prepare_only";
}

export interface Persona {
  id: number;
  full_name: string;
  phone: string;
  role: "entrepreneur" | "lender" | "dacf_officer" | "admin";
  is_active?: boolean;
  district: string;
  gender: string;
  ghana_card: string | null;
  kyc_verified: boolean;
  business_name: string | null;
  business_type: string | null;
  business_summary: string | null;
  disability_type: string | null;
  opd_member_id: string | null;
  dacf_registered: boolean;
  accessibility: AccessibilitySettings;
  consent: ConsentSettings;
  trusted_assistant: TrustedAssistantSettings;
}

export interface ScoreFactor {
  key: string;
  label: string;
  trust_layer: string;
  score: number;
  max_score: number;
  summary: string;
}

export interface CashflowSummary {
  verified_momo_inflows: number;
  total_saved: number;
  logged_sales: number;
  business_expenses: number;
  protected_access_costs: number;
}

export interface TrustPassport {
  score: number;
  band: string;
  disability_weight: number;
  fairness_statement: string;
  max_recommended_loan: number;
  safe_monthly_instalment: number;
  unlocked_access: {
    savings: boolean;
    micro_insurance: boolean;
    fair_credit: boolean;
  };
  cashflow_summary: CashflowSummary;
  factors: ScoreFactor[];
  tips: string[];
}

export interface WalletInfo {
  id: number;
  provider: string;
  wallet_phone: string;
  is_linked: boolean;
  auto_record_consent: boolean;
  simulated_balance: number;
  last_synced_at: string | null;
}

export interface WalletTransactionItem {
  id: number;
  momo_ref: string;
  source: string;
  tx_type: string;
  direction: string;
  amount: number;
  counterparty: string;
  description: string;
  created_at: string;
}

export interface SavingsGoalItem {
  id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string;
  frequency: string;
  auto_amount: number;
  is_paused: boolean;
  is_locked: boolean;
  streak_weeks: number;
}

export interface SusuGroupItem {
  id: number;
  name: string;
  district: string;
  leader_name: string;
  contribution_amount: number;
  cycle_label: string;
  member_count: number;
  pool_balance: number;
  my_contributions_count: number;
  my_contributions_total: number;
}

export interface BookkeepingItem {
  id: number;
  entry_type: "sale" | "expense";
  amount: number;
  category: string;
  is_disability_access_cost: boolean;
  source: string;
  note: string | null;
  created_at: string;
}

export interface LoanItem {
  id: number;
  lender_name: string;
  product_name: string;
  amount: number;
  purpose: string;
  repayment_pattern: string;
  tenor_months: number;
  interest_rate_pct: number;
  processing_fee: number;
  total_repayable: number;
  instalment_amount: number;
  include_micro_insurance: boolean;
  insurance_premium: number;
  voice_note_path: string | null;
  voice_note_transcript: string | null;
  status: string;
  reason_code: string | null;
  lender_comment: string | null;
  reviewed_by: string | null;
  disbursed_momo_ref: string | null;
  amount_repaid: number;
  created_at: string;
}

export interface LoanPreview {
  amount: number;
  tenor_months: number;
  repayment_pattern: string;
  interest_rate_pct: number;
  interest_amount: number;
  processing_fee: number;
  insurance_premium: number;
  total_repayable: number;
  instalment_amount: number;
  instalments_count: number;
  safe_monthly_instalment: number;
  affordability_status: string;
  affordability_note: string;
  max_recommended_loan: number;
  score: number;
  score_band: string;
}

export interface InsurancePolicyItem {
  id: number;
  policy_type: string;
  provider: string;
  monthly_premium: number;
  coverage_amount: number;
  status: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  channel: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ComplaintItem {
  id: number;
  reference_number: string;
  category: string;
  message: string;
  status: string;
  created_at: string;
}

export interface EntrepreneurDashboard {
  user: Persona;
  trust_passport: TrustPassport;
  wallet: WalletInfo | null;
  transactions: WalletTransactionItem[];
  savings_goals: SavingsGoalItem[];
  susu_groups: SusuGroupItem[];
  bookkeeping: BookkeepingItem[];
  loans: LoanItem[];
  insurance_policies: InsurancePolicyItem[];
  notifications: NotificationItem[];
  complaints: ComplaintItem[];
}

export interface LenderBlindApplication {
  loan_id: number;
  applicant_id: number;
  applicant_name: string;
  district: string;
  business_name: string | null;
  business_type: string | null;
  business_summary: string | null;
  kyc_verified: boolean;
  wallet_provider: string | null;
  wallet_linked: boolean;
  amount: number;
  purpose: string;
  repayment_pattern: string;
  tenor_months: number;
  interest_rate_pct: number;
  processing_fee: number;
  total_repayable: number;
  instalment_amount: number;
  include_micro_insurance: boolean;
  insurance_premium: number;
  voice_note_path: string | null;
  voice_note_transcript: string | null;
  accommodation_needed: string | null;
  score_at_application: number;
  score_band: string;
  affordability_status: string;
  status: string;
  reason_code: string | null;
  lender_comment: string | null;
  reviewed_by: string | null;
  disbursed_momo_ref: string | null;
  amount_repaid: number;
  created_at: string;
  trust_passport: TrustPassport;
  disability_data_redacted: boolean;
}

export interface DacfGrantItem {
  id: number;
  user_id: number;
  recipient_name: string;
  business_name: string;
  district: string;
  opd_member_id: string | null;
  grant_item_or_purpose: string;
  grant_value_ghs: number;
  status: string;
  momo_ref: string | null;
  officer_name: string;
  notes: string | null;
  created_at: string;
  current_trust_score: number;
  current_score_band: string;
  total_saved: number;
}

export interface FairnessMetricsResponse {
  summary: {
    total_entrepreneurs: number;
    verified_momo_transactions: number;
    total_momo_volume_ghs: number;
    active_micro_insurance_policies: number;
    dacf_grants_tracked: number;
    dacf_graduated_to_credit: number;
    approval_rate_pct: number;
    disability_score_weight_pct: number;
    pricing_parity_gap_pct: number;
  };
  fairness_checks: { rule: string; status: string }[];
  audit_logs: {
    id: number;
    actor_name: string;
    actor_role: string;
    action: string;
    details: string;
    created_at: string;
  }[];
}

export interface IndividualProgressItem {
  user_id: number;
  full_name: string;
  district: string;
  business_name: string | null;
  business_type: string | null;
  trust_score: number;
  score_band: string;
  factors: {
    savings: number;
    momo: number;
    susu: number;
    bookkeeping: number;
    repayment: number;
  };
  total_saved: number;
  total_goal_target: number;
  savings_goal_pct: number;
  verified_momo_inflows: number;
  wallet_balance: number;
  loans_approved_ghs: number;
  loans_repaid_ghs: number;
  active_policies: number;
  dacf_status: string;
  score_history: { label: string; score: number }[];
}

export interface AdminUserRow {
  id: number;
  full_name: string;
  phone: string;
  role: "entrepreneur" | "lender" | "dacf_officer" | "admin";
  is_active: boolean;
  district: string;
  gender: string;
  business_name: string | null;
  business_type: string | null;
  ghana_card: string | null;
  kyc_verified: boolean;
  wallet_provider: string | null;
  wallet_balance: number;
  trust_score: number | null;
  score_band: string | null;
  dacf_registered: boolean;
  consent_share_with_lenders: boolean;
  assistant_permission: string;
  created_at: string | null;
}

export interface PartnerItem {
  id: number;
  name: string;
  partner_type: "licensed_lender" | "momo_provider" | "dacf_committee" | "opd" | "insurance_partner";
  district_coverage: string;
  officer_name: string | null;
  officer_contact: string | null;
  license_ref: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string | null;
}

export interface AdminLoanRow {
  id: number;
  applicant_id: number;
  applicant_name: string;
  district: string;
  lender_name: string;
  amount: number;
  purpose: string;
  repayment_pattern: string;
  tenor_months: number;
  interest_rate_pct: number;
  processing_fee: number;
  total_repayable: number;
  amount_repaid: number;
  score_at_application: number;
  score_band: string;
  affordability_status: string;
  status: string;
  reason_code: string | null;
  lender_comment: string | null;
  reviewed_by: string | null;
  disbursed_momo_ref: string | null;
  created_at: string | null;
  decided_at: string | null;
}

export interface AdminSavingsOverview {
  partner_held_total_ghs: number;
  individual_goals_total_ghs: number;
  susu_pools_total_ghs: number;
  custody_notice: string;
  goals: {
    id: number;
    user_id: number;
    owner_name: string;
    district: string;
    name: string;
    current_amount: number;
    target_amount: number;
    streak_weeks: number;
    frequency: string;
  }[];
  susu_groups: {
    id: number;
    name: string;
    district: string;
    leader_name: string;
    member_count: number;
    contribution_amount: number;
    cycle_label: string;
    pool_balance: number;
    contributions_count: number;
  }[];
}

export interface AdminDacfRow {
  id: number;
  user_id: number;
  recipient_name: string;
  district: string;
  grant_item_or_purpose: string;
  grant_value_ghs: number;
  status: string;
  officer_name: string;
  momo_ref: string | null;
  current_trust_score: number;
  created_at: string | null;
}

export interface AdminComplaintRow {
  id: number;
  reference_number: string;
  user_id: number;
  user_name: string;
  district: string;
  category: string;
  channel: string;
  priority: "low" | "medium" | "high" | "urgent";
  assigned_officer: string;
  message: string;
  resolution_note: string | null;
  status: "open" | "in_review" | "escalated" | "resolved";
  is_overdue: boolean;
  deadline_at: string | null;
  created_at: string | null;
}

export interface AnonImpactBucket {
  group: string;
  count: number;
  avg_trust_score: number;
  total_saved_ghs: number;
}

export interface AdminImpactReport {
  anonymised_notice: string;
  by_district: AnonImpactBucket[];
  by_gender: AnonImpactBucket[];
  by_disability_type: AnonImpactBucket[];
  by_product: { product: string; active_users: number; volume_ghs: number }[];
  headline_metrics: {
    independent_onboarding_pct: number;
    active_savers_pct: number;
    avg_loan_decision_hours: number;
    loan_approval_gap_pct: number;
    on_time_repayment_pct: number;
    complaint_resolution_pct: number;
  };
  score_distribution: { band: string; count: number }[];
}

export interface ContentCatalogItem {
  id: string;
  category: string;
  title: string;
  coverage: string;
  status: string;
}

export interface AdminAuditRow {
  id: number;
  actor_name: string;
  actor_role: string;
  action: string;
  affected_record: string | null;
  previous_value: string | null;
  new_value: string | null;
  acted_via_assistant: boolean;
  details: string;
  created_at: string | null;
}

export interface AdminOverviewResponse {
  authenticated_admin: { id: number; full_name: string; role: string };
  kpis: {
    total_users: number;
    active_users: number;
    entrepreneurs: number;
    partner_lenders: number;
    dacf_officers: number;
    partner_held_savings_ghs: number;
    verified_momo_volume_ghs: number;
    total_loans: number;
    pending_loans: number;
    approved_loans: number;
    total_loan_value_ghs: number;
    repayment_performance_pct: number;
    approval_rate_pct: number;
    active_insurance: number;
    dacf_grants: number;
    dacf_graduated: number;
    open_complaints: number;
    active_partners: number;
    disability_score_weight_pct: number;
    pricing_parity_gap_pct: number;
  };
  fairness_checks: { rule: string; status: string }[];
  individual_progress: IndividualProgressItem[];
  users: AdminUserRow[];
  partners: PartnerItem[];
  loans: AdminLoanRow[];
  savings: AdminSavingsOverview;
  dacf_grants: AdminDacfRow[];
  complaints: AdminComplaintRow[];
  impact_report: AdminImpactReport;
  content_catalog: ContentCatalogItem[];
  audit_logs: AdminAuditRow[];
}
