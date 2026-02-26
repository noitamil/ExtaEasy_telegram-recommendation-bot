from aiogram import Router, F
from aiogram.types import Message
from aiogram.fsm.context import FSMContext

from states import Flow
from keyboards import categories_kb, poses_page_kb, ranges_kb, PAGE_SIZE
from logic.poses_db import CATEGORIES, poses_by_category, POSES
from logic.hybrid_recommender import recommend

router = Router()
def render_with_roles(text: str, gender: str) -> str:
    """
    gender: "male" или "female"
    """

    # можно оставить нейтрально
    partner = "партнёр"

    # если хочешь гетеро-предположение:
    # partner = "партнёрша" if gender == "male" else "партнёр"

    you = "партнерша"

    return (
        text.replace("{you}", you)
            .replace("{partner}", partner)
    )

def find_category_key_by_label(label: str) -> str | None:
    for key, lab in CATEGORIES:
        if lab == label:
            return key
    return None

def find_pose_by_name(name: str):
    for p in POSES:
        if p["name"] == name:
            return p
    return None

def clean_pose_button_text(text: str) -> str:
    return text.replace("✅ ", "").strip()
def format_pose_for_result(pose_name: str, gender: str) -> str:
    pure_name = pose_name.split(" — ")[0].strip()

    pose = find_pose_by_name(pure_name)
    if not pose:
        return f"— {pose_name}"

    desc = pose.get("desc_ru")
    how = pose.get("how_ru")
    tips = pose.get("tips_ru")

    if desc:
        desc = render_with_roles(desc, gender)

    if isinstance(how, list):
        how = [render_with_roles(step, gender) for step in how]
    else:
        how = []

    if isinstance(tips, list):
        tips = [render_with_roles(t, gender) for t in tips]
    else:
        tips = []

    lines = [f"— {pose['name']}"]

    if desc:
        lines.append(f"  {desc}")

    for i, step in enumerate(how[:3], start=1):
        lines.append(f"  {i}) {step}")

    if tips:
        lines.append(f"  💡 {tips[0]}")

    return "\n".join(lines)

