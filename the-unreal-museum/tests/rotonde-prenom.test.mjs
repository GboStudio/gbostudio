// Tableau de prénom : un mot donne un tableau, toujours le même, et voyage dans un lien sans rien stocker.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  PAINTING_NAME_MAX,
  PAINTING_PALETTES,
  PAINTING_PORTRAIT,
  PAINTING_TERRAINS,
  PAINTING_TOUCHES,
  createPainting,
  paintingKey,
  paintingName,
  paintingPlan,
  paintingRandom,
  paintingSeed
} from "../rotonde-peintre.mjs";
import {nameFromHash, nameLink, nameVisitLink, paintableName, parseNameLink, parseNameParam, printedAddress} from "../rotonde-viral.mjs";
import {STRINGS} from "../rotonde-i18n.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const HOME = "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde&oeuvre=neon#x";

/** Toile de remplacement : elle accepte tous les gestes du peintre et en garde la trace. */
function fakeCanvas(w, h, trace) {
  const canvas = {width: w, height: h};
  const gradient = {addColorStop() {}};
  const ctx = new Proxy({canvas}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "getImageData") return (x, y, sw, sh) => ({data: new Uint8ClampedArray(sw * sh * 4).fill(120)});
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      if (key === "measureText") return text => ({width: String(text).length * 7});
      return (...args) => {
        if (trace) for (const value of args) if (typeof value === "number" && Number.isFinite(value)) trace.sum = (trace.sum * 31 + Math.round(value * 100)) % 2147483647;
        if (trace) trace.calls++;
      };
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    }
  });
  canvas.getContext = () => ctx;
  return canvas;
}
function paint(word, {width = 96, height = 128} = {}) {
  const trace = {sum: 7, calls: 0};
  const sheet = fakeCanvas(width, height, trace);
  const painting = createPainting(sheet.getContext("2d"), word, {width, height, makeCanvas: (w, h) => fakeCanvas(w, h, null), signature: word});
  return {painting, trace};
}

test("a word is cleaned the same way everywhere, and its key ignores case and accents", () => {
  assert.equal(paintingName("  léa  "), "léa");
  assert.equal(paintingName("Jean\n-Luc\t  Marie"), "Jean -Luc Marie");
  assert.ok(paintingName("x".repeat(80)).length <= PAINTING_NAME_MAX);
  assert.equal(paintingKey("Léa"), paintingKey("LEA"));
  assert.equal(paintingKey(" léa "), paintingKey("Lea"));
  assert.notEqual(paintingKey("Léa"), paintingKey("Léo"));
  assert.equal(paintingKey("!!! ---"), "", "a word without a letter has no painting");
  assert.equal(paintingKey(""), "");
  assert.equal(paintingSeed(paintingKey("Léa")), paintingSeed(paintingKey("léa")));
  const a = paintingRandom(42);
  const b = paintingRandom(42);
  for (let i = 0; i < 20; i++) {
    const value = a();
    assert.equal(value, b());
    assert.ok(value >= 0 && value < 1);
  }
});

test("the same word always gives the same painting, and words differ from one another", () => {
  const words = ["Léa", "Guillaume", "Camille", "Noah", "Inès", "Lucas", "Emma", "Mohamed", "Aurore", "Minuit", "Écume", "Braise", "Jade", "Louis", "Chloé", "Adam"];
  const plans = new Set();
  const palettes = new Set();
  for (const word of words) {
    const plan = paintingPlan(word);
    assert.deepEqual(plan, paintingPlan(word.toUpperCase()), `${word}: case does not change the painting`);
    assert.ok(PAINTING_PALETTES.some(item => item.id === plan.palette.id));
    assert.ok(PAINTING_TERRAINS.includes(plan.terrain));
    assert.ok(PAINTING_TOUCHES.includes(plan.touch));
    assert.ok(plan.horizon > 0.35 && plan.horizon < 0.9, "a sky above, some ground below");
    assert.ok(plan.planet.radius > 0.05 && plan.planet.radius < 0.6);
    assert.ok(plan.planet.y < plan.horizon, "the planet hangs in the sky");
    plans.add(JSON.stringify(plan));
    palettes.add(plan.palette.id);
  }
  assert.equal(plans.size, words.length, "sixteen words, sixteen different paintings");
  assert.ok(palettes.size >= 4, "several palettes come up");
  assert.ok(PAINTING_PALETTES.length >= 6);
});

