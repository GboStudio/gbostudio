/**
 * Rotonde Pilote — l’anneau de pierre du centre de la salle et les tubes du néon qui y est suspendu.
 *
 * L’anneau n’est plus un tore lisse : ce sont des claveaux de marbre posés à joints vifs, tenus par des
 * agrafes de laiton, avec un filet de laiton sur la face intérieure. Quelques claveaux ont quitté leur
 * place et flottent au-dessus, comme le marbre en apesanteur sous l’oculus.
 * Le néon du visiteur est suspendu au claveau du sommet par deux tiges de laiton.
 */
import {RING, ROTONDE} from "./rotonde-layout.mjs?v=20261224salle1";
import {roundCorners} from "./rotonde-polices.mjs?v=20261224salle1";

/** Géométrie sans index, prête à être fusionnée (certaines le sont déjà). */
function flat(geometry) {
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Secteur d’anneau extrudé, centré sur le plan de l’anneau. `inset` rétrécit le secteur de tous côtés. */
function sector(THREE, from, to, inner, outer, depth, bevel = 0) {
  const shape = new THREE.Shape();
  shape.moveTo(Math.cos(from) * outer, Math.sin(from) * outer);
  shape.absarc(0, 0, outer, from, to, false);
  shape.lineTo(Math.cos(to) * inner, Math.sin(to) * inner);
  shape.absarc(0, 0, inner, to, from, true);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    steps: 1,
    curveSegments: 5,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2
  });
  geometry.translate(0, 0, -(depth - bevel * 2) / 2);
  return geometry;
}

/** Angles d’un claveau (le rang 0 est à droite, le rang `blocks / 4` au sommet). */
function span(index, gap = 0.006) {
  const step = Math.PI * 2 / RING.blocks;
  const half = step / 2 - gap / (RING.inner + RING.outer);
  return {from: index * step - half, to: index * step + half, mid: index * step};
}

/** Un claveau de marbre : arêtes adoucies, veinage et teinte qui changent d’une pierre à l’autre. */
function voussoir(THREE, index) {
  const random = seeded(index + 3);
  const {from, to} = span(index);
  const outer = RING.outer + (random() - 0.5) * 0.012;
  const depth = RING.depth + (random() - 0.5) * 0.016;
  const stone = sector(THREE, from, to, RING.inner, outer, depth, 0.011);
  stone.computeVertexNormals();
  // Le marbre garde l’échelle des murs, mais chaque pierre est taillée ailleurs dans le bloc.
  const uv = stone.attributes.uv;
  const du = random() * 3;
  const dv = random() * 3;
  const turn = random() > 0.5;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) * 0.27;
    const v = uv.getY(i) * 0.27;
    uv.setXY(i, (turn ? v : u) + du, (turn ? u : v) + dv);
  }
  const tint = 0.92 + random() * 0.1;
  const warm = 0.985 + random() * 0.02;
  const colors = new Float32Array(stone.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) {
    colors[i] = tint;
    colors[i + 1] = tint * warm;
    colors[i + 2] = tint * warm * warm;
  }
  stone.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return stone;
}

/**
 * Construit le centre de la salle.
 * Renvoie le groupe (déjà tourné vers l’entrée), les claveaux en apesanteur et de quoi les animer.
 */
