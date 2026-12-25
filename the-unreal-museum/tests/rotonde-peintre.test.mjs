/**
 * Passe « réel 9 » : le peintre a huit sujets (dont trois sans astre) et cinq mains, chaque tableau a sa fiche,
 * et le peintre est FIGÉ : un prénom déjà envoyé à un ami doit toujours donner le même tableau.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {
  PAINTING_BARE,
  PAINTING_PALETTES,
  PAINTING_SUBJECTS,
  PAINTING_TOUCH_SHARES,
  PAINTING_TOUCHES,
  createPainting,
  paintingCard,
  paintingPlan
} from "../rotonde-peintre.mjs";
import {GALLERY_BESPOKE, GALLERY_COLLECTION} from "../rotonde-galerie.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

/** Toile de remplacement : elle accepte tous les gestes du peintre. */
function fakeCanvas(width, height) {
  const gradient = {addColorStop() {}};
  const canvas = {width, height};
  const ctx = new Proxy({canvas}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "measureText") return text => ({width: String(text).length * 10});
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      if (key === "getImageData") return (x, y, w, h) => ({data: new Uint8ClampedArray(w * h * 4), width: w, height: h});
      return () => {};
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    }
  });
  canvas.getContext = () => ctx;
  return canvas;
}
const paint = (word, width = 384, height = 512) => {
  const canvas = fakeCanvas(width, height);
  const painting = createPainting(canvas.getContext("2d"), word, {width, height, makeCanvas: fakeCanvas, signature: word});
  painting.step();
  return painting;
};

