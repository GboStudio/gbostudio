/**
 * Rotonde Pilote — décor : voûte à caissons, colonnes cannelées, cadres dorés moulurés,
 * blocs de marbre en apesanteur, rosace du sol et textures dessinées sur canevas.
 * Aucune texture ni modèle téléchargé : tout est construit dans le navigateur.
 * Chargé seulement avec ?scene=rotonde.
 */
import {ROTONDE, DOME} from "./rotonde-layout.mjs?v=20261225reel15";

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

/**
 * Entablement en ressaut porté par chaque colonne : largeur, hauteur de son dessous (le dessus de l’abaque),
 * et avancée vers le centre de la salle à partir de l’axe de la colonne.
 */
export const ENTABLATURE = {width: 0.62, bottom: 6.23, front: 0.34, tone: 0.86, fillet: [0.86, 0.66, 0.34]};

/** Pavé dont la matière garde son échelle : ses coordonnées de texture sont en mètres (un rapport par mètre). */
function metricBox(THREE, width, height, depth) {
  const geometry = new THREE.BoxGeometry(width, height, depth).toNonIndexed();
  const pos = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.abs(normal.getX(i)) > 0.5) uv.setXY(i, z, y);
    else if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, x, z);
    else uv.setXY(i, x, y);
  }
  return geometry;
}

/**
 * Fût cannelé, base et chapiteau d’une colonne, prêts à fusionner. Par défaut, un dé surmonte l’abaque (les
 * colonnes du temple de l’entrée portent leur propre entablement). `ressaut` : dans la Rotonde, la colonne porte
 * une poutre qui rejoint l’angle des murs, et chaque pièce reçoit une teinte par sommet.
 */
export function columnParts(THREE, column, {ressaut = false} = {}) {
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
  if (!ressaut) {
    // Dé au-dessus de l’abaque, jusqu’à la corniche.
    add(new THREE.BoxGeometry(0.62, ROTONDE.wallHeight - 6.23, 0.62), 6.23 + (ROTONDE.wallHeight - 6.23) / 2);
    return parts.map(part => (part.index ? part.toNonIndexed() : part));
  }
  // Entablement en ressaut : au-dessus de l’abaque, une poutre de marbre rejoint l’angle des murs, coiffée de la
  // même corniche qu’eux. La colonne porte quelque chose : elle n’est plus surmontée d’un dé isolé.
  const outward = Math.atan2(column.x, column.z);
  const lintel = (width, height, from, to, y) => {
    const geometry = metricBox(THREE, width, height, to - from);
    geometry.translate(0, y, (from + to) / 2);
    geometry.rotateY(outward);
    geometry.translate(column.x, 0, column.z);
    parts.push(geometry);
  };
  const reach = ROTONDE.radius - 0.1 - Math.hypot(column.x, column.z);
  const corniceBottom = ROTONDE.wallHeight - 0.19;
  const carried = parts.length;
  lintel(ENTABLATURE.width, corniceBottom - ENTABLATURE.bottom, -ENTABLATURE.front, reach, (ENTABLATURE.bottom + corniceBottom) / 2);
  lintel(ENTABLATURE.width + 0.16, 0.22, -ENTABLATURE.front - 0.08, reach, corniceBottom + 0.11);
  // Deux filets de laiton ceignent la poutre aux lignes de la frise des murs (elle passe derrière) : on lit une
  // architrave, une frise et une corniche — un entablement, et non un bloc posé sur la colonne.
  const filets = parts.length;
  for (const y of [ROTONDE.wallHeight - 0.73, ROTONDE.wallHeight - 0.27]) lintel(ENTABLATURE.width + 0.036, 0.034, -ENTABLATURE.front - 0.018, reach, y);
  // Teinte par sommet : l’entablement, tout près de la lumière de l’oculus, reçoit une pierre un peu plus sourde,
  // pour ne pas brûler ; le fût, la base et le chapiteau gardent le marbre clair ; les filets ont la couleur du laiton.
  return parts.map((part, index) => {
    const flat = part.index ? part.toNonIndexed() : part;
    const tone = index >= filets ? ENTABLATURE.fillet : index >= carried ? [ENTABLATURE.tone, ENTABLATURE.tone, ENTABLATURE.tone] : [1, 1, 1];
    const colour = new Float32Array(flat.attributes.position.count * 3);
    for (let i = 0; i < colour.length; i += 3) colour.set(tone, i);
    flat.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
    // L’entablement a sa matière à lui (la nuit, il reçoit la clarté de la frise et de la corniche).
    flat.userData.ressaut = index >= carried;
    return flat;
  });
}

