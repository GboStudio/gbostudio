"""Précalcul de la lumière de la Rotonde Pilote (Blender Cycles, processeur).

Entrées
  --glb   la salle « en argile » : sa géométrie fixe, exportée du navigateur sans matière
  --spec  la fiche écrite par `rotonde-lumiere.mjs` (atlas, murs, voûte, lampes)
  --out   dossier de sortie

Sorties
  rotonde-lumiere-ciel.png    lumière du ciel entrée par l’oculus, rebonds compris
  rotonde-lumiere-lampes.png  lumière des lampes d’œuvre, des socles et de la corniche
  rotonde-lumiere.json        gains, réglages, version de Blender

Méthode : toute la salle est en argile blanche (albédo 0,75). Trois vues orthographiques sans
perspective regardent le sol, la voûte et chaque mur ; seules ces surfaces sont visibles de la
caméra, tout le reste continue de faire de l’ombre et de renvoyer la lumière. L’image obtenue,
divisée par l’albédo, est l’éclairement reçu : c’est lui que la page relit, avec les mêmes formules.
Le soleil n’est pas précalculé : son rayon suit l’heure du visiteur et reste en temps réel.

Usage : python bake_rotonde.py -- --glb salle.glb --spec spec.json --out dossier [--samples 96]
        [--etats ciel,lampes] [--rampe 40]   (un seul état à refaire ; puissance de la rampe de corniche, en watts)
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

ALBEDO = 0.75


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {"samples": 96, "scale": 1.0, "etats": "ciel,lampes", "rampe": 40}
    for i in range(0, len(argv) - 1, 2):
        out[argv[i].lstrip("-")] = argv[i + 1]
    out["samples"] = int(out["samples"])
    out["scale"] = float(out["scale"])
    out["rampe"] = float(out["rampe"])
    out["etats"] = [name for name in str(out["etats"]).split(",") if name in ("ciel", "lampes")]
    return out


def to_blender(x, y, z):
    """Repère du navigateur (y vers le haut) vers celui de Blender (z vers le haut)."""
    return Vector((x, -z, y))


def clay(name, colour):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Roughness"].default_value = 1.0
    return material


def add_mesh(name, verts, faces, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_shell(spec, material):
    """La salle exportée a des jours aux angles : une coque sombre empêche le ciel d’y entrer.
    La lumière du dehors ne passe plus que par l’oculus."""
    radius = spec["radius"] + 0.9
    top = spec["wallHeight"] + 0.35
    n = 48
    verts, faces = [], []
    for i in range(n):
        a = i * 2 * math.pi / n
        verts += [(math.cos(a) * radius, math.sin(a) * radius, -0.6), (math.cos(a) * radius, math.sin(a) * radius, top)]
    for i in range(n):
        j = (i + 1) % n
        faces.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    add_mesh("coque-mur", verts, faces, material)
    # Fond, sous le sol.
    add_mesh("coque-fond", [(math.cos(i * 2 * math.pi / n) * radius, math.sin(i * 2 * math.pi / n) * radius, -0.05) for i in range(n)], [tuple(range(n))], material)
    # Couronne entre le haut de la coque et la base de la voûte.
    inner = spec["dome"]["baseRadius"] - 0.25
    ring_v, ring_f = [], []
    for i in range(n):
        a = i * 2 * math.pi / n
        ring_v += [(math.cos(a) * inner, math.sin(a) * inner, top), (math.cos(a) * radius, math.sin(a) * radius, top)]
    for i in range(n):
        j = (i + 1) % n
        ring_f.append((2 * i, 2 * i + 1, 2 * j + 1, 2 * j))
    add_mesh("coque-couronne", ring_v, ring_f, material)


def add_camera(name):
    data = bpy.data.cameras.new(name)
    data.type = "ORTHO"
    data.clip_start = 0.01
    data.clip_end = 60
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def only_camera_sees(names):
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            obj.visible_camera = obj.name.split(".")[0] in names


def render(camera, width, height, ortho, path):
    scene = bpy.context.scene
    scene.camera = camera
    camera.data.ortho_scale = ortho
    camera.data.sensor_fit = "VERTICAL" if height >= width else "HORIZONTAL"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.filepath = path
    started = time.time()
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path)
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)[::-1, :, :3]
    bpy.data.images.remove(image)
    print(f"[rotonde] {os.path.basename(path)} {width}x{height} en {time.time() - started:.0f} s", flush=True)
    return pixels


def bake_state(spec, out, tag, scale):
    """Rend sol, voûte et murs pour l’état de lumière courant et les range dans l’atlas (éclairement linéaire)."""
    atlas = spec["atlas"]
    size = atlas["size"]
    sheet = np.zeros((size, size, 3), dtype=np.float32)

    def put(rect, pixels):
        sheet[rect["y"]:rect["y"] + rect["h"], rect["x"]:rect["x"] + rect["w"]] = pixels / ALBEDO

    def shrink(pixels, factor):
        if factor == 1:
            return pixels
        h, w, _ = pixels.shape
        return pixels.reshape(h // factor, factor, w // factor, factor, 3).mean(axis=(1, 3))

    over = 2 if scale >= 1 else 1
    # Sol : vue de dessus, le x du navigateur vers la droite, son z vers le bas de l’image.
    cam = add_camera("vue-sol")
    cam.location = (0, 0, 6)
    cam.rotation_euler = (0, 0, 0)
    only_camera_sees({"rotonde-floor"})
    rect = atlas["floor"]
    put(rect, render(cam, rect["w"], rect["h"], spec["floorSpan"], os.path.join(out, f"tmp-{tag}-sol.exr")))
    # Voûte : vue de dessous, à la verticale ; x vers la droite, z vers le haut de l’image.
    cam = add_camera("vue-voute")
    cam.location = (0, 0, 1.2)
    cam.rotation_euler = (math.pi, 0, 0)
    only_camera_sees({"rotonde-dome"})
    rect = atlas["dome"]
    put(rect, render(cam, rect["w"], rect["h"], spec["domeSpan"], os.path.join(out, f"tmp-{tag}-voute.exr")))
    # Murs : chacun vu de face depuis la salle. Panneaux, frise, plinthe et corniche sont lus avec lui.
    rect = atlas["walls"]
    cell = rect["w"] // spec["sides"]
    only_camera_sees({"rotonde-walls", "rotonde-niches", "rotonde-trims", "rotonde-frieze"})
    for index, wall in enumerate(spec["walls"]):
        cam = add_camera(f"vue-mur-{index}")
        eye = to_blender(wall["x"] + wall["nx"] * 2.2, spec["wallTop"] / 2, wall["z"] + wall["nz"] * 2.2)
        look = to_blender(-wall["nx"], 0, -wall["nz"])
        cam.location = eye
        cam.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
        cam.data.clip_start = 1.2
        pixels = render(cam, cell * over, rect["h"] * over, spec["wallTop"], os.path.join(out, f"tmp-{tag}-mur{index}.exr"))
        sheet[rect["y"]:rect["y"] + rect["h"], rect["x"] + index * cell:rect["x"] + (index + 1) * cell] = shrink(pixels, over) / ALBEDO
    for obj in [o for o in bpy.context.scene.objects if o.type == "CAMERA"]:
        bpy.data.objects.remove(obj, do_unlink=True)
    return sheet


def save(sheet, path):
    """Écrit l’atlas en sRGB 8 bits. Le gain ramène presque toute l’image sous le blanc ; il est rendu à la page."""
    lit = sheet[sheet > 1e-6]
    gain = 0.92 / float(np.percentile(lit, 99.6)) if lit.size else 1.0
    encoded = np.clip(sheet * gain, 0, 1) ** (1 / 2.2)
    image = bpy.data.images.new("atlas", sheet.shape[1], sheet.shape[0], alpha=False)
    rgba = np.concatenate([encoded[::-1], np.ones((*sheet.shape[:2], 1), dtype=np.float32)], axis=2)
    image.pixels.foreach_set(rgba.ravel())
    image.file_format = "PNG"
    image.filepath_raw = path
    image.save()
    bpy.data.images.remove(image)
    return gain


def main():
    opts = args()
    with open(opts["spec"], encoding="utf8") as handle:
        spec = json.load(handle)
    out = opts["out"]
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=opts["glb"])
    scene = bpy.context.scene
    white = clay("argile", (ALBEDO, ALBEDO, ALBEDO))
    for obj in scene.objects:
        if obj.type == "MESH":
            obj.data.materials.clear()
            obj.data.materials.append(white)
            # Les incrustations posées à plat sur le sol liront la lumière du sol : elles ne doivent pas l’en priver.
            if obj.name.split(".")[0] == "rotonde-band":
                obj.hide_render = True
    build_shell(spec, clay("coque", (0.02, 0.02, 0.02)))

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = opts["samples"]
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 5
    scene.cycles.sample_clamp_indirect = 8
    scene.render.threads_mode = "AUTO"
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    # Hors des surfaces regardées, l’image reste noire : le ciel ne déborde pas sur leurs bords.
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Raw"

    world = bpy.data.worlds.new("ciel")
    world.use_nodes = True
    scene.world = world
    background = world.node_tree.nodes["Background"]
    manifest = {"blender": bpy.app.version_string, "samples": opts["samples"], "albedo": ALBEDO, "atlas": spec["atlas"]}

    # État 1 : le ciel seul, par l’oculus.
    background.inputs["Color"].default_value = (0.86, 0.92, 1.0, 1)
    background.inputs["Strength"].default_value = 1.0
    if "ciel" in opts["etats"]:
        manifest["ciel"] = {"gain": save(bake_state(spec, out, "ciel", opts["scale"]), os.path.join(out, "rotonde-lumiere-ciel.png"))}

    # État 2 : les lampes seules. Une lampe par œuvre accrochée, une par socle, une rampe sur la corniche.
    background.inputs["Strength"].default_value = 0.0
    warm = (1.0, 0.86, 0.68)

    def spot(name, where, aim, watts, angle, blend):
        data = bpy.data.lights.new(name, "SPOT")
        data.energy = watts
        data.color = warm
        data.spot_size = angle
        data.spot_blend = blend
        data.shadow_soft_size = 0.12
        obj = bpy.data.objects.new(name, data)
        obj.location = where
        obj.rotation_euler = (aim - where).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(obj)

    for index, item in enumerate(spec["hung"]):
        spot(f"lampe-oeuvre-{index}", to_blender(item["x"] + item["nx"] * 1.7, 6.1, item["z"] + item["nz"] * 1.7), to_blender(item["x"], item["y"], item["z"]), 900, 0.92, 0.6)
    for index, item in enumerate(spec["plinths"]):
        spot(f"lampe-socle-{index}", to_blender(item["x"], 4.6, item["z"]), to_blender(item["x"], 1.1, item["z"]), 320, 0.8, 0.5)
    for index, wall in enumerate(spec["walls"]):
        data = bpy.data.lights.new(f"rampe-{index}", "AREA")
        data.shape = "RECTANGLE"
        data.size = 6.3
        data.size_y = 0.14
        # Rampe discrète : la nuit doit rester la nuit, ce sont les lampes d’œuvre qui dessinent la salle.
        data.energy = opts["rampe"]
        data.color = warm
        obj = bpy.data.objects.new(f"rampe-{index}", data)
        obj.location = to_blender(wall["x"] + wall["nx"] * 0.32, spec["wallHeight"] + 0.12, wall["z"] + wall["nz"] * 0.32)
        # La rampe suit le mur, éclaire vers le haut et un peu vers la salle : elle lèche la base de la voûte.
        aim = to_blender(wall["nx"] * 0.35, 1, wall["nz"] * 0.35).normalized()
        along = to_blender(-math.cos(wall["angle"]), 0, math.sin(wall["angle"])).normalized()
        back = -aim
        side = back.cross(along).normalized()
        obj.rotation_euler = Matrix((along, side, back)).transposed().to_euler()
        scene.collection.objects.link(obj)
    if "lampes" in opts["etats"]:
        manifest["lampes"] = {"rampe": opts["rampe"], "gain": save(bake_state(spec, out, "lampes", opts["scale"]), os.path.join(out, "rotonde-lumiere-lampes.png"))}

    with open(os.path.join(out, "rotonde-lumiere.json"), "w", encoding="utf8") as handle:
        json.dump(manifest, handle, indent=1)
    for name in os.listdir(out):
        if name.startswith("tmp-"):
            os.remove(os.path.join(out, name))
    print("[rotonde] fini", json.dumps({key: manifest[key] for key in ("ciel", "lampes") if key in manifest}), flush=True)


if __name__ == "__main__":
    main()
