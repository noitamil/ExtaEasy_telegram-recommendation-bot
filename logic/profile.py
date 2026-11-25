"""Comfort-profile quiz, separate for each partner. Each person answers about their own
body and preferences; answers map directly onto pose-vector parameters.

Question types:
  single — one option
  multi  — several options + "Готово" (used for body limits)

effects:
  target:  {key: (value, weight)}
  penalty: {key: weight} or {(category, key): weight}
  note:    shown once with the results
Research basis per question: concept doc, section "Подбор поз: что говорят исследования".
"""
from typing import Any, Dict, List

AROUSAL_NOTE = ("Глубина обычно переносится легче при сильном возбуждении: матка приподнимается, "
                "а влагалище удлиняется. Не торопитесь с проникновением.")
DOCTOR_NOTE = ("Если глубокий дискомфорт бывает часто, стоит показаться гинекологу. Это частая и решаемая "
               "история; иногда причина в положении матки — это вариант нормы у 20–30% женщин.")
LONG_NOTE = "Для долгого секса чередуйте позы с нагрузкой и спокойные — на боку или с опорой."
PROLONG_NOTE = ("Чтобы продлить: меняйте темп, делайте паузы и чаще отдавайте ведение партнёрше — "
                "так проще управлять возбуждением.")

DURATION = {
    "id": "duration", "type": "single",
    "text": "Сколько обычно хочется, чтобы длился секс?",
    "options": [
        ("До 10 минут", {}),
        ("10–20 минут", {}),
        ("20–40 минут", {"penalty": {"knee_load": 0.3, "upper_body_load": 0.3}, "note": LONG_NOTE}),
        ("Дольше", {"penalty": {"knee_load": 0.4, "upper_body_load": 0.4}, "note": LONG_NOTE}),
        ("По-разному", {}),
    ],
}

QUIZ_F: List[Dict[str, Any]] = [
    {"id": "depth", "type": "single", "text": "Какая глубина тебе обычно комфортна?", "options": [
        ("Чем глубже, тем лучше", {"target": {"depth": (0.85, 1.0)}}),
        ("Средняя", {"target": {"depth": (0.55, 1.0)}}),
        ("Неглубоко — больше ощущений у входа", {"target": {"depth": (0.3, 1.0), "control_depth": (0.8, 0.6)}}),
        ("Зависит от возбуждения", {"target": {"control_depth": (0.85, 1.0), "depth": (0.55, 0.3)},
                                    "note": AROUSAL_NOTE}),
    ]},
    {"id": "deep_discomfort", "type": "single", "text": "Бывает ли дискомфорт глубоко внутри?", "options": [
        ("Нет", {}),
        ("Иногда — в позах сзади", {"penalty": {("rear_entry", "depth"): 0.6}}),
        ("Иногда — когда я сверху", {"penalty": {("female_top", "depth"): 0.6}}),
        ("Часто", {"penalty": {"depth": 0.8}, "target": {"control_depth": (0.9, 1.0)}, "note": DOCTOR_NOTE}),
    ]},
    {"id": "zone", "type": "single", "text": "Где ощущения приятнее?", "options": [
        ("Спереди (к животу)", {"target": {"front_pressure": (0.75, 1.0), "back_pressure": (0.3, 0.4)}}),
        ("Сзади (к спине)", {"target": {"back_pressure": (0.75, 1.0), "front_pressure": (0.3, 0.4)}}),
        ("Равномерно", {"target": {"front_pressure": (0.5, 0.3), "back_pressure": (0.5, 0.3)}}),
        ("Не знаю", {}),
    ]},
    {"id": "movement", "type": "single", "text": "Какой темп и движение нравятся больше?", "options": [
        ("Медленно, покачивание, тело к телу", {"target": {"rhythm_intensity": (0.35, 1.0), "closeness": (0.8, 0.7)}}),
        ("Быстро, толчки с амплитудой", {"target": {"rhythm_intensity": (0.8, 1.0)}}),
        ("Чередовать", {"target": {"rhythm_intensity": (0.55, 0.3)}}),
    ]},
    {"id": "clit", "type": "single", "text": "Насколько важна внешняя стимуляция во время проникновения?", "options": [
        ("Очень, без неё сложно", {"target": {"clit_access": (0.85, 1.5)}}),
        ("Приятно, но не обязательно", {"target": {"clit_access": (0.6, 0.5)}}),
        ("Не важно", {}),
    ]},
    {"id": "leader", "type": "single", "text": "Кто чаще хочется, чтобы вёл?", "options": [
        ("Я", {"target": {"leader": (0.2, 0.8)}}),
        ("Партнёр", {"target": {"leader": (0.8, 0.8)}}),
        ("По-разному", {}),
    ]},
    DURATION,
    {"id": "limits", "type": "multi", "text": "Что из этого вызывает дискомфорт? Можно выбрать несколько.", "options": [
        ("Скругление спины, наклоны вперёд", {"penalty": {"lumbar_flexion": 1.5}}),
        ("Прогиб в пояснице", {"penalty": {"lumbar_extension": 1.5}}),
        ("Нагрузка на колени", {"penalty": {"knee_load": 1.2}}),
        ("Широко разводить бёдра", {"penalty": {"hip_open": 1.0}}),
    ]},
]

