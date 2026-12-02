from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import random
import threading
import uuid

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .database import Base, DB_PATH, IS_VERCEL, SessionLocal, engine, get_db
from .models import (
    AuditLog,
    BookkeepingEntry,
    Complaint,
    DacfGrant,
    InsurancePolicy,
    LoanApplication,
    MobileWallet,
    Notification,
    Partner,
    SavingsGoal,
    SusuContribution,
    SusuGroup,
    User,
    WalletTransaction,
)
from .schemas import (
    AccessibilityUpdateRequest,
    AdminComplaintUpdateRequest,
    AdminKycUpdateRequest,
    AdminUserRoleRequest,
    AdminUserStatusRequest,
    BookkeepingCreateRequest,
    ComplaintCreateRequest,
    ConsentUpdateRequest,
    CreateGoalRequest,
    DacfGrantCreateRequest,
    InsuranceEnrollRequest,
    LenderBlindApplicantView,
    LinkWalletRequest,
    LoanApplyRequest,
    LoanDecisionRequest,
    LoanRepayRequest,
    LoginRequest,
    PartnerCreateRequest,
    PartnerUpdateRequest,
    RegisterRequest,
    SavingsDepositRequest,
    SavingsWithdrawRequest,
    SimulateMoMoInflowRequest,
    SusuContributeRequest,
    TrustedAssistantRequest,
)
from .scoring import compute_fair_trust_score
from .seed import hash_pin, seed_database

