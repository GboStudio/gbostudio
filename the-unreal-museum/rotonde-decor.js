/**
 * Rotonde Pilote — décor : voûte à caissons, colonnes cannelées, cadres dorés moulurés,
 * blocs de marbre en apesanteur, rosace du sol et textures dessinées sur canevas.
 * Aucune texture ni modèle téléchargé : tout est construit dans le navigateur.
 * Chargé seulement avec ?scene=rotonde.
 */
import {ROTONDE, DOME} from "./rotonde-layout.mjs?v=20261225reel5";

function seeded(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Voûte à huit pans, de la corniche à l’oculus. Chaque pan reste plan, aligné sur son mur. */
export function domeGeometry(THREE) {
  const rows = 16;
  const cols = 6;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let side = 0; side < ROTONDE.sides; side++) {
    const a0 = side * Math.PI / 4;
    const a1 = (side + 1) * Math.PI / 4;
    const base = positions.length / 3;
    for (let j = 0; j <= rows; j++) {
      const theta = j / rows * Math.PI / 2;
      const r = DOME.oculusRadius + (DOME.baseRadius - DOME.oculusRadius) * Math.cos(theta);
      const y = DOME.baseY + (DOME.topY - DOME.baseY) * Math.sin(theta);
      const x0 = Math.sin(a0) * r;
      const z0 = Math.cos(a0) * r;
      const x1 = Math.sin(a1) * r;
      const z1 = Math.cos(a1) * r;
      for (let i = 0; i <= cols; i++) {
        const k = i / cols;
        positions.push(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k);
        uvs.push(k, j / rows);
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = base + j * (cols + 1) + i;
        const b = a + 1;
        const c = a + cols + 1;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Un caisson : cadre clair, fond en retrait ombré, rosette dorée. Sert de couleur et de relief. */
export function cofferTexture(THREE) {
  const size = 256;
  const board = document.createElement("canvas");
  board.width = board.height = size;
  const ctx = board.getContext("2d");
  ctx.fillStyle = "#e6dccb";
  ctx.fillRect(0, 0, size, size);
  const steps = [
    {inset: 22, fill: "#cdbfa8"},
    {inset: 38, fill: "#b3a48c"},
    {inset: 56, fill: "#a39379"}
  ];
  for (const step of steps) {
    ctx.fillStyle = step.fill;
    ctx.fillRect(step.inset, step.inset, size - step.inset * 2, size - step.inset * 2);
    // Ombre portée en haut et à gauche de chaque ressaut.
    const shade = ctx.createLinearGradient(0, step.inset, 0, step.inset + 16);
    shade.addColorStop(0, "rgba(60,44,24,0.34)");
    shade.addColorStop(1, "rgba(60,44,24,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(step.inset, step.inset, size - step.inset * 2, 16);
  }
  const glow = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, 26);
  glow.addColorStop(0, "#e9c877");
  glow.addColorStop(0.6, "#b98f3e");
  glow.addColorStop(1, "rgba(163,147,121,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 26, 0, Math.PI * 2);
  ctx.fill();
  const map = new THREE.CanvasTexture(board);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Fût cannelé, base et chapiteau d’une colonne, prêts à fusionner. */
export function columnParts(THREE, column) {
  const parts = [];
  const flutes = 16;
  const shaft = new THREE.CylinderGeometry(0.21, 0.25, 5.3, 64, 6);
  const pos = shaft.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const groove = Math.pow(0.5 + 0.5 * Math.cos(Math.atan2(z, x) * flutes), 1.6);
    const k = 1 - 0.075 * groove;
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  shaft.computeVertexNormals();
  shaft.translate(column.x, 0.42 + 2.65, column.z);
  parts.push(shaft);
  const add = (geometry, y) => {
    geometry.translate(column.x, y, column.z);
    parts.push(geometry);
  };
  // Base : plinthe carrée, tore, scotie.
  add(new THREE.BoxGeometry(0.76, 0.16, 0.76), 0.08);
  const torus = new THREE.TorusGeometry(0.29, 0.07, 10, 28);
  torus.rotateX(Math.PI / 2);
  add(torus, 0.23);
  add(new THREE.CylinderGeometry(0.26, 0.3, 0.12, 28), 0.36);
  // Chapiteau : astragale, échine évasée, abaque.
  const astragal = new THREE.TorusGeometry(0.225, 0.035, 8, 28);
  astragal.rotateX(Math.PI / 2);
  add(astragal, 5.74);
  add(new THREE.CylinderGeometry(0.4, 0.22, 0.3, 28), 5.92);
  add(new THREE.BoxGeometry(0.92, 0.16, 0.92), 6.15);
  // Dé au-dessus de l’abaque, jusqu’à la corniche.
  add(new THREE.BoxGeometry(0.62, ROTONDE.wallHeight - 6.23, 0.62), 6.23 + (ROTONDE.wallHeight - 6.23) / 2);
  return parts.map(part => (part.index ? part.toNonIndexed() : part));
}

function bar(THREE, lenX, lenY, depth, x, y, z) {
  const geometry = new THREE.BoxGeometry(lenX, lenY, depth);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, lenX / 0.16), uv.getY(i) * Math.max(1, lenY / 0.16));
  geometry.translate(x, y, z);
  return geometry;
}

function ring(THREE, parts, outerW, outerH, band, depth, z) {
  parts.push(
    bar(THREE, outerW, band, depth, 0, outerH / 2 - band / 2, z),
    bar(THREE, outerW, band, depth, 0, -(outerH / 2 - band / 2), z),
    bar(THREE, band, outerH - band * 2, depth, -(outerW / 2 - band / 2), 0, z),
    bar(THREE, band, outerH - band * 2, depth, outerW / 2 - band / 2, 0, z)
  );
}

/** Largeur de la moulure autour de l’ouverture du cadre. */
export const FRAME_BORDER = 0.15;

/**
 * Cadre doré mouluré : trois ressauts, quatre rosettes d’angle et une applique d’éclairage au-dessus.
 * `w` et `h` sont les dimensions de l’ouverture.
 */
export function ornateFrameParts(THREE, w, h) {
  const parts = [];
  const outerW = w + FRAME_BORDER * 2;
  const outerH = h + FRAME_BORDER * 2;
  ring(THREE, parts, outerW, outerH, 0.06, 0.07, 0.035);
  ring(THREE, parts, outerW - 0.08, outerH - 0.08, 0.07, 0.13, 0.065);
  ring(THREE, parts, outerW - 0.2, outerH - 0.2, 0.05, 0.09, 0.045);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const rosette = new THREE.SphereGeometry(0.062, 12, 8);
      rosette.scale(1, 1, 0.55);
      rosette.translate(sx * (outerW / 2 - 0.075), sy * (outerH / 2 - 0.075), 0.135);
      parts.push(rosette);
    }
  }
  // Applique : deux bras et une rampe au-dessus de l’œuvre.
  const lampY = outerH / 2 + 0.2;
  const lampW = Math.min(1.1, w * 0.5);
  const rail = new THREE.CylinderGeometry(0.028, 0.028, lampW, 10);
  rail.rotateZ(Math.PI / 2);
  rail.translate(0, lampY, 0.27);
  parts.push(rail);
  for (const sx of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.012, 0.012, 0.27, 6);
    arm.rotateX(Math.PI / 2);
    arm.translate(sx * lampW * 0.32, lampY, 0.135);
    parts.push(arm);
  }
  return parts.map(part => (part.index ? part.toNonIndexed() : part));
}

/** Rapport de la tenture damassée, en mètres : un motif tous les 50 cm, en quinconce. */
export const DAMASK = {w: 0.5, h: 0.75};

/**
 * Tenture des panneaux d’accrochage : une soie damassée bleu nuit, ton sur ton. Les coordonnées de texture
 * des panneaux sont en rapports (`DAMASK`), pour que le motif garde son échelle d’un mur à l’autre.
 */
export function damaskTexture(THREE) {
  const sheet = document.createElement("canvas");
  sheet.width = 256;
  sheet.height = 384;
  const ctx = sheet.getContext("2d");
  const w = sheet.width;
  const h = sheet.height;
  ctx.fillStyle = "#1b4150";
  ctx.fillRect(0, 0, w, h);
  // Trame de la soie : de fines côtes verticales.
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = "#06141a";
  for (let x = 0; x < w; x += 2) ctx.fillRect(x, 0, 1, h);
  ctx.globalAlpha = 1;
  const figure = "#27596a";
  const motif = (cx, cy, s) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = figure;
    ctx.fillStyle = figure;
    ctx.lineWidth = s * 0.045;
    // Mandorle : deux accolades qui se rejoignent en pointe.
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.16, -s * 0.62, s * 0.66, -s * 0.5, s * 0.6, 0);
    ctx.bezierCurveTo(s * 0.66, s * 0.5, s * 0.16, s * 0.62, 0, s);
    ctx.bezierCurveTo(-s * 0.16, s * 0.62, -s * 0.66, s * 0.5, -s * 0.6, 0);
    ctx.bezierCurveTo(-s * 0.66, -s * 0.5, -s * 0.16, -s * 0.62, 0, -s);
    ctx.stroke();
    // Rosace : huit pétales ronds autour d’un bouton, puis un fleuron en losange au-dessus et au-dessous.
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI / 4);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.2, s * 0.07, s * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, side * s * 0.5);
      ctx.lineTo(s * 0.07, side * s * 0.62);
      ctx.lineTo(0, side * s * 0.76);
      ctx.lineTo(-s * 0.07, side * s * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    // Un filet intérieur, parallèle à la mandorle.
    ctx.lineWidth = s * 0.018;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.4, s * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  // Rapport quinconce : un motif au centre, un quart à chaque angle.
  const s = w * 0.36;
  motif(w / 2, h / 2, s);
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) motif(x, y, s);
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/** Donne à un panneau (avant sa pose) des coordonnées de texture en rapports de tenture, d’après sa largeur et sa hauteur. */
export function damaskUv(geometry) {
  const {position, uv} = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / DAMASK.w + 0.5, position.getY(i) / DAMASK.h + 0.5);
  return geometry;
}

