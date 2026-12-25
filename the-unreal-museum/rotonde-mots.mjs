/**
 * Rotonde Pilote — filtre de mots.
 * Module pur. Il refuse un texte injurieux, haineux, menaçant ou publicitaire avant qu’il ne s’affiche
 * (néon, titre et description d’une image) et quand il arrive par un lien partagé.
 *
 * Ce filtre tourne dans le navigateur : il arrête le tout-venant, pas une personne décidée à le
 * contourner, et il ne voit pas les images. Une vraie modération demandera un serveur et une relecture.
 * Les listes se complètent ici ; chaque mot y est écrit en minuscules, sans accent.
 */

/* Mots refusés quand ils forment un mot entier (le pluriel en s ou x est reconnu). */
const WORDS = new Set([
  // Français : grossièretés et insultes
  "con", "conne", "connard", "connarde", "connasse", "conard", "conasse", "pute", "putain", "ptn", "salope", "salop", "salaud",
  "salopard", "encule", "enculee", "enculer", "enfoire", "batard", "batarde", "bite", "couille", "chier", "chiotte", "merde",
  "merdeux", "emmerde", "emmerdeur", "petasse", "pouffiasse", "poufiasse", "pouffe", "grognasse", "trouduc", "fdp", "ntm", "nique",
  "niquer", "niquez", "nik", "baise", "branleur", "branleuse", "branler", "branlette", "suceuse", "nichon", "zob", "zgeg", "teub",
  "queutard", "partouze", "porno", "porn", "creve",
  // Français : propos haineux ou dégradants
  "pd", "pede", "tarlouze", "tarlouse", "tapette", "tafiole", "fiotte", "gouine", "goudou", "travelo", "negre", "negresse", "negro",
  "bougnoule", "bougnoul", "bicot", "youpin", "youpine", "youtre", "bamboula", "chinetoque", "niakoue", "niak", "crouille",
  "mongolien", "mongolienne", "triso", "nazi", "nazie", "hitler", "heil", "viol", "violeur", "violer", "pedophile", "pedo",
  // Anglais
  "cunt", "twat", "wanker", "bastard", "slut", "pussy", "kike", "spic", "chink", "gook", "wetback", "tranny", "dyke", "retarded",
  "rapist", "paedo", "kys", "milf", "dildo", "jizz", "bollocks", "handjob"
]);

/* Débuts de mot sans équivoque : « enculés », « saloperie », « fucking »… */
const STEMS = ["encul", "salop", "connard", "connass", "petass", "pouffias", "bougnoul", "tarlouz", "niquer", "emmerd", "cunt", "slut", "porn"];

/* Morceaux refusés où qu’ils soient dans un mot. */
const PARTS = ["fuck", "shit", "bitch", "asshole", "arsehole", "whore", "nigg", "faggot", "cocksuck", "dickhead", "blowjob", "putain"];

/* Mots innocents que les règles ci-dessus attraperaient à tort. */
const INNOCENT = new Set(["salopette", "salopettes", "scunthorpe", "shitake", "shiitake", "shitakes", "shiitakes"]);

/* Tournures : menaces, appels à la haine, insultes en plusieurs mots (texte sans accent, mots séparés d’un espace). */
const GROUPS = "juif|juive|juifs|juives|arabe|arabes|noir|noire|noirs|noires|blanc|blanche|blancs|blanches|chinois|chinoise|asiat|asiatique|asiatiques|rom|roms|gitan|gitane|gitans|musulman|musulmane|musulmans|chretien|chretienne|chretiens|homo|homos|lesbienne|lesbiennes|gay|gays|trans|handicape|handicapee|handicapes|gros|grosse|pauvre|pauvres|etranger|etrangere|etrangers|immigre|immigree|immigres|francais|francaise|femme|femmes|fille|filles";
const PHRASES = [
  new RegExp(`\\bsales? (${GROUPS})\\b`),
  new RegExp(`\\b(mort|dehors) (au|aux|les) (${GROUPS})\\b`),
  /\bfils de (pute|putain|chien|chienne)\b/,
  /\b(ta|sa|vos|ton|votre) (mere|race|grand mere|soeur) la (pute|chienne|salope)\b/,
  /\bnique (ta|sa|ton|son|vos|leur|la|les) \w+/,
  /\bva te faire (foutre|enculer|mettre)\b/,
  /\b(ferme )?(ta|vos) gueules?\b/,
  /\bje vais (te|vous|le|la|les) (tuer|buter|crever|violer|frapper)\b/,
  /\bva (mourir|crever|te pendre|te tuer)\b/,
  /\b(tue|suicide|pends) toi\b/,
  /\bheil hitler\b|\bsieg heil\b|\bwhite power\b/,
  /\bkill (yourself|urself|your self|you)\b|\bgo die\b|\bsuck my\b|\beat shit\b|\bjerk off\b/
];

