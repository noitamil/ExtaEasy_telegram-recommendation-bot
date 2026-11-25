"""Deep profile (optional, after the first poses). 5 blocks; the result is the
"Как со мной" message and a re-ranked set of poses.

Question types: single · scale5 (1–5) · multi (max N) · interests (Нравится / Интересно / Нет) · free (text/voice)
"""
from typing import Any, Dict, List

INTEREST_LEVELS = ["Нравится", "Интересно попробовать", "Нет"]

BLOCKS: List[Dict[str, Any]] = [
    {"id": "rhythm", "title": "Ритм и сценарий", "questions": [
        {"id": "rounds", "type": "single", "text": "Сколько раундов обычно хочется?",
         "options": ["Один", "Два и больше", "По настроению"]},
        {"id": "foreplay", "type": "single", "text": "Сколько времени нужно на прелюдию, чтобы было хорошо?",
         "options": ["Почти не нужно", "5–15 минут", "Больше 15 минут", "Зависит"]},
        {"id": "spontaneity", "type": "single", "text": "Спонтанно или с предвкушением?",
         "options": ["Спонтанно", "Люблю предвкушение заранее", "И так и так"]},
        {"id": "desire_start", "type": "single", "text": "Когда чаще появляется желание?",
         "options": ["До того, как что-то началось", "Уже в процессе, от поцелуев и прикосновений", "По-разному"]},
    ]},
    {"id": "body", "title": "Тело и самопознание", "questions": [
        {"id": "self_knowledge", "type": "scale5", "text": "Насколько хорошо ты знаешь, что тебе нравится?",
         "low": "пока не очень", "high": "отлично знаю"},
        {"id": "zones", "type": "multi", "max": None, "text": "Какие зоны у тебя самые чувствительные? Можно несколько.",
         "options": ["Шея", "Уши", "Губы", "Грудь", "Спина", "Поясница", "Внутренняя сторона бёдер",
                     "Ягодицы", "Руки и пальцы", "Стопы", "Не знаю — хочу узнать"]},
        {"id": "accelerators", "type": "multi", "max": 3, "text": "Что усиливает желание? До 3.",
         "options": ["Эмоциональная близость", "Флирт и дразнилки", "Комплименты", "Когда меня добиваются",
                     "Новизна", "Запах и голос", "Вид партнёра", "Обстановка"]},
        {"id": "brakes", "type": "multi", "max": 3, "text": "Что гасит желание? До 3.",
         "options": ["Стресс", "Усталость", "Нерешённая ссора", "Давление и ожидание секса", "Спешка",
                     "Рутина", "Неуверенность в теле", "Нет приватности"]},
    ]},
    {"id": "talk", "title": "Коммуникация", "questions": [
        {"id": "say_like", "type": "scale5", "text": "Легко ли тебе сказать, что тебе нравится?", "low": "очень трудно", "high": "легко"},
        {"id": "say_dislike", "type": "scale5", "text": "А сказать, что что-то не нравится?", "low": "очень трудно", "high": "легко"},
        {"id": "ask", "type": "scale5", "text": "Попросить о чём-то конкретном?", "low": "очень трудно", "high": "легко"},
        {"id": "say_no", "type": "scale5", "text": "Сказать «нет», если не хочется?", "low": "очень трудно", "high": "легко"},
        {"id": "feedback_when", "type": "single", "text": "Когда лучше говорить с тобой о том, что изменить?",
         "options": ["Прямо в моменте", "Сразу после", "Отдельным разговором", "Перепиской"]},
    ]},
    {"id": "interests", "title": "Интересы", "questions": [
        {"id": "interests", "type": "interests", "text": "Отметь, как ты к этому относишься.",
         "items": ["Dirty talk", "Ролевые игры", "Доминировать (вести жёстче)", "Подчиняться",
                   "Лёгкая боль (шлепки, укусы)", "Фиксация, связывание", "Игрушки",
                   "Сенсорика: повязка на глаза, разные ощущения", "Новые места",
                   "Медленный чувственный секс, массаж"]},
    ]},
    {"id": "free", "title": "Своими словами", "questions": [
        {"id": "free", "type": "free",
         "text": "Что ещё важно знать партнёру о тебе? Напиши или запиши голосовое. "
                 "Можно про желания, которые сложно озвучить вслух."},
    ]},
]
BLOCK_BY_ID = {b["id"]: b for b in BLOCKS}

