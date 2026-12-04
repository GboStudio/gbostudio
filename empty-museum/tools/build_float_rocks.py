"""Sharp fractured stone for the desktop skylight. Original geometry.

Each piece is a Voronoi cell cut from a block: planar faces, sharp edges,
no rounding. A one-segment bevel is not applied; the edges stay crisp.

  blender --background --factory-startup --python empty-museum/tools/build_float_rocks.py -- \\
    --out empty-museum/assets/rocks/blocks.glb
"""
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "assets" / "rocks" / "blocks.glb"

# width, height, depth, sites
BLOCKS = (
    (1.2, 0.9, 1.05, 4),
    (1.05, 1.0, 0.85, 4),
    (0.95, 1.15, 0.8, 5),
    (1.3, 0.75, 0.9, 4),
    (0.88, 0.95, 1.1, 5),
    (1.15, 0.85, 0.7, 4),
)


def option(flag, default):
    argv = __import__("sys").argv
    if "--" in argv and flag in argv[argv.index("--") + 1:]:
        tail = argv[argv.index("--") + 1:]
        return tail[tail.index(flag) + 1]
    return default


def make_box(sx, sy, sz):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for vert in bm.verts:
        vert.co.x *= sx
        vert.co.y *= sy
        vert.co.z *= sz
    return bm


def fracture(sx, sy, sz, count, rng):
    sites = [
        Vector((rng.uniform(-sx, sx) * 0.42, rng.uniform(-sy, sy) * 0.42, rng.uniform(-sz, sz) * 0.42))
        for _ in range(count)
    ]
    chunks = []
    for index, site in enumerate(sites):
        piece = make_box(sx, sy, sz)
        others = [other for other_index, other in enumerate(sites) if other_index != index]
        others.sort(key=lambda other: (other - site).length)
        for other in others[:3]:
            direction = other - site
            if direction.length < 1e-5:
                continue
            direction.normalize()
            mid = (site + other) * 0.5
            geom = [g for g in list(piece.verts) + list(piece.edges) + list(piece.faces) if getattr(g, "is_valid", True)]
            bmesh.ops.bisect_plane(
                piece, geom=geom, dist=0.0, plane_co=mid, plane_no=direction,
                clear_inner=False, clear_outer=True,
            )
        loose = [v for v in piece.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(piece, geom=loose, context="VERTS")
        if len(piece.faces) < 4:
            piece.free()
            continue
        bmesh.ops.recalc_face_normals(piece, faces=piece.faces)
        xs = [v.co.x for v in piece.verts]
        ys = [v.co.y for v in piece.verts]
        zs = [v.co.z for v in piece.verts]
        dims = sorted((max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)))
        volume = dims[0] * dims[1] * dims[2]
        if volume < 0.012 or dims[0] < dims[2] * 0.28:
            piece.free()
            continue
        chunks.append((volume, piece))
    chunks.sort(key=lambda item: item[0], reverse=True)
    return [piece for _, piece in chunks]


def to_object(bm, name):
    bmesh.ops.triangulate(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    coords = [Vector(v.co) for v in mesh.vertices]
    center = sum(coords, Vector()) / len(coords)
    for vert in mesh.vertices:
        vert.co -= center
    max_dim = max((abs(c) for v in mesh.vertices for c in v.co), default=1.0) or 1.0
    for vert in mesh.vertices:
        vert.co /= max_dim
    mesh.update()
    color = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    for poly in mesh.polygons:
        # A small step from face to face, so each plane reads on its own.
        shade = 0.90 + 0.08 * ((poly.index * 5) % 7) / 6.0
        for loop_index in poly.loop_indices:
            color.data[loop_index].color = (shade, shade * 1.004, min(1.0, shade * 1.012), 1.0)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mat = bpy.data.materials.new(f"stone-{name}")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.93, 0.935, 0.945, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.72
    bsdf.inputs["Metallic"].default_value = 0.0
    obj.data.materials.append(mat)
    return obj


def main():
    out = Path(option("--out", str(DEFAULT_OUT))).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = random.Random(41)
    pieces = []
    for block_index, (sx, sy, sz, count) in enumerate(BLOCKS):
        for piece_index, bm in enumerate(fracture(sx, sy, sz, count, rng)):
            obj = to_object(bm, f"shard-{block_index}-{piece_index}")
            pieces.append(obj)
            print("SHARD", obj.name, "faces", len(obj.data.polygons), flush=True)
    # Keep ten distinct fragments: the larger cells, spread across the blocks.
    picked = pieces[:10]
    if len(picked) < 8:
        raise SystemExit(f"only {len(picked)} shards")
    for obj in pieces:
        obj.select_set(obj in picked)
    bpy.context.view_layer.objects.active = picked[0]
    for obj in picked:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.shade_flat()
    bpy.ops.object.select_all(action="DESELECT")
    for obj in picked:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = picked[0]
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print("ROCKS", out, out.stat().st_size, len(picked), flush=True)
    for index, obj in enumerate(picked):
        obj.location.x = (index - 4.5) * 1.6
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1800
    scene.render.resolution_y = 420
    world = bpy.data.worlds.new("preview")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.88, 0.90, 1)
    sun_data = bpy.data.lights.new("sun", "SUN")
    sun_data.energy = 3.2
    sun = bpy.data.objects.new("sun", sun_data)
    sun.rotation_euler = (0.9, 0.15, 0.4)
    bpy.context.collection.objects.link(sun)
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 32
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = (0, -12.5, 2.6)
    cam.rotation_euler = (Vector((0, 0, 0.2)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam)
    scene.camera = cam
    scene.render.filepath = "/tmp/rocks-j41.png"
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", scene.render.filepath, flush=True)


if __name__ == "__main__":
    main()