/* Suites sans espaces, pour les tournures écrites collées ou lettre à lettre. */
const SQUASHED = ["filsdepute", "niquetamere", "niquetarace", "vatefairefoutre", "killyourself", "motherfucker"];

const LEET = {"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "\u20AC": "e"};

/** Texte ramené à ses lettres : minuscules, sans accent, chiffres et signes lus comme les lettres qu’ils imitent. */
export function plainText(text) {
  let out = "";
  for (const ch of String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()) out += LEET[ch] ?? ch;
  return out.replace(/\u0153/g, "oe").replace(/\u00E6/g, "ae");
}

function tokens(plain) {
  const raw = plain.split(/[^a-z]+/).filter(Boolean);
  // « c o n n a r d » : des lettres isolées qui se suivent forment un mot.
  const out = [];
  let spelled = "";
  for (const token of raw) {
    if (token.length === 1) {
      spelled += token;
      continue;
    }
    if (spelled.length >= 3) out.push(spelled);
    spelled = "";
    out.push(token);
  }
  if (spelled.length >= 3) out.push(spelled);
  return out;
}

/** Variantes d’un mot : tel quel, puis ses lettres étirées ramenées à deux et à une (« coooon », « connnnard »). */
function variants(token) {
  return new Set([token, token.replace(/(.)\1{2,}/g, "$1$1"), token.replace(/(.)\1{2,}/g, "$1")]);
}

function rudeToken(token) {
  if (INNOCENT.has(token)) return false;
  for (const form of variants(token)) {
    if (WORDS.has(form)) return true;
    if (form.length > 3 && /[sx]$/.test(form) && WORDS.has(form.slice(0, -1))) return true;
    if (STEMS.some(stem => form.startsWith(stem))) return true;
    if (PARTS.some(part => form.includes(part))) return true;
  }
  return false;
}

const LINK = /(https?:\/\/|www\.)|\b[a-z0-9-]{2,}\.(com|fr|net|org|io|co|me|app|xyz|shop|biz|info|ru|cn|tv|gg|ly|link|site|online|store)\b|[^\s@]+@[^\s@]+\.[a-z]{2,}/i;

function hasPhone(text) {
  for (const run of String(text).match(/\+?\d[\d .\-()]{6,}\d/g) || []) {
    if (run.replace(/\D/g, "").length >= 9) return true;
  }
  return false;
}

/**
 * Verdict sur un texte de visiteur.
 * `reason` vaut "mots" (injure, haine, menace) ou "lien" (adresse, courriel, numéro de téléphone).
 */
export function textVerdict(text) {
  const raw = String(text ?? "");
  if (!raw.trim()) return {ok: true, reason: ""};
  if (LINK.test(raw) || hasPhone(raw)) return {ok: false, reason: "lien"};
  const plain = plainText(raw);
  const list = tokens(plain);
  if (list.some(rudeToken)) return {ok: false, reason: "mots"};
  const spaced = list.join(" ");
  if (PHRASES.some(pattern => pattern.test(spaced))) return {ok: false, reason: "mots"};
  const squashed = plain.replace(/[^a-z]+/g, "");
  if (SQUASHED.some(part => squashed.includes(part))) return {ok: false, reason: "mots"};
  return {ok: true, reason: ""};
}

/** Vrai si le texte peut s’afficher dans la salle. */
export function isCleanText(text) {
  return textVerdict(text).ok;
}

/**
 * Titre ou description saisis par un visiteur : une ligne, sans caractère de contrôle, longueur bornée.
 * Le texte n’est jamais interprété : il sera posé avec `textContent` ou dessiné sur une plaque.
 */
export function cleanCaption(raw, max = 60) {
  const text = String(raw ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s{2,}/g, " ").trim();
  return [...text].slice(0, Math.max(0, max)).join("").trim();
}

/* ---------- « de Léa », « d’Inès » ---------- */

/** Prénoms courants dont le h est muet : on écrit « d’Hugo », mais « de Hamza » ou « de Harry ». */
const SILENT_H = /^h(?:ugo|elen[ea]?|enri|enriette|enry|ortense|erve|ubert|onore|onorine|ippolyte|eloise|ector|orace|ilaire|yacinthe|uguette|ermine|ermione|adrien|omere)(?![a-z])/;

/**
 * « de » devant un nom, élidé comme on le dit : « d’Inès », « d’Yves », « d’Hugo » — mais « de Léa », « de Yanis »,
 * « de Hamza ». Le nom lui-même n’est pas modifié.
 */
export function ofName(name) {
  const text = String(name ?? "").trim();
  const plain = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const elided = /^[aeiouœæ]/.test(plain) || /^y[^aeiouy]/.test(plain) || SILENT_H.test(plain);
  return (elided ? "d’" : "de ") + text;
}
