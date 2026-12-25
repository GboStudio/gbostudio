/**
 * Passe « réel 7 » : le film de la naissance du tableau, et le mur sur mesure peint aux mots du visiteur.
 * Passe « réel 10 » : le film refait — il s’ouvre sur le tableau fini, l’objectif s’avance, les étoiles
 * s’allument, l’invitation s’écrit en grand au milieu de l’image, et la page fabrique sa musique.
 * Le film se fait dans la page (le navigateur enregistre sa propre toile) et son module ne se charge qu’au
 * toucher ; le mur se peint sous les yeux du visiteur, sur son appareil. Rien n’est envoyé ni gardé.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {FILM, FILM_SCREEN_STYLE, FILM_SOUND_TYPES, FILM_TEXT, FILM_TYPES, drawFilmEnd, drawFilmFrame, filmLayers, filmNote, filmScene, filmSeconds, filmShow, filmSound, filmStudio, pickFilmType, playFilm, recordFilm} from "../accueil-film.mjs";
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

/** Contexte sonore de remplacement : il note les nœuds créés, leurs réglages et ce qu’on y programme. */
function fakeAudio() {
  const made = [];
  const param = () => {
    const plan = [];
    return new Proxy({value: 0, plan}, {
      get(target, key) {
        if (key in target) return target[key];
        return (...args) => {
          plan.push([key, ...args]);
        };
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      }
    });
  };
  const node = kind => {
    const item = {kind, links: [], cut: false, gain: param(), frequency: param(), Q: param(), connect(to) { this.links.push(to); }, disconnect() { this.cut = true; }, start(when) { this.from = when; }, stop(when) { this.until = when; }};
    made.push(item);
    return item;
  };
  const track = {kind: "audio", stopped: false, stop() { this.stopped = true; }};
  return {
    made,
    track,
    currentTime: 2,
    state: "running",
    sampleRate: 8000,
    destination: {speaker: true},
    createGain: () => node("gain"),
    createOscillator: () => node("voice"),
    createBiquadFilter: () => node("filter"),
    createBufferSource: () => node("source"),
    createBuffer: (channels, length) => ({length, getChannelData: () => new Float32Array(length)}),
    createMediaStreamDestination: () => ({line: true, stream: {getAudioTracks: () => [track]}})
  };
}

test("the film is short and upright: it opens on the finished painting, then spends most of its time on the painting being born", () => {
  assert.equal(FILM.width / FILM.height, 9 / 16);
  assert.ok(FILM.width >= 720 && FILM.fps === 30);
  const total = filmSeconds();
  assert.equal(total, FILM.cover + FILM.wipe + FILM.paint + FILM.hold + FILM.end);
  assert.ok(total >= 7 && total <= 9, "seven to nine seconds: " + total);
  assert.ok(FILM.paint / total > 0.5, "the painting takes most of the film");
  // La première image est le tableau fini : c’est elle qu’une vignette montre (critique n° 6 : le film
  // commençait par une toile vide).
  assert.deepEqual(filmScene(0), {cover: 1, part: 0, stars: 0, end: 0, zoom: 1});
  assert.equal(filmScene(FILM.cover).cover, 1);
  // Puis la toile se vide, et le tableau renaît.
  const paintAt = FILM.cover + FILM.wipe;
  assert.ok(filmScene(FILM.cover + FILM.wipe / 2).cover > 0.4 && filmScene(FILM.cover + FILM.wipe / 2).cover < 0.6);
  assert.equal(filmScene(paintAt).cover, 0);
  assert.equal(filmScene(paintAt).part, 0);
  const half = filmScene(paintAt + FILM.paint / 2).part;
  assert.ok(half > 0.49 && half < 0.51);
  // Le tableau fini, ses étoiles s’allument ; l’invitation ne vient qu’ensuite.
  const holdAt = paintAt + FILM.paint;
  assert.deepEqual([filmScene(holdAt).part, filmScene(holdAt).stars, filmScene(holdAt).end], [1, 0, 0]);
  assert.equal(filmScene(holdAt + FILM.hold).stars, 1);
  assert.equal(filmScene(holdAt + FILM.hold).end, 0);
  assert.equal(filmScene(total).end, 1);
  assert.ok(filmScene(holdAt + FILM.hold + 0.5).end === 1, "the invitation is fully written a second before the end");
  // L’objectif s’avance pendant la peinture, sans à-coup, et s’arrête quand l’invitation paraît.
  assert.ok(FILM.zoom >= 0.06 && FILM.zoom <= 0.14);
  let last = filmScene(0);
  for (let t = 0; t <= total + 0.2; t += 0.05) {
    const scene = filmScene(t);
    assert.ok(scene.part >= last.part && scene.stars >= last.stars && scene.end >= last.end && scene.cover <= last.cover, "nothing goes back");
    assert.ok(scene.zoom >= last.zoom && scene.zoom - last.zoom < 0.004, "the lens only moves forward, gently");
    last = scene;
  }
  assert.ok(Math.abs(filmScene(holdAt + FILM.hold).zoom - (1 + FILM.zoom)) < 1e-9);
  assert.equal(filmScene(total).zoom, filmScene(holdAt + FILM.hold).zoom);
  for (const odd of [NaN, -3, undefined]) assert.deepEqual(filmScene(odd), filmScene(0));
  assert.equal(filmScene(999).end, 1);
});

