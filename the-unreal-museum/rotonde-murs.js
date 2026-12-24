/**
 * Rotonde Pilote — les murs.
 *
 * Avant : une seule image de marbre tendue sur chaque pan, sans joint. Maintenant chaque pan est
 * appareillé comme un vrai mur de pierre :
 * - un soubassement plus sombre, coiffé d’une cimaise de pierre et d’un filet de laiton ;
 * - au-dessus, de grandes dalles posées en quinconce, chacune taillée ailleurs dans le bloc
 *   (le veinage et la teinte changent d’une dalle à l’autre, une dalle sur deux est retournée) ;
 * - des joints fins, creusés (carte de relief) et mats (carte de rugosité).
 *
 * Tout est dessiné dans le navigateur à partir du marbre scanné déjà chargé : aucun fichier de plus.
 */
import {ROTONDE, wallPose} from "./rotonde-layout.mjs?v=20261224portail1";

/** Mesures d’un pan de mur, en mètres. */
export const WALL = {
  width: 6.55,
  dadoTop: 0.76,
  slabHeight: 1.065,
  slabsAcross: 4,
  dadoAcross: 3,
  joint: 0.0045,
  railHeight: 0.07
};

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dalles d’un pan : rectangles en mètres depuis le sol, avec le coin du bloc où chacune est taillée. */
export function wallSlabs(height = ROTONDE.wallHeight) {
  const random = seeded(20261224);
  const slabs = [];
  const dadoW = WALL.width / WALL.dadoAcross;
  for (let i = 0; i < WALL.dadoAcross; i++) {
    slabs.push({x: i * dadoW, y: 0, w: dadoW, h: WALL.dadoTop, dado: true, u: random(), v: random(), flip: random() > 0.5, tone: (random() - 0.5) * 0.06});
  }
  const slabW = WALL.width / WALL.slabsAcross;
  let row = 0;
  for (let y = WALL.dadoTop; y < height - 0.001; y += WALL.slabHeight, row++) {
    const h = Math.min(WALL.slabHeight, height - y);
    // Quinconce : un rang sur deux commence par une demi-dalle.
    const shift = row % 2 ? -slabW / 2 : 0;
    for (let x = shift; x < WALL.width - 0.001; x += slabW) {
      const left = Math.max(0, x);
      const right = Math.min(WALL.width, x + slabW);
      slabs.push({x: left, y, w: right - left, h, dado: false, u: random(), v: random(), flip: random() > 0.5, tone: (random() - 0.5) * 0.09});
    }
  }
  return slabs;
}

