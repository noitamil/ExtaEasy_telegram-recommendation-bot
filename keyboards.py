from aiogram.types import ReplyKeyboardMarkup, KeyboardButton
from typing import List, Dict, Any, Tuple

PAGE_SIZE = 10

def start_kb():
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="▶️ Start")],
            [KeyboardButton(text="⏹ End"), KeyboardButton(text="❌ Quit")]
        ],
        resize_keyboard=True
    )

def gender_kb():
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="Мужской"), KeyboardButton(text="Женский")],
            [KeyboardButton(text="❌ Quit")]
        ],
        resize_keyboard=True
    )

def pelvis_kb():
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="Гинекойдный")],
            [KeyboardButton(text="Андроидный")],
            [KeyboardButton(text="Антропоидный")],
            [KeyboardButton(text="Платипеллоидный")],
            [KeyboardButton(text="Определить тип таза")],
            [KeyboardButton(text="❌ Quit")]
        ],
        resize_keyboard=True
    )

def quiz_kb():
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="А"), KeyboardButton(text="Б")],
            [KeyboardButton(text="В"), KeyboardButton(text="Г")],
            [KeyboardButton(text="❌ Quit")]
        ],
        resize_keyboard=True
    )

def categories_kb(categories: List[Tuple[str, str]]):
    rows = [[KeyboardButton(text=label)] for _, label in categories]
    rows.append([KeyboardButton(text="⏹ End"), KeyboardButton(text="❌ Quit")])
    return ReplyKeyboardMarkup(keyboard=rows, resize_keyboard=True)

def poses_page_kb(
    poses: List[Dict[str, Any]],
    selected: List[Dict[str, Any]],
    page: int,
    total_pages: int,
):
    selected_ids = {x["pose_id"] for x in selected}
    rows = []

    for p in poses:
        mark = "✅ " if p["id"] in selected_ids else ""
        rows.append([KeyboardButton(text=f"{mark}{p['name']}")])

    nav = []
    if page > 0:
        nav.append(KeyboardButton(text="⬅️ Назад"))
    if page < total_pages - 1:
        nav.append(KeyboardButton(text="➡️ Далее"))
    if nav:
        rows.append(nav)

    rows.append([KeyboardButton(text="⬅️ Категории")])

    n = len(selected)
    rows.append([KeyboardButton(text=f"✔️ Готово ({n}/10)")])
    rows.append([KeyboardButton(text="🧹 Очистить выбор")])

    rows.append([KeyboardButton(text="⏹ End"), KeyboardButton(text="❌ Quit")])
    return ReplyKeyboardMarkup(keyboard=rows, resize_keyboard=True)

def ranges_kb(range_labels: List[str]):
    rows = [[KeyboardButton(text=lab)] for lab in range_labels]
    rows.append([KeyboardButton(text="⬅️ Назад к позам")])
    rows.append([KeyboardButton(text="⏹ End"), KeyboardButton(text="❌ Quit")])
    return ReplyKeyboardMarkup(keyboard=rows, resize_keyboard=True)

