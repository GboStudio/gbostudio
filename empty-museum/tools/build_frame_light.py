"""Soft 3000 K pool for one museum frame. Original texture, no third-party image.

The oval is brighter just above the middle, so a plane a little taller than
the frame reads as a light coming from above. Alpha falls to zero at the rim.

  python3 empty-museum/tools/build_frame_light.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "lights" / "frame-pool.png"


def main():
    n = 512
    y, x = np.mgrid[0:n, 0:n]
    u = (x / (n - 1) - 0.5) * 2.0
    v = (y / (n - 1) - 0.5) * 2.0
    # Peak slightly below center: the plane is shifted up, so the core sits
    # on the frame and the fade continues above it.
    radius = np.sqrt((u / 0.86) ** 2 + ((v + 0.12) / 0.98) ** 2)
    alpha = np.exp(-(radius ** 2) * 2.15)
    alpha *= np.clip(1.15 - radius, 0.0, 1.0)
    alpha = np.clip(alpha, 0.0, 1.0) * 0.50
    # ~3000 K. Kept under full white so the pool cannot reach 255 by itself.
    color = np.array([255, 186, 122], np.float32)
    image = np.zeros((n, n, 4), np.uint8)
    image[:, :, 0] = color[0]
    image[:, :, 1] = color[1]
    image[:, :, 2] = color[2]
    image[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(image, "RGBA").save(OUT)
    print("LIGHT", OUT, OUT.stat().st_size, "peak", int(image[:, :, 3].max()))


if __name__ == "__main__":
    main()
