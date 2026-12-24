/**
 * Rotonde Pilote — la galerie, sans DOM ni WebGL : où sont ses modules de mur, quels cadres ils portent,
 * et ce qu’ils coûtent.
 *
 * Rien n’est inventé ici : la suite des formats vient de `gallery-mix.js` (34 modules à réserver, 4 modules
 * partenaires), le découpage des cadres et les tarifs de `commerce-model.mjs`. Les tarifs restent une
 * DÉMONSTRATION : aucune réservation ni aucun paiement ne part de cette salle.
 */
import "./gallery-mix.js?v=20261224reel2";
import {DEFAULT_COMMERCE_CONFIG, WALL_FORMATS, makeWallSlots, wallPrice} from "./commerce-model.mjs?v=20261224reel2";
import {GALLERY, ROTONDE} from "./rotonde-layout.mjs?v=20261224reel2";

const MIX = globalThis.TUM_GALLERY_MIX;

/** Zone d’accrochage d’un module : 3 m de large, 2,4 m de haut, posée au-dessus du soubassement. */
export const DISPLAY = {
  width: DEFAULT_COMMERCE_CONFIG.wall.moduleLengthM,
  height: DEFAULT_COMMERCE_CONFIG.wall.exhibitHeightM,
  bottom: 1.02
};

export const GALLERY_FORMAT_IDS = WALL_FORMATS.map(format => format.id);

export function galleryModuleId(number) {
  return "mur-" + String(number).padStart(2, "0");
}

/**
 * Les 38 modules, dans l’ordre de la marche : les impairs sur le mur de gauche en entrant, les pairs sur
 * celui de droite. `nx` : sens dans lequel le mur regarde la nef. `ux`, `uz` : la droite de qui lui fait face.
 * Les quatre premiers sont réservés aux partenaires (`formatId` nul).
 */
export function galleryModules() {
  const modules = [];
  for (let number = 1; number <= MIX.MODULE_COUNT; number++) {
    const left = number % 2 === 1;
    const rank = Math.floor((number - 1) / 2);
    const formatId = MIX.formatForBay(number - 1);
    modules.push({
      id: galleryModuleId(number),
      number,
      side: left ? "gauche" : "droite",
      x: left ? -GALLERY.halfWidth : GALLERY.halfWidth,
      z: GALLERY.firstZ - rank * GALLERY.module,
      nx: left ? 1 : -1,
      ux: 0,
      uz: left ? -1 : 1,
      formatId,
      partner: !formatId
    });
  }
  return modules;
}

/** Les cadres d’un module, placés dans la salle : centre (x, y, z), largeur et hauteur en mètres. */
export function gallerySlots(module) {
  if (!module?.formatId) return [];
  return makeWallSlots(DEFAULT_COMMERCE_CONFIG, module.number, module.formatId).map(slot => {
    const along = slot.xM + slot.widthM / 2 - DISPLAY.width / 2;
    return {
      id: slot.id,
      ordinal: slot.ordinal,
      x: module.x,
      y: DISPLAY.bottom + DISPLAY.height - slot.yM - slot.heightM / 2,
      z: module.z + module.uz * along,
      w: slot.widthM,
      h: slot.heightM
    };
  });
}

/** Ce que propose un format : nombre de cadres par module et tarifs de démonstration, en euros. */
export function galleryOffer(formatId) {
  const format = WALL_FORMATS.find(item => item.id === formatId);
  if (!format) return null;
  return {
    formatId,
    count: format.count,
    monthly: wallPrice(DEFAULT_COMMERCE_CONFIG, formatId, "monthly").amount,
    annual: wallPrice(DEFAULT_COMMERCE_CONFIG, formatId, "annual").amount
  };
}

/** Nombre de modules par format, et nombre total de cadres à réserver. */
export function galleryCount() {
  const modules = galleryModules().filter(module => !module.partner);
  const mix = Object.fromEntries(GALLERY_FORMAT_IDS.map(id => [id, modules.filter(module => module.formatId === id).length]));
  return {
    modules: modules.length,
    partners: MIX.MODULE_COUNT - modules.length,
    mix,
    slots: modules.reduce((sum, module) => sum + galleryOffer(module.formatId).count, 0)
  };
}

/**
 * Ordre de la visite dans la galerie : un module après l’autre, d’un mur à l’autre en avançant. Les murs à
 * cadres d’abord ; les quatre murs sur mesure, voisins du portail, ferment la marche au retour.
 */
export function galleryOrder() {
  const modules = galleryModules();
  return [...modules.filter(module => !module.partner), ...modules.filter(module => module.partner)].map(module => module.id);
}