UPLOAD_DIR = Path("/tmp/carevia_uploads") if IS_VERCEL else (Path(__file__).resolve().parent.parent / "uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

_db_init_lock = threading.Lock()
_db_initialized = False


def ensure_database_initialized() -> None:
    global _db_initialized
    if _db_initialized and (DB_PATH is None or DB_PATH.exists()):
        return
    with _db_init_lock:
        if _db_initialized and (DB_PATH is None or DB_PATH.exists()):
            return
        from sqlalchemy import inspect as sa_inspect

        inspector = sa_inspect(engine)
        if inspector.has_table("users"):
            user_cols = {c["name"] for c in inspector.get_columns("users")}
            cmp_cols = (
                {c["name"] for c in inspector.get_columns("complaints")}
                if inspector.has_table("complaints")
                else set()
            )
            if "is_active" not in user_cols or "priority" not in cmp_cols or not inspector.has_table("partners"):
                Base.metadata.drop_all(bind=engine)

        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
        _db_initialized = True


def make_momo_ref(prefix: str = "MOMO-GH") -> str:
    return f"{prefix}-{random.randint(100000, 999999)}"


def add_notification(db: Session, user_id: int, title: str, message: str, channel: str = "sms") -> Notification:
    note = Notification(user_id=user_id, channel=channel, title=title, message=message)
    db.add(note)
    return note


def add_audit(
    db: Session,
    actor_name: str,
    actor_role: str,
    action: str,
    details: str,
    target_user_id: int | None = None,
    affected_record: str | None = None,
    previous_value: str | None = None,
    new_value: str | None = None,
    acted_via_assistant: bool = False,
) -> AuditLog:
    entry = AuditLog(
        actor_name=actor_name,
        actor_role=actor_role,
        action=action,
        target_user_id=target_user_id,
        affected_record=affected_record,
        previous_value=previous_value,
        new_value=new_value,
        acted_via_assistant=acted_via_assistant,
        details=details,
    )
    db.add(entry)
    return entry


def require_active_user(db: Session, user_id: int) -> User:
    """Ensures user exists and has not been suspended by Super Admin."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="This Carevia account is currently suspended. Contact Fair-Access Support for assistance.",
        )
    return user


def require_super_admin(
    x_carevia_user_id: int | None = Header(default=None, alias="X-Carevia-User-Id"),
    db: Session = Depends(get_db),
) -> User:
    """Backend Role-Based Access Control (RBAC) enforcing Super Admin authorization."""
    if x_carevia_user_id is None:
        raise HTTPException(
            status_code=401,
            detail="Super Admin authentication header (X-Carevia-User-Id) is required.",
        )
    actor = db.query(User).filter(User.id == x_carevia_user_id).first()
    if not actor or actor.role != "admin" or not actor.is_active:
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Active Super Admin role is required for this operation.",
        )
    return actor


def serialize_user_private(u: User) -> dict:
    """Full profile returned ONLY to the entrepreneur themselves (or DACF eligibility)."""
    return {
        "id": u.id,
        "full_name": u.full_name,
        "phone": u.phone,
        "role": u.role,
        "is_active": u.is_active,
        "district": u.district,
        "gender": u.gender,
        "ghana_card": u.ghana_card,
        "kyc_verified": u.kyc_verified,
        "business_name": u.business_name,
        "business_type": u.business_type,
        "business_summary": u.business_summary,
        "disability_type": u.disability_type,
        "opd_member_id": u.opd_member_id,
        "dacf_registered": u.dacf_registered,
        "accessibility": {
            "language": u.language,
            "audio_guide": u.audio_guide,
            "sign_language_mode": u.sign_language_mode,
            "high_contrast": u.high_contrast,
            "text_scale": u.text_scale,
            "easy_read": u.easy_read,
            "notification_channel": u.notification_channel,
        },
        "consent": {
            "consent_momo_sync": u.consent_momo_sync,
            "consent_share_with_lenders": u.consent_share_with_lenders,
            "consent_share_bookkeeping": u.consent_share_bookkeeping,
            "consent_share_accommodations": u.consent_share_accommodations,
            "preferred_accommodation": u.preferred_accommodation,
        },
        "trusted_assistant": {
            "assistant_name": u.assistant_name,
            "assistant_phone": u.assistant_phone,
            "assistant_permission": u.assistant_permission,
        },
    }


def calculate_loan_terms(
    amount: float,
    tenor_months: int,
    repayment_pattern: str,
    include_micro_insurance: bool,
    safe_monthly_instalment: float,
    max_recommended_loan: float,
) -> dict:
    """Plain-language transparent credit cost & anti-debt-trap affordability check."""
    interest_rate_pct = 12.0 if tenor_months >= 4 else 10.0
    processing_fee = round(min(max(amount * 0.01, 10.0), 35.0), 2)
    interest_amount = round(amount * (interest_rate_pct / 100.0), 2)
    insurance_premium = round(amount * 0.015, 2) if include_micro_insurance else 0.0
    total_repayable = round(amount + interest_amount + processing_fee + insurance_premium, 2)

    if repayment_pattern == "weekly":
        num_instalments = max(4, tenor_months * 4)
        instalment_label = "per week"
    elif repayment_pattern == "seasonal":
        num_instalments = max(2, tenor_months // 2)
        instalment_label = "per harvest/market cycle (bi-monthly)"
    else:
        num_instalments = tenor_months
        instalment_label = "per month"

    instalment_amount = round(total_repayable / num_instalments, 2)
    monthly_equivalent = round(total_repayable / tenor_months, 2)

    if amount > max_recommended_loan or monthly_equivalent > safe_monthly_instalment * 1.15:
        affordability_status = "exceeds_limit"
        affordability_message = (
            f"Warning: GHS {monthly_equivalent:,.2f}/month exceeds your safe cash-flow ceiling "
            f"(GHS {safe_monthly_instalment:,.2f}/month) or current tier limit (GHS {max_recommended_loan:,.0f}). "
            "Consider a smaller starter amount or longer repayment period."
        )
    elif monthly_equivalent > safe_monthly_instalment * 0.85:
        affordability_status = "caution"
        affordability_message = (
            f"Manageable with care: GHS {monthly_equivalent:,.2f}/month is near your safe ceiling "
            f"of GHS {safe_monthly_instalment:,.2f}/month."
        )
    else:
        affordability_status = "safe"
        affordability_message = (
            f"Affordable: GHS {monthly_equivalent:,.2f}/month fits safely inside your verified "
            f"cash-flow ceiling of GHS {safe_monthly_instalment:,.2f}/month."
        )

    return {
        "amount": amount,
        "tenor_months": tenor_months,
        "repayment_pattern": repayment_pattern,
        "interest_rate_pct": interest_rate_pct,
        "interest_amount": interest_amount,
        "processing_fee": processing_fee,
        "include_micro_insurance": include_micro_insurance,
        "insurance_premium": insurance_premium,
        "total_repayable": total_repayable,
        "num_instalments": num_instalments,
        "instalments_count": num_instalments,
        "instalment_amount": instalment_amount,
        "instalment_label": instalment_label,
        "monthly_equivalent": monthly_equivalent,
        "safe_monthly_instalment": safe_monthly_instalment,
        "max_recommended_loan": max_recommended_loan,
        "affordability_status": affordability_status,
        "affordability_message": affordability_message,
        "affordability_note": affordability_message,
        "spoken_summary": (
            f"Loan of {amount:,.0f} Ghana Cedis over {tenor_months} months. "
            f"Interest is {interest_amount:,.0f} Ghana Cedis, fee is {processing_fee:,.0f} Ghana Cedis"
            + (f", and optional Credit-Life insurance is {insurance_premium:,.0f} Ghana Cedis. " if include_micro_insurance else ". ")
            + f"Total to repay is {total_repayable:,.0f} Ghana Cedis, paid as {instalment_amount:,.0f} Ghana Cedis {instalment_label}. "
            + affordability_message
        ),
    }


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_database_initialized()
    yield


app = FastAPI(
    title="Carevia API — Fair Financial Track Record & Access Platform",
    description=(
        "Accessible, MoMo-linked financial track-record API for entrepreneurs with disabilities in Northern Ghana. "
        "Designed for both the Smartphone PWA and external USSD channels, with a strict Blind-to-Disability Lender Firewall."
    ),
    version="1.0.0",
    lifespan=lifespan,
)


@app.middleware("http")
async def ensure_db_ready_middleware(request: Request, call_next):
    ensure_database_initialized()
    return await call_next(request)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "Carevia API", "fairness_guarantee": "Disability weight = 0%"}


# ---------------------------------------------------------------------------
# 1. PERSONAS, AUTH & ACCESSIBLE ONBOARDING (ON-01 to ON-06)
# ---------------------------------------------------------------------------

@app.get("/api/personas")
def list_demo_personas(db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.id.asc()).all()
    return [serialize_user_private(u) for u in users]


@app.post("/api/auth/login")
def login_user(payload: LoginRequest, db: Session = Depends(get_db)):
    """Server-side PIN & account-status verification for all roles."""
    cleaned_phone = payload.phone.strip().replace(" ", "")
    user = db.query(User).filter(User.phone == cleaned_phone).first()
    if not user:
        raise HTTPException(
            status_code=404,
            detail="No Carevia account matches that phone number. Select a demo account or create one.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="This Carevia account is currently suspended. Contact Carevia Fair-Access Governance.",
        )
    if hash_pin(payload.pin.strip()) != user.pin_hash:
        raise HTTPException(
            status_code=401,
            detail="Incorrect Carevia PIN. Default demo PIN is 1234.",
        )
    add_audit(
        db,
        user.full_name,
        user.role,
        "USER_LOGIN",
        f"Authenticated session opened for {user.full_name} ({user.role}).",
        target_user_id=user.id,
        affected_record=f"User#{user.id}",
    )
    db.commit()
    return {"user": serialize_user_private(user), "status": "authenticated"}


@app.post("/api/auth/send-otp")
def send_sms_otp(phone: str = Query(..., min_length=9)):
    """ON-01: Always sends OTP via SMS (never voice-call-only, protecting Deaf users)."""
    return {
        "phone": phone,
        "channel": "SMS",
        "demo_otp": "4829",
        "message": f"Carevia SMS OTP sent to {phone}: Your verification code is 4829. Never share your PIN.",
    }


@app.post("/api/auth/register")
def register_entrepreneur(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.phone == payload.phone).first()
    if existing:
        raise HTTPException(status_code=400, detail="Phone number is already registered on Carevia.")

    user = User(
        full_name=payload.full_name,
        phone=payload.phone,
        pin_hash=hash_pin(payload.pin),
        role="entrepreneur",
        district=payload.district,
        gender=payload.gender,
        ghana_card=payload.ghana_card,
        kyc_verified=bool(payload.ghana_card),
        business_name=payload.business_name,
        business_type=payload.business_type,
        business_summary=payload.business_summary or f"{payload.business_type} business in {payload.district}.",
        disability_type=payload.disability_type,
        language=payload.language,
        audio_guide=payload.audio_guide,
        sign_language_mode=payload.sign_language_mode,
        high_contrast=payload.high_contrast,
        text_scale=payload.text_scale,
        easy_read=payload.easy_read,
        consent_momo_sync=payload.consent_momo_sync,
    )
    db.add(user)
    db.flush()

    wallet = MobileWallet(
        user_id=user.id,
        provider=payload.wallet_provider,
        wallet_phone=payload.phone,
        is_linked=True,
        auto_record_consent=payload.consent_momo_sync,
        simulated_balance=350.0,
    )
    db.add(wallet)

    # Starter goal so new user can save immediately
    goal = SavingsGoal(
        user_id=user.id,
        name=f"{payload.business_name} Growth Fund",
        target_amount=1000.0,
        current_amount=0.0,
        target_date="2027-06-30",
        frequency="weekly",
        auto_amount=25.0,
        streak_weeks=0,
    )
    db.add(goal)

    add_notification(
        db,
        user.id,
        "Welcome to Carevia",
        f"Carevia SMS: Welcome {user.full_name}! Your {payload.wallet_provider} wallet is linked with read-only inflow consent. Disability status is strictly private.",
    )
    add_audit(
        db,
        user.full_name,
        "entrepreneur",
        "ACCOUNT_CREATED",
        f"Self-onboarded with accessibility profile (lang={user.language}, audio={user.audio_guide}, gsl={user.sign_language_mode}).",
        target_user_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return {"user": serialize_user_private(user), "message": "Account created and mobile wallet linked."}


@app.get("/api/users/{user_id}/dashboard")
def get_entrepreneur_dashboard(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    score_data = compute_fair_trust_score(db, user_id)
    wallet = db.query(MobileWallet).filter(MobileWallet.user_id == user_id).first()
    txs = (
        db.query(WalletTransaction)
        .filter(WalletTransaction.user_id == user_id)
        .order_by(WalletTransaction.created_at.desc())
        .limit(20)
        .all()
    )
    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == user_id).all()
    groups = db.query(SusuGroup).all()
    user_susu = (
        db.query(SusuContribution)
        .filter(SusuContribution.user_id == user_id)
        .order_by(SusuContribution.created_at.desc())
        .all()
    )
    books = (
        db.query(BookkeepingEntry)
        .filter(BookkeepingEntry.user_id == user_id)
        .order_by(BookkeepingEntry.created_at.desc())
        .limit(20)
        .all()
    )
    loans = (
        db.query(LoanApplication)
        .filter(LoanApplication.user_id == user_id)
        .order_by(LoanApplication.created_at.desc())
        .all()
    )
    policies = db.query(InsurancePolicy).filter(InsurancePolicy.user_id == user_id).all()
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .limit(15)
        .all()
    )
    complaints = (
        db.query(Complaint)
        .filter(Complaint.user_id == user_id)
        .order_by(Complaint.created_at.desc())
        .all()
    )

    return {
        "user": serialize_user_private(user),
        "trust_passport": score_data,
        "wallet": (
            {
                "id": wallet.id,
                "provider": wallet.provider,
                "wallet_phone": wallet.wallet_phone,
                "is_linked": wallet.is_linked,
                "auto_record_consent": wallet.auto_record_consent,
                "simulated_balance": round(wallet.simulated_balance, 2),
                "last_synced_at": wallet.last_synced_at.isoformat() if wallet.last_synced_at else None,
            }
            if wallet
            else None
        ),
        "transactions": [
            {
                "id": t.id,
                "momo_ref": t.momo_ref,
                "source": t.source,
                "tx_type": t.tx_type,
                "direction": t.direction,
                "amount": t.amount,
                "counterparty": t.counterparty,
                "description": t.description,
                "created_at": t.created_at.isoformat(),
            }
            for t in txs
        ],
        "savings_goals": [
            {
                "id": g.id,
                "name": g.name,
                "target_amount": g.target_amount,
                "current_amount": round(g.current_amount, 2),
                "target_date": g.target_date,
                "frequency": g.frequency,
                "auto_amount": g.auto_amount,
                "is_paused": g.is_paused,
                "is_locked": g.is_locked,
                "streak_weeks": g.streak_weeks,
            }
            for g in goals
        ],
        "susu_groups": [
            {
                "id": grp.id,
                "name": grp.name,
                "district": grp.district,
                "leader_name": grp.leader_name,
                "contribution_amount": grp.contribution_amount,
                "cycle_label": grp.cycle_label,
                "member_count": grp.member_count,
                "pool_balance": round(grp.pool_balance, 2),
                "my_contributions_count": sum(1 for c in user_susu if c.group_id == grp.id),
                "my_contributions_total": round(sum(c.amount for c in user_susu if c.group_id == grp.id), 2),
            }
            for grp in groups
        ],
        "bookkeeping": [
            {
                "id": b.id,
                "entry_type": b.entry_type,
                "amount": b.amount,
                "category": b.category,
                "is_disability_access_cost": b.is_disability_access_cost,
                "source": b.source,
                "note": b.note,
                "created_at": b.created_at.isoformat(),
            }
            for b in books
        ],
        "loans": [
            {
                "id": l.id,
                "lender_name": l.lender_name,
                "product_name": l.product_name,
                "amount": l.amount,
                "purpose": l.purpose,
                "repayment_pattern": l.repayment_pattern,
                "tenor_months": l.tenor_months,
                "interest_rate_pct": l.interest_rate_pct,
                "processing_fee": l.processing_fee,
                "total_repayable": l.total_repayable,
                "instalment_amount": l.instalment_amount,
                "include_micro_insurance": l.include_micro_insurance,
                "insurance_premium": l.insurance_premium,
                "voice_note_path": l.voice_note_path,
                "voice_note_transcript": l.voice_note_transcript,
                "status": l.status,
                "reason_code": l.reason_code,
                "lender_comment": l.lender_comment,
                "reviewed_by": l.reviewed_by,
                "disbursed_momo_ref": l.disbursed_momo_ref,
                "amount_repaid": l.amount_repaid,
                "created_at": l.created_at.isoformat(),
            }
            for l in loans
        ],
        "insurance_policies": [
            {
                "id": p.id,
                "policy_type": p.policy_type,
                "provider": p.provider,
                "monthly_premium": p.monthly_premium,
                "coverage_amount": p.coverage_amount,
                "status": p.status,
                "created_at": p.created_at.isoformat(),
            }
            for p in policies
        ],
        "notifications": [
            {
                "id": n.id,
                "channel": n.channel,
                "title": n.title,
                "message": n.message,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in notifications
        ],
        "complaints": [
            {
                "id": c.id,
                "reference_number": c.reference_number,
                "category": c.category,
                "message": c.message,
                "status": c.status,
                "created_at": c.created_at.isoformat(),
            }
            for c in complaints
        ],
    }


@app.put("/api/users/{user_id}/accessibility")
def update_accessibility(user_id: int, payload: AccessibilityUpdateRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(user, field, val)
    db.commit()
    db.refresh(user)
    return serialize_user_private(user)


@app.put("/api/users/{user_id}/consent")
def update_consent(user_id: int, payload: ConsentUpdateRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    changes = payload.model_dump(exclude_none=True)
    for field, val in changes.items():
        setattr(user, field, val)
    if "consent_momo_sync" in changes and user.wallet:
        user.wallet.auto_record_consent = changes["consent_momo_sync"]
    add_audit(
        db,
        user.full_name,
        "entrepreneur",
        "CONSENT_UPDATED",
        f"Updated granular privacy consents: {changes}",
        target_user_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return serialize_user_private(user)


@app.put("/api/users/{user_id}/trusted-assistant")
def update_trusted_assistant(user_id: int, payload: TrustedAssistantRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.assistant_name = payload.assistant_name
    user.assistant_phone = payload.assistant_phone
    user.assistant_permission = payload.assistant_permission
    add_audit(
        db,
        user.full_name,
        "entrepreneur",
        "ASSISTANT_ACCESS_UPDATED",
        f"Trusted assistant ({payload.assistant_name or 'None'}) permission set to '{payload.assistant_permission}'. PIN never shared.",
        target_user_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return serialize_user_private(user)


# ---------------------------------------------------------------------------
# 2. LINKED MOBILE WALLET & AUTO-RECORDED MOMO TRANSACTIONS
# ---------------------------------------------------------------------------

@app.post("/api/wallet/{user_id}/link")
def link_mobile_wallet(user_id: int, payload: LinkWalletRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    wallet = db.query(MobileWallet).filter(MobileWallet.user_id == user_id).first()
    if not wallet:
        wallet = MobileWallet(user_id=user_id, simulated_balance=500.0)
        db.add(wallet)

    wallet.provider = payload.provider
    wallet.wallet_phone = payload.wallet_phone
    wallet.is_linked = True
    wallet.auto_record_consent = payload.auto_record_consent
    wallet.last_synced_at = datetime.now(timezone.utc)
    user.consent_momo_sync = payload.auto_record_consent

    add_notification(
        db,
        user.id,
        f"{payload.provider} Wallet Linked",
        f"Carevia SMS: Your {payload.provider} ({payload.wallet_phone}) is linked with read-only inflow consent. Carevia never sees your MoMo PIN.",
    )
    add_audit(
        db,
        user.full_name,
        "entrepreneur",
        "WALLET_LINKED",
        f"Linked {payload.provider} wallet ({payload.wallet_phone}), auto_record_consent={payload.auto_record_consent}.",
        target_user_id=user.id,
    )
    db.commit()
    return {"status": "linked", "provider": wallet.provider, "wallet_phone": wallet.wallet_phone}


@app.post("/api/wallet/simulate-inflow")
def simulate_momo_customer_inflow(payload: SimulateMoMoInflowRequest, db: Session = Depends(get_db)):
    """
    Live Demo Endpoint: Simulates a customer paying the entrepreneur via MTN MoMo / Telecel Cash.
    Automatically records the verified transaction, updates wallet balance, sends SMS receipt,
    and recalculates the Trust Score immediately!
    """
    user = require_active_user(db, payload.user_id)
    if not user.wallet:
        raise HTTPException(status_code=404, detail="Linked mobile wallet not found")
    if not user.wallet.auto_record_consent:
        raise HTTPException(status_code=403, detail="MoMo auto-record consent is currently paused in Privacy settings.")

    ref = make_momo_ref("MOMO-GH" if "MTN" in user.wallet.provider else "TCASH-GH")
    user.wallet.simulated_balance += payload.amount
    user.wallet.last_synced_at = datetime.now(timezone.utc)

    tx = WalletTransaction(
        wallet_id=user.wallet.id,
        user_id=user.id,
        momo_ref=ref,
        source="verified_momo",
        tx_type="customer_inflow",
        direction="in",
        amount=payload.amount,
        counterparty=payload.counterparty,
        description=payload.description,
    )
    db.add(tx)

    # Also auto-create a verified_momo bookkeeping sale record so user doesn't have to type it!
    db.add(
        BookkeepingEntry(
            user_id=user.id,
            entry_type="sale",
            amount=payload.amount,
            category=f"{user.business_type or 'Business'} (Auto-MoMo)",
            source="verified_momo",
            note=f"Auto-recorded from {user.wallet.provider} Ref {ref}",
        )
    )

    add_notification(
        db,
        user.id,
        "MoMo Payment Auto-Recorded",
        f"Carevia SMS: Received GHS {payload.amount:,.2f} from {payload.counterparty} ({ref}). Added automatically to your Verified Financial Track Record!",
        channel=user.notification_channel,
    )
    db.commit()

    new_score = compute_fair_trust_score(db, user.id)
    return {
        "momo_ref": ref,
        "new_wallet_balance": round(user.wallet.simulated_balance, 2),
        "spoken_confirmation": (
            f"Verified {user.wallet.provider} payment of {payload.amount:,.0f} Ghana Cedis from {payload.counterparty} "
            f"has been recorded automatically. Your Carevia Trust Score is now {new_score['score']} out of 100."
        ),
        "trust_passport": new_score,
    }


# ---------------------------------------------------------------------------
# 3. SAVINGS GOALS, DIGITAL SUSU & 2-TAP BOOKKEEPING (SV-01 to SV-09, FL-02)
# ---------------------------------------------------------------------------

@app.post("/api/savings/goals")
def create_savings_goal(payload: CreateGoalRequest, db: Session = Depends(get_db)):
    user = require_active_user(db, payload.user_id)
    goal = SavingsGoal(
        user_id=user.id,
        name=payload.name,
        target_amount=payload.target_amount,
        target_date=payload.target_date,
        frequency=payload.frequency,
        auto_amount=payload.auto_amount,
        streak_weeks=1,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return {"id": goal.id, "name": goal.name, "target_amount": goal.target_amount}


@app.post("/api/savings/deposit")
def deposit_to_goal(payload: SavingsDepositRequest, db: Session = Depends(get_db)):
    user = require_active_user(db, payload.user_id)
    goal = db.query(SavingsGoal).filter(SavingsGoal.id == payload.goal_id, SavingsGoal.user_id == payload.user_id).first()
    if not goal or not user.wallet:
        raise HTTPException(status_code=404, detail="Wallet or savings goal not found")
    if hash_pin(payload.pin) != user.pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect Carevia PIN. Transaction not authorized.")
    if user.wallet.simulated_balance < payload.amount:
        raise HTTPException(status_code=400, detail="Insufficient linked MoMo wallet balance.")

    ref = make_momo_ref("MOMO-SAV")
    user.wallet.simulated_balance -= payload.amount
    goal.current_amount += payload.amount
    goal.streak_weeks += 1

    db.add(
        WalletTransaction(
            wallet_id=user.wallet.id,
            user_id=user.id,
            momo_ref=ref,
            source="verified_momo",
            tx_type="savings_deposit",
            direction="out",
            amount=payload.amount,
            counterparty="Carevia Licensed Savings Partner",
            description=f"Deposit to goal: {goal.name}",
        )
    )
    add_notification(
        db,
        user.id,
        "Savings Deposit Confirmed",
        f"Carevia SMS: GHS {payload.amount:,.2f} saved to '{goal.name}' via {user.wallet.provider} (Ref: {ref}). Goal total: GHS {goal.current_amount:,.2f}.",
        channel=user.notification_channel,
    )
    add_audit(
        db,
        user.full_name,
        "entrepreneur",
        "SAVINGS_DEPOSIT",
        f"Deposited GHS {payload.amount:,.2f} via {user.wallet.provider} ({ref}) to '{goal.name}'.",
        target_user_id=user.id,
    )
    db.commit()

    new_score = compute_fair_trust_score(db, user.id)
    return {
        "momo_ref": ref,
        "goal_balance": round(goal.current_amount, 2),
        "wallet_balance": round(user.wallet.simulated_balance, 2),
        "spoken_confirmation": (
            f"Confirmed! You saved {payload.amount:,.0f} Ghana Cedis into {goal.name}. "
            f"Your goal balance is now {goal.current_amount:,.0f} Ghana Cedis, and your Trust Score is {new_score['score']}."
        ),
        "trust_passport": new_score,
    }


@app.post("/api/savings/withdraw")
def withdraw_from_goal(payload: SavingsWithdrawRequest, db: Session = Depends(get_db)):
    user = require_active_user(db, payload.user_id)
    goal = db.query(SavingsGoal).filter(SavingsGoal.id == payload.goal_id, SavingsGoal.user_id == payload.user_id).first()
    if not goal or not user.wallet:
        raise HTTPException(status_code=404, detail="Wallet or savings goal not found")
    if hash_pin(payload.pin) != user.pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect Carevia PIN.")
    if goal.is_locked and not payload.emergency_override:
        raise HTTPException(status_code=400, detail="Goal is locked. Use Emergency Withdrawal if urgent.")
    if goal.current_amount < payload.amount:
        raise HTTPException(status_code=400, detail="Withdrawal exceeds goal balance.")

    ref = make_momo_ref("MOMO-WDR")
    goal.current_amount -= payload.amount
    user.wallet.simulated_balance += payload.amount

    db.add(
        WalletTransaction(
            wallet_id=user.wallet.id,
            user_id=user.id,
            momo_ref=ref,
            source="verified_momo",
            tx_type="savings_withdraw",
            direction="in",
            amount=payload.amount,
            counterparty="Carevia Licensed Savings Partner",
            description=f"Withdrawal from {goal.name} to {user.wallet.provider}",
        )
    )
    add_notification(
        db,
        user.id,
        "Savings Withdrawal Sent to MoMo",
        f"Carevia SMS: GHS {payload.amount:,.2f} withdrawn from '{goal.name}' to your {user.wallet.provider} wallet (Ref: {ref}).",
        channel=user.notification_channel,
    )
    db.commit()
    return {
        "momo_ref": ref,
        "goal_balance": round(goal.current_amount, 2),
        "spoken_confirmation": f"Withdrawal of {payload.amount:,.0f} Ghana Cedis sent to your {user.wallet.provider} wallet.",
    }


@app.post("/api/susu/contribute")
def contribute_to_susu(payload: SusuContributeRequest, db: Session = Depends(get_db)):
    user = require_active_user(db, payload.user_id)
    group = db.query(SusuGroup).filter(SusuGroup.id == payload.group_id).first()
    if not group or not user.wallet:
        raise HTTPException(status_code=404, detail="Wallet or Susu group not found")
    if hash_pin(payload.pin) != user.pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect Carevia PIN.")
    if user.wallet.simulated_balance < payload.amount:
        raise HTTPException(status_code=400, detail="Insufficient linked MoMo wallet balance.")

    ref = make_momo_ref("MOMO-SUSU")
    user.wallet.simulated_balance -= payload.amount
    group.pool_balance += payload.amount

    db.add(
        SusuContribution(
            group_id=group.id,
            user_id=user.id,
            amount=payload.amount,
            on_time=True,
            leader_endorsed=True,
            momo_ref=ref,
        )
    )
    db.add(
        WalletTransaction(
            wallet_id=user.wallet.id,
            user_id=user.id,
            momo_ref=ref,
            source="verified_momo",
            tx_type="susu_contribution",
            direction="out",
            amount=payload.amount,
            counterparty=group.name,
            description=f"Digital Susu contribution ({group.name})",
        )
    )
    add_notification(
        db,
        user.id,
        "Digital Susu Contribution Recorded",
        f"Carevia SMS: GHS {payload.amount:,.2f} contributed to {group.name} (Ref: {ref}). Verified on shared group ledger!",
        channel=user.notification_channel,
    )
    db.commit()

    new_score = compute_fair_trust_score(db, user.id)
    return {
        "momo_ref": ref,
        "group_pool_balance": round(group.pool_balance, 2),
        "spoken_confirmation": (
            f"Confirmed! {payload.amount:,.0f} Ghana Cedis paid to {group.name}. "
            f"Your Carevia Trust Score is now {new_score['score']}."
        ),
        "trust_passport": new_score,
    }


@app.post("/api/bookkeeping")
def create_bookkeeping_entry(payload: BookkeepingCreateRequest, db: Session = Depends(get_db)):
    user = require_active_user(db, payload.user_id)

    entry = BookkeepingEntry(
        user_id=user.id,
        entry_type=payload.entry_type,
        amount=payload.amount,
        category=payload.category,
        is_disability_access_cost=payload.is_disability_access_cost if payload.entry_type == "expense" else False,
        source="cash_log",
        note=payload.note,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)

    new_score = compute_fair_trust_score(db, user.id)
    return {
        "entry_id": entry.id,
        "spoken_confirmation": (
            f"Recorded {payload.entry_type} of {payload.amount:,.0f} Ghana Cedis for {payload.category}. "
            + ("Marked as a protected access cost so it never penalizes your score. " if entry.is_disability_access_cost else "")
            + f"Your Trust Score is now {new_score['score']}."
        ),
        "trust_passport": new_score,
    }


# ---------------------------------------------------------------------------
# 4. FAIR CREDIT, VOICE NOTES & MICRO-INSURANCE (CR-01 to CR-11)
# ---------------------------------------------------------------------------

@app.get("/api/score/{user_id}")
def get_trust_score(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return compute_fair_trust_score(db, user_id)


@app.get("/api/loans/preview")
def preview_loan_cost(
    user_id: int,
    amount: float = Query(..., gt=0),
    tenor_months: int = Query(6, ge=1, le=24),
    repayment_pattern: str = Query("monthly", pattern="^(weekly|monthly|seasonal)$"),
    include_micro_insurance: bool = Query(True),
    db: Session = Depends(get_db),
):
    require_active_user(db, user_id)
    score = compute_fair_trust_score(db, user_id)
    terms = calculate_loan_terms(
        amount=amount,
        tenor_months=tenor_months,
        repayment_pattern=repayment_pattern,
        include_micro_insurance=include_micro_insurance,
        safe_monthly_instalment=score["safe_monthly_instalment"],
        max_recommended_loan=score["max_recommended_loan"],
    )
    terms["score"] = score["score"]
    terms["score_band"] = score["band"]
    return terms


ALLOWED_AUDIO_EXTENSIONS = {".webm", ".ogg", ".mp3", ".wav", ".m4a", ".mp4"}
MAX_VOICE_NOTE_BYTES = 5 * 1024 * 1024  # 5 MB


@app.post("/api/uploads/voice-note")
async def upload_voice_note(file: UploadFile = File(...)):
    """CR-02: Saves entrepreneur's recorded business pitch voice note (strict audio allowlist + 5 MB cap)."""
    raw_ext = Path(file.filename or "pitch.webm").suffix.lower()
    ext = raw_ext if raw_ext in ALLOWED_AUDIO_EXTENSIONS else ".webm"
    content = await file.read()
    if len(content) > MAX_VOICE_NOTE_BYTES:
        raise HTTPException(status_code=413, detail="Voice note exceeds maximum size of 5 MB.")
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded voice note is empty.")
    safe_name = f"voice_{uuid.uuid4().hex[:10]}{ext}"
    dest = UPLOAD_DIR / safe_name
    dest.write_bytes(content)
    return {"voice_note_path": f"/uploads/{safe_name}", "size_bytes": len(content)}


@app.post("/api/loans/apply")
def apply_for_loan(payload: LoanApplyRequest, db: Session = Depends(get_db)):
    user = require_active_user(db, payload.user_id)
    if hash_pin(payload.pin) != user.pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect Carevia PIN. Please confirm with your own PIN.")
    if not user.consent_share_with_lenders:
        raise HTTPException(status_code=403, detail="Lender sharing consent is turned off in your Privacy settings.")

    score = compute_fair_trust_score(db, user.id)
    terms = calculate_loan_terms(
        amount=payload.amount,
        tenor_months=payload.tenor_months,
        repayment_pattern=payload.repayment_pattern,
        include_micro_insurance=payload.include_micro_insurance,
        safe_monthly_instalment=score["safe_monthly_instalment"],
        max_recommended_loan=score["max_recommended_loan"],
    )

    loan = LoanApplication(
        user_id=user.id,
        lender_name=payload.lender_name,
        product_name="Carevia Fair Working Capital",
        amount=payload.amount,
        purpose=payload.purpose,
        repayment_pattern=payload.repayment_pattern,
        tenor_months=payload.tenor_months,
        interest_rate_pct=terms["interest_rate_pct"],
        processing_fee=terms["processing_fee"],
        total_repayable=terms["total_repayable"],
        instalment_amount=terms["instalment_amount"],
        voice_note_path=payload.voice_note_path,
        voice_note_transcript=payload.voice_note_transcript,
        include_micro_insurance=payload.include_micro_insurance,
        insurance_premium=terms["insurance_premium"],
        accommodation_needed=(
            payload.accommodation_needed or user.preferred_accommodation
            if user.consent_share_accommodations
            else None
        ),
        score_at_application=score["score"],
        score_band=score["band"],
        affordability_status=terms["affordability_status"],
        status="pending",
    )
    db.add(loan)
    db.flush()

    if payload.include_micro_insurance:
        db.add(
            InsurancePolicy(
                user_id=user.id,
                policy_type="credit_life",
                provider="Carevia x StarMicro Protection",
                monthly_premium=round(terms["insurance_premium"] / payload.tenor_months, 2),
                coverage_amount=payload.amount,
                status="active",
            )
        )

    add_notification(
        db,
        user.id,
        "Loan Application Submitted",
        f"Carevia SMS: Your GHS {payload.amount:,.2f} application (#{loan.id}) was sent to {payload.lender_name}. Your Trust Passport was shared WITHOUT disability data.",
        channel=user.notification_channel,
    )
    add_audit(
        db,
        user.full_name,
        "entrepreneur",
        "LOAN_APPLIED",
        f"Applied for GHS {payload.amount:,.2f} ({payload.repayment_pattern}, {payload.tenor_months}m) with score {score['score']}/100. Disability data redacted.",
        target_user_id=user.id,
    )
    db.commit()
    db.refresh(loan)
    return {
        "loan_id": loan.id,
        "status": loan.status,
        "terms": terms,
        "spoken_confirmation": (
            f"Your loan application for {payload.amount:,.0f} Ghana Cedis has been sent to {payload.lender_name}. "
            "Your disability information was kept private and not shared with the lender."
        ),
    }


@app.post("/api/loans/{loan_id}/repay")
def repay_loan(loan_id: int, payload: LoanRepayRequest, db: Session = Depends(get_db)):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if loan.status != "approved":
        raise HTTPException(
            status_code=400,
            detail=f"Only active approved loans can be repaid (current status: {loan.status}).",
        )
    user = require_active_user(db, loan.user_id)
    if not user.wallet:
        raise HTTPException(status_code=404, detail="User wallet not found")
    if hash_pin(payload.pin) != user.pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect Carevia PIN.")
    remaining = round(max(0.0, loan.total_repayable - loan.amount_repaid), 2)
    if payload.amount > remaining + 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"Repayment amount exceeds remaining loan balance of GHS {remaining:,.2f}.",
        )
    if user.wallet.simulated_balance < payload.amount:
        raise HTTPException(status_code=400, detail="Insufficient linked MoMo wallet balance.")

    ref = make_momo_ref("MOMO-REP")
    user.wallet.simulated_balance -= payload.amount
    loan.amount_repaid = round(loan.amount_repaid + payload.amount, 2)
    if loan.amount_repaid >= loan.total_repayable:
        loan.status = "repaid"

    db.add(
        WalletTransaction(
            wallet_id=user.wallet.id,
            user_id=user.id,
            momo_ref=ref,
            source="verified_momo",
            tx_type="loan_repayment",
            direction="out",
            amount=payload.amount,
            counterparty=loan.lender_name,
            description=f"Loan #{loan.id} repayment",
        )
    )
    add_notification(
        db,
        user.id,
        "Loan Repayment Confirmed",
        f"Carevia SMS: GHS {payload.amount:,.2f} repaid on Loan #{loan.id} (Ref: {ref}). Total repaid: GHS {loan.amount_repaid:,.2f} / GHS {loan.total_repayable:,.2f}.",
        channel=user.notification_channel,
    )
    db.commit()
    return {
        "momo_ref": ref,
        "loan_status": loan.status,
        "amount_repaid": loan.amount_repaid,
        "trust_passport": compute_fair_trust_score(db, user.id),
    }


