"""WEDLY Database Backup, Restore, and Verification Utility.

Supports:
  1. Native MySQL (`mysqldump` / `mysql` CLI) when `--native-mysql` is passed.
  2. Portable SQLAlchemy JSON backup & restore (`backup`, `restore`) for verifying
     table row integrity across MySQL and local SQLite environments.

Usage:
  cd backend
  python scripts/backup_restore.py backup --output backups/wedly_backup.json
  python scripts/backup_restore.py restore --input backups/wedly_backup.json --target-url sqlite:///./wedly_restore_test.db
  python scripts/backup_restore.py native-mysql-cmd
"""
import argparse
import datetime as dt
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from alembic import command
from alembic.config import Config
from sqlalchemy import MetaData, create_engine, text
from sqlalchemy.engine import make_url

from app.core.config import get_settings
from app.db.session import Base
import app.models  # noqa: F401


def _json_default(obj):
    if isinstance(obj, (dt.datetime, dt.date, dt.time)):
        return obj.isoformat()
    return str(obj)


def _deserialize_row(table, row_dict):
    parsed = {}
    for col in table.columns:
        val = row_dict.get(col.name)
        if val is None:
            parsed[col.name] = None
            continue
        py_type = getattr(col.type, "python_type", None)
        if isinstance(val, str):
            try:
                if py_type is dt.datetime:
                    val = dt.datetime.fromisoformat(val)
                elif py_type is dt.date:
                    val = dt.date.fromisoformat(val)
                elif py_type is dt.time:
                    val = dt.time.fromisoformat(val)
            except Exception:
                pass
        parsed[col.name] = val
    return parsed


def backup_portable(db_url: str, output_path: str) -> dict:
    engine = create_engine(db_url)
    meta = MetaData()
    meta.reflect(bind=engine)

    snapshot = {
        "created_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "tables": {},
    }
    counts = {}

    with engine.connect() as conn:
        for table in Base.metadata.sorted_tables:
            if table.name not in meta.tables:
                continue
            rows = conn.execute(table.select()).mappings().all()
            records = [dict(r) for r in rows]
            snapshot["tables"][table.name] = records
            counts[table.name] = len(records)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as fh:
        json.dump(snapshot, fh, default=_json_default, ensure_ascii=False, indent=2)

    engine.dispose()
    return counts


def restore_portable(input_path: str, target_url: str, apply_migrations: bool = True) -> dict:
    with open(input_path, "r", encoding="utf-8") as fh:
        snapshot = json.load(fh)

    if apply_migrations:
        backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        cfg = Config(os.path.join(backend_dir, "alembic.ini"))
        os.environ["DATABASE_URL"] = target_url
        get_settings.cache_clear()
        cfg.set_main_option("sqlalchemy.url", target_url.replace("%", "%%"))
        command.upgrade(cfg, "head")

    engine = create_engine(target_url)
    tables_data = snapshot.get("tables", {})
    restored_counts = {}

    with engine.begin() as conn:
        if target_url.startswith("mysql"):
            conn.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        try:
            for table in reversed(Base.metadata.sorted_tables):
                if table.name in tables_data:
                    conn.execute(table.delete())

            for table in Base.metadata.sorted_tables:
                rows = tables_data.get(table.name, [])
                if rows:
                    deserialized = [_deserialize_row(table, r) for r in rows]
                    conn.execute(table.insert(), deserialized)
                restored_counts[table.name] = len(rows)
        finally:
            if target_url.startswith("mysql"):
                conn.execute(text("SET FOREIGN_KEY_CHECKS=1"))

    engine.dispose()
    return restored_counts


def run_native_mysqldump(db_url: str, output_sql: str) -> None:
    url = make_url(db_url)
    if not url.drivername.startswith("mysql"):
        raise SystemExit("DATABASE_URL is not a MySQL URL.")
    env = os.environ.copy()
    if url.password:
        env["MYSQL_PWD"] = url.password
    os.makedirs(os.path.dirname(os.path.abspath(output_sql)), exist_ok=True)
    cmd = [
        "mysqldump",
        "-h", url.host or "localhost",
        "-P", str(url.port or 3306),
        "-u", url.username or "root",
        "--single-transaction",
        "--routines",
        "--triggers",
        "--set-gtid-purged=OFF",
        url.database,
    ]
    with open(output_sql, "w", encoding="utf-8") as fh:
        subprocess.run(cmd, env=env, stdout=fh, check=True)


def main():
    parser = argparse.ArgumentParser(description="WEDLY Database Backup & Restore Utility")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_bak = sub.add_parser("backup")
    p_bak.add_argument("--source-url", default=None)
    p_bak.add_argument("--output", default="backups/wedly_backup.json")
    p_bak.add_argument("--native-mysql", action="store_true")

    p_res = sub.add_parser("restore")
    p_res.add_argument("--input", required=True)
    p_res.add_argument("--target-url", required=True)
    p_res.add_argument("--no-migrate", action="store_true")

    args = parser.parse_args()
    settings = get_settings()

    if args.cmd == "backup":
        src = args.source_url or settings.DATABASE_URL
        if args.native_mysql:
            run_native_mysqldump(src, args.output)
            print(f"Native mysqldump written to {args.output}")
        else:
            counts = backup_portable(src, args.output)
            print(json.dumps({"status": "backed_up", "output": args.output, "counts": counts}, indent=2))
    elif args.cmd == "restore":
        counts = restore_portable(args.input, args.target_url, apply_migrations=not args.no_migrate)
        print(json.dumps({"status": "restored", "target": args.target_url, "counts": counts}, indent=2))


if __name__ == "__main__":
    main()
