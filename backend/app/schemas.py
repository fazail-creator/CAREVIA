from typing import Optional
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    phone: str = Field(..., min_length=9, max_length=20)
    pin: str = Field(..., min_length=4, max_length=6)


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2)
    phone: str = Field(..., min_length=9, max_length=20)
    pin: str = Field(..., min_length=4, max_length=6)
    district: str = "Tamale"
    gender: str = "Female"
    ghana_card: Optional[str] = None
    business_name: str = "My Enterprise"
    business_type: str = "Trading"
    business_summary: Optional[str] = None
    disability_type: Optional[str] = None  # Private & optional
    language: str = "en"
    audio_guide: bool = False
    sign_language_mode: bool = False
    high_contrast: bool = False
    text_scale: int = 100
    easy_read: bool = False
    wallet_provider: str = "MTN MoMo"
    consent_momo_sync: bool = True


class AccessibilityUpdateRequest(BaseModel):
    language: Optional[str] = None
    audio_guide: Optional[bool] = None
    sign_language_mode: Optional[bool] = None
    high_contrast: Optional[bool] = None
    text_scale: Optional[int] = None
    easy_read: Optional[bool] = None
    notification_channel: Optional[str] = None


class ConsentUpdateRequest(BaseModel):
    consent_momo_sync: Optional[bool] = None
    consent_share_with_lenders: Optional[bool] = None
    consent_share_bookkeeping: Optional[bool] = None
    consent_share_accommodations: Optional[bool] = None
    preferred_accommodation: Optional[str] = None


class TrustedAssistantRequest(BaseModel):
    assistant_name: Optional[str] = None
    assistant_phone: Optional[str] = None
    assistant_permission: str = Field("none", pattern="^(none|view_only|prepare_only)$")


class LinkWalletRequest(BaseModel):
    provider: str = Field(..., pattern="^(MTN MoMo|Telecel Cash|AT Money)$")
    wallet_phone: str = Field(..., min_length=9, max_length=20)
    auto_record_consent: bool = True


class SimulateMoMoInflowRequest(BaseModel):
    user_id: int
    amount: float = Field(..., gt=0)
    counterparty: str = "Tamale Central Market Customer"
    description: str = "MoMo Business Payment"


class CreateGoalRequest(BaseModel):
    user_id: int
    name: str = Field(..., min_length=2)
    target_amount: float = Field(..., gt=0)
    target_date: str = "2027-06-30"
    frequency: str = "weekly"
    auto_amount: float = Field(20.0, gt=0)


class SavingsDepositRequest(BaseModel):
    user_id: int
    goal_id: int
    amount: float = Field(..., gt=0)
    pin: str = Field(..., min_length=4, max_length=6)


class SavingsWithdrawRequest(BaseModel):
    user_id: int
    goal_id: int
    amount: float = Field(..., gt=0)
    pin: str = Field(..., min_length=4, max_length=6)
    emergency_override: bool = False


class SusuContributeRequest(BaseModel):
    user_id: int
    group_id: int
    amount: float = Field(..., gt=0)
    pin: str = Field(..., min_length=4, max_length=6)


class BookkeepingCreateRequest(BaseModel):
    user_id: int
    entry_type: str = Field(..., pattern="^(sale|expense)$")
    amount: float = Field(..., gt=0)
    category: str = Field(..., min_length=2)
    is_disability_access_cost: bool = False
    note: Optional[str] = None


class LoanApplyRequest(BaseModel):
    user_id: int
    amount: float = Field(..., gt=0)
    purpose: str = Field(..., min_length=3)
    repayment_pattern: str = Field("monthly", pattern="^(weekly|monthly|seasonal)$")
    tenor_months: int = Field(6, ge=1, le=24)
    lender_name: str = "Bonzali Rural Bank"
    include_micro_insurance: bool = True
    voice_note_path: Optional[str] = None
    voice_note_transcript: Optional[str] = None
    accommodation_needed: Optional[str] = None
    pin: str = Field(..., min_length=4, max_length=6)


class LoanDecisionRequest(BaseModel):
    decision: str = Field(..., pattern="^(approved|declined)$")
    reason_code: str = Field(..., min_length=3)
    lender_comment: str = Field(..., min_length=5)
    reviewer_name: str = "Mrs. Akosua Adjei"


