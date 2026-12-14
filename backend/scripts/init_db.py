"""Initialize and verify the WEDLY production database (MySQL or local SQLite).

Usage:
  cd backend
  python scripts/init_db.py
"""
import logging
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.core.config import get_settings
from app.db.seed import seed_initial_data
from app.db.session import SessionLocal, engine, ensure_mysql_database_exists

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("wedly.init_db")


def main() -> None:
    settings = get_settings()
    logger.info("Initializing WEDLY database for environment=%s", settings.APP_ENV)
    ensure_mysql_database_exists(settings.DATABASE_URL)

    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    logger.info("Database connection verified.")

    alembic_cfg = Config(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "alembic.ini"))
    command.upgrade(alembic_cfg, "head")
    logger.info("Alembic migrations applied to head.")

    db = SessionLocal()
    try:
        seed_initial_data(db)
        logger.info("Idempotent initial seed data verified.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