export function initMurs(app) {
  const {THREE, scene, mobile} = app;
  const state = {name: "murs", done: false, tick: null};
  const size = mobile ? 1024 : 2048;
  const height = ROTONDE.wallHeight;
  const px = metres => metres / WALL.width * size;
  const py = metres => size - metres / height * size;

  function canvasOf(fill) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
    return {canvas, ctx};
  }

  /** Dessine l’image de marbre dans chaque dalle, taillée à un endroit différent du bloc. */
  function paintSlabs(ctx, image, slabs, tileMetres) {
    const tile = px(tileMetres);
    for (const slab of slabs) {
      const x = px(slab.x);
      const y = py(slab.y + slab.h);
      const w = px(slab.w);
      const hh = size * slab.h / height;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, hh);
      ctx.clip();
      ctx.translate(x + (slab.flip ? w : 0), y);
      ctx.scale(slab.flip ? -1 : 1, 1);
      // Le bloc est assez grand pour que deux dalles voisines ne montrent jamais le même veinage.
      const ox = -slab.u * tile;
      const oy = -slab.v * tile;
      for (let ty = oy; ty < hh; ty += tile) {
        for (let tx = ox; tx < w; tx += tile) ctx.drawImage(image, tx, ty, tile, tile);
      }
      ctx.restore();
    }
  }

  function build(colorImage, roughImage) {
    const slabs = wallSlabs(height);
    const joint = Math.max(1.4, px(WALL.joint));

    /* Couleur. */
    const color = canvasOf("#e9e3d8");
    paintSlabs(color.ctx, colorImage, slabs, 2.7);
    for (const slab of slabs) {
      const x = px(slab.x);
      const y = py(slab.y + slab.h);
      const w = px(slab.w);
      const h = size * slab.h / height;
      if (slab.dado) {
        // Soubassement : la même pierre, plus sombre et plus chaude.
        color.ctx.globalCompositeOperation = "multiply";
        color.ctx.fillStyle = "rgb(200, 185, 162)";
        color.ctx.fillRect(x, y, w, h);
        color.ctx.globalCompositeOperation = "source-over";
      }
      // Teinte propre à chaque dalle.
      color.ctx.fillStyle = slab.tone > 0 ? `rgba(255, 248, 236, ${slab.tone.toFixed(3)})` : `rgba(58, 46, 34, ${(-slab.tone).toFixed(3)})`;
      color.ctx.fillRect(x, y, w, h);
    }

    /* Relief (creux des joints) et rugosité (dalles polies, joints mats). */
    const relief = canvasOf("rgb(128, 128, 255)");
    const rough = canvasOf("#6b6b6b");
    paintSlabs(rough.ctx, roughImage, slabs, 2.7);
    rough.ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    rough.ctx.fillRect(0, 0, size, size);
    const lines = (ctx, style, offset, width) => {
      ctx.fillStyle = style;
      for (const slab of slabs) {
        const x = px(slab.x);
        const y = py(slab.y + slab.h);
        const w = px(slab.w);
        const h = size * slab.h / height;
        // Joint du dessus et joint de droite de chaque dalle.
        ctx.fillRect(x, y - width / 2 + offset.y, w, width);
        if (slab.x + slab.w < WALL.width - 0.001) ctx.fillRect(x + w - width / 2 + offset.x, y, width, h);
      }
    };
    lines(color.ctx, "rgba(64, 52, 40, 0.62)", {x: 0, y: 0}, joint);
    lines(color.ctx, "rgba(255, 255, 255, 0.2)", {x: joint, y: joint}, Math.max(1, joint * 0.6));
    lines(rough.ctx, "rgb(230, 230, 230)", {x: 0, y: 0}, joint * 1.3);
    // Les deux lèvres du joint penchent l’une vers l’autre.
    lines(relief.ctx, "rgb(128, 82, 240)", {x: 0, y: -joint * 0.6}, joint * 0.9);
    lines(relief.ctx, "rgb(128, 174, 240)", {x: 0, y: joint * 0.6}, joint * 0.9);
    const sides = (style, dx) => {
      relief.ctx.fillStyle = style;
      for (const slab of slabs) {
        if (slab.x + slab.w >= WALL.width - 0.001) continue;
        relief.ctx.fillRect(px(slab.x + slab.w) + dx - joint * 0.45, py(slab.y + slab.h), joint * 0.9, size * slab.h / height);
      }
    };
    sides("rgb(174, 128, 240)", -joint * 0.6);
    sides("rgb(82, 128, 240)", joint * 0.6);

    const texture = (canvas, srgb) => {
      const map = new THREE.CanvasTexture(canvas);
      if (srgb) map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = mobile ? 2 : 8;
      return map;
    };

    // Le même appareil sert aux murs de la galerie : une largeur de texture vaut `WALL.width`, sa hauteur celle du mur.
    const skin = {map: texture(color.canvas, true), normalMap: texture(relief.canvas, false), roughnessMap: texture(rough.canvas, false)};
    app.world.wallSkin = skin;
    app.emit("murs", skin);
    for (const mesh of scene.children.filter(child => child.isMesh && child.name === "rotonde-walls")) {
      // Les colonnes gardent le marbre continu : le mur reçoit sa propre matière.
      const material = mesh.material === app.materials.marble ? mesh.material.clone() : mesh.material;
      material.map = skin.map;
      material.normalMap = skin.normalMap;
      material.normalScale = new THREE.Vector2(0.9, 0.9);
      material.roughnessMap = skin.roughnessMap;
      material.roughness = 0.84;
      material.needsUpdate = true;
      mesh.material = material;
      // Un pan sur deux décale son appareil d’une demi-dalle : les joints ne se répondent pas d’un mur à l’autre.
      const uv = mesh.geometry.attributes.uv;
      const perWall = uv.count / ROTONDE.sides;
      if (Number.isInteger(perWall) && !mesh.userData.staggered) {
        for (let i = 0; i < uv.count; i++) {
          if (Math.floor(i / perWall) % 2) uv.setX(i, uv.getX(i) + 0.5 / WALL.slabsAcross);
        }
        uv.needsUpdate = true;
        mesh.userData.staggered = true;
      }
    }
    app.overlay.dataset.rotondeMurs = "appareil";
  }

  /* Cimaise de pierre et filet de laiton au-dessus du soubassement, sur les huit pans. */
  const rails = [];
  const fillets = [];
  for (let i = 0; i < ROTONDE.sides; i++) {
    const pose = wallPose(i);
    const place = (geometry, y, out) => {
      geometry.rotateY(pose.angle);
      geometry.translate(pose.x + pose.nx * out, y, pose.z + pose.nz * out);
      return geometry;
    };
    rails.push(place(new THREE.BoxGeometry(WALL.width + 0.02, WALL.railHeight, 0.06), WALL.dadoTop, 0.205));
    fillets.push(place(new THREE.BoxGeometry(WALL.width + 0.02, 0.012, 0.066), WALL.dadoTop + WALL.railHeight / 2 + 0.006, 0.205));
  }
  const rail = new THREE.Mesh(app.mergeGeometries(rails, false), app.materials.travertine);
  rail.name = "rotonde-rail";
  rail.receiveShadow = true;
  const fillet = new THREE.Mesh(app.mergeGeometries(fillets, false), app.materials.brass);
  fillet.name = "rotonde-rail-fillet";
  scene.add(rail, fillet);

  state.tick = () => {
    if (state.done) return;
    const marble = app.materials.marble;
    const color = marble.map?.image;
    const rough = marble.roughnessMap?.image;
    if (!color?.width || !rough?.width) return;
    state.done = true;
    try {
      build(color, rough);
    } catch (error) {
      // Le mur garde alors son marbre continu : la salle reste visitable.
      console.warn("[Rotonde] appareil des murs non dessiné", error?.message || error);
    }
  };
  return state;
}
