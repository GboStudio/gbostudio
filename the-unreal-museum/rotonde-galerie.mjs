/**
 * Rotonde Pilote — la galerie, sans DOM ni WebGL : où sont ses modules de mur, quels cadres ils portent,
 * et ce qu’ils coûtent.
 *
 * Rien n’est inventé ici : la suite des formats vient de `gallery-mix.js` (34 modules à réserver, 4 modules
 * partenaires), le découpage des cadres et les tarifs de `commerce-model.mjs`. Les tarifs restent une
 * DÉMONSTRATION : aucune réservation ni aucun paiement ne part de cette salle.
 */
import "./gallery-mix.js?v=20261226reel21";
import {DEFAULT_COMMERCE_CONFIG, WALL_FORMATS, makeWallSlots, wallPrice} from "./commerce-model.mjs?v=20261226reel21";
import {GALLERY, ROTONDE} from "./rotonde-layout.mjs?v=20261226reel21";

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
/* ---------- Collection d’ouverture : des tableaux peints par le musée, pour que la nef ne soit pas vide ---------- */
/**
 * Chaque œuvre naît d’un mot, par le même peintre que les tableaux de prénom : rien n’est téléchargé.
 * Le cadre qu’elle occupe reste libre — l’image d’un visiteur prend sa place. Serrée près du portail
 * (la visite commence devant une œuvre), plus rare ensuite : plus de la moitié des cadres restent vides,
 * et tout mur à plusieurs cadres en garde au moins un vide.
 */
export const GALLERY_COLLECTION = [
  {module: 5, slot: 1, word: "Solstice"},
  {module: 7, slot: 1, word: "Écume"},
  {module: 7, slot: 4, word: "Cosmos"},
  {module: 10, slot: 2, word: "Vertige"},
  {module: 10, slot: 3, word: "Lueur"},
  {module: 11, slot: 1, word: "Mirage"},
  {module: 12, slot: 1, word: "Brume"},
  {module: 12, slot: 3, word: "Vestige"},
  {module: 12, slot: 6, word: "Songe"},
  {module: 12, slot: 8, word: "Rivage"},
  {module: 15, slot: 2, word: "Orage"},
  {module: 15, slot: 3, word: "Silence"},
  {module: 16, slot: 2, word: "Zénith"},
  {module: 17, slot: 5, word: "Opale"},
  {module: 17, slot: 7, word: "Givre"},
  {module: 18, slot: 1, word: "Abysse"},
  {module: 21, slot: 3, word: "Oasis"},
  {module: 22, slot: 1, word: "Tempête"},
  {module: 23, slot: 4, word: "Saphir"},
  {module: 26, slot: 2, word: "Marée"},
  {module: 26, slot: 7, word: "Étincelle"},
  {module: 27, slot: 1, word: "Horizon"},
  {module: 28, slot: 2, word: "Crépuscule"},
  {module: 30, slot: 3, word: "Fugue"},
  {module: 31, slot: 1, word: "Infini"},
  {module: 32, slot: 2, word: "Méridien"},
  {module: 32, slot: 5, word: "Écho"},
  {module: 32, slot: 8, word: "Élan"},
  {module: 32, slot: 11, word: "Nacre"},
  {module: 32, slot: 14, word: "Sonate"},
  {module: 34, slot: 4, word: "Poussière"},
  {module: 34, slot: 5, word: "Miroir"},
  {module: 36, slot: 2, word: "Ivresse"},
  {module: 38, slot: 2, word: "Aube"}
];

/**
 * Taille de la toile peinte pour un emplacement : paysage, portrait ou carré selon la place offerte (le
 * cadre épouse ensuite la toile), `side` pixels pour son grand côté.
 */
export function galleryPaintingSize(slot, side) {
  const ratio = slot.w / slot.h;
  const shape = ratio > 1.15 ? {w: 4, h: 3} : ratio < 0.87 ? {w: 3, h: 4} : {w: 1, h: 1};
  const scale = Math.max(64, Math.round(side)) / Math.max(shape.w, shape.h);
  return {width: Math.round(shape.w * scale), height: Math.round(shape.h * scale)};
}

