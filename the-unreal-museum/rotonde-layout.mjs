/**
 * Rotonde Pilote — layout, walk bounds and exhibit catalog.
 * Loaded only when the visit URL asks for scene=rotonde.
 */

export const ROTONDE = {
  sides: 8,
  radius: 8.7,
  wallHeight: 7.15,
  oculusY: 8.35,
  oculusRadius: 2.35,
  eye: 1.62,
  visitorRadius: 0.34,
  // Rayon de l’emmarchement rond d’où sort le portail, au centre de la salle.
  benchRadius: 2.5,
  columnRadius: 0.38,
  columnRing: 6.15,
  walkMargin: 0.52
};

/** Voûte à huit pans au-dessus des murs, ouverte par un grand oculus. */
export const DOME = {
  baseY: 7.15,
  baseRadius: 8.7,
  topY: 11.4,
  oculusRadius: 3.05
};

/** Hauteur du centre des œuvres et des cadres libres sur les murs. */
export const ART_Y = 2.62;
export const FREE_Y = 2.52;

// Les œuvres occupent le mur : grands formats, proportions d’origine conservées.
export const ARTWORKS = [
  {id: "after-the-rain", title: "After the Rain", artist: "Maya", file: "./assets/demo-artworks/after-the-rain.webp", wall: 1, w: 2.5, h: 1.86},
  {id: "chair-04", title: "Chair 04", artist: "Niko", file: "./assets/demo-artworks/chair-04.webp", wall: 2, w: 2.0, h: 1.51},
  {id: "ocean-interface", title: "Ocean Interface", artist: "Sami", file: "./assets/demo-artworks/ocean-interface.webp", wall: 3, w: 1.9, h: 1.43},
  {id: "fold-lamp", title: "Fold Lamp", artist: "Ana", file: "./assets/demo-artworks/fold-lamp.webp", wall: 5, w: 1.9, h: 1.43},
  {id: "wrong-fruit", title: "Wrong Fruit", artist: "Pablo", file: "./assets/demo-artworks/wrong-fruit.webp", wall: 6, w: 1.9, h: 1.43},
  // Accrochée à la demande du propriétaire (26 décembre 2026), à la place du troisième cadre libre.
  {id: "napouleonne", title: "Napouléonne", artist: "GBO Studio", file: "./assets/demo-artworks/napouleonne.webp", wall: 7, w: 1.4, h: 1.94}
];

export const FREE_FRAMES = [
  {id: "free-a", wall: 0, w: 1.55, h: 1.95},
  {id: "free-b", wall: 4, w: 1.4, h: 1.76}
];

/** Blocs de marbre en apesanteur dans le faisceau, du dessus des têtes jusqu’au-delà de l’oculus. */
export const FLOATING_BLOCKS = [
  {x: 1.05, y: 4.5, z: -0.7, s: 0.4},
  {x: -1.35, y: 5.5, z: 0.55, s: 0.58},
  {x: 0.45, y: 6.7, z: 1.25, s: 0.36},
  {x: -0.7, y: 7.8, z: -1.15, s: 0.72},
  {x: 1.55, y: 8.7, z: 0.3, s: 0.5},
  {x: -0.25, y: 9.9, z: 0.2, s: 0.86},
  {x: 1.0, y: 11.9, z: -0.8, s: 1.05},
  {x: -1.5, y: 13.4, z: 0.9, s: 1.25}
];

/** Distance à laquelle une œuvre de largeur `w` tient entière dans un champ donné. */
export function fitDistance(w, fovDeg, aspect, margin = 0.42) {
  const half = Math.atan(Math.tan(fovDeg * Math.PI / 360) * Math.max(0.2, aspect));
  return Math.max(2.85, (w / 2 + margin) / Math.tan(half));
}

export const SCULPTURES = [
  {id: "bust", title: "Buste de marbre", artist: "Poly Haven · CC0", file: "./assets/models/marble-bust-01.glb", x: -3.55, z: 2.35, height: 0.98, yaw: 0.4},
  {id: "horse", title: "Cheval", artist: "Poly Haven · CC0", file: "./assets/models/horse-statue-01.glb", x: 3.58, z: 2.22, height: 0.9, yaw: -0.55},
  {id: "vase", title: "Vase de céramique", artist: "Poly Haven · CC0", file: "./assets/models/ceramic-vase-01.glb", x: 0.12, z: -4.45, height: 0.8, yaw: 0.1}
];

