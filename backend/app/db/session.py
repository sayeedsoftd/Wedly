import logging
import os
from typing import Generator

try:
    import pymysql
except ImportError:
    pymysql = None

from sqlalchemy import create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger("wedly.db")
settings = get_settings()


class Base(DeclarativeBase):
    pass


def ensure_sqlite_directory_exists(database_url: str) -> None:
    if not (database_url or "").startswith("sqlite"):
        return
    url = make_url(database_url)
    db_path = url.database
    if db_path and db_path != ":memory:":
        parent = os.path.dirname(os.path.abspath(db_path))
        if parent:
            os.makedirs(parent, exist_ok=True)


def ensure_mysql_database_exists(database_url: str) -> None:
    if (database_url or "").startswith("sqlite"):
        ensure_sqlite_directory_exists(database_url)
        return
    if pymysql is None:
        return
    url = make_url(database_url)
    if not url.drivername.startswith("mysql"):
        return

    db_name = url.database
    if not db_name:
        return

    try:
        conn = pymysql.connect(
            host=url.host or "localhost",
            port=url.port or 3306,
            user=url.username or "root",
            password=url.password or "",
            charset="utf8mb4",
            autocommit=True,
        )
        with conn.cursor() as cursor:
            safe_db = db_name.replace("`", "")
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{safe_db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn.close()
        logger.info("Verified MySQL database '%s' exists.", db_name)
    except Exception as exc:
        logger.warning("Could not auto-create MySQL database '%s': %s", db_name, exc)


def create_db_engine(database_url: str | None = None):
    url = database_url or settings.DATABASE_URL
    if url.startswith("sqlite"):
        ensure_sqlite_directory_exists(url)
        sq_engine = create_engine(
            url,
            connect_args={"check_same_thread": False},
            pool_pre_ping=True,
        )

        @event.listens_for(sq_engine, "connect")
        def _set_sqlite_pragmas(dbapi_conn, _connection_record):
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.close()

        return sq_engine

    return create_engine(
        url,
        pool_pre_ping=True,
        pool_recycle=3600,
        pool_size=10,
        max_overflow=20,
    )


engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
