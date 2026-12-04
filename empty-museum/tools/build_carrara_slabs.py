"""Two Carrara slabs for the desktop hall walls.

Cycles' bake in Blender 4.0.2 stores an empty color buffer here, so this
script evaluates the procedural recipe itself: a diagonal wave, warped by
sine noise, drawn as thin gray veins on a cream ground.

  blender --background --factory-startup --python empty-museum/tools/build_carrara_slabs.py -- \\
    --out empty-museum/assets/marble/carrara-slabs.jpg
"""
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "assets" / "marble" / "carrara-slabs.jpg"


def option(flag, default):
    argv = __import__("sys").argv
    if "--" in argv and flag in argv[argv.index("--") + 1:]:
        tail = argv[argv.index("--") + 1:]
        return tail[tail.index(flag) + 1]
    return default


def slab(seed, tilt, width, height):
    y, x = np.mgrid[0:height, 0:width]
    u = x / width
    v = y / height
    warp = 0.045 * np.sin(u * 9.0 + seed) + 0.03 * np.cos(v * 7.0 + seed * 1.4)
    warp += 0.02 * np.sin((u + v) * 14.0 + seed * 0.7)
    diag = u * np.cos(tilt) + v * np.sin(tilt) + warp
    main = np.sin(diag * np.pi * (1.7 + seed * 0.25))
    second = np.sin((diag * 1.6 + v * 0.8 + seed * 0.2) * np.pi * 3.2)
    vein = np.exp(-(main ** 2) / 0.0035)
    vein += 0.4 * np.exp(-(second ** 2) / 0.0016)
    vein = np.clip(vein, 0.0, 1.0)
    cream = np.array([0.84, 0.87, 0.91], np.float32)
    gray = np.array([0.52, 0.55, 0.60], np.float32)
    mask = vein[..., None]
    return cream * (1.0 - mask) + gray * mask


def main():
    out = Path(option("--out", str(DEFAULT_OUT))).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    width = height = 2048
    image = np.ones((height, width, 4), np.float32)
    image[:, :, 3] = 1.0
    image[height // 2:, :, :3] = slab(1.0, 0.62, width, height // 2)
    image[:height // 2, :, :3] = slab(2.3, 0.48, width, height // 2)
    # Blender images are bottom-up.
    flat = np.flipud(image).ravel()
    stored = bpy.data.images.new("carrara", width, height, alpha=False)
    stored.pixels.foreach_set(flat)
    stored.filepath_raw = str(out if out.suffix.lower() in {".jpg", ".jpeg", ".png"} else out.with_suffix(".jpg"))
    stored.file_format = "JPEG" if stored.filepath_raw.lower().endswith(("jpg", "jpeg")) else "PNG"
    stored.save()
    print("SLABS", stored.filepath_raw, flush=True)


if __name__ == "__main__":
    main()
