import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
IS_VERCEL = bool(os.environ.get("VERCEL"))

_env_db_url = os.environ.get("DATABASE_URL", "").strip()
if _env_db_url:
    if _env_db_url.startswith("postgres://"):
        _env_db_url = _env_db_url.replace("postgres://", "postgresql://", 1)
    DATABASE_URL = _env_db_url
    DB_PATH: Path | None = None
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)
else:
    DB_PATH = Path("/tmp/carevia.db") if IS_VERCEL else (BASE_DIR / "carevia.db")
    DATABASE_URL = f"sqlite:///{DB_PATH}"
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
