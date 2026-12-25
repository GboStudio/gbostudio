/**
 * Rotonde Pilote — la cimaise en deux dimensions.
 *
 * Un pan de tenture bleu nuit, un cadre doré à l’eau, son applique allumée et sa plaque de laiton, dessinés sur
 * une toile ordinaire. Sert à la page légère du prénom (le tableau paraît en une seconde, sans charger la
 * visite) et à son affiche. Aucun DOM, aucun réseau, aucun stockage : tout se dessine sur le contexte donné.
 */

/** Affiche verticale, au format des stories. */
export const POSTER_SIZE = {width: 1080, height: 1920};

const GOLD = {
  deep: [70, 46, 12],
  shade: [128, 90, 30],
  mid: [190, 146, 62],
  light: [230, 196, 112],
  shine: [255, 238, 182]
};
const css = (rgb, alpha = 1) => `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
const scaled = (rgb, k) => [Math.min(255, rgb[0] * k), Math.min(255, rgb[1] * k), Math.min(255, rgb[2] * k)];

/**
 * Où tout se place sur une toile de `width` × `height` points. `ratio` : largeur sur hauteur de la peinture ;
 * `span` : part de la largeur que prend le cadre ; `centre` : hauteur de son milieu (0 en haut, 1 en bas) ;
 * `bar` : largeur de la moulure, en part de la largeur du cadre.
 */
export function hangLayout(width, height, {ratio = 3 / 4, span = 0.74, centre = 0.5, bar = 0.058} = {}) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const shape = Number(ratio) > 0 ? Number(ratio) : 3 / 4;
  let frameW = w * Math.min(0.96, Math.max(0.2, span));
  let moulding = frameW * Math.min(0.12, Math.max(0.02, bar));
  let frameH = (frameW - moulding * 2) / shape + moulding * 2;
  // Un cadre trop haut pour la toile se réduit en gardant sa forme : il laisse la place de l’applique
  // au-dessus et de la plaque en dessous.
  const needed = frameH + moulding * 5.2;
  if (needed > h) {
    const k = h / needed;
    frameW *= k;
    frameH *= k;
    moulding *= k;
  }
  const x = (w - frameW) / 2;
  const y = Math.max(moulding * 2.6, Math.min(h - frameH - moulding * 2.6, h * centre - frameH / 2));
  return {
    width: w,
    height: h,
    bar: moulding,
    frame: {x, y, w: frameW, h: frameH},
    opening: {x: x + moulding, y: y + moulding, w: frameW - moulding * 2, h: frameH - moulding * 2},
    lamp: {x: w / 2, y: y - moulding * 1.3, w: frameW * 0.46, r: moulding * 0.2},
    plate: {x: w / 2, y: y + frameH + moulding * 1.5, w: frameW * 0.5, h: moulding * 1.24}
  };
}

/* ---------- La tenture ---------- */

/** Un motif de la tenture : une mandorle, et sa rosace à huit pétales, ton sur ton. */
function damaskCell(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.bezierCurveTo(cx + w * 0.62, cy - h * 0.2, cx + w * 0.62, cy + h * 0.2, cx, cy + h / 2);
  ctx.bezierCurveTo(cx - w * 0.62, cy + h * 0.2, cx - w * 0.62, cy - h * 0.2, cx, cy - h / 2);
  ctx.stroke();
  const petal = Math.min(w, h) * 0.17;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(angle) * petal, cy + Math.sin(angle) * petal, petal * 0.62, petal * 0.27, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, petal * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

/** La lumière d’une applique sur le mur : elle tombe du tube et s’évase. */
export function drawLightPool(ctx, layout, strength = 1) {
  if (!(strength > 0)) return;
  const {lamp, frame} = layout;
  const reach = frame.w * 0.86;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.translate(lamp.x, lamp.y);
  ctx.scale(1, 1.55);
  const light = ctx.createRadialGradient(0, 0, 0, 0, reach * 0.2, reach);
  light.addColorStop(0, css([255, 214, 150], 0.5 * strength));
  light.addColorStop(0.35, css([255, 196, 120], 0.2 * strength));
  light.addColorStop(1, css([255, 190, 110], 0));
  ctx.fillStyle = light;
  ctx.fillRect(-reach * 1.2, -reach, reach * 2.4, reach * 2.4);
  ctx.restore();
}

/** Couleur de fond d’une page qui accueille la cimaise : ses bords s’y fondent. */
export const WALL_EDGE = "#0a141d";

/**
 * Le mur : soie bleu nuit damassée, lumière chaude de l’applique, coins dans l’ombre. `edge` : couleur vers
 * laquelle les quatre bords se fondent, pour poser la toile sur une page sans voir sa limite.
 */
export function drawWall(ctx, layout, {pool = 1, edge = ""} = {}) {
  const {width: w, height: h, frame} = layout;
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#0d1b29");
  base.addColorStop(0.45, "#112434");
  base.addColorStop(1, "#0a151f");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  // Le damas : des mandorles en quinconce.
  const cellW = Math.max(26, w * 0.115);
  const cellH = cellW * 1.5;
  ctx.save();
  ctx.lineWidth = Math.max(1, cellW * 0.028);
  ctx.strokeStyle = "rgba(112,146,178,0.15)";
  ctx.fillStyle = "rgba(112,146,178,0.1)";
  for (let row = -1; row * cellH * 0.5 < h + cellH; row++) {
    const shift = row % 2 === 0 ? 0 : cellW / 2;
    for (let col = -1; col * cellW < w + cellW; col++) damaskCell(ctx, col * cellW + shift, row * cellH * 0.5, cellW * 0.8, cellH * 0.82);
  }
  ctx.restore();
  drawLightPool(ctx, layout, pool);
  // Les coins se perdent dans l’ombre.
  const shade = ctx.createRadialGradient(w / 2, frame.y + frame.h * 0.42, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.62);
  shade.addColorStop(0, "rgba(3,6,10,0)");
  shade.addColorStop(1, "rgba(3,6,10,0.72)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  if (edge) {
    const fade = Math.min(w, h) * 0.12;
    const clear = "rgba(10,20,29,0)";
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
      [0, 0, fade, 0, 0, 0, fade, h],
      [w, 0, w - fade, 0, w - fade, 0, fade, h],
      [0, 0, 0, fade, 0, 0, w, fade],
      [0, h, 0, h - fade, 0, h - fade, w, fade]
    ]) {
      const side = ctx.createLinearGradient(x0, y0, x1, y1);
      side.addColorStop(0, edge);
      side.addColorStop(1, clear);
      ctx.fillStyle = side;
      ctx.fillRect(rx, ry, rw, rh);
    }
  }
}

/* ---------- Le cadre ---------- */

/** Profil de la moulure, du bord extérieur (0) à la feuillure (1) : où elle accroche la lumière. */
const PROFILE = [
  [0, "deep"], [0.05, "light"], [0.13, "mid"], [0.3, "shine"], [0.46, "mid"],
  [0.6, "shade"], [0.72, "light"], [0.8, "shade"], [0.93, "shine"], [1, "deep"]
];

/** L’ombre que le cadre pose sur le mur, un peu plus bas que lui. */
export function drawFrameShadow(ctx, layout) {
  const {frame, bar} = layout;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.62)";
  ctx.shadowBlur = bar * 1.1;
  ctx.shadowOffsetY = bar * 0.5;
  ctx.fillStyle = "#06090d";
  ctx.fillRect(frame.x + bar * 0.2, frame.y + bar * 0.2, frame.w - bar * 0.4, frame.h - bar * 0.4);
  ctx.restore();
}

/** Le cadre doré : quatre côtés coupés d’onglet, un rang de perles, les coins marqués. */
export function drawFrame(ctx, layout) {
  const {frame, bar} = layout;
  const {x, y, w, h} = frame;
  // Chaque côté : ses quatre coins, d’où part le dégradé (bord extérieur) et où il finit (feuillure), sa clarté.
  const sides = [
    {path: [[x, y], [x + w, y], [x + w - bar, y + bar], [x + bar, y + bar]], from: [0, y], to: [0, y + bar], lit: 1.06},
    {path: [[x, y], [x + bar, y + bar], [x + bar, y + h - bar], [x, y + h]], from: [x, 0], to: [x + bar, 0], lit: 0.96},
    {path: [[x + w, y], [x + w, y + h], [x + w - bar, y + h - bar], [x + w - bar, y + bar]], from: [x + w, 0], to: [x + w - bar, 0], lit: 0.84},
    {path: [[x, y + h], [x + bar, y + h - bar], [x + w - bar, y + h - bar], [x + w, y + h]], from: [0, y + h], to: [0, y + h - bar], lit: 0.72}
  ];
  for (const side of sides) {
    const fill = ctx.createLinearGradient(side.from[0], side.from[1], side.to[0], side.to[1]);
    for (const [at, tone] of PROFILE) fill.addColorStop(at, css(scaled(GOLD[tone], side.lit)));
    ctx.fillStyle = fill;
    ctx.beginPath();
    side.path.forEach(([px, py], index) => (index ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();
  }
  // Rang de perles, dans la gorge.
  const at = bar * 0.66;
  const radius = Math.max(1, bar * 0.052);
  const pearl = (px, py, lit) => {
    ctx.fillStyle = css(scaled(GOLD.shade, lit));
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = css(scaled(GOLD.shine, lit), 0.9);
    ctx.beginPath();
    ctx.arc(px - radius * 0.3, py - radius * 0.35, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  };
  const step = radius * 2.7;
  const across = Math.max(1, Math.floor((w - at * 2) / step));
  const down = Math.max(1, Math.floor((h - at * 2) / step));
  for (let i = 0; i <= across; i++) {
    const px = x + at + ((w - at * 2) * i) / across;
    pearl(px, y + at, 1.06);
    pearl(px, y + h - at, 0.72);
  }
  for (let i = 1; i < down; i++) {
    const py = y + at + ((h - at * 2) * i) / down;
    pearl(x + at, py, 0.96);
    pearl(x + w - at, py, 0.84);
  }
  // Les onglets, et un liseré sombre contre le mur et contre la toile.
  ctx.strokeStyle = "rgba(40,24,4,0.5)";
  ctx.lineWidth = Math.max(1, bar * 0.02);
  ctx.beginPath();
  for (const [ax, ay, bx, by] of [[x, y, x + bar, y + bar], [x + w, y, x + w - bar, y + bar], [x, y + h, x + bar, y + h - bar], [x + w, y + h, x + w - bar, y + h - bar]]) {
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();
  ctx.strokeRect(x, y, w, h);
  ctx.strokeRect(x + bar, y + bar, w - bar * 2, h - bar * 2);
}

/** Sur la toile : l’ombre de la feuillure en haut et à gauche, puis la lumière chaude de l’applique. */
export function drawCanvasLight(ctx, layout, {light = 1} = {}) {
  const {opening, bar} = layout;
  ctx.save();
  ctx.beginPath();
  ctx.rect(opening.x, opening.y, opening.w, opening.h);
  ctx.clip();
  if (light > 0) {
    ctx.globalCompositeOperation = "screen";
    const fall = ctx.createLinearGradient(0, opening.y, 0, opening.y + opening.h * 0.62);
    fall.addColorStop(0, css([255, 222, 168], 0.26 * light));
    fall.addColorStop(1, css([255, 222, 168], 0));
    ctx.fillStyle = fall;
    ctx.fillRect(opening.x, opening.y, opening.w, opening.h);
    ctx.globalCompositeOperation = "source-over";
  }
  const top = ctx.createLinearGradient(0, opening.y, 0, opening.y + bar * 0.5);
  top.addColorStop(0, "rgba(0,0,0,0.5)");
  top.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(opening.x, opening.y, opening.w, bar * 0.5);
  const left = ctx.createLinearGradient(opening.x, 0, opening.x + bar * 0.32, 0);
  left.addColorStop(0, "rgba(0,0,0,0.34)");
  left.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = left;
  ctx.fillRect(opening.x, opening.y, bar * 0.32, opening.h);
  ctx.restore();
}

/* ---------- L’applique et la plaque ---------- */

/** L’applique de laiton au-dessus du cadre : deux bras, un tube, et la fente d’où sort la lumière. */
export function drawLamp(ctx, layout, {light = 1} = {}) {
  const {lamp, frame, bar} = layout;
  const left = lamp.x - lamp.w / 2;
  const tube = lamp.r * 2;
  ctx.save();
  // Les bras, qui descendent derrière le cadre.
  ctx.fillStyle = css(GOLD.shade);
  for (const side of [-1, 1]) ctx.fillRect(lamp.x + side * lamp.w * 0.3 - bar * 0.04, lamp.y, bar * 0.08, frame.y - lamp.y + bar * 0.2);
  // Le tube.
  const body = ctx.createLinearGradient(0, lamp.y - tube / 2, 0, lamp.y + tube / 2);
  body.addColorStop(0, css(GOLD.shade));
  body.addColorStop(0.3, css(GOLD.shine));
  body.addColorStop(0.62, css(GOLD.mid));
  body.addColorStop(1, css(GOLD.deep));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(left + lamp.r, lamp.y - tube / 2);
  ctx.arcTo(left + lamp.w, lamp.y - tube / 2, left + lamp.w, lamp.y + tube / 2, lamp.r);
  ctx.arcTo(left + lamp.w, lamp.y + tube / 2, left, lamp.y + tube / 2, lamp.r);
  ctx.arcTo(left, lamp.y + tube / 2, left, lamp.y - tube / 2, lamp.r);
  ctx.arcTo(left, lamp.y - tube / 2, left + lamp.w, lamp.y - tube / 2, lamp.r);
  ctx.closePath();
  ctx.fill();
  // La fente allumée, sous le tube.
  if (light > 0) {
    ctx.shadowColor = css([255, 214, 150], 0.95 * light);
    ctx.shadowBlur = bar * 0.5;
    ctx.fillStyle = css([255, 244, 214], 0.96 * light);
    ctx.fillRect(left + lamp.w * 0.06, lamp.y + tube / 2 - tube * 0.06, lamp.w * 0.88, Math.max(1.5, tube * 0.16));
  }
  ctx.restore();
}

/** Réduit la taille d’un texte jusqu’à ce qu’il tienne dans `max` points de large. */
export function fitText(ctx, text, {weight = "600", family = "Georgia, serif", size, max, floor = 0.4}) {
  let px = size;
  for (;;) {
    ctx.font = `${weight} ${Math.round(px)}px ${family}`;
    if (ctx.measureText(text).width <= max || px <= size * floor) return px;
    px *= 0.94;
  }
}

/** La plaque de laiton sous le cadre : le mot gravé en sombre, lisible. */
export function drawPlate(ctx, layout, text, {family = '"Cormorant Garamond", Georgia, serif'} = {}) {
  const label = String(text ?? "").trim();
  if (!label) return;
  const {plate} = layout;
  const x = plate.x - plate.w / 2;
  const y = plate.y - plate.h / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = plate.h * 0.3;
  ctx.shadowOffsetY = plate.h * 0.12;
  const brass = ctx.createLinearGradient(0, y, 0, y + plate.h);
  brass.addColorStop(0, "#ecd08a");
  brass.addColorStop(0.5, "#d2ae62");
  brass.addColorStop(1, "#a88238");
  ctx.fillStyle = brass;
  ctx.fillRect(x, y, plate.w, plate.h);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "rgba(60,38,8,0.55)";
  ctx.lineWidth = Math.max(1, plate.h * 0.03);
  ctx.strokeRect(x + plate.h * 0.09, y + plate.h * 0.09, plate.w - plate.h * 0.18, plate.h - plate.h * 0.18);
  ctx.fillStyle = "#2a1b06";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitText(ctx, label, {weight: "600", family, size: plate.h * 0.62, max: plate.w * 0.84});
  ctx.fillText(label, plate.x, plate.y + plate.h * 0.04);
  ctx.restore();
}

/* ---------- Le tout ---------- */

/** Ce qui est derrière la peinture : le mur, l’ombre du cadre, la plaque, l’applique. */
export function drawBehind(ctx, layout, {plate = "", light = 1, edge = ""} = {}) {
  drawWall(ctx, layout, {pool: light, edge});
  drawFrameShadow(ctx, layout);
  // Le fond de la feuillure, tant que la peinture n’est pas là.
  ctx.fillStyle = "#0b1118";
  ctx.fillRect(layout.opening.x, layout.opening.y, layout.opening.w, layout.opening.h);
  drawPlate(ctx, layout, plate);
  drawLamp(ctx, layout, {light});
}

/** Ce qui passe devant la peinture : la lumière et l’ombre sur la toile, puis le cadre. */
export function drawBefore(ctx, layout, {light = 1} = {}) {
  drawCanvasLight(ctx, layout, {light});
  drawFrame(ctx, layout);
}

/** Un tableau accroché, d’un seul geste. `painting` : toute source d’image (une toile, par exemple). */
export function drawHanging(ctx, layout, painting, options = {}) {
  drawBehind(ctx, layout, options);
  if (painting) ctx.drawImage(painting, layout.opening.x, layout.opening.y, layout.opening.w, layout.opening.h);
  drawBefore(ctx, layout, options);
}

/**
 * L’affiche d’un tableau de prénom : le tableau accroché, éclairé, en grand ; le prénom au-dessus ; l’adresse qui
 * porte le prénom en dessous. Le haut et le bas restent calmes, pour l’habillage des stories.
 */
export function drawNamePoster(ctx, width, height, {painting, name = "", ...texts} = {}) {
  const layout = posterLayout(width, height, painting);
  drawHanging(ctx, layout, painting, {plate: name});
  drawPosterTexts(ctx, width, height, layout, {name, ...texts});
  return layout;
}

/**
 * La zone sûre d’une affiche ou d’un film en hauteur : ce qui compte (le nom, l’œuvre, le musée, son adresse)
 * tient entre ces deux parts de la hauteur. Au-dessus et en dessous, une application pose son en-tête, sa
 * légende ou sa barre de réponse (critique n° 6 : l’adresse était dans le cinquième bas de l’image).
 */
export const POSTER_SAFE = {top: 0.065, bottom: 0.86};

/** Où pend le tableau sur l’affiche : la même place, quelle que soit la taille de l’image, dans la zone sûre. */
export function posterLayout(width, height, painting) {
  return hangLayout(width, height, {ratio: painting && painting.width > 0 && painting.height > 0 ? painting.width / painting.height : 3 / 4, span: 0.68, centre: 0.46});
}

/** Les textes de l’affiche : au-dessus, la nature de l’objet et le prénom ; en dessous, le musée, l’adresse, l’invitation. */
export function drawPosterTexts(ctx, width, height, layout, {name = "", kicker = "", brand = "THE UNREAL MUSEUM", address = "", foot = "", serif = '"Cormorant Garamond", Georgia, serif', sans = 'Inter, "Helvetica Neue", sans-serif'} = {}) {
  const spaced = value => {
    try {
      ctx.letterSpacing = value;
    } catch {
      /* Interlettrage absent : l’affiche reste lisible. */
    }
  };
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // Au-dessus : la nature de l’objet, puis le prénom en grand.
  const head = layout.lamp.y - layout.bar * 1.1;
  if (kicker) {
    ctx.fillStyle = "#e3c27a";
    spaced(`${Math.round(width * 0.012)}px`);
    ctx.font = `500 ${Math.round(width * 0.03)}px ${sans}`;
    ctx.fillText(String(kicker).toUpperCase(), width / 2, head - width * 0.125);
    spaced("0px");
  }
  if (name) {
    ctx.fillStyle = "#fbf6ec";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = width * 0.02;
    fitText(ctx, name, {weight: "600", family: serif, size: width * 0.118, max: width * 0.84});
    ctx.fillText(name, width / 2, head - width * 0.02);
    ctx.shadowBlur = 0;
  }
  // En dessous : le musée, puis l’adresse du tableau et l’invitation, serrés sous la plaque — le bas de l’image
  // reste au mur.
  const below = layout.plate.y + layout.plate.h / 2;
  if (brand) {
    ctx.fillStyle = "#e3c27a";
    spaced(`${Math.round(width * 0.01)}px`);
    ctx.font = `500 ${Math.round(width * 0.04)}px ${serif}`;
    ctx.fillText(brand, width / 2, below + width * 0.072);
    spaced("0px");
  }
  if (address) {
    ctx.fillStyle = "#fbf6ec";
    fitText(ctx, address, {weight: "500", family: sans, size: width * 0.031, max: width * 0.8});
    ctx.fillText(address, width / 2, below + width * 0.126);
  }
  if (foot) {
    ctx.fillStyle = "rgba(251,246,236,0.78)";
    ctx.font = `italic 500 ${Math.round(width * 0.036)}px ${serif}`;
    ctx.fillText(foot, width / 2, below + width * 0.176);
  }
  ctx.restore();
}