/** Relief répété des moulures : une rangée de perles et un filet. */
export function gildingTexture(THREE) {
  const board = document.createElement("canvas");
  board.width = board.height = 64;
  const ctx = board.getContext("2d");
  ctx.fillStyle = "#7c7c7c";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#5a5a5a";
  ctx.fillRect(0, 44, 64, 6);
  const bead = ctx.createRadialGradient(32, 22, 2, 32, 22, 20);
  bead.addColorStop(0, "#f2f2f2");
  bead.addColorStop(1, "#6a6a6a");
  ctx.fillStyle = bead;
  ctx.beginPath();
  ctx.ellipse(32, 22, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  const map = new THREE.CanvasTexture(board);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/** Bloc de marbre taillé à la main : un pavé aux arêtes irrégulières, à facettes. */
export function hewnBlockGeometry(THREE, seed) {
  const random = seeded(seed + 11);
  const geometry = new THREE.BoxGeometry(1, 0.72 + random() * 0.3, 0.8 + random() * 0.3, 3, 3, 3);
  const pos = geometry.attributes.position;
  const moved = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => v.toFixed(3)).join("|");
    if (!moved.has(key)) moved.set(key, [(random() - 0.5) * 0.14, (random() - 0.5) * 0.14, (random() - 0.5) * 0.14]);
    const shift = moved.get(key);
    pos.setXYZ(i, pos.getX(i) + shift[0], pos.getY(i) + shift[1], pos.getZ(i) + shift[2]);
  }
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Rosace incrustée au centre de la salle : étoile à seize branches, filets dorés, bord fondu. */
export function rosaceTexture(THREE) {
  const size = 1024;
  const board = document.createElement("canvas");
  board.width = board.height = size;
  const ctx = board.getContext("2d");
  const c = size / 2;
  ctx.translate(c, c);
  const disc = (radius, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  const line = (radius, width, stroke) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  };
  disc(470, "#e9e0d0");
  disc(430, "#a59c8c");
  disc(404, "#efe8dc");
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    ctx.fillStyle = i % 2 ? "#8f8778" : "#f6f0e6";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (i % 2 ? 300 : 392), Math.sin(a) * (i % 2 ? 300 : 392));
    ctx.lineTo(Math.cos(a + Math.PI / 16) * (i % 2 ? 392 : 300), Math.sin(a + Math.PI / 16) * (i % 2 ? 392 : 300));
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24;
    ctx.fillStyle = i % 2 ? "#8f8778" : "#e9e0d0";
    ctx.beginPath();
    ctx.arc(0, 0, 452, a, a + Math.PI / 24);
    ctx.arc(0, 0, 432, a + Math.PI / 24, a, true);
    ctx.closePath();
    ctx.fill();
  }
  line(470, 9, "#b08a3c");
  line(430, 7, "#b08a3c");
  line(404, 6, "#b08a3c");
  line(196, 7, "#b08a3c");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Bord fondu : la rosace se perd dans le marbre du sol.
  ctx.globalCompositeOperation = "destination-in";
  const fade = ctx.createRadialGradient(c, c, 440, c, c, 500);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Positions des grains de poussière dans le faisceau de l’oculus. */
