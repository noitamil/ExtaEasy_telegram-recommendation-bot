from aiogram.fsm.state import StatesGroup, State

class Flow(StatesGroup):
    gender = State()

    penis_length = State()
    penis_width = State()  # тут мы вводим ОБХВАТ, но имя оставим

    pelvis_choice = State()
    pelvis_quiz = State()

    select_poses = State()
    select_pose_range = State()

    result = State()