test("the film is recorded as MP4 where the browser can, WebM otherwise, and not at all where it cannot", () => {
  const knows = types => Object.assign(function Recorder() {}, {isTypeSupported: type => types.includes(type)});
  assert.equal(pickFilmType(knows(["video/webm", "video/mp4"])), "video/mp4");
  assert.equal(pickFilmType(knows(["video/webm;codecs=vp9", "video/webm"])), "video/webm;codecs=vp9");
  assert.equal(pickFilmType(knows([])), "");
  assert.equal(pickFilmType(undefined), "");
  assert.equal(pickFilmType(function Recorder() {}), "");
  assert.ok(FILM_TYPES.indexOf("video/mp4") < FILM_TYPES.indexOf("video/webm"), "MP4 first: it posts everywhere");
  // Avec le son : H.264 et AAC, le seul MP4 que lisent tous les téléphones et toutes les applications.
  assert.equal(FILM_SOUND_TYPES[0], "video/mp4;codecs=avc1.42E01E,mp4a.40.2");
  assert.equal(pickFilmType(knows(["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1.42E01E", "video/mp4"]), true), "video/mp4;codecs=avc1.42E01E,mp4a.40.2");
  // Un navigateur qui sait le MP4 mais pas l’AAC : le film reste un MP4 muet, plutôt qu’un MP4 qu’on ne
  // pourrait pas poster (le banc Linux en est un : il proposerait de l’Opus dans un MP4).
  assert.equal(pickFilmType(knows(["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9,opus", "video/mp4;codecs=avc1.42E01E,opus"]), true), "");
  // Sans MP4 du tout, le WebM porte le son.
  assert.equal(pickFilmType(knows(["video/webm;codecs=vp8", "video/webm", "video/webm;codecs=vp8,opus"]), true), "video/webm;codecs=vp8,opus");
  assert.equal(pickFilmType(knows([]), true), "");
  assert.ok(!FILM_SOUND_TYPES.includes("video/mp4"), "never an MP4 whose codecs the browser picks alone");
});

test("a frame of the film: the name under the tabs of an app, a frame four fifths of the width, the sky above the caption", () => {
  const layers = filmLayers(FILM.width, FILM.height, fakeCanvas, {ratio: 3 / 4, name: "Léa", kicker: "Tableau de prénom"});
  assert.equal(layers.behind.width, FILM.width);
  assert.equal(layers.before.height, FILM.height);
  const {opening, frame, plate} = layers.layout;
  // Passe « réel 14 » (critique n° 7 : « le tableau occupe un tiers de l’image », « le prénom est monté dans la
  // zone des onglets »). Le cadre prend les quatre cinquièmes de la largeur ; le prénom et la ligne qui le
  // précède commencent sous les 13 % du haut de l’image ; le bas du tableau passe sous la légende d’une
  // application, mais son ciel — où le prénom s’écrit en étoiles — reste au-dessus.
  assert.ok(Math.abs(frame.w - FILM.width * 0.8) < 0.5, "a frame four fifths of the width");
  assert.ok(opening.w > FILM.width * 0.7 && opening.h > FILM.height * 0.5, "the painting fills the film");
  assert.ok(Math.abs(opening.w / opening.h - 3 / 4) < 0.02, "at the painting’s proportions");
  const head = layers.layout.lamp.y - layers.layout.bar * 1.1;
  assert.ok(head - FILM.width * 0.125 >= FILM.height * 0.13, "the line above the name sits under the tabs");
  assert.ok(head - FILM.width * 0.02 - FILM.width * 0.118 * 0.8 >= FILM.height * 0.13, "and so does the top of the name");
  assert.ok(opening.y + opening.h * 0.6 < FILM.height * 0.8, "the sky of the painting stays above the caption zone");
  // L’objectif s’avance d’un dixième : le cadre reste dans l’image, en largeur comme en hauteur.
  const focus = Number(read("accueil-film.mjs").match(/const focus = ([0-9.]+);/)[1]);
  const anchor = FILM.height * focus;
  assert.ok(anchor + (frame.y + frame.h - anchor) * (1 + FILM.zoom) < FILM.height && frame.w * (1 + FILM.zoom) < FILM.width, "the frame stays inside the picture when the lens moves in");
  assert.ok(plate.y > frame.y + frame.h, "the plate hangs under the frame");
  // Dès la première image, deux lignes disent ce qu’on regarde : « LE MUSÉE PEINT » · le prénom.
  assert.match(read("accueil-prenom.js"), /filmKicker: "Le musée peint",/);
  assert.match(read("accueil-prenom.js"), /kicker: TEXT\.filmKicker,\s*foot: isDuo\(name\) \? TEXT\.filmFootDuo : TEXT\.filmFoot,/);
  // Sur le calque de fond : la nature de l’objet, le prénom et le nom du musée — plus d’adresse en bas.
  const written = layers.behind.calls.filter(call => call[0] === "fillText").map(call => String(call[1]));
  for (const text of ["Léa", "TABLEAU DE PRÉNOM", "THE UNREAL MUSEUM"]) assert.ok(written.some(item => item.includes(text)), text);
  assert.ok(!written.some(item => /gbostudio|tableau$/.test(item)));
  // Une image : le fond, la toile, puis le cadre et sa lumière ; le tableau fini par-dessus tant qu’il s’efface.
  const stage = fakeCanvas(FILM.width, FILM.height);
  const paper = fakeCanvas(Math.round(opening.w), Math.round(opening.h));
  const done = fakeCanvas(paper.width, paper.height);
  drawFilmFrame(stage.getContext("2d"), layers, paper);
  let drawn = stage.calls.filter(call => call[0] === "drawImage");
  assert.deepEqual(drawn.map(call => call[1]), [layers.behind, paper, layers.before]);
  assert.deepEqual(drawn[1].slice(2), [opening.x, opening.y, opening.w, opening.h]);
  stage.calls.length = 0;
  drawFilmFrame(stage.getContext("2d"), layers, paper, {done, cover: 0.5});
  drawn = stage.calls.filter(call => call[0] === "drawImage");
  assert.deepEqual(drawn.map(call => call[1]), [layers.behind, paper, done, layers.before]);
  // Les étoiles ne s’allument que pendant leur moment : avant et après, aucun éclat.
  const sparks = [[10, 20, 2], [200, 24, 3], [390, 22, 2]];
  for (const [stars, lit] of [[0, false], [0.4, true], [1, false]]) {
    stage.calls.length = 0;
    drawFilmFrame(stage.getContext("2d"), layers, paper, {sparks, stars});
    assert.equal(stage.calls.some(call => call[0] === "arc"), lit, "stars at " + stars);
  }
});

