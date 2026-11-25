import asyncio
import logging

from aiogram import Bot, Dispatcher, F, Router
from aiogram.filters import Command, CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import (BotCommand, CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message,
                           ReplyKeyboardRemove)

import storage
from config import BOT_TOKEN
from handlers.deep_flow import router as deep_router
from handlers.flow_v2 import router as v2_router, send_start
from logic import llm

root = Router()

AGE_KB = InlineKeyboardMarkup(inline_keyboard=[
    [InlineKeyboardButton(text="Да, мне есть 18", callback_data="age:ok")],
    [InlineKeyboardButton(text="Нет", callback_data="age:no")]])


@root.message(CommandStart())
async def cmd_start(message: Message, state: FSMContext):
    await message.answer("🫶", reply_markup=ReplyKeyboardRemove())  # remove the old v1 keyboard
    if not storage.age_ok(message.from_user.id):
        return await message.answer("Этот бот для взрослых. Тебе есть 18?", reply_markup=AGE_KB)
    await send_start(message, state)


@root.callback_query(F.data == "age:ok")
async def age_ok(c: CallbackQuery, state: FSMContext):
    storage.set_age_ok(c.from_user.id)
    await c.message.edit_text("Спасибо ✓")
    await c.answer()
    await send_start(c.message, state)


@root.callback_query(F.data == "age:no")
async def age_no(c: CallbackQuery):
    await c.message.edit_text("Тогда этот бот пока не для тебя. Возвращайся, когда исполнится 18 🫶")
    await c.answer()


@root.message(F.text.in_({"▶️ Start", "⏹ End", "❌ Quit"}))
async def legacy_buttons(message: Message, state: FSMContext):
    await message.answer("Бот обновился ✨ Нажми /start", reply_markup=ReplyKeyboardRemove())


@root.message(Command("privacy"))
async def cmd_privacy(message: Message):
    await message.answer("🔒 Твои ответы видишь только ты. Партнёру ничего не отправляется без твоего действия.\n"
                         "Голосовые расшифровываются и сразу удаляются.\n"
                         "/forget — удалить все мои данные.")


@root.message(Command("forget"))
async def cmd_forget(message: Message, state: FSMContext):
    storage.forget(message.from_user.id)
    await state.clear()
    await message.answer("Готово: все твои ответы и профиль удалены. /start — начать заново.")


async def main():
    logging.basicConfig(level=logging.INFO)
    storage.init()
    bot = Bot(BOT_TOKEN)
    await bot.set_my_commands([BotCommand(command="start", description="Подобрать позы"),
                               BotCommand(command="privacy", description="Приватность"),
                               BotCommand(command="forget", description="Удалить мои данные")])
    logging.info("OpenAI layer: %s", "on" if llm.available() else "off (no OPENAI_API_KEY)")
    dp = Dispatcher(storage=MemoryStorage())
    dp.include_router(root)
    dp.include_router(deep_router)  # before v2: v2 has a catch-all fallback handler
    dp.include_router(v2_router)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