export function buildRing(THREE, mergeGeometries, materials) {
  const group = new THREE.Group();
  group.name = "rotonde-ring";
  group.rotation.y = RING.facing;
  const lifted = new Map(RING.lifted.map(item => [item.index, item]));
  const add = (geometry, material, name, cast = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  /* Socle : deux degrés ronds et un berceau où repose l’anneau, d’une seule pièce. */
  const r = ROTONDE.benchRadius;
  const cradleH = RING.y - RING.outer - 0.42 + 0.22;
  const steps = [
    new THREE.CylinderGeometry(r + 0.1, r + 0.1, 0.14, 72).translate(0, 0.07, 0),
    new THREE.CylinderGeometry(r - 0.03, r, 0.28, 72).translate(0, 0.28, 0),
    new THREE.BoxGeometry(1.36, cradleH, RING.depth + 0.3).translate(0, 0.42 + cradleH / 2, 0)
  ];
  const base = add(mergeGeometries(steps.map(flat), false), materials.stone, "rotonde-bench");
  steps.forEach(geometry => geometry.dispose());
  base.userData.floor = false;
  // Filets de laiton du socle : ils rejoignent plus bas les laitons de l’anneau, en une seule pièce.
  const trims = [
    new THREE.TorusGeometry(r + 0.012, 0.012, 8, 96).rotateX(Math.PI / 2).translate(0, 0.146 - RING.y, 0),
    new THREE.BoxGeometry(1.4, 0.022, RING.depth + 0.34).translate(0, 0.42 + cradleH + 0.011 - RING.y, 0)
  ];

  /* Claveaux en place, cœur sombre derrière les joints, agrafes et filet de laiton. */
  const stones = [];
  const cores = [];
  const brassParts = [...trims];
  const step = Math.PI * 2 / RING.blocks;
  for (let index = 0; index < RING.blocks; index++) {
    if (lifted.has(index)) continue;
    const {from, to, mid} = span(index);
    stones.push(voussoir(THREE, index));
    cores.push(sector(THREE, from - 0.004, to + 0.004, RING.inner + 0.03, RING.outer - 0.03, RING.depth - 0.07));
    brassParts.push(sector(THREE, from, to, RING.inner - 0.005, RING.inner + 0.003, 0.085));
    // Une agrafe à cheval sur le joint avec la pierre suivante, sur les deux faces.
    if (!lifted.has((index + 1) % RING.blocks)) {
      const at = mid + step / 2;
      const middle = (RING.inner + RING.outer) / 2;
      for (const side of [-1, 1]) {
        const clamp = new THREE.BoxGeometry(0.03, 0.13, 0.008);
        clamp.rotateZ(at);
        clamp.translate(Math.cos(at) * middle, Math.sin(at) * middle, side * (RING.depth / 2 - 0.002));
        brassParts.push(clamp);
      }
    }
  }
  const ringGroup = new THREE.Group();
  ringGroup.position.y = RING.y;
  group.add(ringGroup);
  const put = (geometry, material, name, cast) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    ringGroup.add(mesh);
    return mesh;
  };
  const stoneMesh = put(mergeGeometries(stones, false), materials.marble, "rotonde-ring-stones", true);
  stones.forEach(geometry => geometry.dispose());
  put(mergeGeometries(cores.map(flat), false), materials.dark, "rotonde-ring-core", false);
  cores.forEach(geometry => geometry.dispose());
  put(mergeGeometries(brassParts.map(flat), false), materials.brass, "rotonde-ring-brass", false);
  brassParts.forEach(geometry => geometry.dispose());

  /* Verre fumé dans l’ouverture : il calme ce qu’on voit derrière et laisse le néon se lire, de jour comme de nuit. */
  const lens = put(new THREE.CircleGeometry(RING.inner - 0.004, 72).translate(0, 0, -0.07), materials.glass, "rotonde-ring-glass", false);
  lens.receiveShadow = false;
  lens.renderOrder = 2;

  /* Claveaux en apesanteur : chacun tourne autour de son propre centre, au-dessus de sa place vide. */
  const floating = [];
  for (const item of RING.lifted) {
    const {mid} = span(item.index);
    const middle = (RING.inner + RING.outer) / 2;
    const home = new THREE.Vector3(Math.cos(mid) * middle, Math.sin(mid) * middle, 0);
    const geometry = voussoir(THREE, item.index);
    geometry.translate(-home.x, -home.y, 0);
    const mesh = put(geometry, materials.marble, "rotonde-ring-lifted", true);
    mesh.userData.moving = true;
    // Il s’éloigne dans l’axe de sa place, puis dérive un peu de côté.
    const away = home.clone().normalize();
    mesh.position.copy(home).addScaledVector(away, item.rise).add(new THREE.Vector3(item.drift || 0, 0, (item.index % 2 ? 1 : -1) * 0.06));
    floating.push({mesh, rest: mesh.position.clone(), phase: item.index * 1.37, rise: item.rise});
  }

  return {
    group,
    ring: ringGroup,
    stones: stoneMesh,
    floating,
    tick(seconds) {
      for (const item of floating) {
        const sway = Math.min(1, item.rise / 0.5);
        item.mesh.position.y = item.rest.y + Math.sin(seconds * 0.42 + item.phase) * 0.035 * sway;
        item.mesh.rotation.set(Math.sin(seconds * 0.23 + item.phase) * 0.07 * sway, Math.sin(seconds * 0.17 + item.phase * 2) * 0.09 * sway, Math.sin(seconds * 0.2 + item.phase) * 0.05 * sway);
      }
    }
  };
}