@router.message(Flow.select_poses, F.text == "🧹 Очистить выбор")
async def clear_selection(message: Message, state: FSMContext):
    data = await state.get_data()
    await state.update_data(selected=[])

    cat = data.get("pose_category")
    if not cat:
        await message.answer("✅ Выбор очищен. Выбери категорию:", reply_markup=categories_kb(CATEGORIES))
        return

    all_poses = poses_by_category(cat)
    total_pages = max(1, (len(all_poses) + PAGE_SIZE - 1) // PAGE_SIZE)
    page = int(data.get("pose_page", 0))
    page = max(0, min(page, total_pages - 1))
    chunk = all_poses[page * PAGE_SIZE: page * PAGE_SIZE + PAGE_SIZE]

    await message.answer("✅ Выбор очищен. Продолжай:", reply_markup=poses_page_kb(chunk, [], page, total_pages))

@router.message(Flow.select_poses, F.text == "⬅️ Категории")
async def back_to_categories(message: Message, state: FSMContext):
    await state.update_data(pose_category=None, pose_page=0)
    await message.answer("Выбери категорию поз:", reply_markup=categories_kb(CATEGORIES))

@router.message(Flow.select_poses, F.text.in_(["⬅️ Назад", "➡️ Далее"]))
async def paginate_poses(message: Message, state: FSMContext):
    data = await state.get_data()
    cat = data.get("pose_category")
    if not cat:
        await message.answer("Сначала выбери категорию:", reply_markup=categories_kb(CATEGORIES))
        return

    all_poses = poses_by_category(cat)
    total_pages = max(1, (len(all_poses) + PAGE_SIZE - 1) // PAGE_SIZE)
    page = int(data.get("pose_page", 0))

    if message.text == "⬅️ Назад":
        page = max(0, page - 1)
    else:
        page = min(total_pages - 1, page + 1)

    await state.update_data(pose_page=page)

    start = page * PAGE_SIZE
    chunk = all_poses[start:start + PAGE_SIZE]
    selected = data.get("selected", [])

    await message.answer(
        f"Страница {page+1}/{total_pages}. Выбери позу:",
        reply_markup=poses_page_kb(chunk, selected, page, total_pages),
    )

@router.message(Flow.select_poses, F.text.startswith("✔️ Готово"))
async def done_selection(message: Message, state: FSMContext):
    data = await state.get_data()
    gender = data.get("gender", "female")
    selected = data.get("selected", [])

    if not (2 <= len(selected) <= 10):
        await message.answer("Нужно выбрать от 2 до 10 поз. Выбери ещё.")
        return

    pelvis_type = data.get("pelvis_type", "G")
    length_cm = float(data.get("length_cm", 16.0))
    width_cm = float(data.get("width_cm", 4.2))

    top, alt = recommend(
        selected_entries=selected,
        all_poses=POSES,
        pelvis_type=pelvis_type,
        length_cm=length_cm,
        width_cm=width_cm,
        top_n=5,
        alt_n=3
    )

    chosen = "\n".join([f"— {x['pose_name']} — {x['range_label']}" for x in selected])
    lines = []
    lines.append("✅ Ты выбрал:" if gender == "male" else "✅ Ты выбрала:")
    lines.append(chosen)
    lines.append("")
    lines.append("🔥 Самые вероятно комфортные:")
    for name, _ in top:
        lines.append(format_pose_for_result(name, gender))
        lines.append("")
    lines.append("")
    lines.append("✨ Возможные варианты:")
    for name, _ in alt:
        lines.append(format_pose_for_result(name, gender))
        lines.append("")
    lines.append("")
    lines.append("Нажми Start, если хочешь пройти заново, или End чтобы завершить.")

    await state.set_state(Flow.result)
    await message.answer("\n".join(lines))

@router.message(Flow.select_poses)
async def handle_category_or_pose(message: Message, state: FSMContext):
    text = (message.text or "").strip()

    # категория?
    cat = find_category_key_by_label(text)
    if cat:
        await state.update_data(pose_category=cat, pose_page=0)
        all_poses = poses_by_category(cat)
        total_pages = max(1, (len(all_poses) + PAGE_SIZE - 1) // PAGE_SIZE)
        chunk = all_poses[:PAGE_SIZE]
        data = await state.get_data()
        selected = data.get("selected", [])
        await message.answer(
            f"Категория: {text}. Страница 1/{total_pages}. Выбери позу:",
            reply_markup=poses_page_kb(chunk, selected, 0, total_pages),
        )
        return

    # поза?
    pose_name = clean_pose_button_text(text)
    pose = find_pose_by_name(pose_name)
    if not pose:
        await message.answer("Выбери категорию или позу кнопками снизу.")
        return

    data = await state.get_data()
    selected = data.get("selected", [])

    # toggle remove
    idx = next((i for i, x in enumerate(selected) if x["pose_id"] == pose["id"]), None)
    if idx is not None:
        removed = selected.pop(idx)
        await state.update_data(selected=selected)
        await message.answer(f"🗑 Удалено: {removed['pose_name']} — {removed['range_label']}")
        # перерисовка
        cat = data.get("pose_category")
        all_poses = poses_by_category(cat)
        total_pages = max(1, (len(all_poses) + PAGE_SIZE - 1) // PAGE_SIZE)
        page = int(data.get("pose_page", 0))
        page = max(0, min(page, total_pages - 1))
        chunk = all_poses[page * PAGE_SIZE: page * PAGE_SIZE + PAGE_SIZE]
        await message.answer(
            f"Продолжаем (выбрано {len(selected)}/10):",
            reply_markup=poses_page_kb(chunk, selected, page, total_pages),
        )
        return

    # диапазон
    await state.set_state(Flow.select_pose_range)
    await state.update_data(pending_pose_id=pose["id"], pending_pose_name=pose["name"])

    range_labels = [r["label"] for r in pose.get("ranges", [])] or ["прямо"]
    await message.answer(
        f"Выбери диапазон для: {pose['name']}",
        reply_markup=ranges_kb(range_labels)
    )
