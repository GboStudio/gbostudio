/**
 * Rotonde Pilote — lumière précalculée, sans DOM ni WebGL : où chaque surface de la salle lit sa lumière
 * dans l’atlas calculé hors ligne (Blender Cycles), et comment ciel et lampes s’y mélangent.
 * Ces formules sont celles du script de précalcul : `blender/bake_rotonde.py` lit `lightmapSpec()`.
 */
import {
  ART_Y,
  ARTWORKS,
  DOME,
  FREE_FRAMES,
  FREE_PLINTH,
  FREE_Y,
  ROTONDE,
  SCULPTURES,
  wallPose
} from "./rotonde-layout.mjs?v=20261225reel13";

/** Atlas carré. Rectangles en fractions de l’image, origine en haut à gauche. */
export const ATLAS = {
  size: 2048,
  floor: {x: 0, y: 0, w: 1024, h: 1024},
  dome: {x: 1024, y: 0, w: 1024, h: 1024},
  walls: {x: 0, y: 1024, w: 2048, h: 272}
};
/** Côté du carré de sol couvert par la carte, en mètres. */
export const FLOOR_SPAN = 2 * (ROTONDE.radius + 0.3);
/** Hauteur de mur couverte, du sol au-dessus de la corniche, en mètres. */
export const WALL_TOP = ROTONDE.wallHeight + 0.2;
/** Largeur couverte par chaque case : celle que donne la forme de la case, pour des pixels carrés. */
export const WALL_SPAN = WALL_TOP * (ATLAS.walls.w / ROTONDE.sides) / ATLAS.walls.h;
/** Côté du carré couvert par la carte de la voûte, vue de dessous. */
export const DOME_SPAN = 2 * (DOME.baseRadius + 0.15);

function inside(rect, u, v) {
  // Un demi-pixel de marge : le filtrage ne va jamais lire la case voisine.
  const pad = 0.5;
  const px = rect.x + pad + Math.max(0, Math.min(1, u)) * (rect.w - 2 * pad);
  const py = rect.y + pad + Math.max(0, Math.min(1, v)) * (rect.h - 2 * pad);
  return {u: px / ATLAS.size, v: 1 - py / ATLAS.size};
}

/** Sol : la carte est une vue de dessus, x vers la droite, z vers le bas. */
export function floorUv(x, z) {
  return inside(ATLAS.floor, x / FLOOR_SPAN + 0.5, z / FLOOR_SPAN + 0.5);
}

/** Mur le plus proche d’un point, par secteur de 45°. */
export function wallIndex(x, z) {
  const angle = (Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2);
  return Math.min(ROTONDE.sides - 1, Math.floor(angle / (Math.PI / 4)));
}

/**
 * Mur : chaque pan a sa case, vue de face depuis la salle (la gauche du visiteur à gauche, le haut en haut).
 * Tout ce qui est plaqué sur le mur — panneau de cimaise, frise, plinthe, corniche — lit la même case.
 */
export function wallUv(x, y, z, index = wallIndex(x, z)) {
  const pose = wallPose(index);
  // Tangente du mur, vers la droite du visiteur qui le regarde.
  const along = (x - pose.x) * -Math.cos(pose.angle) + (z - pose.z) * Math.sin(pose.angle);
  const cell = ATLAS.walls.w / ROTONDE.sides;
  return inside({x: ATLAS.walls.x + index * cell, y: ATLAS.walls.y, w: cell, h: ATLAS.walls.h}, along / WALL_SPAN + 0.5, 1 - y / WALL_TOP);
}

/** Voûte : la carte est une vue de dessous, à la verticale. x vers la droite, z vers le haut de l’image. */
export function domeUv(x, z) {
  return inside(ATLAS.dome, x / DOME_SPAN + 0.5, 0.5 - z / DOME_SPAN);
}

/**
 * Comment la page se sert des deux cartes.
 * - Carte du ciel : elle dit, point par point, quelle part de la lumière du jour arrive là. La page s’en
 *   sert pour moduler son éclairage : ombres douces au pied des volumes et des colonnes, autour des cadres,
 *   sous la corniche. `open` est la valeur d’une surface à découvert (elle garde son éclat d’avant),
 *   `depth` la force de l’effet, `ceiling` le plafond pour les zones mieux exposées que la moyenne.
 * - Carte des lampes : lumière chaude ajoutée. Son blanc (`white`) vaut `lampPeak` dans les unités de la salle.
 */
export const BAKE = {
  white: 0.92,
  open: {floor: 0.77, walls: 0.7, dome: 0.59},
  depth: {floor: 0.9, walls: 0.9, dome: 0.5},
  ceiling: 1.12,
  // La nuit, les lampes font la salle sans l’éclairer comme en plein jour ; le jour, leur part change à peine
  // (1,15 × 0,38 = 0,44, contre 1,55 × 0,3 = 0,47 auparavant).
  lampPeak: 1.15,
  lampsByDay: 0.38
};

/** Part de lumière gardée en un point d’une surface, d’après la valeur lue dans la carte du ciel (0 à 1). */
export function bakeShade(value, surface) {
  const open = BAKE.open[surface];
  if (!open) return 1;
  const seen = Math.max(0, Math.min(BAKE.ceiling, (Number(value) || 0) / open));
  return 1 + (seen - 1) * BAKE.depth[surface];
}

/** Force des lampes selon l’heure (`night` de 0 à 1) : discrètes le jour, elles font la salle la nuit. */
export function bakeLamps(night) {
  const k = Math.max(0, Math.min(1, Number(night) || 0));
  return BAKE.lampPeak / BAKE.white * (BAKE.lampsByDay + (1 - BAKE.lampsByDay) * k);
}

/** Tout ce que le script de précalcul doit savoir de la salle. */
export function lightmapSpec() {
  const hung = [...ARTWORKS.map(item => ({wall: item.wall, y: ART_Y})), ...FREE_FRAMES.map(item => ({wall: item.wall, y: FREE_Y}))];
  return {
    atlas: ATLAS,
    floorSpan: FLOOR_SPAN,
    wallSpan: WALL_SPAN,
    wallTop: WALL_TOP,
    domeSpan: DOME_SPAN,
    dome: {...DOME},
    sides: ROTONDE.sides,
    radius: ROTONDE.radius,
    wallHeight: ROTONDE.wallHeight,
    walls: Array.from({length: ROTONDE.sides}, (_, index) => wallPose(index)),
    // Une lampe par œuvre accrochée, une par socle.
    hung: hung.map(item => {
      const pose = wallPose(item.wall);
      return {x: pose.x, z: pose.z, nx: pose.nx, nz: pose.nz, y: item.y};
    }),
    plinths: [...SCULPTURES, FREE_PLINTH].map(item => ({x: item.x, z: item.z}))
  };
}
