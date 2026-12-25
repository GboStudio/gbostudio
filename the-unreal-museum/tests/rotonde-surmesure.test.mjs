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
  looksLikeDate,
  reservationMailto,
  specialError,
  specialRequest,
  specialSummary
} from "../rotonde-demande.mjs";
import {STRINGS, makeT} from "../rotonde-i18n.mjs";
import {
  DISPLAY,
  GALLERY_BESPOKE,
  GALLERY_BESPOKE_BAR,
  GALLERY_BESPOKE_HEIGHT,
  GALLERY_COLLECTION,
  GALLERY_EXAMPLES,
  galleryBespokeCover,
  galleryBespokeLayout,
  galleryBespokeSize,
  galleryModules,
  gallerySlots
} from "../rotonde-galerie.mjs";
import {paintingKey, paintingPlan, paintingUnit} from "../rotonde-peintre.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = name => readFileSync(join(root, name), "utf8");

test("a special request keeps only known kinds, in the list’s order, and bounded text", () => {
  const request = specialRequest({
    name: "  Atelier\u0000 Lune  ",
    email: " lune@exemple.fr ",
    kinds: ["lancement", "inconnu", "mariage", "lancement", 12],
    project: "Une salle\nentière pour une exposition de " + "x".repeat(2000),
    when: "Printemps " + "2027 ".repeat(40)
  });
  assert.equal(request.name, "Atelier Lune");
  assert.equal(request.email, "lune@exemple.fr");
  assert.deepEqual(request.kinds, ["mariage", "lancement"]);
  assert.equal(request.project.length, SPECIAL_LIMITS.project);
  assert.doesNotMatch(request.project, /[\u0000-\u001f]/);
  assert.equal(request.when.length, SPECIAL_LIMITS.when);
  // Rien d’inattendu ne casse la demande.
  // (Passe « réel 17 » : `wall`, le lien du mur composé — une adresse entière ou rien.)
  assert.deepEqual(specialRequest(), {name: "", email: "", kinds: [], project: "", when: "", link: "", tried: "", wall: ""});
  const composed = "https://gbostudio.fr/the-unreal-museum/?scene=rotonde&oeuvre=mur-01#mur=Maison%20Lune&note=Ouverture%20le%203%20mars%202027";
  assert.equal(specialRequest({wall: composed}).wall, composed);
  for (const bad of ["javascript:alert(1)", "gbostudio.fr/sans-protocole", "https://gbostudio.fr/a b", "https://gbostudio.fr/" + "a".repeat(SPECIAL_LIMITS.wall), 42, null]) {
    assert.equal(specialRequest({wall: bad}).wall, "", `refused: ${String(bad).slice(0, 30)}`);
  }
  const asked = specialRequest({name: "Maison Lune", project: "Un triptyque pour un lancement.", wall: composed});
  assert.ok(specialSummary(asked).split("\n").includes("Le mur tel qu’il a été composé (ce lien le repeint) : " + composed));
  assert.doesNotMatch(specialSummary(specialRequest({name: "Maison Lune", project: "Un triptyque pour un lancement."})), /ce lien le repeint/);
  assert.equal(specialRequest({link: "https://exemple.fr/" + "a".repeat(400)}).link.length, SPECIAL_LIMITS.link);
  assert.deepEqual(specialRequest({kinds: "mariage"}).kinds, []);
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
    kinds: ["autre", "hommage"],
    project: "Une salle privée pour une soirée de lancement.",
    when: "Mars 2027"
  });
  const text = specialSummary(request);
  const lines = text.split("\n");
  assert.equal(lines[0], "Demande sur mesure — The Unreal Museum");
  assert.ok(lines.includes("Lien (images, site) : —"));
  // Venue d’un essai sur un mur sur mesure, la demande le dit ; un lien donné y figure.
  const tried = specialSummary(specialRequest({name: "A", project: "Un projet décrit ici.", link: "https://exemple.fr/portfolio", tried: "Mur 01, triptyque"}));
  assert.ok(tried.includes("Lien (images, site) : https://exemple.fr/portfolio"));
  assert.ok(tried.includes("Essai fait dans la galerie : Mur 01, triptyque."));
  assert.ok(lines.includes("Nom ou marque : Atelier Lune"));
  assert.ok(lines.includes("E-mail : —"));
  assert.ok(lines.includes("Type de projet : Hommage, Autre projet"));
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
  assert.match(gallery, /formatsHead\.append\(formatsToggle, bespoke\);/);
  assert.match(gallery, /formats\.append\(formatsHead, formatsRow, formatsNote\);/);
  assert.doesNotMatch(gallery, /formatsRow\.append\(bespoke\)/);
  assert.match(gallery, /bespoke\.addEventListener\("click", \(\) => \(app\.openReserve \? app\.openReserve\(\{kind: "special"\}\)/);
  // La fiche : en mode « sur mesure », plus de format à choisir ; des exemples, un projet, une date.
  assert.match(sheet, /special = kind === "special";/);
  // Le format ne se demande ni pour un projet sur mesure, ni pour un cadre déjà choisi dans la galerie.
  assert.match(sheet, /formatField\.hidden = special \|\| place;/);
  // Venue d’un mur sur mesure, la demande arrive avec l’usage de ce mur coché (passe « réel 8 »).
  assert.match(sheet, /if \(special && use && chips\.has\(use\)\) \{\s*if \(offered && offered !== use\) pick\(offered, false\);\s*offered = use;\s*pick\(use, true\);\s*\}/);
  for (const item of GALLERY_BESPOKE) assert.ok(SPECIAL_KINDS.some(kind => kind.id === item.use), item.use + " is a kind of request");
  assert.ok(SPECIAL_KINDS.some(kind => kind.id === "autre"), "anything else can still be asked");
  assert.match(sheet, /kinds\.hidden = !special;/);
  // Le projet d’une demande sur mesure ne se retrouve jamais dans la note d’une pré-réservation, ni l’inverse.
  assert.match(sheet, /if \(opened\) written\[special \? "special" : "other"\] = note\.value;/);
  assert.match(sheet, /note\.value = written\[special \? "special" : "other"\];/);
  // Aucun prix sur cette fiche : son bandeau dit « sur devis » ; l’adresse où part la demande est écrite en clair.
  assert.match(sheet, /demo\.textContent = t\(special \? "reserve\.quote" : "reserve\.demo"\);/);
  assert.match(sheet, /foot\.textContent = t\("reserve\.footTo", \{address: RESERVE_MAILTO\}\);/);
  assert.match(STRINGS.fr["reserve.quote"], /SUR DEVIS/);
  assert.match(STRINGS.fr["reserve.demo"], /DÉMONSTRATION/);
  assert.match(STRINGS.fr["reserve.footTo"], /\{address\}/);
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
      // Chaque mur dit à quoi il peut servir : un lancement, un hommage, un mariage, une naissance.
      assert.ok(STRINGS[lang][`gallery.use.${item.use}`], item.use);
      assert.match(STRINGS[lang]["gallery.bespokeExample"], /\{kind\}.*\{use\}.*\{word\}/);
    }
  }
  assert.equal(new Set(GALLERY_BESPOKE.map(item => item.use)).size, GALLERY_BESPOKE.length, "four different uses");
  // Le mariage : deux toiles, deux astres — c’est le tableau de deux prénoms.
  const wedding = GALLERY_BESPOKE.find(item => item.use === "mariage");
  assert.equal(wedding.kind, "diptyque");
  assert.equal(paintingKey(wedding.word), "moi & toi");
  assert.ok(paintingPlan(wedding.word).duo);
  assert.ok(plans.size >= 3, "the four walls do not look alike");
  assert.ok(new Set(GALLERY_BESPOKE.map(item => paintingPlan(item.word).palette.id)).size === GALLERY_BESPOKE.length, "four walls, four colours");
  assert.ok(new Set(GALLERY_BESPOKE.map(item => paintingPlan(item.word).subject)).size >= 3, "at least three subjects on the bespoke walls");
  // Le cartel dit que c’est un exemple, peint par le musée, et que le mur se demande sur devis — dès sa
  // deuxième ligne, celle qui reste visible sur un téléphone, avec l’usage du mur.
  assert.match(STRINGS.fr["gallery.bespokeFor"], /^Pour \{use\} · .*sur devis/);
  assert.match(STRINGS.en["gallery.bespokeFor"], /^For \{use\} · .*on quotation/);
  assert.match(read("rotonde-galerie.js"), /const lines = \[t\("gallery\.partnerText"\)\];\s*if \(item\) \{\s*\/\/[^\n]*\n\s*lines\.push\(t\("gallery\.bespokeFor", \{use: t\(`gallery\.use\.\$\{item\.use\}`\)\}\)\);/);
  assert.match(STRINGS.fr["gallery.bespokeExample"], /Exemple.*peint par le musée/);
  assert.match(STRINGS.en["gallery.bespokeExample"], /Example.*painted by the museum/);
  assert.match(STRINGS.fr["gallery.bespokeQuote"], /^Sur devis/);
  assert.match(STRINGS.en["gallery.bespokeQuote"], /^On quotation/);
  // Aucun prix sur ces murs.
  for (const key of ["gallery.partnerText", "gallery.bespokeExample", "gallery.bespokeTried", "gallery.bespokeQuote"]) {
    assert.doesNotMatch(STRINGS.fr[key] + STRINGS.en[key], /€|\beuros?\b|\{monthly\}|\{price\}/i, key);
  }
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
      assert.ok(panel.bottom >= 0.1 && panel.bottom + panel.h <= GALLERY_BESPOKE_HEIGHT - 0.1, item.kind + " height");
      assert.ok(panel.w > GALLERY_BESPOKE_BAR * 4 && panel.h > GALLERY_BESPOKE_BAR * 4);
      // Les toiles ne se chevauchent pas, de gauche à droite.
      assert.ok(panel.along - panel.w / 2 >= edge - 1e-9, item.kind + " no overlap");
      edge = panel.along + panel.w / 2;
      // Chaque toile montre sa part de l’image, à la même échelle que les autres.
      for (const key of ["u0", "u1", "v0", "v1"]) assert.ok(panel[key] >= -1e-9 && panel[key] <= 1 + 1e-9, item.kind + " " + key);
      assert.ok(Math.abs((panel.u1 - panel.u0) * layout.width - (panel.w - GALLERY_BESPOKE_BAR * 2)) < 1e-9);
      assert.ok(Math.abs((panel.v1 - panel.v0) * layout.height - (panel.h - GALLERY_BESPOKE_BAR * 2)) < 1e-9);
    }
    // Monumentale : plus haute que le plus grand cadre à réserver (2,16 m), et que la zone des murs à cadres.
    const tallest = Math.max(...layout.panels.map(panel => panel.h));
    assert.ok(tallest > DISPLAY.height + 1, item.kind + " rises above the framed walls");
    assert.ok(STRINGS.fr["gallery.partnerText"].includes("3,70 m") && tallest <= 3.7 + 1e-9, "the label says how high it goes");
    // L’image va d’un bord à l’autre de la composition.
    assert.ok(Math.abs(layout.panels[0].u0) < 1e-9 && Math.abs(layout.panels.at(-1).u1 - 1) < 1e-9, item.kind);
    assert.ok(layout.panels.some(panel => Math.abs(panel.v1 - 1) < 1e-9), item.kind + " reaches the top");
    // La toile peinte garde les proportions de la composition.
    const size = galleryBespokeSize(layout, 720);
    assert.equal(Math.max(size.width, size.height), 720);
    assert.ok(Math.abs(size.width / size.height - layout.width / layout.height) < 0.01, item.kind);
  }
  assert.equal(Math.max(...Object.values(galleryBespokeSize(galleryBespokeLayout("toile"), 10))), 64);
  // Le mur monte vers la corniche sans la toucher (6,2 m).
  assert.ok(DISPLAY.bottom + GALLERY_BESPOKE_HEIGHT < 5.6);
});

