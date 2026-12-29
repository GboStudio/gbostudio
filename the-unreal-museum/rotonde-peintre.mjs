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
 * Les sujets, et leur part sur cent tableaux. Cinq ciels — un astre seul, deux astres, un croissant, une comète,
 * une aurore — et trois tableaux sans astre : une marine vue de la côte, un sous-bois, une ville la nuit.
 */
export const PAINTING_SUBJECTS = [["astre", 22], ["jumeaux", 10], ["croissant", 10], ["comete", 12], ["aurore", 10], ["marine", 12], ["foret", 12], ["ville", 12]];
/** Les sujets sans astre : leur lumière vient d’ailleurs (un couchant, une clairière, des fenêtres). */
export const PAINTING_BARE = ["marine", "foret", "ville"];
/**
 * Les mains : trois façons de poser la pâte (touches courtes, tourbillons, aplats), puis deux autres peintres —
 * des aplats cernés d’un trait sombre, et un lavis clair où le papier reste visible.
 */
export const PAINTING_TOUCHES = ["touches", "tourbillons", "aplats", "cerne", "lavis"];
/** La part de chaque main sur cent tableaux, dans l’ordre de `PAINTING_TOUCHES`. */
export const PAINTING_TOUCH_SHARES = [26, 24, 18, 16, 16];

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
  let hand = random() * 100;
  const touch = PAINTING_TOUCHES.find((name, index) => (hand -= PAINTING_TOUCH_SHARES[index]) < 0) || PAINTING_TOUCHES[0];
  const horizon = between(random, 0.5, 0.78);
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
  // Jusqu’à la passe « réel 9 », un tableau sur sept portait le temple du musée, en pictogramme sur l’horizon :
  // une marque de machine, retirée. Ses trois tirages restent, pour que rien d’autre ne change dans un tableau.
  if (random() < 0.14) {
    random();
    random();
  }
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
    // Deux astres de taille voisine, côte à côte, qui se touchent à peine : pas d’anneau pour les cacher.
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
  } else if (PAINTING_BARE.includes(plan.subject)) {
    // Sans astre : ni anneau, ni lune. `planet` ne garde que la place de la lumière.
    plan.bare = true;
    plan.ring = null;
    plan.moons = [];
    planet.bands = 0;
    if (plan.subject === "marine") {
      // Une côte : la mer jusqu’à l’horizon, un cap d’un côté, son phare, une voile ; le soleil vient de se coucher.
      plan.terrain = "mer";
      plan.horizon = between(pick, 0.5, 0.66);
      planet.x = 0.5 - far * between(pick, 0.04, 0.24);
      planet.y = plan.horizon - between(pick, 0.01, 0.05);
      planet.radius = between(pick, 0.1, 0.16);
      plan.marine = {
        side: far,
        cape: between(pick, 0.26, 0.42),
        rise: between(pick, 0.08, 0.17),
        phase: pick() * 30,
        lighthouse: pick() < 0.65,
        sail: pick() < 0.7 ? {x: 0.5 - far * between(pick, 0.02, 0.3), size: between(pick, 0.03, 0.055)} : null
      };
    } else if (plan.subject === "foret") {
      // Un sous-bois : des troncs sombres devant une clairière ; la lumière passe entre eux et descend sur le sol.
      plan.terrain = "dunes";
      plan.horizon = between(pick, 0.74, 0.84);
      planet.x = between(pick, 0.3, 0.7);
      planet.y = between(pick, 0.34, 0.52);
      planet.radius = between(pick, 0.2, 0.3);
      plan.clouds = [];
      plan.stars = 0;
      const trunks = [];
      const count = 7 + Math.floor(pick() * 5);
      for (let i = 0; i < count; i++) {
        // Du fond (fins, pâles) vers le premier plan (larges, sombres).
        const near = i / (count - 1);
        trunks.push({x: (i * 0.618 + pick() * 0.5) % 1, near, width: 0.012 + near * near * between(pick, 0.03, 0.065), lean: between(pick, -0.05, 0.05)});
      }
      plan.forest = {trunks, phase: pick() * 20};
    } else {
      // Une ville la nuit, au bord de l’eau : deux rangs de tours, leurs fenêtres allumées et leurs reflets.
      plan.terrain = "mer";
      plan.horizon = between(pick, 0.58, 0.7);
      planet.x = between(pick, 0.3, 0.7);
      planet.y = plan.horizon - 0.02;
      planet.radius = between(pick, 0.12, 0.18);
      plan.stars = Math.max(plan.stars, 30);
      const towers = [];
      for (const row of [0, 1]) {
        let x = -0.04;
        while (x < 1) {
          const width = between(pick, 0.05, 0.12) * (row ? 1.25 : 1);
          towers.push({row, x, width, height: between(pick, 0.07, row ? 0.2 : 0.3), lit: between(pick, 0.25, 0.7), seed: Math.floor(pick() * 1e6)});
          x += width + between(pick, 0, 0.025);
        }
      }
      plan.city = {towers};
    }
  }
  // Plusieurs gabarits par sujet (passe « réel 18 », décision du propriétaire du 25 décembre 2026) : deux marines
  // ou deux villes ne sont plus la même carte postale recolorée. Le choix vient d’une suite de nombres à part :
  // rien d’autre ne change dans un tableau, et les autres sujets gardent leur plan.
  const cast = paintingRandom(paintingSeed(key + "\u0001gabarit"));
  const kind = cast();
  if (plan.marine && kind >= 0.4) {
    if (kind < 0.7) {
      // Une pointe basse : une longue langue de terre, son phare au bout, la voile au large.
      plan.marine.shape = "pointe";
      plan.marine.cape = between(cast, 0.5, 0.62);
      plan.marine.rise = between(cast, 0.04, 0.065);
      plan.marine.lighthouse = true;
    } else {
      // Une falaise : haute, étroite, sans phare ; le soleil bas, plus grand.
      plan.marine.shape = "falaise";
      plan.marine.cape = between(cast, 0.16, 0.22);
      plan.marine.rise = between(cast, 0.2, 0.27);
      plan.marine.lighthouse = false;
      planet.radius *= 1.25;
    }
  } else if (plan.forest && kind >= 0.4) {
    // (29 décembre 2026, critique n° 9 : le sous-bois sortait identique.)
    const trunks = plan.forest.trunks;
    if (kind < 0.7) {
      // Une clairière : les troncs s’écartent, la lumière tient le milieu.
      plan.forest.shape = "clairiere";
      for (const trunk of trunks) trunk.x = trunk.x < 0.5 ? trunk.x * 0.6 : 1 - (1 - trunk.x) * 0.6;
    } else {
      // Un taillis : beaucoup de fûts minces, qui penchent davantage.
      plan.forest.shape = "taillis";
      for (const trunk of trunks) {
        trunk.width *= 0.6;
        trunk.lean *= 2;
      }
      for (let i = 0; i < 7; i++) trunks.unshift({x: cast(), near: 0.1 + cast() * 0.35, width: between(cast, 0.008, 0.016), lean: between(cast, -0.09, 0.09)});
    }
  } else if (plan.city && kind >= 0.4) {
    const towers = plan.city.towers;
    if (kind < 0.7) {
      // Deux rives : la ville s’ouvre sur un chenal, là où l’astre se reflète.
      plan.city.shape = "rives";
      const half = between(cast, 0.11, 0.16);
      plan.city.towers = towers.filter(tower => tower.x + tower.width < planet.x - half || tower.x > planet.x + half);
    } else {
      // Une vieille ville : des toits bas, et un campanile qui les domine.
      plan.city.shape = "campanile";
      for (const tower of towers) tower.height *= tower.row ? 0.5 : 0.42;
      const side = planet.x < 0.5 ? 1 : -1;
      towers.push({row: 0, x: 0.5 + side * between(cast, 0.12, 0.26), width: between(cast, 0.034, 0.044), height: between(cast, 0.3, 0.36), lit: 0.12, seed: 3 * Math.floor(cast() * 3e5)});
    }
  }
  return plan;
}

