"""ExtaEasy v2 flow: role → 7-question comfort profile → (optional) describe a favourite pose
by text/voice → 3 recommendation cards with "why it fits you" → like / more / size / share."""
import html
import logging
from urllib.parse import quote

from aiogram import Bot, F, Router
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

import storage
from logic import llm
from logic.deep import merge, pose_effects
from logic.poses_db import POSES
from logic.profile import build_profile, quiz_for
from logic.recommender import KEY_RU, recommend
from logic.vectors import pose_dict

log = logging.getLogger(__name__)
router = Router()
BY_ID = {p["id"]: p for p in POSES}

LENGTHS = [("до 13 см", 12.0), ("13–16 см", 14.5), ("16–19 см", 17.5), ("больше 19 см", 20.0)]
GIRTHS = [("до 11 см", 10.5), ("11–13 см", 12.0), ("13–15 см", 14.0), ("больше 15 см", 15.5)]


class V2(StatesGroup):
    quiz = State()
    describe = State()
    result = State()


def kb(rows):
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t, url=d[4:]) if d.startswith("url:") else
         InlineKeyboardButton(text=t, callback_data=d) for t, d in row] for row in rows])


def render(text: str) -> str:
    return (text or "").replace("{you}", "партнёрша").replace("{partner}", "партнёр")


# ---------------------------------------------------------------- start / role

START_TEXT = ("Привет! Это ExtaEasy 🫶\n\n"
              "Помогу подобрать новые позы под ваши тела и предпочтения — и объясню, "
              "<b>почему</b> каждая подходит именно вам.\n\n"
              "Несколько коротких вопросов про тебя — около минуты. Ответы видишь только ты.\n"
              "Если захотите, потом можно позвать партнёра.")


async def send_start(message: Message, state: FSMContext):
    await state.clear()
    await message.answer(START_TEXT, parse_mode="HTML", reply_markup=kb([[("Подобрать позы", "v2:go")]]))


@router.callback_query(F.data == "v2:go")
async def go(c: CallbackQuery, state: FSMContext):
    await state.clear()
    await c.message.answer("Расскажи о себе — каждый отвечает только про свои ощущения.", reply_markup=kb([
        [("Я девушка", "v2:role:female"), ("Я парень", "v2:role:male")]]))
    await c.answer()


@router.callback_query(F.data.startswith("v2:role:"))
async def pick_role(c: CallbackQuery, state: FSMContext):
    role = c.data.split(":")[2]
    await state.set_state(V2.quiz)
    await state.update_data(role=role, answers={}, multi_pick=[], favourites=[], descriptions=[], shown=[], described=[], liked=[], size=None, fav_pick=[])
    await c.message.edit_text("Ты: " + ("девушка" if role == "female" else "парень"))
    await send_question(c.message, state, 0)
    await c.answer()


# ---------------------------------------------------------------- quiz

def q_header(quiz, i):
    return f"{i + 1}/{len(quiz)} · {quiz[i]['text']}"


def q_markup(q, i, picked=None):
    if q["type"] == "multi":
        picked = picked or []
        rows = [[(("✅ " if j in picked else "") + label, f"v2:m:{i}:{j}")] for j, (label, _) in enumerate(q["options"])]
        rows.append([("Готово" if picked else "Ничего из этого", f"v2:md:{i}")])
        return kb(rows)
    return kb([[(label, f"v2:q:{i}:{j}")] for j, (label, _) in enumerate(q["options"])])


async def send_question(message: Message, state: FSMContext, i: int):
    data = await state.get_data()
    quiz = quiz_for(data.get("role", "female"))
    await message.answer(q_header(quiz, i), reply_markup=q_markup(quiz[i], i))


async def next_or_finish(c: CallbackQuery, state: FSMContext, i: int):
    data = await state.get_data()
    if i + 1 < len(quiz_for(data.get("role", "female"))):
        return await send_question(c.message, state, i + 1)
    await after_quiz(c.message, state)


@router.callback_query(V2.quiz, F.data.startswith("v2:q:"))
async def answer(c: CallbackQuery, state: FSMContext):
    _, _, i, j = c.data.split(":")
    i, j = int(i), int(j)
    data = await state.get_data()
    quiz = quiz_for(data.get("role", "female"))
    answers = dict(data.get("answers", {}))
    if quiz[i]["id"] in answers:  # stale tap on an already answered question
        return await c.answer()
    answers[quiz[i]["id"]] = j
    await state.update_data(answers=answers)
    await c.message.edit_text(f"{q_header(quiz, i)}\n→ {quiz[i]['options'][j][0]}")
    await c.answer()
    await next_or_finish(c, state, i)


