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
import {WORK_LIMITS, WORK_MAX_BYTES, WORK_TEXT, WORK_TYPES, drawWork, workAccepted, workRatio, workStudio, workWords} from "../accueil-oeuvre.mjs";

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
  assert.match(read("rotonde-pilote.js"), /\["image\/jpeg", "image\/png", "image\/webp"\]\.includes\(file\.type\) \|\| file\.size > 15 \* 1024 \* 1024/);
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
  assert.ok(gzipSync(readFileSync(new URL("../accueil-oeuvre.mjs", import.meta.url))).length < 4.5 * 1024, "under 4.5 KB compressed");
  assert.deepEqual([...module.matchAll(/from "\.\/([a-z-]+\.mjs)\?v=/g)].map(match => match[1]).sort(), ["rotonde-affiche.mjs", "rotonde-cimaise.mjs", "rotonde-mots.mjs"]);
  // Rien ne part, rien n’est gardé, aucun HTML construit avec ce que l’artiste écrit.
  assert.doesNotMatch(module, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML|insertAdjacentHTML|https?:\/\//);
  // La porte est sur la page d’accueil, sous le tableau ; la page du tableau, autre document, ne la porte pas
  // (l’image ne pourrait pas suivre jusqu’à la visite).
  const home = read("index.html");
  assert.match(home, /<p class="um-tableau-ailleurs" data-prenom-artiste><span>Vous peignez, dessinez, photographiez&nbsp;\?<\/span> <button type="button" data-prenom-oeuvre>Essayer mon image<\/button><input type="file" accept="image\/jpeg,image\/png,image\/webp" hidden data-prenom-oeuvre-file><\/p>/);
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
  assert.match(name, /let offered = !brought;/);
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
