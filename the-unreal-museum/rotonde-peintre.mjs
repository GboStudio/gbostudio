/**
 * Rotonde Pilote — le peintre : un tableau né d’un mot.
 *
 * Un prénom, un mot : le musée en tire un « ciel irréel » peint touche après touche — un astre, ses anneaux,
 * un horizon. Le même mot donne le même tableau chez tout le monde : c’est ce qui permet de l’envoyer par
 * un lien sans rien stocker nulle part. Rien n’est téléchargé, tout se dessine dans la page.
 *
 * Ce module ne touche ni au DOM ni à WebGL : il reçoit un contexte 2D et une fabrique de toiles.
 */

export const PAINTING_NAME_MAX = 32;
/** Format d’un tableau de prénom : vertical, pour un écran tenu en hauteur. */
export const PAINTING_PORTRAIT = {w: 3, h: 4};

/** Le mot ramené à sa forme commune : sans accents ni majuscules, lettres et chiffres seulement. */
export function paintingKey(text) {
  const plain = part => part
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  const whole = String(text ?? "").slice(0, PAINTING_NAME_MAX * 2);
  // Deux prénoms réunis (« Léa & Tom », « Tom et Léa », « Léa + Tom ») : un seul tableau, quel que soit l’ordre.
  const pair = whole.split(/\s*(?:&|\+|\s(?:et|and)\s)\s*/iu).map(plain).filter(Boolean);
  if (pair.length === 2 && pair[0] !== pair[1]) return pair.sort().join(" & ").slice(0, PAINTING_NAME_MAX + 3).trim();
  return plain(whole).slice(0, PAINTING_NAME_MAX).trim();
}

/** Vrai si la clé est celle de deux prénoms réunis. */
export const paintingPair = key => String(key).includes(" & ");

/** Le mot tel qu’on l’affiche : espaces simples, longueur bornée. Le filtre de mots s’applique ailleurs. */
export function paintingName(text) {
  return String(text ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, PAINTING_NAME_MAX).trim();
}