export const GALLERY_PORTAL_ID = "portail";

const smooth = value => {
  const k = Math.max(0, Math.min(1, value));
  return k * k * (3 - 2 * k);
};

/**
 * Vidéo verticale d’un mur de la galerie : un travelling le long de la nef, qui s’arrête face au mur puis
 * s’en approche un peu. `end` est la pose d’arrêt devant le mur, `target` le mur. Même contrat que la vidéo
 * de la Rotonde : position, point regardé, et apparition de la signature en fin de plan.
 */
export function galleryClipCamera(t, end, target) {
  const k = smooth(Math.max(0, t) / 0.78);
  // On vient du côté du portail ; si l’on est trop près de lui, on vient du fond de la nef.
  const run = 5.5;
  const fromPortal = end.z + run <= GALLERY.portal.z - ROTONDE.benchRadius - 1.1;
  const startZ = fromPortal ? end.z + run : Math.max(GALLERY.farZ + 1.2, end.z - run);
  const hold = Math.max(0, (t - 0.78) / 0.22);
  const x = end.x;
  const z = startZ + (end.z - startZ) * k;
  const dx = target.x - x;
  const dz = target.z - z;
  const dist = Math.hypot(dx, dz) || 1;
  const step = Math.min(smooth(hold) * 0.22, Math.max(0, dist - 1.2));
  return {
    x: x + dx / dist * step,
    y: ROTONDE.eye + (1 - k) * 0.45,
    z: z + dz / dist * step,
    lookX: target.x,
    lookY: (target.y ?? 1.7) + (1 - k) * 0.2,
    lookZ: target.z,
    signature: smooth((t - 0.62) / 0.16)
  };
}

/* ---------- Œuvres d’exemple ---------- */

/**
 * Tableaux accrochés en exemple dans quelques cadres, pour que la galerie ne soit pas vide. Ce sont des
 * images du domaine public déjà présentes dans le dépôt (`assets/paintings/`, crédits dans son CREDITS.md).
 * Elles ne changent rien à la grille : le cadre reste un emplacement à réserver, et l’image du visiteur
 * prend la place de l’exemple quand il essaie la sienne. `slot` : rang du cadre dans son mur.
 */
export const GALLERY_EXAMPLES = [
  {module: 6, slot: 2, file: "pd-10-m.jpg", artist: "Claude Monet", fr: "Femme à l’ombrelle", en: "Woman with a Parasol"},
  {module: 8, slot: 2, file: "pd-02-m.jpg", artist: "Caspar David Friedrich", fr: "Le Voyageur contemplant une mer de nuages", en: "Wanderer above the Sea of Fog"},
  {module: 9, slot: 1, file: "pd-08-m.jpg", artist: "Georges Seurat", fr: "Un dimanche après-midi à l’Île de la Grande Jatte", en: "A Sunday on La Grande Jatte"},
  {module: 13, slot: 2, file: "pd-07-m.jpg", artist: "Edgar Degas", fr: "La Classe de danse", en: "The Ballet Class"},
  {module: 14, slot: 1, file: "pd-04-m.jpg", artist: "John Constable", fr: "La Charrette de foin", en: "The Hay Wain"},
  {module: 17, slot: 2, file: "pd-05-m.jpg", artist: "Rembrandt", fr: "Autoportrait", en: "Self-Portrait"},
  {module: 20, slot: 2, file: "pd-09-m.jpg", artist: "Mary Cassatt", fr: "Le Bain de l’enfant", en: "The Child’s Bath"},
  {module: 21, slot: 2, file: "pd-01-m.jpg", artist: "Camille Pissarro", fr: "Boulevard Montmartre, printemps", en: "Boulevard Montmartre, Spring"},
  {module: 25, slot: 2, file: "pd-06-m.jpg", artist: "Vincent van Gogh", fr: "Les Tournesols", en: "Sunflowers"}
];

/** L’exemple accroché sur un mur, ou rien. */
export function galleryExample(moduleNumber) {
  return GALLERY_EXAMPLES.find(item => item.module === moduleNumber) || null;
}

/* ---------- Choisir un format ---------- */

/** Le mur d’un format donné le plus proche d’un point de la nef (`z`), pour y mener le visiteur. */
export function galleryWallOfFormat(formatId, z = GALLERY.portal.z) {
  let best = null;
  for (const module of galleryModules()) {
    if (module.formatId !== formatId) continue;
    if (!best || Math.abs(module.z - z) < Math.abs(best.z - z) - 1e-9) best = module;
  }
  return best;
}

/* ---------- Le jour par la verrière ---------- */