/** Le premier cadre vide d’un mur (ni exemple, ni tableau de la collection) : celui qu’on propose d’abord. */
/**
 * Murs sur mesure : les quatre murs réservés, voisins du portail, montrent ce qu’une demande particulière
 * peut devenir. Chaque mur porte UNE image peinte par le musée, répartie sur plusieurs toiles encadrées.
 * Ce sont des exemples : aucun de ces murs n’a de cadre à réserver.
 * Les quatre mots sont choisis à l’œil (passe « réel 9 ») : quatre sujets, quatre couleurs, et un mot qui se lit
 * dans les étoiles de chaque composition — une ville pour un lancement, une marine d’or dont les cinq lettres
 * suivent l’arche pour un hommage, deux astres et un prénom au-dessus de chacun pour un mariage, un astre à
 * anneaux dans l’aube pour une naissance (« Alba » : l’aube).
 */
export const GALLERY_BESPOKE = [
  {module: 1, kind: "triptyque", word: "Collection", use: "lancement"},
  {module: 2, kind: "arche", word: "Merci", use: "hommage"},
  {module: 3, kind: "diptyque", word: "Toi & Moi", use: "mariage"},
  {module: 4, kind: "toile", word: "Alba", use: "naissance"}
];
/** Largeur de la moulure des toiles sur mesure (m). */
export const GALLERY_BESPOKE_BAR = 0.058;
/**
 * Hauteur d’accrochage d’un mur sur mesure (m) : il monte vers la corniche, bien au-dessus des murs à cadres
 * (2,4 m). C’est ce qui le distingue d’un « très grand format » : une pièce monumentale.
 */
export const GALLERY_BESPOKE_HEIGHT = 4.2;
/** Largeurs des toiles (m, cadre compris), écart entre elles, hauteurs, et bas de la plus basse au-dessus du bas du mur d’exposition. */
const BESPOKE_SHAPES = {
  triptyque: {widths: [0.7, 1.1, 0.7], gap: 0.08, heights: [3.7, 3.7, 3.7], bottom: 0.25},
  arche: {widths: [0.48, 0.48, 0.48, 0.48, 0.48], gap: 0.065, heights: [2.4, 3.05, 3.7, 3.05, 2.4], bottom: 0.25},
  diptyque: {widths: [1.29, 1.29], gap: 0.08, heights: [3.5, 3.5], bottom: 0.35},
  toile: {widths: [2.66], gap: 0, heights: [3.7], bottom: 0.25}
};

/**
 * La composition d’un mur sur mesure. `panels` : chaque toile, cadre compris — `along` (écart au centre du mur,
 * vers la droite de qui le regarde), `bottom` (au-dessus du bas du mur d’exposition), `w`, `h`, puis la part de
 * l’image qu’elle montre (`u0`…`v1`, de 0 à 1, `v` vers le haut). `width`, `height` : la taille de l’image
 * entière, qui continue derrière les écarts comme un paysage vu par plusieurs fenêtres.
 */
export function galleryBespokeLayout(kind, bar = GALLERY_BESPOKE_BAR) {
  const shape = Object.hasOwn(BESPOKE_SHAPES, kind) ? BESPOKE_SHAPES[kind] : null;
  if (!shape) return null;
  const total = shape.widths.reduce((sum, width) => sum + width, 0) + shape.gap * (shape.widths.length - 1);
  let edge = -total / 2;
  const frames = shape.widths.map((w, index) => {
    const frame = {along: edge + w / 2, bottom: shape.bottom, w, h: shape.heights[index]};
    edge += w + shape.gap;
    return frame;
  });
  const left = -total / 2 + bar;
  const low = shape.bottom + bar;
  const width = total - bar * 2;
  const height = Math.max(...shape.heights) - bar * 2;
  return {
    kind,
    width,
    height,
    panels: frames.map(frame => ({
      ...frame,
      u0: (frame.along - frame.w / 2 + bar - left) / width,
      u1: (frame.along + frame.w / 2 - bar - left) / width,
      v0: (frame.bottom + bar - low) / height,
      v1: (frame.bottom + frame.h - bar - low) / height
    }))
  };
}

