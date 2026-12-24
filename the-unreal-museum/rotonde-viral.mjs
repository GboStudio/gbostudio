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
  NEON_SIGN,
  RING,
  FREE_PLINTH,
  ART_Y,
  FREE_Y,
  wallPose,
  columnPositions,
  octagonApothem,
  ringFront
} from "./rotonde-layout.mjs?v=20261224reel2";
import {NEON_DEFAULT_FONT, neonChars, neonFontId} from "./rotonde-polices.mjs?v=20261224reel2";
import {cleanCaption, isCleanText} from "./rotonde-mots.mjs?v=20261224reel2";
import {GALLERY_PORTAL_ID, galleryOrder} from "./rotonde-galerie.mjs?v=20261224reel2";
import {paintingKey, paintingName} from "./rotonde-peintre.mjs?v=20261224reel2";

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

/** Tous les arrêts de la salle, rangés dans le sens de la marche autour du centre. Le néon de l’anneau clôt le tour. */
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
  stops.push({id: FREE_PLINTH.id, kind: "plinth", angle: bearing(FREE_PLINTH.x, FREE_PLINTH.z)});
  stops.sort((a, b) => a.angle - b.angle || a.id.localeCompare(b.id));
  stops.push({id: NEON_SIGN.id, kind: "neon", angle: Math.PI * 2});
  return stops;
}

/** Ordre de visite d’une salle : la Rotonde par défaut, ou la galerie. */
export function tourOrder(room = "rotonde") {
  return room === "galerie" ? galleryOrder() : tourStops().map(stop => stop.id);
}

/** Salle d’un arrêt : les modules et le portail de la galerie sont dans la galerie, tout le reste dans la Rotonde. */
export function roomOfStop(id) {
  return id === GALLERY_PORTAL_ID || galleryOrder().includes(id) ? "galerie" : "rotonde";
}

/**
 * Arrêt suivant ou précédent, sans jamais changer de salle. Sans arrêt courant dans la salle,
 * on part du premier (ou du dernier en reculant).
 */
export function tourStep(currentId, direction = 1, room = roomOfStop(currentId)) {
  const order = tourOrder(room);
  const index = order.indexOf(currentId);
  if (index < 0) return direction < 0 ? order[order.length - 1] : order[0];
  return order[(index + (direction < 0 ? -1 : 1) + order.length) % order.length];
}