test("five hands share the paintings: three ways of laying oil, flat colour ringed in dark, and a wash", () => {
  assert.deepEqual(PAINTING_TOUCHES, ["touches", "tourbillons", "aplats", "cerne", "lavis"]);
  assert.equal(PAINTING_TOUCH_SHARES.length, PAINTING_TOUCHES.length);
  assert.equal(PAINTING_TOUCH_SHARES.reduce((sum, share) => sum + share, 0), 100);
  const seen = Object.fromEntries(PAINTING_TOUCHES.map(name => [name, 0]));
  const total = 2000;
  for (let i = 0; i < total; i++) seen[paintingPlan("main" + i).touch]++;
  PAINTING_TOUCHES.forEach((name, index) => {
    const part = seen[name] / total * 100;
    assert.ok(Math.abs(part - PAINTING_TOUCH_SHARES[index]) < 4, `${name}: ${part.toFixed(1)} % for ${PAINTING_TOUCH_SHARES[index]} %`);
  });
  // Les deux nouvelles mains ne posent pas la pâte comme les autres : le cerne suit le bord des formes, le lavis
  // laisse voir le papier et n’a presque pas de relief.
  const painter = read("rotonde-peintre.mjs");
  assert.match(painter, /if \(plan\.touch === "cerne" && item\.layer === 3\) \{\s*contour\(item, brush\);\s*return;\s*\}/);
  assert.match(painter, /if \(slope < 46\) break;/);
  assert.match(painter, /if \(part >= 1 && plan\.touch === "lavis"\) \{\s*\/\/[^\n]*\n\s*primed\(\);\s*ctx\.globalAlpha = 0\.52;/);
  assert.match(painter, /ctx\.globalAlpha = plan\.touch === "lavis" \? 0\.12 : plan\.touch === "cerne" \? 0\.4 : 0\.75;/);
});

test("every painting is painted to the end, whatever its subject, its hand and the shape of its canvas", () => {
  const words = ["Léa", "Camille", "Jade", "Guillaume", "Inès", "Lucas", "Lina", "Hugo", "Léa & Tom"];
  const subjects = new Set();
  const hands = new Set();
  for (const word of words) {
    for (const [width, height] of [[384, 512], [640, 240], [200, 560]]) {
      const painting = paint(word, width, height);
      assert.ok(painting.finished, `${word} ${width}×${height}`);
      assert.ok(painting.total > 300, `${word} ${width}×${height}: ${painting.total} strokes`);
      subjects.add(painting.plan.subject);
      hands.add(painting.plan.touch);
    }
  }
  assert.ok(subjects.size >= 7, "these names cover almost every subject: " + [...subjects].join(", "));
  assert.equal(hands.size, 5, "and every hand: " + [...hands].join(", "));
  // Les machines ne se lisent plus : aurore en voiles continus, lunes posées à la touche, bord d’astre repris.
  const painter = read("rotonde-peintre.mjs");
  assert.match(painter, /const strips = 140;/);
  assert.match(painter, /for \(let dab = 0; dab < 4; dab\+\+\) \{/);
  assert.match(painter, /const tone = colorAt\(px \+ Math\.cos\(turn\) \* pr \* 0\.84, py \+ Math\.sin\(turn\) \* pr \* 0\.84\);/);
  assert.doesNotMatch(painter, /plan\.arch\b/);
  // Le temple du musée ne paraît plus que sur un tableau sur sept, et jamais sur un tableau sans astre.
  let temples = 0;
  for (let i = 0; i < 1000; i++) {
    const plan = paintingPlan("temple" + i);
    if (plan.temple) temples++;
    if (plan.bare) assert.equal(plan.temple, null);
  }
  assert.ok(temples > 40 && temples < 160, temples + " temples for a thousand names");
  // Le peintre ne touche toujours ni la page ni le réseau.
  assert.doesNotMatch(painter, /\bdocument\.|\bwindow\.|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\./);
});

test("every painting has a card: what it shows, its palette, its hand, and how rare it is", () => {
  const card = paintingCard(paintingPlan("Tom"));
  assert.equal(card.scene, "une marine");
  assert.equal(card.manner, "palette Braise, à petites touches");
  assert.equal(card.rarity, "Une marine de cette couleur : un prénom sur 100.");
  assert.equal(paintingCard(paintingPlan("Hugo")).scene, "un astre sur les montagnes");
  // La rareté annoncée est celle du tirage : la part du sujet, une palette sur douze.
  for (const [subject, share] of PAINTING_SUBJECTS) {
    let plan = null;
    for (let i = 0; i < 400 && !plan; i++) {
      const tried = paintingPlan("fiche" + subject + i);
      if (tried.subject === subject) plan = tried;
    }
    assert.ok(plan, subject);
    const found = paintingCard(plan);
    assert.equal(found.one, Math.round((100 / share) * PAINTING_PALETTES.length), subject);
    assert.ok(found.rarity.endsWith(`un prénom sur ${found.one}.`), found.rarity);
    assert.equal(/ sur (la|les|une) /.test(found.scene), !PAINTING_BARE.includes(subject), found.scene);
  }
  // Deux prénoms portent toujours deux astres : seule leur couleur est rare.
  const duo = paintingCard(paintingPlan("Léa & Tom"));
  assert.match(duo.scene, /^deux astres /);
  assert.equal(duo.rarity, "Cette couleur : un couple sur 12.");
  // La page montre la fiche sous le tableau fini, et le message d’envoi dit ce qui a été peint.
  const page = read("accueil-prenom.js");
  assert.match(page, /const card = paintingCard\(paintingPlan\(name\)\);/);
  assert.match(page, /rarity\.textContent = card\.rarity;/);
  assert.match(page, /\$\{paintingCard\(paintingPlan\(name\)\)\.scene\}\. Et le tien\u00a0\?/);
  assert.match(page, /if \(sheetOf\) sheetOf\.hidden = true;/);
  for (const file of ["index.html", "tableau/index.html"]) assert.match(read(file), /<p class="um-tableau-fiche" data-prenom-fiche hidden><\/p>/, file);
});

test("the nave and the bespoke walls show the new painter: every subject is on a wall", () => {
  const collection = new Set(GALLERY_COLLECTION.map(item => paintingPlan(item.word).subject));
  assert.equal(collection.size, PAINTING_SUBJECTS.length, "the collection shows every subject: " + [...collection].join(", "));
  assert.ok(new Set(GALLERY_COLLECTION.map(item => paintingPlan(item.word).touch)).size === PAINTING_TOUCHES.length, "and every hand");
  // Les quatre murs sur mesure : une ville pour un lancement, une aurore pour un hommage, deux astres pour un
  // mariage, un astre à l’aube pour une naissance.
  const walls = Object.fromEntries(GALLERY_BESPOKE.map(item => [item.use, paintingPlan(item.word)]));
  assert.equal(walls.lancement.subject, "ville");
  assert.equal(walls.hommage.subject, "aurore");
  assert.equal(walls.mariage.subject, "jumeaux");
  assert.equal(walls.naissance.subject, "astre");
  assert.equal(walls.naissance.palette.id, "aube");
});

test("the painter is frozen: a name already sent to a friend keeps its painting", () => {
  // L’empreinte du plan de trente-deux tableaux (tout ce que le mot décide). Si ce test échoue, le peintre a
  // changé : tous les liens déjà partagés montreraient un autre tableau. Ne pas mettre ces empreintes à jour
  // sans une décision écrite dans le registre du projet.
  const frozen = [
    ["Léa", "marine", "rose-noir", "mer", "cerne", "0f84510867d5"], ["Guillaume", "jumeaux", "azur", "nuages", "cerne", "500170ff3e0b"],
    ["Camille", "foret", "aube", "dunes", "lavis", "bee90448e9d1"], ["Noah", "foret", "rose-noir", "dunes", "cerne", "09ea2a51c126"],
    ["Inès", "aurore", "azur", "nuages", "tourbillons", "c747cce66a13"], ["Lucas", "comete", "orage", "dunes", "lavis", "a2e9ddd0421a"],
    ["Emma", "marine", "aube", "mer", "aplats", "180cdc50c846"], ["Mohamed", "foret", "rose-noir", "dunes", "aplats", "82c51dacf48d"],
    ["Jade", "ville", "rose-noir", "mer", "touches", "4a869f77775e"], ["Louis", "marine", "aube", "mer", "lavis", "ff1feafe5804"],
    ["Chloé", "jumeaux", "lavande", "montagnes", "tourbillons", "9f6d90281bf1"], ["Gabriel", "aurore", "givre", "montagnes", "aplats", "c946f0b8cd53"],
    ["Manon", "astre", "givre", "mer", "cerne", "12a11b6a7381"], ["Raphaël", "comete", "azur", "mer", "lavis", "4c30734940e2"],
    ["Zoé", "aurore", "orage", "montagnes", "cerne", "8eed459d6753"], ["Arthur", "comete", "corail", "mer", "lavis", "2138708d8968"],
    ["Lina", "croissant", "emeraude", "nuages", "lavis", "7956f1187fb5"], ["Hugo", "astre", "givre", "montagnes", "touches", "c194a988f842"],
    ["Sarah", "marine", "aube", "mer", "lavis", "f8d50ef2fb54"], ["Adam", "jumeaux", "rose-noir", "nuages", "aplats", "23495e509c6e"],
    ["Alice", "foret", "rose-noir", "dunes", "touches", "453828cbcd12"], ["Jules", "astre", "lavande", "mer", "touches", "78fc60805566"],
    ["Rose", "ville", "emeraude", "mer", "cerne", "cf89e0af614c"], ["Tom", "marine", "braise", "mer", "touches", "e9da73152761"],
    ["Léa & Tom", "jumeaux", "aube", "dunes", "aplats", "e5def45b062a"], ["Aurore", "ville", "aube", "mer", "lavis", "e106f7c914f3"],
    ["Collection", "ville", "corail", "mer", "touches", "85b449cca99d"], ["Pour toujours", "aurore", "lavande", "mer", "tourbillons", "43be2ef86253"],
    ["Toi & Moi", "jumeaux", "givre", "mer", "aplats", "500904daa194"], ["Premier matin", "astre", "aube", "mer", "tourbillons", "d34609f3458f"],
    ["Jean-Baptiste", "comete", "lavande", "montagnes", "tourbillons", "c2105d8a7dcc"], ["Anne-Sophie & Marc", "jumeaux", "or", "dunes", "lavis", "317a1c8d9a70"]
  ];
  for (const [word, subject, palette, terrain, touch, print] of frozen) {
    const plan = paintingPlan(word);
    assert.deepEqual([plan.subject, plan.palette.id, plan.terrain, plan.touch], [subject, palette, terrain, touch], word);
    assert.equal(createHash("sha256").update(JSON.stringify(plan)).digest("hex").slice(0, 12), print, word + " — the painter has changed");
  }
  // Le nombre de touches d’un tableau ne dépend que de sa taille et de sa main : lui aussi est figé.
  assert.deepEqual(["Jade", "Inès", "Emma", "Léa", "Camille"].map(word => paint(word).total), [13028, 9119, 6080, 6514, 5700]);
});
