from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    phone = Column(String(20), unique=True, index=True, nullable=False)
    pin_hash = Column(String(128), nullable=False)
    role = Column(String(30), default="entrepreneur", nullable=False)  # entrepreneur | lender | dacf_officer | admin
    is_active = Column(Boolean, default=True, nullable=False)
    district = Column(String(80), default="Tamale")
    gender = Column(String(20), default="Female")
    ghana_card = Column(String(30), nullable=True)
    kyc_verified = Column(Boolean, default=False)

    # Business details
    business_name = Column(String(140), nullable=True)
    business_type = Column(String(80), nullable=True)
    business_summary = Column(Text, nullable=True)

    # STRICTLY PRIVATE: Optional self-declared disability status.
    # Used ONLY for accessibility defaults & DACF eligibility.
    # NEVER passed into scoring.py or Lender API responses!
    disability_type = Column(String(60), nullable=True)  # e.g. Mobility, Blind / Low Vision, Deaf / Hard of Hearing, None
    opd_member_id = Column(String(60), nullable=True)
    dacf_registered = Column(Boolean, default=False)

    # Accessibility Profile (ON-03)
    language = Column(String(20), default="en")  # en | dag
    audio_guide = Column(Boolean, default=False)
    sign_language_mode = Column(Boolean, default=False)
    high_contrast = Column(Boolean, default=False)
    text_scale = Column(Integer, default=100)  # 100 | 150 | 200
    easy_read = Column(Boolean, default=False)
    notification_channel = Column(String(20), default="sms")  # sms | whatsapp | voice | in_app

    # Consent Controls (FC-06)
    consent_momo_sync = Column(Boolean, default=True)
    consent_share_with_lenders = Column(Boolean, default=True)
    consent_share_bookkeeping = Column(Boolean, default=True)
    consent_share_accommodations = Column(Boolean, default=False)
    preferred_accommodation = Column(String(140), nullable=True)

    # Optional Trusted Assistant (ON-06) - never sees PIN
    assistant_name = Column(String(120), nullable=True)
    assistant_phone = Column(String(20), nullable=True)
    assistant_permission = Column(String(30), default="none")  # none | view_only | prepare_only

    created_at = Column(DateTime, default=utcnow)

    wallet = relationship("MobileWallet", back_populates="user", uselist=False)
    savings_goals = relationship("SavingsGoal", back_populates="user")
    bookkeeping_entries = relationship("BookkeepingEntry", back_populates="user")
    loans = relationship("LoanApplication", back_populates="user")
    insurance_policies = relationship("InsurancePolicy", back_populates="user")


class MobileWallet(Base):
    """Linked MoMo wallet (MTN MoMo, Telecel Cash, AT Money). Carevia never holds deposits or PINs."""
    __tablename__ = "mobile_wallets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    provider = Column(String(40), nullable=False)  # MTN MoMo | Telecel Cash | AT Money
    wallet_phone = Column(String(20), nullable=False)
    is_linked = Column(Boolean, default=True)
    auto_record_consent = Column(Boolean, default=True)
    simulated_balance = Column(Float, default=0.0)
    last_synced_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="wallet")
    transactions = relationship("WalletTransaction", back_populates="wallet", order_by="desc(WalletTransaction.created_at)")


class WalletTransaction(Base):
    """Auto-recorded MoMo transactions & Carevia ledger movements."""
    __tablename__ = "wallet_transactions"

    id = Column(Integer, primary_key=True, index=True)
    wallet_id = Column(Integer, ForeignKey("mobile_wallets.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    momo_ref = Column(String(50), unique=True, nullable=False)
    source = Column(String(30), default="verified_momo")  # verified_momo | cash_log
    tx_type = Column(String(40), nullable=False)
    # customer_inflow | savings_deposit | savings_withdraw | susu_contribution | loan_disbursement | loan_repayment | insurance_premium | dacf_grant
    direction = Column(String(10), nullable=False)  # in | out
    amount = Column(Float, nullable=False)
    counterparty = Column(String(120), nullable=True)
    description = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=utcnow)

    wallet = relationship("MobileWallet", back_populates="transactions")


class SavingsGoal(Base):
    __tablename__ = "savings_goals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(120), nullable=False)
    target_amount = Column(Float, nullable=False)
    current_amount = Column(Float, default=0.0)
    target_date = Column(String(20), nullable=False)
    frequency = Column(String(20), default="weekly")  # daily | weekly | market_day | flexible
    auto_amount = Column(Float, default=20.0)
    is_paused = Column(Boolean, default=False)
    is_locked = Column(Boolean, default=False)
    streak_weeks = Column(Integer, default=1)
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="savings_goals")


class SusuGroup(Base):
    """Digital VSLA / Susu group (Social Proof layer of the track record)."""
    __tablename__ = "susu_groups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    district = Column(String(80), default="Tamale")
    leader_name = Column(String(120), nullable=False)
    contribution_amount = Column(Float, default=20.0)
    cycle_label = Column(String(40), default="Every market day (6 days)")
    member_count = Column(Integer, default=12)
    pool_balance = Column(Float, default=0.0)

    contributions = relationship("SusuContribution", back_populates="group", order_by="desc(SusuContribution.created_at)")


