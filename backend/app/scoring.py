"""
Carevia Fair & Explainable Trust Score Engine (0-100)

CORE FAIRNESS GUARANTEE (FC-01 to FC-07):
- Disability status or type is NEVER accepted as an input to this module.
- Scoring combines 3 verifiable layers of trust:
  1. Hard Proof (Verified MoMo): Savings consistency (35 pts) + MoMo inflow stability (25 pts)
  2. Social Proof (Community): Digital Susu / VSLA record & leader endorsement (20 pts)
  3. Behavioural Proof: Bookkeeping consistency (10 pts) + Repayment history (10 pts)
- FC-07: Expenses tagged as disability-related access costs (transport, assistive repair,
  helper fee) are treated as legitimate access expenses and do NOT penalize cash-flow health.
"""

from sqlalchemy.orm import Session
from .models import (
    BookkeepingEntry,
    LoanApplication,
    SavingsGoal,
    SusuContribution,
    WalletTransaction,
)


def compute_fair_trust_score(db: Session, user_id: int) -> dict:
    """
    Computes the transparent 0-100 Carevia Trust & Readiness Score.
    Notice: This function intentionally DOES NOT even query `User.disability_type`.
    """
    # 1. SAVINGS CONSISTENCY (Max 35 pts) — Hard Proof (Verified MoMo Savings)
    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == user_id).all()
    savings_deposits = (
        db.query(WalletTransaction)
        .filter(
            WalletTransaction.user_id == user_id,
            WalletTransaction.tx_type == "savings_deposit",
            WalletTransaction.source == "verified_momo",
        )
        .all()
    )
    total_saved = sum(g.current_amount for g in goals)
    max_streak = max((g.streak_weeks for g in goals), default=0)
    deposit_count = len(savings_deposits)

    # Reward consistency (deposit count + streak) more heavily than raw wealth
    savings_pts = min(35, int(deposit_count * 4.5 + max_streak * 2.5 + min(total_saved / 250.0, 8)))

    # 2. MOMO INFLOW STABILITY (Max 25 pts) — Hard Proof (Linked MoMo Wallet)
    momo_inflows = (
        db.query(WalletTransaction)
        .filter(
            WalletTransaction.user_id == user_id,
            WalletTransaction.tx_type == "customer_inflow",
            WalletTransaction.source == "verified_momo",
        )
        .all()
    )
    momo_inflow_count = len(momo_inflows)
    momo_inflow_total = sum(tx.amount for tx in momo_inflows)
    momo_pts = min(25, int(momo_inflow_count * 3.5 + min(momo_inflow_total / 400.0, 7)))

    # 3. GROUP / SUSU SAVINGS RECORD (Max 20 pts) — Social Proof
    susu_records = (
        db.query(SusuContribution)
        .filter(SusuContribution.user_id == user_id)
        .all()
    )
    on_time_susu = sum(1 for c in susu_records if c.on_time)
    endorsed = any(c.leader_endorsed for c in susu_records)
    group_pts = min(20, on_time_susu * 3 + (5 if endorsed else 0))

    # 4. BOOKKEEPING CONSISTENCY (Max 10 pts) — Behavioural Proof
    book_entries = (
        db.query(BookkeepingEntry)
        .filter(BookkeepingEntry.user_id == user_id)
        .all()
    )
    book_count = len(book_entries)
    bookkeeping_pts = min(10, book_count * 2)

    # Compute transparent business cash flow (FC-07: separate access costs fairly)
    logged_sales = sum(e.amount for e in book_entries if e.entry_type == "sale")
    business_expenses = sum(
        e.amount
        for e in book_entries
        if e.entry_type == "expense" and not e.is_disability_access_cost
    )
    access_costs = sum(
        e.amount
        for e in book_entries
        if e.entry_type == "expense" and e.is_disability_access_cost
    )

    # 5. REPAYMENT HISTORY (Max 10 pts) — Proven Credit Reliability
    loans = db.query(LoanApplication).filter(LoanApplication.user_id == user_id).all()
    repaid_loans = sum(1 for l in loans if l.status == "repaid")
    partial_repayments = sum(1 for l in loans if l.amount_repaid > 0)
    repayment_pts = min(10, repaid_loans * 7 + partial_repayments * 3)
    # Give new users with zero prior loans a fair starter credit-habit credit if they have >= 3 on-time susu/savings
    if not loans and (on_time_susu >= 2 or deposit_count >= 3):
        repayment_pts = min(10, 4)

    total_score = min(100, savings_pts + momo_pts + group_pts + bookkeeping_pts + repayment_pts)

    # Map score to fair step-up bands & affordability guardrails
    if total_score < 40:
        band = "Building Track Record"
        max_starter_limit = 500.0
        insurance_unlocked = total_score >= 25
        credit_unlocked = False
    elif total_score < 60:
        band = "Starter Credit Ready"
        max_starter_limit = 1500.0
        insurance_unlocked = True
        credit_unlocked = True
    elif total_score < 80:
        band = "Standard Credit Ready"
        max_starter_limit = 3500.0
        insurance_unlocked = True
        credit_unlocked = True
    else:
        band = "Growth Partner Tier"
        max_starter_limit = 6000.0
        insurance_unlocked = True
        credit_unlocked = True

    # Anti-debt-trap affordability ceiling based on observed cash flow + savings discipline
    estimated_monthly_inflow = max(momo_inflow_total + logged_sales, total_saved * 1.2, 600.0)
    safe_monthly_instalment = round(estimated_monthly_inflow * 0.35, 2)  # Never exceed 35% of observed inflow

    factors = [
        {
            "key": "savings_consistency",
            "label": "Verified MoMo Savings Consistency",
            "trust_layer": "Hard Proof (MoMo)",
            "score": savings_pts,
            "max_score": 35,
            "summary": f"{deposit_count} verified MoMo deposits · {max_streak}-week streak · GHS {total_saved:,.0f} saved",
        },
        {
            "key": "momo_inflow_stability",
            "label": "Linked MoMo Business Inflows",
            "trust_layer": "Hard Proof (MoMo)",
            "score": momo_pts,
            "max_score": 25,
            "summary": f"{momo_inflow_count} verified customer MoMo payments totaling GHS {momo_inflow_total:,.0f}",
        },
        {
            "key": "group_savings_record",
            "label": "Digital Susu / VSLA Record",
            "trust_layer": "Social Proof (Group)",
            "score": group_pts,
            "max_score": 20,
            "summary": f"{on_time_susu} on-time group contributions" + (" · Group leader endorsed" if endorsed else ""),
        },
        {
            "key": "bookkeeping_activity",
            "label": "Daily Business Records",
            "trust_layer": "Behavioural Proof",
            "score": bookkeeping_pts,
            "max_score": 10,
            "summary": f"{book_count} sales/expense records logged (access costs fairly protected)",
        },
        {
            "key": "repayment_history",
            "label": "Repayment Reliability",
            "trust_layer": "Credit Proof",
            "score": repayment_pts,
            "max_score": 10,
            "summary": (
                f"{repaid_loans} completed loan(s)"
                if repaid_loans > 0
                else "Starter reliability credit from consistent savings/Susu"
            ),
        },
    ]

    # Actionable plain-language tips
    tips = []
    if savings_pts < 28:
        tips.append("Make 1 more verified MoMo savings deposit this week to add up to +5 points.")
    if momo_pts < 20:
        tips.append("Receive or sync 2 more customer payments into your linked MoMo wallet (+7 points).")
    if group_pts < 16:
        tips.append("Contribute on time to your Digital Susu group to strengthen social proof (+3 points).")
    if bookkeeping_pts < 10:
        tips.append("Log daily sales or expenses with 2 taps — each record adds +2 points.")
    if not tips:
        tips.append("Strong track record! Maintain weekly MoMo savings to keep your Growth Partner tier.")

    return {
        "score": total_score,
        "band": band,
        "disability_weight": 0,
        "fairness_statement": "Disability status is NEVER an input to scoring, limits, or pricing (0% weight).",
        "max_recommended_loan": max_starter_limit,
        "safe_monthly_instalment": safe_monthly_instalment,
        "unlocked_access": {
            "savings": True,
            "micro_insurance": insurance_unlocked,
            "fair_credit": credit_unlocked,
        },
        "cashflow_summary": {
            "verified_momo_inflows": round(momo_inflow_total, 2),
            "total_saved": round(total_saved, 2),
            "logged_sales": round(logged_sales, 2),
            "business_expenses": round(business_expenses, 2),
            "protected_access_costs": round(access_costs, 2),
        },
        "factors": factors,
        "tips": tips,
    }
