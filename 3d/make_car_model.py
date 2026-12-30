"""Wraps car.glb in a script file, so a page opened from disk can load it.

Run again after changing car.glb: python make_car_model.py
"""
import base64
from pathlib import Path

folder = Path(__file__).parent
data = base64.b64encode((folder / "car.glb").read_bytes()).decode("ascii")
(folder / "car-model.js").write_text(f'window.CAR_GLB_BASE64 = "{data}";\n', encoding="ascii")
