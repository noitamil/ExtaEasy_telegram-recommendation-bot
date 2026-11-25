"""OpenAI layer. The formula ranks; the LLM only (1) turns free text/voice into pose
parameters and (2) explains results using the parameters that drove the score.
Everything degrades gracefully when OPENAI_API_KEY is missing."""
import io
import json
import logging
from typing import Any, Dict, List, Optional

from config import OPENAI_API_KEY, OPENAI_MODEL, OPENAI_TRANSCRIBE_MODEL
from logic.recommender import KEY_RU
from logic.vectors import VECTOR_KEYS, clamp01, pose_dict

log = logging.getLogger(__name__)
_client = None


def available() -> bool:
    return bool(OPENAI_API_KEY) and OPENAI_API_KEY.startswith("sk-")


def _get():
    global _client
    if _client is None:
        from openai import AsyncOpenAI
        _client = AsyncOpenAI(api_key=OPENAI_API_KEY)
    return _client


SAFETY = (
    "Тон: бережный, взрослый, без пошлости и без откровенных описаний — язык сексуального велнеса. "
    "Не ставь диагнозов, не упоминай типы таза, не придумывай фактов о теле. "
    "Если человек упоминает боль — мягко посоветуй обратиться к гинекологу или врачу."
)


async def transcribe(data: bytes, filename: str = "voice.ogg") -> Optional[str]:
    """Audio is processed in memory only and never stored."""
    if not available():
        return None
    f = io.BytesIO(data)
    f.name = filename
    r = await _get().audio.transcriptions.create(model=OPENAI_TRANSCRIBE_MODEL, file=f)
    return (r.text or "").strip() or None


def _catalog(poses: List[Dict[str, Any]]) -> str:
    lines = []
    for p in poses:
        ranges = "; ".join(f"{r['id']}={r['label']}" for r in p.get("ranges", []))
        lines.append(f"{p['id']} | {p['name']} | {','.join(p.get('tags', []))} | {ranges}")
    return "\n".join(lines)


PARSE_SYSTEM = (
    "Ты переводишь описание позы для секса в параметры рекомендательной модели. "
    "Параметры от 0 до 1 (tilt от -1 до 1): " + ", ".join(f"{k} — {KEY_RU[k]}" for k in VECTOR_KEYS) + ". "
    "Найди ближайшую позу из каталога и вариант исполнения. Заполни только те параметры, о которых "
    "в описании есть информация; остальные не включай. Ответ — строго JSON: "
    '{"pose_id": "P00xx" или null, "range_id": "Rx" или null, "vector": {...}, '
    '"confidence": 0..1, "unclear": ["depth", ...], "summary": "одна фраза: что человеку нравится"}. '
    + SAFETY
)


