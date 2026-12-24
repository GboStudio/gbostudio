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
import {nameLink, paintableName, parseNameParam} from "../rotonde-viral.mjs";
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
  const link = nameLink("Léa", HOME);
  assert.equal(link, "https://gbostudio.fr/the-unreal-museum/?scene=rotonde&tableau=L%C3%A9a");
  assert.equal(parseNameParam(new URL(link).search), "Léa");
  assert.equal(parseNameParam("?tableau="), null);
  assert.equal(parseNameParam("?tableau=connard"), null);
  assert.equal(parseNameParam("?scene=rotonde"), null);
  assert.equal(parseNameParam("?tableau=" + "x".repeat(300)).length, PAINTING_NAME_MAX);
  // Un lien refusé ne garde rien du mot.
  assert.equal(nameLink("connard", HOME), "https://gbostudio.fr/the-unreal-museum/?scene=rotonde");
});

test("the painter touches neither the page nor the network; the room hangs the painting in a free frame", () => {
  const painter = read("rotonde-peintre.mjs");
  assert.doesNotMatch(painter, /\bdocument\.|\bwindow\.|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\./);
  const feature = read("rotonde-prenom.js");
  assert.doesNotMatch(feature, /innerHTML|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|sendBeacon/);
  assert.match(feature, /export const NAME_FRAME = FREE_FRAMES\[0\]\.id;/);
  assert.match(feature, /app\.hangInFree\(NAME_FRAME, texture, \{margin: 0, opaque: true,/);
  assert.match(feature, /const guest = parseNameParam\(location\.search\);/);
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
