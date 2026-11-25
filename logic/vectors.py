"""Pose vectors.

Base 10 parameters come from data/poses.json (hand-assigned expert estimates).
Three extra parameters are derived here from pose tags unless poses.json sets them:

  clit_access       — how easy external stimulation is (hands free / body contact)
  lumbar_flexion    — how much the position rounds the lower back
  lumbar_extension  — how much the position arches the lower back
  leader            — who mostly sets the pace: 0 = she leads, 1 = he leads
  upper_body_load   — how long he holds his weight on his arms

Why split lumbar load: Sidorkewicz & McGill (Spine 2014; Eur Spine J 2015) showed that
positions suitable for flexion-intolerant back pain can be bad for extension-intolerant
pain and vice versa. These derived values are estimates — refine them in poses.json.
"""
from typing import Any, Dict

BASE_KEYS = [
    "depth", "tilt", "hip_open", "lumbar_load", "knee_load",
    "control_depth", "rhythm_intensity", "closeness",
    "front_pressure", "back_pressure",
]
EXTRA_KEYS = ["clit_access", "lumbar_flexion", "lumbar_extension", "leader", "upper_body_load"]
VECTOR_KEYS = BASE_KEYS + EXTRA_KEYS

# per-tag estimates; the highest matching value wins
_CLIT = {"female_top": 0.75, "side": 0.65, "seated": 0.65, "rear_entry": 0.55, "bed_edge": 0.5,
         "floor_support": 0.45, "male_top": 0.4, "standing": 0.4}
_FLEX = {"male_top": 0.5, "seated": 0.45, "side": 0.35, "bed_edge": 0.35, "female_top": 0.3,
         "rear_entry": 0.3, "floor_support": 0.3, "standing": 0.2}
_LEAD = {"male_top": 0.85, "standing": 0.85, "rear_entry": 0.8, "bed_edge": 0.7, "floor_support": 0.7,
         "side": 0.5, "seated": 0.4, "female_top": 0.15}
_ARMS = {"male_top": 0.7, "standing": 0.4, "floor_support": 0.3, "rear_entry": 0.2, "bed_edge": 0.2,
         "side": 0.1, "seated": 0.1, "female_top": 0.05}
_EXT = {"rear_entry": 0.65, "standing": 0.45, "floor_support": 0.45, "female_top": 0.4,
        "seated": 0.3, "bed_edge": 0.3, "male_top": 0.25, "side": 0.25}


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def _from_tags(table: Dict[str, float], tags) -> float:
    vals = [table[t] for t in tags if t in table]
    return max(vals) if vals else 0.4


def base_with_extras(pose: Dict[str, Any]) -> Dict[str, float]:
    v = {k: float(pose["base_vector"].get(k, 0.0)) for k in BASE_KEYS}
    tags = pose.get("tags", [])
    lum = v.get("lumbar_load", 0.25)
    derived = {
        "clit_access": _from_tags(_CLIT, tags) + (0.05 if "high_closeness" in tags else 0.0),
        "lumbar_flexion": _from_tags(_FLEX, tags) + (lum - 0.25) * 0.5,
        "lumbar_extension": _from_tags(_EXT, tags) + (lum - 0.25) * 0.5,
        # female_top first: a pose tagged female_top is led by her even if other tags say otherwise
        "leader": _LEAD["female_top"] if "female_top" in tags else _from_tags(_LEAD, tags),
        "upper_body_load": _ARMS["female_top"] if "female_top" in tags else _from_tags(_ARMS, tags),
    }
    if pose["id"] == "P0009":  # legs on shoulders: strong posterior pelvic tilt
        derived["lumbar_flexion"] = 0.8
    if pose["id"] in ("P0011", "P0014", "P0019"):  # spooning family: curled spine; McGill found
        derived["lumbar_flexion"] = 0.6           # spooning can be poor for flexion-intolerant pain
    for k in EXTRA_KEYS:
        v[k] = clamp01(float(pose["base_vector"].get(k, derived[k])))
    return v


def apply_range_delta(base: Dict[str, float], delta: Dict[str, float]) -> Dict[str, float]:
    out = dict(base)
    for k, dv in (delta or {}).items():
        out[k] = float(out.get(k, 0.0)) + float(dv)
    for k in out:
        out[k] = max(-1.0, min(1.0, out[k])) if k == "tilt" else clamp01(out[k])
    return out


def pose_dict(pose: Dict[str, Any], range_id: str | None = None) -> Dict[str, float]:
    base = base_with_extras(pose)
    if not range_id:
        return base
    for r in pose.get("ranges", []):
        if r["id"] == range_id:
            return apply_range_delta(base, r.get("delta", {}))
    return base


def vector_to_list(vec: Dict[str, float]) -> list[float]:
    return [float(vec.get(k, 0.0)) for k in VECTOR_KEYS]


def pose_vector(pose: Dict[str, Any], range_id: str | None = None) -> list[float]:
    """Kept for backward compatibility with the v1 recommender."""
    return vector_to_list(pose_dict(pose, range_id))
