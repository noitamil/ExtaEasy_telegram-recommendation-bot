from aiogram import Router
from aiogram.types import Message
from aiogram.fsm.context import FSMContext

from states import Flow
from logic.parse import parse_first_float, circumference_to_diameter
from keyboards import pelvis_kb, categories_kb
from logic.poses_db import CATEGORIES

router = Router()

@router.message(Flow.penis_length)
async def read_length(message: Message, state: FSMContext):
    val = parse_first_float(message.text or "")
    if val is None or not (8 <= val <= 30):
        await message.answer("Введи длину пениса в см числом (например: 16 или 16.5). Диапазон 8–30.")
        return

    await state.update_data(length_cm=float(val))
    await state.set_state(Flow.penis_width)
    await message.answer("Теперь введи обхват в см (пример: 12.5).")

@router.message(Flow.penis_width)
async def read_circumference(message: Message, state: FSMContext):
    val = parse_first_float(message.text or "")
    if val is None or not (7 <= val <= 20):
        await message.answer("Теперь введи обхват в см числом (пример: 12.5). Диапазон 7–20.")
        return

    circ_cm = float(val)
    width_cm = circumference_to_diameter(circ_cm)

    await state.update_data(circ_cm=circ_cm, width_cm=width_cm)

    data = await state.get_data()
    gender = data.get("gender")

    if gender == "male":
        await state.set_state(Flow.pelvis_choice)
        await message.answer("Выбери тип таза партнёрши:", reply_markup=pelvis_kb())
    else:
        await state.set_state(Flow.select_poses)
        await message.answer("Переходим к выбору комфортных поз. Выбери позы в которых тебе наиболее комфортно, мне это поможет подказать тебе новые позы! Выбери категорию:", reply_markup=categories_kb(CATEGORIES))