/**
 * Le portail : un anneau de claveaux de pierre au centre de la salle, tourné vers l’entrée.
 * Il sort d’un emmarchement de deux marches (`platform`) : on le traverse pour passer dans la galerie.
 * Ses claveaux vivent : ils descendent de l’oculus, se calent, puis se relaient (`rotonde-claveaux.mjs`).
 * Le claveau du sommet (rang `blocks / 4`) porte le néon et ne bouge jamais ; ceux du bas sont pris dans les marches.
 */
export const RING = {
  facing: -Math.PI / 8,
  inner: 1.6,
  outer: 2,
  depth: 0.5,
  y: 1.63,
  blocks: 24,
  platform: {top: 0.28, radius: 2.2, stepRadius: 2.5}
};

/**
 * Le néon du visiteur, suspendu dans le haut du portail : on passe dessous. `stand` : recul de la personne qui
 * le lit. `cap` et `minCap` : hauteur de lettre la plus grande et la plus petite — un texte très large rapetisse
 * plutôt que de toucher la pierre.
 */
export const NEON_SIGN = {id: "neon", title: "Néon 3D", x: 0, z: 0, y: RING.y + 0.86, text: "Rotonde", stand: 4.5, width: 1.9, cap: 0.32, minCap: 0.05};

/** Direction vers laquelle l’anneau et son néon regardent (vecteur unitaire au sol). */
export function ringFront() {
  return {x: Math.sin(RING.facing), z: Math.cos(RING.facing)};
}

/** Socle libre : le visiteur y pose son propre modèle 3D, sur son appareil seulement. */
export const FREE_PLINTH = {id: "socle", number: "01", x: 3.4, z: -2.5, height: 0.96};

export function wallAngle(index) {
  return (index + 0.5) * Math.PI / 4;
}

export function wallPose(index, radius = ROTONDE.radius) {
  const angle = wallAngle(index);
  const apothem = radius * Math.cos(Math.PI / 8);
  return {
    angle,
    x: Math.sin(angle) * apothem,
    z: Math.cos(angle) * apothem,
    nx: -Math.sin(angle),
    nz: -Math.cos(angle)
  };
}

export function columnPositions() {
  const list = [];
  for (let i = 0; i < ROTONDE.sides; i++) {
    const angle = i * Math.PI / 4;
    list.push({
      x: Math.sin(angle) * ROTONDE.columnRing,
      z: Math.cos(angle) * ROTONDE.columnRing,
      r: ROTONDE.columnRadius
    });
  }
  return list;
}

export function plinthObstacles() {
  return [
    {x: 0, z: 0, r: ROTONDE.benchRadius + 0.18},
    {x: FREE_PLINTH.x, z: FREE_PLINTH.z, r: 0.58},
    ...SCULPTURES.map(item => ({x: item.x, z: item.z, r: 0.58}))
  ];
}

export function octagonApothem(radius = ROTONDE.radius, margin = ROTONDE.walkMargin) {
  return (radius - margin) * Math.cos(Math.PI / 8);
}

/**
 * La galerie : une longue nef dans la même pierre que la Rotonde, où sont les emplacements à réserver.
 * On y entre par un portail jumeau. Elle est posée très loin de la Rotonde : on n’y vient qu’en traversant,
 * et chaque salle sort du champ de vision de l’autre.
 */
export const GALLERY = {
  portal: {x: 0, z: -230},
  // Le portail jumeau regarde la nef.
  facing: Math.PI,
  halfWidth: 5,
  nearZ: -223.5,
  farZ: -293.5,
  // Les murs montent jusqu’à la corniche ; la voûte s’élève encore de `vaultRise` jusqu’à la verrière.
  wallHeight: 6.2,
  vaultRise: 2.1,
  skylight: 1.3,
  // Fenêtre ronde du mur du fond : hauteur de son centre et rayon.
  window: {y: 3.55, radius: 1.85},
  module: 3,
  perSide: 19,
  firstZ: -236.5,
  walkMargin: 0.55,
  // Bancs de marbre dans l’axe de la nef : position de leur milieu, et leur taille.
  benches: [-251.5, -272.5],
  bench: {length: 1.9, width: 0.56, height: 0.46}
};

/** Salle où se trouve un point du sol. */
export function roomAt(x, z) {
  return z < -100 ? "galerie" : "rotonde";
}

