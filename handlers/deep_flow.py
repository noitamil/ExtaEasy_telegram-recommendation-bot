"""Deep profile flow: menu of 5 optional blocks → "Как со мной" card → poses re-ranked with the profile."""
import html
import logging
from urllib.parse import quote

from aiogram import Bot, F, Router
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, Message

import storage
from handlers.flow_v2 import kb, show_results
from logic import llm
from logic.deep import BLOCK_BY_ID, BLOCKS, INTEREST_LEVELS, card_fallback, card_input
from logic.profile import build_profile

log = logging.getLogger(__name__)
router = Router()


class Deep(StatesGroup):
    active = State()
    free = State()


async def ensure_loaded(state: FSMContext, uid: int) -> dict:
    """After a restart FSM memory is empty — restore role/answers/deep from the database."""
    data = await state.get_data()
    if not data.get("role"):
        saved = storage.load(uid)
        if saved:
            await state.update_data(role=saved.get("role"), answers=saved.get("answers", {}),
                                    deep=saved.get("deep", {}), shown=[], liked=saved.get("liked", []))
            data = await state.get_data()
    return data


# ---------------------------------------------------------------- menu

def menu_markup(done):
    rows = [[(("✅ " if b["id"] in done else "") + b["title"], f"dp:b:{b['id']}")] for b in BLOCKS]
    rows.append([("Готово → «Как со мной» и новые позы", "dp:finish")])
    return kb(rows)


@router.callback_query(F.data == "dp:menu")
async def menu(c: CallbackQuery, state: FSMContext):
    data = await ensure_loaded(state, c.from_user.id)
    await c.answer()
    if not data.get("role"):
        return await c.message.answer("Сначала пройди короткий подбор — /start")
    await state.set_state(Deep.active)
    done = data.get("deep", {}).get("_done", [])
    await c.message.answer(
        "Углублённый профиль — любые блоки, в любом порядке, можно пропускать.\n\n"
        "В конце соберу сообщение «Как со мной», которое можно переслать партнёру, "
        "и пересчитаю позы с учётом профиля.", reply_markup=menu_markup(done))


async def back_to_menu(message: Message, state: FSMContext, uid: int):
    data = await state.get_data()
    deep = data.get("deep", {})
    storage.save(uid, deep=deep)
    await message.answer("Блок сохранён ✓", reply_markup=menu_markup(deep.get("_done", [])))


# ---------------------------------------------------------------- blocks

def q_markup(q, qi, picked=None):
    t = q["type"]
    if t == "single":
        return kb([[(o, f"dp:s:{qi}:{j}")] for j, o in enumerate(q["options"])])
    if t == "scale5":
        return kb([[(str(v), f"dp:s:{qi}:{v}") for v in range(1, 6)]])
    if t == "multi":
        picked = picked or []
        rows, row = [], []
        for j, o in enumerate(q["options"]):
            row.append((("✅ " if j in picked else "") + o, f"dp:m:{qi}:{j}"))
            if len(row) == 2:
                rows.append(row)
                row = []
        if row:
            rows.append(row)
        rows.append([("Готово" if picked else "Пропустить", f"dp:md:{qi}")])
        return kb(rows)
    return None


def q_text(q):
    if q["type"] == "scale5":
        return f"{q['text']}\n1 — {q['low']} · 5 — {q['high']}"
    return q["text"]


async def ask(message: Message, state: FSMContext):
    data = await state.get_data()
    block = BLOCK_BY_ID[data["deep_block"]]
    qi = data["deep_q"]
    if qi >= len(block["questions"]):
        return await finish_block(message, state)
    q = block["questions"][qi]
    if q["type"] == "interests":
        await state.update_data(deep_item=0)
        return await ask_interest(message, state, edit=False)
    if q["type"] == "free":
        await state.set_state(Deep.free)
        prompt = q["text"] if llm.available() else q["text"].replace("или запиши голосовое", "")
        return await message.answer(prompt, reply_markup=kb([[("Пропустить", "dp:skip")]]))
    await message.answer(q_text(q), reply_markup=q_markup(q, qi))


async def finish_block(message: Message, state: FSMContext):
    data = await state.get_data()
    deep = dict(data.get("deep", {}))
    deep["_done"] = sorted(set(deep.get("_done", [])) | {data["deep_block"]})
    await state.update_data(deep=deep)
    await state.set_state(Deep.active)
    await back_to_menu(message, state, message.chat.id)