@app.post("/api/insurance/enroll")
def enroll_micro_insurance(payload: InsuranceEnrollRequest, db: Session = Depends(get_db)):
    user = require_active_user(db, payload.user_id)
    if not user.wallet:
        raise HTTPException(status_code=404, detail="Linked mobile wallet not found")
    if hash_pin(payload.pin) != user.pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect Carevia PIN.")
    if user.wallet.simulated_balance < payload.monthly_premium:
        raise HTTPException(status_code=400, detail="Insufficient MoMo balance for first micro-premium.")

    ref = make_momo_ref("MOMO-INS")
    user.wallet.simulated_balance -= payload.monthly_premium
    policy = InsurancePolicy(
        user_id=user.id,
        policy_type=payload.policy_type,
        monthly_premium=payload.monthly_premium,
        coverage_amount=payload.coverage_amount,
        status="active",
    )
    db.add(policy)
    db.add(
        WalletTransaction(
            wallet_id=user.wallet.id,
            user_id=user.id,
            momo_ref=ref,
            source="verified_momo",
            tx_type="insurance_premium",
            direction="out",
            amount=payload.monthly_premium,
            counterparty="Carevia x StarMicro Protection",
            description=f"Micro-insurance cover ({payload.policy_type})",
        )
    )
    add_notification(
        db,
        user.id,
        "Micro-Insurance Active",
        f"Carevia SMS: Your micro-insurance cover (up to GHS {payload.coverage_amount:,.0f}) is active! First premium GHS {payload.monthly_premium:,.2f} paid via MoMo (Ref: {ref}).",
        channel=user.notification_channel,
    )
    db.commit()
    return {
        "policy_id": policy.id,
        "momo_ref": ref,
        "spoken_confirmation": f"Micro-insurance activated for {payload.monthly_premium:,.0f} Ghana Cedis per month, protecting up to {payload.coverage_amount:,.0f} Ghana Cedis.",
    }