/* ---------- La fiche d’un tableau : de quoi en parler ---------- */
const SUBJECT_WORDS = {astre: "un astre", jumeaux: "deux astres", croissant: "un croissant", comete: "une comète", aurore: "une aurore", marine: "une marine", foret: "un sous-bois", ville: "une ville la nuit"};
const TERRAIN_WORDS = {mer: "sur la mer", montagnes: "sur les montagnes", dunes: "sur les dunes", nuages: "sur une mer de nuages"};
const TOUCH_WORDS = {touches: "à petites touches", tourbillons: "en tourbillons", aplats: "en aplats", cerne: "en aplats cernés", lavis: "au lavis"};
const PALETTE_WORDS = {aube: "Aube", saphir: "Saphir", ambre: "Ambre", emeraude: "Émeraude", corail: "Corail", orage: "Orage", or: "Or", lavande: "Lavande", azur: "Azur", braise: "Braise", givre: "Givre", "rose-noir": "Rose noir"};

/**
 * Ce que l’on peut dire d’un tableau : son sujet et son décor (`scene`), sa palette et sa main (`manner`), et sa
 * rareté (`rarity`) — combien de prénoms, en moyenne, pour un tableau de ce sujet et de cette couleur. Les
 * parts sont celles de `PAINTING_SUBJECTS` ; les palettes sont tirées à parts égales.
 */
export function paintingCard(plan) {
  const subject = SUBJECT_WORDS[plan.subject];
  const scene = subject + (plan.bare ? "" : " " + TERRAIN_WORDS[plan.terrain]);
  const manner = `palette ${PALETTE_WORDS[plan.palette.id]}, ${TOUCH_WORDS[plan.touch]}`;
  // Deux prénoms portent toujours deux astres : seule la couleur les distingue.
  const share = plan.duo ? 100 : PAINTING_SUBJECTS.find(([name]) => name === plan.subject)[1];
  const one = Math.round((100 / share) * PAINTING_PALETTES.length);
  return {scene, manner, one, rarity: plan.duo ? `Cette couleur : un couple sur ${one}.` : `${subject[0].toUpperCase()}${subject.slice(1)} de cette couleur : un prénom sur ${one}.`};
}