/** Hauteur de la verrière au-dessus du sol. */
export function skylightHeight() {
  return GALLERY.wallHeight + GALLERY.vaultRise * Math.sin(Math.acos(GALLERY.skylight / GALLERY.halfWidth));
}

/**
 * Où tombe la lumière qui entre par la verrière, pour un astre dans la direction `vector` (unitaire, vers
 * l’astre ; x vers l’est, y vers le haut, z vers le sud). Renvoie la bande éclairée au sol (`floor` : de `x0`
 * à `x1`, décalée de `shift` le long de la nef) et celle qui monte sur un mur (`wall` : mur `side`, de la
 * hauteur `y0` à `y1`, avec le décalage le long de la nef à chacune de ces hauteurs). L’une ou l’autre peut manquer.
 */
export function skylightPatch(vector) {
  const none = {floor: null, wall: null};
  if (!vector || !(vector.y > 0.05)) return none;
  const top = skylightHeight();
  const half = GALLERY.halfWidth;
  const slot = GALLERY.skylight;
  const slopeX = vector.x / vector.y;
  const slopeZ = vector.z / vector.y;
  // Au sol : chaque bord de la verrière se projette à l’opposé de l’astre.
  const a = -slot - slopeX * top;
  const b = slot - slopeX * top;
  const x0 = Math.max(-half, Math.min(a, b));
  const x1 = Math.min(half, Math.max(a, b));
  const floor = x1 - x0 > 0.08 ? {x0, x1, shift: -slopeZ * top} : null;
  // Sur le mur : ce qui dépasse du sol monte sur le mur opposé à l’astre.
  let wall = null;
  if (Math.abs(slopeX) > 1e-3 && (a < -half || b > half)) {
    const side = slopeX > 0 ? -1 : 1;
    const heightFrom = edge => top - Math.abs(side * half - edge) / Math.abs(slopeX);
    const low = Math.max(0, Math.min(heightFrom(-slot), heightFrom(slot)));
    const high = Math.min(GALLERY.wallHeight - 0.34, Math.max(heightFrom(-slot), heightFrom(slot)));
    if (high - low > 0.08) wall = {side, y0: low, y1: high, shift0: -slopeZ * (top - low), shift1: -slopeZ * (top - high)};
  }
  return {floor, wall};
}

/* ---------- Nuages devant le soleil ---------- */
/**
 * Passage des nuages devant le soleil : 0 (plein soleil) à 1 (voilé). Lent et continu ; le même instant
 * donne toujours la même valeur, et il fait plein soleil la plupart du temps.
 */
export function cloudPassing(seconds) {
  const wave = 0.5 - 0.5 * Math.sin(seconds * 0.071) * Math.sin(seconds * 0.043);
  const k = Math.max(0, Math.min(1, (wave - 0.6) / 0.35));
  return k * k * (3 - 2 * k);
}

/* ---------- Choisir un cadre ---------- */

/**
 * Rang du cadre d’un mur qui se trouve sous un point touché (hauteur `y`, position `z` le long de la nef),
 * ou 0 si le point tombe entre deux cadres. Une petite marge autour de chaque cadre aide le doigt.
 */
export function gallerySlotAt(module, y, z, margin = 0.02) {
  for (const slot of gallerySlots(module)) {
    if (Math.abs(z - slot.z) <= slot.w / 2 + margin && Math.abs(y - slot.y) <= slot.h / 2 + margin) return slot.ordinal;
  }
  return 0;
}

/* ---------- Le cadre prend la forme de l’image ---------- */

/** Largeur des moulures d’un cadre (m), selon son format. */
export const GALLERY_BAR = {very_large: 0.1, large: 0.084, normal: 0.068, medium: 0.054, small: 0.044};

/**
 * Cadre à la forme d’une image : le plus grand possible dans son emplacement (`slot.w` × `slot.h`), moulure
 * de largeur `bar` comprise. Renvoie la taille extérieure du cadre ; son ouverture garde exactement les
 * proportions de l’image, si bien que la toile la remplit sans marge. Sans image lisible, le cadre garde
 * la taille de l’emplacement.
 */
export function galleryFrameFit(slot, bar, imageWidth, imageHeight) {
  const iw = Number(imageWidth);
  const ih = Number(imageHeight);
  const maxW = slot.w - bar * 2;
  const maxH = slot.h - bar * 2;
  if (!(iw > 0) || !(ih > 0) || !(maxW > 0) || !(maxH > 0)) return {w: slot.w, h: slot.h};
  const scale = Math.min(maxW / iw, maxH / ih);
  return {w: Math.min(slot.w, iw * scale + bar * 2), h: Math.min(slot.h, ih * scale + bar * 2)};
}
