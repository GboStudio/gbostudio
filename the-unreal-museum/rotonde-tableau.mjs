/**
 * Rotonde Pilote — l’adresse d’un tableau de prénom, sans DOM ni WebGL.
 *
 * Un tableau n’est jamais stocké : le prénom voyage dans le lien, et le même prénom donne le même tableau chez
 * tout le monde. Le prénom se place après « # » (`#tableau=Léa`) : cette partie d’une adresse reste dans le
 * navigateur, elle n’est jamais envoyée à l’hébergeur. Le lien ouvre la page du tableau (`tableau/`), très
 * légère, où il se peint en deux dimensions sans charger ni l’accueil ni la visite ; de là, un autre lien mène
 * devant le tableau accroché dans la Rotonde.
 * Module volontairement petit : c’est tout ce que la page légère charge, avec le peintre et le filtre des mots.
 */
import {paintingKey, paintingName} from "./rotonde-peintre.mjs?v=20261229reel23";
import {isCleanText} from "./rotonde-mots.mjs?v=20261229reel23";

/** Le mot tel qu’il sera peint et montré, ou une chaîne vide s’il est vide, illisible, une adresse, ou refusé par le filtre. */
export function paintableName(text) {
  const name = paintingName(text);
  if (!name || !paintingKey(name) || /https?:|www\.|[<>]/i.test(name)) return "";
  return isCleanText(name) ? name : "";
}

const paramsOf = search => (search instanceof URLSearchParams ? search : new URLSearchParams(String(search || "").replace(/^\?/, "")));

/**
 * Le prénom porté par la fin d’une adresse (`#tableau=Léa`), décodé puis filtré ; rien pour toute autre ancre.
 * `#mon-tableau=Léa` porte le même prénom : c’est le lien que suit l’auteur lui-même (voir `ownNameHash`).
 */
export function nameFromHash(hash) {
  // (Un lien offert porte, après le prénom, « &de=… » : celui qui l’offre. Il ne fait pas partie du prénom.)
  const match = String(hash || "").match(/^#?(?:mon-)?tableau=(.*?)(?:&de=[^&]*)?$/i);
  if (!match) return null;
  let raw = match[1];
  try {
    raw = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return paintableName(raw) || null;
}

/**
 * Vrai quand l’adresse dit « c’est le mien » (`#mon-tableau=Léa`) : la page du tableau l’écrit dans le lien
 * « Le voir accroché au musée » de celui qui vient de peindre son prénom. La visite l’accueille alors comme
 * l’auteur, puis remet l’adresse sous sa forme ordinaire : un lien recopié ne transmet pas ce signe.
 * Il ne change que des mots et l’ordre des boutons ; il n’ouvre aucun droit.
 */
export function ownNameHash(hash) {
  return /^#?mon-tableau=/i.test(String(hash || "")) && Boolean(nameFromHash(hash));
}

/** Le prénom porté par un lien d’avant (`?tableau=Léa`), filtré de la même façon. */
export function parseNameParam(search) {
  const raw = paramsOf(search).get("tableau");
  return raw ? paintableName(raw) || null : null;
}

/** Le prénom porté par une adresse : après « # » d’abord, sinon dans les liens d’avant. */
export function parseNameLink(search, hash) {
  return nameFromHash(hash) || parseNameParam(search);
}

/** Dossier de la page du tableau, sous l’adresse du musée. */
export const NAME_PAGE = "tableau/";

/** L’adresse du musée (son dossier), que l’on parte de l’accueil, de la visite ou de la page du tableau. */
export function museumHome(href) {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  url.pathname = url.pathname.replace(/index\.html$/, "").replace(/tableau\/$/, "");
  return url;
}

/**
 * Lien d’un tableau : la page du tableau, suivie de `#tableau=Prénom`. Un mot refusé ne laisse rien dans le
 * lien : il ouvre simplement la page, qui demande un prénom.
 */
export function nameLink(name, href, from = "") {
  const url = museumHome(href);
  url.pathname += NAME_PAGE;
  const clean = paintableName(name);
  const giver = clean ? paintableName(from) : "";
  url.hash = clean ? "tableau=" + encodeURIComponent(clean) + (giver ? "&de=" + encodeURIComponent(giver) : "") : "";
  return url.toString();
}

/**
 * Celui qui offre le tableau (« de la part de Tom »), lu dans un lien reçu et passé au même filtre qu’un
 * prénom ; "" s’il n’y en a pas ou s’il est refusé.
 */
export function giverFromHash(hash) {
  const match = String(hash || "").match(/&de=([^&]*)$/i);
  if (!match) return "";
  try {
    return paintableName(decodeURIComponent(match[1])) || "";
  } catch {
    return "";
  }
}

/**
 * Lien de la visite en 3D, devant le tableau accroché, sans rejouer l’entrée. `own` : le lien que suit celui
 * qui vient de peindre ce prénom — la visite lui dit « votre tableau », pas « le tableau de… ».
 */
export function nameVisitLink(name, href, own = false) {
  const url = museumHome(href);
  url.searchParams.set("visit", "immersive");
  url.searchParams.set("scene", "rotonde");
  const clean = paintableName(name);
  url.hash = clean ? (own ? "mon-tableau=" : "tableau=") + encodeURIComponent(clean) : "";
  return url.toString();
}

/** L’adresse du musée telle qu’on l’imprime sur une affiche : sans protocole, ni paramètres, ni barre finale. */
export function printedAddress(href) {
  const url = museumHome(href);
  return (url.host + url.pathname).replace(/\/$/, "");
}

/**
 * L’adresse imprimée sur l’affiche et le film d’un prénom : la page du tableau, pas l’accueil. Celui qui la
 * recopie arrive sur la page la plus légère du musée, celle qui lui demande son prénom.
 */
export function printedNameAddress(href) {
  return printedAddress(href) + "/" + NAME_PAGE.replace(/\/$/, "");
}

/**
 * Nom de fichier tiré d’un prénom : les accents ramenés à leur lettre, lettres et chiffres reliés par des tirets
 * (« Léa & Tom » → « lea-tom »). Un fichier « tableau-lea-tom.jpg » se retrouve mieux que « tableau-l-a-tom.jpg ».
 */
export function nameFileSlug(name) {
  return String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prenom";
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

/** Le navigateur du téléphone, à nommer à qui est dans une application : « Safari », « Chrome », ou "" ailleurs. */
export function ownBrowser(userAgent) {
  const ua = String(userAgent || "");
  if (/iPhone|iPad|iPod/.test(ua)) return "Safari";
  if (/Android/.test(ua)) return "Chrome";
  return "";
}