test("the painter paints stroke by stroke, the same strokes for the same word", () => {
  const first = paint("Léa");
  assert.ok(first.painting.total > 500, "many strokes");
  assert.equal(first.painting.done, 0);
  assert.equal(first.painting.finished, false);
  first.painting.step(100);
  assert.equal(first.painting.done, 100);
  first.painting.step();
  assert.equal(first.painting.done, first.painting.total);
  assert.equal(first.painting.finished, true);
  first.painting.step(50);
  assert.equal(first.painting.done, first.painting.total, "nothing is painted twice");
  // Peint d’un seul geste ou touche après touche : les mêmes gestes, dans le même ordre.
  const second = paint("léa");
  second.painting.step();
  assert.equal(second.trace.sum, first.trace.sum);
  assert.equal(second.trace.calls, first.trace.calls);
  const other = paint("Guillaume");
  other.painting.step();
  assert.notEqual(other.trace.sum, first.trace.sum);
  assert.deepEqual(PAINTING_PORTRAIT, {w: 3, h: 4});
});

test("the word travels in the link, cleaned and filtered; nothing else does", () => {
  assert.equal(paintableName("  Léa "), "Léa");
  assert.equal(paintableName(""), "");
  assert.equal(paintableName("!!!"), "");
  assert.equal(paintableName("https://exemple.fr"), "");
  assert.equal(paintableName("<b>Léa</b>"), "");
  assert.equal(paintableName("connard"), "", "the same filter as the neon and the titles");
  // Le lien d’un tableau : la page légère du musée, le prénom après « # » (jamais envoyé à l’hébergeur).
  const link = nameLink("Léa", HOME);
  assert.equal(link, "https://gbostudio.fr/the-unreal-museum/tableau/#tableau=L%C3%A9a");
  // D’où que l’on parte (accueil, visite, page du tableau elle-même), le lien est le même.
  for (const from of ["https://gbostudio.fr/the-unreal-museum/", "https://gbostudio.fr/the-unreal-museum/index.html?x=1", "https://gbostudio.fr/the-unreal-museum/tableau/#tableau=Tom", "https://gbostudio.fr/the-unreal-museum/tableau/index.html"]) {
    assert.equal(nameLink("Léa", from), link, from);
    assert.equal(nameVisitLink("Léa", from), "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde#tableau=L%C3%A9a", from);
    assert.equal(printedAddress(from), "gbostudio.fr/the-unreal-museum", from);
  }
  assert.equal(new URL(link).search, "", "nothing in the part of the address that is sent to the host");
  assert.equal(nameFromHash(new URL(link).hash), "Léa");
  assert.equal(parseNameLink("", new URL(link).hash), "Léa");
  assert.equal(nameLink("Jean-Luc d’Été", HOME), "https://gbostudio.fr/the-unreal-museum/tableau/#tableau=Jean-Luc%20d%E2%80%99%C3%89t%C3%A9");
  assert.equal(nameFromHash("#tableau=Jean-Luc%20d%E2%80%99%C3%89t%C3%A9"), "Jean-Luc d’Été");
  // Les autres ancres de la page ne sont pas des prénoms ; un encodage cassé ou un mot refusé ne donne rien.
  for (const hash of ["", "#", "#how", "#prereservation", "#tour", "#tableau=", "#tableau=%E0%A4%A", "#tableau=connard", "#autre=Léa"]) assert.equal(nameFromHash(hash), null, hash);
  assert.equal(nameFromHash("#tableau=" + "x".repeat(300)).length, PAINTING_NAME_MAX);
  // La visite en 3D devant le tableau : même prénom après « # », et l’adresse imprimée sur l’affiche.
  assert.equal(nameVisitLink("Léa", HOME), "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde#tableau=L%C3%A9a");
  assert.equal(printedAddress(HOME), "gbostudio.fr/the-unreal-museum");
  assert.equal(printedAddress("https://gbostudio.fr/the-unreal-museum/index.html?x=1#y"), "gbostudio.fr/the-unreal-museum");
  // Les liens d’avant (`?tableau=`) restent lus ; le prénom placé après « # » passe devant.
  assert.equal(parseNameParam("?scene=rotonde&tableau=L%C3%A9a"), "Léa");
  assert.equal(parseNameLink("?tableau=Tom", ""), "Tom");
  assert.equal(parseNameLink("?tableau=Tom", "#tableau=L%C3%A9a"), "Léa");
  assert.equal(parseNameParam("?tableau="), null);
  assert.equal(parseNameParam("?tableau=connard"), null);
  assert.equal(parseNameParam("?scene=rotonde"), null);
  assert.equal(parseNameParam("?tableau=" + "x".repeat(300)).length, PAINTING_NAME_MAX);
  // Un lien refusé ne garde rien du mot.
  assert.equal(nameLink("connard", HOME), "https://gbostudio.fr/the-unreal-museum/tableau/");
  assert.equal(nameVisitLink("connard", HOME), "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde");
});