test("the invitation is written large in the middle of the picture, clear of an app’s caption and buttons", () => {
  // Critique n° 6 : l’adresse et « et le tien ? » étaient dans le cinquième bas de l’image, sous la légende.
  const stage = fakeCanvas(FILM.width, FILM.height);
  const texts = {foot: "Et le tien\u00a0?", lead: "Écris ton prénom sur", address: "gbostudio.fr/the-unreal-museum/tableau"};
  drawFilmEnd(stage.getContext("2d"), FILM.width, FILM.height, texts, 1);
  const written = stage.calls.filter(call => call[0] === "fillText");
  assert.deepEqual(written.map(call => call[1]), [texts.foot, texts.lead, "THE UNREAL MUSEUM", texts.address]);
  for (const [, text, x, y] of written) {
    assert.equal(x, FILM.width / 2, text);
    assert.ok(y > FILM.height * 0.38 && y < FILM.height * 0.6, `${text} at ${Math.round(y / FILM.height * 100)} %`);
  }
  // Chaque ligne est tenue dans les trois quarts de la largeur (les boutons d’une application sont à droite).
  const film = read("accueil-film.mjs");
  const end = film.slice(film.indexOf("export function drawFilmEnd"), film.indexOf("export function filmShow"));
  assert.equal((end.match(/max: width \* 0\.72/g) || []).length, 4);
  // Un voile assombrit le tableau derrière les mots ; à zéro, rien n’est dessiné.
  assert.ok(stage.calls.some(call => call[0] === "fillRect" && call[3] === FILM.width && call[4] === FILM.height));
  stage.calls.length = 0;
  drawFilmEnd(stage.getContext("2d"), FILM.width, FILM.height, texts, 0);
  assert.equal(stage.calls.length, 0);
});