/** Direction vers laquelle le portail jumeau regarde (vecteur unitaire au sol). */
export function galleryFront() {
  return {x: Math.sin(GALLERY.facing), z: Math.cos(GALLERY.facing)};
}

function galleryBounds() {
  return {
    minX: -GALLERY.halfWidth + GALLERY.walkMargin,
    maxX: GALLERY.halfWidth - GALLERY.walkMargin,
    minZ: GALLERY.farZ + GALLERY.walkMargin,
    maxZ: GALLERY.nearZ - GALLERY.walkMargin
  };
}

/** Banc sur lequel un point du sol buterait, ou rien. */
function benchAt(x, z) {
  const {length, width} = GALLERY.bench;
  if (Math.abs(x) >= width / 2 + ROTONDE.visitorRadius) return null;
  return GALLERY.benches.find(centre => Math.abs(z - centre) < length / 2 + ROTONDE.visitorRadius) ?? null;
}

function insideGallery(x, z) {
  const b = galleryBounds();
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
  if (benchAt(x, z) !== null) return false;
  const min = ROTONDE.benchRadius + 0.18 + ROTONDE.visitorRadius;
  return Math.hypot(x - GALLERY.portal.x, z - GALLERY.portal.z) >= min;
}

function clampToGallery(x, z) {
  const b = galleryBounds();
  let px = Math.max(b.minX, Math.min(b.maxX, x));
  let pz = Math.max(b.minZ, Math.min(b.maxZ, z));
  const min = ROTONDE.benchRadius + 0.18 + ROTONDE.visitorRadius;
  const dx = px - GALLERY.portal.x;
  const dz = pz - GALLERY.portal.z;
  const d = Math.hypot(dx, dz);
  if (d < min) {
    // On sort de l’emmarchement du portail du côté de la nef plutôt que vers le mur du fond.
    const nx = d < 1e-5 ? 0 : dx / d;
    const nz = d < 1e-5 ? -1 : dz / d;
    px = GALLERY.portal.x + nx * (min + 0.001);
    pz = GALLERY.portal.z + nz * (min + 0.001);
  }
  // Devant un banc, on passe du côté où l’on est déjà.
  if (benchAt(px, pz) !== null) px = (px < 0 ? -1 : 1) * (GALLERY.bench.width / 2 + ROTONDE.visitorRadius + 0.001);
  return {x: px, z: pz};
}

export function insideWalkable(x, z) {
  if (roomAt(x, z) === "galerie") return insideGallery(x, z);
  const limit = octagonApothem();
  for (let i = 0; i < ROTONDE.sides; i++) {
    const angle = wallAngle(i);
    if (x * Math.sin(angle) + z * Math.cos(angle) > limit) return false;
  }
  const obstacles = [...columnPositions(), ...plinthObstacles()];
  for (const item of obstacles) {
    const dx = x - item.x;
    const dz = z - item.z;
    const min = item.r + ROTONDE.visitorRadius;
    if (dx * dx + dz * dz < min * min) return false;
  }
  return true;
}

export function clampToWalkable(x, z) {
  if (roomAt(x, z) === "galerie") return clampToGallery(x, z);
  let px = x;
  let pz = z;
  const limit = octagonApothem();
  for (let n = 0; n < 8; n++) {
    for (let i = 0; i < ROTONDE.sides; i++) {
      const angle = wallAngle(i);
      const dist = px * Math.sin(angle) + pz * Math.cos(angle);
      if (dist > limit) {
        const extra = dist - limit;
        px -= Math.sin(angle) * extra;
        pz -= Math.cos(angle) * extra;
      }
    }
    for (const item of [...columnPositions(), ...plinthObstacles()]) {
      const dx = px - item.x;
      const dz = pz - item.z;
      const min = item.r + ROTONDE.visitorRadius;
      const d = Math.hypot(dx, dz);
      if (d < min) {
        const nx = d < 1e-5 ? 0 : dx / d;
        const nz = d < 1e-5 ? 1 : dz / d;
        px = item.x + nx * min;
        pz = item.z + nz * min;
      }
    }
  }
  return {x: px, z: pz};
}

export function slideMove(x, z, dx, dz) {
  const next = clampToWalkable(x + dx, z + dz);
  if (insideWalkable(next.x, next.z)) return next;
  const onlyX = clampToWalkable(x + dx, z);
  if (insideWalkable(onlyX.x, onlyX.z)) return onlyX;
  const onlyZ = clampToWalkable(x, z + dz);
  if (insideWalkable(onlyZ.x, onlyZ.z)) return onlyZ;
  return {x, z};
}