class LoanRepayRequest(BaseModel):
    amount: float = Field(..., gt=0)
    pin: str = Field(..., min_length=4, max_length=6)


class InsuranceEnrollRequest(BaseModel):
    user_id: int
    policy_type: str = Field(..., pattern="^(credit_life|business_health_micro)$")
    monthly_premium: float = Field(..., gt=0)
    coverage_amount: float = Field(..., gt=0)
    pin: str = Field(..., min_length=4, max_length=6)


class DacfGrantCreateRequest(BaseModel):
    user_id: int
    district: str = "Tamale Metro"
    grant_item_or_purpose: str = Field(..., min_length=3)
    grant_value_ghs: float = Field(..., gt=0)
    officer_name: str = "Mr. Sulemana Abdulai"
    notes: Optional[str] = None


class ComplaintCreateRequest(BaseModel):
    user_id: int
    category: str = Field(..., pattern="^(loan_appeal|accessibility|transaction|assistant_misuse)$")
    message: str = Field(..., min_length=5)
    channel: str = Field("in_app", pattern="^(in_app|sms|whatsapp|callback)$")


class AdminKycUpdateRequest(BaseModel):
    kyc_verified: bool
    admin_name: str = "Dr. Fatima Mohammed"


class AdminUserStatusRequest(BaseModel):
    is_active: bool
    reason: Optional[str] = None
    admin_name: str = "Dr. Fatima Mohammed"


class AdminUserRoleRequest(BaseModel):
    role: str = Field(..., pattern="^(entrepreneur|lender|dacf_officer|admin)$")
    admin_name: str = "Dr. Fatima Mohammed"


class PartnerCreateRequest(BaseModel):
    name: str = Field(..., min_length=2)
    partner_type: str = Field(
        ..., pattern="^(licensed_lender|momo_provider|dacf_committee|opd|insurance_partner)$"
    )
    district_coverage: str = "Northern Ghana"
    officer_name: Optional[str] = None
    officer_contact: Optional[str] = None
    license_ref: Optional[str] = None
    notes: Optional[str] = None
    admin_name: str = "Dr. Fatima Mohammed"


class PartnerUpdateRequest(BaseModel):
    name: Optional[str] = None
    district_coverage: Optional[str] = None
    officer_name: Optional[str] = None
    officer_contact: Optional[str] = None
    is_active: Optional[bool] = None
    notes: Optional[str] = None
    admin_name: str = "Dr. Fatima Mohammed"


class AdminComplaintUpdateRequest(BaseModel):
    status: str = Field(..., pattern="^(open|in_review|escalated|resolved)$")
    priority: Optional[str] = Field(None, pattern="^(low|medium|high|urgent)$")
    assigned_officer: Optional[str] = None
    resolution_note: Optional[str] = None
    admin_name: str = "Dr. Fatima Mohammed"


class LenderBlindApplicantView(BaseModel):
    """
    BIAS FIREWALL SCHEMA (FC-01 / LP-01):
    Intentionally excludes `disability_type`, `opd_member_id`, and `dacf_registered`.
    Even if a developer passes a full User ORM object, Pydantic strips all disability fields.
    """
    loan_id: int
    applicant_id: int
    applicant_name: str
    district: str
    business_name: Optional[str]
    business_type: Optional[str]
    business_summary: Optional[str]
    kyc_verified: bool
    wallet_provider: Optional[str]
    wallet_linked: bool
    amount: float
    purpose: str
    repayment_pattern: str
    tenor_months: int
    interest_rate_pct: float
    processing_fee: float
    total_repayable: float
    instalment_amount: float
    include_micro_insurance: bool
    insurance_premium: float
    voice_note_path: Optional[str]
    voice_note_transcript: Optional[str]
    accommodation_needed: Optional[str]
    score_at_application: int
    score_band: str
    affordability_status: str
    status: str
    reason_code: Optional[str]
    lender_comment: Optional[str]
    reviewed_by: Optional[str]
    disbursed_momo_ref: Optional[str]
    amount_repaid: float
    created_at: str
    trust_passport: dict
    disability_data_redacted: bool = True