/* ---------- Couleurs ---------- */
const rgbOf = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const css = (rgb, alpha = 1) => `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
const mixRgb = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/**
 * Unité des astres : la largeur de la toile, sauf sur un format panoramique, où ils se règlent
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

/* ---------- Les trois sujets sans astre : leurs formes, pour l’ébauche et pour le dessin préparatoire ---------- */

/** Le cap d’une marine : son profil, du bord de la toile à sa pointe, puis sa pointe au ras de l’eau. */
function capePoints(plan, w, h) {
  const {side, cape, rise, phase} = plan.marine;
  const hy = plan.horizon * h;
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    // Une falaise : haute au bord, elle descend par ressauts, puis tombe à pic sur la mer.
    const fall = k < 0.8 ? 1 - 0.42 * k : (1 - 0.42 * 0.8) * (1 - (k - 0.8) / 0.2) ** 0.55;
    points.push([side > 0 ? w - k * cape * w : k * cape * w, hy - rise * h * fall * (0.85 + 0.15 * Math.sin(k * 9 + phase))]);
  }
  return points;
}

/** Un tronc du sous-bois : sa place, son pied (les troncs proches descendent plus bas), sa demi-largeur. */
function trunkShape(trunk, w, h, hy) {
  return {x: trunk.x * w, foot: hy + (h - hy) * (0.08 + trunk.near * 0.8), half: (trunk.width * w) / 2, lean: trunk.lean * h};
}

/** Trace le contour d’un tronc : un peu plus large au pied, penché en tête. */
function trunkPath(ctx, shape, h) {
  ctx.beginPath();
  ctx.moveTo(shape.x - shape.half * 0.8 + shape.lean, -h * 0.02);
  ctx.lineTo(shape.x + shape.half * 0.8 + shape.lean, -h * 0.02);
  ctx.lineTo(shape.x + shape.half * 1.25, shape.foot);
  ctx.lineTo(shape.x - shape.half * 1.25, shape.foot);
  ctx.closePath();
}

/** Les tours d’une ville : chaque rectangle, du haut au quai, et le décrochement de son sommet s’il en a un. */
function towerBoxes(plan, w, h) {
  const hy = plan.horizon * h;
  return plan.city.towers.map(tower => {
    const width = tower.width * w;
    const height = tower.height * h;
    const crown = tower.seed % 3 === 0 ? {x: tower.x * w + width * 0.25, y: hy - height * 1.22, w: width * 0.5, h: height * 0.22} : null;
    return {...tower, x: tower.x * w, y: hy - height, w: width, h: height, crown};
  });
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
  const land = palette.land.map(rgbOf);
  const water = rgbOf(palette.water);
  const bare = Boolean(plan.bare);
  // Deux prénoms : les deux astres, que ni lune ni nuage ne doit cacher.
  const discs = plan.duo
    ? [[px, py, pr], [px + Math.cos(plan.twin.angle) * pr * plan.twin.gap, py + Math.sin(plan.twin.angle) * pr * plan.twin.gap, pr * plan.twin.scale]]
    : [];

  // Ciel : du zénith à l’horizon, puis la lueur autour de l’astre et sur l’horizon.
  const sweep = ctx.createLinearGradient(0, 0, 0, hy);
  if (plan.forest) {
    // Sous-bois : l’ombre des feuillages en haut, la clarté de la clairière entre les troncs.
    sweep.addColorStop(0, css(lift(mixRgb(land[2], sky[0], 0.45), 0.12, sky[1])));
    sweep.addColorStop(0.42, css(mixRgb(sky[1], glow, 0.35)));
    sweep.addColorStop(1, css(mixRgb(sky[2], glow, 0.6)));
  } else {
    sweep.addColorStop(0, css(sky[0]));
    sweep.addColorStop(0.55, css(sky[1]));
    sweep.addColorStop(1, css(sky[2]));
  }
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, w, h);
  // Sur un ciel clair, un astre clair se perdrait : le ciel se creuse autour de lui, et sa lueur se fait discrète.
  const behind = mixRgb(sky[0], sky[2], Math.max(0, Math.min(1, py / Math.max(1, hy))));
  const lost = !bare && luma(rgbOf(palette.body[0])) - luma(behind) < 0.3;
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
    // Des voiles continus : beaucoup de bandes fines, dont la clarté change lentement — pas des barres.
    const strips = 140;
    for (let band = 0; band < plan.aurora.curtains; band++) {
      for (let i = 0; i < strips; i++) {
        const k = i / strips;
        const foot = hy * (0.4 + band * 0.12 + 0.07 * Math.sin(k * (5 + band * 1.7) + plan.aurora.phase + band * 2.1));
        const top = foot - hy * (0.3 + 0.12 * Math.sin(k * 9 + band + plan.aurora.phase * 2));
        // Des rayons : la clarté varie d’une bande à l’autre, comme les plis d’un rideau.
        const ray = 0.78 + 0.22 * Math.sin(k * 19 + band * 5 + plan.aurora.phase * 3) * Math.sin(k * 7.3 + band);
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
  // Sans astre : rien n’est peint dans le disque (il ne marque que la place de la lumière).
  if (bare) {
    ctx.beginPath();
    ctx.rect(0, 0, 0, 0);
    ctx.clip();
  }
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
  // Marine : un cap lointain, pâle, puis le cap proche, son phare et une voile sur l’eau.
  if (plan.marine) {
    const {side} = plan.marine;
    const unit = paintingUnit(w, h);
    const points = capePoints(plan, w, h);
    const edge = side > 0 ? w : 0;
    const tip = points[points.length - 1];
    // Le cap lointain, de l’autre côté : une ligne basse, presque de la couleur du ciel.
    ctx.fillStyle = css(mixRgb(land[0], sky[2], 0.55));
    ctx.beginPath();
    ctx.moveTo(w - edge, hy);
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      ctx.lineTo(side > 0 ? k * w * 0.34 : w - k * w * 0.34, hy - h * 0.035 * (1 - k) * (0.7 + 0.3 * Math.sin(k * 11 + plan.marine.phase)));
    }
    ctx.lineTo(side > 0 ? w * 0.34 : w * 0.66, hy);
    ctx.closePath();
    ctx.fill();
    // Le cap proche : sa crête prend la lueur du couchant, son flanc reste dans l’ombre ; la grève descend
    // jusqu’au bas de la toile.
    const rock = lift(mixRgb(land[1], land[2], 0.5), 0.2, sky[1]);
    const flank = ctx.createLinearGradient(0, hy - plan.marine.rise * h, 0, h);
    flank.addColorStop(0, css(mixRgb(lift(land[0], 0.34, sky[2]), glow, 0.32)));
    flank.addColorStop(0.22, css(rock));
    flank.addColorStop(1, css(lift(land[2], 0.14, sky[1])));
    ctx.fillStyle = flank;
    ctx.beginPath();
    ctx.moveTo(edge, h);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(tip[0], hy);
    ctx.quadraticCurveTo(tip[0] + side * w * 0.05, hy + (h - hy) * 0.45, edge - side * plan.marine.cape * w * 0.5, h);
    ctx.closePath();
    ctx.fill();
    // L’écume au pied de la falaise se pose à la fin, en touches inégales (voir `finish`).
    if (plan.marine.lighthouse) {
      const [lx0, ly0] = points[14];
      const tall = unit * 0.11;
      const half = unit * 0.011;
      // Le fût, clair du côté du couchant.
      ctx.fillStyle = css(mixRgb(lit, glow, 0.4));
      ctx.beginPath();
      ctx.moveTo(lx0 - half * 1.5, ly0 + h * 0.004);
      ctx.lineTo(lx0 - half, ly0 - tall);
      ctx.lineTo(lx0 + half, ly0 - tall);
      ctx.lineTo(lx0 + half * 1.5, ly0 + h * 0.004);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(mixRgb(shade, land[2], 0.5), 0.75);
      ctx.fillRect(side > 0 ? lx0 : lx0 - half * 1.5, ly0 - tall, half * 1.5, tall);
      // La lanterne et son feu.
      const fire = ctx.createRadialGradient(lx0, ly0 - tall * 1.08, 0, lx0, ly0 - tall * 1.08, unit * 0.06);
      fire.addColorStop(0, css([255, 250, 228], 0.95));
      fire.addColorStop(0.3, css(rgbOf(palette.accent), 0.6));
      fire.addColorStop(1, css(rgbOf(palette.accent), 0));
      ctx.fillStyle = fire;
      ctx.fillRect(lx0 - unit * 0.06, ly0 - tall * 1.08 - unit * 0.06, unit * 0.12, unit * 0.12);
    }
    if (plan.marine.sail) {
      const sx = plan.marine.sail.x * w;
      const sy = hy + (h - hy) * 0.1;
      const size = plan.marine.sail.size * unit;
      // Une coque sombre, une voile qui prend la lumière, son reflet.
      ctx.fillStyle = css(lift(land[2], 0.16, sky[1]));
      ctx.fillRect(sx - size * 0.9, sy - size * 0.16, size * 1.8, size * 0.24);
      ctx.fillStyle = css(mixRgb(lit, glow, 0.5));
      ctx.beginPath();
      ctx.moveTo(sx, sy - size * 2.2);
      ctx.lineTo(sx + side * -size * 1.0, sy - size * 0.22);
      ctx.lineTo(sx, sy - size * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(mixRgb(lit, sky[2], 0.5), 0.8);
      ctx.beginPath();
      ctx.moveTo(sx + size * 0.08, sy - size * 1.9);
      ctx.lineTo(sx + side * size * 0.7, sy - size * 0.22);
      ctx.lineTo(sx + size * 0.08, sy - size * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(mixRgb(lit, glow, 0.5), 0.3);
      ctx.fillRect(sx - size * 0.5, sy + size * 0.1, size, size * 1.4);
    }
  }
  // Sous-bois : la clarté tombe entre les troncs ; ceux du fond sont fins et pâles, ceux du premier plan larges
  // et sombres, éclairés sur leur bord tourné vers la clairière.
  if (plan.forest) {
    // La clarté de la clairière descend vers le sol : une nappe douce, étirée en hauteur, sans bord net.
    ctx.save();
    ctx.translate(px, py + (h - py) * 0.42);
    ctx.scale(0.55, 1.7);
    const fall = ctx.createRadialGradient(0, 0, 0, 0, 0, pr * 1.7);
    fall.addColorStop(0, css(glow, 0.3));
    fall.addColorStop(1, css(glow, 0));
    ctx.fillStyle = fall;
    ctx.fillRect(-pr * 1.7, -pr * 1.7, pr * 3.4, pr * 3.4);
    ctx.restore();
    for (const trunk of plan.forest.trunks) {
      const shape = trunkShape(trunk, w, h, hy);
      const far = 1 - trunk.near;
      const bark = lift(mixRgb(land[2], mixRgb(sky[1], glow, 0.3), far * 0.62), 0.1 + far * 0.2, sky[1]);
      trunkPath(ctx, shape, h);
      ctx.fillStyle = css(bark);
      ctx.fill();
      // Le bord tourné vers la lumière.
      const toward = px > shape.x ? 1 : -1;
      ctx.fillStyle = css(mixRgb(bark, glow, 0.5), 0.35 + trunk.near * 0.3);
      ctx.beginPath();
      ctx.moveTo(shape.x + toward * shape.half * 0.8 + shape.lean, -h * 0.02);
      ctx.lineTo(shape.x + toward * shape.half * 0.45 + shape.lean, -h * 0.02);
      ctx.lineTo(shape.x + toward * shape.half * 0.8, shape.foot);
      ctx.lineTo(shape.x + toward * shape.half * 1.25, shape.foot);
      ctx.closePath();
      ctx.fill();
      // Son ombre couchée sur le sol, à l’opposé de la clairière.
      if (trunk.near > 0.35) {
        ctx.fillStyle = css(lift(land[2], 0.1, sky[1]), 0.34);
        ctx.beginPath();
        ctx.moveTo(shape.x - shape.half * 1.25, shape.foot);
        ctx.lineTo(shape.x + shape.half * 1.25, shape.foot);
        ctx.lineTo(shape.x + (shape.x - px) * 0.9 + shape.half * 3, h);
        ctx.lineTo(shape.x + (shape.x - px) * 0.9 - shape.half * 3, h);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Les feuillages : des masses sombres en haut de la toile, qui laissent des trouées.
    const leaf = lift(mixRgb(land[2], sky[0], 0.4), 0.1, sky[1]);
    for (let i = 0; i < 9; i++) {
      const cx = ((i + 0.5) / 9) * w + Math.sin(plan.forest.phase + i * 2.3) * w * 0.05;
      const cy = h * (0.02 + 0.06 * Math.abs(Math.sin(plan.forest.phase * 1.7 + i * 1.3)));
      const r = w * (0.11 + 0.05 * Math.sin(i * 1.9 + plan.forest.phase));
      const mass = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      mass.addColorStop(0, css(leaf, 0.9));
      mass.addColorStop(1, css(leaf, 0));
      ctx.fillStyle = mass;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ville la nuit : un rang de tours lointaines dans la brume, un rang proche à contre-jour, le quai, les reflets.
  if (plan.city) {
    const boxes = towerBoxes(plan, w, h);
    const haze = mixRgb(lift(land[0], 0.26, sky[1]), sky[2], 0.42);
    const dark = lift(mixRgb(land[2], sky[0], 0.3), 0.1, sky[1]);
    for (const row of [1, 0]) {
      for (const box of boxes) {
        if (box.row !== row) continue;
        const wall = ctx.createLinearGradient(0, box.y, 0, hy);
        wall.addColorStop(0, css(row ? haze : dark));
        // Le pied des tours prend la lumière de la rue.
        wall.addColorStop(1, css(mixRgb(row ? haze : dark, glow, row ? 0.3 : 0.2)));
        ctx.fillStyle = wall;
        ctx.fillRect(box.x, box.y, box.w, box.h + 1);
        if (box.crown) ctx.fillRect(box.crown.x, box.crown.y, box.crown.w, box.crown.h + 1);
      }
    }
    // Le quai, et le reflet sombre des tours dans l’eau.
    ctx.fillStyle = css(dark, 0.9);
    ctx.fillRect(0, hy - h * 0.004, w, h * 0.012);
    const mirror = ctx.createLinearGradient(0, hy, 0, hy + (h - hy) * 0.7);
    mirror.addColorStop(0, css(dark, 0.55));
    mirror.addColorStop(1, css(dark, 0));
    ctx.fillStyle = mirror;
    for (const box of boxes) if (!box.row) ctx.fillRect(box.x, hy, box.w, Math.min(h - hy, box.h * 0.9));
  }
}

/* ---------- Les touches ---------- */


/* ---------- Le mot dans les étoiles ---------- */

/**
 * Les lettres en constellations : chaque lettre est une suite de traits sur une grille de 5 sur 7 (x de 0 à 4,
 * y de 0 à 6, du haut vers le bas). Deux chiffres par étoile, une virgule entre deux traits.
 */
const STAR_LETTERS = {
  A: "062046,1434", B: "000636453303,33413000", C: "412002042645", D: "00062644422000", E: "40000646,0333", F: "400006,0333",
  G: "4120020426454323", H: "0006,4046,0343", I: "1030,2026,1636", J: "104045261605", K: "0006,400346", L: "000646", M: "0600234046",
  N: "06004640", O: "20424426040220", P: "06003041423303", Q: "20424426040220,2446", R: "06003041423303,2346", S: "412002442605",
  T: "0040,2026", U: "0004264440", V: "002640", W: "0016233640", X: "0046,4006", Y: "002340,2326", Z: "00400646", "&": "46112031051644",
  0: "20424426040220", 1: "112026,1636", 2: "0120410646", 3: "004023452605", 4: "36300444", 5: "40000323452605", 6: "30030526454303",
  7: "004016", 8: "2041230120,2345260523", 9: "16434120010343"
};
const STAR_PLAIN = {œ: "oe", æ: "ae", ß: "ss", ø: "o", ł: "l", đ: "d", ð: "d", þ: "th", ı: "i"};

/**
 * Ce que le ciel du tableau écrit en étoiles : le mot, en capitales sans accents. Vide si une lettre ne peut pas
 * s’écrire ainsi (un autre alphabet) : on n’écrit jamais un mot à moitié.
 */
export function paintingStars(word) {
  const text = paintingKey(word).replace(/[œæßøłđðþı]/g, letter => STAR_PLAIN[letter]).toUpperCase();
  return /^[A-Z0-9& ]+$/.test(text) ? text : "";
}

/**
 * Les accents : une ou deux étoiles de plus au-dessus de la lettre (sous elle pour la cédille), sur la même grille
 * (y négatif : au-dessus de la lettre). Clés : les signes combinants d’Unicode.
 */
const STAR_MARKS = {
  "\u0301": [[[2, -0.9], [3.1, -1.9]]],
  "\u0300": [[[0.9, -1.9], [2, -0.9]]],
  "\u0302": [[[0.9, -0.9], [2, -1.9], [3.1, -0.9]]],
  "\u0303": [[[0.8, -1.1], [2, -1.7], [3.2, -1.1]]],
  "\u0308": [[[1, -1.3]], [[3, -1.3]]],
  "\u0327": [[[2.2, 6.5], [1.7, 7.5]]]
};

/**
 * Le mot tel que les étoiles l’écrivent : en capitales, dans l’ordre où le visiteur l’a écrit (« Tom & Léa »
 * reste « TOM & LÉA », même si le tableau est celui de « Léa & Tom »), avec ses accents. Vide si le mot ne peut
 * pas s’écrire en étoiles.
 */
export function starText(word) {
  const plain = paintingStars(word);
  if (!plain) return "";
  const glyphs = part => [...part.normalize("NFD").replace(/[œæßøłđðþı]/gi, letter => STAR_PLAIN[letter.toLowerCase()]).toUpperCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim()]
    .map((sign, index, all) => {
      if (/\p{M}/u.test(sign)) return "";
      const mark = all[index + 1];
      const whole = mark && STAR_MARKS[mark] ? (sign + mark).normalize("NFC") : sign;
      return whole.length === 1 ? whole : sign;
    })
    .join("");
  const parts = String(word ?? "").slice(0, PAINTING_NAME_MAX * 2).split(/\s*(?:&|\+|\s(?:et|and)\s)\s*/iu).map(glyphs).filter(Boolean);
  const bare = text => text.normalize("NFD").replace(/\p{M}/gu, "");
  // Deux prénoms : dans l’ordre écrit ; sinon le mot entier. S’il ne se ramène pas à la clé du tableau (un mot
  // trop long, coupé), c’est la clé qui s’écrit.
  const shown = parts.length === 2 && plain.includes(" & ") ? parts.join(" & ") : glyphs(String(word ?? "").slice(0, PAINTING_NAME_MAX * 2));
  const same = parts.length === 2 && plain.includes(" & ") ? [...parts].map(bare).sort().join(" & ") : bare(shown);
  return same === plain ? shown : plain;
}

/** Largeur d’une suite de lettres, en hauteurs de lettre : quatre cases par lettre, trois entre deux. */
const starSpan = text => (text.length * 7 - 3) / 6;

/**
 * Où s’écrit le mot : une liste de lignes `{text, x, y, size, pale}` (coin haut gauche, hauteur des lettres, et
 * si le ciel y est clair), dans le ciel, à côté des astres. `panes` : les toiles d’un mur en plusieurs toiles
 * (parts de l’image) ; le mot s’y répartit, sans qu’une lettre soit coupée. `lightAt(x, y)` : la clarté du ciel
 * en un point, de 0 à 1 (sans elle, le ciel est tenu pour sombre). `share(text, panes, mesures)` : la règle de
 * répartition d’un mur, fournie par la galerie (`galleryBespokeShares`).
 */
export function starLines(plan, width, height, panes = [[0, 0, 1, 1]], lightAt = () => 0, share = null, shown = "") {
  const text = (shown && starText(shown)) || paintingStars(plan.word);
  if (!text) return [];
  const unit = paintingUnit(width, height);
  const tall = unit * 0.07;
  const sky = plan.horizon * height;
  const at = planetAt(plan, width, height);
  const bodies = plan.bare ? [] : [[at.px, at.py, at.pr * 1.14]];
  if (plan.twin) bodies.push([at.px + Math.cos(plan.twin.angle) * at.pr * plan.twin.gap, at.py + Math.sin(plan.twin.angle) * at.pr * plan.twin.gap, at.pr * plan.twin.scale * 1.14]);
  // Ce que chaque toile reçoit. Sur une seule toile, un mot long s’écrit sur deux lignes, coupé à l’espace le
  // plus proche du milieu.
  let shares;
  if (panes.length === 1) {
    shares = [[text]];
    if (text.length > 11 && text.includes(" ")) {
      let cut = -1;
      for (let i = 0; i < text.length; i++) if (text[i] === " " && (cut < 0 || Math.abs(i - text.length / 2) < Math.abs(cut - text.length / 2))) cut = i;
      shares = [[text.slice(0, cut), text.slice(cut + 1)]];
    }
  } else {
    // Sur un mur, c’est la galerie qui dit quelles lettres vont à quelle toile (`share`) ; sans elle, le mot
    // s’écrit sur la première.
    const drop = index => Math.min(sky - unit * 0.05, (panes[index][1] + panes[index][3]) * height) - (panes[index][1] * height + unit * 0.06);
    shares = share ? share(text, panes, {width, unit, tall, span: starSpan, planetX: plan.planet.x, drop}) : panes.map((pane, index) => (index ? [] : [text]));
  }
  // Pour chaque toile : le mot s’écrit en haut du ciel, à sa pleine taille. À côté de l’astre s’il y tient sans
  // rapetisser ; sinon en travers, devant lui — jamais en petit dans un coin, jamais plus bas que le premier
  // tiers du ciel.
  const lines = [];
  panes.forEach(([fx, fy, fw, fh], index) => {
    const rows = shares[index];
    if (!rows.length) return;
    const widest = Math.max(...rows.map(starSpan));
    const edge = Math.min(unit * 0.05, fw * width * 0.09);
    const left = fx * width + edge;
    const right = (fx + fw) * width - edge;
    const top = fy * height + unit * 0.06;
    // La taille que le mot aurait seul sur sa toile : c’est celle qu’il garde. Écrit de haut en bas (une lettre
    // par ligne, sur un mur), il tient dans le ciel de sa toile.
    const need = Math.min(tall, (right - left) / widest, (Math.min(sky - unit * 0.05, (fy + fh) * height) - top) / (rows.length * 1.6 - 0.6));
    const block = need * (rows.length * 1.6 - 0.6);
    const floor = Math.min(sky - unit * 0.05, (fy + fh) * height) - block;
    const low = Math.min(floor, top + (sky - top) * 0.3);
    let best = null;
    for (let k = 0; k < 24; k++) {
      const y = top + k * unit * 0.04;
      if (k && y > low) break;
      let free = [[left, right]];
      for (const [cx, cy, radius] of bodies) {
        const dy = cy < y ? y - cy : cy > y + block ? cy - y - block : 0;
        if (dy >= radius) continue;
        const dx = Math.sqrt(radius * radius - dy * dy);
        free = free.flatMap(([a, b]) => [[a, Math.min(b, cx - dx)], [Math.max(a, cx + dx), b]]).filter(([a, b]) => b > a);
      }
      const [a, b] = free.reduce((wide, part) => (part[1] - part[0] > wide[1] - wide[0] ? part : wide), [0, 0]);
      if ((b - a) / widest < need * 0.999) continue;
      let light = 0;
      for (let n = 0; n < 5; n++) light += lightAt((a + b) / 2 + need * widest * (n - 2) / 5, y + block / 2) / 5;
      // Un ciel sombre d’abord (les étoiles y brillent), le plus haut possible.
      const score = (light > 0.52 ? 0.55 : 1) * (1 - 0.3 * (y - top) / Math.max(1, low - top));
      if (!best || score > best.score) best = {x0: a, x1: b, y, score};
    }
    // Aucune place à côté de l’astre : tout en haut, en travers. On n’écrit jamais un mot à moitié.
    if (!best) best = {x0: left, x1: right, y: top};
    rows.forEach((row, line) => lines.push({text: row, slot: best, line, need}));
  });
  // Une seule taille de lettre pour tout le mot.
  const size = Math.min(...lines.map(line => line.need));
  return lines.map(({text: part, slot, line}) => {
    const x = (slot.x0 + slot.x1) / 2 - starSpan(part) * size / 2;
    const y = slot.y + line * size * 1.6;
    // L’encre se choisit lettre par lettre : claire sur un ciel sombre, sombre sur un ciel clair ou sur un astre.
    const lights = [...part].map((letter, at) => lightAt(x + (at * 7 + 2) * size / 6, y + size / 2));
    const pales = lights.map(light => light > 0.52);
    // (Le ciel est dit pâle à la moyenne de sa clarté sous le mot, et non plus à la majorité des lettres : un
    // ciel moyen, où des étoiles ne brillaient pas, reçoit lui aussi son glacis de nuit.)
    return {text: part, x, y, size, pales, lights, pale: lights.reduce((sum, light) => sum + light, 0) / Math.max(1, lights.length) > 0.4};
  });
}

/** Passes de touches : largeur et longueur en parts de la largeur de toile, et combien la toile en est couverte. */
const LAYERS = [
  {width: 0.052, length: 0.16, cover: 1.5, edge: 120, bristles: true},
  {width: 0.024, length: 0.1, cover: 1.5, edge: 62, bristles: true},
  {width: 0.012, length: 0.058, cover: 1.3, edge: 42, bristles: false},
  {width: 0.006, length: 0.032, cover: 0.8, edge: 28, bristles: false}
];

/** Longueur des touches selon la main : courtes, moyennes, longues et plates. */
const TOUCH_REACH = {touches: 0.7, tourbillons: 1, aplats: 1.5, cerne: 1.4, lavis: 1.6};

/** Part du temps de la séance que prend chaque passe, de la plus large à la plus fine. */
const PASS_TIME = [0.36, 0.3, 0.2, 0.14];

/**
 * Prépare un tableau sur le contexte `ctx` (toile de `width` × `height` points). `makeCanvas(w, h)` fournit
 * une toile de travail. Renvoie le plan, le nombre de touches, et `step(n)` qui en pose `n` de plus (vrai
 * quand le tableau est fini) : on peut ainsi peindre sous les yeux du visiteur, ou d’un seul coup.
 */
export function createPainting(ctx, word, {width, height, makeCanvas, signature = "", live = true, panes, share}) {
  const plan = paintingPlan(word);
  const random = paintingRandom(plan.seed ^ 0x9e3779b9);
  // L’ébauche est au tiers de la toile (au quart, les bords des astres se lisaient en marches d’escalier).
  const sw = Math.max(48, Math.round(width / 3));
  const sh = Math.max(48, Math.round(height / 3));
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
    if (plan.bare) {
      // Sans astre : le fusain trace le cap, les troncs ou la ligne des toits.
      ctx.beginPath();
      if (plan.marine) {
        capePoints(plan, width, height).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      } else if (plan.forest) {
        for (const trunk of plan.forest.trunks) {
          const shape = trunkShape(trunk, width, height, plan.horizon * height);
          ctx.moveTo(shape.x + shape.lean, 0);
          ctx.lineTo(shape.x, shape.foot);
        }
      } else {
        for (const box of towerBoxes(plan, width, height)) {
          if (box.row) continue;
          ctx.moveTo(box.x, plan.horizon * height);
          ctx.lineTo(box.x, box.y);
          ctx.lineTo(box.x + box.w, box.y);
          ctx.lineTo(box.x + box.w, plan.horizon * height);
        }
      }
      ctx.stroke();
      ctx.restore();
      return;
    }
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
    if (part >= 1 && plan.touch === "lavis") {
      // Lavis : le papier et le trait de fusain restent visibles sous la couleur.
      primed();
      ctx.globalAlpha = 0.72;
      ctx.drawImage(sketch, 0, 0, width, height);
      ctx.globalAlpha = 1;
    } else if (part >= 1) {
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
    // Sans astre, rien ne tourne : le ciel d’une marine s’étire, les troncs et les tours montent droit.
    if (plan.forest) return Math.PI / 2 + drift * 0.16;
    if (plan.city) return y > hy - height * 0.34 ? Math.PI / 2 + drift * 0.08 : drift * 0.35;
    if (plan.marine) return drift * 0.3;
    // Une aurore tombe en rideaux : ses touches descendent.
    if (plan.aurora && y < hy * 0.72) return Math.PI / 2 + drift * 0.3;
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
    const reach = layer.length * width * TOUCH_REACH[plan.touch];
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

  /** Le feu du phare d’une marine (centre et rayon de sa lueur), que le cerne laisse en paix. */
  const beacon = plan.marine && plan.marine.lighthouse
    ? (([fx, foot]) => [fx, foot - paintingUnit(width, height) * 0.119, paintingUnit(width, height) * 0.075])(capePoints(plan, width, height)[14])
    : null;
  /**
   * Le cerne des aplats : un trait d’encre qui suit le bord d’une forme, d’un seul geste. Il part d’un point posé
   * sur un bord, le remonte et le descend tant que le bord tient (en se recalant dessus à chaque pas), puis se
   * trace fin, plus plein au milieu, effilé aux deux bouts. Un bord déjà cerné ne l’est pas deux fois.
   */
  const inkCell = Math.max(3, width * 0.016);
  const inkCols = Math.ceil(width / inkCell);
  const inked = new Uint8Array(inkCols * Math.ceil(height / inkCell));
  const inkAt = (x, y) => Math.floor(y / inkCell) * inkCols + Math.floor(x / inkCell);
  function contour(item, brush) {
    const reach = Math.max(2, width * 0.01);
    // La pente de couleur en un point : sa direction, sa force, et la clarté du côté le plus clair.
    const edge = (x, y) => {
      const right = colorAt(x + reach, y);
      const left = colorAt(x - reach, y);
      const below = colorAt(x, y + reach);
      const above = colorAt(x, y - reach);
      let gx = 0;
      let gy = 0;
      for (let k = 0; k < 3; k++) {
        const dx = right[k] - left[k];
        const dy = below[k] - above[k];
        if (dx * dx + dy * dy > gx * gx + gy * gy) {
          gx = dx;
          gy = dy;
        }
      }
      return [gx, gy, Math.hypot(gx, gy), Math.max(luma(right), luma(left), luma(below), luma(above))];
    };
    const inside = (x, y) => x > 1 && y > 1 && x < width - 1 && y < height - 1;
    // Une lueur n’est pas une forme : rien ne cerne le feu d’un phare, une lune, une fenêtre, un éclat.
    // Un horizon non plus : le cerne y laissait des segments noirs isolés (critique n° 8).
    const level = plan.horizon * height;
    const unit = Math.min(width, height);
    const bodies = [[plan.planet.x * width, plan.planet.y * height, plan.planet.radius * unit * (plan.ring ? plan.ring.reach * 1.12 : 1.18), plan.planet.radius * unit * (plan.ring ? 0 : 0.8)], ...plan.moons.map(moon => [moon.x * width, moon.y * height, moon.radius * unit * 1.7, 0])];
    const shape = (x, y, found) => found[2] >= 46 && found[3] < 0.84 && !(beacon && Math.hypot(x - beacon[0], y - beacon[1]) < beacon[2])
      && !(Math.abs(y - level) < height * 0.022 && Math.abs(found[0]) < Math.abs(found[1]) * 0.6)
      // Ni un relief (crêtes, dunes, vagues) : le cerne reste aux formes fermées — astre, anneau, cap, tours, troncs.
      && !(y > level - height * 0.05 && !plan.marine && !plan.city && !plan.forest)
      // (29 décembre 2026, critique n° 9 : des griffures restaient sur des crêtes hautes et des bords de nuages.
      // Hors marine, ville et sous-bois, le cerne ne suit plus que les astres : la planète, son anneau, ses lunes.)
      && (Boolean(plan.marine || plan.city || plan.forest) || bodies.some(body => {
        const far = Math.hypot(x - body[0], y - body[1]);
        return far < body[2] && far > body[3];
      }));
    let found = edge(item.x, item.y);
    if (!inside(item.x, item.y) || !shape(item.x, item.y, found) || inked[inkAt(item.x, item.y)]) return;
    const walk = turn => {
      const points = [];
      let x = item.x;
      let y = item.y;
      let here = found;
      for (let i = 0; i < 70; i++) {
        x += (-here[1] / here[2]) * reach * turn;
        y += (here[0] / here[2]) * reach * turn;
        if (!inside(x, y)) break;
        let next = edge(x, y);
        // Le trait se recale sur le bord : un demi-pas de part et d’autre, il garde l’endroit où la pente est la plus forte.
        for (const side of [-0.5, 0.5]) {
          const sx = x + (here[0] / here[2]) * reach * side;
          const sy = y + (here[1] / here[2]) * reach * side;
          const beside = inside(sx, sy) ? edge(sx, sy) : null;
          if (beside && beside[2] > next[2]) {
            x = sx;
            y = sy;
            next = beside;
          }
        }
        if (!shape(x, y, next) || inked[inkAt(x, y)]) break;
        // Le bord tourne trop court (un angle, une autre forme) : le geste s’arrête là.
        if (next[0] * here[0] + next[1] * here[1] < 0.2 * next[2] * here[2]) break;
        points.push([x, y]);
        here = next;
      }
      return points;
    };
    const points = [...walk(-1).reverse(), [item.x, item.y], ...walk(1)];
    if (points.length < 7) return;
    for (const [qx, qy] of points) inked[inkAt(qx, qy)] = 1;
    coatCtx.strokeStyle = css(mixRgb(colorAt(item.x, item.y), [18, 20, 44], 0.86), 0.8);
    const full = brush * (0.5 + item.tone * 0.45);
    const last = points.length - 1;
    const mid = i => [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2];
    for (let i = 1; i < last; i++) {
      const [ax, ay] = mid(i - 1);
      const [bx, by] = mid(i);
      coatCtx.lineWidth = Math.max(0.6, full * (0.28 + 0.72 * Math.sin(Math.PI * i / last) ** 0.7));
      coatCtx.beginPath();
      coatCtx.moveTo(ax, ay);
      coatCtx.quadraticCurveTo(points[i][0], points[i][1], bx, by);
      coatCtx.stroke();
    }
  }

  function stroke(item) {
    const layer = LAYERS[item.layer];
    const brush = layer.width * width;
    if (plan.touch === "cerne" && item.layer === 3) {
      contour(item, brush);
      return;
    }
    const base = colorAt(item.x, item.y);
    // La dernière passe ne revient que sur les contours : là où la couleur change.
    if (item.layer === 3) {
      const near = colorAt(item.x + brush * 3, item.y + brush * 2);
      if (Math.abs(near[0] - base[0]) + Math.abs(near[1] - base[1]) + Math.abs(near[2] - base[2]) < 26) return;
    }
    const reach = layer.length * width * TOUCH_REACH[plan.touch];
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
    let color = [clamp8(base[0] * light + warm), clamp8(base[1] * light), clamp8(base[2] * light - warm)];
    let alpha = 0.9;
    let wide = brush;
    let bristles = layer.bristles;
    let rim = false;
    if (plan.touch === "cerne") {
      // Aplats cernés : peu de tons, posés à plat ; la dernière passe cerne les formes d’un trait sombre.
      bristles = false;
      const flat = 0.95 + item.tone * 0.1;
      color = base.map(value => clamp8(Math.round((value * flat) / 36) * 36));
    } else if (plan.touch === "lavis") {
      // Lavis : une couleur claire et transparente, en larges plages ; la passe fine pose quelques accents.
      bristles = false;
      const paper = rgbOf(PAINTING_GROUND);
      const grey = luma(color) * 255;
      color = color.map(value => clamp8(grey + (value - grey) * (item.layer === 3 ? 1.5 : 1.32)));
      color = mixRgb(color, paper, item.layer === 3 ? 0.02 : 0.06);
      alpha = item.layer === 3 ? 0.62 : 0.44;
      wide = brush * (item.layer === 3 ? 1 : 1.5);
      rim = item.layer < 2;
    }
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
    draw(0, wide, css(color, alpha));
    // Lavis : le pigment se dépose au bord de la plage d’eau, un filet plus dense d’un côté.
    if (rim) draw(wide * 0.46, wide * 0.1, css([color[0] * 0.78, color[1] * 0.78, color[2] * 0.8], 0.3));
    if (bristles) {
      // Les poils du pinceau : deux filets, un plus clair, un plus sombre, dans la touche.
      draw(brush * 0.24, brush * 0.22, css([clamp8(color[0] * 1.14 + 8), clamp8(color[1] * 1.14 + 8), clamp8(color[2] * 1.14 + 6)], 0.5));
      draw(-brush * 0.26, brush * 0.2, css([color[0] * 0.84, color[1] * 0.84, color[2] * 0.86], 0.45));
    }
  }

  /** Les étoiles du mot, une fois le tableau fini : `[x, y, taille]`. Un film peut les faire s’allumer. */
  const sparks = [];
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
    // Le mot s’écrit dans le ciel : une constellation par lettre, ses étoiles reliées d’un trait fin. Sa suite
    // de nombres est à part : le reste du tableau n’en dépend pas.
    const twinkle = paintingRandom(paintingSeed(plan.word + "\u0001etoiles"));
    // La clarté du ciel se lit sur une ébauche de référence, toujours de la même taille : le mot s’écrit au même
    // endroit, à la même taille et de la même encre sur la page, l’affiche, le film et le mur. Au lavis, le
    // papier reste visible sous la couleur et l’éclaircit.
    const rh = 96;
    const rw = Math.max(24, Math.round(rh * width / height));
    const refCtx = makeCanvas(rw, rh).getContext("2d", {willReadFrequently: true});
    paintingSketch(refCtx, plan, rw, rh);
    const ref = refCtx.getImageData(0, 0, rw, rh).data;
    const lightAt = (x, y) => {
      const at = (Math.max(0, Math.min(rh - 1, Math.floor(y / height * rh))) * rw + Math.max(0, Math.min(rw - 1, Math.floor(x / width * rw)))) * 4;
      const light = luma([ref[at], ref[at + 1], ref[at + 2]]);
      return plan.touch === "lavis" ? light * 0.55 + 0.36 : light;
    };
    const written = starLines(plan, width, height, panes, lightAt, share, word);
    // Des étoiles ne brillent pas sur un ciel clair : là où le mot s’écrit sur un ciel pâle (un lavis, un
    // couchant), le haut du ciel fonce vers le zénith — un glacis de nuit, plein en haut, fondu sous le mot. Le
    // mot garde ainsi une seule encre, celle des étoiles (critique n° 8).
    const dim = written.filter(line => line.pale);
    if (dim.length) {
      const foot = Math.max(...dim.map(line => line.y + line.size)) + dim[0].size * 4.2;
      const night = ctx.createLinearGradient(0, 0, 0, foot);
      const dusk = mixRgb(rgbOf(plan.palette.sky[0]), [6, 8, 26], 0.62);
      night.addColorStop(0, css(dusk, 0.84));
      night.addColorStop(0.4, css(dusk, 0.7));
      night.addColorStop(0.7, css(dusk, 0.36));
      night.addColorStop(1, css(dusk, 0));
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, width, foot);
    }
    for (const line of written) {
      const cell = line.size / 6;
      // Sur un ciel clair (un lavis, un nuage, un astre), les étoiles se posent à l’encre, de la couleur du
      // ciel le plus profond ; sur un ciel sombre, elles brillent : le mot se lit toujours, lettre par lettre.
      const deep = mixRgb(rgbOf(plan.palette.sky[0]), [0, 0, 0], 0.35);
      const letters = [...line.text].map((letter, index) => {
        const left = line.x + index * cell * 7;
        const [base, mark] = letter.normalize("NFD");
        const traits = (STAR_LETTERS[base] || "").split(",").map(trait => {
          const dots = [];
          for (let i = 0; i + 1 < trait.length; i += 2) dots.push([Number(trait[i]), Number(trait[i + 1])]);
          return dots;
        });
        return {
          // Une seule encre pour tout le mot (critique n° 8 : « GUILL » à l’encre, « AUME » en blanc) : des étoiles.
          pale: false,
          // (Sous le glacis de nuit, le ciel n’est plus clair.)
          light: line.pale ? line.lights[index] * 0.4 : line.lights[index],
          traits: [...traits, ...(STAR_MARKS[mark] || [])].map(trait => trait.map(([gx, gy]) => [left + (gx + (twinkle() - 0.5) * 0.5) * cell, line.y + (gy + (twinkle() - 0.5) * 0.5) * cell]))
        };
      });
      const trace = dots => {
        ctx.beginPath();
        dots.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        if (dots.length === 1) ctx.lineTo(dots[0][0] + 0.01, dots[0][1]);
        ctx.stroke();
      };
      // Sous chaque lettre, un voile qui suit son tracé : un peu de nuit sous les étoiles claires, un peu de
      // clarté sous l’encre. Sur un ciel de demi-teinte (un couchant, un astre), le mot reste lisible.
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // Plus de voile gris sous tout le mot : seulement là où une lettre croise un ciel contraire à son encre
      // (une étoile claire devant un astre, de l’encre devant une ombre), un halo étroit qui suit son tracé —
      // de la nuit sous l’étoile, de la clarté sous l’encre —, d’autant plus fort que le contraste manque.
      for (const [wide, alpha] of [[2.4, 0.22], [1.3, 0.34]]) {
        ctx.lineWidth = cell * wide;
        for (const letter of letters) {
          const lack = Math.min(1, Math.max(0, letter.pale ? (0.62 - letter.light) / 0.3 : (letter.light - 0.3) / 0.3));
          if (!lack) continue;
          ctx.strokeStyle = letter.pale ? css(mixRgb(glow, [255, 255, 255], 0.7), alpha * 0.7 * lack) : css(deep, alpha * lack);
          letter.traits.forEach(trace);
        }
      }
      for (const {pale, traits} of letters) {
        const ink = pale ? deep : mixRgb(glow, [255, 255, 255], 0.6);
        for (const dots of traits) {
          ctx.strokeStyle = css(ink, pale ? 0.62 : 0.46);
          ctx.lineWidth = Math.max(0.8, cell * 0.1);
          trace(dots);
          for (const [x, y] of dots) {
            // Des étoiles de grandeurs inégales : une sur trois brille, avec son halo et ses aigrettes.
            const bright = twinkle() < 0.34;
            const size = Math.max(0.9, cell * (bright ? 0.36 + twinkle() * 0.12 : 0.2 + twinkle() * 0.1) * (pale ? 1.15 : 1));
            sparks.push([x, y, size]);
            if (bright && !pale) {
              ctx.fillStyle = css(ink, 0.16);
              ctx.beginPath();
              ctx.arc(x, y, size * 2.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = css(ink, 0.5);
              ctx.lineWidth = Math.max(0.5, size * 0.3);
              ctx.beginPath();
              ctx.moveTo(x - size * 3, y);
              ctx.lineTo(x + size * 3, y);
              ctx.moveTo(x, y - size * 3);
              ctx.lineTo(x, y + size * 3);
              ctx.stroke();
            }
            ctx.fillStyle = css(ink, pale ? 0.9 : 0.97);
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    // L’astre retrouve son bord du côté éclairé, et les anneaux leur fil brillant : des touches posées l’une après
    // l’autre, de largeur inégale, jamais un trait continu.
    const lit = rgbOf(plan.palette.body[0]);
    ctx.lineCap = "round";
    const dabs = (cx, cy, rx, ry, turn, from, to, count, tone, strength = 1) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(turn);
      for (let i = 0; i < count; i++) {
        // Les touches se recouvrent : le bord reste continu, seule son épaisseur varie.
        const at = from + ((to - from) * (i - random() * 0.25)) / count;
        const span = ((to - from) / count) * (1.05 + random() * 0.5);
        ctx.strokeStyle = css(tone, (0.16 + random() * 0.2) * strength);
        ctx.lineWidth = width * (0.005 + random() * 0.009);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, at, at + span);
        ctx.stroke();
      }
      ctx.restore();
    };
    if (!plan.bare) {
      // Le bord de l’astre est repris à la touche, dans ses propres couleurs : il ne se lit plus en marches
      // d’escalier. Puis un liseré de lumière, discret et inégal, du côté éclairé.
      for (let i = 0; i < 44; i++) {
        const turn = random() * Math.PI * 2;
        const tone = colorAt(px + Math.cos(turn) * pr * 0.84, py + Math.sin(turn) * pr * 0.84);
        ctx.strokeStyle = css(tone, 0.45 + random() * 0.3);
        ctx.lineWidth = width * (0.006 + random() * 0.009);
        ctx.beginPath();
        ctx.arc(px, py, pr * (0.95 + random() * 0.035), turn, turn + 0.16 + random() * 0.24);
        ctx.stroke();
      }
      dabs(px, py, pr * 0.97, pr * 0.97, 0, plan.planet.light - 1.05, plan.planet.light + 1.05, 7, mixRgb(lit, glow, 0.5), 0.55);
    }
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
    // Les lunes.
    for (const moon of plan.moons) {
      const mx = moon.x * width;
      const my = moon.y * height;
      const mr = moon.radius * paintingUnit(width, height);
      if (Math.hypot(mx - px, my - py) < pr * 1.1) continue;
      // Deux prénoms : aucune lune devant le second astre non plus.
      if (plan.duo && Math.hypot(mx - px - Math.cos(plan.twin.angle) * pr * plan.twin.gap, my - py - Math.sin(plan.twin.angle) * pr * plan.twin.gap) < pr * plan.twin.scale + mr * 1.6) continue;
      // Quelques touches rondes posées l’une sur l’autre, la plus claire du côté de la lumière : pas une bille.
      const dim = mixRgb(rgbOf(plan.palette.body[1]), rgbOf(plan.palette.sky[1]), 0.3);
      for (let dab = 0; dab < 4; dab++) {
        ctx.fillStyle = css(mixRgb(dim, lit, dab / 3), 0.5 + dab * 0.1);
        ctx.beginPath();
        ctx.ellipse(mx - mr * 0.13 * dab + (random() - 0.5) * mr * 0.22, my - mr * 0.13 * dab + (random() - 0.5) * mr * 0.22, mr * (1 - dab * 0.2), mr * (0.9 - dab * 0.19), random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Marine : le feu du phare, net, et son faisceau qui passe sur le large.
    if (plan.marine && plan.marine.lighthouse) {
      const unit = paintingUnit(width, height);
      const [fx, foot] = capePoints(plan, width, height)[14];
      const fy = foot - unit * 0.11 * 1.08;
      const away = -plan.marine.side;
      const beam = ctx.createLinearGradient(fx, fy, fx + away * width * 0.5, fy);
      beam.addColorStop(0, css(mixRgb(glow, [255, 255, 255], 0.5), 0.42));
      beam.addColorStop(1, css(glow, 0));
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + away * width * 0.5, fy - height * 0.06);
      ctx.lineTo(fx + away * width * 0.5, fy + height * 0.02);
      ctx.closePath();
      ctx.fill();
      const spark = ctx.createRadialGradient(fx, fy, 0, fx, fy, unit * 0.034);
      spark.addColorStop(0, "rgba(255,253,244,0.96)");
      spark.addColorStop(1, css(glow, 0));
      ctx.fillStyle = spark;
      ctx.beginPath();
      ctx.arc(fx, fy, unit * 0.034, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sous-bois : des points de lumière dans l’air, autour de la clairière.
    if (plan.forest) {
      for (let i = 0; i < 30; i++) {
        const turn = random() * Math.PI * 2;
        const far = pr * (0.25 + random() * 1.7);
        ctx.fillStyle = css(mixRgb(glow, [255, 255, 255], 0.3), 0.2 + random() * 0.4);
        ctx.beginPath();
        ctx.arc(px + Math.cos(turn) * far, py + Math.sin(turn) * far * 0.85, width * (0.002 + random() * 0.0045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Ville : les fenêtres allumées, une touche brève chacune, leurs reflets tremblés et les lampes du quai.
    if (plan.city) {
      const accent = rgbOf(plan.palette.accent);
      for (const box of towerBoxes(plan, width, height)) {
        const lamp = paintingRandom(box.seed);
        const cell = width * (box.row ? 0.011 : 0.014);
        const cols = Math.max(2, Math.floor(box.w / (cell * 1.7)));
        const rows = Math.max(2, Math.floor(box.h / (cell * 2.1)));
        // Des étages inégaux : certains éteints, d’autres presque pleins ; des fenêtres de tailles diverses, un
        // peu de travers, quelques baies plus larges.
        ctx.lineCap = "round";
        for (let row = 0; row < rows; row++) {
          const floor = 0.3 + lamp() * 1.35;
          for (let col = 0; col < cols; col++) {
            if (lamp() > box.lit * (box.row ? 0.6 : 1) * floor) continue;
            const wx = box.x + (box.w / (cols + 0.5)) * (col + 0.75) + (lamp() - 0.5) * cell * 0.5;
            const wy = box.y + (box.h / (rows + 0.6)) * (row + 0.8) + (lamp() - 0.5) * cell * 0.4;
            const tone = mixRgb(glow, accent, lamp() * 0.7);
            const tall = cell * (0.5 + lamp() * 0.5);
            const bay = lamp() < 0.16 ? cell * (0.5 + lamp() * 0.5) : 0;
            ctx.strokeStyle = css(tone, (box.row ? 0.45 : 0.86) * (0.5 + lamp() * 0.5));
            ctx.lineWidth = cell * (0.5 + lamp() * 0.3);
            ctx.beginPath();
            ctx.moveTo(wx - bay, wy - tall / 2);
            ctx.lineTo(wx + bay + (lamp() - 0.5) * cell * 0.16, wy + tall / 2 - (bay ? tall : 0));
            ctx.stroke();
            const below = hy + (hy - wy) * 0.8 + cell;
            if (!box.row && lamp() < 0.45 && below < height) {
              // Son reflet : deux ou trois traits brefs, décalés, que l’eau défait.
              ctx.strokeStyle = css(tone, 0.24);
              ctx.lineWidth = cell * 0.42;
              for (let part = 0, at = below; part < 3 && at < height; part++) {
                const reach = cell * (0.5 + lamp() * 0.9);
                const drift = (lamp() - 0.5) * cell * 0.9;
                ctx.beginPath();
                ctx.moveTo(wx + drift, at);
                ctx.lineTo(wx + drift + (lamp() - 0.5) * cell * 0.4, at + reach);
                ctx.stroke();
                at += reach + cell * (0.4 + lamp() * 0.8);
              }
            }
          }
        }
      }
      // Les lampes du quai : en nombre et à des pas inégaux, de forces diverses ; leur reflet est une suite de
      // lueurs brèves que l’eau étire et défait — pas une tige.
      const posts = 7 + Math.floor(random() * 6);
      for (let i = 0, qx = width * (0.03 + random() * 0.05); i < posts && qx < width * 0.97; i++) {
        const strong = 0.55 + random() * 0.45;
        const halo = width * (0.012 + strong * 0.014);
        const light = ctx.createRadialGradient(qx, hy, 0, qx, hy, halo);
        light.addColorStop(0, css(mixRgb(glow, [255, 255, 255], 0.4), 0.55 + strong * 0.4));
        light.addColorStop(1, css(glow, 0));
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(qx, hy, halo, 0, Math.PI * 2);
        ctx.fill();
        for (let part = 0, at = hy + height * 0.012; part < 2 + Math.floor(random() * 3) && at < height; part++) {
          const half = width * (0.004 + random() * 0.009) * (1 + part * 0.5);
          ctx.strokeStyle = css(glow, (0.34 - part * 0.07) * strong);
          ctx.lineWidth = width * (0.0035 + random() * 0.003);
          ctx.beginPath();
          ctx.moveTo(qx - half + (random() - 0.5) * half, at);
          ctx.lineTo(qx + half + (random() - 0.5) * half, at + (random() - 0.5) * height * 0.003);
          ctx.stroke();
          at += height * (0.012 + random() * 0.022);
        }
        qx += width * (0.045 + random() * 0.11);
      }
    }
    if (plan.terrain === "mer") {
      // Les éclats sur l’eau : serrés et brefs près de l’horizon, plus longs et plus rares vers le bas, jamais
      // deux pareils.
      ctx.lineCap = "round";
      for (let i = 0; i < 60; i++) {
        const far = random() ** 1.5;
        const y = hy + (height - hy) * (0.02 + 0.92 * far);
        const spread = pr * (0.25 + far * 0.9);
        const x = px + ((random() + random() + random()) / 1.5 - 1) * spread * 1.6;
        const half = width * (0.004 + 0.036 * far) * (0.35 + random() * 1.3);
        ctx.strokeStyle = css(glow, 0.28 + random() * 0.5);
        ctx.lineWidth = width * (0.0025 + random() * 0.0045);
        ctx.beginPath();
        ctx.moveTo(x - half, y);
        ctx.quadraticCurveTo(x, y + (random() - 0.5) * half * 0.5, x + half, y + (random() - 0.5) * half * 0.16);
        ctx.stroke();
      }
    }
    // Marine : l’écume au pied du cap, en touches inégales, plus vives à la pointe.
    if (plan.marine) {
      const points = capePoints(plan, width, height);
      const side = plan.marine.side;
      const edge = side > 0 ? width : 0;
      const tip = points[points.length - 1];
      const from = [tip[0] - side * width * 0.03, hy + height * 0.006];
      const bend = [tip[0] + side * width * 0.05, hy + (height - hy) * 0.45];
      const to = [edge - side * plan.marine.cape * width * 0.5, height];
      const along = t => [(1 - t) * (1 - t) * from[0] + 2 * t * (1 - t) * bend[0] + t * t * to[0], (1 - t) * (1 - t) * from[1] + 2 * t * (1 - t) * bend[1] + t * t * to[1]];
      const foam = mixRgb(glow, [255, 255, 255], 0.55);
      ctx.lineCap = "round";
      // Vive à la pointe, elle se défait en descendant la grève : quelques touches, de plus en plus rares et pâles.
      for (let t = random() * 0.03; t < 0.62;) {
        const span = 0.025 + random() * 0.06;
        const [ax, ay] = along(t);
        const [bx, by] = along(t + span);
        const off = () => -side * (random() - 0.2) * width * 0.014;
        ctx.strokeStyle = css(foam, (0.2 + random() * 0.4) * (1 - t / 0.62) ** 1.2);
        ctx.lineWidth = height * (0.005 + random() * 0.009);
        ctx.beginPath();
        ctx.moveTo(ax + off(), ay);
        ctx.quadraticCurveTo((ax + bx) / 2 + off(), (ay + by) / 2, bx + off(), by);
        ctx.stroke();
        t += span + random() * 0.09 + t * 0.12;
      }
    }
    // Relief de la pâte : la lumière accroche le bord des touches, comme sur une vraie peinture à l’huile.
    // Un lavis n’en a pas (son papier reste lisse) : la passe est faite, mais presque effacée.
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
    ctx.globalAlpha = plan.touch === "lavis" ? 0.12 : plan.touch === "cerne" ? 0.4 : 0.75;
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
    // Signature du peintre, en bas à droite : le mot lui-même — seulement quand les étoiles ne l’écrivent pas
    // déjà (un autre alphabet).
    const name = sparks.length ? "" : paintingName(signature);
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
    get stars() {
      return sparks;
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