@router.callback_query(F.data.startswith("dp:b:"))
async def start_block(c: CallbackQuery, state: FSMContext):
    await ensure_loaded(state, c.from_user.id)
    await state.set_state(Deep.active)
    await state.update_data(deep_block=c.data.split(":")[2], deep_q=0, deep_pick=[])
    await c.answer()
    await ask(c.message, state)


def _current_q(data):
    block = BLOCK_BY_ID.get(data.get("deep_block"))
    if not block or data.get("deep_q", 99) >= len(block["questions"]):
        return None
    return block["questions"][data["deep_q"]]


@router.callback_query(F.data.startswith("dp:s:"))
async def single(c: CallbackQuery, state: FSMContext):
    _, _, qi, v = c.data.split(":")
    data = await state.get_data()
    q = _current_q(data)
    if not q or int(qi) != data["deep_q"]:
        return await c.answer()
    value = int(v) if q["type"] == "scale5" else q["options"][int(v)]
    deep = dict(data.get("deep", {}))
    deep[q["id"]] = value
    await state.update_data(deep=deep, deep_q=data["deep_q"] + 1)
    await c.message.edit_text(f"{q['text']}\n→ {value}")
    await c.answer()
    await ask(c.message, state)


@router.callback_query(F.data.startswith("dp:m:"))
async def multi_toggle(c: CallbackQuery, state: FSMContext):
    _, _, qi, j = c.data.split(":")
    data = await state.get_data()
    q = _current_q(data)
    if not q or int(qi) != data["deep_q"]:
        return await c.answer()
    picked = list(data.get("deep_pick", []))
    j = int(j)
    if j in picked:
        picked.remove(j)
    elif q.get("max") and len(picked) >= q["max"]:
        return await c.answer(f"Не больше {q['max']}")
    else:
        picked.append(j)
    await state.update_data(deep_pick=picked)
    await c.message.edit_reply_markup(reply_markup=q_markup(q, int(qi), picked))
    await c.answer()


