"""ExtaEasy server: one process for the web app, the LLM endpoint and the Telegram bot.

- GET  /            → the web app v0.2 (static files in webapp/: works by link and as a Telegram Mini App)
- GET  /legacy/     → the previous app (webapp-legacy/), kept for comparison
- POST /api/llm     → OpenAI call for the app (the key never reaches the browser)
- Telegram bot      → /start shows an "Open ExtaEasy" button; the chat menu button opens the app too

Run locally:  uvicorn server:app --reload
Railway:      Procfile → web: uvicorn server:app --host 0.0.0.0 --port $PORT
"""
import asyncio
import json
import logging
import os
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path

from aiogram import Bot, Dispatcher, Router
from aiogram.filters import Command, CommandStart
from aiogram.types import (FSInputFile, InlineKeyboardButton, InlineKeyboardMarkup, MenuButtonWebApp, Message,
                           ReplyKeyboardRemove, WebAppInfo)
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from fastapi.middleware.cors import CORSMiddleware

from config import BOT_TOKEN, OPENAI_API_KEY, OPENAI_MODEL
from pairing import router as pair_router

log = logging.getLogger("extaeasy")
logging.basicConfig(level=logging.INFO)

WEBAPP_URL = os.getenv("WEBAPP_URL", "").rstrip("/")  # e.g. https://extaeasy.up.railway.app
WEBAPP_DIR = Path(__file__).resolve().parent / "webapp"
LEGACY_INDEX = Path(__file__).resolve().parent / "webapp-legacy" / "index.html"
COVER = Path(__file__).resolve().parent / "assets" / "cover.png"
bot = Bot(BOT_TOKEN)
BOT_USERNAME = ""

# ---------------------------------------------------------------- bot

router = Router()


def open_kb():
    if not WEBAPP_URL:
        return None
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="Open ExtaEasy", web_app=WebAppInfo(url=WEBAPP_URL))]])


WELCOME = ("<b>ExtaEasy</b>\n"
           "Closer, every day.\n\n"
           "• <b>Today</b> — one small insight about desire and closeness\n"
           "• <b>Us</b> — a question you both answer privately, then reveal together\n"
           "• <b>Body</b> — angles, pace and positions fitted to both of your bodies\n\n"
           "Private, for adults 18+. Your partner sees an answer only when you reveal it together.")


@router.message(CommandStart())
async def start(message: Message):
    text = WELCOME if WEBAPP_URL else WELCOME + "\n\n(The app link isn’t configured yet.)"
    try:
        await message.answer_photo(FSInputFile(COVER), caption=text, parse_mode="HTML", reply_markup=open_kb())
    except Exception:
        log.exception("cover photo failed, sending text")
        await message.answer(text, parse_mode="HTML", reply_markup=open_kb())


@router.message(Command("privacy"))
async def privacy(message: Message):
    await message.answer("Your answers are stored on your device inside the app. Your partner sees an answer only when "
                         "you reveal it together. We don't read your Telegram profile or messages.")


@router.message()
async def any_message(message: Message):
    await message.answer("Everything lives in the app 👇", reply_markup=open_kb())


async def run_bot():
    global BOT_USERNAME
    dp = Dispatcher()
    dp.include_router(router)
    me = await bot.get_me()
    BOT_USERNAME = me.username
    if WEBAPP_URL:
        await bot.set_chat_menu_button(menu_button=MenuButtonWebApp(text="Open", web_app=WebAppInfo(url=WEBAPP_URL)))
    # Polling and a webhook can't coexist: if this token ever had a webhook, Telegram sends updates there, not here.
    info = await bot.get_webhook_info()
    if info.url:
        log.warning("Webhook was set to %s, removing it so polling works", info.url)
    await bot.delete_webhook(drop_pending_updates=False)
    log.info("Bot @%s polling, WEBAPP_URL=%s", BOT_USERNAME, WEBAPP_URL or "(not set)")
    await dp.start_polling(bot, handle_signals=False)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(run_bot())
    # Without this, a crash inside the bot task is silent and the web app keeps running alone.
    task.add_done_callback(lambda t: t.cancelled() or (t.exception() and log.error("BOT STOPPED: %r", t.exception())))
    yield
    task.cancel()
    await bot.session.close()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)

# ---------------------------------------------------------------- web app


@app.get("/legacy/", response_class=HTMLResponse)
async def legacy_index():
    html = LEGACY_INDEX.read_text(encoding="utf-8")
    return html.replace("__BOT_USERNAME__", BOT_USERNAME or "")


@app.get("/health")
async def health():
    return {"ok": True}

# ---------------------------------------------------------------- LLM endpoint

_hits: dict = defaultdict(deque)
LIMIT, WINDOW = 20, 60  # requests per minute per client — protects the OpenAI key from abuse

MODELS = {"quick": OPENAI_MODEL, "default": OPENAI_MODEL, "complex": OPENAI_MODEL}


def _rate_ok(key: str) -> bool:
    now, q = time.time(), _hits[key]
    while q and now - q[0] > WINDOW:
        q.popleft()
    if len(q) >= LIMIT:
        return False
    q.append(now)
    return True


@app.post("/api/llm")
async def llm(request: Request):
    if not OPENAI_API_KEY:
        raise HTTPException(503, "AI is not configured")
    client_key = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0]
    if not _rate_ok(client_key):
        raise HTTPException(429, "Too many requests")
    body = await request.json()
    inp, want_json = body.get("input"), bool(body.get("json"))
    if isinstance(inp, str):
        messages = [{"role": "user", "content": inp[:20000]}]
    elif isinstance(inp, list):
        messages = [{"role": m.get("role", "user"), "content": str(m.get("content", ""))[:20000]} for m in inp[-20:]]
    else:
        raise HTTPException(400, "bad input")

    from openai import AsyncOpenAI
    client = AsyncOpenAI(api_key=OPENAI_API_KEY)
    kwargs = {"model": MODELS.get(body.get("tier"), OPENAI_MODEL), "messages": messages, "temperature": 0.6}
    if want_json:
        kwargs["response_format"] = {"type": "json_object"}
    try:
        r = await client.chat.completions.create(**kwargs)
    except Exception:
        log.exception("openai failed")
        raise HTTPException(502, "AI error")
    text = r.choices[0].message.content or ""
    if want_json:
        try:
            return JSONResponse({"value": json.loads(text)})
        except ValueError:
            raise HTTPException(502, "AI returned invalid JSON")
    return JSONResponse({"text": text})


# ---------------------------------------------------------------- partner invites (iOS app and localhost call this cross-origin)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["POST", "OPTIONS"], allow_headers=["content-type"])
app.include_router(pair_router)


# ---------------------------------------------------------------- static app (registered last so /health and /api/* win)
app.mount("/", StaticFiles(directory=WEBAPP_DIR, html=True), name="webapp")