/** Départ face à une œuvre, entre deux colonnes, le néon au premier plan. */
export function startPose() {
  return {x: -2.45, z: 5.92, yaw: -Math.PI / 8, pitch: 0.08};
}

export function approachPose(target) {
  const dx = target.lookX - target.x;
  const dz = target.lookZ - target.z;
  const dist = Math.hypot(dx, dz) || 1;
  const stand = clampToWalkable(target.x + dx / dist * (target.stand || 2.15), target.z + dz / dist * (target.stand || 2.15));
  return {
    x: stand.x,
    z: stand.z,
    yaw: Math.atan2(stand.x - target.x, stand.z - target.z),
    pitch: target.pitch ?? 0.04,
    lookX: target.x,
    lookY: target.y ?? 1.7,
    lookZ: target.z
  };
}

/**
 * L’entrée : un parvis de marbre dans le ciel et un portail monumental, loin de la rotonde.
 * Les distances sont locales au parvis : z = 0 est le plan des portes, la caméra arrive par +z.
 */
export const ENTRANCE = {
  x: 0,
  y: 0,
  z: -420,
  seconds: 6.4,
  // Le plan large d’abord : on reste devant le temple, en avançant à peine, le temps de le voir.
  hold: 0.28,
  holdDrift: 0.06,
  startZ: 15,
  // Écran tenu en hauteur : on part de plus loin pour voir le fronton entier.
  startZPortrait: 19.5,
  // On s’arrête juste après le plan des portes : rien à voir au-delà, sinon l’écran clair.
  endZ: -0.2,
  podium: 0.68,
  stepsFrom: 3.4,
  stepsTo: 1.2,
  doorWidth: 3.2,
  doorHeight: 6,
  doorsFrom: 0.36,
  doorsTo: 0.74,
  // Le voile de lumière ne dure que le temps de passer le seuil : il monte tard et se lève vite
  // (environ 0,9 s d’écran clair, contre 1,2 s auparavant). Les portes sont toujours franchies dans la lumière.
  flashFrom: 0.85,
  flashTo: 0.96,
  flashOutSeconds: 0.6
};

function ease(t) {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
}

/**
 * Caméra de l’entrée pour une progression de 0 à 1 : elle avance vers le portail, monte le perron,
 * les portes s’ouvrent, puis la lumière emplit l’écran au moment de franchir le seuil.
 */
export function entranceCamera(progress, aspect = 1.6) {
  const t = Math.max(0, Math.min(1, Number(progress) || 0));
  // D’abord le plan large, en avançant à peine ; puis la marche. Jamais à l’arrêt : la vitesse est la même à
  // la fin de la pose et au début de la marche, et l’on avance encore en entrant dans la lumière.
  const {hold, holdDrift} = ENTRANCE;
  const walk = Math.max(0, (t - hold) / (1 - hold));
  const pace = holdDrift / hold * (1 - hold) / (1 - holdDrift);
  const k = t <= hold ? holdDrift * t / hold : holdDrift + (1 - holdDrift) * (pace * walk + (1 - pace) * ease(walk));
  const tall = Math.max(0, Math.min(1, (1 - (Number(aspect) || 1.6)) / 0.5));
  const startZ = ENTRANCE.startZ + (ENTRANCE.startZPortrait - ENTRANCE.startZ) * tall;
  const z = startZ + (ENTRANCE.endZ - startZ) * k;
  const climb = ease((ENTRANCE.stepsFrom - z) / (ENTRANCE.stepsFrom - ENTRANCE.stepsTo));
  const y = ROTONDE.eye + ENTRANCE.podium * climb;
  return {
    x: 0,
    y,
    z,
    lookX: 0,
    // Le regard part du fronton et redescend à hauteur d’yeux sur le seuil.
    lookY: y + 1.75 * Math.pow(1 - k, 1.2),
    lookZ: z - 6,
    doors: ease((t - ENTRANCE.doorsFrom) / (ENTRANCE.doorsTo - ENTRANCE.doorsFrom)),
    flash: ease((t - ENTRANCE.flashFrom) / (ENTRANCE.flashTo - ENTRANCE.flashFrom))
  };
}
