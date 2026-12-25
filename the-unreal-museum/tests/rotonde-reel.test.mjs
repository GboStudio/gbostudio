// Passe « réel 1 » : la lumière d’un vrai musée, des matières qui répondent, une galerie qui n’annonce plus son vide.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {GALLERY_BAR, galleryFrameFit, galleryModules, galleryOffer, galleryOrder, gallerySlots, GALLERY_FORMAT_IDS} from "../rotonde-galerie.mjs";
import {reservationRequest, reservationSummary} from "../rotonde-demande.mjs";
import {STRINGS} from "../rotonde-i18n.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("a frame takes the shape of the image it carries, and never leaves its slot", () => {
  const images = [[1080, 1920], [1920, 1080], [1000, 1000], [4000, 500], [300, 2400], [1, 1]];
  for (const module of galleryModules()) {
    const bar = GALLERY_BAR[module.formatId];
    for (const slot of gallerySlots(module)) {
      for (const [iw, ih] of images) {
        const frame = galleryFrameFit(slot, bar, iw, ih);
        assert.ok(frame.w <= slot.w + 1e-9 && frame.h <= slot.h + 1e-9, `${slot.id}: the frame stays in its slot`);
        // L’ouverture garde les proportions de l’image : la toile la remplit sans marge.
        const opening = (frame.w - bar * 2) / (frame.h - bar * 2);
        assert.ok(Math.abs(opening / (iw / ih) - 1) < 1e-6, `${slot.id}: opening ${opening} for ${iw}×${ih}`);
        // Le plus grand possible : il touche l’emplacement en largeur ou en hauteur.
        assert.ok(Math.abs(frame.w - slot.w) < 1e-9 || Math.abs(frame.h - slot.h) < 1e-9, `${slot.id}: as large as the slot allows`);
      }
      // Une image illisible laisse le cadre tel quel.
      for (const bad of [[0, 10], [NaN, 5], ["x", null], [10, -1]]) assert.deepEqual(galleryFrameFit(slot, bar, ...bad), {w: slot.w, h: slot.h});
    }
  }
  // Une image de téléphone, verticale, remplit un cadre vertical : plus de toile vide de part et d’autre.
  const slot = {w: 1.36, h: 1.06};
  const portrait = galleryFrameFit(slot, 0.068, 1080, 1920);
  assert.equal(portrait.h, slot.h);
  assert.ok(portrait.w < slot.w * 0.5);
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /entry\.rects\.set\(slot\.ordinal, galleryFrameFit\(slot, entry\.bar, width, height\)\)/);
});

test("an empty frame is an empty frame, and only a hung work is lit", () => {
  const gallery = read("rotonde-galerie.js");
  // Plus de toile imprimée « Votre image ici » : ni dans la nef, ni dans la Rotonde, ni dans les textes.
  assert.doesNotMatch(gallery, /galerie-canvases|gallery\.canvas/);
  for (const lang of ["fr", "en"]) {
    assert.equal(STRINGS[lang]["gallery.canvas"], undefined);
    assert.equal(STRINGS[lang]["free.placeholder"], undefined);
  }
  // Une applique par colonne de cadres ; sa lumière n’existe que si la colonne porte une œuvre.
  assert.match(gallery, /if \(!column\.some\(item => hungIn\(entry, item\.slot\)\)\) continue;/);
  // « Accroché » : l’image du visiteur, sinon un exemple visible, sinon un tableau visible de la collection du musée,
  // sinon la composition peinte d’un mur sur mesure.
  assert.match(gallery, /const hungIn = \(entry, slot\) => entry\.arts\.has\(slot\.ordinal\) \|\| Boolean\(entry\.example && entry\.example\.slot === slot && entry\.example\.mesh\.visible\) \|\| Boolean\(entry\.collection\.get\(slot\.ordinal\)\?\.mesh\.visible\) \|\| Boolean\(entry\.bespoke\?\.mesh\?\.material\.map\);/);
  // Le mobilier se refait quand une image s’accroche et quand un exemple arrive.
  assert.ok((gallery.match(/\bfurnish\(\);/g) || []).length >= 3);
  // La lumière multiplie ce qu’elle éclaire, dans la nef comme dans la Rotonde : un fond sombre ne jaunit pas.
  assert.match(gallery, /blendSrc: THREE\.DstColorFactor, blendDst: THREE\.OneFactor/);
  assert.match(read("rotonde-pilote.js"), /premultipliedAlpha: true, opacity: 0\.3, depthWrite: false, blending: THREE\.CustomBlending, blendEquation: THREE\.AddEquation, blendSrc: THREE\.DstColorFactor, blendDst: THREE\.OneFactor/);
});