/** Graine d’un mot (FNV-1a, 32 bits). */
export function paintingSeed(key) {
  let hash = 2166136261;
  const text = String(key);
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Suite de nombres entre 0 et 1, toujours la même pour une graine donnée. */
export function paintingRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Palettes : ciel du zénith à l’horizon (`sky`), lueur de l’astre (`glow`), astre côté lumière et côté ombre
 * (`body`), anneaux (`ring`), terres du lointain au premier plan (`land`), eau (`water`), touche vive (`accent`),
 * et la part d’étoiles (`stars`, de 0 à 1).
 */
export const PAINTING_PALETTES = [
  {id: "aube", sky: ["#26315f", "#8a5a8c", "#f3a683"], glow: "#ffe1b0", body: ["#f9e7cb", "#b58a8f"], ring: "#f4c9a0", land: ["#6a587f", "#3c3357", "#231d38"], water: "#6d6a9c", accent: "#ff8b6a", stars: 0.25},
  {id: "saphir", sky: ["#050b24", "#10255a", "#2a5aa0"], glow: "#9fd0ff", body: ["#e6eeff", "#5a78b8"], ring: "#b9d2ff", land: ["#12306a", "#0a1a3f", "#040a1e"], water: "#0f2a66", accent: "#ffd27a", stars: 1},
  {id: "ambre", sky: ["#2b1b47", "#a8436b", "#f08a3c"], glow: "#ffd98a", body: ["#ffeab2", "#c9763c"], ring: "#ffcf7d", land: ["#7a3a57", "#3a1b38", "#1f0f22"], water: "#b8553f", accent: "#fff1c2", stars: 0.3},
  {id: "emeraude", sky: ["#04262b", "#0f5a55", "#58b59a"], glow: "#e6ffd9", body: ["#eeffe4", "#3f8f77"], ring: "#bff0c9", land: ["#17504c", "#082a2b", "#04191c"], water: "#1b6f68", accent: "#ffe08a", stars: 0.5},
  {id: "corail", sky: ["#3a2a5a", "#d0637a", "#ffb38a"], glow: "#fff0d0", body: ["#fff5e3", "#e08b7a"], ring: "#ffd3b0", land: ["#8f4a6a", "#52304f", "#2f1d37"], water: "#d98274", accent: "#7ae0d0", stars: 0.15},
  {id: "orage", sky: ["#101820", "#2f4858", "#86a3a8"], glow: "#e8f1ea", body: ["#f1f6f1", "#6f8b93"], ring: "#c9dbd8", land: ["#34474f", "#18232b", "#0d151b"], water: "#3d5a66", accent: "#f2c14e", stars: 0.35},
  {id: "or", sky: ["#0d0d17", "#3a2f2a", "#b8893a"], glow: "#ffe7a3", body: ["#fff1c6", "#a87a2e"], ring: "#f6d37c", land: ["#3d2f20", "#1a140f", "#0c0907"], water: "#6a5226", accent: "#ff5e5b", stars: 0.7},
  {id: "lavande", sky: ["#2d2a6b", "#6f6ac4", "#c2b5ee"], glow: "#fbeffd", body: ["#fff8ff", "#9a8fd6"], ring: "#e3d8fb", land: ["#5a4f9e", "#332b66", "#1e1942"], water: "#7f79cf", accent: "#ffb3c7", stars: 0.4},
  // Plein jour : un ciel franc et un astre doré par le soleil, pour qu’il se détache des nuages blancs.
  {id: "azur", sky: ["#0e3a86", "#3585d0", "#a4d6f0"], glow: "#fff3cf", body: ["#fff1c4", "#e0a45c"], ring: "#ffd98c", land: ["#3f84a6", "#245572", "#183a50"], water: "#2f86c4", accent: "#ffd166", stars: 0.12},
  {id: "braise", sky: ["#1a0a12", "#6b1a2a", "#e0452e"], glow: "#ffc36b", body: ["#ffdca6", "#b0402e"], ring: "#ff9d5c", land: ["#541826", "#260912", "#12040a"], water: "#8a2a2a", accent: "#ffe9b0", stars: 0.55},
  {id: "givre", sky: ["#0f2233", "#3f6f8c", "#b9dbe6"], glow: "#ffffff", body: ["#f7fcff", "#8fb6c9"], ring: "#dcefff", land: ["#7fa6b8", "#4a7186", "#2a4a5c"], water: "#5f93ad", accent: "#ffb86b", stars: 0.45},
  {id: "rose-noir", sky: ["#0b0710", "#3b1238", "#c2407a"], glow: "#ffc2dd", body: ["#ffe4f0", "#a8336b"], ring: "#ff9cc8", land: ["#3d1238", "#1b0819", "#0d040d"], water: "#7a2458", accent: "#7fe3ff", stars: 0.8}
];

/** Couleur d’une toile apprêtée, avant la première touche. */
export const PAINTING_GROUND = "#d9cdb5";
export const PAINTING_TERRAINS = ["mer", "montagnes", "dunes", "nuages"];
/**
 * Les sujets, et leur part sur cent tableaux : un astre seul, deux astres, un croissant, une comète, une aurore,
 * un anneau de pierre dressé sur l’horizon (le portail du musée).
 */
export const PAINTING_SUBJECTS = [["astre", 30], ["jumeaux", 16], ["croissant", 14], ["comete", 14], ["aurore", 14], ["arche", 12]];
export const PAINTING_TOUCHES = ["touches", "tourbillons", "aplats"];

const between = (random, from, to) => from + (to - from) * random();

/**
 * Le plan d’un tableau : tout ce que le mot décide, sous forme de nombres. Même mot, même plan.
 * Les positions sont des parts de la largeur (x) et de la hauteur (y) de la toile.
 */
export function paintingPlan(word) {
  const key = paintingKey(word);
  const seed = paintingSeed(key);
  const random = paintingRandom(seed);
  const palette = PAINTING_PALETTES[Math.floor(random() * PAINTING_PALETTES.length)];
  const terrain = PAINTING_TERRAINS[Math.floor(random() * PAINTING_TERRAINS.length)];
  const touch = PAINTING_TOUCHES[Math.floor(random() * PAINTING_TOUCHES.length)];
  const horizon = between(random, 0.6, 0.76);
  const radius = between(random, 0.17, 0.33);
  const planet = {
    x: between(random, 0.24, 0.76),
    y: between(random, 0.16, Math.min(0.5, horizon - radius * 0.35)),
    radius,
    // De quel côté vient la lumière sur l’astre.
    light: between(random, -2.6, -0.5),
    bands: Math.floor(between(random, 0, 5))
  };
  const ringed = random() < 0.85;
  const ring = ringed
    ? {tilt: between(random, -0.55, 0.55), flat: between(random, 0.16, 0.36), reach: between(random, 1.55, 2.2), bands: 2 + Math.floor(random() * 2)}
    : null;
  const moons = [];
  for (let i = Math.floor(random() * 3); i > 0; i--) moons.push({x: between(random, 0.08, 0.92), y: between(random, 0.06, horizon - 0.12), radius: between(random, 0.018, 0.05)});
  const clouds = [];
  for (let i = 2 + Math.floor(random() * 4); i > 0; i--) clouds.push({x: between(random, -0.1, 1.1), y: between(random, 0.12, horizon - 0.02), w: between(random, 0.28, 0.7), h: between(random, 0.025, 0.07), puffs: 4 + Math.floor(random() * 5)});
  const ridges = [];
  for (let i = 0; i < 3; i++) ridges.push({base: between(random, 0.02, 0.07) + i * between(random, 0.05, 0.09), rough: between(random, 0.5, 1.4), phase: random() * 40});
  const plan = {
    word: key,
    seed,
    palette,
    terrain,
    touch,
    horizon,
    planet,
    ring,
    moons,
    clouds,
    ridges,
    temple: random() < 0.34 ? {x: between(random, 0.12, 0.88), size: between(random, 0.035, 0.06)} : null,
    stars: Math.round(palette.stars * between(random, 40, 110)),
    swirl: between(random, 0.5, 1.5)
  };
  // Le sujet vient d’une suite de nombres à part : ajouter un sujet ne change ni la palette, ni le relief, ni la
  // touche d’un mot.
  const pick = paintingRandom(paintingSeed(key + "\u0001sujet"));
  let roll = pick() * PAINTING_SUBJECTS.reduce((sum, [, share]) => sum + share, 0);
  plan.subject = PAINTING_SUBJECTS[PAINTING_SUBJECTS.length - 1][0];
  for (const [name, share] of PAINTING_SUBJECTS) {
    if (roll < share) {
      plan.subject = name;
      break;
    }
    roll -= share;
  }
  // Deux prénoms, deux astres : celui qui reçoit le tableau y est aussi.
  const pair = paintingPair(key);
  if (pair) plan.subject = "jumeaux";
  // De quel côté de la toile reste de la place : à l’opposé de l’astre.
  const far = planet.x < 0.5 ? 1 : -1;
  if (pair) {
    // Deux astres de taille voisine, côte à côte, qui se touchent à peine : ni anneau ni temple pour les cacher.
    // Leur place exacte se règle sur la toile (`planetAt`) : ils tiennent entiers dans le ciel, à tous les formats.
    const scale = between(pick, 0.72, 0.9);
    plan.ring = null;
    planet.radius = between(pick, 0.15, 0.185);
    plan.twin = {angle: (far > 0 ? 0 : Math.PI) + between(pick, -0.24, 0.24), gap: 1 + scale - between(pick, 0.08, 0.3), scale};
    plan.duo = {rise: between(pick, 0.25, 0.8)};
  } else if (plan.subject === "jumeaux") {
    plan.twin = {angle: far > 0 ? between(pick, -0.5, 0.35) : between(pick, Math.PI - 0.35, Math.PI + 0.5), gap: between(pick, 1.15, 1.6), scale: between(pick, 0.4, 0.62)};
  } else if (plan.subject === "croissant") {
    plan.ring = null;
    plan.crescent = between(pick, 0.34, 0.5);
    plan.stars = Math.max(plan.stars, 46);
  } else if (plan.subject === "comete") {
    planet.radius *= 0.62;
    plan.comet = {x: 0.5 + far * between(pick, 0.14, 0.3), y: between(pick, 0.3, 0.42), angle: far > 0 ? between(pick, -2.55, -2.15) : between(pick, -1.0, -0.6), length: between(pick, 0.5, 0.72)};
    plan.stars = Math.max(plan.stars, 40);
  } else if (plan.subject === "aurore") {
    planet.radius *= 0.55;
    plan.ring = null;
    plan.aurora = {phase: pick() * 12, curtains: 3 + Math.floor(pick() * 2)};
    plan.stars = Math.max(plan.stars, 50);
  } else if (plan.subject === "arche") {
    plan.temple = null;
    plan.arch = {x: 0.5 + far * between(pick, 0.14, 0.28), size: between(pick, 0.115, 0.165)};
  }
  return plan;
}

/* ---------- Couleurs ---------- */
const rgbOf = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const css = (rgb, alpha = 1) => `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
const mixRgb = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/**
 * Unité des astres et du temple : la largeur de la toile, sauf sur un format panoramique, où ils se règlent
 * sur la hauteur pour tenir entiers dans le ciel. Inchangé du portrait au 4/3.
 */
export const paintingUnit = (width, height) => Math.min(width, height * 1.36);
const luma = rgb => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
/** Éclaircit une couleur vers `toward` jusqu’à une clarté plancher : une ombre garde de la couleur, jamais du noir. */
const lift = (rgb, floor, toward) => {
  let out = rgb;
  for (let k = 0; k < 10 && luma(out) < floor; k++) out = mixRgb(out, toward, 0.2);
  return out;
};
const clamp8 = value => Math.max(0, Math.min(255, value));

/**
 * Centre et rayon de l’astre sur une toile de cette taille. Pour deux prénoms, le couple d’astres est centré
 * et tient entier dans le ciel, entre le haut de la toile et l’horizon.
 */
export function planetAt(plan, w, h) {
  let pr = plan.planet.radius * paintingUnit(w, h);
  if (!plan.duo) return {px: plan.planet.x * w, py: plan.planet.y * h, pr};
  const {angle, gap, scale} = plan.twin;
  const sky = plan.horizon * h;
  const span = radius => {
    const dx = Math.cos(angle) * radius * gap;
    const dy = Math.sin(angle) * radius * gap;
    return {left: Math.min(-radius, dx - radius * scale), right: Math.max(radius, dx + radius * scale), top: Math.min(-radius, dy - radius * scale), bottom: Math.max(radius, dy + radius * scale)};
  };
  let box = span(pr);
  // Le couple ne dépasse ni la largeur de la toile, ni la hauteur du ciel.
  const fit = Math.min(1, w * 0.88 / (box.right - box.left), (sky - h * 0.07) / (box.bottom - box.top));
  if (fit < 1) {
    pr *= fit;
    box = span(pr);
  }
  const lowest = -box.top + h * 0.04;
  const highest = sky - box.bottom - h * 0.03;
  return {px: w / 2 - (box.left + box.right) / 2, py: highest > lowest ? lowest + (highest - lowest) * plan.duo.rise : (lowest + highest) / 2, pr};
}

/** Longueur de la queue d’une comète : elle se règle sur le format et s’arrête avant le haut de la toile. */
function cometReach(comet, w, h) {
  const rise = Math.abs(Math.sin(comet.angle)) || 0.01;
  return Math.min(comet.length * paintingUnit(w, h), (comet.y * h - h * 0.05) / rise);
}

/** Bruit doux et répétable : sert à faire onduler les touches et les crêtes. */
function waves(x, y, phase) {
  return Math.sin(x * 3.1 + phase) * 0.5 + Math.sin(y * 4.7 - phase * 1.3) * 0.3 + Math.sin((x + y) * 7.3 + phase * 0.7) * 0.2;
}

/** Hauteur d’une crête (part de la hauteur de toile, au-dessus de l’horizon) à la position `x`. */
function ridgeAt(ridge, x, terrain) {
  const smooth = Math.sin(x * 2.2 + ridge.phase) * 0.5 + Math.sin(x * 5.1 + ridge.phase * 1.7) * 0.25;
  if (terrain === "dunes") return ridge.base * (0.8 + 0.5 * smooth);
  const sharp = Math.abs(Math.sin(x * 9.3 * ridge.rough + ridge.phase * 2.1)) * 0.5 + Math.abs(Math.sin(x * 21 * ridge.rough + ridge.phase)) * 0.2;
  return ridge.base * (0.55 + 0.7 * smooth * smooth + 0.9 * sharp);
}

/**
 * Ébauche du tableau, à petite échelle : les grandes masses de couleur, sans touche. Le peintre vient
 * ensuite y prendre ses couleurs. `ctx` est le contexte 2D d’une toile de `w` × `h` points.
 */
export function paintingSketch(ctx, plan, w, h) {
  const {palette, planet, ring, horizon} = plan;
  const sky = palette.sky.map(rgbOf);
  const glow = rgbOf(palette.glow);
  const lit = rgbOf(palette.body[0]);
  const shade = rgbOf(palette.body[1]);
  const ringColor = rgbOf(palette.ring);
  const hy = horizon * h;
  const {px, py, pr} = planetAt(plan, w, h);
  // Deux prénoms : les deux astres, que ni lune ni nuage ne doit cacher.
  const discs = plan.duo
    ? [[px, py, pr], [px + Math.cos(plan.twin.angle) * pr * plan.twin.gap, py + Math.sin(plan.twin.angle) * pr * plan.twin.gap, pr * plan.twin.scale]]
    : [];

  // Ciel : du zénith à l’horizon, puis la lueur autour de l’astre et sur l’horizon.
  const sweep = ctx.createLinearGradient(0, 0, 0, hy);
  sweep.addColorStop(0, css(sky[0]));
  sweep.addColorStop(0.55, css(sky[1]));
  sweep.addColorStop(1, css(sky[2]));
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, w, h);
  // Sur un ciel clair, un astre clair se perdrait : le ciel se creuse autour de lui, et sa lueur se fait discrète.
  const behind = mixRgb(sky[0], sky[2], Math.max(0, Math.min(1, py / Math.max(1, hy))));
  const lost = luma(rgbOf(palette.body[0])) - luma(behind) < 0.3;
  if (lost) {
    const nimbus = ctx.createRadialGradient(px, py, pr * 0.7, px, py, pr * 2.6);
    nimbus.addColorStop(0, css(mixRgb(sky[0], [20, 24, 40], 0.35), 0.62));
    nimbus.addColorStop(1, css(sky[0], 0));
    ctx.fillStyle = nimbus;
    ctx.fillRect(0, 0, w, hy);
  }
  const halo = ctx.createRadialGradient(px, py, pr * 0.6, px, py, pr * 3.4);
  halo.addColorStop(0, css(glow, lost ? 0.26 : 0.55));
  halo.addColorStop(1, css(glow, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, hy);
  const dawn = ctx.createLinearGradient(0, hy - h * 0.16, 0, hy);
  dawn.addColorStop(0, css(glow, 0));
  dawn.addColorStop(1, css(glow, 0.42));
  ctx.fillStyle = dawn;
  ctx.fillRect(0, hy - h * 0.16, w, h * 0.16);

  // Aurore : des rideaux de lumière qui ondulent, plus vifs à leur pied.
  if (plan.aurora) {
    const veil = mixRgb(rgbOf(palette.accent), glow, 0.25);
    const strips = 46;
    for (let band = 0; band < plan.aurora.curtains; band++) {
      for (let i = 0; i < strips; i++) {
        const k = i / strips;
        const foot = hy * (0.4 + band * 0.12 + 0.07 * Math.sin(k * (5 + band * 1.7) + plan.aurora.phase + band * 2.1));
        const top = foot - hy * (0.3 + 0.12 * Math.sin(k * 9 + band + plan.aurora.phase * 2));
        // Des rayons : la clarté varie d’une bande à l’autre, comme les plis d’un rideau.
        const ray = 0.62 + 0.38 * Math.sin(k * 71 + band * 5 + plan.aurora.phase * 3);
        const strip = ctx.createLinearGradient(0, top, 0, foot);
        strip.addColorStop(0, css(veil, 0));
        strip.addColorStop(0.6, css(veil, 0.5 * ray));
        strip.addColorStop(0.93, css(mixRgb(veil, glow, 0.55), 0.86 * ray));
        strip.addColorStop(1, css(glow, 0));
        ctx.fillStyle = strip;
        ctx.fillRect(k * w, top, w / strips + 1, foot - top);
      }
    }
  }

  // Deux astres : le second, plus petit, passe derrière le premier.
  if (plan.twin) {
    const tr = pr * plan.twin.scale;
    const tx = px + Math.cos(plan.twin.angle) * pr * plan.twin.gap;
    const ty = py + Math.sin(plan.twin.angle) * pr * plan.twin.gap;
    const tone = mixRgb(ringColor, glow, 0.25);
    const second = ctx.createRadialGradient(tx + Math.cos(planet.light) * tr * 0.5, ty + Math.sin(planet.light) * tr * 0.5, tr * 0.08, tx, ty, tr * 1.02);
    second.addColorStop(0, css(tone));
    second.addColorStop(0.62, css(mixRgb(tone, shade, 0.6)));
    second.addColorStop(1, css(mixRgb(shade, sky[0], 0.6)));
    ctx.fillStyle = second;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lunes.
  for (const moon of plan.moons) {
    const mx = moon.x * w;
    const my = moon.y * h;
    const mr = moon.radius * paintingUnit(w, h);
    if (discs.some(([x, y, radius]) => Math.hypot(mx - x, my - y) < radius + mr * 1.6)) continue;
    const disc = ctx.createRadialGradient(mx - mr * 0.4, my - mr * 0.4, mr * 0.1, mx, my, mr);
    disc.addColorStop(0, css(lit));
    disc.addColorStop(1, css(mixRgb(shade, sky[1], 0.35)));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Anneaux, moitié arrière : ils passent derrière l’astre.
  const ringPart = front => {
    if (!ring) return;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ring.tilt);
    for (let band = 0; band < ring.bands; band++) {
      const reach = pr * (ring.reach - band * 0.24);
      ctx.strokeStyle = css(mixRgb(ringColor, glow, band * 0.25), 0.9 - band * 0.18);
      ctx.lineWidth = pr * (0.12 - band * 0.025);
      ctx.beginPath();
      ctx.ellipse(0, 0, reach, reach * ring.flat, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };
  ringPart(false);

  // L’astre : un côté dans la lumière, un côté dans l’ombre, quelques bandes de nuages.
  const lx = Math.cos(planet.light);
  const ly = Math.sin(planet.light);
  const disc = ctx.createRadialGradient(px + lx * pr * 0.55, py + ly * pr * 0.55, pr * 0.08, px, py, pr * 1.02);
  disc.addColorStop(0, css(lit));
  disc.addColorStop(0.6, css(mixRgb(lit, shade, 0.55)));
  disc.addColorStop(1, css(mixRgb(shade, sky[0], 0.45)));
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.clip();
  // Croissant : seul l’arc tourné vers la lumière est peint ; le reste de l’astre se perd dans le ciel.
  if (plan.crescent) {
    ctx.beginPath();
    ctx.rect(px - pr * 3, py - pr * 3, pr * 6, pr * 6);
    ctx.arc(px - lx * pr * plan.crescent * 2, py - ly * pr * plan.crescent * 2, pr * 1.02, 0, Math.PI * 2);
    ctx.clip("evenodd");
  }
  ctx.fillStyle = disc;
  ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  ctx.translate(px, py);
  ctx.rotate(ring ? ring.tilt : 0.2);
  for (let band = 0; band < planet.bands; band++) {
    const y = pr * (-0.7 + 1.4 * (band + 0.5) / Math.max(1, planet.bands));
    ctx.fillStyle = css(band % 2 ? shade : glow, 0.16);
    ctx.fillRect(-pr, y - pr * 0.07, pr * 2, pr * 0.14);
  }
  // Ombre des anneaux sur l’astre.
  if (ring) {
    ctx.fillStyle = css(sky[0], 0.3);
    ctx.fillRect(-pr, pr * ring.flat * 0.3, pr * 2, pr * 0.1);
  }
  ctx.restore();
  ringPart(true);

  // Comète : une tête vive, une queue qui s’évase en s’éloignant.
  if (plan.comet) {
    const unit = paintingUnit(w, h);
    const reach = cometReach(plan.comet, w, h);
    ctx.save();
    ctx.translate(plan.comet.x * w, plan.comet.y * h);
    ctx.rotate(plan.comet.angle);
    const tail = ctx.createLinearGradient(0, 0, reach, 0);
    tail.addColorStop(0, css(glow, 0.95));
    tail.addColorStop(0.3, css(mixRgb(glow, rgbOf(palette.accent), 0.4), 0.5));
    tail.addColorStop(1, css(glow, 0));
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -unit * 0.014);
    ctx.lineTo(reach, -reach * 0.17);
    ctx.lineTo(reach, reach * 0.09);
    ctx.lineTo(0, unit * 0.014);
    ctx.closePath();
    ctx.fill();
    const head = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 0.075);
    head.addColorStop(0, css([255, 252, 240]));
    head.addColorStop(0.32, css(glow, 0.9));
    head.addColorStop(1, css(glow, 0));
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Nuages : des bancs étirés, éclairés par la lueur. Deux prénoms : aucun nuage ne passe devant les deux astres.
  for (const cloud of plan.clouds) {
    for (let i = 0; i < cloud.puffs; i++) {
      const k = cloud.puffs > 1 ? i / (cloud.puffs - 1) : 0.5;
      const cx = (cloud.x + (k - 0.5) * cloud.w) * w;
      const cy = (cloud.y + Math.sin(k * 9 + cloud.x * 30) * cloud.h * 0.4) * h;
      const rx = cloud.w * w * (0.16 + 0.1 * Math.sin(k * 5 + cloud.y * 20) ** 2);
      const ry = cloud.h * h * (0.7 + 0.5 * Math.sin(k * 7 + cloud.w * 10) ** 2);
      if (discs.some(([x, y, radius]) => Math.abs(cx - x) < radius + rx * 0.7 && Math.abs(cy - y) < radius + ry * 0.7)) continue;
      const puff = ctx.createRadialGradient(cx, cy - ry * 0.3, ry * 0.1, cx, cy, Math.max(rx, ry));
      puff.addColorStop(0, css(mixRgb(glow, sky[2], 0.2), 0.75));
      puff.addColorStop(1, css(mixRgb(sky[1], sky[2], 0.5), 0));
      ctx.fillStyle = puff;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.restore();
      ctx.fill();
    }
  }

  // La terre ou l’eau, sous l’horizon.
  const land = palette.land.map(rgbOf);
  const water = rgbOf(palette.water);
  if (plan.terrain === "mer" || plan.terrain === "nuages") {
    const sea = ctx.createLinearGradient(0, hy, 0, h);
    const far = plan.terrain === "mer" ? mixRgb(water, sky[2], 0.45) : mixRgb(glow, sky[2], 0.5);
    // Le premier plan reste coloré : une eau profonde ou des nuages à contre-jour, pas un aplat noir.
    const near = plan.terrain === "mer" ? lift(mixRgb(water, land[2], 0.55), 0.24, water) : lift(mixRgb(sky[1], land[1], 0.5), 0.3, sky[2]);
    sea.addColorStop(0, css(far));
    sea.addColorStop(1, css(near));
    ctx.fillStyle = sea;
    ctx.fillRect(0, hy, w, h - hy);
    // Le chemin de lumière sous l’astre.
    const path = ctx.createLinearGradient(px - pr, 0, px + pr, 0);
    path.addColorStop(0, css(glow, 0));
    path.addColorStop(0.5, css(glow, plan.terrain === "mer" ? 0.6 : 0.35));
    path.addColorStop(1, css(glow, 0));
    ctx.fillStyle = path;
    ctx.fillRect(px - pr, hy, pr * 2, h - hy);
    if (plan.terrain === "nuages") {
      // Mer de nuages : des dos arrondis, de plus en plus sombres vers le premier plan.
      for (let row = 0; row < 5; row++) {
        const y = hy + (h - hy) * (0.08 + row * 0.2);
        for (let i = 0; i < 7; i++) {
          const cx = ((i + 0.5 * (row % 2)) / 6) * w + Math.sin(row * 3 + i * 1.7 + plan.ridges[0].phase) * w * 0.05;
          const r = w * (0.12 + 0.03 * row);
          const back = ctx.createRadialGradient(cx, y - r * 0.35, r * 0.1, cx, y, r);
          back.addColorStop(0, css(mixRgb(glow, sky[2], 0.3 + row * 0.08), 0.9));
          back.addColorStop(1, css(mixRgb(sky[1], land[1], 0.3 + row * 0.12), 0));
          ctx.fillStyle = back;
          ctx.beginPath();
          ctx.arc(cx, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  if (plan.terrain !== "mer") {
    // Crêtes ou dunes : trois plans, du plus lointain (pâle) au plus proche (sombre).
    const planes = plan.terrain === "nuages" ? 1 : 3;
    for (let i = 0; i < planes; i++) {
      const ridge = plan.ridges[i];
      const depth = planes === 1 ? 0.2 : i / 2;
      const top = hy + (h - hy) * depth * 0.55;
      // Une terre n’est jamais un aplat noir : sa crête prend la lueur de l’astre, son pied garde de la couleur,
      // et une brume claire monte entre deux plans.
      const crest = lift(mixRgb(land[Math.min(2, i)], sky[2], 0.35 * (1 - depth)), 0.36 - 0.08 * depth, sky[1]);
      const foot = lift(mixRgb(land[2], land[1], 0.62), 0.23, sky[1]);
      const fill = ctx.createLinearGradient(0, top - ridge.base * h * 2, 0, h);
      fill.addColorStop(0, css(mixRgb(crest, glow, 0.3 * (1 - depth * 0.5))));
      fill.addColorStop(0.16, css(crest));
      fill.addColorStop(0.6, css(mixRgb(crest, foot, 0.7)));
      fill.addColorStop(1, css(foot));
      if (i > 0) {
        const mist = ctx.createLinearGradient(0, top - ridge.base * h * 2.4, 0, top + h * 0.03);
        mist.addColorStop(0, css(sky[2], 0));
        mist.addColorStop(1, css(mixRgb(sky[2], glow, 0.4), 0.34));
        ctx.fillStyle = mist;
        ctx.fillRect(0, top - ridge.base * h * 2.4, w, ridge.base * h * 2.4 + h * 0.03);
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let step = 0; step <= 48; step++) {
        const x = step / 48;
        ctx.lineTo(x * w, top - ridgeAt(ridge, x * (1 + i * 0.6), plan.terrain) * h * (planes === 1 ? 1.6 : 1.9 - i * 0.3));
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      if (planes === 1) break;
    }
    // La lueur de l’astre descend sur la terre : le premier plan est éclairé, jamais un bloc sombre.
    // Une tache large et basse, centrée sous l’astre, nulle à l’horizon : elle ne dessine aucune ligne.
    const ground = h - hy;
    const reach = ground * 0.56;
    ctx.save();
    ctx.translate(px, hy + ground * 0.58);
    ctx.scale(Math.max(w * 0.75, pr * 3) / reach, 1);
    const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    wash.addColorStop(0, css(glow, 0.36));
    wash.addColorStop(0.55, css(glow, 0.14));
    wash.addColorStop(1, css(glow, 0));
    ctx.fillStyle = wash;
    ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
    ctx.restore();
  }
  // L’anneau de pierre : le portail du musée, dressé sur l’horizon, une lueur en son milieu.
  if (plan.arch) {
    const ringR = plan.arch.size * paintingUnit(w, h);
    const ax = plan.arch.x * w;
    const ay = hy - ringR * 0.86;
    // Une pierre claire, comme le marbre du musée : elle se détache du ciel sans y faire un trou.
    const stone = lift(mixRgb(land[0], sky[2], 0.5), 0.56, glow);
    const shadow = mixRgb(stone, land[2], 0.72);
    const toward = Math.atan2(py - ay, px - ax);
    const core = ctx.createRadialGradient(ax, ay, 0, ax, ay, ringR * 0.9);
    core.addColorStop(0, css(glow, 0.75));
    core.addColorStop(1, css(glow, 0.08));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(ax, ay, ringR * 0.9, 0, Math.PI * 2);
    ctx.fill();
    // Un anneau massif, modelé par la lumière : la moitié tournée vers l’astre est claire, l’autre dans l’ombre.
    ctx.lineCap = "butt";
    ctx.lineWidth = ringR * 0.34;
    ctx.strokeStyle = css(shadow);
    ctx.beginPath();
    ctx.arc(ax, ay, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = css(stone);
    ctx.beginPath();
    ctx.arc(ax, ay, ringR, toward - 1.45, toward + 1.45);
    ctx.stroke();
    // Le chant intérieur, du côté éclairé, reste dans l’ombre : c’est lui qui donne l’épaisseur.
    ctx.strokeStyle = css(mixRgb(shadow, land[2], 0.4), 0.85);
    ctx.lineWidth = ringR * 0.09;
    ctx.beginPath();
    ctx.arc(ax, ay, ringR * 0.86, toward - 1.1, toward + 1.1);
    ctx.stroke();
    ctx.fillStyle = css(mixRgb(stone, shadow, 0.5));
    ctx.fillRect(ax - ringR * 1.05, hy - ringR * 0.05, ringR * 2.1, ringR * 0.15);
  }
}

/* ---------- Les touches ---------- */

/** Passes de touches : largeur et longueur en parts de la largeur de toile, et combien la toile en est couverte. */
const LAYERS = [
  {width: 0.052, length: 0.16, cover: 1.5, edge: 120, bristles: true},
  {width: 0.024, length: 0.1, cover: 1.5, edge: 62, bristles: true},
  {width: 0.012, length: 0.058, cover: 1.3, edge: 42, bristles: false},
  {width: 0.006, length: 0.032, cover: 0.8, edge: 28, bristles: false}
];

/** Part du temps de la séance que prend chaque passe, de la plus large à la plus fine. */
const PASS_TIME = [0.36, 0.3, 0.2, 0.14];

/**
 * Prépare un tableau sur le contexte `ctx` (toile de `width` × `height` points). `makeCanvas(w, h)` fournit
 * une toile de travail. Renvoie le plan, le nombre de touches, et `step(n)` qui en pose `n` de plus (vrai
 * quand le tableau est fini) : on peut ainsi peindre sous les yeux du visiteur, ou d’un seul coup.
 */
export function createPainting(ctx, word, {width, height, makeCanvas, signature = "", live = true}) {
  const plan = paintingPlan(word);
  const random = paintingRandom(plan.seed ^ 0x9e3779b9);
  const sw = Math.max(48, Math.round(width / 4));
  const sh = Math.max(48, Math.round(height / 4));
  const sketch = makeCanvas(sw, sh);
  const sketchCtx = sketch.getContext("2d", {willReadFrequently: true});
  paintingSketch(sketchCtx, plan, sw, sh);
  const pixels = sketchCtx.getImageData(0, 0, sw, sh).data;
  const colorAt = (x, y) => {
    const ix = Math.max(0, Math.min(sw - 1, Math.floor(x / width * sw)));
    const iy = Math.max(0, Math.min(sh - 1, Math.floor(y / height * sh)));
    const at = (iy * sw + ix) * 4;
    return [pixels[at], pixels[at + 1], pixels[at + 2]];
  };
  // Les touches se posent sur un calque à part. Tant que le tableau n’est pas fini, on le voit sur une toile
  // apprêtée où seul le dessin est tracé : la peinture naît vraiment sous les yeux. À la fin, l’ébauche agrandie
  // passe sous les touches et fait les dessous — le tableau fini est le même que si l’on avait peint dessus.
  const coat = makeCanvas(width, height);
  const coatCtx = coat.getContext("2d");
  coatCtx.lineCap = "round";
  coatCtx.lineJoin = "round";
  ctx.imageSmoothingEnabled = true;
  function primed() {
    ctx.fillStyle = PAINTING_GROUND;
    ctx.fillRect(0, 0, width, height);
    // Le dessin préparatoire : l’horizon et l’astre, d’un trait de fusain léger.
    ctx.save();
    ctx.strokeStyle = "rgba(74,58,44,0.34)";
    ctx.lineWidth = Math.max(1, width * 0.0035);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(width * 0.03, plan.horizon * height);
    ctx.lineTo(width * 0.97, plan.horizon * height);
    ctx.stroke();
    const at = planetAt(plan, width, height);
    ctx.beginPath();
    ctx.arc(at.px, at.py, at.pr, 0, Math.PI * 2);
    ctx.stroke();
    if (plan.ring) {
      ctx.beginPath();
      ctx.ellipse(at.px, at.py, at.pr * plan.ring.reach, at.pr * plan.ring.reach * plan.ring.flat, plan.ring.tilt, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Deux prénoms : le second astre est dessiné lui aussi.
    if (plan.duo) {
      ctx.beginPath();
      ctx.arc(at.px + Math.cos(plan.twin.angle) * at.pr * plan.twin.gap, at.py + Math.sin(plan.twin.angle) * at.pr * plan.twin.gap, at.pr * plan.twin.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  /**
   * Montre l’état du tableau : la toile et son dessin sous les touches. Les dessous montent peu à peu entre les
   * touches, pour qu’aucun vide ne se comble d’un coup à la fin ; une fois tout posé, l’ébauche est entière.
   */
  function show(part) {
    if (part >= 1) {
      ctx.drawImage(sketch, 0, 0, width, height);
    } else {
      primed();
      ctx.globalAlpha = part * part * part;
      ctx.drawImage(sketch, 0, 0, width, height);
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(coat, 0, 0);
  }
  // `live` faux : personne ne regarde la toile se faire (un tableau peint en coulisse) ; on ne la montre qu’à la fin.
  if (live) primed();

  const {px, py, pr} = planetAt(plan, width, height);
  const hy = plan.horizon * height;
  /** Sens de la touche en un point : elle tourne autour de l’astre dans le ciel, elle suit le relief en bas. */
  // Deux prénoms : le second astre, peint par bandes comme le premier (et non dans le tourbillon du ciel).
  const second = plan.duo
    ? {x: px + Math.cos(plan.twin.angle) * pr * plan.twin.gap, y: py + Math.sin(plan.twin.angle) * pr * plan.twin.gap, r: pr * plan.twin.scale}
    : null;
  const angleAt = (x, y) => {
    const nx = x / width;
    const ny = y / height;
    const drift = waves(nx * 2.4, ny * 2.4, plan.ridges[0].phase);
    if (y >= hy) {
      if (plan.terrain === "mer") return drift * 0.12;
      return drift * (plan.terrain === "dunes" ? 0.45 : 0.75);
    }
    if (second && Math.hypot(x - second.x, y - second.y) < second.r) return -0.22 + drift * 0.25;
    const dx = x - px;
    const dy = y - py;
    const distance = Math.hypot(dx, dy);
    const around = Math.atan2(dy, dx) + Math.PI / 2;
    if (distance < pr) return (plan.ring ? plan.ring.tilt : 0.2) + drift * 0.25;
    const pull = plan.touch === "aplats" ? 0.15 : Math.max(0, 1 - (distance - pr) / (pr * 2.6 * plan.swirl));
    const calm = drift * (plan.touch === "tourbillons" ? 1.1 : 0.4);
    // Mélange d’angles par leurs vecteurs : pas de saut quand l’angle fait un tour.
    return Math.atan2(Math.sin(around) * pull + Math.sin(calm) * (1 - pull), Math.cos(around) * pull + Math.cos(calm) * (1 - pull));
  };

  // Les touches sont tirées d’avance : le tableau ne dépend pas du rythme auquel on le peint.
  const strokes = [];
  /** Où finit chaque passe dans la liste des touches. */
  const passes = [];
  LAYERS.forEach((layer, index) => {
    const brush = layer.width * width;
    const reach = layer.length * width * (plan.touch === "aplats" ? 1.5 : plan.touch === "touches" ? 0.7 : 1);
    const count = Math.round(layer.cover * width * height / (brush * reach));
    const laid = [];
    for (let i = 0; i < count; i++) laid.push({layer: index, x: random() * width, y: random() * height, tone: random(), tint: random(), wobble: random()});
    // La première passe descend la toile : le ciel d’abord, puis la terre. Les suivantes reviennent partout.
    if (index === 0) laid.sort((a, b) => a.y + a.tone * height * 0.3 - (b.y + b.tone * height * 0.3));
    strokes.push(...laid);
    passes.push(strokes.length);
  });
  let done = 0;
  let finished = false;

  function stroke(item) {
    const layer = LAYERS[item.layer];
    const brush = layer.width * width;
    const base = colorAt(item.x, item.y);
    // La dernière passe ne revient que sur les contours : là où la couleur change.
    if (item.layer === 3) {
      const near = colorAt(item.x + brush * 3, item.y + brush * 2);
      if (Math.abs(near[0] - base[0]) + Math.abs(near[1] - base[1]) + Math.abs(near[2] - base[2]) < 26) return;
    }
    const reach = layer.length * width * (plan.touch === "aplats" ? 1.5 : plan.touch === "touches" ? 0.7 : 1);
    const steps = Math.max(2, Math.round(reach / (brush * 0.5)));
    const size = reach / steps;
    const points = [[item.x, item.y]];
    let x = item.x;
    let y = item.y;
    for (let i = 0; i < steps; i++) {
      const angle = angleAt(x, y) + (item.wobble - 0.5) * 0.5;
      x += Math.cos(angle) * size;
      y += Math.sin(angle) * size;
      const here = colorAt(x, y);
      // La touche s’arrête au bord d’une forme : l’astre et l’horizon restent nets.
      if (Math.abs(here[0] - base[0]) + Math.abs(here[1] - base[1]) + Math.abs(here[2] - base[2]) > layer.edge) break;
      points.push([x, y]);
    }
    if (points.length < 2) return;
    const light = 0.88 + item.tone * 0.26;
    const warm = (item.tint - 0.5) * 22;
    const color = [clamp8(base[0] * light + warm), clamp8(base[1] * light), clamp8(base[2] * light - warm)];
    const draw = (offset, widthOf, paint) => {
      coatCtx.strokeStyle = paint;
      coatCtx.lineWidth = widthOf;
      coatCtx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const [qx, qy] = points[i];
        const [rx, ry] = points[Math.min(points.length - 1, i + 1)];
        const [sx, sy] = points[Math.max(0, i - 1)];
        const length = Math.hypot(rx - sx, ry - sy) || 1;
        const ox = -(ry - sy) / length * offset;
        const oy = (rx - sx) / length * offset;
        if (i === 0) coatCtx.moveTo(qx + ox, qy + oy);
        else coatCtx.lineTo(qx + ox, qy + oy);
      }
      coatCtx.stroke();
    };
    draw(0, brush, css(color, 0.9));
    if (layer.bristles) {
      // Les poils du pinceau : deux filets, un plus clair, un plus sombre, dans la touche.
      draw(brush * 0.24, brush * 0.22, css([clamp8(color[0] * 1.14 + 8), clamp8(color[1] * 1.14 + 8), clamp8(color[2] * 1.14 + 6)], 0.5));
      draw(-brush * 0.26, brush * 0.2, css([color[0] * 0.84, color[1] * 0.84, color[2] * 0.86], 0.45));
    }
  }

  /** Derniers gestes : étoiles, éclats sur l’eau, relief de la pâte, trame de la toile, signature. */
  function finish() {
    const star = rgbOf(plan.palette.accent);
    const glow = rgbOf(plan.palette.glow);
    for (let i = 0; i < plan.stars; i++) {
      const x = random() * width;
      const y = random() * hy * 0.92;
      if (Math.hypot(x - px, y - py) < pr * 1.08) continue;
      const size = width * (0.0022 + random() * 0.0036);
      ctx.fillStyle = css(mixRgb(glow, star, random() * 0.6), 0.55 + random() * 0.45);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    // L’astre retrouve son bord du côté éclairé, et les anneaux leur fil brillant : des touches posées l’une après
    // l’autre, de largeur inégale, jamais un trait continu.
    const lit = rgbOf(plan.palette.body[0]);
    ctx.lineCap = "round";
    const dabs = (cx, cy, rx, ry, turn, from, to, count, tone) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(turn);
      for (let i = 0; i < count; i++) {
        // Les touches se recouvrent : le bord reste continu, seule son épaisseur varie.
        const at = from + ((to - from) * (i - random() * 0.25)) / count;
        const span = ((to - from) / count) * (1.05 + random() * 0.5);
        ctx.strokeStyle = css(tone, 0.16 + random() * 0.2);
        ctx.lineWidth = width * (0.005 + random() * 0.009);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, at, at + span);
        ctx.stroke();
      }
      ctx.restore();
    };
    dabs(px, py, pr * 0.975, pr * 0.975, 0, plan.planet.light - 1.15, plan.planet.light + 1.15, 9, mixRgb(lit, glow, 0.5));
    if (plan.ring) {
      const tone = mixRgb(rgbOf(plan.palette.ring), glow, 0.6);
      for (const part of [0.14, 0.62]) dabs(px, py, pr * plan.ring.reach, pr * plan.ring.reach * plan.ring.flat, plan.ring.tilt, Math.PI * part, Math.PI * (part + 0.3), 4, tone);
    }
    // Le second astre reçoit le même bord de lumière.
    if (plan.twin) {
      const tr = pr * plan.twin.scale;
      dabs(px + Math.cos(plan.twin.angle) * pr * plan.twin.gap, py + Math.sin(plan.twin.angle) * pr * plan.twin.gap, tr * 0.97, tr * 0.97, 0, plan.planet.light - 1, plan.planet.light + 1, 5, mixRgb(rgbOf(plan.palette.ring), glow, 0.6));
    }
    // La comète : quelques traits vifs au cœur de la queue, et l’éclat de la tête.
    if (plan.comet) {
      const unit = paintingUnit(width, height);
      const reach = cometReach(plan.comet, width, height);
      ctx.save();
      ctx.translate(plan.comet.x * width, plan.comet.y * height);
      ctx.rotate(plan.comet.angle);
      for (let i = 0; i < 12; i++) {
        const from = reach * random() * 0.55;
        const side = (random() - 0.5) * from * 0.2;
        ctx.strokeStyle = css(mixRgb(glow, [255, 255, 255], 0.4), 0.2 + random() * 0.3);
        ctx.lineWidth = width * (0.004 + random() * 0.007);
        ctx.beginPath();
        ctx.moveTo(from, side);
        ctx.lineTo(from + reach * (0.1 + random() * 0.2), side * 1.5);
        ctx.stroke();
      }
      const spark = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 0.045);
      spark.addColorStop(0, "rgba(255,253,244,0.95)");
      spark.addColorStop(1, css(glow, 0));
      ctx.fillStyle = spark;
      ctx.beginPath();
      ctx.arc(0, 0, unit * 0.045, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // L’anneau de pierre : sa face éclairée, posée à la touche, et l’ombre de son socle.
    if (plan.arch) {
      const ringR = plan.arch.size * paintingUnit(width, height);
      const ax = plan.arch.x * width;
      const ay = hy - ringR * 0.86;
      const toward = Math.atan2(py - ay, px - ax);
      dabs(ax, ay, ringR * 1.1, ringR * 1.1, 0, toward - 1, toward + 1, 6, mixRgb(lit, glow, 0.5));
      dabs(ax, ay, ringR * 0.86, ringR * 0.86, 0, toward + Math.PI - 0.9, toward + Math.PI + 0.9, 5, glow);
    }
    // Les lunes : un point de lumière net sur la pâte.
    for (const moon of plan.moons) {
      const mx = moon.x * width;
      const my = moon.y * height;
      const mr = moon.radius * paintingUnit(width, height);
      if (Math.hypot(mx - px, my - py) < pr * 1.1) continue;
      // Deux prénoms : aucune lune devant le second astre non plus.
      if (plan.duo && Math.hypot(mx - px - Math.cos(plan.twin.angle) * pr * plan.twin.gap, my - py - Math.sin(plan.twin.angle) * pr * plan.twin.gap) < pr * plan.twin.scale + mr * 1.6) continue;
      const disc = ctx.createRadialGradient(mx - mr * 0.35, my - mr * 0.35, mr * 0.1, mx, my, mr);
      disc.addColorStop(0, css(lit, 0.95));
      disc.addColorStop(1, css(mixRgb(rgbOf(plan.palette.body[1]), rgbOf(plan.palette.sky[1]), 0.3), 0.9));
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Le temple du musée, tout petit sur l’horizon : quelques coups de pinceau, pas un pictogramme.
    if (plan.temple) {
      const tx = plan.temple.x * width;
      const size = plan.temple.size * paintingUnit(width, height);
      const base = hy + height * 0.004;
      const dark = mixRgb(rgbOf(plan.palette.land[2]), rgbOf(plan.palette.sky[0]), 0.25);
      const wobble = () => (random() - 0.5) * size * 0.07;
      const brush = (x0, y0, x1, y1, thick, tone, alpha) => {
        ctx.strokeStyle = css(tone, alpha);
        ctx.lineWidth = Math.max(1, thick);
        ctx.beginPath();
        ctx.moveTo(x0 + wobble(), y0 + wobble());
        ctx.lineTo(x1 + wobble(), y1 + wobble());
        ctx.stroke();
      };
      // Une lueur chaude derrière les colonnes : la porte est ouverte.
      const door = ctx.createRadialGradient(tx, base - size * 0.36, 0, tx, base - size * 0.36, size * 0.75);
      door.addColorStop(0, css(glow, 0.62));
      door.addColorStop(1, css(glow, 0));
      ctx.fillStyle = door;
      ctx.fillRect(tx - size, base - size * 1.1, size * 2, size * 1.2);
      for (let i = 0; i < 4; i++) {
        const cx = tx - size * 0.78 + i * size * 0.52;
        brush(cx, base - size * 0.8, cx, base, size * 0.17, dark, 0.9);
        // Le côté de la colonne tourné vers l’astre prend un peu de sa lumière.
        brush(cx - size * 0.05 * Math.sign(tx - px || 1), base - size * 0.74, cx - size * 0.05 * Math.sign(tx - px || 1), base - size * 0.08, size * 0.05, glow, 0.3);
      }
      brush(tx - size * 0.98, base - size * 0.9, tx + size * 0.98, base - size * 0.9, size * 0.16, dark, 0.92);
      brush(tx - size * 1.02, base - size * 1.0, tx, base - size * 1.46, size * 0.14, dark, 0.9);
      brush(tx + size * 1.02, base - size * 1.0, tx, base - size * 1.46, size * 0.14, dark, 0.9);
      ctx.fillStyle = css(dark, 0.86);
      ctx.beginPath();
      ctx.moveTo(tx - size * 0.92, base - size * 0.96);
      ctx.lineTo(tx, base - size * 1.4);
      ctx.lineTo(tx + size * 0.92, base - size * 0.96);
      ctx.closePath();
      ctx.fill();
      brush(tx - size * 1.05, base + size * 0.02, tx + size * 1.05, base + size * 0.02, size * 0.1, dark, 0.8);
    }
    if (plan.terrain === "mer") {
      ctx.lineCap = "round";
      for (let i = 0; i < 46; i++) {
        const y = hy + (height - hy) * (0.03 + 0.9 * random() ** 1.6);
        const spread = pr * (0.25 + (y - hy) / (height - hy) * 0.9);
        const x = px + (random() - 0.5) * 2 * spread;
        ctx.strokeStyle = css(glow, 0.35 + random() * 0.45);
        ctx.lineWidth = width * (0.003 + random() * 0.004);
        ctx.beginPath();
        ctx.moveTo(x - width * 0.02 * (0.5 + random()), y);
        ctx.lineTo(x + width * 0.02 * (0.5 + random()), y);
        ctx.stroke();
      }
    }
    // Relief de la pâte : la lumière accroche le bord des touches, comme sur une vraie peinture à l’huile.
    const copy = makeCanvas(width, height);
    const copyCtx = copy.getContext("2d");
    copyCtx.drawImage(ctx.canvas, 0, 0);
    copyCtx.globalCompositeOperation = "difference";
    copyCtx.fillStyle = "#fff";
    copyCtx.fillRect(0, 0, width, height);
    const relief = makeCanvas(width, height);
    const reliefCtx = relief.getContext("2d");
    reliefCtx.drawImage(ctx.canvas, 0, 0);
    reliefCtx.globalAlpha = 0.5;
    const shift = Math.max(1, Math.round(width / 520));
    reliefCtx.drawImage(copy, shift, shift);
    reliefCtx.globalAlpha = 1;
    reliefCtx.globalCompositeOperation = "saturation";
    reliefCtx.fillStyle = "#808080";
    reliefCtx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.75;
    ctx.drawImage(relief, 0, 0);
    // Trame de la toile, à peine visible, et seulement sur une grande toile : agrandie, une petite trame
    // devient un quadrillage.
    if (width >= 1000) {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.026;
      ctx.fillStyle = "#3a2a18";
      const weave = Math.max(2, Math.round(width / 300));
      for (let x = 0; x < width; x += weave * 2) ctx.fillRect(x, 0, weave, height);
      for (let y = 0; y < height; y += weave * 2) ctx.fillRect(0, y, width, weave);
    }
    ctx.restore();
    // Signature du peintre, en bas à droite : le mot lui-même.
    const name = paintingName(signature);
    if (name) {
      ctx.save();
      ctx.font = `italic 600 ${Math.round(width * 0.042)}px Georgia, "Times New Roman", serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = css(mixRgb(glow, star, 0.3), 0.78);
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = width * 0.006;
      ctx.fillText(name, width * 0.95, height * 0.965, width * 0.6);
      ctx.restore();
    }
    finished = true;
  }

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  return {
    plan,
    total: strokes.length,
    get done() {
      return done;
    },
    get finished() {
      return finished;
    },
    /** Pose `n` touches de plus. Renvoie vrai quand le tableau est fini (derniers gestes compris). */
    step(n = Infinity) {
      if (finished) return true;
      const until = Math.min(strokes.length, done + Math.max(1, n));
      while (done < until) stroke(strokes[done++]);
      if (live || done >= strokes.length) show(done / strokes.length);
      if (done >= strokes.length) finish();
      return finished;
    },
    /**
     * Peint jusqu’au moment `part` de la séance (0 : toile vierge, 1 : tableau fini). Le temps n’est pas compté
     * en touches : la première passe, peu nombreuse mais large, en prend un bon tiers, pour qu’on la voie se poser.
     */
    stepTo(part) {
      if (finished) return true;
      const at = Math.max(0, Math.min(1, Number(part) || 0));
      if (at >= 1) return this.step();
      let from = 0;
      let start = 0;
      let due = 0;
      for (let i = 0; i < passes.length; i++) {
        const share = PASS_TIME[i] ?? 0;
        if (at <= from + share || i === passes.length - 1) {
          due = start + Math.floor((passes[i] - start) * Math.min(1, (at - from) / (share || 1)));
          break;
        }
        from += share;
        start = passes[i];
      }
      if (due > done) this.step(due - done);
      return finished;
    }
  };
}