test("the visitor’s image covers a whole bespoke composition without being stretched", () => {
  for (const item of GALLERY_BESPOKE) {
    const layout = galleryBespokeLayout(item.kind);
    const wall = layout.width / layout.height;
    for (const [w, h] of [[1600, 900], [900, 1600], [1000, 1000], [4000, 500], [Math.round(1000 * wall), 1000]]) {
      const cover = galleryBespokeCover(layout, w, h);
      // Toute la composition est couverte : la part montrée ne dépasse jamais l’image.
      assert.ok(cover.repeatX > 0 && cover.repeatX <= 1 + 1e-9 && cover.repeatY > 0 && cover.repeatY <= 1 + 1e-9, item.kind);
      assert.ok(Math.abs(Math.max(cover.repeatX, cover.repeatY) - 1) < 1e-9, "one side is shown whole");
      // Centrée, et sans déformation : la part montrée a les proportions de la composition.
      assert.ok(Math.abs(cover.offsetX - (1 - cover.repeatX) / 2) < 1e-9 && Math.abs(cover.offsetY - (1 - cover.repeatY) / 2) < 1e-9);
      assert.ok(Math.abs((cover.repeatX * w) / (cover.repeatY * h) - wall) < 0.01, item.kind + " " + w + "×" + h);
    }
    // Une image illisible (taille inconnue) ne casse rien.
    assert.deepEqual(galleryBespokeCover(layout, 0, 0), {repeatX: 1, repeatY: 1, offsetX: 0, offsetY: 0});
  }
  const gallery = read("rotonde-galerie.js");
  // L’essai : la même porte que les autres murs (une image choisie sur l’appareil), puis la demande, puis l’exemple.
  // Depuis la passe « réel 7 », un troisième chemin passe devant : écrire un nom, que le musée peint sur tout le mur.
  assert.match(gallery, /const tryOn = \(\) => app\.pickImage\(texture => hangBespoke\(module\.id, texture\)\);/);
  // Depuis la passe « réel 9 » (critique n° 6 : « Demander » était caché derrière « Plus » sur téléphone, alors
  // que c’est la raison d’être du mur) : écrire, demander, puis l’image.
  assert.match(gallery, /\{label: t\(`gallery\.bespokeWrite\.\$\{use\}`\), short: t\(`short\.write\.\$\{use\}`\), run: write, icon: "plume", primary: true\},\s*(?:\/\/[^\n]*\n\s*)*\{label: t\("gallery\.partnerAsk"\), short: t\("short\.ask"\), run: ask, icon: "place"\},\s*\{label: t\("gallery\.try"\), short: t\("short\.try"\), run: tryOn, icon: "image"\}/);
  // Après l’essai (passe « réel 8 ») : l’affiche du mur d’abord, la demande juste après — les deux gestes
  // visibles sur téléphone —, puis le texte, l’image et le retour à l’exemple.
  // (Passe « réel 17 » : un mur peint se partage par un lien qui le repeint ; l’action vient après la demande.)
  assert.match(gallery, /\{label: t\("gallery\.bespokeAsk"\), short: t\("short\.ask"\), run: ask, icon: "place"\},\s*\/\/[^\n]*\n\s*\.\.\.\(shown\.said \? \[\{label: t\("gallery\.bespokeShare"\), short: t\("action\.share"\), run: \(\) => app\.shareLink\(wallLink\(module\.id, shown\.said, shown\.note, location\.href\), t\("gallery\.bespokeShareText", \{word: shown\.said\}\), t\("gallery\.bespokeShared"\)\), icon: "partager"\}\] : \[\]\),/);
  assert.match(gallery, /return \[\s*poster,\s*\{label: t\("gallery\.bespokeAsk"\), short: t\("short\.ask"\), run: ask, icon: "place"\},\s*\/\/[^\n]*\n[^\n]*\n\s*\{label: shown\.said \? t\("gallery\.bespokeRewrite"\) : t\(`gallery\.bespokeWrite\.\$\{use\}`\), short: [^\n]*, run: write, icon: "plume"\},\s*\{label: shown\.said \? t\("gallery\.try"\) : t\("gallery\.change"\), short: [^\n]*, run: tryOn, icon: "image"\},\s*\{label: t\("gallery\.bespokeBack"\), run: \(\) => unhangBespoke\(module\.id\), icon: "cadre"\}/);
  assert.match(gallery, /const poster = \{label: t\("poster\.make"\), run: \(\) => app\.sharePoster\(exhibit\), icon: "cadre", primary: true\};/);
  assert.match(gallery, /const cover = galleryBespokeCover\(bespoke\.layout, texture\.image\?\.width, texture\.image\?\.height\);/);
  // La demande porte le mur essayé ; le cartel ne dit jamais que l’image est exposée.
  assert.match(gallery, /let what = shown\?\.tried \? t\("gallery\.bespokeWhat", \{wall: number, kind: t\(`gallery\.bespoke\.\$\{shown\.kind\}`\)\}\) : "";/);
  assert.match(STRINGS.fr["gallery.bespokeTried"], /reste sur votre appareil/);
  assert.match(STRINGS.fr["gallery.bespokeHung"], /Rien n’est envoyé/);
  for (const key of ["gallery.bespokeTried", "gallery.bespokeHung"]) assert.doesNotMatch(STRINGS.fr[key] + STRINGS.en[key], /expos[ée]|exhibited|en ligne|online|publi/i, key);
});

test("on a panoramic canvas the planet is sized on the height, and nothing changes up to 4:3", () => {
  assert.equal(paintingUnit(300, 400), 300);
  assert.equal(paintingUnit(400, 400), 400);
  assert.equal(paintingUnit(400, 300), 400);
  assert.ok(paintingUnit(1064, 480) < 1064 * 0.65);
  const painter = read("rotonde-peintre.mjs");
  assert.match(painter, /let pr = plan\.planet\.radius \* paintingUnit\(w, h\);/);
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
  // Le rang d’un arrêt ne s’affiche que sur ordinateur (passe « réel 8 ») ; un mur sur mesure n’en porte jamais.
  assert.match(read("rotonde-pilote.js"), /index >= 0 && !exhibit\.noCount && !mobile \? t\("kind\.count"/);
  // Le mur reste un arrêt « sur mesure » : il ne se réserve pas, il se demande.
  assert.match(gallery, /artist: module\.partner \? bespokeText\(module\) : offerText\(module, offer, first\)/);
  // (Passe « réel 9 » : la demande emporte aussi le projet écrit d’avance et la date lue sur le mur.)
  // (Passe « réel 17 » : la demande porte aussi le lien qui repeint le mur tel que le visiteur l’a composé.)
  assert.match(gallery, /return app\.openReserve \? app\.openReserve\(\{kind: "special", what, use, project, when, brand, wall\}\) : location\.assign\("\.\/#prereservation"\);/);
  // Sa tenture et son arrêt montent avec lui ; l’exemple du musée attend en réserve si le visiteur a posé son image.
  assert.match(gallery, /const reach = module\.partner \? GALLERY_BESPOKE_HEIGHT : DISPLAY\.height;/);
  assert.match(gallery, /bespoke\.painted = texture;\s*if \(!bespoke\.tried\) showBespoke\(entry, texture, PAINTED_GAIN, now\);/);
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
  assert.match(gallery, /if \(!exhibit\.filled\) return \[\{label: t\("gallery\.try"\), short: t\("short\.try"\), run: choose, icon: "image", primary: true\}, reserve\];/);
  // Repliés, les boutons portent un libellé d’un ou deux mots : ils tiennent sur une ligne (passe « réel 7 »).
  assert.match(gallery, /const reserve = \{label: t\("gallery\.reserve"\), short: t\("short\.reserve"\),/);
  assert.match(read("rotonde-pilote.js"), /cartel\.classList\.toggle\("is-folded", fold\);\s*labelActions\(fold\);/);
  for (const lang of ["fr", "en"]) {
    for (const key of Object.keys(STRINGS[lang]).filter(name => name.startsWith("short."))) assert.ok(STRINGS[lang][key].length <= 12, key + " fits half a phone line");
  }
  assert.match(read("rotonde-pilote.js"), /items\.forEach\(\(node, index\) => node\.classList\.toggle\("is-more", fold && index >= 2\)\);/);
  // « Plus » tient sur la ligne des deux actions.
  assert.match(read("rotonde-pilote.css"), /\.rotonde-cartel\.is-folded:not\(\.is-open\) \.rotonde-actions \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\) auto;/);
});

test("each bespoke wall shows its own example: the visitor’s words never replace the museum’s", () => {
  // Régression de la passe « réel 7 » (corrigée le 25 décembre) : l’état d’un mur écrasait le mot de son exemple
  // par un champ vide, et les quatre murs montraient la même toile. Le mot du visiteur a désormais son champ.
  const gallery = read("rotonde-galerie.js");
  const state = gallery.match(/return \{\.\.\.item, layout, slots,([^}]*)\};/)[1];
  assert.doesNotMatch(state, /\bword\s*:/, "the example’s word is never overwritten");
  assert.match(state, /said: ""/);
  assert.doesNotMatch(gallery, /bespoke\.word\s*=/);
  // L’exemple est peint à partir du mot du musée ; le mur du visiteur, à partir de ce qu’il a écrit.
  assert.match(gallery, /createPainting\(sheet\.getContext\("2d"\), next\.item\.word,/);
  assert.match(gallery, /bespoke\.said = word;/);
  // Quatre mots, quatre tableaux différents.
  assert.equal(new Set(GALLERY_BESPOKE.map(item => JSON.stringify(paintingPlan(item.word)))).size, GALLERY_BESPOKE.length);
  assert.ok(GALLERY_BESPOKE.every(item => paintingKey(item.word)), "every example has a word to paint");
});

test("the request already knows what the wall knows: its use, a sentence for the project, and the date", () => {
  // Critique n° 6 : la fiche redemandait le projet et la date que le mur connaissait (passe « réel 9 »).
  // Une dédicace qui se lit comme une date devient la date souhaitée ; une autre reste une dédicace.
  for (const text of ["14 juin 2027", "14/06/2027", "été 2027", "le 1er mai", "June 14", "12.09"]) assert.equal(looksLikeDate(text), true, text);
  for (const text of ["Pour toujours", "À ma grand-mère", "3 enfants", "", "x".repeat(SPECIAL_LIMITS.when + 1) + " 2027"]) assert.equal(looksLikeDate(text), false, text);
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /const when = shown\?\.said && looksLikeDate\(shown\.note\) \? shown\.note : "";/);
  // La phrase du projet : la composition, l’usage du mur, et ce que le visiteur y a mis.
  assert.match(gallery, /const project = t\(`gallery\.bespokeProject\.\$\{use\}`, \{kind: kind\[0\]\.toUpperCase\(\) \+ kind\.slice\(1\)\}\)\s*\+ \(shown\?\.said \? t\("gallery\.bespokeProjectWord", \{word: shown\.said\}\) : shown\?\.tried \? t\("gallery\.bespokeProjectImage"\) : ""\) \+ "\.";/);
  for (const lang of ["fr", "en"]) {
    const t = makeT(lang);
    for (const {use, kind} of GALLERY_BESPOKE) {
      const label = t(`gallery.bespoke.${kind}`);
      const sentence = t(`gallery.bespokeProject.${use}`, {kind: label[0].toUpperCase() + label.slice(1)}) + t("gallery.bespokeProjectWord", {word: "Léa & Tom"}) + ".";
      // Assez longue pour passer le contrôle « décrivez votre projet », assez courte pour être relue d’un coup d’œil.
      assert.ok(sentence.length >= SPECIAL_LIMITS.min && sentence.length < 110, sentence);
      assert.match(sentence, /Léa & Tom/);
      assert.equal(specialError(specialRequest({name: "Léa", email: "", kinds: [use], project: sentence, when: "14 juin 2027", link: "", tried: ""})), "", sentence);
    }
  }
  assert.equal(makeT("fr")("gallery.bespokeProject.mariage", {kind: "Un diptyque"}) + makeT("fr")("gallery.bespokeProjectWord", {word: "Léa & Tom"}) + ".", "Un diptyque pour notre mariage, peint pour « Léa & Tom ».");
  // La fiche écrit ces deux champs d’avance, sans jamais remplacer ce que le visiteur a écrit lui-même.
  const sheet = read("rotonde-reserve.js");
  // (Passe « réel 17 » : `wall`, le lien du mur peint d’où vient la demande.)
  assert.match(sheet, /app\.openReserve = \(\{what: subject = "", show = "", kind = "", use = "", project = "", when: wished = "", brand = "", wall = ""\} = \{\}\) => \{/);
  assert.match(sheet, /composed = String\(wall \|\| ""\);/);
  // Le visiteur lit ce qui part : la fiche dit que le lien du mur accompagne la demande.
  assert.match(sheet, /\+ \(special && composed \? " " \+ t\("reserve\.wallLink"\) : ""\)/);
  assert.equal(STRINGS.fr["reserve.wallLink"], "Le lien qui repeint ce mur part avec votre demande.");
  assert.equal(STRINGS.en["reserve.wallLink"], "The link that repaints this wall goes with your request.");
  assert.match(sheet, /link: link\.value, tried: what, wall: composed\}\)/);
  assert.match(sheet, /if \(project && \(!note\.value\.trim\(\) \|\| note\.value === drafted\.project\)\) note\.value = drafted\.project = String\(project\)\.slice\(0, SPECIAL_LIMITS\.project\);/);
  assert.match(sheet, /if \(!when\.value\.trim\(\) \|\| when\.value === drafted\.when\) when\.value = drafted\.when = String\(wished \|\| ""\)\.slice\(0, SPECIAL_LIMITS\.when\);/);
  // Passe « réel 12 » (critique n° 7 : la demande venue du mur « Maison Lune » laissait « Nom ou marque » vide) :
  // pour un lancement, le mot peint est un nom ou une marque, et il arrive dans ce champ — jamais pour un
  // hommage ou une naissance, où le nom peint n’est pas celui de qui demande. Même règle : rien d’écrit n’est remplacé.
  assert.match(read("rotonde-galerie.js"), /const brand = use === "lancement" && shown\?\.said \? shown\.said : "";/);
  assert.match(sheet, /const drafted = \{project: "", when: "", brand: ""\};/);
  assert.match(sheet, /if \(!name\.value\.trim\(\) \|\| name\.value === drafted\.brand\) name\.value = drafted\.brand = String\(brand \|\| ""\)\.slice\(0, name\.maxLength > 0 \? name\.maxLength : 80\);/);
  // « Peindre » tient sur une ligne ; l’affiche d’un mur peint se dit « aperçu » : rien n’y laisse croire à un mur exposé.
  for (const lang of ["fr", "en"]) assert.ok(STRINGS[lang]["gallery.bespokePaint"].length <= 8, lang);
  assert.match(STRINGS.fr["poster.wallKicker"], /^Aperçu d’un mur peint pour$/);
  assert.match(STRINGS.en["poster.wallKicker"], /^Preview of a wall painted for$/);
  // Passe « réel 13 » : l’affiche d’un mur peint se repeint à sa taille (1 024 points de haut), au lieu d’agrandir
  // la toile du mur jusqu’à 2,4 fois (critique n° 7 : « la peinture est molle »). Même mot, même mur, mêmes toiles.
  assert.match(read("rotonde-galerie.js"), /if \(bespoke\.said\) \{[\s\S]{0,420}const size = galleryBespokeSize\(bespoke\.layout, 1024\);\s*const sheet = paintSheet\(size\.width, size\.height\);\s*createPainting\(sheet\.getContext\("2d"\), bespoke\.said, \{width: size\.width, height: size\.height, makeCanvas: paintSheet, live: false, panes: galleryBespokePanes\(bespoke\.layout\), share: galleryBespokeShares\}\)\.step\(\);/);
  // Le fichier de l’affiche porte le nom de ce qu’il montre.
  assert.match(read("rotonde-pilote.js"), /name: shownName \? `affiche-\$\{nameFileSlug\(shownName\)\.slice\(0, 40\)\}\.jpg` : "affiche-the-unreal-museum\.jpg"/);
  // Le visiteur garde la main : les champs restent des champs ordinaires, rien n’est envoyé sans son geste.
  assert.doesNotMatch(sheet, /note\.readOnly|when\.readOnly|\.submit\(\)/);
  // Sur téléphone, « Demander » reste visible sur un mur sur mesure ; les boutons tiennent sur une ligne.
  for (const [key, max] of [["short.write.mariage", 8], ["short.write.naissance", 8], ["short.write.lancement", 8], ["short.rewrite", 9], ["short.ask", 9], ["short.name", 8]]) {
    for (const lang of ["fr", "en"]) assert.ok(STRINGS[lang][key].length <= max, `${lang} ${key}: « ${STRINGS[lang][key]} »`);
  }
});

test("the link of a painted wall repaints that wall with the same words, and carries nothing else", async () => {
  const {wallLink, parseWallLink, CAPTION_TITLE_MAX, CAPTION_TEXT_MAX} = await import("../rotonde-viral.mjs");
  const href = "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde&lang=en#tableau=Jade";
  const url = new URL(wallLink("mur-01", "Maison Lune", "Ouverture le 3 mars 2027", href));
  // Le mur est dans l’adresse ; les mots voyagent après « # » : ils ne partent pas chez l’hébergeur.
  assert.equal(url.origin + url.pathname, "https://gbostudio.fr/the-unreal-museum/");
  assert.equal(url.search, "?scene=rotonde&oeuvre=mur-01");
  assert.equal(url.hash, "#mur=Maison%20Lune&note=Ouverture%20le%203%20mars%202027");
  assert.deepEqual(parseWallLink(url.search, url.hash), {id: "mur-01", word: "Maison Lune", note: "Ouverture le 3 mars 2027"});
  // Deux prénoms, un accent, une esperluette ; pas de dédicace.
  const duo = new URL(wallLink("mur-03", "Léa & Tom", "", href));
  assert.equal(duo.hash, "#mur=L%C3%A9a%20%26%20Tom");
  assert.deepEqual(parseWallLink(duo.search, duo.hash), {id: "mur-03", word: "Léa & Tom", note: ""});
  // Rien si le mur est inconnu, si le mot manque, ou si l’un des deux textes est refusé par le filtre de la fiche.
  assert.equal(parseWallLink("?oeuvre=mur-99", "#mur=Alba"), null);
  assert.equal(parseWallLink("", "#mur=Alba"), null);
  assert.equal(parseWallLink("?oeuvre=mur-04", ""), null);
  assert.equal(parseWallLink("?oeuvre=mur-04", "#mur=&note=Bonjour"), null);
  assert.equal(parseWallLink("?oeuvre=mur-04", "#mur=www.exemple.com"), null);
  assert.equal(parseWallLink("?oeuvre=mur-04", "#mur=Alba&note=" + encodeURIComponent("écrivez à moi@exemple.com")), null);
  // Un lien trafiqué ne fait pas écrire plus long que la fiche, ni passer un caractère de contrôle.
  const long = parseWallLink("?oeuvre=mur-02", "#mur=" + encodeURIComponent("A".repeat(200)) + "&note=" + encodeURIComponent("b".repeat(400)));
  assert.equal(long.word.length, CAPTION_TITLE_MAX);
  assert.equal(long.note.length, CAPTION_TEXT_MAX);
  assert.deepEqual(parseWallLink("?oeuvre=mur-02", "#mur=" + encodeURIComponent("Al\u0000ba\u202e")), {id: "mur-02", word: "Al ba", note: ""});

  // La galerie : arrivé devant ce mur, elle le repeint une fois — et seulement un mur sur mesure.
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /import \{parseWallLink, wallLink\} from "\.\/rotonde-viral\.mjs\?v=[0-9a-z]+";/);
  assert.match(gallery, /let linked = parseWallLink\(location\.search, location\.hash\);\s*app\.on\("arrive", exhibit => \{\s*if \(!linked \|\| exhibit\?\.id !== linked\.id\) return;\s*const asked = linked;\s*linked = null;\s*if \(entries\.get\(asked\.id\)\?\.bespoke\) paintBespoke\(asked\.id, asked\.word, asked\.note\);/);
  // La demande part avec ce lien quand le mur est peint aux mots du visiteur ; une image, elle, ne voyage pas.
  assert.match(gallery, /const wall = shown\?\.said \? wallLink\(module\.id, shown\.said, shown\.note, location\.href\) : "";/);
  // Les mots, dans les deux langues.
  const words = read("rotonde-i18n.mjs");
  for (const line of ['"gallery.bespokeShare": "Partager ce mur",', '"gallery.bespokeShare": "Share this wall",', '"gallery.bespokeShared": "Lien copié. Il repeint ce mur, aux mêmes mots.",', '"gallery.bespokeShareText": "Le musée a peint ce mur pour « {word} ».",']) {
    assert.ok(words.includes(line), line);
  }
});
