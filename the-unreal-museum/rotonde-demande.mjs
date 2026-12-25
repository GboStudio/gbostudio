/**
 * Rotonde Pilote — demandes du visiteur, sans DOM ni WebGL :
 * la pré-réservation préparée dans la salle, et le contrôle d’un modèle 3D posé sur le socle libre.
 * La pré-réservation reprend mot pour mot celle de l’accueil du musée : même résumé, même adresse,
 * toujours en français, et rien n’est transmis à un serveur.
 */
export const RESERVE_MAILTO = "contact.gbostudio@gmail.com";
export const RESERVE_SUBJECT = "The Unreal Museum — pré-réservation fondateur";
export const RESERVE_LIMITS = {email: 120, name: 80, note: 500, tried: 80};

/** Les formats de l’accueil, dans le même ordre. Le libellé du résumé reste celui du site, en français. */
export const RESERVE_FORMATS = [
  {id: "frame", label: "Cadre mural fondateur"},
  {id: "neon", label: "Stèle néon 3D"},
  {id: "brand", label: "Partenariat / Marque"},
  {id: "special", label: "Demande spéciale"}
];

function clean(value, max) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Demande nettoyée : une ligne par champ, longueurs bornées, format connu ou vide. */
export function reservationRequest(raw = {}) {
  const format = RESERVE_FORMATS.find(item => item.id === raw.format);
  return {
    email: clean(raw.email, RESERVE_LIMITS.email),
    name: clean(raw.name, RESERVE_LIMITS.name),
    format: format ? format.id : "",
    note: clean(raw.note, RESERVE_LIMITS.note),
    tried: clean(raw.tried, RESERVE_LIMITS.tried),
    // Un cadre choisi dans la galerie n’est pas forcément un essai : la ligne du résumé le dit autrement.
    place: raw.place === true
  };
}

/** Première erreur à montrer, sous forme de clé de texte ; chaîne vide si tout est bon. */
export function reservationError(request) {
  // Le nom d’abord, comme dans la fiche. L’e-mail est facultatif : la demande part de la messagerie du visiteur,
  // qui porte déjà son adresse ; s’il en écrit une, elle doit être lisible.
  if (!request.name) return "reserve.errName";
  if (request.email && (request.email.indexOf("@") < 1 || /\s/.test(request.email))) return "reserve.errEmail";
  if (!request.format) return "reserve.errFormat";
  return "";
}

/** Le résumé de l’accueil, plus la ligne qui dit ce qui a été essayé dans la Rotonde. */
export function reservationSummary(request) {
  const format = RESERVE_FORMATS.find(item => item.id === request.format);
  const lines = [
    "Pré-réservation — The Unreal Museum",
    "E-mail : " + (request.email || "—"),
    "Nom ou marque : " + request.name,
    "Format souhaité : " + (format ? format.label : "—"),
    "Note / lien : " + (request.note || "—")
  ];
  if (request.tried) lines.push((request.place ? "Emplacement choisi : " : "Essai fait dans la Rotonde : ") + request.tried + ".");
  lines.push("", "Demande préparée sur la page, en attendant l’ouverture du paiement direct. Aucun paiement n’a été prélevé.");
  return lines.join("\n");
}

export function reservationMailto(text, subject = RESERVE_SUBJECT) {
  return "mailto:" + RESERVE_MAILTO + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
}

/* ---------- Demande particulière : un projet à décrire, pas un cadre à choisir ---------- */
export const SPECIAL_SUBJECT = "The Unreal Museum — demande sur mesure";
export const SPECIAL_LIMITS = {project: 800, when: 60, link: 200, min: 12, wall: 600};

/**
 * Vrai si un texte court se lit comme une date : « 14 juin 2027 », « 14/06/2027 », « été 2027 », « June 14 ».
 * La dédicace écrite sur un mur sur mesure devient alors la date souhaitée de la demande.
 */
export function looksLikeDate(text) {
  const plain = String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (plain.length > SPECIAL_LIMITS.when) return false;
  return /\b(?:19|20)\d\d\b/.test(plain)
    || /\b\d{1,2}\s*[\/.-]\s*\d{1,2}\b/.test(plain)
    || /\b\d{1,2}(?:er)?\s+(?:janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec|jan|feb|mar|apr|may|jun|jul|aug)/.test(plain)
    || /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b/.test(plain);
}
/** Les exemples à toucher. Le libellé du résumé reste en français, comme le reste de la demande. */
export const SPECIAL_KINDS = [
  // Un seul vocabulaire : les usages qu’illustrent les quatre murs sur mesure de la galerie, puis tout le reste
  // (salle privée, œuvre en volume, très grand format…), qui se décrit dans le projet.
  {id: "mariage", label: "Mariage"},
  {id: "naissance", label: "Naissance"},
  {id: "hommage", label: "Hommage"},
  {id: "lancement", label: "Lancement ou marque"},
  {id: "autre", label: "Autre projet"}
];