test("the film paints the name twice — the cover, then the birth — and the lens moves forward from the top", () => {
  const made = [];
  const makeCanvas = (width, height) => fakeCanvas(width, height);
  const show = filmShow({
    name: "Léa",
    texts: {kicker: "Tableau de prénom", foot: "Et le tien ?", lead: "Écris ton prénom sur", address: "gbostudio.fr/x"},
    makeCanvas,
    createPainting: (ctx, word, options) => {
      const painting = createPainting(ctx, word, options);
      made.push({painting, options});
      return painting;
    }
  });
  assert.equal(show.stage.width, FILM.width);
  assert.equal(show.stage.height, FILM.height);
  assert.equal(made.length, 2);
  // Le premier tableau est fini d’avance (la couverture) ; le second se peint sous l’objectif.
  assert.equal(made[0].painting.finished, true);
  assert.equal(made[0].options.live, false);
  assert.equal(made[1].options.live, true);
  assert.equal(made[1].painting.finished, false);
  assert.equal(show.seed, paintingPlan("Léa").seed);
  // Le peintre rend les étoiles du mot : le film les fait s’allumer.
  assert.ok(made[0].painting.stars.length >= 8, "LEA has its stars: " + made[0].painting.stars.length);
  assert.ok(made[0].painting.stars.every(star => star.length === 3 && star.every(Number.isFinite)));
  const total = filmSeconds();
  show.draw(FILM.cover + FILM.wipe + FILM.paint / 2);
  assert.ok(made[1].painting.done > 0 && !made[1].painting.finished);
  show.draw(total);
  assert.equal(made[1].painting.finished, true);
  // L’objectif : la scène reçoit l’image entière, recadrée ; le haut de l’image ne perd presque rien.
  const zoomed = show.stage.calls.filter(call => call[0] === "drawImage" && call.length === 10).at(-1);
  const [, , sx, sy, sw, sh, dx, dy, dw, dh] = zoomed;
  assert.deepEqual([dx, dy, dw, dh], [0, 0, FILM.width, FILM.height]);
  assert.ok(Math.abs(sw - FILM.width / (1 + FILM.zoom)) < 1e-6 && Math.abs(sh - FILM.height / (1 + FILM.zoom)) < 1e-6);
  assert.ok(Math.abs(sx - (FILM.width - sw) / 2) < 1e-6, "centred across");
  assert.ok(sy < FILM.height * 0.015, "the name at the top stays whole: " + sy);
  assert.ok(show.stage.calls.some(call => call[0] === "fillText" && call[1] === "Et le tien ?"), "the film ends on the invitation");
  // Un appareil qui demande moins de mouvement : ni avancée, ni éclats.
  const calm = filmShow({name: "Léa", makeCanvas, createPainting, calm: true});
  calm.draw(FILM.cover + FILM.wipe + FILM.paint + FILM.hold * 0.4);
  const still = calm.stage.calls.filter(call => call[0] === "drawImage" && call.length === 10).at(-1);
  assert.deepEqual(still.slice(2, 6), [0, 0, FILM.width, FILM.height]);
});

