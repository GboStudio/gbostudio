/**
 * Passe « réel 7 » : le film de la naissance du tableau, et le mur sur mesure peint aux mots du visiteur.
 * Le film se fait dans la page (le navigateur enregistre sa propre toile) et son module ne se charge qu’au
 * toucher ; le mur se peint sous les yeux du visiteur, sur son appareil. Rien n’est envoyé ni gardé.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {FILM, FILM_TEXT, FILM_TYPES, drawFilmFrame, filmLayers, filmPart, filmSeconds, filmStudio, pickFilmType, recordFilm} from "../accueil-film.mjs";
import {STRINGS} from "../rotonde-i18n.mjs";
import {GALLERY_BESPOKE} from "../rotonde-galerie.mjs";
import {CAPTION_TITLE_MAX, captionOf} from "../rotonde-viral.mjs";
import {createPainting, paintingKey, paintingPlan} from "../rotonde-peintre.mjs";
import {nameFileSlug, nameFromHash, nameLink, nameVisitLink, ownNameHash, printedNameAddress} from "../rotonde-tableau.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const at = name => new URL("../" + name, import.meta.url);

/** Contexte de remplacement : il accepte tous les gestes du dessin et en garde la trace. */
function fakeContext(calls = []) {
  const gradient = {addColorStop() {}};
  return new Proxy({calls}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "measureText") return text => ({width: String(text).length * 10});
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      if (key === "createPattern") return () => ({});
      if (key === "getImageData") return (x, y, w, h) => ({data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h});
      if (key === "createImageData") return (w, h) => ({data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h});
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
const fakeCanvas = (width, height) => {
  const calls = [];
  const ctx = fakeContext(calls);
  return {width, height, calls, getContext: () => ctx};
};

test("the film is short, upright, and spends most of its time on the painting being born", () => {
  assert.equal(FILM.width / FILM.height, 9 / 16);
  assert.ok(FILM.width >= 720 && FILM.fps === 30);
  const total = filmSeconds();
  assert.ok(total >= 6 && total <= 8, "six to eight seconds: " + total);
  assert.ok(FILM.paint / total > 0.55, "the painting takes most of the film");
  // La toile apprêtée d’abord, le tableau qui naît, puis le tableau fini qu’on laisse voir.
  assert.equal(filmPart(0), 0);
  assert.equal(filmPart(FILM.lead), 0);
  assert.ok(filmPart(FILM.lead + FILM.paint / 2) > 0.49 && filmPart(FILM.lead + FILM.paint / 2) < 0.51);
  assert.equal(filmPart(FILM.lead + FILM.paint), 1);
  assert.equal(filmPart(total), 1);
  assert.equal(filmPart(999), 1);
  assert.equal(filmPart(NaN), 0);
  assert.equal(filmPart(-3), 0);
  let last = 0;
  for (let t = 0; t <= total; t += 0.05) {
    const part = filmPart(t);
    assert.ok(part >= last, "never goes back");
    last = part;
  }
});

test("the film is recorded as MP4 where the browser can, WebM otherwise, and not at all where it cannot", () => {
  const knows = types => Object.assign(function Recorder() {}, {isTypeSupported: type => types.includes(type)});
  assert.equal(pickFilmType(knows(["video/webm", "video/mp4"])), "video/mp4");
  assert.equal(pickFilmType(knows(["video/webm;codecs=vp9", "video/webm"])), "video/webm;codecs=vp9");
  assert.equal(pickFilmType(knows([])), "");
  assert.equal(pickFilmType(undefined), "");
  assert.equal(pickFilmType(function Recorder() {}), "");
  assert.ok(FILM_TYPES.indexOf("video/mp4") < FILM_TYPES.indexOf("video/webm"), "MP4 first: it posts everywhere");
});

test("a frame of the film is the poster of the name: wall and texts behind, canvas, then frame and light", () => {
  const layers = filmLayers(FILM.width, FILM.height, fakeCanvas, {ratio: 3 / 4, name: "Léa", kicker: "Le tableau de", address: "gbostudio.fr/the-unreal-museum", foot: "Et le vôtre ?"});
  assert.equal(layers.behind.width, FILM.width);
  assert.equal(layers.before.height, FILM.height);
  const {opening} = layers.layout;
  assert.ok(opening.w > FILM.width * 0.5 && opening.h > FILM.height * 0.4, "the painting fills the film");
  assert.ok(Math.abs(opening.w / opening.h - 3 / 4) < 0.02, "at the painting’s proportions");
  // Les textes sont écrits une fois, sur le calque de fond : le prénom, l’adresse, l’invitation.
  const written = layers.behind.calls.filter(call => call[0] === "fillText").map(call => call[1]);
  for (const text of ["Léa", "gbostudio.fr/the-unreal-museum", "Et le vôtre ?"]) assert.ok(written.some(item => String(item).includes(text)), text);
  const stage = fakeCanvas(FILM.width, FILM.height);
  const paper = fakeCanvas(Math.round(opening.w), Math.round(opening.h));
  drawFilmFrame(stage.getContext("2d"), layers, paper);
  const drawn = stage.calls.filter(call => call[0] === "drawImage");
  assert.deepEqual(drawn.map(call => call[1]), [layers.behind, paper, layers.before]);
  assert.deepEqual(drawn[1].slice(2), [opening.x, opening.y, opening.w, opening.h]);
});

test("recording paints the whole painting, hands over one file, and frees the camera", async () => {
  let time = 0;
  const events = {};
  const tracks = [{stopped: false, stop() { this.stopped = true; }}];
  class Recorder {
    static isTypeSupported(type) {
      return type === "video/webm";
    }
    constructor(stream, options) {
      Recorder.options = options;
      Recorder.stream = stream;
    }
    addEventListener(name, run) {
      events[name] = run;
    }
    start() {
      Recorder.started = true;
    }
    stop() {
      events.dataavailable({data: new Blob(["film"])});
      events.stop();
    }
  }
  const stages = [];
  const makeCanvas = (width, height) => {
    const canvas = fakeCanvas(width, height);
    canvas.captureStream = fps => {
      stages.push({canvas, fps});
      return {getTracks: () => tracks};
    };
    return canvas;
  };
  let shownStage = null;
  let painted = null;
  const film = await recordFilm({
    name: "Léa",
    texts: {kicker: "Le tableau de", address: "gbostudio.fr", foot: "Et le vôtre ?"},
    makeCanvas,
    createPainting: (ctx, word, options) => {
      painted = createPainting(ctx, word, options);
      return painted;
    },
    onStage: stage => {
      shownStage = stage;
    },
    Recorder,
    // Une horloge de banc : chaque image avance d’un dixième de seconde.
    frame: run => {
      time += 100;
      queueMicrotask(run);
    },
    clock: () => time
  });
  assert.equal(film.type, "video/webm");
  assert.equal(film.extension, "webm");
  assert.ok(film.blob.size > 0);
  assert.equal(Recorder.options.mimeType, "video/webm");
  assert.equal(stages.length, 1);
  assert.equal(stages[0].fps, FILM.fps);
  assert.equal(shownStage, stages[0].canvas, "the visitor watches the canvas being filmed");
  assert.equal(shownStage.width, FILM.width);
  assert.ok(painted.finished, "the film ends on the finished painting");
  assert.ok(tracks[0].stopped, "the stream is released");
  // Sans enregistreur, pas de film — et la page le dit au lieu de rester muette.
  await assert.rejects(() => recordFilm({name: "Léa", makeCanvas, createPainting, Recorder: undefined}), /film/);
});

test("the film module loads only on demand, stays small, and talks to no server", () => {
  const film = read("accueil-film.mjs");
  const page = read("accueil-prenom.js");
  // Chargé au toucher seulement : la page du tableau ne le compte pas dans son poids d’ouverture.
  assert.match(page, /const \{filmStudio\} = await import\("\.\/accueil-film\.mjs\?v=[0-9a-z]+"\);/);
  assert.doesNotMatch(page, /from "\.\/accueil-film\.mjs/);
  assert.deepEqual([...film.matchAll(/from "\.\/([a-z-]+\.mjs)\?v=/g)].map(match => match[1]), ["rotonde-cimaise.mjs"]);
  assert.ok(gzipSync(readFileSync(at("accueil-film.mjs"))).length < 4 * 1024, "under 4 KB compressed");
  assert.doesNotMatch(film, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML|https?:\/\//);
  // Le bouton n’existe que là où le navigateur sait enregistrer une toile, et sur les deux pages.
  assert.match(page, /const canFilm = typeof window\.MediaRecorder === "function" && typeof HTMLCanvasElement\.prototype\.captureStream === "function";/);
  assert.match(page, /if \(filmButton && \$\("film-sheet"\) && \$\("film-screen"\) && canFilm\) \{\s*filmButton\.hidden = false;/);
  for (const file of ["index.html", "tableau/index.html"]) {
    const html = read(file);
    assert.match(html, /<button type="button" data-prenom-film hidden>Filmer la peinture<\/button>/, file);
    assert.match(html, /data-prenom-film-sheet/, file);
    assert.match(html, /data-prenom-film-save/, file);
  }
  // Si le module ne se charge pas (réseau coupé), la page le dit au lieu de rester muette.
  assert.match(page, /\} catch \{\s*say\(TEXT\.filmFailed\);\s*return;\s*\}\s*studio\.record\(\);/);
  // Un nouveau prénom peint referme le film précédent.
  assert.match(page, /function hideFilm\(\) \{\s*studio\?\.hide\(\);\s*\}/);
  assert.match(FILM_TEXT.ready, /Rien n’a quitté votre appareil\./);
});

test("the film studio shows the take, then the video, and throws away a film that is no longer the right one", async () => {
  const says = [];
  const node = () => ({hidden: true, children: [], disabled: false, dataset: {}, listeners: {}, replaceChildren(...items) { this.children = items; }, scrollIntoView() {}, addEventListener(name, run) { this.listeners[name] = run; }});
  const made = [];
  const screen = Object.assign(node(), {ownerDocument: {createElement: tag => { const item = {tag, attrs: {}, setAttribute(key, value) { this.attrs[key] = value; }, play: () => Promise.resolve()}; made.push(item); return item; }}});
  const parts = {home: node(), button: node(), sheet: node(), screen, share: node(), save: node()};
  let shown = "Léa";
  const urls = [];
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => { urls.push("made"); return "blob:film"; };
  URL.revokeObjectURL = () => { urls.push("freed"); };
  try {
    const studio = filmStudio({
      ...parts,
      say: text => says.push(text),
      failed: "raté",
      makeCanvas: () => ({}),
      createPainting: () => ({}),
      current: () => shown,
      describe: name => ({ratio: 3 / 4, texts: {}, file: "tableau-" + nameFileSlug(name), title: "Titre", message: "Message"}),
      record: async ({onStage}) => {
        onStage({stage: true});
        // Pendant la prise : la toile filmée est à l’écran, la feuille est ouverte.
        assert.equal(parts.sheet.hidden, false);
        assert.deepEqual(parts.screen.children, [{stage: true}]);
        assert.equal(parts.button.disabled, true);
        return {blob: new Blob(["film"]), type: "video/mp4", extension: "mp4"};
      }
    });
    await studio.record();
    assert.equal(says[0], FILM_TEXT.filming);
    assert.equal(says.at(-1), FILM_TEXT.ready);
    assert.equal(parts.home.dataset.prenomFilm, "Léa");
    assert.equal(parts.save.download, "tableau-lea.mp4");
    assert.equal(parts.save.hidden, false);
    assert.equal(parts.button.disabled, false);
    assert.equal(made[0].tag, "video");
    assert.equal(made[0].muted, true);
    assert.equal(made[0].attrs["aria-label"], FILM_TEXT.label);
    // Refermé : l’écran est vidé et la vidéo rendue au navigateur.
    studio.hide();
    assert.equal(parts.sheet.hidden, true);
    assert.deepEqual(parts.screen.children, []);
    assert.deepEqual(urls, ["made", "freed"]);
    // Un autre prénom peint pendant la prise : le film est jeté, sans message d’erreur.
    const before = says.length;
    const late = filmStudio({...parts, say: text => says.push(text), failed: "raté", makeCanvas: () => ({}), createPainting: () => ({}), current: () => shown, describe: () => ({file: "x"}), record: async () => { shown = "Tom"; return {blob: new Blob(["film"]), type: "video/mp4", extension: "mp4"}; }});
    await late.record();
    assert.equal(parts.sheet.hidden, true);
    assert.ok(!says.slice(before).includes("raté") && !says.slice(before).includes(FILM_TEXT.ready));
    // Une prise qui échoue le dit.
    const broken = filmStudio({...parts, say: text => says.push(text), failed: "raté", makeCanvas: () => ({}), createPainting: () => ({}), current: () => shown, describe: () => ({file: "x"}), record: async () => { throw new Error("film"); }});
    await broken.record();
    assert.equal(says.at(-1), "raté");
    assert.equal(parts.button.disabled, false);
  } finally {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
  }
});

test("files are named after the name, accents brought back to their letter", () => {
  assert.equal(nameFileSlug("Léa"), "lea");
  assert.equal(nameFileSlug("Léa & Tom"), "lea-tom");
  assert.equal(nameFileSlug("Zoé-Hélène"), "zoe-helene");
  assert.equal(nameFileSlug("Ægir"), "gir");
  assert.equal(nameFileSlug("  "), "prenom");
  assert.equal(nameFileSlug("李"), "prenom");
  assert.equal(nameFileSlug(null), "prenom");
  assert.doesNotMatch(nameFileSlug("../../etc/passwd"), /[./]/);
  const page = read("accueil-prenom.js");
  assert.match(page, /new File\(\[blob\], "tableau-" \+ nameFileSlug\(name\) \+ "\.jpg", \{type: "image\/jpeg"\}\);/);
  assert.match(page, /file: "tableau-" \+ nameFileSlug\(name\),/);
  assert.match(read("accueil-film.mjs"), /file = new File\(\[film\.blob\], about\.file \+ "\." \+ film\.extension, \{type: film\.type\}\);/);
});

test("a bespoke wall can be painted from the visitor’s own words, on the device, through the common filter", () => {
  const gallery = read("rotonde-galerie.js");
  const engine = read("rotonde-pilote.js");
  // La fiche du cartel sert à écrire : son filtre est celui de tout le musée. Depuis la passe « réel 8 », le mot
  // à peindre est une question à part : il ne signe rien, et la signature de l’image garde sa propre fiche.
  assert.match(gallery, /app\.openCaption\(exhibit, \{\s*labels: \{title: t\(`gallery\.bespokeWord\.\$\{use\}`\),[^\n]*\},\s*value: shown\?\.said \? \{title: shown\.said, text: shown\.note\} : null,\s*save: asked => paintBespoke\(module\.id, asked\.title, asked\.text\)\s*\}\);/);
  assert.match(engine, /const result = captionOf\(captionTitle\.value, captionText\.value\);\s*if \(result\.error\) \{/);
  assert.match(engine, /if \(captionAsk\) \{\s*const \{save\} = captionAsk;\s*closeCaption\(\);\s*save\(\{title: result\.title, text: result\.text\}\);/);
  const saving = engine.slice(engine.indexOf("function saveCaption("));
  assert.ok(saving.indexOf("if (result.error) {") < saving.indexOf("if (captionAsk) {"), "the common filter runs before the answer is handed over");
  assert.equal(captionOf("Léa & Tom", "14 juin 2027").error, "");
  assert.notEqual(captionOf("connard", "").error, "");
  assert.notEqual(captionOf("Léa", "écris à moi@exemple.fr").error, "");
  // Ce qui s’écrit dans la fiche se peint : un nom, deux prénoms — deux astres pour un couple.
  assert.ok(CAPTION_TITLE_MAX >= 32);
  assert.ok(paintingPlan("Léa & Tom").duo);
  assert.equal(paintingKey("Tom & Léa"), paintingKey("Léa & Tom"));
  // Un champ vide rend le mur à l’exemple du musée.
  assert.match(gallery, /if \(!paintingKey\(word\)\) \{\s*unhangBespoke\(id\);\s*return;\s*\}/);
  // Peint sous les yeux du visiteur, en quelques secondes ; d’un coup si l’appareil demande moins de mouvement.
  // (Passe « réel 9 » : le peintre reçoit les toiles du mur, pour y répartir le mot écrit en étoiles.)
  assert.match(gallery, /const work = createPainting\(sheet\.getContext\("2d"\), word, \{width: size\.width, height: size\.height, makeCanvas: paintSheet, live: true, panes: galleryBespokePanes\(bespoke\.layout\)\}\);/);
  assert.match(gallery, /work\.painting\.stepTo\(app\.reducedMotion \? 1 : Math\.min\(1, \(now - work\.since\) \/ \(BESPOKE_PAINT_SECONDS \* 1000\)\)\);/);
  const seconds = Number(gallery.match(/const BESPOKE_PAINT_SECONDS = ([0-9.]+);/)[1]);
  assert.ok(seconds >= 3 && seconds <= 8, "long enough to watch, short enough not to wait");
  // Jamais un grand mur en mosaïque : au moins 384 points sur l’appareil le plus lent, 512 sur téléphone — pour
  // le mur peint aux mots du visiteur comme pour l’exemple du musée (passe « réel 9 »).
  assert.match(gallery, /const size = galleryBespokeSize\(bespoke\.layout, app\.quality === "legere" \? 384 : mobile \? 512 : 900\);/);
  assert.match(gallery, /const side = app\.quality === "legere" \? \(next\.whole \? 384 : 192\) :/);
  // La plaque de laiton porte les mots du visiteur, puis retrouve son texte quand le mur revient à l’exemple.
  assert.match(gallery, /engravePlate\(id, note && note\.length <= 30 \? t\("gallery\.bespokePlate", \{word, note\}\) : word\);/);
  assert.equal((gallery.match(/engravePlate\(id\);/g) || []).length, 2, "the plate is restored by an image and by the example");
  // La demande emporte le mur, la composition et les mots.
  assert.match(gallery, /if \(what && shown\.said\) what \+= t\("gallery\.bespokeWhatWord", \{word: shown\.said\}\) \+ \(shown\.note \? " — " \+ shown\.note : ""\);/);
  // Rien n’est envoyé, rien n’est gardé, et aucun texte ne dit que le mur est exposé.
  assert.doesNotMatch(gallery, /localStorage|sessionStorage|\bfetch\(|XMLHttpRequest|sendBeacon/);
  for (const lang of ["fr", "en"]) {
    for (const key of ["gallery.bespokePainted", "gallery.bespokeDone", "gallery.bespokePainting", "gallery.bespokeWordHint"]) {
      assert.doesNotMatch(STRINGS[lang][key], /expos[ée]|exhibited|en ligne|online|publi|€/i, key);
    }
    for (const item of GALLERY_BESPOKE) {
      for (const key of [`gallery.bespokeWrite.${item.use}`, `gallery.bespokeWord.${item.use}`, `gallery.useShort.${item.use}`]) assert.ok(STRINGS[lang][key], key);
    }
  }
  assert.match(STRINGS.fr["gallery.bespokeDone"], /Vous seul le voyez : rien n’est envoyé/);
  assert.match(STRINGS.fr["gallery.bespokeWordHint"], /Rien n’est envoyé/);
  // La plaque d’un mur sur mesure dit son usage.
  assert.match(STRINGS.fr["gallery.partnerPlate"], /Sur mesure · \{use\}/);
});

test("on a phone the folded label keeps the useful line, and is not rebuilt while the museum paints", () => {
  const gallery = read("rotonde-galerie.js");
  const engine = read("rotonde-pilote.js");
  // Deuxième ligne d’un mur à cadres : le cadre choisi et qu’il est libre — ou que c’est l’image du visiteur.
  for (const key of ["gallery.frameChosen", "gallery.framesOne"]) {
    assert.match(STRINGS.fr[key], /cadre libre/i, key);
    assert.match(STRINGS.en[key], /free frame/i, key);
  }
  for (const key of ["gallery.frameYours", "gallery.framesOneYours"]) {
    assert.match(STRINGS.fr[key], /^Votre image, à l’essai/, key);
    assert.match(STRINGS.fr[key], /démonstration/, key);
    assert.match(STRINGS.en[key], /demonstration/, key);
    assert.doesNotMatch(STRINGS.fr[key] + STRINGS.en[key], /expos[ée]|exhibited/i, key);
  }
  assert.match(gallery, /const yours = Boolean\(held\?\.arts\.has\(slot\.ordinal\)\);/);
  // Pendant que le musée peint, seul le texte du cartel suit : ni les boutons ni « Plus » ne sont refaits.
  assert.match(gallery, /if \(shown\?\.offer && shown\.slots\.length\) app\.refreshCartel\(shown\.exhibit\);/);
  assert.match(engine, /function refreshCartel\(exhibit\) \{\s*if \(cartel\.hidden \|\| focused\?\.id !== exhibit\.id\) return;/);
  const refresh = engine.slice(engine.indexOf("function refreshCartel("), engine.indexOf("function fillCartel("));
  assert.doesNotMatch(refresh, /replaceChildren|classList|moreActions/);
});

test("the author is welcomed as the author in the visit, and the sign does not travel", () => {
  const HOME = "https://gbostudio.fr/the-unreal-museum/tableau/#tableau=L%C3%A9a";
  // Le lien de l’auteur dit « c’est le mien » ; celui d’un ami, non. Les deux portent le même prénom.
  const mine = nameVisitLink("Léa", HOME, true);
  const friend = nameVisitLink("Léa", HOME);
  assert.equal(mine, "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde#mon-tableau=L%C3%A9a");
  assert.equal(friend, "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde#tableau=L%C3%A9a");
  assert.equal(nameFromHash(new URL(mine).hash), "Léa");
  assert.equal(ownNameHash(new URL(mine).hash), true);
  assert.equal(ownNameHash(new URL(friend).hash), false);
  assert.equal(nameFromHash(new URL(nameVisitLink("Léa & Tom", HOME, true)).hash), "Léa & Tom");
  // Un mot refusé ne laisse rien dans le lien, signe compris ; une autre ancre n’est pas un tableau.
  assert.equal(nameVisitLink("connard", HOME, true), "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde");
  for (const hash of ["", "#mon-tableau=", "#mon-tableau=connard", "#mon-autre=Léa", "#prereservation"]) assert.equal(ownNameHash(hash), false, hash);
  // Le lien qu’on envoie à un ami ne porte jamais le signe.
  assert.doesNotMatch(nameLink("Léa", HOME), /mon-tableau/);
  // La visite lit le signe une fois, puis remet l’adresse sous sa forme ordinaire.
  const feature = read("rotonde-prenom.js");
  assert.match(feature, /const mine = ownNameHash\(location\.hash\);\s*const own = Boolean\(guest\) && \(mine \|\| guest === window\.__TUM_PRENOM_AUTEUR\);/);
  assert.match(feature, /if \(mine\) history\.replaceState\(history\.state, "", location\.pathname \+ location\.search \+ "#tableau=" \+ encodeURIComponent\(guest\)\);/);
  assert.match(feature, /state\.paint\(guest, !own\);/);
});

test("the poster and the film print the address of the light page", () => {
  for (const from of ["https://gbostudio.fr/the-unreal-museum/", "https://gbostudio.fr/the-unreal-museum/tableau/#tableau=L%C3%A9a", "https://gbostudio.fr/the-unreal-museum/index.html?scene=rotonde"]) {
    assert.equal(printedNameAddress(from), "gbostudio.fr/the-unreal-museum/tableau", from);
  }
  const page = read("accueil-prenom.js");
  assert.equal((page.match(/address: printedNameAddress\(location\.href\)/g) || []).length, 2, "the poster and the film");
  assert.match(read("rotonde-prenom.js"), /address: printedNameAddress\(location\.href\)/);
  // La page existe bien à cette adresse.
  assert.ok(read("tableau/index.html").includes("data-prenom-form"));
});