export function dustPositions(count, seed = 7) {
  const random = seeded(seed);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(random()) * (DOME.oculusRadius + 0.5);
    const a = random() * Math.PI * 2;
    out[i * 3] = Math.cos(a) * r;
    out[i * 3 + 1] = 0.4 + random() * (DOME.topY - 0.8);
    out[i * 3 + 2] = Math.sin(a) * r;
  }
  return out;
}

/** Frise gravée sous la corniche : le nom du musée en lettres dorées, répété sur chaque mur. */
export function friezeTexture(THREE) {
  const board = document.createElement("canvas");
  board.width = 2048;
  board.height = 128;
  const ctx = board.getContext("2d");
  ctx.fillStyle = "#e4dac8";
  ctx.fillRect(0, 0, board.width, board.height);
  ctx.fillStyle = "#cdbf9f";
  ctx.fillRect(0, 0, board.width, 10);
  ctx.fillRect(0, board.height - 10, board.width, 10);
  ctx.fillStyle = "#a8853a";
  ctx.fillRect(0, 12, board.width, 3);
  ctx.fillRect(0, board.height - 15, board.width, 3);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 62px "Cormorant Garamond", Georgia, "Times New Roman", serif';
  try {
    ctx.letterSpacing = "22px";
  } catch {
    /* Interlettrage absent : la frise reste lisible. */
  }
  // Gravure : une ombre décalée sous l’or.
  ctx.fillStyle = "rgba(70,52,20,0.55)";
  ctx.fillText("THE UNREAL MUSEUM", board.width / 2 + 2, board.height / 2 + 5);
  ctx.fillStyle = "#b8923e";
  ctx.fillText("THE UNREAL MUSEUM", board.width / 2, board.height / 2 + 2);
  for (const x of [250, board.width - 250]) {
    ctx.beginPath();
    ctx.moveTo(x, board.height / 2 - 14);
    ctx.lineTo(x + 14, board.height / 2);
    ctx.lineTo(x, board.height / 2 + 14);
    ctx.lineTo(x - 14, board.height / 2);
    ctx.closePath();
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
