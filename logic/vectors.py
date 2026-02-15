from typing import Dict, Any

VECTOR_KEYS = [
    "depth", "tilt", "hip_open", "lumbar_load", "knee_load",
    "control_depth", "rhythm_intensity", "closeness",
    "front_pressure", "back_pressure"
]

def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))

def apply_range_delta(base: Dict[str, float], delta: Dict[str, float]) -> Dict[str, float]:
    out = dict(base)
    for k, v in (delta or {}).items():
        out[k] = float(out.get(k, 0.0)) + float(v)

    for k in out:
        if k == "tilt":
            out[k] = max(-1.0, min(1.0, out[k]))
        else:
            out[k] = clamp01(out[k])
    return out

def vector_to_list(vec: Dict[str, float]) -> list[float]:
    return [float(vec.get(k, 0.0)) for k in VECTOR_KEYS]

def pose_vector(pose: Dict[str, Any], range_id: str | None = None) -> list[float]:
    base = pose["base_vector"]
    if not range_id:
        return vector_to_list(base)

    delta = {}
    for r in pose.get("ranges", []):
        if r["id"] == range_id:
            delta = r.get("delta", {})
            break

    merged = apply_range_delta(base, delta)
    return vector_to_list(merged)
