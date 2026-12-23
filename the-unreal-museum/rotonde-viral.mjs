/**
 * Rotonde Pilote — logique de partage et de jeu, sans DOM ni WebGL.
 * Liens directs vers une œuvre, jour/nuit, néon éphémère par lien, chasse aux éclats,
 * ordre de visite à un pouce et trajectoire de la vidéo verticale.
 * Tout reste côté navigateur : aucune donnée n’est envoyée à un serveur.
 */
import {
  ROTONDE,
  ARTWORKS,
  FREE_FRAMES,
  SCULPTURES,
  NEON_PLINTH,
  ART_Y,
  wallPose,
  columnPositions,
  octagonApothem
} from "./rotonde-layout.mjs?v=20261223decor2";
import {sanitizeNeonText} from "./neon-share.mjs?v=20261219studio";

export const NEON_TTL_S = 24 * 60 * 60;
export const NEON_ROTONDE_MAX = 24;
export const HUNT_STORAGE_KEY = "tum.rotonde.eclats.v1";
export const CLIP_SECONDS = 8;
export const CLIP_SIZE = {width: 720, height: 1280};
export const PHOTO_SIZE = {width: 1080, height: 1920};
export const SHARD_REACH_M = 3.4;

function paramsOf(search) {
  if (search instanceof URLSearchParams) return search;
  return new URLSearchParams(String(search || "").replace(/^\?/, ""));
}

function bearing(x, z) {
  const a = Math.atan2(x, z);
  return a < 0 ? a + Math.PI * 2 : a;
}

/** Numéro affiché sur la plaque d’un cadre libre de la rotonde. */
export function freeFrameNumber(id) {
  const index = FREE_FRAMES.findIndex(frame => frame.id === id);
  return index < 0 ? "" : String(index + 1).padStart(2, "0");
}

/** Tous les arrêts de la salle, rangés dans le sens de la marche autour du banc. */
export function tourStops() {
  const stops = [];
  for (const art of ARTWORKS) {
    const pose = wallPose(art.wall);
    stops.push({id: art.id, kind: "artwork", angle: bearing(pose.x, pose.z)});
  }
  for (const frame of FREE_FRAMES) {
    const pose = wallPose(frame.wall);
    stops.push({id: frame.id, kind: "free", angle: bearing(pose.x, pose.z)});
  }
  for (const item of SCULPTURES) stops.push({id: item.id, kind: "sculpture", angle: bearing(item.x, item.z)});
  stops.push({id: NEON_PLINTH.id, kind: "neon", angle: bearing(NEON_PLINTH.x, NEON_PLINTH.z)});
  return stops.sort((a, b) => a.angle - b.angle || a.id.localeCompare(b.id));
}

export function tourOrder() {
  return tourStops().map(stop => stop.id);
}

/** Arrêt suivant ou précédent ; sans arrêt courant, on part du premier. */
export function tourStep(currentId, direction = 1) {
  const order = tourOrder();
  const index = order.indexOf(currentId);
  if (index < 0) return direction < 0 ? order[order.length - 1] : order[0];
  return order[(index + (direction < 0 ? -1 : 1) + order.length) % order.length];
}

export function knownStopIds() {
  return new Set(tourOrder());
}

/** Lien direct : ouvre la rotonde face à une œuvre précise. */
export function parseWorkParam(search) {
  const raw = paramsOf(search).get("oeuvre");
  if (!raw) return null;
  const id = String(raw).trim().toLowerCase().slice(0, 40);
  return knownStopIds().has(id) ? id : null;
}

export function workLink(id, href) {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("scene", "rotonde");
  if (knownStopIds().has(id)) url.searchParams.set("oeuvre", id);
  return url.toString();
}

/** Jour de 7 h à 19 h, nuit le reste du temps, à l’heure de l’appareil du visiteur. */
export function phaseForHour(hour) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return "jour";
  return h >= 7 && h < 19 ? "jour" : "nuit";
}

export function resolvePhase(search, date = new Date()) {
  const forced = String(paramsOf(search).get("heure") || "").trim().toLowerCase();
  if (forced === "jour" || forced === "nuit") return forced;
  return phaseForHour(date.getHours());
}

/** Couleurs de tube proposées. L’or se débloque en réunissant les cinq éclats. */
export const NEON_COLORS = {
  rose: {label: "Rose", tube: 0xff6aa8, glow: 0xf0589c},
  bleu: {label: "Bleu glacier", tube: 0x6fd0ff, glow: 0x3aa8f0},
  blanc: {label: "Blanc chaud", tube: 0xfff0dc, glow: 0xffd9a8},
  ambre: {label: "Ambre", tube: 0xffac4a, glow: 0xf08a2a},
  vert: {label: "Menthe", tube: 0x6ff5b0, glow: 0x2fd088},
  or: {label: "Or", tube: 0xf6c860, glow: 0xf2b84a, locked: true}
};
export const NEON_DEFAULT_COLOR = "rose";