@router.callback_query(V2.quiz, F.data.startswith("v2:m:"))
async def multi_toggle(c: CallbackQuery, state: FSMContext):
    _, _, i, j = c.data.split(":")
    i, j = int(i), int(j)
    data = await state.get_data()
    quiz = quiz_for(data.get("role", "female"))
    if quiz[i]["id"] in data.get("answers", {}):
        return await c.answer()
    picked = list(data.get("multi_pick", []))
    picked.remove(j) if j in picked else picked.append(j)
    await state.update_data(multi_pick=picked)
    await c.message.edit_reply_markup(reply_markup=q_markup(quiz[i], i, picked))
    await c.answer()


@router.callback_query(V2.quiz, F.data.startswith("v2:md:"))
async def multi_done(c: CallbackQuery, state: FSMContext):
    i = int(c.data.split(":")[2])
    data = await state.get_data()
    quiz = quiz_for(data.get("role", "female"))
    answers = dict(data.get("answers", {}))
    if quiz[i]["id"] in answers:
        return await c.answer()
    picked = sorted(data.get("multi_pick", []))
    answers[quiz[i]["id"]] = picked
    await state.update_data(answers=answers, multi_pick=[])
    chosen = ", ".join(quiz[i]["options"][j][0] for j in picked) or "ничего"
    await c.message.edit_text(f"{q_header(quiz, i)}\n→ {chosen}")
    await c.answer()
    await next_or_finish(c, state, i)


async def after_quiz(message: Message, state: FSMContext):
    await state.set_state(V2.describe)
    if llm.available():
        text = ("Последний шаг — по желанию, но так подбор будет точнее.\n\n"
                "Расскажи, в каких позах тебе уже комфортно: <b>опиши текстом или голосовым</b> "
                "(например: «я сверху, наклонившись вперёд, медленно и неглубоко») или выбери из списка.")
    else:
        text = ("Последний шаг — по желанию, но так подбор будет точнее.\n\n"
                "Отметь позы, в которых тебе уже комфортно.")
    await message.answer(text, parse_mode="HTML", reply_markup=kb([
        [("Выбрать из списка", "v2:fav")], [("Пропустить → к позам", "v2:results")]]))


# ---------------------------------------------------------------- favourites from a list

FAV_IDS = ["P0001", "P0003", "P0004", "P0006", "P0008", "P0009", "P0010",
           "P0011", "P0012", "P0016", "P0021", "P0026", "P0031"]


def fav_markup(picked):
    rows, row = [], []
    for pid in FAV_IDS:
        row.append((("✅ " if pid in picked else "") + BY_ID[pid]["name"], f"v2:fv:{pid}"))
        if len(row) == 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    rows.append([("Готово → к позам" if picked else "Пропустить → к позам", "v2:fvd")])
    return kb(rows)


