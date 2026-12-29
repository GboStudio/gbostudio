/**
 * Passe « réel 16 » : l’essai d’une œuvre en deux dimensions, sur la page d’accueil. L’artiste choisit une
 * image, la voit aussitôt dans un cadre doré à sa forme, la signe, en tire l’affiche, puis la retrouve accrochée
 * dans la Rotonde — sans avoir chargé la visite pour son affiche (critique n° 7 : « l’artiste n’a plus 2 286 Ko
 * à charger »). Rien n’est envoyé, rien n’est gardé.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {WORK_LIMITS, WORK_MAX_BYTES, WORK_TEXT, WORK_TYPES, drawWork, workAccepted, workHeic, workPainter, workRatio, workSlug, workStudio, workWords} from "../accueil-oeuvre.mjs";
import {FILM, filmLayers, filmShow} from "../accueil-film.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

/** Contexte de remplacement : il accepte tous les gestes du dessin et en garde la trace. */
function fakeContext() {
  const calls = [];
  const gradient = {addColorStop() {}};
  return new Proxy({calls}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "measureText") return text => ({width: String(text).length * 8});
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      if (key === "createPattern") return () => ({});
      return (...args) => {
        calls.push([key, ...args]);
      };
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    }
  });
}

test("an artist’s image is accepted like in the visit, and its frame takes its shape", () => {
  assert.deepEqual(WORK_TYPES, ["image/jpeg", "image/png", "image/webp"]);
  assert.equal(WORK_MAX_BYTES, 15 * 1024 * 1024);
  assert.equal(workAccepted({type: "image/jpeg", size: 1000}), true);
  assert.equal(workAccepted({type: "image/webp", size: WORK_MAX_BYTES}), true);
  assert.equal(workAccepted({type: "image/gif", size: 1000}), false);
  assert.equal(workAccepted({type: "image/svg+xml", size: 1000}), false);
  assert.equal(workAccepted({type: "image/png", size: WORK_MAX_BYTES + 1}), false);
  assert.equal(workAccepted(null), false);
  // Les mêmes limites que la visite.
  // (29 décembre 2026 : une photo d’iPhone restée en HEIC est tentée — Safari sait la lire — et, si le
  // navigateur ne le sait pas, la page dit pourquoi au lieu de la refuser sans un mot. Critique n° 9.)
  assert.match(read("rotonde-pilote.js"), /if \(!\(\["image\/jpeg", "image\/png", "image\/webp"\]\.includes\(file\.type\) \|\| heic\) \|\| file\.size > 15 \* 1024 \* 1024\) \{/);
  assert.match(read("rotonde-pilote.js"), /say\(heic \? t\("free\.heic"\) : t\("free\.unreadable"\)\);/);
  for (const [file, heic] of [[{type: "image/heic", size: 10, name: "a.heic"}, true], [{type: "image/heif", size: 10, name: "a"}, true], [{type: "", size: 10, name: "IMG_1.HEIC"}, true], [{type: "", size: 10, name: "a.exe"}, false], [{type: "image/jpeg", size: 10, name: "a.heic"}, false]]) {
    assert.equal(workHeic(file), heic, JSON.stringify(file));
  }
  assert.ok(workAccepted({type: "image/heic", size: 10, name: "a.heic"}) && !workAccepted({type: "image/heic", size: WORK_MAX_BYTES + 1, name: "a.heic"}) && !workAccepted({type: "", size: 10, name: "a.gif"}));
  assert.match(WORK_TEXT.heic, /HEIC/);
  // Le cadre : la forme de l’image, entre un panorama et un format très haut.
  assert.equal(workRatio(1200, 800), 1.5);
  assert.equal(workRatio(800, 1200), 800 / 1200);
  assert.equal(workRatio(6000, 500), 2);
  assert.equal(workRatio(300, 3000), 0.5);
  assert.equal(workRatio(0, 0), 1);
  // Sur la toile de la page : le mur, puis l’image qui couvre l’ouverture sans se déformer, puis le cadre.
  for (const size of [{width: 1600, height: 900}, {width: 900, height: 1600}, {width: 1000, height: 1000}, {width: 5000, height: 600}]) {
    const ctx = fakeContext();
    const image = {name: "image"};
    const layout = drawWork(ctx, 640, 794, image, size, {plate: "Sans titre"});
    const {opening, frame} = layout;
    assert.ok(frame.x >= 0 && frame.y >= 0 && frame.x + frame.w <= 640 && frame.y + frame.h <= 794, "the frame stays on the canvas");
    assert.ok(Math.abs(opening.w / opening.h - workRatio(size.width, size.height)) < 0.02, "the opening has the image’s shape");
    const drawn = ctx.calls.filter(call => call[0] === "drawImage" && call[1] === image);
    assert.equal(drawn.length, 1);
    const [, , sx, sy, sw, sh, dx, dy, dw, dh] = drawn[0];
    assert.deepEqual([dx, dy, dw, dh], [opening.x, opening.y, opening.w, opening.h]);
    assert.ok(sx >= -1e-6 && sy >= -1e-6 && sx + sw <= size.width + 1e-6 && sy + sh <= size.height + 1e-6, "only the image is read");
    assert.ok(Math.abs(sw / sh - dw / dh) < 1e-6, "never stretched");
    assert.ok(Math.abs(sw - size.width) < 1e-6 || Math.abs(sh - size.height) < 1e-6, "as much of the image as fits");
  }
});

test("the signature passes the museum’s word filter, and the name is what signs the poster", () => {
  assert.deepEqual(workWords("  Matin   d’hiver ", " Ana  Morel "), {title: "Matin d’hiver", name: "Ana Morel", error: ""});
  assert.deepEqual(workWords("", "Ana Morel"), {title: "", name: "Ana Morel", error: ""});
  assert.equal(workWords("Matin", "").error, "nom");
  assert.equal(workWords("Matin", "   ").error, "nom");
  assert.equal(workWords("x".repeat(200), "y".repeat(200)).title.length, WORK_LIMITS.title);
  assert.equal(workWords("x".repeat(200), "y".repeat(200)).name.length, WORK_LIMITS.name);
  // Le même filtre que partout : un mot refusé ne s’écrit ni dans le titre, ni dans le nom.
  assert.equal(workWords("merde", "Ana").error, "mots");
  assert.equal(workWords("Matin", "connard").error, "mots");
  assert.match(read("accueil-oeuvre.mjs"), /import \{isCleanText\} from "\.\/rotonde-mots\.mjs\?v=[0-9a-z]+";/);
  // Les caractères de commande ne passent pas.
  assert.equal(workWords("Ma\u0000tin\n", "Ana\tMorel").title, "Ma tin");
});

test("the artist’s studio shows the work, hides the name painting, and gives the page back when it closes", async () => {
  const listeners = {};
  const node = name => ({name, hidden: false, dataset: {}, listeners: {}, value: "", addEventListener(type, run) { this.listeners[type] = run; }, querySelector: () => null, querySelectorAll: () => [], scrollIntoView() {}, focus() {}});
  const parts = Object.fromEntries(["oeuvre-sheet", "oeuvre-form", "oeuvre-title", "oeuvre-name", "oeuvre-visit", "oeuvre-back", "affiche", "form", "actions", "ailleurs", "fiche", "duo", "visit", "film-sheet", "artiste"].map(name => [name, node(name)]));
  parts["oeuvre-sheet"].hidden = true;
  parts.affiche.hidden = true;
  parts.fiche.hidden = true;
  parts["film-sheet"].hidden = true;
  const home = {dataset: {prenomEtat: "peint"}, querySelector: selector => parts[selector.match(/data-prenom-([a-z-]+)/)[1]] || null};
  const ctx = fakeContext();
  const canvas = {width: 0, height: 0, attrs: {}, getContext: () => ctx, getBoundingClientRect: () => ({width: 300}), setAttribute(key, value) { this.attrs[key] = value; }, scrollIntoView() {}};
  const says = [];
  const heads = [];
  let paused = 0;
  let resumed = 0;
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  const revoked = [];
  URL.createObjectURL = () => "blob:essai-" + Math.random();
  URL.revokeObjectURL = url => revoked.push(url);
  try {
    const studio = workStudio({
      home,
      canvas,
      say: text => says.push(text),
      heading: words => heads.push(words),
      makeCanvas: (width, height) => ({width, height, getContext: () => fakeContext(), toBlob: done => done(null)}),
      pause: () => paused++,
      resume: () => resumed++,
      address: () => "gbostudio.fr/the-unreal-museum",
      loadImage: async url => (url.includes("blob:") ? {naturalWidth: 1200, naturalHeight: 800} : Promise.reject(new Error("illisible")))
    });
    // Un fichier refusé : rien ne bouge.
    assert.equal(await studio.open({type: "image/gif", size: 10}), false);
    assert.equal(says.at(-1), WORK_TEXT.refused);
    assert.equal(studio.busy, false);
    assert.equal(paused, 0);
    // Une image : la page arrête ce qu’elle peignait, le tableau de prénom s’efface, l’œuvre est au mur.
    assert.equal(await studio.open({type: "image/jpeg", size: 2000}), true);
    assert.equal(studio.busy, true);
    assert.equal(paused, 1);
    assert.equal(home.dataset.prenomEtat, "oeuvre");
    assert.deepEqual(heads.at(-1), WORK_TEXT.title);
    assert.equal(says.at(-1), WORK_TEXT.shown);
    assert.match(WORK_TEXT.shown, /rien n’est envoyé, rien n’est gardé/);
    assert.equal(parts["oeuvre-sheet"].hidden, false);
    for (const name of ["form", "actions", "ailleurs", "duo", "visit", "artiste"]) assert.equal(parts[name].hidden, true, name);
    // La toile prend la taille de son bloc (300 points ici, un point par point hors navigateur), au format du mur.
    assert.equal(canvas.width, 300);
    assert.equal(canvas.height, Math.round(300 * 1.24));
    assert.ok(ctx.calls.some(call => call[0] === "drawImage"));
    // Sans nom, pas d’affiche : la page le dit.
    const submit = parts["oeuvre-form"].listeners.submit;
    await submit({preventDefault() {}});
    assert.equal(says.at(-1), WORK_TEXT.needName);
    parts["oeuvre-name"].value = "Ana Morel";
    parts["oeuvre-title"].value = "Matin d’hiver";
    await submit({preventDefault() {}});
    assert.equal(says.at(-1), WORK_TEXT.posterFailed, "a canvas that gives no image says so");
    // « La voir dans le musée » : l’image et sa signature passent à la visite par la mémoire de la page.
    parts["oeuvre-visit"].listeners.click();
    assert.match(globalThis.__TUM_OEUVRE.url, /^blob:essai-/);
    assert.equal(globalThis.__TUM_OEUVRE.title, "Matin d’hiver");
    assert.equal(globalThis.__TUM_OEUVRE.name, "Ana Morel");
    assert.equal(revoked.length, 0, "the image is not released: the visit reads it");
    assert.equal(studio.busy, false);
    // Une autre image, puis « Revenir au tableau » : tout revient, l’image quitte la mémoire.
    assert.equal(await studio.open({type: "image/png", size: 2000}), true);
    parts["oeuvre-back"].listeners.click();
    assert.equal(resumed, 1);
    assert.equal(revoked.length, 1);
    assert.equal(parts["oeuvre-sheet"].hidden, true);
    assert.equal(studio.busy, false);
  } finally {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
    delete globalThis.__TUM_OEUVRE;
  }
  assert.ok(listeners);
});

test("the trial loads on demand, sends nothing, stores nothing, and the visit hangs the work it is handed", () => {
  const module = read("accueil-oeuvre.mjs");
  const page = read("accueil-prenom.js");
  // Chargé au premier toucher : la page du tableau ne le porte pas à l’ouverture.
  assert.match(page, /workshop \|\|= \(await import\("\.\/accueil-oeuvre\.mjs\?v=[0-9a-z]+"\)\)\.workStudio\(\{/);
  assert.doesNotMatch(page, /from "\.\/accueil-oeuvre\.mjs/);
  // 4,5 Ko à la passe « réel 16 » ; 5,5 Ko depuis la passe « réel 17 » : le module porte aussi le film de
  // l’œuvre (son « peintre », ses textes, son branchement). Il reste chargé au toucher seulement.
  // (29 décembre 2026 : 5,75 Ko — le format HEIC et le code à scanner de l’affiche.)
  assert.ok(gzipSync(readFileSync(new URL("../accueil-oeuvre.mjs", import.meta.url))).length < 5.75 * 1024, "under 5.75 KB compressed");
  assert.deepEqual([...module.matchAll(/from "\.\/([a-z-]+\.mjs)\?v=/g)].map(match => match[1]).sort(), ["rotonde-affiche.mjs", "rotonde-cimaise.mjs", "rotonde-mots.mjs"]);
  // Rien ne part, rien n’est gardé, aucun HTML construit avec ce que l’artiste écrit.
  assert.doesNotMatch(module, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML|insertAdjacentHTML|https?:\/\//);
  // La porte est sur la page d’accueil, sous le tableau ; la page du tableau, autre document, ne la porte pas
  // (l’image ne pourrait pas suivre jusqu’à la visite).
  const home = read("index.html");
  assert.match(home, /<p class="um-tableau-ailleurs um-tableau-porte" data-prenom-artiste><span>Artiste, photographe&nbsp;\?<\/span> <button type="button" data-prenom-oeuvre>Essayer mon image<\/button><input type="file" accept="image\/jpeg,image\/png,image\/webp" hidden data-prenom-oeuvre-file><\/p>/);
  assert.match(home, /<a href="\.\/\?visit=immersive&amp;scene=rotonde" data-prenom-oeuvre-visit>La voir dans le musée<\/a><button type="button" data-prenom-oeuvre-back>Revenir au tableau<\/button>/);
  assert.doesNotMatch(read("tableau/index.html"), /data-prenom-oeuvre/);
  // L’affiche est celle de la visite : « À l’essai au musée », jamais « exposé ».
  assert.equal(WORK_TEXT.kicker, "À l’essai au musée");
  assert.doesNotMatch(Object.values(WORK_TEXT).flat().join(" "), /expos[ée]/i);
  assert.match(module, /drawWorkPoster\(poster\.getContext\("2d"\), POSTER_SIZE\.width, POSTER_SIZE\.height, \{image: work\.image, name: words\.name, plate: words\.title, kicker: WORK_TEXT\.kicker, address: address\(\), foot: WORK_TEXT\.foot\}\);/);
  // La visite : elle n’accroche qu’une image de cette page (adresse `blob:`), la signe par la fiche du cartel
  // (même filtre de mots), et la carte du prénom ne s’offre pas à qui vient avec son œuvre.
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /hangOwn\(id, \{url, title = "", name = ""\} = \{\}\) \{\s*if \(!\/\^blob:\/\.test\(String\(url\)\) \|\| !exhibits\.get\(id\)\) return;/);
  assert.match(engine, /captionTitle\.value = String\(title\)\.slice\(0, 80\);\s*captionText\.value = String\(name\)\.slice\(0, 80\);\s*saveCaption\(\);/);
  const name = read("rotonde-prenom.js");
  assert.match(name, /let brought = globalThis\.__TUM_OEUVRE\?\.url \? globalThis\.__TUM_OEUVRE : null;\s*globalThis\.__TUM_OEUVRE = null;/);
  // (26 décembre 2026 : la carte du prénom ne s’offre plus à personne à l’arrivée ; elle vient sur demande.)
  assert.match(name, /let offered = false;/);
  assert.match(name, /if \(brought && !app\.busy\) \{\s*app\.hangOwn\(NAME_FRAME, brought\);\s*brought = null;\s*\}/);
  // Une photo de téléphone est ramenée à une taille sûre avant d’être accrochée (les trois chemins : le choix
  // d’une image dans la visite, l’image apportée de l’accueil, l’image posée sur un mur de la galerie).
  assert.match(engine, /const VISITOR_ART_SIDE = mobile \? 1600 : 2048;/);
  assert.match(engine, /if \(side <= VISITOR_ART_SIDE\) return clampArtTexture\(texture\);/);
  assert.equal((engine.match(/const texture = visitorArtTexture\(loaded\);/g) || []).length, 2);
  // Une fois sa propre image accrochée, la place n’est plus dite « libre » : le cartel dit « à l’essai »,
  // jamais « exposée », dans les deux langues ; un tableau peint par le musée garde sa propre mention.
  assert.match(engine, /if \(!title\) exhibit\.kindLabel = t\("kind\.own"\);/);
  const words = read("rotonde-i18n.mjs");
  assert.match(words, /"kind\.own": "Votre œuvre, à l’essai",/);
  assert.match(words, /"kind\.own": "Your work, on trial",/);
  assert.doesNotMatch(name, /delete exhibit\.kindLabel/);
});

test("the film of a work relights the picture lamp over it, with the same film as a name painting", () => {
  // Le « peintre » d’une œuvre : même contrat que celui des tableaux, mais il ne peint rien — il éclaire.
  const stops = [];
  const calls = [];
  const ctx = {
    drawImage: (...args) => calls.push(["drawImage", ...args]),
    fillRect: (...args) => calls.push(["fillRect", ...args]),
    createRadialGradient: (...args) => {
      calls.push(["gradient", ...args]);
      return {addColorStop: (at, color) => stops.push([at, color])};
    }
  };
  const image = {name: "image"};
  const painter = workPainter(image, {width: 1600, height: 1000})(ctx, "Ana Morel", {width: 576, height: 360});
  assert.deepEqual(painter.stars, [], "no star word on an artist’s work");
  assert.equal(typeof painter.plan.seed, "number");
  assert.equal(painter.plan.seed, workPainter(image, {width: 10, height: 10})(ctx, "Ana Morel", {width: 10, height: 10}).plan.seed, "one name, one note");
  assert.notEqual(painter.plan.seed, workPainter(image, {width: 10, height: 10})(ctx, "Léo Brun", {width: 10, height: 10}).plan.seed);
  const alpha = color => Number(/rgba\(5,7,12,([0-9.e-]+)\)/.exec(color)[1]);
  // L’œuvre entière : l’image couvre la toile sans se déformer (ici, mêmes proportions : toute l’image).
  painter.step();
  assert.deepEqual(calls.at(-1), ["drawImage", image, 0, 0, 1600, 1000, 0, 0, 576, 360]);
  // La salle éteinte : l’œuvre est là, sous une ombre presque pleine, du haut jusqu’en bas.
  calls.length = 0;
  painter.stepTo(0);
  assert.deepEqual(calls.map(call => call[0]), ["drawImage", "gradient", "fillRect"]);
  assert.deepEqual(stops.map(([at, color]) => [at, alpha(color)]), [[0, 0.93], [1, 0.93]]);
  // À mi-chemin : le haut, sous l’applique, est déjà éclairé ; le bas attend encore.
  stops.length = 0;
  painter.stepTo(0.5);
  const [top, bottom] = stops.map(([, color]) => alpha(color));
  assert.ok(top < 0.1 && bottom > 0.5, `the light comes down from the lamp (${top}, ${bottom})`);
  // La lumière ne recule jamais.
  let last = [1, 1];
  for (let part = 0; part <= 1.0001; part += 0.05) {
    stops.length = 0;
    painter.stepTo(Math.min(1, part));
    const now = stops.length ? stops.map(([, color]) => alpha(color)) : [0, 0];
    assert.ok(now[0] <= last[0] + 1e-9 && now[1] <= last[1] + 1e-9);
    last = now;
  }
  // En pleine lumière : l’image seule, sans voile.
  calls.length = 0;
  painter.stepTo(1);
  assert.deepEqual(calls.map(call => call[0]), ["drawImage"]);
  // Une image plus large que la toile : recadrée au milieu, jamais déformée.
  calls.length = 0;
  workPainter(image, {width: 2000, height: 500})(ctx, "A", {width: 400, height: 400}).step();
  assert.deepEqual(calls.at(-1), ["drawImage", image, 750, 0, 500, 500, 0, 0, 400, 400]);

  // Le film est celui du tableau de prénom : la plaque porte le titre de l’œuvre, le haut le nom de l’artiste.
  const film = read("accueil-film.mjs");
  assert.match(film, /export function filmLayers\(width, height, makeCanvas, \{ratio = 3 \/ 4, name = "", kicker = "", plate = name\} = \{\}\) \{/);
  assert.match(film, /drawBehind\(back, layout, \{plate\}\);/);
  // Une œuvre en hauteur (1 pour 2) garde, dans le film, la hauteur d’un tableau de prénom : le nom au-dessus,
  // la plaque et le nom du musée en dessous tiennent dans l’image.
  const sheets = () => ({width: 0, height: 0, getContext: () => fakeContext()});
  const tall = filmLayers(FILM.width, FILM.height, sheets, {ratio: 0.5, name: "Ana Morel", kicker: "À l’essai au musée", plate: "Sans titre"}).layout;
  const name = filmLayers(FILM.width, FILM.height, sheets, {ratio: 3 / 4, name: "Ana Morel", kicker: "À l’essai au musée"}).layout;
  assert.ok(Math.abs(tall.opening.w / tall.opening.h - 0.5) < 0.01, "the opening keeps the work’s shape");
  assert.ok(tall.frame.h <= name.frame.h * 1.02, `a tall work is no taller than a name painting (${tall.frame.h} / ${name.frame.h})`);
  assert.ok(tall.frame.y >= name.frame.y - 2 && tall.plate.y + tall.plate.h <= name.plate.y + name.plate.h + 2, "name above and plate below keep their room");
  const wide = filmLayers(FILM.width, FILM.height, sheets, {ratio: 2, name: "Ana Morel", kicker: ""}).layout;
  assert.ok(Math.abs(wide.frame.w - FILM.width * 0.8) < 1, "a wide work spans four fifths of the film");
  assert.match(film, /filmLayers\(film\.width, film\.height, makeCanvas, \{ratio, name, kicker: texts\.kicker, plate: texts\.plate\}\);/);
  assert.equal(typeof filmLayers, "function");
  assert.equal(typeof filmShow, "function");
  assert.ok(FILM.width === 720 && FILM.height === 1280);

  // Les mots du film : « à l’essai », jamais « exposée » ; l’invitation de la dernière image.
  assert.equal(WORK_TEXT.filmFoot, "Et la vôtre\u00a0?");
  assert.equal(WORK_TEXT.filmLead, "Essayez votre image sur");
  assert.match(WORK_TEXT.filming, /^Le musée filme votre œuvre/);
  assert.match(WORK_TEXT.filmReady, /Rien n’a quitté votre appareil\.$/);
  assert.equal(workSlug("Ana Morel"), "ana-morel");
  assert.equal(workSlug("Éloïse d’Été"), "eloise-d-ete");
  assert.equal(workSlug("***"), "oeuvre");

  // Le bouton : dans la fiche de signature, caché tant que le navigateur ne sait pas enregistrer ; la page prête
  // son chargeur du film et son contexte sonore, ouvert dans le geste du toucher.
  const home = read("index.html");
  assert.match(home, /<button type="submit" class="is-primary">Faire l’affiche<\/button>\s*<button type="button" data-prenom-oeuvre-film hidden>Filmer mon œuvre<\/button>/);
  const page = read("accueil-prenom.js");
  assert.match(page, /film: canFilm \? filmModule : null,\s*sound: openSound,\s*calm: reducedMotion,/);
  const module = read("accueil-oeuvre.mjs");
  assert.match(module, /if \(filmButton && film\) \{\s*filmButton\.hidden = false;/);
  assert.match(module, /sound\(\);\s*if \(!signed\(\)\) return;/);
  assert.match(module, /createPainting: \(ctx, name, options\) => workPainter\(work\.image, work\.size\)\(ctx, name, options\),/);
  assert.match(module, /texts: \{kicker: WORK_TEXT\.kicker, plate: work\.words\.title \|\| name, foot: WORK_TEXT\.filmFoot, lead: WORK_TEXT\.filmLead, address: address\(\), veil: 0\.9\},/);
  // La dernière image : le voile se règle (0,7 pour un tableau de prénom, plus dense pour une œuvre).
  assert.match(film, /veil = 0\.7, serif = /);
  assert.match(film, /ctx\.fillStyle = `rgba\(7,9,14,\$\{veil\}\)`;/);
  // Le film d’un tableau de prénom n’a rien à faire sous une œuvre : son bouton d’affiche s’efface pendant l’essai.
  assert.match(module, /const aside = \["form", "actions", "ailleurs", "fiche", "duo", "visit", "film-sheet", "artiste", "poster"\]\.map\(\$\)\.filter\(Boolean\);/);
});