test("the page makes the music of the film: one note per name, a pad, the brush, a chime, and silence at both ends", () => {
  const notes = new Set([0, 1, 2, 3, 4, 5, 123456789].map(filmNote));
  assert.equal(notes.size, 5, "five notes");
  assert.ok([...notes].every(note => note >= 140 && note <= 225));
  assert.equal(filmNote(7), filmNote(2));
  const audio = fakeAudio();
  let state = 7;
  const out = filmSound(audio, {note: 220, at: 10, random: () => (state = (state * 16807) % 2147483647) / 2147483647});
  assert.equal(out.kind, "gain");
  const total = filmSeconds();
  const voices = audio.made.filter(item => item.kind === "voice");
  // La nappe (six voix), puis des cloches à trois partiels : deux sur la couverture (passe « réel 14 » : la
  // critique n° 7 mesurait « presque le silence au moment d’accrocher »), cinq pour les étoiles, deux à la fin.
  assert.equal(voices.length, 6 + 3 * (2 + 5 + 2));
  for (const voice of voices) {
    assert.ok(voice.from >= 10 && voice.until <= 10 + total + 0.11, "every voice starts and stops inside the film");
    assert.ok(voice.frequency.value > 0 && voice.frequency.value < 8200);
  }
  // Jamais une note au-dessus de 2 700 Hz (sans ses partiels) : un téléphone y siffle.
  const film = read("accueil-film.mjs");
  assert.match(film, /\[6, 8, 9, 10, 12\]\.forEach/);
  assert.ok(220 * 12 <= 2700);
  // Le carillon tombe quand les étoiles s’allument, la dernière cloche quand l’invitation paraît.
  const holdAt = 10 + FILM.cover + FILM.wipe + FILM.paint;
  const starts = [...new Set(voices.map(voice => voice.from))].sort((a, b) => a - b);
  assert.ok(starts.filter(when => when >= holdAt && when < holdAt + FILM.hold).length === 5);
  assert.ok(starts.some(when => Math.abs(when - (holdAt + FILM.hold + 0.05)) < 1e-9));
  // La brosse : un souffle, par gestes, pendant la peinture seulement.
  const hiss = audio.made.find(item => item.kind === "source");
  assert.equal(hiss.loop, true);
  assert.ok(hiss.from === 10 && hiss.until <= 10 + total + 0.11);
  // Rien ne clique : chaque cloche part de zéro et s’éteint ; la nappe aussi.
  const gains = audio.made.filter(item => item.kind === "gain" && item.gain.plan.length);
  assert.ok(gains.length >= 3 * 9 + 2);
  // La brosse n’est pas un métronome : des gestes de longueurs et d’écarts inégaux.
  const brush = gains.find(gain => gain.gain.plan.filter(step => step[0] === "setValueAtTime").length > 6);
  const beats = brush.gain.plan.filter(step => step[0] === "setValueAtTime").map(step => step[2]).slice(1);
  const gaps = beats.slice(1).map((when, index) => Math.round((when - beats[index]) * 100));
  assert.ok(new Set(gaps).size >= Math.min(6, gaps.length - 1), "uneven gestures: " + gaps.join(","));
  assert.ok(beats.every(when => when >= 10 + FILM.cover + FILM.wipe && when < holdAt), "only while the painting is born");
  for (const gain of gains) assert.equal(gain.gain.plan[0][0], "setValueAtTime");
  for (const gain of gains) assert.equal(gain.gain.plan[0][1], 0);
  const pad = gains.find(gain => gain.gain.plan.some(step => step[0] === "linearRampToValueAtTime" && step[1] === 0 && Math.abs(step[2] - (10 + total)) < 1e-9));
  assert.ok(pad, "the pad fades to silence exactly at the end");
  // Le module ne joue rien lui-même : il rend un nœud, que le film branche.
  assert.deepEqual(out.links, []);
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
      return {getTracks: () => tracks, getVideoTracks: () => tracks};
    };
    return canvas;
  };
  let shownStage = null;
  let painted = null;
  // Une horloge de banc : chaque image avance d’un dixième de seconde.
  const frame = run => {
    time += 100;
    queueMicrotask(run);
  };
  const film = await recordFilm({
    name: "Léa",
    texts: {kicker: "Tableau de prénom", foot: "Et le tien ?"},
    makeCanvas,
    createPainting: (ctx, word, options) => {
      painted = createPainting(ctx, word, options);
      return painted;
    },
    onStage: stage => {
      shownStage = stage;
    },
    Recorder,
    frame,
    clock: () => time
  });
  assert.equal(film.type, "video/webm");
  assert.equal(film.extension, "webm");
  assert.equal(film.sound, false, "no sound without the page’s audio");
  assert.ok(film.blob.size > 0);
  assert.equal(Recorder.options.mimeType, "video/webm");
  assert.equal(Recorder.stream.getTracks(), tracks, "the picture alone is recorded");
  assert.equal(stages.length, 1);
  assert.equal(stages[0].fps, FILM.fps);
  assert.equal(shownStage, stages[0].canvas, "the visitor watches the canvas being filmed");
  assert.equal(shownStage.width, FILM.width);
  assert.ok(painted.finished, "the film ends on the finished painting");
  assert.ok(tracks[0].stopped, "the stream is released");
  // Sans enregistreur, pas de film — et la page le dit au lieu de rester muette.
  await assert.rejects(() => recordFilm({name: "Léa", makeCanvas, createPainting, Recorder: undefined}), /film/);

  // Avec le son de la page : la musique part dans le film et dans le haut-parleur, puis tout est rendu.
  class Loud extends Recorder {
    static isTypeSupported(type) {
      return type === FILM_SOUND_TYPES[0] || type === FILM_TYPES[0];
    }
  }
  const realStream = globalThis.MediaStream;
  globalThis.MediaStream = class {
    constructor(list) {
      this.list = list;
    }
  };
  try {
    const audio = fakeAudio();
    tracks[0].stopped = false;
    const loud = await recordFilm({name: "Léa", makeCanvas, createPainting, audio, Recorder: Loud, frame, clock: () => time});
    assert.equal(loud.sound, true);
    assert.equal(loud.type, "video/mp4");
    assert.equal(loud.extension, "mp4");
    assert.equal(Recorder.options.mimeType, FILM_SOUND_TYPES[0]);
    assert.deepEqual(Recorder.stream.list, [tracks[0], audio.track], "picture and sound in one stream");
    const music = audio.made.find(item => item.kind === "gain" && item.links.length === 2);
    assert.ok(music.links.some(link => link.line) && music.links.includes(audio.destination), "to the film and to the speaker");
    assert.ok(music.cut && tracks[0].stopped && audio.track.stopped, "everything is released");
    // Un navigateur qui refuse ce flux : le film se fait quand même, sans le son.
    class Fussy extends Loud {
      constructor(stream, options) {
        if (stream instanceof globalThis.MediaStream) throw new Error("refused");
        super(stream, options);
      }
    }
    const quiet = await recordFilm({name: "Léa", makeCanvas, createPainting, audio: fakeAudio(), Recorder: Fussy, frame, clock: () => time});
    assert.equal(quiet.sound, false);
    assert.equal(Recorder.options.mimeType, FILM_TYPES[0]);
    // Un contexte sonore encore endormi (le navigateur ne l’a pas réveillé) : pas de musique décalée, un film muet.
    const asleep = Object.assign(fakeAudio(), {state: "suspended"});
    const dozing = await recordFilm({name: "Léa", makeCanvas, createPainting, audio: asleep, Recorder: Loud, frame, clock: () => time});
    assert.equal(dozing.sound, false);
    assert.equal(asleep.made.length, 0);
    // Un MP4 sans AAC : le son n’est même pas fabriqué.
    const plain = fakeAudio();
    const mute = await recordFilm({name: "Léa", makeCanvas, createPainting, audio: plain, Recorder: Object.assign(class extends Recorder {}, {isTypeSupported: type => type === FILM_TYPES[0]}), frame, clock: () => time});
    assert.equal(mute.sound, false);
    assert.equal(plain.made.length, 0);
  } finally {
    globalThis.MediaStream = realStream;
  }
});