/** Courbe qui suit une polyligne à vitesse constante. */
function polyCurve(THREE, points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths.at(-1) || 1e-6;
  const curve = new THREE.Curve();
  curve.getPoint = (t, target = new THREE.Vector3()) => {
    const want = Math.max(0, Math.min(1, t)) * total;
    let hi = 1;
    while (hi < lengths.length - 1 && lengths[hi] < want) hi++;
    const lo = hi - 1;
    const seg = lengths[hi] - lengths[lo] || 1e-9;
    return target.copy(points[lo]).lerp(points[hi], (want - lengths[lo]) / seg);
  };
  curve.total = total;
  return curve;
}

/**
 * Tubes de verre d’un texte mis en place par `neonLayout` : un tube par trait, cintré aux angles,
 * refermé à chaque bout. Renvoie la géométrie, ou `null` si le texte est vide.
 */
export function neonTubes(THREE, mergeGeometries, layout, radius) {
  const tubes = [];
  for (const stroke of layout.strokes) {
    const smooth = roundCorners(stroke, radius * 2.4, 3);
    const first = smooth[0];
    const last = smooth.at(-1);
    const closed = smooth.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-6;
    const points = (closed ? smooth.slice(0, -1) : smooth).map(([x, y]) => new THREE.Vector3(x, y, 0));
    if (closed) points.push(points[0].clone());
    const curve = polyCurve(THREE, points);
    if (curve.total < radius * 3) continue;
    const segments = Math.max(4, Math.min(520, Math.round(curve.total / (radius * 1.5))));
    tubes.push(new THREE.TubeGeometry(curve, segments, radius, 8, closed).toNonIndexed());
    if (closed) continue;
    for (const end of [points[0], points.at(-1)]) tubes.push(new THREE.SphereGeometry(radius, 8, 5).translate(end.x, end.y, 0).toNonIndexed());
  }
  if (!tubes.length) return null;
  const merged = mergeGeometries(tubes, false);
  tubes.forEach(geometry => geometry.dispose());
  return merged;
}

/** Suspension du néon : une barre de laiton au-dessus du texte, pendue par une tige au claveau du sommet. */
export function neonMount(THREE, mergeGeometries, layout) {
  const parts = [];
  const half = Math.max(0.2, layout.width / 2 + 0.05);
  const barY = Math.min(RING.inner - 0.22, layout.top + 0.07);
  const z = -0.02;
  parts.push(flat(new THREE.CylinderGeometry(0.006, 0.006, half * 2, 8).rotateZ(Math.PI / 2).translate(0, barY, z)));
  for (const side of [-1, 1]) parts.push(flat(new THREE.SphereGeometry(0.011, 8, 6).translate(side * half, barY, z)));
  const topY = RING.inner - 0.01;
  parts.push(flat(new THREE.CylinderGeometry(0.004, 0.004, topY - barY, 6).translate(0, (topY + barY) / 2, z)));
  parts.push(flat(new THREE.SphereGeometry(0.014, 8, 6).translate(0, barY, z)));
  parts.push(flat(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16).translate(0, topY, z)));
  const merged = mergeGeometries(parts, false);
  parts.forEach(geometry => geometry.dispose());
  return merged;
}