test("the painter touches neither the page nor the network; the room hangs the painting in a free frame", () => {
  const painter = read("rotonde-peintre.mjs");
  assert.doesNotMatch(painter, /\bdocument\.|\bwindow\.|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\./);
  const feature = read("rotonde-prenom.js");
  assert.doesNotMatch(feature, /innerHTML|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|sendBeacon/);
  assert.match(feature, /export const NAME_FRAME = FREE_FRAMES\[0\]\.id;/);
  assert.match(feature, /app\.hangInFree\(NAME_FRAME, texture, \{margin: 0, opaque: true,/);
  assert.match(feature, /const guest = parseNameLink\(location\.search, location\.hash\);/);
  // Un lien de tableau mène droit à lui, sans rejouer l’entrée ; l’adresse de la page suit le prénom peint.
  assert.match(read("rotonde-pilote.js"), /hasTarget: Boolean\(deepWork\) \|\| neonArrival\.state !== null \|\| Boolean\(parseNameLink\(location\.search, location\.hash\)\)/);
  assert.match(feature, /history\.replaceState\(history\.state, "", new URL\(nameLink\(name, location\.href\)\)\.hash\);/);
  // L’affiche du tableau se compose en deux dimensions, lampe allumée.
  assert.match(feature, /compose: \(\) => composePoster\(name\)/);
  assert.match(read("rotonde-pilote.js"), /const composed = typeof words\?\.compose === "function" \? words\.compose\(\) : null;/);
  assert.match(feature, /if \(app\.reducedMotion\) \{\s*painting\.step\(\);/, "no brush animation when the device asks for less motion");
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /features\.push\(initPrenom\(app\)\);/);
  assert.match(engine, /\n  hangInFree,\n  shareLink,/);
  for (const lang of ["fr", "en"]) {
    for (const key of ["name.title", "name.placeholder", "name.paint", "name.note", "name.done", "name.doneGuest", "name.cartelText", "name.cartelGuest", "name.share", "name.shareText", "name.refused"]) {
      assert.ok(STRINGS[lang][key], `${lang} ${key}`);
    }
    assert.match(STRINGS[lang]["name.done"], /\{name\}/);
    assert.match(STRINGS[lang]["name.shareText"], /\{name\}/);
  }
});
