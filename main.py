from dotenv import load_dotenv
load_dotenv()


import asyncio
from aiogram import Bot, Dispatcher, Router, F
from aiogram.filters import CommandStart
from aiogram.types import Message
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.fsm.context import FSMContext

from config import BOT_TOKEN
from states import Flow
from keyboards import start_kb, gender_kb

from handlers.gender import router as gender_router
from handlers.size_flow import router as size_router
from handlers.pelvis_flow import router as pelvis_router
from handlers.pose_selection import router as pose_router
from handlers.pose_ranges import router as range_router

root = Router()

@root.message(CommandStart())
async def cmd_start(message: Message, state: FSMContext):
    await state.clear()
    await message.answer("Привет! Это ExtaEasy bot 🫂 Я помогу тебе лучше понять свое тело и разнообразить личную жизнь! Просто нажми Start, чтобы начать 🫶", reply_markup=start_kb())

@root.message(F.text == "▶️ Start")
async def start_flow(message: Message, state: FSMContext):
    await state.clear()
    await state.set_state(Flow.gender)
    await state.update_data(selected=[], pose_category=None, pose_page=0)
    await message.answer("Выбери свой пол:", reply_markup=gender_kb())

@root.message(F.text == "⏹ End")
async def end_flow(message: Message, state: FSMContext):
    await state.clear()
    await message.answer("Твой выбор завершить сессию. Просто нажми Start, если захочешь снова 🫶", reply_markup=start_kb())

@root.message(F.text == "❌ Quit")
async def quit_flow(message: Message, state: FSMContext):
    await state.clear()
    await message.answer("Хорошо, выхожу. Просто нажми Start, если захочешь снова 🫶", reply_markup=start_kb())

async def main():
    bot = Bot(BOT_TOKEN)
    dp = Dispatcher(storage=MemoryStorage())
    dp.include_router(root)
    dp.include_router(gender_router)
    dp.include_router(size_router)
    dp.include_router(pelvis_router)
    dp.include_router(pose_router)
    dp.include_router(range_router)
    await dp.start_polling(bot)

if __name__ == "__main__":
    asyncio.run(main())
