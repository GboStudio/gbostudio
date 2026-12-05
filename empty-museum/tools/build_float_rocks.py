"""A few stones for the desktop skylight. Original geometry, no paid asset.

  blender --background --factory-startup --python empty-museum/tools/build_float_rocks.py -- \\
    --out empty-museum/assets/rocks/float-rock.glb
"""
import math
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "assets" / "rocks" / "float-rock.glb"


def option(flag, default):
    argv = __import__("sys").argv
    if "--" in argv and flag in argv[argv.index("--") + 1:]:
        tail = argv[argv.index("--") + 1:]
        return tail[tail.index(flag) + 1]
    return default


def displace(obj, seed, amount):
    mesh = obj.data
    for vert in mesh.vertices:
        x, y, z = vert.co
        n = math.sin(x * 3.1 + seed) * math.cos(y * 2.4 + seed * 1.7) * math.sin(z * 2.8 + seed * 0.6)
        n += 0.35 * math.sin((x + z) * 6.5 + seed)
        vert.co += vert.normal * amount * n
    mesh.update()


def main():
    out = Path(option("--out", str(DEFAULT_OUT))).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.42, location=(0, 0, 0))
    rock = bpy.context.active_object
    rock.name = "float-rock"
    displace(rock, 1.3, 0.22)
    bpy.ops.object.shade_smooth()
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        use_selection=False,
        export_apply=True,
    )
    print("ROCK", out, flush=True)


if __name__ == "__main__":
    main()
