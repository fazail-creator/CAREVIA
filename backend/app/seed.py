"""
Seeds realistic Northern Ghana demo personas & verified financial histories
for tomorrow's 5-minute pitch:
- Amina (Tamale, shea butter processor, wheelchair user -> ready to apply for GHS 3,000)
- Yakubu (Savelugu, provisions kiosk, blind -> Audio Guide / TalkBack demo, New Fridge goal)
- Fuseina (Yendi, tailor, Deaf -> GSL Captioned Mode, zero voice calls)
- Mrs. Adjei (Bonzali Rural Bank Loan Officer -> Blind-to-Disability Lender Portal)
- Mr. Abdulai (Tamale Metropolitan DACF Officer -> Disability Fund Grant-to-Credit Portal)
"""

import hashlib
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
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


def hash_pin(pin: str) -> str:
    return hashlib.sha256(f"carevia-salt-2026:{pin}".encode()).hexdigest()


def days_ago(n: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=n)


def seed_database(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    # --- 1. USERS / PERSONAS ---
    amina = User(
        full_name="Amina Alhassan",
        phone="0244100001",
        pin_hash=hash_pin("1234"),
        role="entrepreneur",
        district="Tamale",
        gender="Female",
        ghana_card="GHA-718293401-2",
        kyc_verified=True,
        business_name="Amina Shea Butter Enterprise",
        business_type="Shea Butter Processing",
        business_summary="Processes and sells raw and refined shea butter to market women in Tamale Central Market.",
        disability_type="Mobility (Wheelchair User)",
        opd_member_id="GFD-NR-0412",
        dacf_registered=True,
        language="en",
        audio_guide=False,
        sign_language_mode=False,
        high_contrast=False,
        text_scale=100,
        easy_read=False,
        notification_channel="sms",
        consent_momo_sync=True,
        consent_share_with_lenders=True,
        consent_share_bookkeeping=True,
        consent_share_accommodations=True,
        preferred_accommodation="Mobile/remote verification (no stairs required)",
        assistant_name="Mariama Alhassan (Sister)",
        assistant_phone="0244999101",
        assistant_permission="view_only",
    )

    yakubu = User(
        full_name="Yakubu Iddrisu",
        phone="0244100002",
        pin_hash=hash_pin("1234"),
        role="entrepreneur",
        district="Savelugu",
        gender="Male",
        ghana_card="GHA-629184502-8",
        kyc_verified=True,
        business_name="Yakubu Provisions Kiosk",
        business_type="Retail Provisions",
        business_summary="Runs a busy neighbourhood provisions kiosk near Savelugu lorry station.",
        disability_type="Blind / Low Vision",
        opd_member_id="GBU-NR-0198",
        dacf_registered=True,
        language="dag",
        audio_guide=True,
        sign_language_mode=False,
        high_contrast=True,
        text_scale=150,
        easy_read=True,
        notification_channel="voice",
        consent_momo_sync=True,
        consent_share_with_lenders=True,
        consent_share_bookkeeping=True,
        consent_share_accommodations=False,
    )

    fuseina = User(
        full_name="Fuseina Mahama",
        phone="0504100003",
        pin_hash=hash_pin("1234"),
        role="entrepreneur",
        district="Yendi",
        gender="Female",
        ghana_card="GHA-834019283-5",
        kyc_verified=True,
        business_name="Fuseina Classic Tailoring",
        business_type="Tailoring & Fashion",
        business_summary="Sews school uniforms and festive smock outfits in Yendi; communicates via GSL and WhatsApp.",
        disability_type="Deaf / Hard of Hearing",
        opd_member_id="GNAD-NR-0305",
        dacf_registered=True,
        language="en",
        audio_guide=False,
        sign_language_mode=True,
        high_contrast=False,
        text_scale=100,
        easy_read=True,
        notification_channel="whatsapp",
        consent_momo_sync=True,
        consent_share_with_lenders=True,
        consent_share_bookkeeping=True,
        consent_share_accommodations=True,
        preferred_accommodation="Text chat / WhatsApp only (no voice calls); GSL interpreter for in-person",
    )

    mrs_adjei = User(
        full_name="Mrs. Akosua Adjei",
        phone="0244200001",
        pin_hash=hash_pin("1234"),
        role="lender",
        district="Tamale",
        gender="Female",
        business_name="Bonzali Rural Bank",
        business_type="Partner MFI / Rural Bank",
    )

    mr_abdulai = User(
        full_name="Mr. Sulemana Abdulai",
        phone="0244300001",
        pin_hash=hash_pin("1234"),
        role="dacf_officer",
        district="Tamale Metro",
        gender="Male",
        business_name="District Disability Fund Committee (DACF)",
        business_type="Social Welfare / DACF",
    )

    dr_fatima = User(
        full_name="Dr. Fatima Mohammed",
        phone="0244900001",
        pin_hash=hash_pin("1234"),
        role="admin",
        district="Tamale",
        gender="Female",
        kyc_verified=True,
        business_name="Carevia Platform Governance",
        business_type="System Administrator & Fairness Officer",
    )

    db.add_all([amina, yakubu, fuseina, mrs_adjei, mr_abdulai, dr_fatima])
    db.flush()

    # --- 2. LINKED MOBILE WALLETS ---
    w_amina = MobileWallet(
        user_id=amina.id,
        provider="MTN MoMo",
        wallet_phone=amina.phone,
        is_linked=True,
        auto_record_consent=True,
        simulated_balance=1420.0,
        last_synced_at=days_ago(0),
    )
    w_yakubu = MobileWallet(
        user_id=yakubu.id,
        provider="MTN MoMo",
        wallet_phone=yakubu.phone,
        is_linked=True,
        auto_record_consent=True,
        simulated_balance=860.0,
        last_synced_at=days_ago(0),
    )
    w_fuseina = MobileWallet(
        user_id=fuseina.id,
        provider="Telecel Cash",
        wallet_phone=fuseina.phone,
        is_linked=True,
        auto_record_consent=True,
        simulated_balance=1150.0,
        last_synced_at=days_ago(0),
    )
    db.add_all([w_amina, w_yakubu, w_fuseina])
    db.flush()

    # --- 3. SAVINGS GOALS ---
    g_amina = SavingsGoal(
        user_id=amina.id,
        name="Shea Nuts Peak Season Stock",
        target_amount=2000.0,
        current_amount=920.0,
        target_date="2027-03-30",
        frequency="weekly",
        auto_amount=80.0,
        streak_weeks=7,
    )
    g_yakubu = SavingsGoal(
        user_id=yakubu.id,
        name="New Display Fridge",
        target_amount=2500.0,
        current_amount=640.0,
        target_date="2027-06-30",
        frequency="daily",
        auto_amount=20.0,
        streak_weeks=5,
    )
    g_fuseina = SavingsGoal(
        user_id=fuseina.id,
        name="Electric Overlock Machine",
        target_amount=1800.0,
        current_amount=750.0,
        target_date="2027-05-15",
        frequency="weekly",
        auto_amount=50.0,
        streak_weeks=6,
    )
    db.add_all([g_amina, g_yakubu, g_fuseina])

    # --- 4. DIGITAL SUSU / VSLA GROUPS ---
    susu_tamale = SusuGroup(
        name="Tamale Shea Women Digital Susu",
        district="Tamale",
        leader_name="Hajia Zuwera",
        contribution_amount=30.0,
        cycle_label="Weekly (Fridays)",
        member_count=18,
        pool_balance=4320.0,
    )
    susu_savelugu = SusuGroup(
        name="Savelugu Traders Unity VSLA",
        district="Savelugu",
        leader_name="Alhaji Fuseini",
        contribution_amount=20.0,
        cycle_label="Every Market Day (6 days)",
        member_count=15,
        pool_balance=2700.0,
    )
    db.add_all([susu_tamale, susu_savelugu])
    db.flush()

    # Susu contributions
    for i in range(4):
        db.add(SusuContribution(
            group_id=susu_tamale.id,
            user_id=amina.id,
            amount=30.0,
            on_time=True,
            leader_endorsed=True,
            momo_ref=f"MOMO-SUSU-AM0{i+1}",
            created_at=days_ago(28 - i * 7),
        ))
    for i in range(3):
        db.add(SusuContribution(
            group_id=susu_savelugu.id,
            user_id=yakubu.id,
            amount=20.0,
            on_time=True,
            leader_endorsed=True,
            momo_ref=f"MOMO-SUSU-YK0{i+1}",
            created_at=days_ago(18 - i * 6),
        ))
    for i in range(3):
        db.add(SusuContribution(
            group_id=susu_tamale.id,
            user_id=fuseina.id,
            amount=30.0,
            on_time=True,
            leader_endorsed=True,
            momo_ref=f"MOMO-SUSU-FS0{i+1}",
            created_at=days_ago(21 - i * 7),
        ))

    # --- 5. VERIFIED MOMO TRANSACTIONS (Auto-recorded from linked wallets) ---
    amina_txs = [
        ("MOMO-GH-80101", "dacf_grant", "in", 1200.0, "Tamale Metro DACF", "DACF Livelihood Seed Grant (Start of Track Record)", 60),
        ("MOMO-GH-80102", "customer_inflow", "in", 420.0, "Aboabo Market Buyer", "MoMo Payment: 4 basins raw shea butter", 24),
        ("MOMO-GH-80103", "savings_deposit", "out", 120.0, "Carevia Savings Partner", "Auto-save to Shea Nuts Peak Season Stock", 21),
        ("MOMO-GH-80104", "customer_inflow", "in", 360.0, "Tamale Central Stall 14", "MoMo Payment: Wholesale shea butter order", 17),
        ("MOMO-GH-80105", "savings_deposit", "out", 100.0, "Carevia Savings Partner", "Weekly save to Shea Nuts Peak Season Stock", 14),
        ("MOMO-GH-80106", "customer_inflow", "in", 510.0, "Bolga Shea Distributor", "MoMo Payment: Bulk shea butter supply", 9),
        ("MOMO-GH-80107", "savings_deposit", "out", 150.0, "Carevia Savings Partner", "Weekly save to Shea Nuts Peak Season Stock", 6),
        ("MOMO-GH-80108", "customer_inflow", "in", 290.0, "Kukuo Retail Buyer", "MoMo Payment: Packaged shea butter jars", 2),
    ]
    for ref, ttype, direction, amt, party, desc, d in amina_txs:
        db.add(WalletTransaction(
            wallet_id=w_amina.id, user_id=amina.id, momo_ref=ref,
            source="verified_momo", tx_type=ttype, direction=direction,
            amount=amt, counterparty=party, description=desc, created_at=days_ago(d),
        ))

    yakubu_txs = [
        ("MOMO-GH-80201", "customer_inflow", "in", 185.0, "Savelugu Station Customer", "MoMo Payment: Provisions & drinks", 15),
        ("MOMO-GH-80202", "savings_deposit", "out", 60.0, "Carevia Savings Partner", "Save to New Display Fridge", 12),
        ("MOMO-GH-80203", "customer_inflow", "in", 210.0, "Local Food Vendor", "MoMo Payment: Cooking oil & rice bags", 8),
        ("MOMO-GH-80204", "savings_deposit", "out", 80.0, "Carevia Savings Partner", "Save to New Display Fridge", 4),
        ("MOMO-GH-80205", "customer_inflow", "in", 145.0, "Neighbourhood Buyer", "MoMo Payment: Daily kiosk sales", 1),
    ]
    for ref, ttype, direction, amt, party, desc, d in yakubu_txs:
        db.add(WalletTransaction(
            wallet_id=w_yakubu.id, user_id=yakubu.id, momo_ref=ref,
            source="verified_momo", tx_type=ttype, direction=direction,
            amount=amt, counterparty=party, description=desc, created_at=days_ago(d),
        ))

    fuseina_txs = [
        ("TCASH-GH-90301", "customer_inflow", "in", 320.0, "Yendi Girls JHS Parent", "Telecel Cash: 4 school uniforms", 18),
        ("TCASH-GH-90302", "savings_deposit", "out", 100.0, "Carevia Savings Partner", "Save to Electric Overlock Machine", 14),
        ("TCASH-GH-90303", "customer_inflow", "in", 450.0, "Festival Smock Order", "Telecel Cash: Tailoring deposit", 7),
        ("TCASH-GH-90304", "savings_deposit", "out", 100.0, "Carevia Savings Partner", "Save to Electric Overlock Machine", 3),
    ]
    for ref, ttype, direction, amt, party, desc, d in fuseina_txs:
        db.add(WalletTransaction(
            wallet_id=w_fuseina.id, user_id=fuseina.id, momo_ref=ref,
            source="verified_momo", tx_type=ttype, direction=direction,
            amount=amt, counterparty=party, description=desc, created_at=days_ago(d),
        ))

    # --- 6. BOOKKEEPING ENTRIES (Including FC-07 protected disability access cost!) ---
    db.add_all([
        BookkeepingEntry(user_id=amina.id, entry_type="sale", amount=280.0, category="Shea Butter Retail", source="cash_log", note="Market day cash sales", created_at=days_ago(10)),
        BookkeepingEntry(user_id=amina.id, entry_type="expense", amount=110.0, category="Raw Shea Nuts", source="cash_log", note="Supplier purchase", created_at=days_ago(8)),
        BookkeepingEntry(user_id=amina.id, entry_type="expense", amount=45.0, category="Accessible Tricycle Transport", is_disability_access_cost=True, source="cash_log", note="Protected access cost (FC-07)", created_at=days_ago(5)),
        BookkeepingEntry(user_id=amina.id, entry_type="sale", amount=340.0, category="Shea Butter Wholesale", source="verified_momo", note="Auto-synced from MoMo", created_at=days_ago(2)),
        BookkeepingEntry(user_id=yakubu.id, entry_type="sale", amount=190.0, category="Kiosk Cash Sales", source="cash_log", note="Evening kiosk tally", created_at=days_ago(3)),
        BookkeepingEntry(user_id=yakubu.id, entry_type="sale", amount=220.0, category="Kiosk Cash Sales", source="cash_log", note="Market day tally", created_at=days_ago(1)),
        BookkeepingEntry(user_id=fuseina.id, entry_type="sale", amount=260.0, category="Uniform Tailoring", source="cash_log", note="3 uniforms completed", created_at=days_ago(4)),
        BookkeepingEntry(user_id=fuseina.id, entry_type="expense", amount=95.0, category="Fabric & Thread", source="cash_log", note="Yendi market supplies", created_at=days_ago(2)),
    ])

    # --- 7. HISTORICAL COMPLETED STARTER LOAN + ACTIVE MICRO-INSURANCE ---
    db.add(LoanApplication(
        user_id=fuseina.id,
        lender_name="Bonzali Rural Bank",
        product_name="Carevia Starter Loan (Step-Up Tier 1)",
        amount=600.0,
        purpose="Bulk fabric & thread for school uniform season",
        repayment_pattern="monthly",
        tenor_months=3,
        interest_rate_pct=10.0,
        processing_fee=10.0,
        total_repayable=670.0,
        instalment_amount=223.33,
        include_micro_insurance=True,
        insurance_premium=15.0,
        accommodation_needed="WhatsApp text updates only (no voice calls)",
        score_at_application=62,
        score_band="Standard Credit Ready",
        affordability_status="safe",
        status="repaid",
        reason_code="STRONG_SAVINGS_AND_GROUP_RECORD",
        lender_comment="Consistent Telecel Cash inflows and on-time Susu record. Fully repaid on schedule.",
        reviewed_by="Mrs. Akosua Adjei",
        disbursed_momo_ref="TCASH-LOAN-5011",
        amount_repaid=670.0,
        created_at=days_ago(95),
        decided_at=days_ago(94),
    ))

    # Pending loan for Fuseina or let Amina submit LIVE during the demo (we also add 1 pending from Fuseina so Lender Portal isn't empty on load!)
    db.add(LoanApplication(
        user_id=fuseina.id,
        lender_name="Bonzali Rural Bank",
        product_name="Carevia Fair Working Capital",
        amount=1200.0,
        purpose="Industrial sewing motor and seasonal smock fabrics",
        repayment_pattern="monthly",
        tenor_months=6,
        interest_rate_pct=12.0,
        processing_fee=20.0,
        total_repayable=1364.0,
        instalment_amount=227.33,
        voice_note_transcript="Written/GSL Note: I have 18 uniform orders confirmed for next term and repaid my first GHS 600 loan on time.",
        include_micro_insurance=True,
        insurance_premium=25.0,
        accommodation_needed="Text / WhatsApp communication only (Deaf user preference)",
        score_at_application=68,
        score_band="Standard Credit Ready",
        affordability_status="safe",
        status="pending",
        created_at=days_ago(1),
    ))

    # Micro-Insurance policies unlocked by track record
    db.add_all([
        InsurancePolicy(
            user_id=amina.id,
            policy_type="business_health_micro",
            provider="Carevia x StarMicro Protection",
            monthly_premium=8.0,
            coverage_amount=1500.0,
            status="active",
        ),
        InsurancePolicy(
            user_id=fuseina.id,
            policy_type="credit_life",
            provider="Carevia x StarMicro Protection",
            monthly_premium=5.0,
            coverage_amount=1200.0,
            status="active",
        ),
    ])

    # --- 8. DACF DISABILITY FUND GRANTS (Grant-to-Track-Record Bridge) ---
    db.add_all([
        DacfGrant(
            user_id=amina.id,
            district="Tamale Metro",
            grant_item_or_purpose="Shea Processing Seed Capital Grant",
            grant_value_ghs=1200.0,
            status="graduated_to_credit",
            momo_ref="MOMO-GH-80101",
            officer_name="Mr. Sulemana Abdulai",
            notes="Onboarded onto Carevia on disbursement day. Built 7-week MoMo savings streak & Susu record.",
            created_at=days_ago(60),
        ),
        DacfGrant(
            user_id=yakubu.id,
            district="Savelugu",
            grant_item_or_purpose="Kiosk Stock Support Grant",
            grant_value_ghs=800.0,
            status="disbursed",
            momo_ref="MOMO-DACF-2026-04",
            officer_name="Mr. Sulemana Abdulai",
            notes="Active audio-mode saver building toward New Display Fridge goal.",
            created_at=days_ago(42),
        ),
        DacfGrant(
            user_id=fuseina.id,
            district="Yendi",
            grant_item_or_purpose="Tailoring Machine & Start-up Support",
            grant_value_ghs=1000.0,
            status="graduated_to_credit",
            momo_ref="TCASH-DACF-2026-09",
            officer_name="Mr. Sulemana Abdulai",
            notes="Graduated from one-off grant to repaying first formal GHS 600 rural bank loan!",
            created_at=days_ago(120),
        ),
    ])

    # --- 9. INITIAL SMS NOTIFICATIONS & AUDIT TRAIL ---
    db.add_all([
        Notification(
            user_id=amina.id,
            channel="sms",
            title="MoMo Inflow Auto-Recorded",
            message="Carevia SMS: Verified MTN MoMo payment of GHS 290.00 (Ref: MOMO-GH-80108) added to your Financial Track Record.",
            created_at=days_ago(2),
        ),
        Notification(
            user_id=yakubu.id,
            channel="sms",
            title="Savings Goal Milestone",
            message="Carevia SMS: GHS 80.00 saved to New Display Fridge (Ref: MOMO-GH-80204). Total saved: GHS 640.00. 5-week streak!",
            created_at=days_ago(4),
        ),
        Notification(
            user_id=fuseina.id,
            channel="whatsapp",
            title="Loan Application Submitted",
            message="Carevia WhatsApp: Your GHS 1,200.00 application was sent to Bonzali Rural Bank with your consented Trust Passport (disability status kept private).",
            created_at=days_ago(1),
        ),
        AuditLog(
            actor_name="Mr. Sulemana Abdulai",
            actor_role="dacf_officer",
            action="DACF_GRANT_ONBOARDED",
            target_user_id=amina.id,
            details="Disbursed GHS 1,200 DACF seed grant to linked MTN MoMo and enrolled recipient into Carevia Track Record.",
            created_at=days_ago(60),
        ),
        AuditLog(
            actor_name="Mrs. Akosua Adjei",
            actor_role="lender",
            action="LOAN_APPROVED_BLIND",
            target_user_id=fuseina.id,
            details="Approved GHS 600 starter loan with Reason Code STRONG_SAVINGS_AND_GROUP_RECORD. Disability field excluded from lender view.",
            created_at=days_ago(94),
        ),
        AuditLog(
            actor_name="Dr. Fatima Mohammed",
            actor_role="admin",
            action="FAIRNESS_AUDIT_PASSED",
            target_user_id=None,
            affected_record="Scorecard:FC-01",
            previous_value="0% weight",
            new_value="0% weight (Verified)",
            acted_via_assistant=False,
            details="Verified FC-01 (0% disability weight) and LP-01 (lender payload redaction) across all partner institutions.",
            created_at=days_ago(1),
        ),
        Complaint(
            reference_number="CRV-CMP-4102",
            user_id=yakubu.id,
            category="accessibility",
            channel="sms",
            priority="high",
            assigned_officer="Dr. Fatima Mohammed",
            message="Requested Dagbani audio confirmation reminder before weekly Susu debit date.",
            status="open",
            deadline_at=datetime.now(timezone.utc) + timedelta(hours=36),
            created_at=days_ago(2),
        ),
        Complaint(
            reference_number="CRV-CMP-3984",
            user_id=fuseina.id,
            category="transaction",
            channel="whatsapp",
            priority="medium",
            assigned_officer="Carevia Support Desk",
            message="Confirmed Telecel Cash Susu receipt timing via WhatsApp text (no voice call).",
            resolution_note="Verified MOMO-GH-80302 posting and enabled instant WhatsApp receipt alerts.",
            status="resolved",
            deadline_at=days_ago(8),
            created_at=days_ago(10),
        ),
        Partner(
            name="Bonzali Rural Bank",
            partner_type="licensed_lender",
            district_coverage="Tamale, Kumbungu, Tolon, Yendi",
            officer_name="Mrs. Akosua Adjei",
            officer_contact="0244200001",
            license_ref="BOG-RCB-0412",
            is_active=True,
            notes="Primary Northern Ghana rural bank partner running LP-01 Blind-to-Disability underwriting.",
            created_at=days_ago(120),
        ),
        Partner(
            name="Tizaa Rural Bank",
            partner_type="licensed_lender",
            district_coverage="Savelugu, Nanton, Karaga",
            officer_name="Mr. Alhassan Fuseini",
            officer_contact="0244200009",
            license_ref="BOG-RCB-0519",
            is_active=True,
            notes="Seasonal agricultural & petty-trading micro-credit partner.",
            created_at=days_ago(95),
        ),
        Partner(
            name="MTN Mobile Money (MoMo)",
            partner_type="momo_provider",
            district_coverage="Nationwide Ghana",
            officer_name="Northern Region API Desk",
            officer_contact="partners@momo.gh",
            license_ref="BOG-DEMI-001",
            is_active=True,
            notes="Read-only consented inflow sync & instant disbursement rails (Carevia never holds deposits).",
            created_at=days_ago(150),
        ),
        Partner(
            name="Telecel Cash Ghana",
            partner_type="momo_provider",
            district_coverage="Nationwide Ghana",
            officer_name="Merchant Integration Team",
            officer_contact="cash-api@telecel.com.gh",
            license_ref="BOG-DEMI-002",
            is_active=True,
            notes="Linked wallet savings, Susu, and disbursement gateway.",
            created_at=days_ago(140),
        ),
        Partner(
            name="Tamale Metropolitan DACF Committee",
            partner_type="dacf_committee",
            district_coverage="Tamale Metropolitan Assembly",
            officer_name="Mr. Sulemana Abdulai",
            officer_contact="0244300001",
            license_ref="MLGRD-NR-DACF-01",
            is_active=True,
            notes="Disburses disability-fund seed grants into linked Carevia passports to build credit readiness.",
            created_at=days_ago(110),
        ),
        Partner(
            name="GFD & GNAD Northern Region Chapter",
            partner_type="opd",
            district_coverage="Tamale, Savelugu, Yendi",
            officer_name="Madam Mariatu Ibrahim",
            officer_contact="0204551100",
            license_ref="DSW-OPD-NR-09",
            is_active=True,
            notes="Organisations of Persons with Disabilities advising on TalkBack, Dagbani & GSL accessibility.",
            created_at=days_ago(130),
        ),
        Partner(
            name="StarMicro Inclusive Protection",
            partner_type="insurance_partner",
            district_coverage="Northern Ghana",
            officer_name="Inclusive Micro-Cover Desk",
            officer_contact="micro@starmicro.gh",
            license_ref="NIC-MICRO-018",
            is_active=True,
            notes="Underwrites optional Credit-Life and Business/Hospital Cash micro-insurance.",
            created_at=days_ago(100),
        ),
    ])

    db.commit()