/**
 * Une image posée sur toute une composition : elle la couvre sans se déformer, centrée, et ce qui dépasse est
 * rogné (comme un recadrage). Rend la part de l’image montrée : `repeat` et `offset`, de 0 à 1, en largeur et
 * en hauteur.
 */
export function galleryBespokeCover(layout, width, height) {
  const wall = layout.width / layout.height;
  const ratio = Number(width) > 0 && Number(height) > 0 ? width / height : wall;
  if (ratio > wall) return {repeatX: wall / ratio, repeatY: 1, offsetX: (1 - wall / ratio) / 2, offsetY: 0};
  return {repeatX: 1, repeatY: ratio / wall, offsetX: 0, offsetY: (1 - ratio / wall) / 2};
}

/**
 * La composition d’un mur sur mesure telle qu’une affiche la dessine, à plat : sa boîte (`width`, `height`, en
 * mètres), la largeur de ses moulures (`bar`) et ses toiles — `x`, `y` : le coin haut gauche du cadre dans la
 * boîte ; `sx`, `sy`, `sw`, `sh` : la part de l’image que montre la toile (de 0 à 1, depuis le haut à gauche).
 * `cover` : le cadrage de l’image sur la composition (voir `galleryBespokeCover`) ; sans lui, l’image entière.
 */
export function galleryBespokeComposition(layout, cover = null, bar = GALLERY_BESPOKE_BAR) {
  const {panels} = layout;
  const left = Math.min(...panels.map(panel => panel.along - panel.w / 2));
  const right = Math.max(...panels.map(panel => panel.along + panel.w / 2));
  const low = Math.min(...panels.map(panel => panel.bottom));
  const high = Math.max(...panels.map(panel => panel.bottom + panel.h));
  const repeatX = cover?.repeatX ?? 1;
  const repeatY = cover?.repeatY ?? 1;
  const offsetX = cover?.offsetX ?? 0;
  const offsetY = cover?.offsetY ?? 0;
  return {
    width: right - left,
    height: high - low,
    bar,
    panels: panels.map(panel => ({
      x: panel.along - panel.w / 2 - left,
      y: high - (panel.bottom + panel.h),
      w: panel.w,
      h: panel.h,
      sx: offsetX + panel.u0 * repeatX,
      // `v` monte ; une image se lit depuis le haut.
      sy: 1 - (offsetY + panel.v1 * repeatY),
      sw: (panel.u1 - panel.u0) * repeatX,
      sh: (panel.v1 - panel.v0) * repeatY
    }))
  };
}

/**
 * Les syllabes d’un mot en capitales (« COL·LEC·TION », « BOU·LAN·GE·RIE », « GUIL·LAU·ME ») : on ne coupe un
 * nom qu’entre elles. Règle simple du français écrit : une consonne seule part avec la voyelle qui suit ; deux
 * consonnes se séparent, sauf les groupes qui ne se défont pas (CH, PH, TH, GN, BL, BR…) ; de trois, la dernière
 * seule passe à la suite.
 */
export function gallerySyllables(word) {
  const letters = [...String(word)];
  const vowel = letter => /[AEIOUY]/.test(letter.normalize("NFD")[0]);
  const bound = /^(?:[BCDFGPTV][LR]|[CPT]H|GN|QU|GU)$/;
  const cuts = [];
  for (let i = 1; i < letters.length; i++) {
    if (!vowel(letters[i - 1])) continue;
    // De la voyelle `i - 1` à la voyelle suivante : `gap` consonnes.
    let next = i;
    while (next < letters.length && !vowel(letters[next])) next++;
    if (next >= letters.length) break;
    const gap = next - i;
    if (!gap) continue;
    const pair = gap >= 2 ? (letters[next - 2] + letters[next - 1]).normalize("NFD").replace(/\p{M}/gu, "") : "";
    cuts.push(gap === 1 || bound.test(pair) ? (gap === 1 ? i : next - 2) : next - 1);
    i = next;
  }
  const parts = [];
  let from = 0;
  for (const cut of cuts) {
    if (cut > from) parts.push(letters.slice(from, cut).join(""));
    from = Math.max(from, cut);
  }
  parts.push(letters.slice(from).join(""));
  return parts.filter(Boolean);
}