test("the film module loads only on demand, stays small, and talks to no server", () => {
  const film = read("accueil-film.mjs");
  const page = read("accueil-prenom.js");
  // Chargé au toucher seulement : la page du tableau ne le compte pas dans son poids d’ouverture.
  // (Passe « réel 17 » : un seul chargeur, que la page prête aussi à l’atelier de l’artiste pour le film d’une œuvre.)
  assert.match(page, /const filmModule = \(\) => import\("\.\/accueil-film\.mjs\?v=[0-9a-z]+"\);/);
  assert.match(page, /const \{filmStudio\} = await filmModule\(\);/);
  assert.doesNotMatch(page, /from "\.\/accueil-film\.mjs/);
  assert.deepEqual([...film.matchAll(/from "\.\/([a-z-]+\.mjs)\?v=/g)].map(match => match[1]), ["rotonde-cimaise.mjs"]);
  // 4 Ko jusqu’à la passe « réel 9 » ; 9,5 Ko depuis la passe « réel 10 » : le film a une couverture, une
  // avancée, des étoiles qui s’allument, une invitation, sa musique et une lecture en plein écran. Il n’est
  // chargé qu’au toucher : l’ouverture de la page n’en porte rien.
  // (Passe « réel 17 » : 9,75 Ko — le même film sert à l’œuvre d’un artiste : la plaque porte son titre, le
  // voile de la dernière image se règle, un cadre plus haut qu’un tableau de prénom se fait plus étroit.)
  assert.ok(gzipSync(readFileSync(at("accueil-film.mjs"))).length < 9.75 * 1024, "under 9.75 KB compressed");
  assert.doesNotMatch(film, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML|https?:\/\//);
  // Le bouton n’existe que là où le navigateur sait enregistrer une toile ET garder le fichier : pas dans le
  // navigateur interne d’une application (critique n° 6 : on y filmait une vidéo qu’on ne pouvait pas garder).
  // (Passe « réel 12 » : la page garde le nom de l’application dans `hostApp`, pour dire où le film se fait.)
  assert.match(page, /const hostApp = inAppBrowser\(navigator\.userAgent\);/);
  assert.match(page, /const canFilm = !hostApp && typeof window\.MediaRecorder === "function" && typeof HTMLCanvasElement\.prototype\.captureStream === "function";/);
  assert.match(page, /if \(filmButton && \$\("film-sheet"\) && \$\("film-screen"\) && canFilm\) \{\s*filmButton\.hidden = false;/);
  // Deux gestes sous le tableau : l’affiche passe dans le volet du film… et en revient si le film est impossible.
  assert.match(page, /if \(posterButton\) \$\("film-row"\)\?\.append\(posterButton\);/);
  assert.match(page, /function withoutFilm\(\) \{\s*if \(filmButton\) filmButton\.hidden = true;\s*if \(posterButton && actions\) actions\.append\(posterButton\);\s*if \(replayButton\) replayButton\.hidden = false;\s*\}/);
  assert.match(page, /\} else withoutFilm\(\);/);
  assert.match(page, /onFail: withoutFilm,/);
  // Le son s’ouvre dans le geste du visiteur, avant tout chargement ; l’affiche ouverte se referme.
  assert.match(page, /filmButton\.addEventListener\("click", async \(\) => \{\s*if \(!shown\) return;\s*openSound\(\);\s*hideSheet\(\);\s*try \{\s*\(await filmStudioOf\(\)\)\.record\(\);/);
  assert.match(page, /sound \|\|= new \(window\.AudioContext \|\| window\.webkitAudioContext\)\(\);\s*sound\.resume\?\.\(\)\?\.catch\?\.\(\(\) => \{\}\);/);
  // Si le module ne se charge pas (réseau coupé), la page le dit au lieu de rester muette, et rend l’affiche.
  assert.match(page, /\} catch \{\s*say\(TEXT\.filmFailed\);\s*withoutFilm\(\);\s*\}/);
  // La peinture en plein écran, pour qui filme son écran.
  assert.match(page, /replayButton\?\.addEventListener\("click", async \(\) => \{\s*if \(!shown\) return;\s*openSound\(\);\s*try \{\s*\(await filmStudioOf\(\)\)\.watch\(\);/);
  for (const file of ["index.html", "tableau/index.html"]) {
    const html = read(file);
    assert.match(html, /<button type="button" data-prenom-film hidden>Filmer la peinture<\/button>/, file);
    assert.match(html, /data-prenom-film-sheet/, file);
    assert.match(html, /<div data-prenom-film-row><button type="button" class="is-primary" data-prenom-film-share hidden>Partager la vidéo<\/button><a href="[^"]*" download data-prenom-film-save>Enregistrer la vidéo<\/a><\/div>/, file);
    assert.match(html, /<button type="button" data-prenom-film-replay hidden>La peinture en plein écran<\/button>/, file);
    assert.match(html, /<button type="button" data-prenom-poster>Faire l’affiche<\/button>/, file);
  }
  // L’écran du film laisse voir ses boutons ; le plein écran montre l’image entière.
  const css = read("accueil-prenom.css");
  assert.match(css, /\.um-tableau-ecran\{display:block;width:min\(70vw,300px,28vh\);aspect-ratio:9\/16;/);
  // (Passe « réel 12 » : l’habit du plein écran voyage avec le module du film, chargé au toucher.)
  assert.doesNotMatch(css, /um-film-plein/);
  assert.match(FILM_SCREEN_STYLE, /\.um-film-plein canvas\{display:block;width:100%;height:100%;object-fit:contain\}/);
  assert.match(FILM_SCREEN_STYLE, /\.um-film-plein p\.is-avant\{[^}]*top:50%;bottom:auto;/);
  assert.match(FILM_SCREEN_STYLE, /\.um-film-plein p\[hidden\]\{display:none\}/);
  // Un nouveau prénom peint referme le film précédent.
  assert.match(page, /function hideFilm\(\) \{\s*studio\?\.hide\(\);\s*\}/);
  assert.match(FILM_TEXT.ready, /Rien n’a quitté votre appareil\./);
  assert.match(FILM_TEXT.ready, /huit secondes/);
  assert.match(FILM_TEXT.filming, /huit secondes/);
  assert.equal(filmSeconds(), 8);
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
        return {blob: new Blob(["film"]), type: "video/mp4", extension: "mp4", sound: true};
      }
    });
    await studio.record();
    assert.equal(says[0], FILM_TEXT.filming);
    assert.equal(says.at(-1), FILM_TEXT.ready);
    assert.equal(parts.home.dataset.prenomFilm, "Léa");
    assert.equal(parts.home.dataset.prenomFilmSon, "oui");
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
    let failures = 0;
    const late = filmStudio({...parts, say: text => says.push(text), failed: "raté", onFail: () => failures++, makeCanvas: () => ({}), createPainting: () => ({}), current: () => shown, describe: () => ({file: "x"}), record: async () => { shown = "Tom"; return {blob: new Blob(["film"]), type: "video/mp4", extension: "mp4"}; }});
    await late.record();
    assert.equal(parts.sheet.hidden, true);
    assert.ok(!says.slice(before).includes("raté") && !says.slice(before).includes(FILM_TEXT.ready));
    assert.equal(failures, 0);
    // Une prise qui échoue le dit, et prévient la page (elle rend l’affiche).
    const broken = filmStudio({...parts, say: text => says.push(text), failed: "raté", onFail: () => failures++, makeCanvas: () => ({}), createPainting: () => ({}), current: () => shown, describe: () => ({file: "x"}), record: async () => { throw new Error("film"); }});
    await broken.record();
    assert.equal(says.at(-1), "raté");
    assert.equal(failures, 1);
    assert.equal(parts.button.disabled, false);
    // Une prise avec le son qui échoue se refait une fois sans lui : mieux vaut un film muet que pas de film.
    const takes = [];
    const context = {page: true};
    const second = filmStudio({...parts, say: text => says.push(text), failed: "raté", onFail: () => failures++, audio: () => context, makeCanvas: () => ({}), createPainting: () => ({}), current: () => shown, describe: () => ({file: "x"}), record: async ({audio}) => {
      takes.push(audio);
      if (audio) throw new Error("film");
      return {blob: new Blob(["film"]), type: "video/mp4", extension: "mp4", sound: false};
    }});
    await second.record();
    assert.deepEqual(takes, [context, null]);
    assert.equal(says.at(-1), FILM_TEXT.ready);
    assert.equal(parts.home.dataset.prenomFilmSon, "non");
    assert.equal(failures, 1);
  } finally {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
  }
});

test("where a video cannot be kept, the painting replays full screen for whoever films their screen", async () => {
  // Critique n° 6 : dans le navigateur interne de TikTok ou d’Instagram, rien n’était prévu si le fichier ne sortait pas.
  const listeners = {};
  const body = {children: [], append(item) { this.children.push(item); }};
  const head = {children: [], append(item) { this.children.push(item); }};
  let fullScreen = 0;
  const page = {
    body,
    head,
    fullscreenElement: null,
    getElementById: id => head.children.find(item => item.id === id) || null,
    exitFullscreen() { fullScreen--; page.fullscreenElement = null; },
    createElement: tag => ({tag, children: [], attrs: {}, listeners: {}, className: "", textContent: "", setAttribute(key, value) { this.attrs[key] = value; }, append(item) { this.children.push(item); }, prepend(item) { this.children.unshift(item); }, addEventListener(name, run) { this.listeners[name] = run; }, remove() { body.children = body.children.filter(item => item !== this); }, requestFullscreen() { fullScreen++; page.fullscreenElement = this; }}),
    addEventListener(name, run) { listeners[name] = run; },
    removeEventListener(name) { delete listeners[name]; }
  };
  const home = {dataset: {}, ownerDocument: page};
  const says = [];
  let quitNow = null;
  let finish = null;
  const context = {page: true};
  // Passe « réel 12 » : la consigne passe seule avant la peinture (trois secondes), rien n’est écrit sur l’image
  // pendant qu’elle se peint. L’attente est remplacée ici par un relevé de ce que l’écran dit à chaque seconde.
  const told = [];
  const wait = ms => {
    told.push([ms, body.children[0]?.children.at(-1)?.textContent, body.children[0]?.children.length]);
    return Promise.resolve();
  };
  const settle = async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  const studio = filmStudio({
    home,
    button: {},
    sheet: {},
    screen: {},
    wait,
    say: text => says.push(text),
    failed: "raté",
    audio: () => context,
    makeCanvas: () => ({}),
    createPainting: () => ({}),
    current: () => "Inès",
    describe: () => ({ratio: 3 / 4, texts: {foot: "Et le tien ?"}}),
    play: ({mount, quit, audio, texts}) => {
      assert.equal(audio, context);
      assert.equal(texts.foot, "Et le tien ?");
      mount({stage: true});
      quitNow = quit;
      return new Promise(resolve => {
        finish = resolve;
      });
    }
  });
  const run = studio.watch();
  await settle();
  const veil = body.children[0];
  assert.equal(veil.className, "um-film-plein");
  assert.equal(veil.attrs.role, "dialog");
  // Le vrai plein écran est demandé ; l’habit du plein écran arrive avec le module, une seule fois.
  assert.equal(fullScreen, 1);
  assert.equal(head.children.length, 1);
  assert.equal(head.children[0].textContent, FILM_SCREEN_STYLE);
  // Trois secondes de consigne, seule à l’écran (la scène n’est pas encore montée)…
  assert.deepEqual(told, [3, 2, 1].map(left => [1000, FILM_TEXT.countdown(left), 1]));
  assert.match(FILM_TEXT.countdown(3), /Lancez l’enregistrement de votre écran\. La peinture commence dans 3…/);
  // … puis la peinture, sans un mot sur l’image.
  assert.deepEqual(veil.children[0], {stage: true});
  assert.equal(veil.children[1].hidden, true);
  assert.equal(quitNow(), false);
  // Une seule lecture à la fois.
  await studio.watch();
  assert.equal(body.children.length, 1);
  // À la dernière image, la scène reste : on arrête sa capture d’écran, puis un toucher referme.
  finish();
  await run;
  assert.equal(home.dataset.prenomFilmVu, "Inès");
  assert.equal(veil.children[1].textContent, FILM_TEXT.close);
  assert.equal(veil.children[1].hidden, false);
  assert.equal(veil.children[1].className, "");
  veil.listeners.click();
  assert.equal(body.children.length, 0);
  assert.equal(listeners.keydown, undefined);
  // Le plein écran se quitte avec la lecture.
  assert.equal(fullScreen, 0);
  // Fermé pendant la lecture (un toucher, ou Échap) : la lecture s’arrête, et l’on peut la relancer.
  const again = studio.watch();
  await settle();
  listeners.keydown({key: "Escape"});
  assert.equal(quitNow(), true);
  assert.equal(body.children.length, 0);
  finish();
  await again;
  assert.equal(says.length, 0);
  assert.equal(head.children.length, 1);
  // Fermé pendant la consigne : la peinture ne part pas.
  let played = 0;
  const early = filmStudio({home, button: {}, sheet: {}, screen: {}, say: text => says.push(text), failed: "raté", makeCanvas: () => ({}), createPainting: () => ({}), current: () => "Inès", describe: () => ({}), wait: () => { listeners.keydown({key: "Escape"}); return Promise.resolve(); }, play: () => { played++; return Promise.resolve(); }});
  await early.watch();
  assert.equal(played, 0);
  assert.equal(body.children.length, 0);
  // Une lecture qui échoue le dit et ne laisse rien à l’écran.
  const broken = filmStudio({home, button: {}, sheet: {}, screen: {}, wait: () => Promise.resolve(), say: text => says.push(text), failed: "raté", makeCanvas: () => ({}), createPainting: () => ({}), current: () => "Inès", describe: () => ({}), play: () => Promise.reject(new Error("film"))});
  await broken.watch();
  assert.equal(body.children.length, 0);
  assert.deepEqual(says, ["raté"]);
  // La vraie lecture : elle joue le film jusqu’au bout sur une scène, sans rien enregistrer.
  let time = 0;
  let mounted = null;
  await playFilm({name: "Inès", makeCanvas: fakeCanvas, createPainting, mount: stage => { mounted = stage; }, frame: run2 => { time += 250; queueMicrotask(run2); }, clock: () => time});
  assert.equal(mounted.width, FILM.width);
  assert.ok(time >= filmSeconds() * 1000);
  // Et elle s’arrête dès qu’on le lui dit.
  time = 0;
  await playFilm({name: "Inès", makeCanvas: fakeCanvas, createPainting, quit: () => time >= 500, frame: run2 => { time += 250; queueMicrotask(run2); }, clock: () => time});
  assert.ok(time <= 750);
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
  assert.match(gallery, /const work = createPainting\(sheet\.getContext\("2d"\), word, \{width: size\.width, height: size\.height, makeCanvas: paintSheet, live: true, panes: galleryBespokePanes\(bespoke\.layout\), share: galleryBespokeShares\}\);/);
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
