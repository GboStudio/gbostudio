"""Eight Carrara slabs for the desktop hall walls.

Cycles cannot bake this procedural field in Blender 4.0.2 (the emission buffer
stays empty), so the script evaluates it and stores the image through Blender.
Veins are ridges of domain-warped value noise, stretched along the slab, not
a sine wave. Each cell is a different cut.

  blender --background --factory-startup --python empty-museum/tools/build_carrara_slabs.py -- \\
    --out empty-museum/assets/marble/carrara-slabs.jpg
"""
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "assets" / "marble" / "carrara-slabs.jpg"
COLS = 4
ROWS = 2


def option(flag, default):
    argv = __import__("sys").argv
    if "--" in argv and flag in argv[argv.index("--") + 1:]:
        tail = argv[argv.index("--") + 1:]
        return tail[tail.index(flag) + 1]
    return default


def hash2(ix, iy):
    x = ix.astype(np.int64)
    y = iy.astype(np.int64)
    n = (x * 374761393 + y * 668265263) & 0x7FFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    return ((n & 65535).astype(np.float32) / np.float32(65535.0))


def vnoise(x, y):
    xi = np.floor(x).astype(np.int64)
    yi = np.floor(y).astype(np.int64)
    xf = (x - xi).astype(np.float32)
    yf = (y - yi).astype(np.float32)
    u = xf * xf * (3.0 - 2.0 * xf)
    v = yf * yf * (3.0 - 2.0 * yf)
    n00 = hash2(xi, yi)
    n10 = hash2(xi + 1, yi)
    n01 = hash2(xi, yi + 1)
    n11 = hash2(xi + 1, yi + 1)
    return n00 * (1 - u) * (1 - v) + n10 * u * (1 - v) + n01 * (1 - u) * v + n11 * u * v


def fbm(x, y, octaves, lac=2.03, gain=0.5):
    amp = 1.0
    total = np.zeros(x.shape, np.float32)
    norm = 0.0
    for _ in range(octaves):
        total += amp * vnoise(x, y)
        norm += amp
        x = x * lac + 1.7
        y = y * lac + 9.2
        amp *= gain
    return total / norm


def slab(seed, width, height):
    y, x = np.mgrid[0:height, 0:width]
    u = (x / width).astype(np.float32)
    v = (y / height).astype(np.float32)
    s = float(seed) * 2.3
    u = u + s
    v = v + s * 0.47
    base = 0.35 + (int(seed) % 4) * 0.28
    ang = base + 0.16 * (fbm(u * 0.8, v * 0.7, 3) - 0.5)
    c = np.cos(ang).astype(np.float32)
    si = np.sin(ang).astype(np.float32)
    xr = c * u + si * v
    yr = -si * u + c * v
    # An offset wanders the gaps. A varying frequency would close the veins into contours.
    offset = 0.18 * (fbm(yr * 1.4 + seed, xr * 0.25, 4) - 0.5)
    offset += 0.07 * (fbm(yr * 3.3, xr * 0.4, 3) - 0.5)
    n = fbm((xr + offset) * 5.2, yr * 0.16, 5)
    ridge = 1.0 - np.abs(n * 2.0 - 1.0)
    gate = 0.928 + 0.025 * (fbm(yr * 2.6, xr * 0.3, 3) - 0.5)
    hair = np.clip((ridge - gate) / 0.04, 0.0, 1.0)
    life = fbm(yr * 1.5 + 1.2, xr * 0.35, 3)
    hair *= np.clip((life - 0.36) / 0.22, 0.0, 1.0)
    n2 = fbm((xr * 1.7 + offset) * 4.4 + 3.0, yr * 0.12, 4)
    fine = np.clip((1.0 - np.abs(n2 * 2.0 - 1.0) - 0.95) / 0.035, 0.0, 1.0)
    fine *= np.clip((fbm(yr * 2.1 + 5.0, xr * 0.2, 2) - 0.42) / 0.3, 0.0, 1.0)
    # A short fork: the same field, shifted, and only where a sparse mask opens.
    split = np.clip((fbm(yr * 0.9 + 2.4, xr * 0.3, 3) - 0.60) / 0.16, 0.0, 1.0)
    ns = fbm((xr + offset + 0.09) * 5.2, yr * 0.16, 5)
    branch = np.clip((1.0 - np.abs(ns * 2.0 - 1.0) - 0.93) / 0.04, 0.0, 1.0) * split
    cloud = fbm(u * 1.5 + 0.6, v * 1.2, 4)
    soft = np.clip((cloud - 0.58) / 0.35, 0.0, 1.0)
    busy = np.clip((fbm(u * 0.9 + seed, v * 0.7, 3) - 0.28) / 0.42, 0.0, 1.0)
    vein = np.clip(hair * 0.9 + fine * 0.45 + branch * 0.55, 0.0, 1.0) * (0.2 + 0.8 * busy)
    ground = np.array([0.94, 0.952, 0.966], np.float32)
    haze = np.array([0.82, 0.84, 0.865], np.float32)
    ink = np.array([0.56, 0.585, 0.62], np.float32)
    rgb = ground * (1.0 - soft[..., None] * 0.14) + haze * (soft[..., None] * 0.14)
    rgb = rgb * (1.0 - vein[..., None]) + ink * vein[..., None]
    speck = vnoise(u * 70.0 + seed * 9.0, v * 70.0)
    rgb *= (0.988 + 0.012 * speck)[..., None]
    return np.clip(rgb, 0.0, 1.0)


def main():
    out = Path(option("--out", str(DEFAULT_OUT))).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cell_w, cell_h = 1024, 1024
    width, height = cell_w * COLS, cell_h * ROWS
    image = np.ones((height, width, 4), np.float32)
    image[:, :, 3] = 1.0
    for index in range(COLS * ROWS):
        col = index % COLS
        row = index // COLS
        # Row 0 is the top of the file. Blender stores images bottom-up later.
        y0 = row * cell_h
        x0 = col * cell_w
        tile = slab(index + 1, cell_w, cell_h)
        image[y0:y0 + cell_h, x0:x0 + cell_w, :3] = tile
        print("SLAB", index, "mean", tile.mean(axis=(0, 1)), flush=True)
    flat = np.flipud(image).ravel()
    stored = bpy.data.images.new("carrara", width, height, alpha=False)
    stored.pixels.foreach_set(flat)
    stored.filepath_raw = str(out if out.suffix.lower() in {".jpg", ".jpeg", ".png"} else out.with_suffix(".jpg"))
    stored.file_format = "JPEG" if stored.filepath_raw.lower().endswith(("jpg", "jpeg")) else "PNG"
    stored.save()
    print("SLABS", stored.filepath_raw, flush=True)


if __name__ == "__main__":
    main()
