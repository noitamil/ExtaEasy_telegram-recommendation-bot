import json
from pathlib import Path
from typing import List, Dict, Any

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "poses.json"

def load_poses() -> List[Dict[str, Any]]:
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))

POSES = load_poses()

CATEGORIES = [
    ("female_top", "Партнерша сверху"),
    ("male_top", "Партнёр сверху"),
    ("side", "Боковые"),
    ("rear_entry", "Сзади"),
    ("seated", "Сидя"),
    ("standing", "Стоя"),
    ("bed_edge", "Край кровати"),
    ("floor_support", "С опорой"),
]

def poses_by_category(category: str) -> List[Dict[str, Any]]:
    return [p for p in POSES if category in p.get("tags", [])]