QUIZ_M: List[Dict[str, Any]] = [
    {"id": "movement", "type": "single", "text": "Какой темп тебе нравится больше?", "options": [
        ("Медленно, тело к телу", {"target": {"rhythm_intensity": (0.35, 0.8), "closeness": (0.8, 0.5)}}),
        ("Быстро, с амплитудой", {"target": {"rhythm_intensity": (0.8, 0.8)}}),
        ("Чередовать", {"target": {"rhythm_intensity": (0.55, 0.3)}}),
    ]},
    {"id": "leader", "type": "single", "text": "Кто чаще хочется, чтобы вёл?", "options": [
        ("Я", {"target": {"leader": (0.8, 0.8)}}),
        ("Партнёрша", {"target": {"leader": (0.2, 0.8)}}),
        ("По-разному", {}),
    ]},
    {"id": "depth_m", "type": "single", "text": "Какое проникновение нравится тебе?", "options": [
        ("Глубокое", {"target": {"depth": (0.75, 0.6)}}),
        ("Среднее", {"target": {"depth": (0.55, 0.4)}}),
        ("Неважно, главное — чтобы ей было комфортно", {}),
    ]},
    {"id": "priority", "type": "single", "text": "Что для тебя важнее всего?", "options": [
        ("Чтобы было дольше", {"target": {"rhythm_intensity": (0.4, 0.6), "leader": (0.3, 0.4)},
                               "note": PROLONG_NOTE}),
        ("Интенсивность", {"target": {"rhythm_intensity": (0.8, 0.5)}}),
        ("Близость и контакт", {"target": {"closeness": (0.85, 0.6)}}),
    ]},
    DURATION,
    {"id": "limits", "type": "multi", "text": "Что из этого вызывает дискомфорт? Можно выбрать несколько.", "options": [
        ("Долго держать вес на руках", {"penalty": {"upper_body_load": 1.2}}),
        ("Нагрузка на колени", {"penalty": {"knee_load": 1.2}}),
        ("Скругление спины, наклоны", {"penalty": {"lumbar_flexion": 1.5}}),
        ("Прогиб в пояснице", {"penalty": {"lumbar_extension": 1.5}}),
    ]},
]


def quiz_for(role: str) -> List[Dict[str, Any]]:
    return QUIZ_F if role == "female" else QUIZ_M


def build_profile(answers: Dict[str, Any], role: str = "female") -> Dict[str, Any]:
    """answers: {question_id: option_index | [option_indexes]} → profile."""
    target: Dict[str, tuple] = {}
    penalty: Dict[Any, float] = {}
    notes: List[str] = []
    said: Dict[str, str] = {}
    for q in quiz_for(role):
        ans = answers.get(q["id"])
        if ans is None:
            continue
        idxs = ans if isinstance(ans, list) else [ans]
        labels = []
        for idx in idxs:
            label, eff = q["options"][idx]
            labels.append(label)
            for k, (val, w) in eff.get("target", {}).items():
                target[k] = (val, w)
            for k, w in eff.get("penalty", {}).items():
                penalty[k] = max(w, penalty.get(k, 0.0))
            if eff.get("note") and eff["note"] not in notes:
                notes.append(eff["note"])
        said[q["id"]] = ", ".join(labels) if labels else "ничего"
    return {"target": target, "penalty": penalty, "notes": notes, "said": said, "role": role}