@router.callback_query(F.data.startswith("dp:md:"))
async def multi_done(c: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    q = _current_q(data)
    if not q or int(c.data.split(":")[2]) != data["deep_q"]:
        return await c.answer()
    chosen = [q["options"][j] for j in sorted(data.get("deep_pick", []))]
    deep = dict(data.get("deep", {}))
    deep[q["id"]] = chosen
    await state.update_data(deep=deep, deep_q=data["deep_q"] + 1, deep_pick=[])
    await c.message.edit_text(f"{q['text']}\n→ {', '.join(chosen) or 'пропущено'}")
    await c.answer()
    await ask(c.message, state)


# ---------------------------------------------------------------- interests (one item at a time, same message)

async def ask_interest(message: Message, state: FSMContext, edit: bool):
    data = await state.get_data()
    q = _current_q(data)
    i = data.get("deep_item", 0)
    items = q["items"]
    text = f"Интересы · {i + 1}/{len(items)}\n\n<b>{html.escape(items[i])}</b>"
    markup = kb([[(lvl, f"dp:i:{i}:{n}")] for n, lvl in enumerate(INTEREST_LEVELS)] + [[("Пропустить", f"dp:i:{i}:x")]])
    if edit:
        await message.edit_text(text, parse_mode="HTML", reply_markup=markup)
    else:
        await message.answer("Ответы про интересы не попадут в сообщение партнёру, пока ты сама/сам их не включишь.")
        await message.answer(text, parse_mode="HTML", reply_markup=markup)


@router.callback_query(F.data.startswith("dp:i:"))
async def interest(c: CallbackQuery, state: FSMContext):
    _, _, i, lvl = c.data.split(":")
    data = await state.get_data()
    q = _current_q(data)
    if not q or q["type"] != "interests" or int(i) != data.get("deep_item", 0):
        return await c.answer()
    deep = dict(data.get("deep", {}))
    ints = dict(deep.get("interests", {}))
    if lvl != "x":
        ints[q["items"][int(i)]] = INTEREST_LEVELS[int(lvl)]
    deep["interests"] = ints
    nxt = int(i) + 1
    await state.update_data(deep=deep, deep_item=nxt)
    await c.answer()
    if nxt < len(q["items"]):
        return await ask_interest(c.message, state, edit=True)
    await c.message.edit_text(f"Интересы — готово ✓ ({len(ints)} из {len(q['items'])})")
    await state.update_data(deep_q=data["deep_q"] + 1)
    await ask(c.message, state)


# ---------------------------------------------------------------- free text / voice

async def save_free(message: Message, state: FSMContext, text: str):
    if await llm.is_flagged(text):
        return await message.answer("Это я не смогу учесть. Попробуй описать по-другому или пропусти.",
                                    reply_markup=kb([[("Пропустить", "dp:skip")]]))
    data = await state.get_data()
    deep = dict(data.get("deep", {}))
    deep["free"] = (deep.get("free", "") + "\n" + text).strip()[:2000]
    await state.update_data(deep=deep)
    await message.answer("Записала ✓ Можешь добавить ещё или нажми «Дальше».",
                         reply_markup=kb([[("Дальше", "dp:skip")]]))


@router.message(Deep.free, F.voice)
async def free_voice(message: Message, state: FSMContext, bot: Bot):
    if not llm.available():
        return await message.answer("Голосовые пока выключены — напиши текстом.")
    try:
        buf = await bot.download(message.voice)
        text = await llm.transcribe(buf.read(), "voice.ogg")
    except Exception:
        log.exception("transcribe failed")
        text = None
    if not text:
        return await message.answer("Не получилось разобрать голосовое — попробуй ещё раз или напиши текстом.")
    await save_free(message, state, text)


@router.message(Deep.free, F.text)
async def free_text(message: Message, state: FSMContext):
    await save_free(message, state, message.text)


@router.callback_query(F.data == "dp:skip")
async def skip_free(c: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    await state.set_state(Deep.active)
    await state.update_data(deep_q=data.get("deep_q", 0) + 1)
    await c.answer()
    await ask(c.message, state)


# ---------------------------------------------------------------- card + re-ranked poses

async def card_message(message: Message, state: FSMContext, uid: int):
    data = await state.get_data()
    deep = data.get("deep", {})
    include = bool(data.get("card_interests", False))
    tone = data.get("card_tone", "")
    role = data.get("role", "female")
    said = build_profile(data.get("answers", {}), role)["said"]
    await message.bot.send_chat_action(message.chat.id, "typing")
    text = await llm.make_card(said, card_input(deep, include), role, tone) or card_fallback(deep, include)
    storage.save(uid, deep=deep, card=text)

    me = await message.bot.me()
    share = f"https://t.me/share/url?url={quote('https://t.me/' + me.username)}&text={quote(text[:1500])}"
    has_ints = bool(deep.get("interests"))
    rows = [[("📤 Переслать партнёру", "url:" + share)]]
    if has_ints:
        rows.append([("Убрать интересы" if include else "Добавить интересы", "dp:ci")])
    rows.append([("Мягче", "dp:t:softer"), ("Смелее", "dp:t:bolder")])
    rows.append([("🔥 Позы с учётом профиля", "dp:poses")])
    await message.answer(f"<blockquote>{html.escape(text)}</blockquote>\n"
                         "Нажми и удерживай, чтобы скопировать, или перешли кнопкой.",
                         parse_mode="HTML", reply_markup=kb(rows))


@router.callback_query(F.data == "dp:finish")
async def finish(c: CallbackQuery, state: FSMContext):
    await ensure_loaded(state, c.from_user.id)
    await c.answer()
    await card_message(c.message, state, c.from_user.id)


@router.callback_query(F.data == "dp:ci")
async def toggle_interests(c: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    await state.update_data(card_interests=not data.get("card_interests", False))
    await c.answer()
    await card_message(c.message, state, c.from_user.id)


@router.callback_query(F.data.startswith("dp:t:"))
async def tone(c: CallbackQuery, state: FSMContext):
    await state.update_data(card_tone=c.data.split(":")[2])
    await c.answer()
    await card_message(c.message, state, c.from_user.id)


@router.callback_query(F.data == "dp:poses")
async def poses(c: CallbackQuery, state: FSMContext):
    data = await ensure_loaded(state, c.from_user.id)
    await state.update_data(shown=list(data.get("described", [])))  # re-rank from scratch
    await c.answer()
    await c.message.answer("С учётом твоего профиля 👇")
    await show_results(c.message, state, more=True)
