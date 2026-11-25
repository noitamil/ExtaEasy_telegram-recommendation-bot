"""Persistent storage (SQLite). Survives restarts/deploys when DB_PATH points to a volume.

Sensitive answers are encrypted with Fernet when DATA_KEY is set (generate once with
`python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`).
Without DATA_KEY data is stored unencrypted and a warning is logged — fine locally, not in production.
"""
import json
import logging
import os
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from typing import Any, Dict, Optional

log = logging.getLogger(__name__)

DB_PATH = os.getenv("DB_PATH", str(Path(__file__).resolve().parent / "data" / "extaeasy.db"))
DATA_KEY = os.getenv("DATA_KEY", "").strip()

_fernet = None
if DATA_KEY:
    try:
        from cryptography.fernet import Fernet
        _fernet = Fernet(DATA_KEY.encode())
    except Exception:
        log.exception("DATA_KEY is set but invalid — storing data unencrypted")
else:
    log.warning("DATA_KEY not set — profile data is stored unencrypted")

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    tg_id      INTEGER PRIMARY KEY,
    age_ok     INTEGER NOT NULL DEFAULT 0,
    data       TEXT,              -- encrypted json: role, answers, deep, card settings
    updated_at INTEGER NOT NULL
);
"""


def _conn():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    return sqlite3.connect(DB_PATH)


def init():
    with closing(_conn()) as c:
        c.executescript(SCHEMA)
        c.commit()


def _enc(obj: Dict[str, Any]) -> str:
    raw = json.dumps(obj, ensure_ascii=False)
    return _fernet.encrypt(raw.encode()).decode() if _fernet else raw


def _dec(s: Optional[str]) -> Dict[str, Any]:
    if not s:
        return {}
    try:
        raw = _fernet.decrypt(s.encode()).decode() if _fernet else s
        return json.loads(raw)
    except Exception:
        log.exception("could not read user data")
        return {}


def age_ok(tg_id: int) -> bool:
    with closing(_conn()) as c:
        row = c.execute("SELECT age_ok FROM users WHERE tg_id=?", (tg_id,)).fetchone()
    return bool(row and row[0])


def set_age_ok(tg_id: int):
    with closing(_conn()) as c:
        c.execute("INSERT INTO users (tg_id, age_ok, updated_at) VALUES (?, 1, ?) "
                  "ON CONFLICT(tg_id) DO UPDATE SET age_ok=1, updated_at=excluded.updated_at",
                  (tg_id, int(time.time())))
        c.commit()


def load(tg_id: int) -> Dict[str, Any]:
    with closing(_conn()) as c:
        row = c.execute("SELECT data FROM users WHERE tg_id=?", (tg_id,)).fetchone()
    return _dec(row[0]) if row else {}


def save(tg_id: int, **fields):
    """Merge fields into the user's stored data."""
    data = load(tg_id)
    data.update(fields)
    with closing(_conn()) as c:
        c.execute("INSERT INTO users (tg_id, data, updated_at) VALUES (?, ?, ?) "
                  "ON CONFLICT(tg_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
                  (tg_id, _enc(data), int(time.time())))
        c.commit()


def forget(tg_id: int):
    with closing(_conn()) as c:
        c.execute("DELETE FROM users WHERE tg_id=?", (tg_id,))
        c.commit()
