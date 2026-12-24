/**
 * Rotonde Pilote — le ciel, sans DOM ni WebGL : saison, course du soleil à l’heure du visiteur,
 * point où le rayon de l’oculus se pose, trajectoires des météores, place de la planète.
 * Rien ici ne vient d’un serveur : tout se déduit de l’horloge de l’appareil.
 */
import {DOME, GALLERY, ROTONDE, octagonApothem, startPose} from "./rotonde-layout.mjs?v=20261224galerie4";

const DEG = Math.PI / 180;

function paramsOf(search) {
  if (search instanceof URLSearchParams) return search;
  return new URLSearchParams(String(search || "").replace(/^\?/, ""));
}

/* ---------- Saisons ---------- */
export const SEASONS = ["hiver", "printemps", "ete", "automne"];

/** Saison de l’hémisphère nord : ce qui tombe par l’oculus en dépend. */
export function seasonForDate(date = new Date()) {
  const month = date.getMonth();
  if (month === 11 || month <= 1) return "hiver";
  if (month <= 4) return "printemps";
  if (month <= 7) return "ete";
  return "automne";
}

/** `?saison=hiver|printemps|ete|automne` l’impose ; sinon la date de l’appareil décide. */
export function resolveSeason(search, date = new Date()) {
  const forced = String(paramsOf(search).get("saison") || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return SEASONS.includes(forced) ? forced : seasonForDate(date);
}

/* ---------- Soleil à l’heure du visiteur ---------- */
/** Heure décimale de l’appareil ; `?soleil=14h30` (ou `14:30`, `14`) montre la salle à une autre heure. */
export function resolveClock(search, date = new Date()) {
  const raw = String(paramsOf(search).get("soleil") || "").trim().toLowerCase();
  const match = raw.match(/^(\d{1,2})(?:[h:](\d{1,2})?)?$/);
  if (match) {
    const hours = Number(match[1]);
    const minutes = Number(match[2] || 0);
    if (hours < 24 && minutes < 60) return hours + minutes / 60;
  }
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

export const SUN_LOW = 40 * DEG;
export const SUN_HIGH = 62 * DEG;

/**
 * Soleil de la salle à une heure donnée. Son azimut suit l’horloge : à l’est à 6 h, au sud à midi,
 * à l’ouest à 18 h. Sa hauteur est stylisée entre 40° et 62° pour que le rayon de l’oculus reste
 * dans la salle : haut sur les murs le matin et le soir, au sol à midi.
 * La nuit, la lune suit la même course, douze heures plus tard.
 */
export function clockSun(hours, night = false) {
  const h = (((Number(hours) || 0) + (night ? 12 : 0)) % 24 + 24) % 24;
  const lift = Math.max(0, Math.sin(Math.PI * (h - 6) / 12));
  const azimuth = (((90 + (h - 6) * 15) % 360) + 360) % 360 * DEG;
  return {azimuth, elevation: SUN_LOW + (SUN_HIGH - SUN_LOW) * lift, lift};
}

/** Vecteur unitaire pointant vers l’astre. Repère de la salle : x vers l’est, y vers le haut, z vers le sud. */
export function sunVector(sun) {
  const flat = Math.cos(sun.elevation);
  return {x: flat * Math.sin(sun.azimuth), y: Math.sin(sun.elevation), z: -flat * Math.cos(sun.azimuth)};
}

/**
 * Point où l’axe du rayon de l’oculus rencontre la salle : sur le sol s’il y tombe, sinon sur le mur.
 * `vector` pointe vers l’astre ; le rayon part du centre de l’oculus dans le sens opposé.
 */
export function beamLanding(vector, room = {top: DOME.topY, reach: octagonApothem(undefined, 0) - 0.3}) {
  const flat = Math.hypot(vector.x, vector.z);
  if (flat < 1e-6) return {x: 0, y: 0, z: 0, onFloor: true};
  const run = vector.y > 1e-6 ? room.top * flat / vector.y : Infinity;
  if (run <= room.reach) return {x: -vector.x / flat * run, y: 0, z: -vector.z / flat * run, onFloor: true};
  return {x: -vector.x / flat * room.reach, y: room.top - room.reach * vector.y / flat, z: -vector.z / flat * room.reach, onFloor: false};
}

/* ---------- Météores ---------- */
function generator(seed) {
  let s = (Math.floor(Number(seed) || 0) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

/** Écart maximal, en radians, entre un météore et le milieu du ciel visible. */
export const METEOR_FIELD = 0.5;

/**
 * Trajectoire d’un météore, tirée d’une graine. Les positions sont des écarts (en radians, `u` vers la
 * droite, `v` vers le haut) autour du milieu du ciel visible : l’oculus dans la salle, le ciel du parvis dehors.
 * Un météore sur sept est un bolide : plus gros, plus lent, plus chaud.
 */
export function meteorPath(seed) {
  const random = generator(seed);
  const big = random() > 0.86;
  const heading = random() * Math.PI * 2;
  const length = (big ? 0.34 : 0.2) + random() * 0.22;
  const midU = (random() - 0.5) * METEOR_FIELD;
  const midV = (random() - 0.5) * METEOR_FIELD;
  const du = Math.cos(heading) * length / 2;
  const dv = Math.sin(heading) * length / 2;
  const clamp = value => Math.max(-METEOR_FIELD, Math.min(METEOR_FIELD, value));
  return {
    from: {u: clamp(midU - du), v: clamp(midV - dv)},
    to: {u: clamp(midU + du), v: clamp(midV + dv)},
    seconds: (big ? 1.5 : 0.65) + random() * 0.7,
    glow: 0.55 + random() * 0.45,
    big
  };
}

/** Attente avant le prochain météore, en secondes : fréquents la nuit, rares et pâles le jour. */
export function meteorWait(seed, night) {
  const random = generator(seed);
  return night ? 3.5 + random() * 6 : 9 + random() * 11;
}

/* ---------- Planète aux anneaux ---------- */
/** Dans la galerie, le point d’où la planète emplit la fenêtre ronde : debout près du second banc, dans l’axe. */
export function galleryVantage() {
  return {x: GALLERY.portal.x, y: ROTONDE.eye, z: GALLERY.benches[GALLERY.benches.length - 1]};
}

export const PLANET = {
  /** Rayon apparent, en radians : elle emplit l’oculus vue depuis l’entrée, et domine le parvis. */
  roomRadius: 8.5 * DEG,
  forecourtRadius: 14 * DEG,
  /** Dans la galerie : sa part de la fenêtre ronde du fond, vue du second banc — un liseré de ciel l’entoure. */
  galleryFill: 0.93,
  ringInner: 1.28,
  ringOuter: 2.32,
  tilt: 24 * DEG,
  roll: -17 * DEG
};

/**
 * Direction de la planète dans le ciel (vecteur unitaire, repère de la salle).
 * Dans la salle, elle est dans l’axe de l’oculus vu depuis l’entrée : on la découvre en levant les yeux.
 * Sur le parvis, elle se lève à côté du fronton ; écran tenu en hauteur, elle le surplombe.
 * Dans la galerie, elle se lève dans l’axe de la nef : du seuil, la fenêtre ronde du fond n’en montre qu’un
 * éclat ; près du second banc, elle l’emplit ; plus près encore, ses anneaux apparaissent.
 */
export function planetDirection(where = "salle", aspect = 1.6) {
  if (where === "galerie") {
    const from = galleryVantage();
    const x = -from.x;
    const y = GALLERY.window.y - from.y;
    const z = GALLERY.farZ - from.z;
    const length = Math.hypot(x, y, z);
    return {x: x / length, y: y / length, z: z / length};
  }
  if (where === "parvis") {
    const tall = aspect < 1;
    const azimuth = (tall ? -8 : -30) * DEG;
    const elevation = (tall ? 50 : 33) * DEG;
    const flat = Math.cos(elevation);
    return {x: flat * Math.sin(azimuth), y: Math.sin(elevation), z: -flat * Math.cos(azimuth)};
  }
  const start = startPose();
  const x = -start.x;
  const y = DOME.topY - ROTONDE.eye;
  const z = -start.z;
  const length = Math.hypot(x, y, z);
  return {x: x / length, y: y / length, z: z / length};
}

/** Rayon apparent de la planète (radians) selon l’endroit d’où on la regarde. */
export function planetRadius(where = "salle") {
  if (where === "parvis") return PLANET.forecourtRadius;
  if (where === "galerie") {
    const from = galleryVantage();
    const distance = Math.hypot(from.x, GALLERY.window.y - from.y, GALLERY.farZ - from.z);
    return Math.atan(GALLERY.window.radius / distance) * PLANET.galleryFill;
  }
  return PLANET.roomRadius;
}
