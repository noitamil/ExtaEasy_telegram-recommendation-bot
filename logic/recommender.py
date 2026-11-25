"""Recommender v2: transparent scoring, every score decomposes into reasons.

score = match − 0.35·profile_penalty − 0.20·size_penalty

match   — weighted closeness of the pose vector to the person's targets (0..1),
          targets come from the comfort quiz + favourite poses (chosen or described).
penalty — avoid-signals from the quiz (back, knees, hips, deep discomfort), weighted
          separately (fixes v1, where pelvis and size weights were applied to one sum).
"""
from typing import Any, Dict, List, Optional, Tuple

from logic.vectors import VECTOR_KEYS, pose_dict

W_PENALTY = 0.35
W_SIZE = 0.20
FAV_WEIGHT = 0.6
# for variety: "rear_entry" wins over "bed_edge" etc., so 3 rear-entry variants don't fill the top
CATEGORY_PRIORITY = ["rear_entry", "female_top", "male_top", "side", "standing", "seated", "bed_edge", "floor_support"]

KEY_RU = {
    "depth": "глубина", "tilt": "угол наклона", "hip_open": "раскрытие бёдер",
    "lumbar_load": "нагрузка на поясницу", "knee_load": "нагрузка на колени",
    "control_depth": "контроль глубины", "rhythm_intensity": "интенсивность ритма",
    "closeness": "близость и контакт тел", "front_pressure": "стимуляция передней стенки",
    "back_pressure": "стимуляция задней стенки", "clit_access": "доступ к внешней стимуляции",
    "lumbar_flexion": "скругление поясницы", "lumbar_extension": "прогиб в пояснице",
    "leader": "кто ведёт", "upper_body_load": "нагрузка на руки",
}


def size_penalty(v: Dict[str, float], length_cm: float, width_cm: float) -> float:
    L = max(0.0, min(1.0, (length_cm - 10.0) / 10.0))
    W = max(0.0, min(1.0, (width_cm - 3.0) / 2.5))
    pen = max(0.0, L - 0.6) * v["depth"] * (1.0 - v["control_depth"]) * 0.35
    pen += max(0.0, W - 0.6) * (1.0 - v["hip_open"]) * 0.25
    return pen


def combine_targets(profile_target: Dict[str, tuple], favourites: List[Dict[str, float]]) -> Dict[str, tuple]:
    target = dict(profile_target)
    if not favourites:
        return target
    for k in VECTOR_KEYS:
        if k in ("tilt", "leader", "upper_body_load"):  # role-specific; don't copy from favourites
            continue
        fav_val = sum(f.get(k, 0.5) for f in favourites) / len(favourites)
        if k in target:
            val, w = target[k]
            target[k] = ((val * w + fav_val * FAV_WEIGHT) / (w + FAV_WEIGHT), w + FAV_WEIGHT * 0.5)
        else:
            target[k] = (fav_val, FAV_WEIGHT)
    return target


def _score(pose, v, target, penalty, size):
    contrib = {}
    tot_w = sum(w for _, w in target.values()) or 1.0
    match = 0.0
    for k, (t, w) in target.items():
        closeness = 1.0 - abs(v.get(k, 0.5) - t)
        match += w * closeness
        contrib[k] = w * (closeness - 0.5) / tot_w
    match = match / tot_w if target else 0.5

    pen, hits = 0.0, {}
    tags = pose.get("tags", [])
    for key, w in penalty.items():
        if isinstance(key, tuple):
            cat, k = key
            if cat not in tags:
                continue
        else:
            k = key
        pen += w * v.get(k, 0.0)
        hits[k] = max(hits.get(k, 0.0), v.get(k, 0.0))  # raw level of the thing to avoid

    spen = size_penalty(v, *size) if size else 0.0
    score = match - W_PENALTY * pen - W_SIZE * spen
    return score, match, contrib, hits


def recommend(profile: Dict[str, Any], all_poses: List[Dict[str, Any]],
              favourites: Optional[List[Dict[str, float]]] = None,
              size: Optional[Tuple[float, float]] = None,
              exclude: Optional[set] = None, n: int = 3, max_per_category: int = 2) -> List[Dict[str, Any]]:
    target = combine_targets(profile.get("target", {}), favourites or [])
    penalty = profile.get("penalty", {})
    exclude = exclude or set()

    scored = []
    for p in all_poses:
        if p["id"] in exclude:
            continue
        ranges = p.get("ranges") or [{"id": None, "label": "прямо"}]
        best = None
        for r in ranges:
            v = pose_dict(p, r["id"])
            s, m, contrib, hits = _score(p, v, target, penalty, size)
            if best is None or s > best["score"]:
                best = {"pose": p, "range_id": r["id"], "range_label": r.get("label", "прямо"),
                        "score": s, "match": m, "contrib": contrib, "penalty_hits": hits}
        scored.append(best)

    scored.sort(key=lambda x: x["score"], reverse=True)
    out, per_cat = [], {}
    for item in scored:
        tags = item["pose"].get("tags") or []
        cat = next((t for t in CATEGORY_PRIORITY if t in tags), "other")
        if per_cat.get(cat, 0) >= max_per_category:
            continue
        per_cat[cat] = per_cat.get(cat, 0) + 1
        item["reasons"] = [k for k, c in sorted(item["contrib"].items(), key=lambda x: -x[1]) if c > 0.02][:3]
        item["cautions"] = [k for k, h in item["penalty_hits"].items() if h >= 0.5 and k not in item["reasons"]]
        out.append(item)
        if len(out) == n:
            break
    return out