/** Largeur de la moulure autour de l’ouverture du cadre. */
export const FRAME_BORDER = 0.15;

/**
 * Profil d’une moulure de cadre, du bord extérieur (0) au bord de la toile (1) : un filet haut, une gorge qui
 * descend, une baguette, puis la feuillure. Seconde valeur : hauteur au-dessus du mur, en part de l’épaisseur.
 * Le même profil sert aux cadres de la Rotonde et à ceux de la galerie.
 */
export const FRAME_PROFILE = [[0, 0], [0, 0.7], [0.14, 1], [0.3, 0.9], [0.66, 0.4], [0.78, 0.56], [0.9, 0.5], [1, 0.26]];

/**
 * Dorure à l’eau des cadres : la moulure n’est pas une baguette lisse. L’image suit son profil : un filet bruni,
 * une gorge sculptée de feuilles, un rang de perles, et l’assiette rouge qui affleure dans les creux.
 * La même image donne la couleur et le relief. Dessinée dans la page, une seule fois pour les deux salles.
 */
let gildedSheet = null;
export function gildedMouldingTexture(THREE) {
  if (!gildedSheet) {
    gildedSheet = document.createElement("canvas");
    gildedSheet.width = 512;
    gildedSheet.height = 256;
    const ctx = gildedSheet.getContext("2d");
    const w = gildedSheet.width;
    const h = gildedSheet.height;
    const band = h / FRAME_PROFILE.length;
    const tone = (y, height, stops) => {
      const fill = ctx.createLinearGradient(0, y, 0, y + height);
      stops.forEach(([at, color]) => fill.addColorStop(at, color));
      ctx.fillStyle = fill;
      ctx.fillRect(0, y, w, height + 1);
    };
    // 0 : chant extérieur, dans l’ombre. 1-2 : filet bruni, le plus clair. 3 : gorge. 4-5 : perles. 6 : pente vers la toile.
    tone(0, band, [[0, "#4a3414"], [1, "#8a6a2c"]]);
    tone(band, band, [[0, "#a8842f"], [0.6, "#f0d48a"], [1, "#d9b560"]]);
    tone(band * 2, band, [[0, "#e6c674"], [1, "#b08a3a"]]);
    tone(band * 3, band, [[0, "#8f6c2a"], [0.5, "#6a4a1c"], [1, "#7c5c24"]]);
    tone(band * 4, band, [[0, "#6a4a1c"], [1, "#a9853a"]]);
    tone(band * 5, band, [[0, "#b38e3e"], [1, "#96742e"]]);
    tone(band * 6, band * 2, [[0, "#8a6a2a"], [0.5, "#5a3f17"], [1, "#4a3414"]]);
    // Gorge : un rang de feuilles couchées, chacune avec sa nervure ; le creux entre deux feuilles reste sombre.
    const leaves = 12;
    const pitch = w / leaves;
    for (let i = 0; i < leaves; i++) {
      const x = i * pitch;
      const y0 = band * 3 + 2;
      const y1 = band * 4 - 2;
      const leaf = ctx.createLinearGradient(x, y0, x + pitch, y1);
      leaf.addColorStop(0, "#e9c873");
      leaf.addColorStop(0.55, "#b8913f");
      leaf.addColorStop(1, "#6f4f1e");
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.moveTo(x + 2, y1);
      ctx.quadraticCurveTo(x + pitch * 0.12, y0, x + pitch * 0.5, y0 + 1);
      ctx.quadraticCurveTo(x + pitch * 0.9, y0, x + pitch - 2, y1);
      ctx.quadraticCurveTo(x + pitch * 0.5, y1 - band * 0.22, x + 2, y1);
      ctx.fill();
      ctx.strokeStyle = "rgba(74,48,16,0.6)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + pitch * 0.5, y0 + 3);
      ctx.lineTo(x + pitch * 0.5, y1 - band * 0.2);
      ctx.stroke();
    }
    // Perles : un rang serré, chacune avec son point de lumière.
    const pearls = 24;
    const step = w / pearls;
    const cy = band * 5;
    for (let i = 0; i < pearls; i++) {
      const cx = (i + 0.5) * step;
      const pearl = ctx.createRadialGradient(cx - step * 0.12, cy - band * 0.14, 1, cx, cy, step * 0.46);
      pearl.addColorStop(0, "#fff0b8");
      pearl.addColorStop(0.45, "#d0a850");
      pearl.addColorStop(1, "#5c3f16");
      ctx.fillStyle = pearl;
      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }
    // Usure : l’assiette rouge affleure par endroits, et la dorure n’est jamais uniforme.
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = random() < 0.4 ? "rgba(112,48,22,0.16)" : random() < 0.5 ? "rgba(255,236,170,0.1)" : "rgba(40,26,8,0.13)";
      ctx.fillRect(random() * w, random() * h, 2 + random() * 16, 1 + random() * 2.4);
    }
  }
  return new THREE.CanvasTexture(gildedSheet);
}

