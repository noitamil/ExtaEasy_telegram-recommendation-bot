from typing import List, Dict

TYPE_RU = {
    "G": "Гинекойдный",
    "A": "Андроидный",
    "An": "Антропоидный",
    "P": "Платипеллоидный",
}
def determine_pelvis_type(answers7: List[str]) -> str:
    score: Dict[str, int] = {"G": 0, "A": 0, "An": 0, "P": 0}

    for a in answers7:
        a = (a or "").strip().upper()
        if a in ["A"]: a = "А"
        if a in ["B"]: a = "Б"
        if a in ["V"]: a = "В"
        if a in ["G"]: a = "Г"

        if a == "А":
            score["G"] += 2
            score["An"] += 1
        elif a == "Б":
            score["An"] += 2
            score["G"] += 1
        elif a == "В":
            score["P"] += 2
            score["G"] += 1
        elif a == "Г":
            score["A"] += 2
            score["P"] += 1

    return max(score, key=score.get)
