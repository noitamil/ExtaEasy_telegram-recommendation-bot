from aiogram import Router
from aiogram.types import Message
from aiogram.fsm.context import FSMContext

from states import Flow
from keyboards import poses_page_kb, categories_kb, PAGE_SIZE
from logic.poses_db import POSES, CATEGORIES, poses_by_category

router = Router()


def get_pose_by_id(pid: str):
    for p in POSES:
        if p["id"] == pid:
            return p
    return None


@router.message(Flow.select_pose_range)
async def choose_range(message: Message, state: FSMContext):
    text = (message.text or "").strip()

    if text in ["❌ Quit", "⏹ End", "▶️ Start"]:
        return  # это обработает root

    if text == "⬅️ Назад к позам":
        data = await state.get_data()
        cat = data.get("pose_category")

        if not cat:
            await state.set_state(Flow.select_poses)
            await message.answer(
                "Выбери категорию:",
                reply_markup=categories_kb(CATEGORIES)
            )
            return

        all_poses = poses_by_category(cat)
        total_pages = max(1, (len(all_poses) + PAGE_SIZE - 1) // PAGE_SIZE)
        page = int(data.get("pose_page", 0))
        page = max(0, min(page, total_pages - 1))
        chunk = all_poses[page * PAGE_SIZE: page * PAGE_SIZE + PAGE_SIZE]
        selected = data.get("selected", [])

        await state.set_state(Flow.select_poses)
        await message.answer(
            f"Страница {page + 1}/{total_pages}. Выбери позу:",
            reply_markup=poses_page_kb(chunk, selected, page, total_pages),
        )
        return

    data = await state.get_data()
    pending_id = data.get("pending_pose_id")
    pending_name = data.get("pending_pose_name")
    pose = get_pose_by_id(pending_id) if pending_id else None

    if not pose:
        await state.set_state(Flow.select_poses)
        await message.answer(
            "Ошибка: поза не найдена. Вернёмся к категориям.",
            reply_markup=categories_kb(CATEGORIES)
        )
        return

    # проверяем диапазон
    r_id = None
    for r in pose.get("ranges", []):
        if r["label"] == text:
            r_id = r["id"]
            break

    if r_id is None:
        await message.answer("Выбери диапазон кнопкой снизу.")
        return

    selected = data.get("selected", [])

    # защита от дублей
    already_exists = any(
        x["pose_id"] == pending_id and x["range_id"] == r_id
        for x in selected
    )
    if already_exists:
        await message.answer("Эта поза с таким диапазоном уже добавлена.")
        return

    if len(selected) >= 10:
        await message.answer("Уже выбрано 10 поз — сними одну или нажми Готово.")
        return

    selected.append({
        "pose_id": pending_id,
        "pose_name": pending_name,
        "range_id": r_id,
        "range_label": text,
    })

    await state.update_data(
        selected=selected,
        pending_pose_id=None,
        pending_pose_name=None
    )

    cat = data.get("pose_category")
    if not cat:
        await state.set_state(Flow.select_poses)
        await message.answer(
            "Выбери категорию:",
            reply_markup=categories_kb(CATEGORIES)
        )
        return

    all_poses = poses_by_category(cat)
    total_pages = max(1, (len(all_poses) + PAGE_SIZE - 1) // PAGE_SIZE)
    page = int(data.get("pose_page", 0))
    page = max(0, min(page, total_pages - 1))
    chunk = all_poses[page * PAGE_SIZE: page * PAGE_SIZE + PAGE_SIZE]

    await state.set_state(Flow.select_poses)

    await message.answer(f"✅ Добавлено: {pending_name} — {text}")
    await message.answer(
        f"Продолжаем (выбрано {len(selected)}/10). Страница {page + 1}/{total_pages}:",
        reply_markup=poses_page_kb(chunk, selected, page, total_pages),
    )