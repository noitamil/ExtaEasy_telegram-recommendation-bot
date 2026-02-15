from aiogram import Router, F
from aiogram.types import Message
from aiogram.fsm.context import FSMContext

from states import Flow
from keyboards import pelvis_kb, quiz_kb, categories_kb
from logic.pelvis import determine_pelvis_type, TYPE_RU
from logic.poses_db import CATEGORIES

router = Router()

QUESTIONS = [
    "1️⃣ Какие ощущения ты испытываешь при глубоком проникновении?\nА — мне комфортно и приятно\nБ — нормально, но зависит от угла\nВ — часто слишком глубоко или неприятно\nГ — быстро появляется дискомфорт",
    "2️⃣ Какая поза чаще всего самая комфортная?\nА — миссионерская или наездница\nБ — doggy или позы с наклоном вперёд\nВ — сидя лицом друг к другу как наездница\nГ — ложки  или позы с минимальным разведением ног",
    "3️⃣ Когда ты лежишь на спине (и ноги согнуты), что происходит с поясницей?\nА — есть естественный прогиб\nБ — сильный прогиб, хочется подложить что-то под таз\nВ — почти касается пола\nГ — напряжена, хочется выпрямить",
    "4️⃣ Насколько легко разводятся бёдра?\nА — легко и широко\nБ — лучше при наклоне вперёд\nВ — широко, но глубина ощущается сильнее\nГ — ограниченно, некомфортно",
    "5️⃣ Где чаще всего ты ощущаешь стимуляцию?\nА —  равномерно, глубоко внутри\nБ — больше сзади, особенно при наклоне\nВ — ближе ко входу\nГ — спереди, при небольших углах",
    "6️⃣ Если поза не подходит, что происходит чаще всего?\nА — почти всегда можно подстроиться\nБ — мне нужно менять угол\nВ — глубина становится проблемой\nГ — появляется давление или напряжение",
    "7️⃣ Как бы ты описала форму бёдер визуально?\nА — округлые, сбалансированные\nБ — вытянутые назад\nВ — широкие по горизонтали\nГ — узкие, более прямые"
]

def pelvis_label_to_code(label: str) -> str | None:
    mapping = {
        "Гинекойдный": "G",
        "Андроидный": "A",
        "Антропоидный": "An",
        "Платипеллоидный": "P",
    }
    return mapping.get(label)

@router.message(Flow.pelvis_choice, F.text.in_([
    "Гинекойдный", "Андроидный", "Антропоидный", "Платипеллоидный", "Определить тип таза"
]))
async def pelvis_choice(message: Message, state: FSMContext):
    txt = (message.text or "").strip()

    if txt == "Определить тип таза":
        await state.update_data(pelvis_quiz_answers=[], pelvis_quiz_step=0)
        await state.set_state(Flow.pelvis_quiz)
        await message.answer(QUESTIONS[0], reply_markup=quiz_kb())
        return

    code = pelvis_label_to_code(txt)
    if not code:
        await message.answer("Выбери вариант кнопкой ниже:", reply_markup=pelvis_kb())
        return

    await state.update_data(pelvis_type=code)
    await route_after_pelvis(message, state, code)

@router.message(Flow.pelvis_quiz, F.text.in_(["А", "Б", "В", "Г", "A", "B", "V", "G"]))
async def pelvis_quiz_answer(message: Message, state: FSMContext):
    data = await state.get_data()
    answers = data.get("pelvis_quiz_answers", [])
    step = int(data.get("pelvis_quiz_step", 0))

    a = (message.text or "").strip().upper()
    if a == "A": a = "А"
    if a == "B": a = "Б"
    if a == "V": a = "В"
    if a == "G": a = "Г"

    answers.append(a)
    step += 1

    await state.update_data(pelvis_quiz_answers=answers, pelvis_quiz_step=step)

    if step < 7:
        await message.answer(QUESTIONS[step], reply_markup=quiz_kb())
        return

    code = determine_pelvis_type(answers)
    await state.update_data(pelvis_type=code, pelvis_quiz_answers=[], pelvis_quiz_step=0)

    await message.answer(f"✅ Похоже, тип таза: **{TYPE_RU[code]}**")
    await route_after_pelvis(message, state, code)

@router.message(Flow.pelvis_quiz)
async def pelvis_quiz_fallback(message: Message, state: FSMContext):
    await message.answer("Выбери ответ кнопкой: А / Б / В / Г.", reply_markup=quiz_kb())

async def route_after_pelvis(message: Message, state: FSMContext, pelvis_code: str):
    data = await state.get_data()
    gender = data.get("gender")
    length_cm = data.get("length_cm")
    width_cm = data.get("width_cm")

    if gender == "female":
        await state.set_state(Flow.penis_length)
        await message.answer("Теперь введи длину партнёра в см (пример: 16 или 16.5).")
        return


    if (length_cm is None) or (width_cm is None):
        await state.set_state(Flow.penis_length)
        await message.answer("Введи длину в см (пример: 16 или 16.5).")
        return

    await state.set_state(Flow.select_poses)
    await message.answer("Переходим к выбору комфортных поз. Выбери категорию:", reply_markup=categories_kb(CATEGORIES))
