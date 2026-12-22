"""Partner invites by code: /api/pair/create | join | submit | status.

Same contract as the app's src/ui/pair.js. Each side gets its own secret token; the code alone only lets
someone join once. A record is deleted as soon as both phones have fetched the merged answers, and any
unfinished invite expires after 7 days. Stored as one JSON file in DATA_DIR (put a Railway volume there
so invites survive a redeploy).
"""
import json
import os
import secrets
import threading
import time
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
TTL = 7 * 24 * 3600
MAX_PART = 8000
DATA = Path(os.getenv("DATA_DIR", "/tmp")) / "pairs.json"
_lock = threading.Lock()
router = APIRouter(prefix="/api/pair")


def _load():
    try:
        recs = json.loads(DATA.read_text())
    except Exception:
        return {}
    now = time.time()
    return {k: v for k, v in recs.items() if now - v.get("created", 0) < TTL}


def _save(recs):
    DATA.parent.mkdir(parents=True, exist_ok=True)
    tmp = DATA.with_suffix(".tmp")
    tmp.write_text(json.dumps(recs))
    tmp.replace(DATA)


def _code():
    s = "".join(secrets.choice(ALPHABET) for _ in range(6))
    return f"{s[:3]}-{s[3:]}"


def _norm(code):
    s = "".join(c for c in str(code or "").upper() if c.isalnum())
    if len(s) != 6 or any(c not in ALPHABET for c in s):
        return None
    return f"{s[:3]}-{s[3:]}"


def _clean(part):
    if not isinstance(part, dict):
        return None
    return part if len(json.dumps(part)) <= MAX_PART else None


def _side(role):
    return "giver" if role == "giver" else "receiver"


def err(code, status):
    return JSONResponse({"error": code}, status_code=status)


async def _body(request: Request):
    try:
        b = await request.json()
        return b if isinstance(b, dict) else {}
    except Exception:
        return {}


@router.post("/create")
async def create(request: Request):
    b = await _body(request)
    part, shared = _clean(b.get("part")), _clean(b.get("shared"))
    if part is None or shared is None:
        return err("bad_request", 400)
    side = _side(b.get("role"))
    other = "receiver" if side == "giver" else "giver"
    token = secrets.token_hex(18)
    with _lock:
        recs = _load()
        code = _code()
        while code in recs:
            code = _code()
        recs[code] = {"created": time.time(), "shared": shared, "sides": {side: {"token": token, "part": part, "fetched": False}, other: None}}
        _save(recs)
    return {"code": code, "token": token, "side": side}


@router.post("/{action}")
async def act(action: str, request: Request):
    b = await _body(request)
    code = _norm(b.get("code"))
    with _lock:
        recs = _load()
        rec = recs.get(code) if code else None
        if not rec:
            return err("not_found", 404)
        if action == "join":
            free = next((s for s, v in rec["sides"].items() if not v), None)
            if not free:
                return err("already_joined", 409)
            token = secrets.token_hex(18)
            rec["sides"][free] = {"token": token, "part": None, "fetched": False}
            _save(recs)
            return {"code": code, "token": token, "side": free, "shared": rec["shared"]}
        mine = next(((s, v) for s, v in rec["sides"].items() if v and b.get("token") and secrets.compare_digest(v["token"], str(b.get("token")))), None)
        if not mine:
            return err("forbidden", 403)
        side, me = mine
        if action == "submit":
            part = _clean(b.get("part"))
            if part is None:
                return err("bad_request", 400)
            me["part"] = part
            _save(recs)
            return {"ok": True}
        if action == "status":
            r, g = rec["sides"].get("receiver"), rec["sides"].get("giver")
            joined = bool(r and g)
            complete = bool(r and g and r.get("part") and g.get("part"))
            if not complete:
                return {"joined": joined, "complete": complete}
            me["fetched"] = True
            out = {"joined": joined, "complete": True, "side": side, "shared": rec["shared"], "receiver": r["part"], "giver": g["part"]}
            if r["fetched"] and g["fetched"]:
                del recs[code]  # both phones have their copy -> nothing stays on the server
            _save(recs)
            return out
    return err("not_found", 404)