/**
 * Quelles lettres d’un mot vont à quelle toile d’un mur, quand le peintre l’écrit en étoiles. Rend, pour chaque
 * toile, la liste de ses lignes (vide si elle ne reçoit rien) ; une suite de lignes d’une lettre s’écrit de haut
 * en bas. `mesures` vient du peintre : la largeur de l’image, son unité, la taille de lettre la plus grande
 * (`tall`), la largeur d’un texte en hauteurs de lettre (`span`), la place de l’astre (`planetX`, de 0 à 1) et
 * la hauteur de ciel où écrire sur chaque toile (`drop(index)`).
 *
 * Un nom ne se coupe qu’aux espaces, puis aux syllabes — jamais ailleurs (la critique n° 7 lisait « MAI · SON L ·
 * UNE », « POU · R · TOU · JO · URS », « COL · LECT · ION »). Plusieurs façons de l’écrire sont essayées ; celle
 * qui donne les plus grandes lettres l’emporte, les plus naturelles à lire étant préférées à taille voisine :
 * - le nom entier sur la toile du milieu, un mot par ligne (deux lignes au plus) ;
 * - un mot par toile ; deux mots sur un triptyque : un de chaque côté ;
 * - ses syllabes réparties sur les toiles d’un triptyque (« COL · LEC · TION ») ;
 * - de haut en bas, une lettre par ligne, sur les toiles hautes et étroites (l’arche) : « POUR » et « TOUJOURS »
 *   de part et d’autre du milieu.
 * Deux cas passent avant tout : autant de lettres que de toiles (« MERCI » sur l’arche : une lettre par toile),
 * et deux prénoms (un de chaque côté, le « & » au milieu, ou avec le second sur un diptyque).
 */
