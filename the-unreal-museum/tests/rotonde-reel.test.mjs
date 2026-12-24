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
  assert.match(gallery, /const hungIn = \(entry, slot\) => entry\.arts\.has\(slot\.ordinal\) \|\| Boolean\(entry\.example && entry\.example\.slot === slot && entry\.example\.mesh\.visible\) \|\| Boolean\(entry\.collection\.get\(slot\.ordinal\)\?\.mesh\.visible\) \|\| Boolean\(entry\.bespoke\?\.mesh\);/);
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
  // Un mur sur mesure a son bouton : il ouvre la demande particulière.
  assert.match(gallery, /label: t\("gallery\.partnerAsk"\), run: \(\) => \(app\.openReserve \? app\.openReserve\(\{kind: "special"\}\)/);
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