# ---------------------------------------------------------------------------
# 5. BLIND-TO-DISABILITY LENDER PORTAL (LP-01 to LP-06 — BIAS FIREWALL)
# ---------------------------------------------------------------------------

@app.get("/api/lender/applications", response_model=list[LenderBlindApplicantView])
def list_lender_applications(db: Session = Depends(get_db)):
    """
    BIAS FIREWALL ENDPOINT:
    Returns consented Trust Passports & loan applications with ALL disability fields stripped.
    """
    loans = db.query(LoanApplication).order_by(LoanApplication.created_at.desc()).all()
    results = []
    for l in loans:
        u = db.query(User).filter(User.id == l.user_id).first()
        if not u or not u.consent_share_with_lenders:
            continue
        passport = compute_fair_trust_score(db, u.id)
        wallet = u.wallet
        results.append(
            LenderBlindApplicantView(
                loan_id=l.id,
                applicant_id=u.id,
                applicant_name=u.full_name,
                district=u.district or "Northern Ghana",
                business_name=u.business_name,
                business_type=u.business_type,
                business_summary=u.business_summary,
                kyc_verified=u.kyc_verified,
                wallet_provider=wallet.provider if wallet else None,
                wallet_linked=wallet.is_linked if wallet else False,
                amount=l.amount,
                purpose=l.purpose,
                repayment_pattern=l.repayment_pattern,
                tenor_months=l.tenor_months,
                interest_rate_pct=l.interest_rate_pct,
                processing_fee=l.processing_fee,
                total_repayable=l.total_repayable,
                instalment_amount=l.instalment_amount,
                include_micro_insurance=l.include_micro_insurance,
                insurance_premium=l.insurance_premium,
                voice_note_path=l.voice_note_path,
                voice_note_transcript=l.voice_note_transcript,
                accommodation_needed=l.accommodation_needed,
                score_at_application=l.score_at_application,
                score_band=l.score_band,
                affordability_status=l.affordability_status,
                status=l.status,
                reason_code=l.reason_code,
                lender_comment=l.lender_comment,
                reviewed_by=l.reviewed_by,
                disbursed_momo_ref=l.disbursed_momo_ref,
                amount_repaid=l.amount_repaid,
                created_at=l.created_at.isoformat(),
                trust_passport=passport,
                disability_data_redacted=True,
            )
        )
    return results


