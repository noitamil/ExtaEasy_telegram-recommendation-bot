from typing import Dict, Any, List, Tuple
import numpy as np
from logic.vectors import pose_vector

W_SIM = 0.55
W_PELVIS = 0.25
W_SIZE = 0.20

def cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    denom = (np.linalg.norm(a) * np.linalg.norm(b)) + 1e-9
    return float(np.dot(a, b) / denom)

def pelvis_penalty(pose_vec: Dict[str, float], pelvis_type: str) -> float:
    depth = pose_vec.get("depth", 0.5)
    hip_open = pose_vec.get("hip_open", 0.5)
    tilt = pose_vec.get("tilt", 0.0)
    control = pose_vec.get("control_depth", 0.5)

    pen = 0.0
    if pelvis_type == "A":
        pen += depth * 0.18
        pen += hip_open * 0.12
    if pelvis_type == "P":
        pen += depth * 0.22
        pen -= control * 0.10
    if pelvis_type == "An":
        pen += max(0.0, -tilt) * 0.10
    return max(0.0, pen)

def size_penalty(pose_vec: Dict[str, float], length_cm: float, width_cm: float) -> float:
    L = (length_cm - 10.0) / 10.0
    W = (width_cm - 3.0) / 2.5
    L = max(0.0, min(1.0, L))
    W = max(0.0, min(1.0, W))

    depth = pose_vec.get("depth", 0.5)
    control = pose_vec.get("control_depth", 0.5)
    hip_open = pose_vec.get("hip_open", 0.5)

    pen = 0.0
    pen += max(0.0, (L - 0.6)) * depth * (1.0 - control) * 0.35
    pen += max(0.0, (W - 0.6)) * (1.0 - hip_open) * 0.25
    return max(0.0, pen)

def build_comfort_vector(selected_entries: List[Dict[str, Any]], pose_map: Dict[str, Dict[str, Any]]) -> np.ndarray:
    vecs = []
    for e in selected_entries:
        pose = pose_map[e["pose_id"]]
        v = pose_vector(pose, e["range_id"])
        vecs.append(np.array(v, dtype=float))
    return np.mean(np.stack(vecs), axis=0)

def recommend(
    selected_entries: List[Dict[str, Any]],
    all_poses: List[Dict[str, Any]],
    pelvis_type: str,
    length_cm: float,
    width_cm: float,
    top_n: int = 5,
    alt_n: int = 3,
) -> Tuple[List[Tuple[str, float]], List[Tuple[str, float]]]:

    pose_map = {p["id"]: p for p in all_poses}
    selected_ids = {e["pose_id"] for e in selected_entries}
    comfort = build_comfort_vector(selected_entries, pose_map)

    scored = []
    for p in all_poses:
        if p["id"] in selected_ids:
            continue

        best_label = None
        best_score = None

        ranges = p.get("ranges", [])
        if not ranges:
            ranges = [{"id": None, "label": "прямо", "delta": {}}]

        for r in ranges:
            v_list = pose_vector(p, r["id"])
            v_arr = np.array(v_list, dtype=float)
            sim = cosine_sim(comfort, v_arr)

            pose_dict = dict(p["base_vector"])
            for k, dv in (r.get("delta", {}) or {}).items():
                pose_dict[k] = float(pose_dict.get(k, 0.0)) + float(dv)

            pen = pelvis_penalty(pose_dict, pelvis_type) + size_penalty(pose_dict, length_cm, width_cm)
            score = (W_SIM * sim) - (W_PELVIS * pen) - (W_SIZE * pen)

            label = f"{p['name']} — {r.get('label','прямо')}"
            if (best_score is None) or (score > best_score):
                best_score = score
                best_label = label

        scored.append((best_label, float(best_score)))

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:top_n], scored[top_n:top_n + alt_n]
