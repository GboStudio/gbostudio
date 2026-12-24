/**
 * Rotonde Pilote — la galerie, sans DOM ni WebGL : où sont ses modules de mur, quels cadres ils portent,
 * et ce qu’ils coûtent.
 *
 * Rien n’est inventé ici : la suite des formats vient de `gallery-mix.js` (34 modules à réserver, 4 modules
 * partenaires), le découpage des cadres et les tarifs de `commerce-model.mjs`. Les tarifs restent une
 * DÉMONSTRATION : aucune réservation ni aucun paiement ne part de cette salle.
 */
import "./gallery-mix.js?v=20261224portail1";
import {DEFAULT_COMMERCE_CONFIG, WALL_FORMATS, makeWallSlots, wallPrice} from "./commerce-model.mjs?v=20261224portail1";
import {GALLERY, ROTONDE} from "./rotonde-layout.mjs?v=20261224portail1";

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

/** Ordre de la visite dans la galerie : un module après l’autre, d’un mur à l’autre en avançant. */
export function galleryOrder() {
  return galleryModules().map(module => module.id);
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