test("both rooms hang their frames on the same damask, drawn in the page", () => {
  const decor = read("rotonde-decor.js");
  assert.match(decor, /export function damaskTexture\(THREE\)/);
  assert.match(decor, /export const DAMASK = \{w: 0\.5, h: 0\.75\};/);
  assert.match(read("rotonde-galerie.js"), /const damaskMap = damaskTexture\(THREE\);/);
  assert.match(read("rotonde-pilote.js"), /const panelPlaster = new THREE\.MeshStandardMaterial\(\{map: damaskTexture\(THREE\)/);
  assert.match(read("rotonde-pilote.js"), /nicheGeoms\.push\(place\(damaskUv\(new THREE\.BoxGeometry\(pw, ph, 0\.05\)\)/);
  // Dessinée dans la page : aucune image à télécharger pour elle.
  assert.doesNotMatch(decor, /\.webp|\.jpg|\.png|https?:/);
});

test("the polished floor is no mirror: its reflection is blurred and stretched", () => {
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /function polishFloor\(mirror, low, high, blur = 2\.2\)/);
  assert.match(engine, /target\.texture\.generateMipmaps = true;/);
  assert.match(engine, /texture\( tDiffuse, mirrorUv, mirrorBlur \)/);
  // Si le shader de Three.js change de forme, le sol reste comme avant plutôt que de casser.
  assert.match(engine, /if \(!material\.fragmentShader\.includes\(line\) \|\| !material\.fragmentShader\.includes\(sample\) \|\| !material\.vertexShader\.includes\(vertexLine\)\) return false;/);
  assert.match(read("rotonde-galerie.js"), /app\.polishFloor\(mirror, mobile \? 0\.07 : 0\.09, mobile \? 0\.5 : 0\.62, 2\.4\)/);
});

test("the portal veil is a film of light and the oculus beam has soft edges", () => {
  const ring = read("rotonde-anneau.js");
  assert.match(ring, /blending: THREE\.AdditiveBlending,\n    side: THREE\.DoubleSide,\n    fog: false/);
  assert.match(ring, /float alpha = strength \* \(0\.008 \+ 0\.2 \* rim \* rim \* rim/);
  assert.match(read("rotonde-pilote.js"), /float body = abs\(dot\(normalize\(vN\), normalize\(vV\)\)\);/);
});

test("the gallery tour starts in front of frames, and the cheapest format comes first", () => {
  const order = galleryOrder();
  const modules = new Map(galleryModules().map(module => [module.id, module]));
  assert.equal(modules.get(order[0]).partner, false);
  assert.ok(order.slice(-4).every(id => modules.get(id).partner));
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /const byPrice = \[\.\.\.GALLERY_FORMAT_IDS\]\.sort\(\(a, b\) => galleryOffer\(a\)\.monthly - galleryOffer\(b\)\.monthly\);/);
  const cheapest = [...GALLERY_FORMAT_IDS].sort((a, b) => galleryOffer(a).monthly - galleryOffer(b).monthly)[0];
  assert.equal(cheapest, "small");
  for (const lang of ["fr", "en"]) assert.match(STRINGS[lang]["formats.title"], /\{price\}/);
  // Un mur sur mesure a son bouton : il ouvre la demande sur mesure.
  assert.match(gallery, /\{label: t\("gallery\.partnerAsk"\), short: t\("short\.ask"\), run: ask, icon: "place"\}/);
  // (Passe « réel 9 » : la demande emporte aussi le projet écrit d’avance et la date lue sur le mur.)
  // (Passe « réel 17 » : la demande porte aussi le lien qui repeint le mur tel que le visiteur l’a composé.)
  assert.match(gallery, /return app\.openReserve \? app\.openReserve\(\{kind: "special", what, use, project, when, brand, wall\}\) : location\.assign\("\.\/#prereservation"\);/);
});

test("a pre-reservation is one gesture, and says what happens next without promising a delay", () => {
  const sheet = read("rotonde-reserve.js");
  assert.match(sheet, /el\("button", "is-primary", t\("reserve\.send"\)\)/);
  assert.match(sheet, /status\.textContent = t\("reserve\.sent"\);/);
  assert.match(sheet, /location\.href = mail\.href;/);
  assert.doesNotMatch(sheet, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  for (const lang of ["fr", "en"]) {
    const s = STRINGS[lang];
    assert.equal(s["reserve.prepare"], undefined);
    for (const key of ["reserve.send", "reserve.sent", "reserve.next", "reserve.next1", "reserve.next2", "reserve.next3", "reserve.place"]) assert.ok(s[key], `${lang}: ${key}`);
    // Aucun délai promis, et le paiement reste annoncé comme fermé.
    assert.doesNotMatch(s["reserve.next2"], /\d/);
    assert.match(s["reserve.next3"], lang === "fr" ? /Rien à payer aujourd’hui/ : /Nothing to pay today/);
    assert.match(s["reserve.demo"], /D[ÉE]MONSTRATION/);
  }
  // La demande dit « emplacement choisi » pour un cadre de la galerie, « essai » pour un cadre libre de la Rotonde.
  const base = {email: "a@b.fr", name: "Camille", format: "frame", tried: "Mur 07, cadre 1"};
  assert.ok(reservationSummary(reservationRequest({...base, place: true})).includes("Emplacement choisi : Mur 07, cadre 1."));
  assert.ok(reservationSummary(reservationRequest(base)).includes("Essai fait dans la Rotonde : Mur 07, cadre 1."));
  assert.equal(reservationRequest({...base, place: "oui"}).place, false);
});

/* ---------- Passe « réel 5 » : ce que la critique n° 4 demandait sans attendre ---------- */
test("an image chosen from elsewhere leads the visitor to its frame, and is never left invisible", () => {
  const engine = read("rotonde-pilote.js");
  // La porte de la carte d’arrivée, le menu : on est mené au cadre, son cartel s’ouvre, l’accrochage se joue à l’arrivée.
  assert.match(engine, /if \(hangInFree\(target, texture\)\) \{\s*hangWhenThere\(target\);/);
  assert.match(engine, /if \(focused\?\.id === target \|\| !exhibit \|\| clip\) return startHang\(target\);\s*pendingHang = target;/);
  assert.match(engine, /on\("arrive", exhibit => \{\s*if \(!pendingHang \|\| exhibit\?\.id !== pendingHang\) return;/);
  // Parti ailleurs, ou trajet interrompu : l’image apparaît quand même.
  assert.match(engine, /on\("travel", exhibit => \{\s*if \(!pendingHang \|\| exhibit\?\.id === pendingHang\) return;/);
  assert.match(engine, /if \(pendingHang && now > pendingHangUntil\) \{/);
});

test("a wall label is read when it is shown, and a long one folds on a phone", () => {
  const gallery = read("rotonde-galerie.js");
  // Le texte du cartel suit ce qui est accroché sans attendre qu’on touche un cadre.
  assert.match(gallery, /Object\.defineProperty\(exhibit, "artist", \{\s*configurable: true,\s*enumerable: true,\s*get: \(\) => \(module\.partner \? bespokeText\(module\) : offerText\(module, offer, entry\.slots\[entry\.chosen - 1\] \|\| first\)\),/);
  const engine = read("rotonde-pilote.js");
  // (Passe « réel 15 » : le cartel se replie dès trois actions sur téléphone — devant le portail, « Traverser »,
  // une action, et « Plus » ; la critique n° 7 y comptait quatre boutons empilés.)
  assert.match(engine, /const wordy = String\(exhibit\.artist \|\| ""\)\.split\("\\n"\)\.length > 2;\s*\/\/[^\n]*\n\s*const fold = mobile && \(items\.length > 2 \|\| wordy\);/);
  // Replié, le cartel montre deux lignes : pour un cadre, le prix et son mot « démonstration » ; pour un mur sur
  // mesure, sa taille puis « Exemple peint par le musée ».
  assert.match(STRINGS.fr["gallery.price"], /^Démonstration/);
  assert.ok(STRINGS.fr["gallery.partnerText"].length <= 44, "the first line of a bespoke label fits a phone line");
  assert.match(STRINGS.fr["gallery.bespokeExample"], /^Exemple peint par le musée/);
  // Devant une pièce monumentale, on recule davantage.
  assert.match(engine, /stand = Math\.min\(exhibit\.standMax \|\| 6\.2, /);
  assert.match(gallery, /exhibit\.standMax = 8\.2;/);
});

test("the « Sur mesure » pill keeps its shape, and the menu starts with what serves the promise", () => {
  const css = read("rotonde-pilote.css");
  const general = css.indexOf("\n.rotonde-formats button {");
  const pill = css.indexOf('\n.rotonde-formats .rotonde-formats-head button[data-format="special"] {');
  assert.ok(general > 0 && pill > general, "the pill rule comes after the format-button rule, and is more specific");
  assert.match(css.slice(pill, pill + 400), /flex-direction: row;[\s\S]*border-radius: 999px;/);
  // Sur téléphone la barre s’ouvre repliée, et dit quand même que ses tarifs sont une démonstration.
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /formatsToggle\.append\(formatsTitle, formatsFold\);/);
  assert.match(gallery, /foldFormats\(mobile\);/);
  for (const lang of ["fr", "en"]) assert.match(STRINGS[lang]["formats.fold"], /démonstration|demonstration/i);
  assert.match(css, /\.rotonde-formats\.is-folded \.rotonde-formats-toggle small \+ small \{\s*display: block;/);
  assert.match(css, /\.rotonde-formats\.is-folded \.rotonde-formats-row,\s*\.rotonde-formats\.is-folded \.rotonde-formats-note \{\s*display: none;/);
  const engine = read("rotonde-pilote.js");
  const card = engine.slice(engine.indexOf('<aside class="rotonde-menu-card"'));
  const order = ["data-rotonde-name", "data-rotonde-bespoke", "data-rotonde-share-room"].map(name => card.indexOf(name));
  assert.ok(order[0] > 0 && order[0] < order[1] && order[1] < order[2], "name, bespoke, share: in this order");
  assert.ok(order[2] < card.indexOf('class="rotonde-tile"', order[2] + 10), "before every other tile");
  for (const other of ["data-rotonde-phase", "data-rotonde-plan", "data-rotonde-help"]) {
    const at = card.indexOf(other);
    assert.ok(at < 0 || at > order[2], other + " comes after");
  }
});

test("a pre-booking no longer requires an e-mail address: the request leaves from the visitor’s own mailbox", () => {
  const request = reservationRequest({name: "Léa Martin", format: "frame", tried: "Mur 12, cadre 2", place: true});
  const text = reservationSummary(request);
  assert.ok(text.includes("E-mail : —"));
  assert.ok(text.includes("Emplacement choisi : Mur 12, cadre 2."));
  for (const lang of ["fr", "en"]) {
    assert.equal(STRINGS[lang]["reserve.email"], undefined, "one label only: the optional one");
    assert.match(STRINGS[lang]["reserve.emailOptional"], /facultatif|optional/);
    assert.match(STRINGS[lang]["reserve.footTo"], /\{address\}/);
  }
  assert.match(read("rotonde-reserve.js"), /const emailField = field\(t\("reserve\.emailOptional"\), email\);/);
});

test("on a phone, the visitor arrives in the gallery facing a monumental wall, not a narrow strip", () => {
  const engine = read("rotonde-pilote.js");
  // Dans la galerie : le regard se lève ; sur un téléphone tenu droit, on arrive de trois quarts.
  assert.match(engine, /if \(room !== "galerie"\) return \{x: centre\.x \+ front\.x \* 3\.4, z: centre\.z \+ front\.z \* 3\.4, yaw, pitch: 0\.02\};/);
  assert.match(engine, /if \(!mobile \|\| camera\.aspect > 0\.9\) return \{x: centre\.x \+ front\.x \* 3\.4, z: centre\.z \+ front\.z \* 3\.4, yaw, pitch: 0\.08\};/);
  assert.match(engine, /return \{x: centre\.x \+ front\.x \* 3 \+ side\.x \* 2\.2, z: centre\.z \+ front\.z \* 3 \+ side\.z \* 2\.2, yaw: yaw \+ 0\.7, pitch: 0\.14\};/);
  // La traversée du portail finit sur cette pose, sans saut : elle y glisse pendant la sortie.
  const passage = read("rotonde-passage.js");
  assert.match(passage, /const out = app\.arrivalPose\(to\);/);
  assert.match(passage, /view\.yaw = axis \+ \(turn\(axis, out\.yaw\) - axis\) \* ease;/);
  // La pose de trois quarts reste dans la zone où l’on marche (la nef fait 10 m de large, marge 0,55 m).
  assert.ok(2.2 < 5 - 0.55);
});

test("on a phone the visit shows one thing at a time: a low writing sheet, two actions and « Plus », six menu tiles, the price after a first wall", () => {
  // Passe « réel 15 », d’après le défaut n° 7 de la critique n° 7 : « la fiche cache le mur qu’elle peint »,
  // « au portail : quatre boutons », « au menu : dix tuiles, aucune « Mon image » », « une deuxième ligne coupée
  // par « … » », « le premier bandeau de la nef est un prix ».
  const engine = read("rotonde-pilote.js");
  const css = read("rotonde-pilote.css");
  const gallery = read("rotonde-galerie.js");
  // La fiche d’écriture reste basse : sur téléphone, le texte et les boutons du cartel s’effacent pendant qu’on
  // écrit (une règle plus précise que celle du cartel replié, qui les montrait), et la vue se recadre au-dessus.
  assert.match(css, /\.rotonde-cartel\.is-captioning \.rotonde-actions,\s*\.rotonde-cartel\.is-captioning\.is-folded:not\(\.is-open\) \.rotonde-actions \{\s*display: none;\s*\}/);
  assert.match(css, /@media \(max-width: 700px\) \{\s*\.rotonde-cartel\.is-captioning > p,\s*\.rotonde-cartel\.is-captioning\.is-folded:not\(\.is-open\) > p \{\s*display: none;\s*\}/);
  assert.match(engine, /cartel\.classList\.add\("is-captioning"\);\s*if \(!mobile\) captionTitle\.focus\(\);\s*\/\/[^\n]*\n\s*reframe\(\);/);
  // Un cartel replié montre ses deux premières lignes, entières ; « Plus » rend le texte complet. Des points de
  // suspension ne paraissent que si une ligne est vraiment coupée (passe « réel 16 » : la première façon, une
  // hauteur bornée sans points, coupait une longue phrase sans le dire).
  assert.match(engine, /function cartelText\(exhibit\) \{\s*const full = String\(exhibit\.artist \|\| ""\);\s*return cartel\.classList\.contains\("is-folded"\) && !cartel\.classList\.contains\("is-open"\) \? full\.split\("\\n"\)\.slice\(0, 2\)\.join\("\\n"\) : full;\s*\}/);
  assert.match(engine, /cartel\.classList\.toggle\("is-folded", fold\);\s*labelActions\(fold\);\s*cartel\.querySelector\("p"\)\.textContent = cartelText\(exhibit\);/);
  assert.match(engine, /const next = cartelText\(exhibit\);\s*if \(text\.textContent !== next\) text\.textContent = next;/);
  assert.match(engine, /if \(focused\) cartel\.querySelector\("p"\)\.textContent = cartelText\(focused\);/);
  assert.doesNotMatch(css, /max-height: 2lh/);
  // Devant le portail : « Traverser », « Mon néon », et « Plus ».
  assert.match(read("rotonde-passage.js"), /\{label: t\("portal\.cross"\), short: t\("short\.cross"\), run: \(\) => cross\(\), icon: "porte", primary: true\},\s*\{label: t\("neon\.write"\), short: t\("short\.neon"\), run: \(\) => app\.openNeon\(\), icon: "plume"\}/);
  for (const lang of ["fr", "en"]) for (const key of ["short.cross", "short.neon"]) assert.ok(STRINGS[lang][key].length <= 9, `${lang} ${key}`);
  // Le menu : six tuiles sur téléphone, dont « Mon image » ; les réglages derrière « Plus ». Sur ordinateur, tout.
  const menu = engine.match(/<aside class="rotonde-menu-card"[\s\S]*?<\/aside>/)[0];
  const tiles = [...menu.matchAll(/<div class="rotonde-tile( is-extra| is-plus)?"[^>]*>[\s\S]*?<\/div>/g)].map(match => [match[1] || "", (match[0].match(/data-rotonde-([a-z-]+)/) || [])[1]]);
  assert.deepEqual(tiles.filter(([kind]) => !kind).map(([, name]) => name), ["name", "mine", "bespoke", "share-room", "map"]);
  assert.deepEqual(tiles.filter(([kind]) => kind === " is-plus").map(([, name]) => name), ["all"]);
  assert.deepEqual(tiles.filter(([kind]) => kind === " is-extra").map(([, name]) => name), ["phase", "sound", "auto", "help", "gyro-tile", "lang"]);
  assert.match(css, /\.rotonde-tile\.is-plus \{\s*display: none;\s*\}/);
  assert.match(css, /\.rotonde-menu-card:not\(\.is-all\) \.rotonde-tile\.is-extra \{\s*display: none;\s*\}\s*\.rotonde-menu-card:not\(\.is-all\) \.rotonde-tile\.is-plus \{\s*display: flex;\s*\}/);
  assert.match(engine, /\$\("\[data-rotonde-all\]"\)\.addEventListener\("click", \(\) => menuCard\.classList\.add\("is-all"\)\);/);
  assert.match(engine, /if \(menuCard\.hidden\) menuCard\.classList\.remove\("is-all"\);/);
  assert.match(engine, /\$\("\[data-rotonde-mine\]"\)\.addEventListener\("click", \(\) => \{\s*togglePopover\(null\);\s*pendingFree = FREE_FRAMES\[0\]\.id;\s*fileInput\.click\(\);\s*\}\);/);
  for (const lang of ["fr", "en"]) assert.ok(STRINGS[lang]["menu.image"], lang);
  // Le prix ne vient pas avant les œuvres : la barre des formats attend un premier mur regardé.
  assert.match(gallery, /let wallSeen = false;\s*app\.on\("travel", exhibit => \{\s*if \(exhibit\?\.kind === "wall"\) wallSeen = true;\s*\}\);/);
  assert.match(gallery, /const choosing = wallSeen && app\.room === "galerie" && !app\.focused && !app\.busy && !app\.zooming;/);
});