/** Demande particulière nettoyée : types connus, dans l’ordre de la liste, projet et date bornés. */
export function specialRequest(raw = {}) {
  const wanted = new Set(Array.isArray(raw.kinds) ? raw.kinds.map(String) : []);
  return {
    name: clean(raw.name, RESERVE_LIMITS.name),
    email: clean(raw.email, RESERVE_LIMITS.email),
    kinds: SPECIAL_KINDS.filter(item => wanted.has(item.id)).map(item => item.id),
    project: clean(raw.project, SPECIAL_LIMITS.project),
    when: clean(raw.when, SPECIAL_LIMITS.when),
    link: clean(raw.link, SPECIAL_LIMITS.link),
    // Ce que le visiteur a essayé sur un mur sur mesure (« Mur 01, triptyque »), s’il vient de là.
    tried: clean(raw.tried, RESERVE_LIMITS.tried),
    // Le lien qui repeint le mur tel qu’il l’a composé : une adresse entière, sans espace, ou rien.
    wall: /^https?:\/\/\S+$/.test(String(raw.wall ?? "")) && String(raw.wall).length <= SPECIAL_LIMITS.wall ? String(raw.wall) : ""
  };
}

/** Première erreur à montrer ; l’e-mail est facultatif (la demande part de la messagerie du visiteur). */
export function specialError(request) {
  if (!request.name) return "reserve.errName";
  if (request.project.length < SPECIAL_LIMITS.min) return "reserve.errProject";
  if (request.email && (request.email.indexOf("@") < 1 || /\s/.test(request.email))) return "reserve.errEmail";
  return "";
}

export function specialSummary(request) {
  const kinds = SPECIAL_KINDS.filter(item => request.kinds.includes(item.id)).map(item => item.label);
  const lines = [
    "Demande sur mesure — The Unreal Museum",
    "Nom ou marque : " + request.name,
    "E-mail : " + (request.email || "—"),
    "Type de projet : " + (kinds.length ? kinds.join(", ") : "—"),
    "Projet : " + request.project,
    "Date souhaitée : " + (request.when || "—"),
    "Lien (images, site) : " + (request.link || "—")
  ];
  if (request.tried) lines.push("Essai fait dans la galerie : " + request.tried + ".");
  if (request.wall) lines.push("Le mur tel qu’il a été composé (ce lien le repeint) : " + request.wall);
  lines.push("", "Demande préparée sur la page, sur devis. Aucun paiement n’a été prélevé.");
  return lines.join("\n");
}

/** Format proposé d’office selon ce que le visiteur vient d’essayer. */
export function reservationFormatFor(kind) {
  if (kind === "free" || kind === "wall") return "frame";
  if (kind === "neon") return "neon";
  if (kind === "special") return "special";
  return "";
}

/* ---------- Modèle 3D du visiteur ---------- */
export const MODEL_MAX_BYTES = 20 * 1024 * 1024;
export const MODEL_MAX_TRIANGLES = 400000;
/** Adresse vide : tout ce qu’un modèle voudrait aller chercher ailleurs est remplacé par elle. */
export const MODEL_BLOCKED_URL = "data:application/octet-stream;base64,";

/** « glb », « stl », ou chaîne vide si le fichier n’est pas accepté (extension, poids). */
export function modelKind(name, size) {
  const bytes = Number(size);
  if (!(bytes > 0) || bytes > MODEL_MAX_BYTES) return "";
  const match = String(name || "").toLowerCase().match(/\.(glb|stl)$/);
  return match ? match[1] : "";
}

/** Un modèle n’a le droit de lire que ce qu’il contient déjà : jamais une adresse du réseau. */
export function modelUrl(url) {
  return /^(blob:|data:)/i.test(String(url || "")) ? url : MODEL_BLOCKED_URL;
}

/** Échelle qui fait tenir le modèle sur le socle : hauteur et emprise bornées, jamais d’agrandissement démesuré. */
export function modelScale(size, maxHeight = 0.95, maxFootprint = 0.74) {
  const height = Number(size?.y);
  const footprint = Math.max(Number(size?.x), Number(size?.z));
  if (!(height > 0) || !(footprint > 0)) return 1;
  return Math.min(maxHeight / height, maxFootprint / footprint);
}
