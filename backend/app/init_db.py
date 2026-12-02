"""Initialize SQLite tables, seed Northern Ghana demo personas, and verify fair scores."""

import json
from .database import Base, SessionLocal, engine
from .models import User
from .scoring import compute_fair_trust_score
from .seed import seed_database


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        entrepreneurs = db.query(User).filter(User.role == "entrepreneur").all()
        print("=== Carevia Seeded Entrepreneurs & Fair Trust Scores ===")
        for u in entrepreneurs:
            result = compute_fair_trust_score(db, u.id)
            print(
                f"\n[{u.id}] {u.full_name} ({u.district} · {u.business_type})\n"
                f"    Score: {result['score']}/100 ({result['band']}) | Disability Weight: {result['disability_weight']}%\n"
                f"    Max Loan Tier: GHS {result['max_recommended_loan']:,.0f} | Safe Monthly Instalment: GHS {result['safe_monthly_instalment']:,.2f}\n"
                f"    Unlocked: {json.dumps(result['unlocked_access'])}"
            )
    finally:
        db.close()


if __name__ == "__main__":
    main()