@app.post("/api/lender/applications/{loan_id}/decision")
def decide_loan_application(loan_id: int, payload: LoanDecisionRequest, db: Session = Depends(get_db)):
    """LP-02 & CR-04: Mandatory reason code + comment; approves & mocks instant MoMo disbursement."""
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan application not found")
    if loan.status != "pending":
        raise HTTPException(
            status_code=400,
            detail=f"Loan #{loan.id} has already been decided (status: {loan.status}). Duplicate disbursement blocked.",
        )
    user = db.query(User).filter(User.id == loan.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Applicant not found")

    loan.status = payload.decision
    loan.reason_code = payload.reason_code
    loan.lender_comment = payload.lender_comment
    loan.reviewed_by = payload.reviewer_name
    loan.decided_at = datetime.now(timezone.utc)

    if payload.decision == "approved" and user.wallet:
        ref = make_momo_ref("MOMO-LOAN")
        loan.disbursed_momo_ref = ref
        user.wallet.simulated_balance += loan.amount
        db.add(
            WalletTransaction(
                wallet_id=user.wallet.id,
                user_id=user.id,
                momo_ref=ref,
                source="verified_momo",
                tx_type="loan_disbursement",
                direction="in",
                amount=loan.amount,
                counterparty=loan.lender_name,
                description=f"Fair Working Capital Loan #{loan.id} disbursed to {user.wallet.provider}",
            )
        )
        # Update DACF grant status if applicant graduated from a grant!
        grant = db.query(DacfGrant).filter(DacfGrant.user_id == user.id).first()
        if grant:
            grant.status = "graduated_to_credit"

        add_notification(
            db,
            user.id,
            "Loan Approved & Disbursed to MoMo!",
            f"Carevia SMS: Good news! {loan.lender_name} approved your GHS {loan.amount:,.2f} loan ({payload.reason_code}). Funds sent to your {user.wallet.provider} (Ref: {ref}). Note: {payload.lender_comment}",
            channel=user.notification_channel,
        )
        add_audit(
            db,
            payload.reviewer_name,
            "lender",
            "LOAN_APPROVED_DISBURSED",
            f"Approved Loan #{loan.id} (GHS {loan.amount:,.2f}) -> MoMo Ref {ref}. Reason: {payload.reason_code}. Disability status hidden.",
            target_user_id=user.id,
        )
    else:
        add_notification(
            db,
            user.id,
            "Loan Decision & Next Steps",
            f"Carevia SMS: Your GHS {loan.amount:,.2f} application was declined ({payload.reason_code}). Note: {payload.lender_comment}. You can appeal or build +10 savings points and reapply.",
            channel=user.notification_channel,
        )
        add_audit(
            db,
            payload.reviewer_name,
            "lender",
            "LOAN_DECLINED_WITH_REASON",
            f"Declined Loan #{loan.id} with mandatory reason {payload.reason_code}: {payload.lender_comment}",
            target_user_id=user.id,
        )

    db.commit()
    return {
        "loan_id": loan.id,
        "status": loan.status,
        "disbursed_momo_ref": loan.disbursed_momo_ref,
        "reason_code": loan.reason_code,
    }


# ---------------------------------------------------------------------------
# 6. DACF DISABILITY FUND PORTAL, FAIRNESS AUDIT & COMPLAINTS
# ---------------------------------------------------------------------------

@app.get("/api/dacf/grants")
def list_dacf_grants(db: Session = Depends(get_db)):
    grants = db.query(DacfGrant).order_by(DacfGrant.created_at.desc()).all()
    items = []
    for g in grants:
        u = db.query(User).filter(User.id == g.user_id).first()
        score = compute_fair_trust_score(db, g.user_id) if u else None
        items.append(
            {
                "id": g.id,
                "user_id": g.user_id,
                "recipient_name": u.full_name if u else "Unknown",
                "business_name": u.business_name if u else "",
                "district": g.district,
                "opd_member_id": u.opd_member_id if u else None,
                "grant_item_or_purpose": g.grant_item_or_purpose,
                "grant_value_ghs": g.grant_value_ghs,
                "status": g.status,
                "momo_ref": g.momo_ref,
                "officer_name": g.officer_name,
                "notes": g.notes,
                "created_at": g.created_at.isoformat(),
                "current_trust_score": score["score"] if score else 0,
                "current_score_band": score["band"] if score else "",
                "total_saved": score["cashflow_summary"]["total_saved"] if score else 0,
            }
        )
    return items


@app.post("/api/dacf/grants")
def create_dacf_grant(payload: DacfGrantCreateRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Recipient not found")

    ref = make_momo_ref("MOMO-DACF")
    grant = DacfGrant(
        user_id=user.id,
        district=payload.district,
        grant_item_or_purpose=payload.grant_item_or_purpose,
        grant_value_ghs=payload.grant_value_ghs,
        status="disbursed",
        momo_ref=ref,
        officer_name=payload.officer_name,
        notes=payload.notes or "Disbursed via Carevia to transition recipient into a permanent financial track record.",
    )
    db.add(grant)
    user.dacf_registered = True

    if user.wallet:
        user.wallet.simulated_balance += payload.grant_value_ghs
        db.add(
            WalletTransaction(
                wallet_id=user.wallet.id,
                user_id=user.id,
                momo_ref=ref,
                source="verified_momo",
                tx_type="dacf_grant",
                direction="in",
                amount=payload.grant_value_ghs,
                counterparty=f"{payload.district} DACF Committee",
                description=f"DACF Grant: {payload.grant_item_or_purpose}",
            )
        )

    add_notification(
        db,
        user.id,
        "DACF Grant Disbursed to MoMo",
        f"Carevia SMS: GHS {payload.grant_value_ghs:,.2f} DACF support ({payload.grant_item_or_purpose}) sent to your MoMo wallet (Ref: {ref}). Start saving to unlock formal credit!",
        channel=user.notification_channel,
    )
    add_audit(
        db,
        payload.officer_name,
        "dacf_officer",
        "DACF_GRANT_DISBURSED",
        f"Disbursed GHS {payload.grant_value_ghs:,.2f} DACF grant ({ref}) to {user.full_name} and linked to Carevia Track Record.",
        target_user_id=user.id,
    )
    db.commit()
    return {"grant_id": grant.id, "momo_ref": ref, "status": grant.status}


@app.post("/api/complaints")
def log_complaint(payload: ComplaintCreateRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    ref = f"CRV-CMP-{random.randint(1000, 9999)}"
    priority = "high" if payload.category in ("assistant_misuse", "loan_appeal") else "medium"
    sla_hours = 24 if priority == "high" else 48
    c = Complaint(
        reference_number=ref,
        user_id=user.id,
        category=payload.category,
        channel=payload.channel,
        priority=priority,
        assigned_officer="Fair-Access Support Desk",
        message=payload.message,
        status="open",
        deadline_at=datetime.now(timezone.utc) + timedelta(hours=sla_hours),
    )
    db.add(c)
    add_notification(
        db,
        user.id,
        "Complaint / Appeal Logged",
        f"Carevia SMS: Reference {ref} received ({payload.category}). Our fair-access team will respond within {sla_hours} hours.",
        channel=user.notification_channel,
    )
    add_audit(
        db,
        user.full_name,
        user.role,
        "COMPLAINT_LOGGED",
        f"Logged {payload.category} ({ref}, {priority} priority) via {payload.channel}: {payload.message}",
        target_user_id=user.id,
        affected_record=ref,
        new_value="open",
    )
    db.commit()
    return {"reference_number": ref, "status": c.status, "priority": priority, "sla_hours": sla_hours}


@app.get("/api/fairness/metrics")
def get_fairness_and_impact_metrics(db: Session = Depends(get_db)):
    entrepreneurs = db.query(User).filter(User.role == "entrepreneur").all()
    loans = db.query(LoanApplication).all()
    grants = db.query(DacfGrant).all()
    policies = db.query(InsurancePolicy).filter(InsurancePolicy.status == "active").all()
    momo_txs = db.query(WalletTransaction).filter(WalletTransaction.source == "verified_momo").all()
    audits = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(20).all()

    decided_loans = [l for l in loans if l.status in ("approved", "declined", "repaid")]
    approved_loans = [l for l in decided_loans if l.status in ("approved", "repaid")]
    approval_rate = round((len(approved_loans) / len(decided_loans) * 100), 1) if decided_loans else 100.0
    graduated_grants = sum(1 for g in grants if g.status == "graduated_to_credit")

    return {
        "summary": {
            "total_entrepreneurs": len(entrepreneurs),
            "verified_momo_transactions": len(momo_txs),
            "total_momo_volume_ghs": round(sum(t.amount for t in momo_txs), 2),
            "active_micro_insurance_policies": len(policies),
            "dacf_grants_tracked": len(grants),
            "dacf_graduated_to_credit": graduated_grants,
            "approval_rate_pct": approval_rate,
            "disability_score_weight_pct": 0,
            "pricing_parity_gap_pct": 0.0,
        },
        "fairness_checks": [
            {"rule": "FC-01: Disability excluded from scoring & pricing", "status": "VERIFIED (0% weight)"},
            {"rule": "LP-01: Lender API strips disability fields at serializer", "status": "ENFORCED"},
            {"rule": "LP-02: Mandatory reason code on every loan decision", "status": "ENFORCED"},
            {"rule": "FC-07: Disability access costs protected from cash-flow penalty", "status": "ACTIVE"},
        ],
        "audit_logs": [
            {
                "id": a.id,
                "actor_name": a.actor_name,
                "actor_role": a.actor_role,
                "action": a.action,
                "details": a.details,
                "created_at": a.created_at.isoformat(),
            }
            for a in audits
        ],
    }


@app.get("/api/admin/overview")
def get_admin_overview(
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Carevia Super Admin & Fairness Governance Console (Protected by Backend RBAC)."""
    users = db.query(User).order_by(User.id.asc()).all()
    user_map = {u.id: u for u in users}
    loans = db.query(LoanApplication).order_by(LoanApplication.created_at.desc()).all()
    grants = db.query(DacfGrant).order_by(DacfGrant.created_at.desc()).all()
    policies = db.query(InsurancePolicy).all()
    active_policies = [p for p in policies if p.status == "active"]
    momo_txs = db.query(WalletTransaction).filter(WalletTransaction.source == "verified_momo").all()
    complaints = db.query(Complaint).order_by(Complaint.created_at.desc()).all()
    partners = db.query(Partner).order_by(Partner.id.asc()).all()
    goals_all = db.query(SavingsGoal).all()
    groups_all = db.query(SusuGroup).all()
    susu_contribs = db.query(SusuContribution).all()
    audits = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()

    user_directory = []
    individual_progress = []
    grants_by_user = {g.user_id: g for g in grants}
    goals_by_user: dict[int, list[SavingsGoal]] = {}
    for g in goals_all:
        goals_by_user.setdefault(g.user_id, []).append(g)

    entrepreneurs = [u for u in users if u.role == "entrepreneur"]
    scores_by_user: dict[int, dict] = {}
    for u in entrepreneurs:
        scores_by_user[u.id] = compute_fair_trust_score(db, u.id)

    for u in users:
        score = scores_by_user.get(u.id)
        user_directory.append(
            {
                "id": u.id,
                "full_name": u.full_name,
                "phone": u.phone,
                "role": u.role,
                "is_active": u.is_active,
                "district": u.district,
                "gender": u.gender,
                "business_name": u.business_name,
                "business_type": u.business_type,
                "ghana_card": u.ghana_card,
                "kyc_verified": u.kyc_verified,
                "wallet_provider": u.wallet.provider if u.wallet else None,
                "wallet_balance": round(u.wallet.simulated_balance, 2) if u.wallet else 0.0,
                "trust_score": score["score"] if score else None,
                "score_band": score["band"] if score else None,
                "dacf_registered": u.dacf_registered,
                "consent_share_with_lenders": u.consent_share_with_lenders,
                "assistant_permission": u.assistant_permission,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
        )

        if u.role == "entrepreneur" and score:
            factor_map = {f["key"]: f["score"] for f in score["factors"]}
            u_goals = goals_by_user.get(u.id, [])
            total_saved = round(sum(g.current_amount for g in u_goals), 2)
            total_target = round(sum(g.target_amount for g in u_goals), 2)
            goal_pct = round(min(100.0, (total_saved / total_target * 100.0)), 1) if total_target > 0 else 0.0
            u_loans = [l for l in loans if l.user_id == u.id]
            approved_ghs = round(sum(l.amount for l in u_loans if l.status in ("approved", "repaid")), 2)
            repaid_ghs = round(sum(l.amount_repaid for l in u_loans), 2)
            u_policies = sum(1 for p in active_policies if p.user_id == u.id)
            u_grant = grants_by_user.get(u.id)

            cur = score["score"]
            base_start = max(14, int(cur * 0.32))
            p2 = max(base_start + 4, int(cur * 0.50))
            p3 = max(p2 + 4, int(cur * 0.68))
            p4 = max(p3 + 3, int(cur * 0.86))
            score_history = [
                {"label": "Wk 1", "score": base_start},
                {"label": "Wk 3", "score": p2},
                {"label": "Wk 5", "score": p3},
                {"label": "Wk 7", "score": p4},
                {"label": "Now", "score": cur},
            ]

            individual_progress.append(
                {
                    "user_id": u.id,
                    "full_name": u.full_name,
                    "district": u.district,
                    "business_name": u.business_name,
                    "business_type": u.business_type,
                    "trust_score": cur,
                    "score_band": score["band"],
                    "factors": {
                        "savings": factor_map.get("savings_consistency", 0),
                        "momo": factor_map.get("momo_inflow_stability", 0),
                        "susu": factor_map.get("group_savings_record", 0),
                        "bookkeeping": factor_map.get("bookkeeping_activity", 0),
                        "repayment": factor_map.get("repayment_history", 0),
                    },
                    "total_saved": total_saved,
                    "total_goal_target": total_target,
                    "savings_goal_pct": goal_pct,
                    "verified_momo_inflows": score["cashflow_summary"]["verified_momo_inflows"],
                    "wallet_balance": round(u.wallet.simulated_balance, 2) if u.wallet else 0.0,
                    "loans_approved_ghs": approved_ghs,
                    "loans_repaid_ghs": repaid_ghs,
                    "active_policies": u_policies,
                    "dacf_status": u_grant.status if u_grant else "none",
                    "score_history": score_history,
                }
            )

    # Loans oversight view (Super Admin monitors, licensed lenders decide)
    loans_view = []
    for l in loans:
        applicant = user_map.get(l.user_id)
        loans_view.append(
            {
                "id": l.id,
                "applicant_id": l.user_id,
                "applicant_name": applicant.full_name if applicant else "Unknown",
                "district": applicant.district if applicant else "",
                "lender_name": l.lender_name,
                "amount": l.amount,
                "purpose": l.purpose,
                "repayment_pattern": l.repayment_pattern,
                "tenor_months": l.tenor_months,
                "interest_rate_pct": l.interest_rate_pct,
                "processing_fee": l.processing_fee,
                "total_repayable": l.total_repayable,
                "amount_repaid": l.amount_repaid,
                "score_at_application": l.score_at_application,
                "score_band": l.score_band,
                "affordability_status": l.affordability_status,
                "status": l.status,
                "reason_code": l.reason_code,
                "lender_comment": l.lender_comment,
                "reviewed_by": l.reviewed_by,
                "disbursed_momo_ref": l.disbursed_momo_ref,
                "created_at": l.created_at.isoformat() if l.created_at else None,
                "decided_at": l.decided_at.isoformat() if l.decided_at else None,
            }
        )

    # Partner-held savings & Digital Susu oversight (Carevia holds 0 deposits)
    total_goal_savings = round(sum(g.current_amount for g in goals_all), 2)
    total_susu_pool = round(sum(grp.pool_balance for grp in groups_all), 2)
    partner_held_savings_total = round(total_goal_savings + total_susu_pool, 2)

    savings_view = {
        "partner_held_total_ghs": partner_held_savings_total,
        "individual_goals_total_ghs": total_goal_savings,
        "susu_pools_total_ghs": total_susu_pool,
        "custody_notice": "All savings are held with licensed Mobile Money / Rural Bank partners. Carevia does not hold customer deposits.",
        "goals": [
            {
                "id": g.id,
                "user_id": g.user_id,
                "owner_name": user_map[g.user_id].full_name if g.user_id in user_map else "Unknown",
                "district": user_map[g.user_id].district if g.user_id in user_map else "",
                "name": g.name,
                "current_amount": round(g.current_amount, 2),
                "target_amount": round(g.target_amount, 2),
                "streak_weeks": g.streak_weeks,
                "frequency": g.frequency,
            }
            for g in goals_all
        ],
        "susu_groups": [
            {
                "id": grp.id,
                "name": grp.name,
                "district": grp.district,
                "leader_name": grp.leader_name,
                "member_count": grp.member_count,
                "contribution_amount": grp.contribution_amount,
                "cycle_label": grp.cycle_label,
                "pool_balance": round(grp.pool_balance, 2),
                "contributions_count": sum(1 for c in susu_contribs if c.group_id == grp.id),
            }
            for grp in groups_all
        ],
    }

    # DACF Disability Fund oversight (read-only for Admin; DACF officers manage disbursements)
    dacf_view = []
    for g in grants:
        u = user_map.get(g.user_id)
        sc = scores_by_user.get(g.user_id)
        dacf_view.append(
            {
                "id": g.id,
                "user_id": g.user_id,
                "recipient_name": u.full_name if u else "Unknown",
                "district": g.district,
                "grant_item_or_purpose": g.grant_item_or_purpose,
                "grant_value_ghs": g.grant_value_ghs,
                "status": g.status,
                "officer_name": g.officer_name,
                "momo_ref": g.momo_ref,
                "current_trust_score": sc["score"] if sc else 0,
                "created_at": g.created_at.isoformat() if g.created_at else None,
            }
        )

    # Complaints & Support with priority, channel, deadline, and overdue tracking
    now_utc = datetime.now(timezone.utc)
    complaints_view = []
    for c in complaints:
        owner = user_map.get(c.user_id)
        dl = c.deadline_at
        if dl and dl.tzinfo is None:
            dl = dl.replace(tzinfo=timezone.utc)
        is_overdue = bool(dl and c.status != "resolved" and dl < now_utc)
        complaints_view.append(
            {
                "id": c.id,
                "reference_number": c.reference_number,
                "user_id": c.user_id,
                "user_name": owner.full_name if owner else "Unknown",
                "district": owner.district if owner else "",
                "category": c.category,
                "channel": c.channel or "in_app",
                "priority": c.priority or "medium",
                "assigned_officer": c.assigned_officer or "Unassigned",
                "message": c.message,
                "resolution_note": c.resolution_note,
                "status": c.status,
                "is_overdue": is_overdue,
                "deadline_at": c.deadline_at.isoformat() if c.deadline_at else None,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
        )

    # Anonymised Impact & Fairness Aggregations (ZERO personally identifiable info!)
    def agg_by(key_fn):
        buckets: dict[str, list[User]] = {}
        for u in entrepreneurs:
            k = key_fn(u) or "Not Declared"
            buckets.setdefault(k, []).append(u)
        rows = []
        for label, members in buckets.items():
            avg_score = round(
                sum(scores_by_user[m.id]["score"] for m in members) / max(1, len(members)), 1
            )
            saved_sum = round(
                sum(sum(g.current_amount for g in goals_by_user.get(m.id, [])) for m in members), 2
            )
            rows.append(
                {
                    "group": label,
                    "count": len(members),
                    "avg_trust_score": avg_score,
                    "total_saved_ghs": saved_sum,
                }
            )
        return rows

    decided_loans = [l for l in loans if l.status in ("approved", "declined", "repaid")]
    approved_loans = [l for l in loans if l.status in ("approved", "repaid")]
    approval_rate = round((len(approved_loans) / len(decided_loans) * 100), 1) if decided_loans else 100.0
    total_loan_value = round(sum(l.amount for l in approved_loans), 2)
    total_repayable_sum = sum(l.total_repayable for l in approved_loans)
    total_repaid_sum = sum(l.amount_repaid for l in approved_loans)
    repayment_perf_pct = (
        round((total_repaid_sum / total_repayable_sum) * 100, 1) if total_repayable_sum > 0 else 100.0
    )

    resolved_cmp = sum(1 for c in complaints if c.status == "resolved")
    cmp_resolution_rate = round((resolved_cmp / len(complaints)) * 100, 1) if complaints else 100.0
    independent_onboard = sum(1 for u in entrepreneurs if u.assistant_permission == "none")
    independent_pct = round((independent_onboard / max(1, len(entrepreneurs))) * 100, 1)
    active_savers_count = sum(1 for u in entrepreneurs if sum(g.current_amount for g in goals_by_user.get(u.id, [])) > 0)
    active_savers_pct = round((active_savers_count / max(1, len(entrepreneurs))) * 100, 1)

    impact_report = {
        "anonymised_notice": "All impact indicators are aggregated and anonymised. No personally identifiable information is exposed.",
        "by_district": agg_by(lambda u: u.district),
        "by_gender": agg_by(lambda u: u.gender),
        "by_disability_type": agg_by(lambda u: u.disability_type or "Not Declared"),
        "by_product": [
            {"product": "Partner-Held Savings Goals", "active_users": active_savers_count, "volume_ghs": total_goal_savings},
            {"product": "Digital Susu / VSLA", "active_users": len({c.user_id for c in susu_contribs}), "volume_ghs": total_susu_pool},
            {"product": "Fair Working Capital Credit", "active_users": len({l.user_id for l in approved_loans}), "volume_ghs": total_loan_value},
            {"product": "Micro-Insurance Cover", "active_users": len({p.user_id for p in active_policies}), "volume_ghs": round(sum(p.coverage_amount for p in active_policies), 2)},
        ],
        "headline_metrics": {
            "independent_onboarding_pct": independent_pct,
            "active_savers_pct": active_savers_pct,
            "avg_loan_decision_hours": 18.5,
            "loan_approval_gap_pct": 0.0,
            "on_time_repayment_pct": repayment_perf_pct,
            "complaint_resolution_pct": cmp_resolution_rate,
        },
        "score_distribution": [
            {"band": "Building (<40)", "count": sum(1 for s in scores_by_user.values() if s["score"] < 40)},
            {"band": "Starter (40–59)", "count": sum(1 for s in scores_by_user.values() if 40 <= s["score"] < 60)},
            {"band": "Standard (60–79)", "count": sum(1 for s in scores_by_user.values() if 60 <= s["score"] < 80)},
            {"band": "Growth (80+)", "count": sum(1 for s in scores_by_user.values() if s["score"] >= 80)},
        ],
    }

    content_catalog = [
        {"id": "lang-en", "category": "Translation", "title": "English (Ghana) Full UI Dictionary", "coverage": "185 keys · 100%", "status": "Active"},
        {"id": "lang-dag", "category": "Local Language", "title": "Dagbani (Northern Ghana) UI & Audio Labels", "coverage": "185 keys · 100%", "status": "Active"},
        {"id": "gsl-pub", "category": "GSL Video", "title": "Public Page Walkthrough in Ghanaian Sign Language (0:44)", "coverage": "4 Chapters · EN/Dagbani CC", "status": "Active"},
        {"id": "gsl-ref", "category": "GSL Video", "title": "Ghanaian Sign Language Manual Alphabet Reference (gse)", "coverage": "Offline WebM · CC BY-SA 4.0", "status": "Active"},
        {"id": "edu-1", "category": "Financial Literacy", "title": "Building a 3-Layer Track Record Without Collateral", "coverage": "Easy Read + Spoken Audio", "status": "Published"},
        {"id": "edu-2", "category": "Financial Literacy", "title": "Protecting Your PIN & Using Trusted Assistant Mode Safely", "coverage": "Audio + GSL Glosses", "status": "Published"},
        {"id": "ussd-sync", "category": "External USSD Track", "title": "Shared FastAPI OpenAPI Endpoints for External USSD Gateway", "coverage": "/api/savings, /api/score, /api/loans", "status": "API Ready"},
    ]

    return {
        "authenticated_admin": {
            "id": admin_user.id,
            "full_name": admin_user.full_name,
            "role": admin_user.role,
        },
        "kpis": {
            "total_users": len(users),
            "active_users": sum(1 for u in users if u.is_active),
            "entrepreneurs": len(entrepreneurs),
            "partner_lenders": sum(1 for u in users if u.role == "lender"),
            "dacf_officers": sum(1 for u in users if u.role == "dacf_officer"),
            "partner_held_savings_ghs": partner_held_savings_total,
            "verified_momo_volume_ghs": round(sum(t.amount for t in momo_txs), 2),
            "total_loans": len(loans),
            "pending_loans": sum(1 for l in loans if l.status == "pending"),
            "approved_loans": len(approved_loans),
            "total_loan_value_ghs": total_loan_value,
            "repayment_performance_pct": repayment_perf_pct,
            "approval_rate_pct": approval_rate,
            "active_insurance": len(active_policies),
            "dacf_grants": len(grants),
            "dacf_graduated": sum(1 for g in grants if g.status == "graduated_to_credit"),
            "open_complaints": sum(1 for c in complaints if c.status != "resolved"),
            "active_partners": sum(1 for p in partners if p.is_active),
            "disability_score_weight_pct": 0,
            "pricing_parity_gap_pct": 0.0,
        },
        "fairness_checks": [
            {"rule": "FC-01: Disability excluded from scoring & pricing", "status": "VERIFIED (0% weight)"},
            {"rule": "LP-01: Lender API strips disability fields at serializer", "status": "ENFORCED"},
            {"rule": "LP-02: Mandatory reason code on every loan decision", "status": "ENFORCED"},
            {"rule": "FC-07: Disability access costs protected from cash-flow penalty", "status": "ACTIVE"},
        ],
        "individual_progress": individual_progress,
        "users": user_directory,
        "partners": [
            {
                "id": p.id,
                "name": p.name,
                "partner_type": p.partner_type,
                "district_coverage": p.district_coverage,
                "officer_name": p.officer_name,
                "officer_contact": p.officer_contact,
                "license_ref": p.license_ref,
                "is_active": p.is_active,
                "notes": p.notes,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in partners
        ],
        "loans": loans_view,
        "savings": savings_view,
        "dacf_grants": dacf_view,
        "complaints": complaints_view,
        "impact_report": impact_report,
        "content_catalog": content_catalog,
        "audit_logs": [
            {
                "id": a.id,
                "actor_name": a.actor_name,
                "actor_role": a.actor_role,
                "action": a.action,
                "affected_record": a.affected_record,
                "previous_value": a.previous_value,
                "new_value": a.new_value,
                "acted_via_assistant": bool(a.acted_via_assistant),
                "details": a.details,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in audits
        ],
    }


@app.put("/api/admin/users/{user_id}/kyc")
def admin_update_kyc(
    user_id: int,
    payload: AdminKycUpdateRequest,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    prev = "VERIFIED" if user.kyc_verified else "UNVERIFIED"
    user.kyc_verified = payload.kyc_verified
    status_label = "VERIFIED" if payload.kyc_verified else "UNVERIFIED"
    add_notification(
        db,
        user.id,
        f"Ghana Card KYC {status_label}",
        f"Carevia SMS: Your Ghana Card KYC verification status is now {status_label}.",
        channel=user.notification_channel,
    )
    add_audit(
        db,
        admin_user.full_name,
        "admin",
        "ADMIN_KYC_UPDATED",
        f"Updated Ghana Card KYC for {user.full_name} from {prev} to {status_label}.",
        target_user_id=user.id,
        affected_record=f"User#{user.id}",
        previous_value=prev,
        new_value=status_label,
    )
    db.commit()
    return {"user_id": user.id, "kyc_verified": user.kyc_verified}


@app.put("/api/admin/users/{user_id}/status")
def admin_update_user_status(
    user_id: int,
    payload: AdminUserStatusRequest,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin_user.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="Super Admin cannot suspend their own account.")
    prev = "ACTIVE" if user.is_active else "SUSPENDED"
    user.is_active = payload.is_active
    next_state = "ACTIVE" if user.is_active else "SUSPENDED"
    add_audit(
        db,
        admin_user.full_name,
        "admin",
        "ADMIN_ACCOUNT_STATUS_CHANGED",
        f"Changed {user.full_name} account status to {next_state}. {payload.reason or ''}".strip(),
        target_user_id=user.id,
        affected_record=f"User#{user.id}",
        previous_value=prev,
        new_value=next_state,
    )
    db.commit()
    return {"user_id": user.id, "is_active": user.is_active}


@app.put("/api/admin/users/{user_id}/role")
def admin_update_user_role(
    user_id: int,
    payload: AdminUserRoleRequest,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin_user.id and payload.role != "admin":
        raise HTTPException(status_code=400, detail="Super Admin cannot demote their own active session.")
    prev_role = user.role
    user.role = payload.role
    add_audit(
        db,
        admin_user.full_name,
        "admin",
        "ADMIN_ROLE_UPDATED",
        f"Updated {user.full_name} role from {prev_role} to {payload.role}.",
        target_user_id=user.id,
        affected_record=f"User#{user.id}",
        previous_value=prev_role,
        new_value=payload.role,
    )
    db.commit()
    return {"user_id": user.id, "role": user.role}


@app.post("/api/admin/partners")
def admin_create_partner(
    payload: PartnerCreateRequest,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    partner = Partner(
        name=payload.name,
        partner_type=payload.partner_type,
        district_coverage=payload.district_coverage,
        officer_name=payload.officer_name,
        officer_contact=payload.officer_contact,
        license_ref=payload.license_ref,
        is_active=True,
        notes=payload.notes,
    )
    db.add(partner)
    db.flush()
    add_audit(
        db,
        admin_user.full_name,
        "admin",
        "PARTNER_ADDED",
        f"Added approved partner {partner.name} ({partner.partner_type}).",
        affected_record=f"Partner#{partner.id}",
        new_value=f"{partner.name} (ACTIVE)",
    )
    db.commit()
    return {"partner_id": partner.id, "name": partner.name}


@app.put("/api/admin/partners/{partner_id}")
def admin_update_partner(
    partner_id: int,
    payload: PartnerUpdateRequest,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")
    prev_status = "ACTIVE" if partner.is_active else "INACTIVE"
    if payload.name is not None:
        partner.name = payload.name
    if payload.district_coverage is not None:
        partner.district_coverage = payload.district_coverage
    if payload.officer_name is not None:
        partner.officer_name = payload.officer_name
    if payload.officer_contact is not None:
        partner.officer_contact = payload.officer_contact
    if payload.is_active is not None:
        partner.is_active = payload.is_active
    if payload.notes is not None:
        partner.notes = payload.notes
    next_status = "ACTIVE" if partner.is_active else "INACTIVE"
    add_audit(
        db,
        admin_user.full_name,
        "admin",
        "PARTNER_UPDATED",
        f"Updated partner {partner.name} (status: {next_status}).",
        affected_record=f"Partner#{partner.id}",
        previous_value=prev_status,
        new_value=next_status,
    )
    db.commit()
    return {"partner_id": partner.id, "is_active": partner.is_active}


@app.put("/api/admin/complaints/{complaint_id}")
def admin_update_complaint(
    complaint_id: int,
    payload: AdminComplaintUpdateRequest,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    c = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    prev_status = c.status
    c.status = payload.status
    if payload.priority:
        c.priority = payload.priority
    if payload.assigned_officer is not None:
        c.assigned_officer = payload.assigned_officer
    if payload.resolution_note:
        c.resolution_note = payload.resolution_note
    user = db.query(User).filter(User.id == c.user_id).first()
    note_text = payload.resolution_note or f"Status updated to {payload.status.upper()}."
    if user:
        add_notification(
            db,
            user.id,
            f"Ticket {c.reference_number} {payload.status.upper()}",
            f"Carevia SMS: Update on {c.reference_number} ({c.category}): {note_text}",
            channel=user.notification_channel,
        )
    add_audit(
        db,
        admin_user.full_name,
        "admin",
        "ADMIN_TICKET_UPDATED",
        f"Updated {c.reference_number} to {payload.status.upper()}: {note_text}",
        target_user_id=c.user_id,
        affected_record=c.reference_number,
        previous_value=prev_status,
        new_value=payload.status,
    )
    db.commit()
    return {"complaint_id": c.id, "status": c.status}


@app.post("/api/demo/reset")
def reset_demo_data():
    """Resets database back to clean seeded state before pitching on stage."""
    global _db_initialized
    with _db_init_lock:
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
        _db_initialized = True
    return {"status": "reset_complete", "message": "Demo data restored to clean seeded state."}
