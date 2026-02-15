import re
import math
from typing import Optional

def parse_first_float(text: str) -> Optional[float]:
    if not text:
        return None
    t = text.strip().lower().replace(",", ".")
    m = re.search(r"(\d+(\.\d+)?)", t)
    if not m:
        return None
    try:
        return float(m.group(1))
    except ValueError:
        return None

def circumference_to_diameter(c_cm: float) -> float:
    return float(c_cm) / math.pi
