"""Warm picture-light cookie. Original, no third-party image.

A rail spot: brightest just above the frame, softer toward the ceiling,
fading down across the gilt. Alpha is exactly zero on a wide margin so
the quad has no rectangular edge. The colour stays warm (about 3000 K);
the peak alpha is low enough that, added on the marble, no channel reaches 255.

  python3 empty-museum/tools/build_frame_light.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "lights" / "frame-pool.png"

# Peak sits at this v (0 = top of the texture). placePictureLights aligns it
# a short way above each frame.
PEAK_V = 0.30


def main():
    n = 512
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    v = y / (n - 1)
    u = (x / (n - 1) - 0.5) * 2.0
    # Narrower at the rail, opening as the cone falls.
    width = np.clip(0.40 + (v - 0.18) * 0.34, 0.32, 0.78)
    hy = (v - PEAK_V) / 0.20
    hx = u / width
    fall = np.exp(-(hx * hx + hy * hy) * 1.55)
    # Soften the crown so the brightest point is a warm oval, not a spike
    # against the already bright top of the wall.
    crown = np.clip((PEAK_V - v) / PEAK_V, 0.0, 1.0)
    fall *= 1.0 - 0.78 * np.power(crown, 0.85)
    # A thin warm line where the gilt sits (frame top is placed near v=0.52).
    gilt = np.exp(-((v - 0.52) / 0.045) ** 2) * np.exp(-(u / 0.62) ** 2)
    fall = np.maximum(fall, gilt * 0.28)
    margin = np.minimum(np.minimum(x, (n - 1) - x), np.minimum(y, (n - 1) - y)) / n
    fall *= np.clip(margin / 0.13, 0.0, 1.0)
    fall *= np.clip((v - 0.045) / 0.14, 0.0, 1.0)
    fall *= np.clip((0.97 - v) / 0.20, 0.0, 1.0)
    fall = np.clip(fall, 0.0, None)
    peak = float(fall.max()) or 1.0
    fall /= peak
    # Added in sRGB on the wall under the cone, which stays at its old level.
    # 0.07 keeps that peak under 255.
    alpha = fall * 0.07
    color = np.array([255, 174, 96], np.float32)
    image = np.zeros((n, n, 4), np.uint8)
    image[:, :, 0] = color[0]
    image[:, :, 1] = color[1]
    image[:, :, 2] = color[2]
    image[:, :, 3] = np.clip(np.round(alpha * 255.0), 0, 255).astype(np.uint8)
    image[:6, :, 3] = 0
    image[-6:, :, 3] = 0
    image[:, :6, 3] = 0
    image[:, -6:, 3] = 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(image, "RGBA").save(OUT)
    print(
        "LIGHT", OUT.name,
        "peakAlpha", int(image[:, :, 3].max()),
        "atFrameTop", int(image[int(0.52 * (n - 1)), n // 2, 3]),
        "edge", int(image[0].max()), int(image[-1].max()), int(image[:, 0].max())
    )


if __name__ == "__main__":
    main()