/**
 * Moulure d’un cadre, coupée d’onglet aux quatre angles, au profil de `FRAME_PROFILE`. `w`, `h` : l’ouverture ;
 * `bar` : largeur de la moulure. Dans le plan du cadre : x vers la droite, y vers le haut, z vers la salle.
 */
export function mouldedFrameGeometry(THREE, w, h, bar = FRAME_BORDER) {
  const depth = bar * 0.82;
  const positions = [];
  const uvs = [];
  const hw = w / 2 + bar;
  const hh = h / 2 + bar;
  const push = (a, b, c) => {
    // Chaque face regarde la salle ou l’extérieur du cadre, jamais le mur.
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3;
    const outward = nz > 1e-9 || (Math.abs(nz) <= 1e-9 && nx * mx + ny * my > 0);
    for (const point of outward ? [a, b, c] : [a, c, b]) {
      positions.push(point[0], point[1], point[2]);
      uvs.push(point[3], point[4]);
    }
  };
  for (let side = 0; side < 4; side++) {
    const flat = side % 2 === 0;
    const reach = flat ? hw : hh;
    const away = flat ? hh : hw;
    const sign = side < 2 ? 1 : -1;
    for (let i = 0; i < FRAME_PROFILE.length - 1; i++) {
      const [u0, v0] = FRAME_PROFILE[i];
      const [u1, v1] = FRAME_PROFILE[i + 1];
      const corners = [
        [-(reach - u0 * bar), away - u0 * bar, v0 * depth, 0],
        [reach - u0 * bar, away - u0 * bar, v0 * depth, 0],
        [reach - u1 * bar, away - u1 * bar, v1 * depth, 1],
        [-(reach - u1 * bar), away - u1 * bar, v1 * depth, 1]
      ].map(([along, across, out, step]) => [flat ? along : sign * across, flat ? sign * across : along, out, along * 2.4, (i + step) / FRAME_PROFILE.length]);
      push(corners[0], corners[1], corners[2]);
      push(corners[0], corners[2], corners[3]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Où tombe l’or uni dans l’image de la dorure (le filet bruni) : pour les pièces qui n’ont pas de profil. */
const PLAIN_GOLD = [0.5, 0.81];

/**
 * Cadre doré mouluré, coupé d’onglet, et son applique d’éclairage au-dessus. `w` et `h` sont les dimensions
 * de l’ouverture. Même profil et même dorure que les cadres de la galerie.
 */
export function ornateFrameParts(THREE, w, h) {
  const parts = [mouldedFrameGeometry(THREE, w, h, FRAME_BORDER)];
  const outerH = h + FRAME_BORDER * 2;
  // Applique : deux bras et une rampe au-dessus de l’œuvre, d’un or uni.
  const lampY = outerH / 2 + 0.2;
  const lampW = Math.min(1.1, w * 0.5);
  const plain = geometry => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const uv = flat.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, PLAIN_GOLD[0], PLAIN_GOLD[1]);
    // Les mêmes attributs que la moulure, pour fusionner les deux.
    for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "uv"].includes(name)) flat.deleteAttribute(name);
    return flat;
  };
  const rail = new THREE.CylinderGeometry(0.028, 0.028, lampW, 10);
  rail.rotateZ(Math.PI / 2);
  rail.translate(0, lampY, 0.27);
  parts.push(plain(rail));
  for (const sx of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.012, 0.012, 0.27, 6);
    arm.rotateX(Math.PI / 2);
    arm.translate(sx * lampW * 0.32, lampY, 0.135);
    parts.push(plain(arm));
  }
  return parts;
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

/**
 * Les plans d’un bloc de marbre sorti de carrière : six faces sciées, douze arêtes abattues, et deux à quatre
 * coins partis d’un coup franc. Chaque plan : sa normale `n` et sa distance `d` au centre (le bloc est du côté
 * `n·p <= d`). Sans WebGL : la forme se vérifie dans les tests.
 */