class SusuContribution(Base):
    __tablename__ = "susu_contributions"

    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("susu_groups.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    amount = Column(Float, nullable=False)
    on_time = Column(Boolean, default=True)
    leader_endorsed = Column(Boolean, default=True)
    momo_ref = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    group = relationship("SusuGroup", back_populates="contributions")


class BookkeepingEntry(Base):
    """Daily sales & expenses (Behavioural Proof layer). Supports FC-07 access-cost fairness."""
    __tablename__ = "bookkeeping_entries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    entry_type = Column(String(20), nullable=False)  # sale | expense
    amount = Column(Float, nullable=False)
    category = Column(String(80), nullable=False)
    is_disability_access_cost = Column(Boolean, default=False)  # FC-07: transport, assistive repair, helper fee
    source = Column(String(30), default="cash_log")  # cash_log | verified_momo
    note = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="bookkeeping_entries")


class LoanApplication(Base):
    __tablename__ = "loan_applications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    lender_name = Column(String(120), default="Bonzali Rural Bank")
    product_name = Column(String(120), default="Carevia Fair Working Capital")
    amount = Column(Float, nullable=False)
    purpose = Column(String(255), nullable=False)
    repayment_pattern = Column(String(40), default="monthly")  # weekly | monthly | seasonal
    tenor_months = Column(Integer, default=6)
    interest_rate_pct = Column(Float, default=12.0)  # flat transparent demo rate
    processing_fee = Column(Float, default=0.0)
    total_repayable = Column(Float, nullable=False)
    instalment_amount = Column(Float, nullable=False)

    # Voice note pitch (CR-02) & micro-insurance opt-in
    voice_note_path = Column(String(255), nullable=True)
    voice_note_transcript = Column(Text, nullable=True)
    include_micro_insurance = Column(Boolean, default=True)
    insurance_premium = Column(Float, default=0.0)
    accommodation_needed = Column(String(140), nullable=True)

    # Snapshot at application time
    score_at_application = Column(Integer, nullable=False)
    score_band = Column(String(40), nullable=False)
    affordability_status = Column(String(30), default="safe")  # safe | caution | exceeds_limit

    # Lender decision (LP-02: mandatory reason code + comment)
    status = Column(String(30), default="pending")  # pending | approved | declined | repaid
    reason_code = Column(String(60), nullable=True)
    lender_comment = Column(Text, nullable=True)
    reviewed_by = Column(String(120), nullable=True)
    disbursed_momo_ref = Column(String(50), nullable=True)
    amount_repaid = Column(Float, default=0.0)
    created_at = Column(DateTime, default=utcnow)
    decided_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="loans")


class InsurancePolicy(Base):
    """Micro-Insurance unlocked by Carevia Financial Track Record."""
    __tablename__ = "insurance_policies"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    policy_type = Column(String(50), nullable=False)  # credit_life | business_health_micro
    provider = Column(String(120), default="Carevia x StarMicro Protection")
    monthly_premium = Column(Float, nullable=False)
    coverage_amount = Column(Float, nullable=False)
    status = Column(String(20), default="active")  # active | paused
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="insurance_policies")


class DacfGrant(Base):
    """District Assemblies Common Fund (DACF) grant -> Carevia track-record bridge."""
    __tablename__ = "dacf_grants"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    district = Column(String(80), nullable=False)
    grant_item_or_purpose = Column(String(160), nullable=False)
    grant_value_ghs = Column(Float, nullable=False)
    status = Column(String(30), default="disbursed")  # pending | disbursed | graduated_to_credit
    momo_ref = Column(String(50), nullable=True)
    officer_name = Column(String(120), default="Mr. Abdulai")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)


class Notification(Base):
    """Accessible SMS / In-App receipts and alerts."""
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    channel = Column(String(20), default="sms")
    title = Column(String(120), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class Partner(Base):
    """Approved ecosystem partners: Licensed lenders, MoMo providers, DACF committees, OPDs."""
    __tablename__ = "partners"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(140), nullable=False)
    partner_type = Column(String(40), nullable=False)
    # licensed_lender | momo_provider | dacf_committee | opd | insurance_partner
    district_coverage = Column(String(120), default="Northern Ghana")
    officer_name = Column(String(120), nullable=True)
    officer_contact = Column(String(60), nullable=True)
    license_ref = Column(String(60), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)


class AuditLog(Base):
    """Tamper-evident append-only audit trail (AD-02)."""
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_name = Column(String(120), nullable=False)
    actor_role = Column(String(40), nullable=False)
    action = Column(String(80), nullable=False)
    target_user_id = Column(Integer, nullable=True)
    affected_record = Column(String(120), nullable=True)
    previous_value = Column(String(200), nullable=True)
    new_value = Column(String(200), nullable=True)
    acted_via_assistant = Column(Boolean, default=False)
    details = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utcnow)


class Complaint(Base):
    """Complaints, appeals & dispute resolution (NT-02 / FC-04)."""
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    reference_number = Column(String(40), unique=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    category = Column(String(60), nullable=False)  # loan_appeal | accessibility | transaction | assistant_misuse
    channel = Column(String(30), default="in_app")  # in_app | sms | whatsapp | callback
    priority = Column(String(20), default="medium")  # low | medium | high | urgent
    assigned_officer = Column(String(120), nullable=True)
    message = Column(Text, nullable=False)
    resolution_note = Column(Text, nullable=True)
    status = Column(String(30), default="open")  # open | in_review | escalated | resolved
    deadline_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)