async def parse_description(text: str, poses: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not available():
        return None
    try:
        r = await _get().chat.completions.create(
            model=OPENAI_MODEL, response_format={"type": "json_object"}, temperature=0.2,
            messages=[{"role": "system", "content": PARSE_SYSTEM},
                      {"role": "user", "content": f"Каталог:\n{_catalog(poses)}\n\nОписание:\n{text}"}])
        data = json.loads(r.choices[0].message.content)
    except Exception:
        log.exception("parse_description failed")
        return None

    by_id = {p["id"]: p for p in poses}
    pose = by_id.get(data.get("pose_id"))
    vec = pose_dict(pose, data.get("range_id")) if pose else {}
    for k, val in (data.get("vector") or {}).items():  # stated details override the catalogue pose
        if k in VECTOR_KEYS:
            try:
                val = float(val)
            except (TypeError, ValueError):
                continue
            vec[k] = max(-1.0, min(1.0, val)) if k == "tilt" else clamp01(val)
    if not vec:
        return None
    return {"vector": vec, "pose_id": pose["id"] if pose else None,
            "pose_name": pose["name"] if pose else None,
            "confidence": float(data.get("confidence") or 0.5),
            "unclear": [u for u in (data.get("unclear") or []) if u in VECTOR_KEYS],
            "summary": data.get("summary") or ""}


EXPLAIN_SYSTEM = (
    "Ты объясняешь, почему каждая рекомендованная поза подходит человеку. "
    "Опирайся ТОЛЬКО на переданные причины (параметры, которые дали плюс в расчёте) и на слова человека. "
    "Не меняй порядок поз и не добавляй новых. Пиши с точки зрения того, кто отвечал: девушке — про её "
    "ощущения и контроль, парню — про его комфорт (темп, нагрузка, ведение) и про то, как сделать хорошо партнёрше. "
    "Для каждой позы: 2 предложения «почему тебе» + 1 короткий совет, "
    "как подстроить позу под себя. Обращайся на «ты». Ответ — JSON {\"P00xx\": \"текст\", ...}. " + SAFETY
)


async def explain(items: List[Dict[str, Any]], said: Dict[str, str], descriptions: List[str],
                  role: str) -> Dict[str, str]:
    if not available() or not items:
        return {}
    payload = {
        "кто отвечает": "девушка, отвечала про свои ощущения" if role == "female" else "парень, отвечал про свои ощущения",
        "ответы квиза": said,
        "описания любимых поз": descriptions,
        "позы": [{"id": it["pose"]["id"], "название": it["pose"]["name"], "вариант": it["range_label"],
                  "причины": [KEY_RU[k] for k in it["reasons"]],
                  "осторожно": [KEY_RU[k] for k in it["cautions"]],
                  "описание": it["pose"].get("desc_ru", "")} for it in items],
    }
    try:
        r = await _get().chat.completions.create(
            model=OPENAI_MODEL, response_format={"type": "json_object"}, temperature=0.5,
            messages=[{"role": "system", "content": EXPLAIN_SYSTEM},
                      {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}])
        data = json.loads(r.choices[0].message.content)
        return {k: str(v) for k, v in data.items() if isinstance(v, (str, int, float))}
    except Exception:
        log.exception("explain failed")
        return {}


# ---------------------------------------------------------------- moderation + "Как со мной" card

async def is_flagged(text: str) -> bool:
    """OpenAI moderation for free text/voice. Blocks sexual content involving minors and
    violence; ordinary adult preferences pass."""
    if not available() or not text:
        return False
    try:
        r = await _get().moderations.create(model="omni-moderation-latest", input=text)
        cats = r.results[0].categories
        return bool(getattr(cats, "sexual_minors", False) or getattr(cats, "violence", False)
                    or getattr(cats, "self_harm", False))
    except Exception:
        log.exception("moderation failed")
        return False


CARD_SYSTEM = (
    "Ты помогаешь человеку рассказать партнёру о себе. Напиши сообщение «Как со мной» от первого лица, "
    "которое человек скопирует и отправит партнёру. До 120 слов, короткие пункты с «•». "
    "Структура: что меня заводит и как начинать · как мне предлагать новое · как сказать, если что-то не так · "
    "(если переданы интересы) что мне интересно попробовать и мои границы. "
    "Используй ТОЛЬКО переданные ответы, ничего не придумывай. Интересы подавай как «давай обсудим», "
    "с акцентом на согласие и стоп-слово. Без откровенных описаний и без пошлости — это инструкция к человеку, "
    "а не эротика. Если человек отметил, что ему трудно говорить о желаниях, добавь одну тёплую строку о том, "
    "что ему проще, когда партнёр сам спрашивает. Ответ — только текст сообщения, первая строка «Как со мной 🫶»."
)


async def make_card(entry_said: Dict[str, str], deep_data: Dict[str, Any], role: str, tone: str = "") -> Optional[str]:
    if not available():
        return None
    payload = {"кто": "девушка" if role == "female" else "парень",
               "ответы входного квиза": entry_said, "углублённый профиль": deep_data}
    style = {"softer": " Сделай тон мягче и деликатнее.", "bolder": " Сделай тон смелее и игривее, но без откровенностей."}.get(tone, "")
    try:
        r = await _get().chat.completions.create(
            model=OPENAI_MODEL, temperature=0.6,
            messages=[{"role": "system", "content": CARD_SYSTEM + style + " " + SAFETY},
                      {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}])
        text = (r.choices[0].message.content or "").strip()
        return text[:1500] or None
    except Exception:
        log.exception("make_card failed")
        return None
