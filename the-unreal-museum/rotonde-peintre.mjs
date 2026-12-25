/**
 * Rotonde Pilote — le peintre : un tableau né d’un mot.
 *
 * Un prénom, un mot : le musée en tire un « ciel irréel » peint touche après touche — un astre, ses anneaux,
 * un horizon. Le même mot donne le même tableau chez tout le monde : c’est ce qui permet de l’envoyer par
 * un lien sans rien stocker nulle part. Rien n’est téléchargé, tout se dessine dans la page.
 *
 * Ce module ne touche ni au DOM ni à WebGL : il reçoit un contexte 2D et une fabrique de toiles.
 */

export const PAINTING_NAME_MAX = 24;
/** Format d’un tableau de prénom : vertical, pour un écran tenu en hauteur. */
export const PAINTING_PORTRAIT = {w: 3, h: 4};

/** Le mot ramené à sa forme commune : sans accents ni majuscules, lettres et chiffres seulement. */
export function paintingKey(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .slice(0, PAINTING_NAME_MAX)
    .trim();
}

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
  {id: "azur", sky: ["#1f5fae", "#58a6e0", "#bfe4f5"], glow: "#ffffff", body: ["#ffffff", "#9cc8ea"], ring: "#e6f3fb", land: ["#3f84a6", "#245572", "#183a50"], water: "#2f86c4", accent: "#ffd166", stars: 0},
  {id: "braise", sky: ["#1a0a12", "#6b1a2a", "#e0452e"], glow: "#ffc36b", body: ["#ffdca6", "#b0402e"], ring: "#ff9d5c", land: ["#541826", "#260912", "#12040a"], water: "#8a2a2a", accent: "#ffe9b0", stars: 0.55},
  {id: "givre", sky: ["#0f2233", "#3f6f8c", "#b9dbe6"], glow: "#ffffff", body: ["#f7fcff", "#8fb6c9"], ring: "#dcefff", land: ["#7fa6b8", "#4a7186", "#2a4a5c"], water: "#5f93ad", accent: "#ffb86b", stars: 0.45},
  {id: "rose-noir", sky: ["#0b0710", "#3b1238", "#c2407a"], glow: "#ffc2dd", body: ["#ffe4f0", "#a8336b"], ring: "#ff9cc8", land: ["#3d1238", "#1b0819", "#0d040d"], water: "#7a2458", accent: "#7fe3ff", stars: 0.8}
];

export const PAINTING_TERRAINS = ["mer", "montagnes", "dunes", "nuages"];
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
  return {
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
  const px = planet.x * w;
  const py = planet.y * h;
  const pr = planet.radius * paintingUnit(w, h);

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

  // Lunes.
  for (const moon of plan.moons) {
    const mx = moon.x * w;
    const my = moon.y * h;
    const mr = moon.radius * paintingUnit(w, h);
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

  // Nuages : des bancs étirés, éclairés par la lueur.
  for (const cloud of plan.clouds) {
    for (let i = 0; i < cloud.puffs; i++) {
      const k = cloud.puffs > 1 ? i / (cloud.puffs - 1) : 0.5;
      const cx = (cloud.x + (k - 0.5) * cloud.w) * w;
      const cy = (cloud.y + Math.sin(k * 9 + cloud.x * 30) * cloud.h * 0.4) * h;
      const rx = cloud.w * w * (0.16 + 0.1 * Math.sin(k * 5 + cloud.y * 20) ** 2);
      const ry = cloud.h * h * (0.7 + 0.5 * Math.sin(k * 7 + cloud.w * 10) ** 2);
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
}

/* ---------- Les touches ---------- */

/** Passes de touches : largeur et longueur en parts de la largeur de toile, et combien la toile en est couverte. */
const LAYERS = [
  {width: 0.052, length: 0.16, cover: 1.5, edge: 120, bristles: true},
  {width: 0.024, length: 0.1, cover: 1.5, edge: 62, bristles: true},
  {width: 0.012, length: 0.058, cover: 1.3, edge: 42, bristles: false},
  {width: 0.006, length: 0.032, cover: 0.8, edge: 28, bristles: false}
];

/**
 * Prépare un tableau sur le contexte `ctx` (toile de `width` × `height` points). `makeCanvas(w, h)` fournit
 * une toile de travail. Renvoie le plan, le nombre de touches, et `step(n)` qui en pose `n` de plus (vrai
 * quand le tableau est fini) : on peut ainsi peindre sous les yeux du visiteur, ou d’un seul coup.
 */
export function createPainting(ctx, word, {width, height, makeCanvas, signature = ""}) {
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
  // Fond : l’ébauche agrandie. Les touches la recouvrent presque partout ; ce qui reste fait les dessous.
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sketch, 0, 0, width, height);

  const px = plan.planet.x * width;
  const py = plan.planet.y * height;
  const pr = plan.planet.radius * paintingUnit(width, height);
  const hy = plan.horizon * height;
  /** Sens de la touche en un point : elle tourne autour de l’astre dans le ciel, elle suit le relief en bas. */
  const angleAt = (x, y) => {
    const nx = x / width;
    const ny = y / height;
    const drift = waves(nx * 2.4, ny * 2.4, plan.ridges[0].phase);
    if (y >= hy) {
      if (plan.terrain === "mer") return drift * 0.12;
      return drift * (plan.terrain === "dunes" ? 0.45 : 0.75);
    }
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
  LAYERS.forEach((layer, index) => {
    const brush = layer.width * width;
    const reach = layer.length * width * (plan.touch === "aplats" ? 1.5 : plan.touch === "touches" ? 0.7 : 1);
    const count = Math.round(layer.cover * width * height / (brush * reach));
    for (let i = 0; i < count; i++) strokes.push({layer: index, x: random() * width, y: random() * height, tone: random(), tint: random(), wobble: random()});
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
      ctx.strokeStyle = paint;
      ctx.lineWidth = widthOf;
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const [qx, qy] = points[i];
        const [rx, ry] = points[Math.min(points.length - 1, i + 1)];
        const [sx, sy] = points[Math.max(0, i - 1)];
        const length = Math.hypot(rx - sx, ry - sy) || 1;
        const ox = -(ry - sy) / length * offset;
        const oy = (rx - sx) / length * offset;
        if (i === 0) ctx.moveTo(qx + ox, qy + oy);
        else ctx.lineTo(qx + ox, qy + oy);
      }
      ctx.stroke();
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
    // Les lunes : un point de lumière net sur la pâte.
    for (const moon of plan.moons) {
      const mx = moon.x * width;
      const my = moon.y * height;
      const mr = moon.radius * paintingUnit(width, height);
      if (Math.hypot(mx - px, my - py) < pr * 1.1) continue;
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
      if (done >= strokes.length) finish();
      return finished;
    }
  };
}