@router.callback_query(F.data == "v2:fav")
async def fav_open(c: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    await c.message.answer("В каких позах тебе уже комфортно? Можно отметить несколько.",
                           reply_markup=fav_markup(data.get("fav_pick", [])))
    await c.answer()


@router.callback_query(F.data.startswith("v2:fv:"))
async def fav_toggle(c: CallbackQuery, state: FSMContext):
    pid = c.data.split(":")[2]
    data = await state.get_data()
    picked = list(data.get("fav_pick", []))
    picked.remove(pid) if pid in picked else picked.append(pid)
    await state.update_data(fav_pick=picked)
    await c.message.edit_reply_markup(reply_markup=fav_markup(picked))
    await c.answer()


@router.callback_query(F.data == "v2:fvd")
async def fav_done(c: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    picked = [p for p in data.get("fav_pick", []) if p in BY_ID]
    if picked:
        await state.update_data(
            favourites=data.get("favourites", []) + [pose_dict(BY_ID[p]) for p in picked],
            shown=data.get("shown", []) + picked,
            described=data.get("described", []) + picked,
            descriptions=data.get("descriptions", []) + ["Комфортно в позах: " + ", ".join(BY_ID[p]["name"] for p in picked)],
            fav_pick=[])
        await c.message.edit_text("Учла: " + ", ".join(BY_ID[p]["name"] for p in picked) + " — их повторно не предложу.")
    await c.answer()
    await show_results(c.message, state)


# ---------------------------------------------------------------- describe (text / voice)

@router.message(V2.describe, F.voice)
async def describe_voice(message: Message, state: FSMContext, bot: Bot):
    if not llm.available():
        return await message.answer("Описание голосом пока выключено — выбери позы из списка выше.")
    await message.bot.send_chat_action(message.chat.id, "typing")
    try:
        buf = await bot.download(message.voice)
        text = await llm.transcribe(buf.read(), "voice.ogg")
    except Exception:
        log.exception("transcribe failed")
        text = None
    if not text:
        return await message.answer("Не получилось разобрать голосовое. Попробуй ещё раз или напиши текстом.")
    await handle_description(message, state, text)


@router.message(V2.describe, F.text)
async def describe_text(message: Message, state: FSMContext):
    if not llm.available():
        return await message.answer("Описание текстом пока выключено — выбери позы из списка выше.")
    await message.bot.send_chat_action(message.chat.id, "typing")
    await handle_description(message, state, message.text)


async def handle_description(message: Message, state: FSMContext, text: str):
    parsed = await llm.parse_description(text, POSES)
    if not parsed:
        return await message.answer("Не совсем поняла. Попробуй описать чуть подробнее: кто где, угол, глубина, темп.",
                                    reply_markup=kb([[("Пропустить → к позам", "v2:results")]]))
    data = await state.get_data()
    favourites = data.get("favourites", []) + [parsed["vector"]]
    descriptions = data.get("descriptions", []) + [text]
    new_ids = [parsed["pose_id"]] if parsed["pose_id"] else []
    await state.update_data(favourites=favourites, descriptions=descriptions,
                            shown=data.get("shown", []) + new_ids,
                            described=data.get("described", []) + new_ids)
    lines = ["Поняла 👌"]
    if parsed["summary"]:
        lines.append(html.escape(parsed["summary"]))
    if parsed["pose_name"]:
        lines.append(f"Больше всего похоже на «{html.escape(parsed['pose_name'])}» — её не буду предлагать повторно.")
    if "depth" in parsed["unclear"]:
        lines.append("Про глубину не поняла — учту ответ из вопроса 1.")
    await message.answer("\n".join(lines), parse_mode="HTML", reply_markup=kb([
        [("Добавить ещё одну", "v2:more_desc")], [("Выбрать из списка", "v2:fav")], [("Показать позы", "v2:results")]]))


@router.callback_query(F.data == "v2:more_desc")
async def more_desc(c: CallbackQuery, state: FSMContext):
    await state.set_state(V2.describe)
    await c.message.answer("Опиши ещё одну позу — текстом или голосом.")
    await c.answer()


# ---------------------------------------------------------------- results

def why_template(item) -> str:
    parts = []
    if item["reasons"]:
        parts.append("Подходит по: " + ", ".join(KEY_RU[k] for k in item["reasons"]) + ".")
    if item["cautions"]:
        parts.append("Осторожно: " + ", ".join(KEY_RU[k] for k in item["cautions"]) + " — двигайтесь медленнее.")
    return " ".join(parts)


def card_text(item, why: str) -> str:
    p = item["pose"]
    lines = [f"<b>{html.escape(p['name'])}</b> · {html.escape(item['range_label'])}"]
    if p.get("desc_ru"):
        lines.append(html.escape(render(p["desc_ru"])))
    if why:
        lines.append(f"\n💡 <b>Почему тебе:</b> {html.escape(why)}")
    how = p.get("how_ru") or []
    if how:
        lines.append("")
        lines += [f"{n}) {html.escape(render(s))}" for n, s in enumerate(how[:3], 1)]
    return "\n".join(lines)


async def share_url(bot: Bot) -> str:
    me = await bot.me()
    text = "Нашла бота, который подбирает позы под нас двоих и объясняет почему. Пройдёшь? 🫶"
    return f"https://t.me/share/url?url={quote('https://t.me/' + me.username)}&text={quote(text)}"


async def show_results(message: Message, state: FSMContext, more: bool = False):
    await state.set_state(V2.result)
    data = await state.get_data()
    role = data.get("role", "female")
    profile = build_profile(data.get("answers", {}), role)
    deep = data.get("deep") or storage.load(message.chat.id).get("deep")
    if deep:
        profile = merge(profile, pose_effects(deep, role))
    storage.save(message.chat.id, role=role, answers=data.get("answers", {}), liked=data.get("liked", []))
    size = tuple(data["size"]) if data.get("size") else None
    items = recommend(profile, POSES, favourites=data.get("favourites"), size=size,
                      exclude=set(data.get("shown", [])), n=3)
    if not items:
        return await message.answer("Я показала все подходящие варианты 🙂",
                                    reply_markup=kb([[("Пройти заново", "v2:go")]]))
    await message.bot.send_chat_action(message.chat.id, "typing")
    whys = await llm.explain(items, profile["said"], data.get("descriptions", []), data.get("role", "female"))

    if not more:
        await message.answer("Вот 3 позы, которые вероятнее всего будут комфортны 🔥")
        for note in profile["notes"]:
            await message.answer("ℹ️ " + note)
    liked = set(data.get("liked", []))
    for it in items:
        pid = it["pose"]["id"]
        why = whys.get(pid) or why_template(it)
        btn = "❤️ В списке «хочу попробовать»" if pid in liked else "🤍 Хочу попробовать"
        await message.answer(card_text(it, why), parse_mode="HTML", reply_markup=kb([[(btn, f"v2:like:{pid}")]]))

    await state.update_data(shown=data.get("shown", []) + [it["pose"]["id"] for it in items])
    await message.answer("Что дальше?", reply_markup=kb([
        [("🔄 Ещё 3 варианта", "v2:more")],
        [("🧩 Углубить профиль → «Как со мной»", "dp:menu")],
        [("📏 Уточнить по размеру", "v2:size")],
        [("📤 Позвать партнёра", "url:" + await share_url(message.bot))],
        [("❤️ Мой список", "v2:liked"), ("↩️ Заново", "v2:go")],
    ]))


@router.callback_query(F.data == "v2:results")
async def results_cb(c: CallbackQuery, state: FSMContext):
    await c.answer()
    await show_results(c.message, state)


@router.callback_query(F.data == "v2:more")
async def more_cb(c: CallbackQuery, state: FSMContext):
    await c.answer()
    await show_results(c.message, state, more=True)


@router.callback_query(F.data.startswith("v2:like:"))
async def like_cb(c: CallbackQuery, state: FSMContext):
    pid = c.data.split(":")[2]
    data = await state.get_data()
    liked = list(data.get("liked", []))
    if pid in liked:
        liked.remove(pid)
        btn, note = "🤍 Хочу попробовать", "Убрала из списка"
    else:
        liked.append(pid)
        btn, note = "❤️ В списке «хочу попробовать»", "Добавила в список ❤️"
    await state.update_data(liked=liked)
    storage.save(c.from_user.id, liked=liked)
    await c.message.edit_reply_markup(reply_markup=kb([[(btn, f"v2:like:{pid}")]]))
    await c.answer(note)


@router.callback_query(F.data == "v2:liked")
async def liked_cb(c: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    names = [BY_ID[p]["name"] for p in data.get("liked", []) if p in BY_ID]
    await c.answer()
    await c.message.answer("❤️ Хочу попробовать:\n" + "\n".join(f"— {n}" for n in names) if names
                           else "Список пока пуст — нажми 🤍 под позой, которая понравилась.")


# ---------------------------------------------------------------- size refinement (optional)

@router.callback_query(F.data == "v2:size")
async def size_start(c: CallbackQuery, state: FSMContext):
    await c.answer()
    await c.message.answer("Примерная длина:", reply_markup=kb([[(t, f"v2:sl:{v}")] for t, v in LENGTHS]))


@router.callback_query(F.data.startswith("v2:sl:"))
async def size_len(c: CallbackQuery, state: FSMContext):
    await state.update_data(size_len=float(c.data.split(":")[2]))
    await c.message.edit_text("Длина учтена ✓")
    await c.message.answer("Примерный обхват:", reply_markup=kb([[(t, f"v2:sg:{v}")] for t, v in GIRTHS]))
    await c.answer()


@router.callback_query(F.data.startswith("v2:sg:"))
async def size_girth(c: CallbackQuery, state: FSMContext):
    girth = float(c.data.split(":")[2])
    data = await state.get_data()
    width = girth / 3.14159  # circumference → diameter, as in v1
    # re-rank from scratch with size; keep only the described poses excluded
    await state.update_data(size=[data.get("size_len", 16.0), width], shown=list(data.get("described", [])))
    await c.message.edit_text("Обхват учтён ✓ Пересчитываю…")
    await c.answer()
    await show_results(c.message, state, more=True)


# ---------------------------------------------------------------- fallback (keep last)

@router.message(F.text | F.voice)
async def fallback(message: Message, state: FSMContext):
    current = await state.get_state()
    if current == V2.quiz.state:
        return await message.answer("Ответь кнопкой под вопросом 🙂")
    await message.answer("Нажми /start, чтобы подобрать позы.")