export function galleryBespokeShares(text, panes, {width, unit, tall, span, planetX, drop = () => Infinity}) {
  const count = panes.length;
  const middle = (count - 1) / 2;
  const home = count % 2 ? middle : planetX < 0.5 ? count / 2 : count / 2 - 1;
  const words = text.split(" ").filter(Boolean);
  const pair = text.split(" & ");
  const down = word => [...word];
  const on = places => panes.map((pane, index) => places[index] || []);
  // (Jusqu’à la passe « réel 17 », un mot d’autant de lettres que de toiles s’écrivait une lettre par toile :
  // « M · E · R · C · I » sur l’arche, à cinq hauteurs, illisible — critique n° 8. Il suit la règle générale :
  // entier, de haut en bas, sur la toile du milieu.)
  // Deux prénoms simples : un de chaque côté. (Des prénoms composés suivent la règle générale, plus bas.)
  if (pair.length === 2 && !pair.some(name => name.includes(" "))) {
    if (count === 2) return [[pair[0]], ["& " + pair[1]]];
    if (count === 3) return [[pair[0]], ["&"], [pair[1]]];
    return on({[middle - 1]: down(pair[0]), [middle]: ["&"], [middle + 1]: down(pair[1])});
  }
  const room = pane => pane[2] * width - 2 * Math.min(unit * 0.05, pane[2] * width * 0.09);
  const sizeOf = shares => Math.min(tall, ...shares.map((rows, index) => (rows.length ? Math.min(room(panes[index]) / Math.max(...rows.map(span)), drop(index) / (rows.length * 1.6 - 0.6)) : Infinity)));
  // Deux lignes au plus sur une toile : au-delà, les mots se regroupent, au plus près de la moitié.
  let lines = words;
  if (words.length > 2) {
    let cut = 1;
    for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(" ").length - text.length / 2) < Math.abs(words.slice(0, cut).join(" ").length - text.length / 2)) cut = i;
    lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
  }
  // Les façons d’écrire, chacune avec sa préférence (1 : la plus naturelle à lire).
  // (À taille égale, la première de la liste l’emporte : un mot par toile avant tout.)
  const ways = words.length === count ? [[words.map(word => [word]), 1]] : [];
  ways.push([on({[home]: lines}), 1]);
  if (words.length === 2 && count === 3) ways.push([[[words[0]], [], [words[1]]], 0.95]);
  if (count === 3 || (words.length > 1 && words.length < count && count < 4)) {
    // Les morceaux qu’on peut séparer : les mots, puis les syllabes du plus long. On remplit les toiles dans
    // l’ordre, chacune jusqu’à sa part de la largeur totale.
    const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
    const pieces = words.flatMap(word => (word === longest ? gallerySyllables(word).map((part, index, all) => ({part, glue: index < all.length - 1})) : [{part: word, glue: false}]));
    if (pieces.length >= count && words.length < count) {
      const whole = panes.reduce((sum, pane) => sum + pane[2], 0);
      const total = pieces.reduce((sum, piece) => sum + piece.part.length, 0);
      const spread = [];
      let at = 0;
      let passed = 0;
      let done = 0;
      panes.forEach((pane, index) => {
        passed += pane[2];
        let row = "";
        while (at < pieces.length && (index === count - 1 || !row || done + pieces[at].part.length / 2 <= passed / whole * total) && pieces.length - at > count - 1 - index - (row ? 0 : 1)) {
          row += pieces[at].part + (pieces[at].glue ? "" : " ");
          done += pieces[at].part.length;
          at++;
        }
        spread.push(row.trim() ? [row.trim()] : []);
      });
      if (spread.every(rows => rows.length)) ways.push([spread, 0.8]);
    }
  }
  // De haut en bas : un mot seul sur la toile du milieu ; plusieurs, de part et d’autre.
  // (Sur un triptyque, deux lignes au milieu passent avant l’écriture de haut en bas, à contre-habitude.)
  const upright = count > 3 ? 0.6 : 0.4;
  if (words.length === 1) ways.push([on({[home]: down(words[0])}), upright]);
  else if (words.length <= count) {
    const first = count % 2 && words.length % 2 === 0 ? middle - words.length / 2 : Math.floor((count - words.length) / 2);
    const places = {};
    words.forEach((word, index) => {
      // Un nombre pair de mots sur un nombre impair de toiles : la toile du milieu reste libre.
      places[first + index + (count % 2 && words.length % 2 === 0 && index >= words.length / 2 ? 1 : 0)] = down(word);
    });
    ways.push([on(places), upright]);
    // Deux mots sur une arche : le plus long peut aussi prendre la toile du milieu, la plus haute.
    if (words.length === 2 && count > 3) {
      ways.push([on({[middle]: down(words[0]), [middle + 1]: down(words[1])}), 0.55]);
      ways.push([on({[middle - 1]: down(words[0]), [middle]: down(words[1])}), 0.55]);
    }
  }
  return ways.reduce((best, way) => (sizeOf(way[0]) * way[1] > sizeOf(best[0]) * best[1] ? way : best))[0];
}

/**
 * Les toiles d’une composition, en parts de l’image entière depuis son coin haut gauche (`[x, y, largeur,
 * hauteur]`) : le peintre y répartit le mot écrit en étoiles, sans qu’une lettre tombe entre deux toiles.
 */
export const galleryBespokePanes = layout => layout.panels.map(panel => [panel.u0, 1 - panel.v1, panel.u1 - panel.u0, panel.v1 - panel.v0]);

/** Taille de la toile peinte d’un mur sur mesure, en points : `side` est son plus grand côté. */
export function galleryBespokeSize(layout, side) {
  const longest = Math.max(64, Math.round(side));
  const ratio = layout.width / layout.height;
  return ratio >= 1 ? {width: longest, height: Math.round(longest / ratio)} : {width: Math.round(longest * ratio), height: longest};
}

export function galleryFirstFree(module) {
  const slots = gallerySlots(module);
  const held = new Set([
    ...GALLERY_COLLECTION.filter(item => item.module === module.number).map(item => item.slot),
    ...GALLERY_EXAMPLES.filter(item => item.module === module.number).map(item => item.slot)
  ]);
  const free = slots.find(slot => !held.has(slot.ordinal));
  return free ? free.ordinal : 1;
}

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
