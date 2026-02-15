from aiogram import Router, F
from aiogram.types import Message
from aiogram.fsm.context import FSMContext

from states import Flow
from keyboards import gender_kb, pelvis_kb

router = Router()

@router.message(Flow.gender, F.text.in_(["Мужской", "Женский"]))
async def pick_gender(message: Message, state: FSMContext):
    if message.text == "Мужской":
        await state.update_data(gender="male")
        await state.set_state(Flow.penis_length)
        await message.answer("Введи длину в см (пример: 16 или 16.5).")
    else:
        await state.update_data(gender="female")
        await state.set_state(Flow.pelvis_choice)
        await message.answer("Выбери свой тип таза:", reply_markup=pelvis_kb())
