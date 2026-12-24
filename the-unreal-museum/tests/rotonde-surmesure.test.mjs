/**
 * Demande particulière (« sur mesure ») : un projet à décrire, pas un cadre à choisir.
 * Elle part de la messagerie du visiteur, comme la pré-réservation : rien n’est transmis à un serveur.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {
  RESERVE_LIMITS,
  RESERVE_MAILTO,
  RESERVE_SUBJECT,
  SPECIAL_KINDS,
  SPECIAL_LIMITS,
  SPECIAL_SUBJECT,
  reservationMailto,
  specialError,
  specialRequest,
  specialSummary
} from "../rotonde-demande.mjs";
import {STRINGS} from "../rotonde-i18n.mjs";
import {
  DISPLAY,
  GALLERY_BESPOKE,
  GALLERY_BESPOKE_BAR,
  GALLERY_COLLECTION,
  GALLERY_EXAMPLES,
  galleryBespokeLayout,
  galleryBespokeSize,
  galleryModules,
  gallerySlots
} from "../rotonde-galerie.mjs";
import {paintingPlan, paintingUnit} from "../rotonde-peintre.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = name => readFileSync(join(root, name), "utf8");

test("a special request keeps only known kinds, in the list’s order, and bounded text", () => {
  const request = specialRequest({
    name: "  Atelier\u0000 Lune  ",
    email: " lune@exemple.fr ",
    kinds: ["marque", "inconnu", "grand", "marque", 12],
    project: "Une salle\nentière pour une exposition de " + "x".repeat(2000),
    when: "Printemps " + "2027 ".repeat(40)
  });
  assert.equal(request.name, "Atelier Lune");
  assert.equal(request.email, "lune@exemple.fr");
  assert.deepEqual(request.kinds, ["grand", "marque"]);
  assert.equal(request.project.length, SPECIAL_LIMITS.project);
  assert.doesNotMatch(request.project, /[\u0000-\u001f]/);
  assert.equal(request.when.length, SPECIAL_LIMITS.when);
  // Rien d’inattendu ne casse la demande.
  assert.deepEqual(specialRequest(), {name: "", email: "", kinds: [], project: "", when: ""});
  assert.deepEqual(specialRequest({kinds: "grand"}).kinds, []);
  assert.equal(specialRequest({name: "n".repeat(500)}).name.length, RESERVE_LIMITS.name);
});

test("a special request needs a name and a described project; the e-mail is optional but must be valid", () => {
  const project = "Un triptyque de trois mètres pour un lancement.";
  assert.equal(specialError(specialRequest({})), "reserve.errName");
  assert.equal(specialError(specialRequest({name: "Lune"})), "reserve.errProject");
  assert.equal(specialError(specialRequest({name: "Lune", project: "Trop court"})), "reserve.errProject");
  assert.equal(specialError(specialRequest({name: "Lune", project})), "");
  assert.equal(specialError(specialRequest({name: "Lune", project, email: "lune@exemple.fr"})), "");
  assert.equal(specialError(specialRequest({name: "Lune", project, email: "@exemple"})), "reserve.errEmail");
  assert.equal(specialError(specialRequest({name: "Lune", project, email: "lu ne@exemple.fr"})), "reserve.errEmail");
  for (const key of ["reserve.errName", "reserve.errProject", "reserve.errEmail"]) {
    assert.ok(STRINGS.fr[key] && STRINGS.en[key], key);
  }
});

test("the summary is written in French, on quotation, and leaves from the visitor’s own mailbox", () => {
  const request = specialRequest({
    name: "Atelier Lune",
    kinds: ["salle", "evenement"],
    project: "Une salle privée pour une soirée de lancement.",
    when: "Mars 2027"
  });
  const text = specialSummary(request);
  const lines = text.split("\n");
  assert.equal(lines[0], "Demande particulière — The Unreal Museum");
  assert.ok(lines.includes("Nom ou marque : Atelier Lune"));
  assert.ok(lines.includes("E-mail : —"));
  assert.ok(lines.includes("Type de projet : Salle privée, Événement"));
  assert.ok(lines.includes("Projet : Une salle privée pour une soirée de lancement."));
  assert.ok(lines.includes("Date souhaitée : Mars 2027"));
  assert.match(lines.at(-1), /sur devis\. Aucun paiement n’a été prélevé\.$/);
  assert.ok(specialSummary(specialRequest({name: "A", project: "Un projet décrit ici."})).includes("Type de projet : —"));
  // Aucun prix n’est promis dans une demande sur devis.
  assert.doesNotMatch(text, /€|\d+\s*euros/i);
  const mailto = reservationMailto(text, SPECIAL_SUBJECT);
  assert.ok(mailto.startsWith("mailto:" + RESERVE_MAILTO + "?subject=" + encodeURIComponent(SPECIAL_SUBJECT) + "&body="));
  assert.equal(decodeURIComponent(mailto.split("&body=")[1]), text);
  // La pré-réservation garde son propre objet.
  assert.ok(reservationMailto("x").includes("subject=" + encodeURIComponent(RESERVE_SUBJECT) + "&"));
  assert.notEqual(SPECIAL_SUBJECT, RESERVE_SUBJECT);
});

test("every kind of special project has its label in both languages", () => {
  assert.ok(SPECIAL_KINDS.length >= 4);
  assert.equal(new Set(SPECIAL_KINDS.map(item => item.id)).size, SPECIAL_KINDS.length);
  for (const item of SPECIAL_KINDS) {
    assert.equal(STRINGS.fr[`reserve.kind.${item.id}`], item.label, item.id);
    assert.ok(STRINGS.en[`reserve.kind.${item.id}`], item.id);
  }
});

test("a special request can be made from everywhere: the menu, the format bar, a partner wall", () => {
  const engine = read("rotonde-pilote.js");
  const gallery = read("rotonde-galerie.js");
  const sheet = read("rotonde-reserve.js");
  // Le menu : une tuile « Sur mesure », qui ouvre la fiche.
  assert.match(engine, /data-rotonde-bespoke aria-label="\$\{tx\("menu\.bespoke"\)\}"/);
  assert.match(engine, /\$\("\[data-rotonde-bespoke\]"\)\.addEventListener\("click", \(\) => \{\s*togglePopover\(null\);\s*app\.openReserve\?\.\(\{kind: "special"\}\);/);
  // La barre des formats : la pastille est dans l’en-tête, donc visible même quand les formats débordent.
  assert.match(gallery, /formatsHead\.append\(formatsTitle, bespoke\);/);
  assert.match(gallery, /formats\.append\(formatsHead, formatsRow, formatsNote\);/);
  assert.doesNotMatch(gallery, /formatsRow\.append\(bespoke\)/);
  assert.match(gallery, /bespoke\.addEventListener\("click", \(\) => \(app\.openReserve \? app\.openReserve\(\{kind: "special"\}\)/);
  // La fiche : en mode « sur mesure », plus de format à choisir ; des exemples, un projet, une date.
  assert.match(sheet, /special = kind === "special";/);
  assert.match(sheet, /formatField\.hidden = special;/);
  assert.match(sheet, /kinds\.hidden = !special;/);
  assert.match(sheet, /mail\.href = special \? reservationMailto\(text, SPECIAL_SUBJECT\) : reservationMailto\(text\);/);
  // Toujours rien vers un serveur, et aucun texte du visiteur n’est interprété.
  assert.doesNotMatch(sheet, /innerHTML|\bfetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/);
  // L’ancienne visite reste joignable, mais plus depuis la grille du menu.
  assert.match(engine, /location\.href = "\.\/\?visit=immersive";/);
  assert.doesNotMatch(engine, /menu\.classic/);
});

test("the four reserved walls show what a special request can become, without becoming places to book", () => {
  const modules = galleryModules();
  const reserved = modules.filter(module => module.partner);
  assert.deepEqual(GALLERY_BESPOKE.map(item => item.module).sort(), reserved.map(module => module.number).sort());
  assert.equal(new Set(GALLERY_BESPOKE.map(item => item.kind)).size, GALLERY_BESPOKE.length, "four different compositions");
  const taken = new Set([...GALLERY_COLLECTION.map(item => item.word), ...GALLERY_EXAMPLES.map(item => item.fr)]);
  const plans = new Set();
  for (const item of GALLERY_BESPOKE) {
    const module = modules[item.module - 1];
    // Aucun cadre à réserver sur ces murs : le modèle commercial ne change pas.
    assert.deepEqual(gallerySlots(module), []);
    assert.ok(!taken.has(item.word), item.word + " is not already in the collection");
    const plan = paintingPlan(item.word);
    plans.add([plan.palette.id, plan.terrain].join("/"));
    for (const lang of ["fr", "en"]) {
      assert.ok(STRINGS[lang][`gallery.bespoke.${item.kind}`], item.kind);
      assert.match(STRINGS[lang]["gallery.bespokeExample"], /\{kind\}.*\{word\}/);
    }
  }
  assert.ok(plans.size >= 3, "the four walls do not look alike");
  // Le cartel dit que c’est un exemple, peint par le musée.
  assert.match(STRINGS.fr["gallery.bespokeExample"], /Exemple.*peint par le musée/);
  assert.match(STRINGS.en["gallery.bespokeExample"], /Example.*painted by the museum/);
  assert.equal(galleryBespokeLayout("inconnu"), null);
  assert.equal(galleryBespokeLayout("constructor"), null);
});

test("each bespoke composition fits its wall, and its canvases show one continuous image", () => {
  for (const item of GALLERY_BESPOKE) {
    const layout = galleryBespokeLayout(item.kind);
    assert.ok(layout.panels.length >= 1 && layout.panels.length <= 5, item.kind);
    let edge = -Infinity;
    for (const panel of layout.panels) {
      // Dans le panneau de tenture, avec une marge ; au-dessus du bas du mur d’exposition, sous son haut.
      assert.ok(panel.along - panel.w / 2 >= -DISPLAY.width / 2 + 0.15, item.kind + " left margin");
      assert.ok(panel.along + panel.w / 2 <= DISPLAY.width / 2 - 0.15, item.kind + " right margin");
      assert.ok(panel.bottom >= 0.1 && panel.bottom + panel.h <= DISPLAY.height - 0.1, item.kind + " height");
      assert.ok(panel.w > GALLERY_BESPOKE_BAR * 4 && panel.h > GALLERY_BESPOKE_BAR * 4);
      // Les toiles ne se chevauchent pas, de gauche à droite.
      assert.ok(panel.along - panel.w / 2 >= edge - 1e-9, item.kind + " no overlap");
      edge = panel.along + panel.w / 2;
      // Chaque toile montre sa part de l’image, à la même échelle que les autres.
      for (const key of ["u0", "u1", "v0", "v1"]) assert.ok(panel[key] >= -1e-9 && panel[key] <= 1 + 1e-9, item.kind + " " + key);
      assert.ok(Math.abs((panel.u1 - panel.u0) * layout.width - (panel.w - GALLERY_BESPOKE_BAR * 2)) < 1e-9);
      assert.ok(Math.abs((panel.v1 - panel.v0) * layout.height - (panel.h - GALLERY_BESPOKE_BAR * 2)) < 1e-9);
    }
    // L’image va d’un bord à l’autre de la composition.
    assert.ok(Math.abs(layout.panels[0].u0) < 1e-9 && Math.abs(layout.panels.at(-1).u1 - 1) < 1e-9, item.kind);
    assert.ok(layout.panels.some(panel => Math.abs(panel.v1 - 1) < 1e-9), item.kind + " reaches the top");
    // La toile peinte garde les proportions de la composition.
    const size = galleryBespokeSize(layout, 720);
    assert.equal(Math.max(size.width, size.height), 720);
    assert.ok(Math.abs(size.width / size.height - layout.width / layout.height) < 0.01, item.kind);
  }
  assert.deepEqual(galleryBespokeSize(galleryBespokeLayout("panorama"), 10).width, 64);
});

test("on a panoramic canvas the planet is sized on the height, and nothing changes up to 4:3", () => {
  assert.equal(paintingUnit(300, 400), 300);
  assert.equal(paintingUnit(400, 400), 400);
  assert.equal(paintingUnit(400, 300), 400);
  assert.ok(paintingUnit(1064, 480) < 1064 * 0.65);
  const painter = read("rotonde-peintre.mjs");
  assert.match(painter, /const pr = planet\.radius \* paintingUnit\(w, h\);/);
  // Une terre n’est jamais un aplat noir : clarté plancher sur la crête, le pied et le premier plan.
  assert.match(painter, /const crest = lift\(/);
  assert.match(painter, /const foot = lift\(/);
  assert.match(painter, /const near = plan\.terrain === "mer" \? lift\(/);
});

test("the wiring of the bespoke walls: painted once, split over the frames, lit like a hung work", () => {
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /bespoke: bespokeOf\(module\)/);
  assert.match(gallery, /const hung = entry\.slots\.length \? entry\.slots : entry\.bespoke\?\.slots \|\| \[\];/);
  assert.match(gallery, /if \(bespoke\) toPaint\.push\(\{item: bespoke, entry, module, slot: \{z: module\.z, w: bespoke\.layout\.width, h: bespoke\.layout\.height\}, whole: true\}\);/);
  assert.match(gallery, /uv\.setXY\(i, panel\.u0 \+ uv\.getX\(i\) \* \(panel\.u1 - panel\.u0\), panel\.v0 \+ uv\.getY\(i\) \* \(panel\.v1 - panel\.v0\)\);/);
  assert.match(gallery, /mesh\.name = "galerie-surmesure";/);
  // Voisin du portail mais dernier de la visite : son cartel ne porte pas de rang.
  assert.match(gallery, /exhibit\.noCount = true;/);
  assert.match(read("rotonde-pilote.js"), /index >= 0 && !exhibit\.noCount \? t\("kind\.count"/);
  // Le mur reste un arrêt « sur mesure » : un seul bouton, qui ouvre la demande particulière.
  assert.match(gallery, /artist: module\.partner \? bespokeText\(module\) : offerText\(module, offer, first\)/);
  assert.match(gallery, /label: t\("gallery\.partnerAsk"\), run: \(\) => \(app\.openReserve \? app\.openReserve\(\{kind: "special"\}\)/);
  // Une toile claire du musée reçoit moins de lumière de salle qu’une huile ancienne.
  assert.match(gallery, /material\.color\.setScalar\(hung \* \(material\.userData\.gain \|\| 1\)\);/);
});

test("a price is never shown without the word « démonstration », even in the folded label of a phone", () => {
  // Le mot ouvre la ligne du prix : il reste visible quand la ligne est coupée.
  assert.match(STRINGS.fr["gallery.price"], /^Démonstration : \{monthly\}.*\{annual\}/);
  assert.match(STRINGS.en["gallery.price"], /^Demonstration: \{monthly\}.*\{annual\}/);
  for (const key of ["gallery.framesOne", "gallery.frameChosen", "gallery.reserveWhat", "gallery.reserveShow", "formats.note"]) {
    assert.match(STRINGS.fr[key], /démonstration/i, key);
    assert.match(STRINGS.en[key], /demonstration/i, key);
  }
  // Après l’essai, sur téléphone : l’affiche et la pré-réservation restent les deux gestes visibles.
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /return \[\s*\{label: t\("poster\.make"\), run: \(\) => app\.sharePoster\(exhibit\), icon: "cadre", primary: true\},\s*reserve,/);
  assert.match(gallery, /if \(!exhibit\.filled\) return \[\{label: t\("gallery\.try"\), run: choose, icon: "image", primary: true\}, reserve\];/);
  assert.match(read("rotonde-pilote.js"), /items\.forEach\(\(node, index\) => node\.classList\.toggle\("is-more", fold && index >= 2\)\);/);
  // « Plus » tient sur la ligne des deux actions.
  assert.match(read("rotonde-pilote.css"), /\.rotonde-cartel\.is-folded:not\(\.is-open\) \.rotonde-actions \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\) auto;/);
});