/** Couleur demandée si elle existe ; l’or seulement s’il est débloqué. */
export function neonColorId(raw, goldUnlocked = false) {
  const id = String(raw || "").trim().toLowerCase();
  if (!Object.hasOwn(NEON_COLORS, id)) return NEON_DEFAULT_COLOR;
  if (NEON_COLORS[id].locked && !goldUnlocked) return NEON_DEFAULT_COLOR;
  return id;
}

/** Texte de néon accepté par la rotonde : glyphes de la police, une ligne, 24 signes. */
export function rotondeNeonText(raw) {
  return sanitizeNeonText(String(raw ?? "").replace(/\n/g, " ")).replace(/\n/g, " ").slice(0, NEON_ROTONDE_MAX).trim();
}

/**
 * Néon éphémère : le lien porte le texte et son heure d’extinction.
 * Seules les personnes qui ouvrent le lien voient ce néon. Rien n’est publié dans la salle.
 */
export function neonLink(text, {now = Date.now(), gold = false, color = NEON_DEFAULT_COLOR} = {}, href) {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("scene", "rotonde");
  url.searchParams.set("msg", rotondeNeonText(text) || NEON_PLINTH.text);
  url.searchParams.set("fin", String(Math.floor(now / 1000) + NEON_TTL_S));
  const tint = gold ? "or" : neonColorId(color, true);
  if (tint === "or") url.searchParams.set("or", "1");
  else if (tint !== NEON_DEFAULT_COLOR) url.searchParams.set("c", tint);
  return url.toString();
}

export function parseNeonLink(search, now = Date.now()) {
  const params = paramsOf(search);
  if (!params.has("msg")) return {state: null, text: "", until: 0, gold: false, color: NEON_DEFAULT_COLOR};
  const text = rotondeNeonText(params.get("msg"));
  const fin = Number(params.get("fin"));
  const nowS = Math.floor(now / 1000);
  // Une échéance absente, illisible ou plus lointaine que 24 h n’allume rien.
  const valid = Boolean(text) && Number.isInteger(fin) && fin > nowS && fin - nowS <= NEON_TTL_S;
  return {
    state: valid ? "allume" : "eteint",
    text: valid ? text : "",
    until: valid ? fin * 1000 : 0,
    gold: valid && params.get("or") === "1",
    // Un lien reçu peut montrer un néon d’or : c’est celui de la personne qui l’a débloqué.
    color: !valid ? NEON_DEFAULT_COLOR : params.get("or") === "1" ? "or" : neonColorId(params.get("c"), false)
  };
}

/** « 18:42 », ou « demain à 09:05 » quand l’extinction tombe le lendemain. */
export function neonUntilLabel(until, now = Date.now()) {
  const end = new Date(until);
  const start = new Date(now);
  const hh = String(end.getHours()).padStart(2, "0");
  const mm = String(end.getMinutes()).padStart(2, "0");
  const sameDay = end.getFullYear() === start.getFullYear() && end.getMonth() === start.getMonth() && end.getDate() === start.getDate();
  return sameDay ? `${hh}:${mm}` : `demain à ${hh}:${mm}`;
}

/** Cinq éclats d’or cachés dans la salle. Positions fixes, dérivées du plan. */
export function shardSpots() {
  const column = columnPositions()[2];
  const out = Math.hypot(column.x, column.z) || 1;
  const framed = ARTWORKS.find(art => art.id === "ocean-interface") || ARTWORKS[0];
  const top = wallPose(framed.wall);
  const ledge = wallPose(7);
  const vase = SCULPTURES.find(item => item.id === "vase") || SCULPTURES[0];
  const away = Math.hypot(vase.x, vase.z) || 1;
  return [
    {id: "eclat-colonne", x: column.x + column.x / out * 0.52, y: 0.42, z: column.z + column.z / out * 0.52},
    {id: "eclat-cadre", x: top.x + top.nx * 0.5, y: ART_Y + framed.h / 2 + 0.62, z: top.z + top.nz * 0.5},
    {id: "eclat-lumiere", x: 0, y: 3.35, z: 0},
    {id: "eclat-socle", x: vase.x + vase.x / away * 0.6, y: 0.3, z: vase.z + vase.z / away * 0.6},
    {id: "eclat-plinthe", x: ledge.x + ledge.nx * 0.5 + Math.cos(ledge.angle) * 2.3, y: 0.42, z: ledge.z + ledge.nz * 0.5 - Math.sin(ledge.angle) * 2.3}
  ];
}