/** Tout ce vers quoi un lien direct peut mener : les arrêts de la Rotonde et les modules de la galerie. */
export function knownStopIds() {
  return new Set([...tourOrder(), ...galleryOrder()]);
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

/* ---------- Tableau de prénom : le mot voyage dans le lien, le tableau se repeint à l’arrivée ---------- */

/**
 * Un mot que le musée accepte de peindre : nettoyé, non vide une fois ramené à ses lettres, et propre
 * (même filtre que le néon et les titres). Renvoie le mot à afficher, ou une chaîne vide.
 */
export function paintableName(text) {
  const name = paintingName(text);
  if (!name || !paintingKey(name) || /https?:|www\.|[<>]/i.test(name)) return "";
  return isCleanText(name) ? name : "";
}

/** Lien direct vers un tableau de prénom : `?scene=rotonde&tableau=Léa`. */
export function nameLink(name, href) {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("scene", "rotonde");
  const clean = paintableName(name);
  if (clean) url.searchParams.set("tableau", clean);
  return url.toString();
}

/** Le prénom porté par un lien reçu, ou rien s’il est vide, trop long une fois nettoyé, ou refusé par le filtre. */
export function parseNameParam(search) {
  const raw = paramsOf(search).get("tableau");
  return raw ? paintableName(raw) || null : null;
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

/** Texte de néon accepté par la rotonde : lettres, chiffres, ponctuation simple, 24 signes. */
export function rotondeNeonText(raw) {
  return neonChars(raw, NEON_ROTONDE_MAX);
}

/** Vrai si ce texte de néon peut s’allumer dans la salle (ni injure, ni adresse). */
export function neonAllowed(text) {
  return isCleanText(text);
}

/**
 * Néon éphémère : le lien porte le texte et son heure d’extinction.
 * Seules les personnes qui ouvrent le lien voient ce néon. Rien n’est publié dans la salle.
 */
export function neonLink(text, {now = Date.now(), gold = false, color = NEON_DEFAULT_COLOR, font = NEON_DEFAULT_FONT} = {}, href) {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("scene", "rotonde");
  const clean = rotondeNeonText(text);
  url.searchParams.set("msg", clean && neonAllowed(clean) ? clean : NEON_SIGN.text);
  url.searchParams.set("fin", String(Math.floor(now / 1000) + NEON_TTL_S));
  const tint = gold ? "or" : neonColorId(color, true);
  if (tint === "or") url.searchParams.set("or", "1");
  else if (tint !== NEON_DEFAULT_COLOR) url.searchParams.set("c", tint);
  const style = neonFontId(font);
  if (style !== NEON_DEFAULT_FONT) url.searchParams.set("p", style);
  return url.toString();
}

export function parseNeonLink(search, now = Date.now()) {
  const params = paramsOf(search);
  if (!params.has("msg")) return {state: null, text: "", until: 0, gold: false, color: NEON_DEFAULT_COLOR, font: NEON_DEFAULT_FONT};
  const text = rotondeNeonText(params.get("msg"));
  const fin = Number(params.get("fin"));
  const nowS = Math.floor(now / 1000);
  // Une échéance absente, illisible ou plus lointaine que 24 h n’allume rien.
  // Un texte injurieux reçu par lien n’allume rien non plus : la salle garde son néon d’origine.
  const valid = Boolean(text) && neonAllowed(text) && Number.isInteger(fin) && fin > nowS && fin - nowS <= NEON_TTL_S;
  return {
    state: valid ? "allume" : "eteint",
    text: valid ? text : "",
    until: valid ? fin * 1000 : 0,
    gold: valid && params.get("or") === "1",
    // Un lien reçu peut montrer un néon d’or : c’est celui de la personne qui l’a débloqué.
    color: !valid ? NEON_DEFAULT_COLOR : params.get("or") === "1" ? "or" : neonColorId(params.get("c"), false),
    font: valid ? neonFontId(params.get("p")) : NEON_DEFAULT_FONT
  };
}

/** « 18:42 », ou « demain à 09:05 » quand l’extinction tombe le lendemain. */
export function neonUntilLabel(until, now = Date.now(), tomorrow = "demain à") {
  const end = new Date(until);
  const start = new Date(now);
  const hh = String(end.getHours()).padStart(2, "0");
  const mm = String(end.getMinutes()).padStart(2, "0");
  const sameDay = end.getFullYear() === start.getFullYear() && end.getMonth() === start.getMonth() && end.getDate() === start.getDate();
  return sameDay ? `${hh}:${mm}` : `${tomorrow} ${hh}:${mm}`;
}

/* ---------- Chasse du jour : cinq éclats d’or, un chrono, des cachettes qui changent ---------- */
export const HUNT_STATE_KEY = "tum.rotonde.chasse.v2";
export const HUNT_SIZE = 5;
const LEGACY_SHARDS = ["eclat-colonne", "eclat-cadre", "eclat-lumiere", "eclat-socle", "eclat-plinthe"];

/** Jour local au format AAAA-MM-JJ. */
export function dayKey(date = new Date()) {
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function behind(point, distance, y) {
  const away = Math.hypot(point.x, point.z) || 1;
  return {x: point.x + point.x / away * distance, y, z: point.z + point.z / away * distance};
}

function ledge(wall, along, y = 0.42) {
  const pose = wallPose(wall);
  return {x: pose.x + pose.nx * 0.5 + Math.cos(pose.angle) * along, y, z: pose.z + pose.nz * 0.5 - Math.sin(pose.angle) * along};
}

function aboveFrame(wall, centerY, height) {
  const pose = wallPose(wall);
  return {x: pose.x + pose.nx * 0.5, y: centerY + height / 2 + 0.55, z: pose.z + pose.nz * 0.5};
}

/** Toutes les cachettes possibles, dérivées du plan. Cinq sont tirées chaque jour. */
export function shardPool() {
  const columns = columnPositions();
  const ocean = ARTWORKS.find(art => art.id === "ocean-interface") || ARTWORKS[0];
  const freeB = FREE_FRAMES.find(frame => frame.id === "free-b") || FREE_FRAMES[0];
  const item = id => SCULPTURES.find(entry => entry.id === id) || SCULPTURES[0];
  return [
    {id: "eclat-colonne", ...behind(columns[2], 0.52, 0.42)},
    {id: "eclat-cadre", ...aboveFrame(ocean.wall, ART_Y, ocean.h)},
    {id: "eclat-lumiere", x: 0, y: RING.y + RING.outer + 0.3, z: 0},
    {id: "eclat-socle", ...behind(item("vase"), 0.6, 0.3)},
    {id: "eclat-plinthe", ...ledge(7, 2.3)},
    {id: "eclat-colonne-b", ...behind(columns[5], 0.52, 0.42)},
    {id: "eclat-colonne-c", ...behind(columns[7], 0.52, 0.42)},
    {id: "eclat-corniche", ...aboveFrame(freeB.wall, FREE_Y, freeB.h)},
    {id: "eclat-neon", x: -ringFront().x * 1.75, y: 0.86, z: -ringFront().z * 1.75},
    {id: "eclat-buste", ...behind(item("bust"), 0.6, 0.3)},
    {id: "eclat-cheval", ...behind(item("horse"), 0.6, 0.3)},
    {id: "eclat-anneau", x: 1.55, y: 0.86, z: 1.25},
    {id: "eclat-plinthe-b", ...ledge(2, -2.2)}
  ];
}

function hashText(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Les cinq cachettes d’un jour donné : le même tirage pour tout le monde, différent d’un jour à l’autre. */
export function shardSpots(day = dayKey()) {
  const pool = shardPool();
  let seed = hashText("rotonde:" + day) || 1;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, HUNT_SIZE);
}

export function shardIds(day = dayKey()) {
  return shardSpots(day).map(spot => spot.id);
}

function parseStored(raw) {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * État de la chasse pour un jour donné. Les données du navigateur ne sont pas fiables :
 * identifiants inconnus, doublons, dates et durées aberrantes sont écartés.
 * L’or reste acquis d’un jour à l’autre ; l’ancienne chasse terminée le donne aussi.
 */
export function normalizeHuntState(raw, day = dayKey(), legacyRaw = null) {
  const data = parseStored(raw);
  const source = data && typeof data === "object" && !Array.isArray(data) ? data : {};
  const legacy = parseStored(legacyRaw);
  const legacyGold = Array.isArray(legacy) && LEGACY_SHARDS.every(id => legacy.includes(id));
  const sameDay = source.day === day;
  const ids = shardIds(day);
  const list = sameDay && Array.isArray(source.found) ? source.found : [];
  const found = ids.filter(id => list.includes(id));
  const number = value => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
  const startedAt = sameDay && found.length ? number(source.startedAt) : 0;
  const complete = found.length === ids.length;
  const finishedMs = sameDay && complete ? Math.min(number(source.finishedMs), 24 * 3600 * 1000) : 0;
  const bestMs = sameDay ? Math.min(number(source.bestMs), 24 * 3600 * 1000) : 0;
  return {day, found, startedAt, finishedMs, bestMs, gold: source.gold === true || legacyGold || complete};
}

/** Un éclat de plus. Le chrono part au premier et s’arrête au cinquième. */
export function huntCollect(state, id, now = Date.now()) {
  const ids = shardIds(state.day);
  if (!ids.includes(id) || state.found.includes(id)) return state;
  const found = ids.filter(entry => entry === id || state.found.includes(entry));
  const startedAt = state.startedAt || now;
  const complete = found.length === ids.length;
  const finishedMs = complete ? Math.max(1, now - startedAt) : 0;
  const bestMs = complete ? (state.bestMs ? Math.min(state.bestMs, finishedMs) : finishedMs) : state.bestMs;
  return {...state, found, startedAt, finishedMs, bestMs, gold: state.gold || complete};
}

/** Rejouer : la partie du jour repart de zéro, le meilleur temps et l’or restent. */
export function huntReset(state) {
  return {...state, found: [], startedAt: 0, finishedMs: 0};
}

export function huntComplete(state) {
  return Boolean(state) && state.found.length === HUNT_SIZE;
}

/** Durée lisible : 0:47, 12:05, 1:02:03. */
export function formatChrono(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const s = String(total % 60).padStart(2, "0");
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/* ---------- Zoom sur une œuvre ---------- */
export const ZOOM_MAX = 4;
export const ZOOM_TAP = 2.6;

export function clampZoom(zoom) {
  const z = Number(zoom);
  return Number.isFinite(z) ? Math.max(1, Math.min(ZOOM_MAX, z)) : 1;
}

/** Champ vertical, en degrés, pour un zoom donné. */
export function zoomFov(baseFovDeg, zoom) {
  return 2 * Math.atan(Math.tan(baseFovDeg * Math.PI / 360) / clampZoom(zoom)) * 180 / Math.PI;
}

/**
 * Décentrement maximal de l’objectif en zoom, en tangentes : la vue zoomée reste
 * à l’intérieur de l’image de départ.
 */
export function zoomShiftLimit(baseFovDeg, aspect, zoom) {
  const z = clampZoom(zoom);
  const tanV = Math.tan(baseFovDeg * Math.PI / 360);
  const tanH = tanV * Math.max(0.2, aspect);
  return {x: tanH * (1 - 1 / z), y: tanV * (1 - 1 / z)};
}

/* ---------- Cadrage d’une œuvre : objectif décentré, comme en photo d’architecture ---------- */
/**
 * Décentrement de l’objectif (en tangentes) qui place une œuvre au milieu de la zone libre de l’écran.
 * La caméra reste à l’horizontale, face à l’œuvre : les verticales restent droites, un tableau reste
 * un rectangle. `rise` est la hauteur du centre de l’œuvre au-dessus de l’œil, divisée par le recul ;
 * `area.cx` et `area.cy` sont le milieu de la zone libre, en fractions de l’écran depuis le coin haut gauche.
 */
export function frameLens(rise, tanH, tanV, area = {cx: 0.5, cy: 0.5}) {
  return {x: (0.5 - area.cx) * 2 * tanH, y: rise - (0.5 - area.cy) * 2 * tanV};
}

/** Position à l’écran (fractions, origine en haut à gauche) d’une direction donnée en tangentes. */
export function lensScreen(dirX, dirY, lens, tanH, tanV) {
  return {x: 0.5 + (dirX - lens.x) / (2 * tanH), y: 0.5 - (dirY - lens.y) / (2 * tanV)};
}

/* ---------- Regard au gyroscope ---------- */
function quatMultiply(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
}

/**
 * Direction du regard pour une orientation de téléphone (angles en radians, comme
 * l’événement deviceorientation une fois converti). Téléphone tenu droit : assiette nulle.
 */
export function devicePose(alpha, beta, gamma, screenAngle = 0) {
  const x = beta;
  const y = alpha;
  const z = -gamma;
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  // Angles d’Euler dans l’ordre YXZ.
  let q = [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3];
  // La caméra regarde par le dos du téléphone, pas par son sommet.
  q = quatMultiply(q, [-Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
  q = quatMultiply(q, [0, 0, Math.sin(-screenAngle / 2), Math.cos(-screenAngle / 2)]);
  const [qx, qy, qz, qw] = q;
  // Vecteur (0, 0, -1) tourné par le quaternion.
  const fx = -2 * (qx * qz + qw * qy);
  const fy = -2 * (qy * qz - qw * qx);
  const fz = -(1 - 2 * (qx * qx + qy * qy));
  return {yaw: Math.atan2(-fx, -fz), pitch: Math.asin(Math.max(-1, Math.min(1, fy)))};
}

/* ---------- Apprentissage en trois gestes ---------- */
export const COACH_KEY = "tum.rotonde.gestes.v1";
export const COACH_STEPS = ["look", "walk", "work"];

/** Gestes déjà faits, dans l’ordre des étapes. Un geste inconnu ne compte pas. */
export function coachAdvance(done, gesture) {
  const list = Array.isArray(done) ? done : [];
  return COACH_STEPS.filter(step => step === gesture || list.includes(step));
}

/** Prochaine étape à montrer, ou null quand tout est su. */
export function coachCurrent(done) {
  const list = Array.isArray(done) ? done : [];
  return COACH_STEPS.find(step => !list.includes(step)) || null;
}

export function shardInReach(spot, x, z) {
  return Math.hypot(spot.x - x, spot.z - z) <= SHARD_REACH_M;
}

/* ---------- Entrée par le portail ---------- */
export const ENTRANCE_SEEN_KEY = "tum.rotonde.entree.v1";

/**
 * Le portail se joue une fois par session. Jamais sur un lien direct vers une œuvre ou un néon,
 * ni quand le visiteur a demandé moins de mouvement. `?entree=non` le coupe, `?entree=oui` le rejoue.
 */
export function shouldPlayEntrance({search = "", reducedMotion = false, seen = false, hasTarget = false} = {}) {
  const forced = String(paramsOf(search).get("entree") || "").trim().toLowerCase();
  if (forced === "non") return false;
  if (hasTarget || reducedMotion) return false;
  if (forced === "oui") return true;
  return !seen;
}

/* ---------- Accrochage d’une image dans un cadre libre ---------- */
export const HANG_SECONDS = 2.6;
/** Part de la vidéo de partage à laquelle l’image apparaît dans le cadre. */
export const CLIP_REVEAL_AT = 0.68;

/** État de l’accrochage après `seconds` : l’image se pose, le cadre s’embrase puis retombe. */
export function hangState(seconds) {
  const t = Math.max(0, Number(seconds) || 0);
  const appear = smooth(t / 0.9);
  const flare = t < 0.22 ? smooth(t / 0.22) : Math.max(0, 1 - smooth((t - 0.22) / 1.9));
  return {
    opacity: appear,
    scale: 0.955 + 0.045 * appear,
    flare,
    done: t >= HANG_SECONDS
  };
}

/** Plus grande taille qui tient dans le cadre sans déformer l’image. */
export function containSize(imageWidth, imageHeight, maxWidth, maxHeight) {
  const iw = Number(imageWidth);
  const ih = Number(imageHeight);
  if (!(iw > 0) || !(ih > 0) || !(maxWidth > 0) || !(maxHeight > 0)) return {w: maxWidth, h: maxHeight};
  const scale = Math.min(maxWidth / iw, maxHeight / ih);
  return {w: iw * scale, h: ih * scale};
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

/* ---------- Cadre libre : il prend les proportions de l’image ---------- */

/**
 * Taille de la toile d’un cadre libre pour une image donnée : mêmes proportions que l’image,
 * la plus grande possible dans l’emprise du cadre d’origine agrandie de `stretch`, sans jamais déborder
 * de la cimaise. Une image très allongée est bornée (`limit`) : le lin fait alors passe-partout.
 */
export function frameFit(imageW, imageH, frame, {stretch = 1.18, limit = 2.4} = {}) {
  const w = Number(imageW);
  const h = Number(imageH);
  if (!(w > 0) || !(h > 0)) return {w: frame.w, h: frame.h, ratio: frame.w / frame.h};
  const ratio = Math.max(1 / limit, Math.min(limit, w / h));
  // Même surface de toile qu’au départ, dans la limite de la cimaise.
  const area = frame.w * frame.h;
  let width = Math.sqrt(area * ratio);
  let height = width / ratio;
  const maxW = frame.w * stretch;
  const maxH = frame.h * stretch;
  const scale = Math.min(1, maxW / width, maxH / height);
  width *= scale;
  height *= scale;
  return {w: Math.round(width * 1000) / 1000, h: Math.round(height * 1000) / 1000, ratio};
}

/* ---------- Titre et description d’une image accrochée ---------- */

export const CAPTION_TITLE_MAX = 40;
export const CAPTION_TEXT_MAX = 120;

/**
 * Titre et description saisis par le visiteur : nettoyés, bornés, refusés s’ils sont injurieux ou
 * publicitaires. `error` vaut "" ou la raison du refus ("mots", "lien").
 */
export function captionOf(rawTitle, rawText) {
  const title = cleanCaption(rawTitle, CAPTION_TITLE_MAX);
  const text = cleanCaption(rawText, CAPTION_TEXT_MAX);
  for (const value of [title, text]) {
    if (!value) continue;
    if (!isCleanText(value)) return {title: "", text: "", error: isCleanText(value.replace(/\S+@\S+|https?:\S+|www\.\S+/gi, "")) ? "lien" : "mots"};
  }
  return {title, text, error: ""};
}

/* ---------- Fin de visite ---------- */

/** Vrai quand tous les arrêts de la salle ont été vus au moins une fois. */
export function tourComplete(seen) {
  const visited = seen instanceof Set ? seen : new Set(seen || []);
  return tourOrder().every(id => visited.has(id));
}

/** Lien propre vers la salle : ni œuvre, ni néon personnel ; la langue demandée est gardée. */
export function roomLink(href) {
  const url = new URL(href);
  const lang = url.searchParams.get("lang");
  url.search = "";
  url.hash = "";
  url.searchParams.set("scene", "rotonde");
  if (lang === "en" || lang === "fr") url.searchParams.set("lang", lang);
  return url.toString();
}

/* ---------- Navigateur interne d’une appli ---------- */
/**
 * Nom de l’appli quand la page est ouverte dans son navigateur interne (TikTok, Instagram…), sinon "".
 * Dans ces navigateurs, un téléchargement peut échouer sans rien dire : la visite propose alors autre chose.
 * "appli" désigne un navigateur interne non reconnu.
 */
export function inAppBrowser(userAgent) {
  const ua = String(userAgent || "");
  if (/musical_ly|BytedanceWebview|TikTok|trill_\d/i.test(ua)) return "TikTok";
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB|FB4A/.test(ua)) return "Facebook";
  if (/Snapchat/i.test(ua)) return "Snapchat";
  if (/LinkedInApp/i.test(ua)) return "LinkedIn";
  if (/Pinterest/i.test(ua)) return "Pinterest";
  if (/\bLine\//.test(ua)) return "Line";
  // Vue web Android sans nom d’appli.
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return "appli";
  return "";
}