FACE_ZONES = {"Шея", "Уши", "Губы", "Грудь"}


def pose_effects(deep: Dict[str, Any], role: str) -> Dict[str, Any]:
    """Deep answers that change pose ranking → extra targets for the recommender."""
    target: Dict[str, tuple] = {}
    if deep.get("desire_start") == "Уже в процессе, от поцелуев и прикосновений":
        target["closeness"] = (0.8, 0.4)
        target["rhythm_intensity"] = (0.4, 0.3)
    if FACE_ZONES & set(deep.get("zones", [])):
        target["closeness"] = (0.85, 0.5)
    if "Эмоциональная близость" in deep.get("accelerators", []):
        target["closeness"] = (0.85, 0.5)
    interests = deep.get("interests", {})
    he_leads = 0.85 if role == "male" else 0.2   # "I lead" in leader units for this role
    if interests.get("Доминировать (вести жёстче)") == "Нравится":
        target["leader"] = (he_leads, 0.6)
    if interests.get("Подчиняться") == "Нравится":
        target["leader"] = (1.0 - he_leads, 0.6)
    if interests.get("Медленный чувственный секс, массаж") == "Нравится":
        target["rhythm_intensity"] = (0.3, 0.6)
        target["closeness"] = (0.85, 0.5)
    return {"target": target}


def merge(profile: Dict[str, Any], extra: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(profile)
    out["target"] = {**profile.get("target", {}), **extra.get("target", {})}
    return out


def card_input(deep: Dict[str, Any], include_interests: bool) -> Dict[str, Any]:
    """What the LLM may use for the card. Interests only when the person switched them on."""
    data = {k: v for k, v in deep.items() if k not in ("interests", "free") and not k.startswith("_")}
    if deep.get("free"):
        data["своими словами"] = deep["free"]
    if include_interests:
        ints = deep.get("interests", {})
        data["нравится"] = [k for k, v in ints.items() if v == "Нравится"]
        data["интересно попробовать"] = [k for k, v in ints.items() if v == "Интересно попробовать"]
        data["границы (нет)"] = [k for k, v in ints.items() if v == "Нет"]
    return data


def card_fallback(deep: Dict[str, Any], include_interests: bool) -> str:
    """Template card when OpenAI is not available."""
    lines = ["Как со мной 🫶"]
    if deep.get("foreplay"):
        lines.append(f"• Прелюдия: {deep['foreplay'].lower()}.")
    if deep.get("desire_start") == "Уже в процессе, от поцелуев и прикосновений":
        lines.append("• Желание у меня часто приходит в процессе — начинай с поцелуев и прикосновений, без спешки.")
    if deep.get("zones"):
        lines.append("• Самые чувствительные зоны: " + ", ".join(z.lower() for z in deep["zones"]) + ".")
    if deep.get("accelerators"):
        lines.append("• Меня заводит: " + ", ".join(a.lower() for a in deep["accelerators"]) + ".")
    if deep.get("brakes"):
        lines.append("• Мешает: " + ", ".join(b.lower() for b in deep["brakes"]) + ".")
    if deep.get("feedback_when"):
        lines.append(f"• Если что-то хочешь изменить, скажи мне {deep['feedback_when'].lower()}.")
    if include_interests:
        ints = deep.get("interests", {})
        want = [k for k, v in ints.items() if v in ("Нравится", "Интересно попробовать")]
        no = [k for k, v in ints.items() if v == "Нет"]
        if want:
            lines.append("• Хочу обсудить и попробовать: " + ", ".join(w.lower() for w in want) + ".")
        if no:
            lines.append("• Мои границы: " + ", ".join(n.lower() for n in no) + ".")
    return "\n".join(lines)