export function shardIds() {
  return shardSpots().map(spot => spot.id);
}

/** Ne garde que des identifiants connus, sans doublon. Les données du navigateur ne sont pas fiables. */
export function normalizeHunt(raw) {
  let list = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      list = [];
    }
  }
  if (!Array.isArray(list)) return [];
  const known = shardIds();
  return known.filter(id => list.includes(id));
}

export function collectShard(found, id) {
  const next = normalizeHunt([...normalizeHunt(found), id]);
  return next;
}

export function huntComplete(found) {
  return normalizeHunt(found).length === shardIds().length;
}

export function shardInReach(spot, x, z) {
  return Math.hypot(spot.x - x, spot.z - z) <= SHARD_REACH_M;
}

/* ---------- Qualité adaptée à l’appareil ---------- */
export const QUALITY_TIERS = ["haute", "moyenne", "legere"];
export const QUALITY_FLOOR_FPS = 24;

/** `?qualite=` impose un niveau ; sinon le téléphone part en « moyenne », l’ordinateur en « haute ». */
export function resolveQuality(search, mobile) {
  const forced = String(paramsOf(search).get("qualite") || "").trim().toLowerCase();
  if (QUALITY_TIERS.includes(forced)) return {tier: forced, auto: false};
  return {tier: mobile ? "moyenne" : "haute", auto: true};
}

export function lowerQuality(tier) {
  const index = QUALITY_TIERS.indexOf(tier);
  return index < 0 || index >= QUALITY_TIERS.length - 1 ? null : QUALITY_TIERS[index + 1];
}

/**
 * Deux fenêtres de mesure de suite sous le plancher : on descend d’un niveau.
 * Une fenêtre qui contient une longue pause (onglet masqué, chargement) ne compte pas.
 */
export function shouldLowerQuality(windows) {
  const usable = (Array.isArray(windows) ? windows : []).filter(item => item && item.longestGapMs < 2500 && item.frames > 0);
  if (usable.length < 2) return false;
  return usable.slice(-2).every(item => item.frames * 1000 / item.spanMs < QUALITY_FLOOR_FPS);
}

function smooth(t) {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
}

/**
 * Caméra de la vidéo verticale : un arc autour du banc, le regard fixé sur l’œuvre,
 * puis un arrêt devant elle. `t` va de 0 à 1.
 */
export function clipCamera(t, end, target) {
  const k = smooth(Math.min(1, Math.max(0, t) / 0.78));
  const endAngle = Math.atan2(end.x, end.z);
  const endRadius = Math.hypot(end.x, end.z);
  const limit = octagonApothem() - 0.4;
  const startRadius = Math.min(limit, Math.max(endRadius, 3.1));
  const angle = endAngle + (1 - k) * 1.9;
  const radius = startRadius + (endRadius - startRadius) * k;
  const hold = Math.max(0, (t - 0.78) / 0.22);
  // Léger travelling avant pendant l’arrêt, sans dépasser l’œuvre.
  const push = smooth(hold) * 0.22;
  const x = Math.sin(angle) * radius;
  const z = Math.cos(angle) * radius;
  const dx = target.x - x;
  const dz = target.z - z;
  const dist = Math.hypot(dx, dz) || 1;
  const step = Math.min(push, Math.max(0, dist - 1.2));
  return {
    x: x + dx / dist * step,
    y: ROTONDE.eye + (1 - k) * 0.85,
    z: z + dz / dist * step,
    lookX: target.x,
    lookY: (target.y ?? 1.7) + (1 - k) * 0.25,
    lookZ: target.z,
    signature: smooth((t - 0.62) / 0.16)
  };
}

/** Types vidéo essayés dans l’ordre : MP4 pour le partage sur téléphone, WebM sinon. */
export const CLIP_MIME_TYPES = [
  "video/mp4;codecs=avc1.42E01E",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm"
];

export function pickClipMime(isSupported) {
  if (typeof isSupported !== "function") return "";
  return CLIP_MIME_TYPES.find(type => {
    try {
      return isSupported(type);
    } catch {
      return false;
    }
  }) || "";
}

export function clipFileName(id, mime) {
  const safe = String(id || "rotonde").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "rotonde";
  return `the-unreal-museum-${safe}.${String(mime).startsWith("video/mp4") ? "mp4" : "webm"}`;
}