export function hewnBlockPlanes(seed) {
  const random = seeded(seed + 11);
  const half = [0.5, (0.72 + random() * 0.3) / 2, (0.8 + random() * 0.3) / 2];
  const planes = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      const n = [0, 0, 0];
      n[axis] = sign;
      planes.push({n, d: half[axis]});
    }
  }
  for (let a = 0; a < 3; a++) {
    for (let b = a + 1; b < 3; b++) {
      for (const sa of [-1, 1]) {
        for (const sb of [-1, 1]) {
          const n = [0, 0, 0];
          n[a] = sa * Math.SQRT1_2;
          n[b] = sb * Math.SQRT1_2;
          planes.push({n, d: (half[a] + half[b]) * Math.SQRT1_2 - (0.01 + random() * 0.018)});
        }
      }
    }
  }
  const corners = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push([sx, sy, sz]);
  const chips = 2 + Math.floor(random() * 3);
  for (let i = 0; i < chips; i++) {
    const [corner] = corners.splice(Math.floor(random() * corners.length), 1);
    const raw = corner.map(sign => sign * (0.45 + random()));
    const length = Math.hypot(...raw);
    const n = raw.map(value => value / length);
    const tip = n[0] * corner[0] * half[0] + n[1] * corner[1] * half[1] + n[2] * corner[2] * half[2];
    planes.push({n, d: tip - (0.07 + random() * 0.15)});
  }
  return {half, planes};
}

/** Sommets et faces du bloc : l’intersection de ses plans. Chaque face est plane, ses sommets rangés autour d’elle. */
export function hewnBlockFaces(seed) {
  const {planes} = hewnBlockPlanes(seed);
  const points = [];
  const solve = (p, q, r) => {
    const [a, b, c] = [p.n, q.n, r.n];
    const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    if (Math.abs(det) < 1e-9) return null;
    const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const bc = cross(b, c);
    const ca = cross(c, a);
    const ab = cross(a, b);
    return [0, 1, 2].map(k => (p.d * bc[k] + q.d * ca[k] + r.d * ab[k]) / det);
  };
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      for (let k = j + 1; k < planes.length; k++) {
        const point = solve(planes[i], planes[j], planes[k]);
        if (!point) continue;
        if (planes.some(plane => plane.n[0] * point[0] + plane.n[1] * point[1] + plane.n[2] * point[2] > plane.d + 1e-7)) continue;
        if (!points.some(other => Math.hypot(other[0] - point[0], other[1] - point[1], other[2] - point[2]) < 1e-6)) points.push(point);
      }
    }
  }
  const faces = [];
  for (const plane of planes) {
    const on = points.filter(point => Math.abs(plane.n[0] * point[0] + plane.n[1] * point[1] + plane.n[2] * point[2] - plane.d) < 1e-6);
    if (on.length < 3) continue;
    const centre = [0, 1, 2].map(k => on.reduce((sum, point) => sum + point[k], 0) / on.length);
    // Deux axes dans le plan, pour ranger les sommets autour de la face.
    const n = plane.n;
    const seedAxis = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    const u = [n[1] * seedAxis[2] - n[2] * seedAxis[1], n[2] * seedAxis[0] - n[0] * seedAxis[2], n[0] * seedAxis[1] - n[1] * seedAxis[0]];
    const ul = Math.hypot(...u);
    for (let k = 0; k < 3; k++) u[k] /= ul;
    const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const angle = point => Math.atan2((point[0] - centre[0]) * v[0] + (point[1] - centre[1]) * v[1] + (point[2] - centre[2]) * v[2], (point[0] - centre[0]) * u[0] + (point[1] - centre[1]) * u[1] + (point[2] - centre[2]) * u[2]);
    faces.push({normal: n, points: on.slice().sort((p, q) => angle(p) - angle(q))});
  }
  return faces;
}

/**
 * Bloc de marbre sorti de carrière : faces sciées bien planes, arêtes abattues, quelques coins partis.
 * Plus de petites facettes : la pierre se lit à ses grandes faces et à ses cassures franches.
 */
export function hewnBlockGeometry(THREE, seed) {
  const positions = [];
  const normals = [];
  const uvs = [];
  for (const face of hewnBlockFaces(seed)) {
    const [nx, ny, nz] = face.normal;
    // La matière garde son échelle : coordonnées de texture en mètres, selon la face.
    const map = Math.abs(nx) >= Math.abs(ny) && Math.abs(nx) >= Math.abs(nz) ? p => [p[2], p[1]] : Math.abs(ny) >= Math.abs(nz) ? p => [p[0], p[2]] : p => [p[0], p[1]];
    for (let i = 1; i < face.points.length - 1; i++) {
      for (const point of [face.points[0], face.points[i], face.points[i + 1]]) {
        positions.push(point[0], point[1], point[2]);
        normals.push(nx, ny, nz);
        uvs.push(...map(point));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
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
