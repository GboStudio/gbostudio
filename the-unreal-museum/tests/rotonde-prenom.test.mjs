// Tableau de prénom : un mot donne un tableau, toujours le même, et voyage dans un lien sans rien stocker.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  PAINTING_GROUND,
  PAINTING_NAME_MAX,
  PAINTING_PALETTES,
  PAINTING_PORTRAIT,
  PAINTING_BARE,
  PAINTING_SUBJECTS,
  PAINTING_TERRAINS,
  PAINTING_TOUCH_SHARES,
  PAINTING_TOUCHES,
  createPainting,
  paintingCard,
  paintingKey,
  paintingName,
  paintingPair,
  paintingPlan,
  paintingRandom,
  paintingSeed,
  planetAt
} from "../rotonde-peintre.mjs";
import {nameFromHash, nameLink, nameVisitLink, paintableName, parseNameLink, parseNameParam, printedAddress} from "../rotonde-viral.mjs";
import {STRINGS, makeT} from "../rotonde-i18n.mjs";
import {ofName} from "../rotonde-mots.mjs";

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
  // `trace` : ce qui est dessiné sur la toile montrée ; `inner` : l’ébauche, le calque des touches et les calques
  // de finition, là où le tableau se fait vraiment.
  const trace = {sum: 7, calls: 0};
  const inner = {sum: 7, calls: 0};
  const sheet = fakeCanvas(width, height, trace);
  const painting = createPainting(sheet.getContext("2d"), word, {width, height, makeCanvas: (w, h) => fakeCanvas(w, h, inner), signature: word});
  return {painting, trace, inner};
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

test("eight subjects share the paintings — three of them without any star — and a subject never changes a word’s colours", () => {
  assert.equal(PAINTING_SUBJECTS.reduce((sum, [, share]) => sum + share, 0), 100);
  // Passe « réel 9 » : cinq ciels, puis une marine, un sous-bois et une ville la nuit. L’anneau de pierre, qui
  // se lisait comme un astre ébréché, est retiré.
  assert.deepEqual(PAINTING_SUBJECTS.map(([name]) => name), ["astre", "jumeaux", "croissant", "comete", "aurore", "marine", "foret", "ville"]);
  assert.deepEqual(PAINTING_BARE, ["marine", "foret", "ville"]);
  const bareShare = PAINTING_SUBJECTS.filter(([name]) => PAINTING_BARE.includes(name)).reduce((sum, [, share]) => sum + share, 0);
  assert.ok(bareShare >= 30 && bareShare <= 45, "about a third of the paintings show no star at all");
  // Sur beaucoup de mots, chaque sujet revient à peu près à sa part.
  const seen = Object.fromEntries(PAINTING_SUBJECTS.map(([name]) => [name, 0]));
  const total = 1200;
  for (let i = 0; i < total; i++) {
    const plan = paintingPlan("mot" + String.fromCharCode(97 + (i % 26)) + i);
    seen[plan.subject]++;
    // Ce que le sujet ajoute au plan, et ce qu’il retire.
    if (plan.subject === "jumeaux") assert.ok(plan.twin.scale > 0.3 && plan.twin.scale < 0.7 && plan.twin.gap > 1);
    if (plan.subject === "croissant") assert.ok(plan.crescent > 0.3 && plan.crescent <= 0.5 && plan.ring === null);
    if (plan.subject === "comete") assert.ok(plan.comet.y < plan.horizon && plan.comet.x > 0.15 && plan.comet.x < 0.85 && Math.sin(plan.comet.angle) < 0, "the tail climbs into the sky");
    if (plan.subject === "aurore") assert.ok(plan.aurora.curtains >= 3 && plan.ring === null);
    // Les trois sujets sans astre : ni anneau, ni lune ; chacun apporte ses formes.
    assert.equal(Boolean(plan.bare), PAINTING_BARE.includes(plan.subject));
    if (plan.bare) assert.ok(plan.ring === null && plan.moons.length === 0 && !plan.twin && !plan.comet && !plan.aurora);
    if (plan.subject === "marine") {
      assert.equal(plan.terrain, "mer");
      // (Passe « réel 18 » : trois gabarits — le cap, la pointe basse et son phare, la falaise sans phare.)
      assert.ok(plan.marine.cape > 0.15 && plan.marine.cape < 0.63 && plan.marine.rise >= 0.04 && plan.marine.rise < 0.28 && Math.abs(plan.marine.side) === 1);
      assert.ok([undefined, "pointe", "falaise"].includes(plan.marine.shape));
      if (plan.marine.shape === "pointe") assert.ok(plan.marine.lighthouse && plan.marine.cape >= 0.5);
      if (plan.marine.shape === "falaise") assert.ok(!plan.marine.lighthouse && plan.marine.rise >= 0.2);
      assert.ok(plan.horizon >= 0.5 && plan.horizon <= 0.66);
      if (plan.marine.sail) assert.ok(plan.marine.sail.x > 0.15 && plan.marine.sail.x < 0.85);
    }
    if (plan.subject === "foret") {
      // (29 décembre 2026 : trois gabarits — la futaie, la clairière aux troncs écartés, le taillis aux fûts minces.)
      assert.ok([undefined, "clairiere", "taillis"].includes(plan.forest.shape));
      assert.ok(plan.forest.trunks.length >= 7 && plan.forest.trunks.length <= 18 && plan.stars === 0 && plan.clouds.length === 0);
      assert.ok(plan.forest.trunks.every(trunk => trunk.x >= 0 && trunk.x < 1 && trunk.width > 0.007 && trunk.near >= 0 && trunk.near <= 1));
      if (plan.forest.shape === "clairiere") assert.ok(plan.forest.trunks.every(trunk => trunk.x < 0.3 || trunk.x > 0.7), "the middle stays open");
      if (plan.forest.shape === "taillis") assert.ok(plan.forest.trunks.length >= 14);
      assert.ok(plan.horizon >= 0.74, "the forest floor is a low strip");
    }
    if (plan.subject === "ville") {
      assert.equal(plan.terrain, "mer");
      // (Passe « réel 18 » : trois gabarits — les tours, deux rives ouvertes sur un chenal, une vieille ville
      // basse et son campanile.)
      assert.ok([undefined, "rives", "campanile"].includes(plan.city.shape));
      assert.ok(plan.city.towers.length >= 8 && plan.city.towers.some(tower => tower.row === 0) && plan.city.towers.some(tower => tower.row === 1));
      assert.ok(plan.city.towers.every(tower => tower.height > 0.025 && tower.height <= 0.36 && tower.lit > 0.1 && tower.lit < 0.75));
      if (plan.city.shape === "rives") assert.ok(plan.city.towers.every(tower => tower.x + tower.width < plan.planet.x - 0.1 || tower.x > plan.planet.x + 0.1), "the channel stays open under the light");
      if (plan.city.shape === "campanile") assert.ok(plan.city.towers.at(-1).height >= 0.3 && plan.city.towers.at(-1).width < 0.05);
    }
    assert.equal(plan.arch, undefined);
    assert.ok(plan.planet.radius > 0.05 && plan.planet.y < plan.horizon);
    assert.ok(plan.horizon >= 0.5 && plan.horizon <= 0.84, "the horizon moves from the middle of the canvas to its lower fifth");
  }
  for (const [name, share] of PAINTING_SUBJECTS) {
    const part = seen[name] / total * 100;
    assert.ok(Math.abs(part - share) < 5, `${name}: ${part.toFixed(1)} % for ${share} %`);
  }
  // Le sujet vient d’une suite à part : la palette de « Léa » est celle d’avant les sujets. Depuis la passe
  // « réel 9 », un sujet sans astre impose son décor (une marine est sur la mer) et les mains ont été rebattues.
  const lea = paintingPlan("Léa");
  assert.deepEqual([lea.palette.id, lea.subject, lea.terrain], ["rose-noir", "marine", "mer"]);
  assert.equal(paintingPlan("LÉA").subject, lea.subject);
  // Des prénoms courants ne tombent pas tous sur le même sujet.
  const common = ["Léa", "Emma", "Jade", "Louise", "Alice", "Gabriel", "Raphaël", "Louis", "Noah", "Arthur", "Lucas", "Adam", "Maël", "Jules", "Hugo", "Liam"];
  assert.ok(new Set(common.map(name => paintingPlan(name).subject)).size >= 5);
});

test("two names share one painting, whatever the order, and it shows two bodies whole in the sky", () => {
  // Le même tableau pour les deux, dans un sens comme dans l’autre, quelle que soit la façon de les réunir.
  const key = paintingKey("Léa & Tom");
  assert.equal(key, "lea & tom");
  for (const written of ["Tom & Léa", "tom et léa", "Léa + Tom", "LÉA&TOM", "  Tom   and   Léa "]) assert.equal(paintingKey(written), key, written);
  assert.deepEqual(paintingPlan("Tom & Léa"), paintingPlan("Léa & Tom"));
  assert.ok(paintingPair(key));
  // Un prénom composé reste un prénom ; deux fois le même n’est pas un couple ; trois ne le sont pas non plus.
  for (const single of ["Léa", "Anne-Sophie", "Jean Baptiste", "Léa & Léa", "A & B & C", "Léa &", "& Tom", "Marguerite"]) {
    assert.ok(!paintingPair(paintingKey(single)), single);
    assert.equal(paintingPlan(single).duo, undefined, single);
  }
  assert.equal(paintingKey("Anne-Sophie & Jean-Baptiste"), "anne sophie & jean baptiste");
  // Le prénom s’écrit tel qu’il a été donné, il voyage dans le lien, et le filtre des mots s’applique à l’ensemble.
  assert.equal(paintableName("Léa & Tom"), "Léa & Tom");
  assert.ok(PAINTING_NAME_MAX >= "Anne-Sophie & Jean-Baptiste".length);
  assert.equal(nameFromHash(new URL(nameLink("Léa & Tom", HOME)).hash), "Léa & Tom");
  assert.match(nameLink("Léa & Tom", HOME), /#tableau=L%C3%A9a%20%26%20Tom$/);
  // Un lien recopié avec un « & » nu garde ses deux prénoms.
  assert.equal(nameFromHash("#tableau=Léa & Tom"), "Léa & Tom");
  assert.equal(paintableName("Léa & merde"), "");
  // Deux astres de taille voisine, côte à côte, sans anneau : ils tiennent entiers dans le ciel à tous les formats.
  for (const pair of ["Léa & Tom", "Jean & Marie", "Toi & Moi", "Papa & Maman", "Anne-Sophie & Jean-Baptiste", "Zoé & Max", "Inès & Noah"]) {
    const plan = paintingPlan(pair);
    assert.equal(plan.subject, "jumeaux", pair);
    assert.ok(plan.duo && plan.twin && plan.ring === null, pair);
    assert.ok(plan.twin.scale >= 0.72 && plan.twin.scale <= 0.9, pair + " sizes");
    // Ils se touchent à peine : ni éloignés, ni l’un sur l’autre.
    assert.ok(plan.twin.gap < 1 + plan.twin.scale && plan.twin.gap > 1 + plan.twin.scale - 0.31, pair + " gap");
    for (const [w, h] of [[400, 300], [300, 400], [1064, 480], [254, 358], [720, 720], [1080, 1350]]) {
      const {px, py, pr} = planetAt(plan, w, h);
      const tx = px + Math.cos(plan.twin.angle) * pr * plan.twin.gap;
      const ty = py + Math.sin(plan.twin.angle) * pr * plan.twin.gap;
      const tr = pr * plan.twin.scale;
      for (const [x, y, radius] of [[px, py, pr], [tx, ty, tr]]) {
        assert.ok(x - radius >= 0 && x + radius <= w, `${pair} ${w}×${h}: inside the canvas`);
        assert.ok(y - radius >= 0 && y + radius <= plan.horizon * h + 1e-6, `${pair} ${w}×${h}: above the horizon`);
      }
      // Le couple est centré.
      assert.ok(Math.abs((Math.min(px - pr, tx - tr) + Math.max(px + pr, tx + tr)) / 2 - w / 2) < 1e-6, pair + " centred");
      assert.ok(pr > Math.min(w, h) * 0.07, pair + " not tiny");
    }
  }
  // Un seul prénom : rien ne change à la place de son astre.
  const single = paintingPlan("Léa");
  assert.deepEqual(planetAt(single, 400, 300), {px: single.planet.x * 400, py: single.planet.y * 300, pr: single.planet.radius * 400});
  // Ni nuage ni lune ne passe devant les deux astres.
  const painter = read("rotonde-peintre.mjs");
  assert.match(painter, /if \(discs\.some\(\(\[x, y, radius\]\) => Math\.abs\(cx - x\) < radius \+ rx \* 0\.7 && Math\.abs\(cy - y\) < radius \+ ry \* 0\.7\)\) continue;/);
  assert.match(painter, /if \(discs\.some\(\(\[x, y, radius\]\) => Math\.hypot\(mx - x, my - y\) < radius \+ mr \* 1\.6\)\) continue;/);
  // L’accueil et la page du tableau invitent à peindre à deux, et le disent quand c’est fait.
  const page = read("accueil-prenom.js");
  assert.match(page, /Léa & Tom/);
  assert.match(page, /say\(guest && gift \? TEXT\.gift\(gift\) : isDuo\(name\) \? \(guest \? TEXT\.duoGuest : TEXT\.duo\) : guest \? TEXT\.guest : TEXT\.mine\);/);
  for (const file of ["index.html", "tableau/index.html"]) assert.match(read(file), /maxlength="32" placeholder="Votre prénom" aria-label="Votre prénom, ou deux prénoms réunis par &amp;"/, file);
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
  // Peint d’un seul geste ou touche après touche : les mêmes touches, dans le même ordre, sur le calque.
  const second = paint("léa");
  second.painting.step();
  assert.equal(second.inner.sum, first.inner.sum);
  assert.equal(second.inner.calls, first.inner.calls);
  // Au même rythme, la toile montrée reçoit elle aussi les mêmes gestes.
  const third = paint("Léa");
  third.painting.step(100);
  third.painting.step();
  assert.equal(third.trace.sum, first.trace.sum);
  assert.equal(third.trace.calls, first.trace.calls);
  const other = paint("Guillaume");
  other.painting.step();
  assert.notEqual(other.inner.sum, first.inner.sum, "another word, other strokes");
  // Avant la première touche, la toile est apprêtée et porte son dessin : rien du tableau n’est encore montré.
  const blank = paint("Léa");
  assert.ok(blank.trace.calls > 0 && blank.trace.calls < 40, "a primed canvas and a light drawing");
  assert.match(PAINTING_GROUND, /^#[0-9a-f]{6}$/);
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
  // Le tableau de prénom compose lui-même son affiche ; depuis la passe « réel 8 », l’image du visiteur se
  // compose elle aussi en deux dimensions, et la salle n’est photographiée que faute d’image lisible.
  assert.match(read("rotonde-pilote.js"), /const composed = typeof words\?\.compose === "function" \? words\.compose\(\) : composePoster\(exhibit, words\);/);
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

test("« le tableau d’Inès », « le tableau de Léa » : the name is introduced the way it is said", () => {
  // Critique n° 6 : « Voici le tableau de Inès » dans le titre, l’onglet et la visite (32 prénoms courants sur 120).
  const said = {
    Inès: "d’Inès", Emma: "d’Emma", Alice: "d’Alice", Arthur: "d’Arthur", Émile: "d’Émile", Olivia: "d’Olivia", Ugo: "d’Ugo", Œdipe: "d’Œdipe",
    Hugo: "d’Hugo", Hélène: "d’Hélène", Henri: "d’Henri", Hortense: "d’Hortense", Yves: "d’Yves", Yvonne: "d’Yvonne",
    Léa: "de Léa", Tom: "de Tom", Guillaume: "de Guillaume", Hamza: "de Hamza", Harry: "de Harry", Hassan: "de Hassan", Yanis: "de Yanis",
    Yasmine: "de Yasmine", Youssef: "de Youssef", "Inès & Tom": "d’Inès & Tom", "Léa & Inès": "de Léa & Inès", "Jean-Baptiste": "de Jean-Baptiste"
  };
  for (const [name, expected] of Object.entries(said)) assert.equal(ofName(name), expected);
  // Le nom lui-même n’est jamais modifié, et rien d’autre qu’un nom ne passe par là.
  assert.equal(ofName("  Anna "), "d’Anna");
  assert.equal(ofName(""), "de ");
  assert.equal(ofName("12 étoiles"), "de 12 étoiles");
  // La visite : tous les textes français en « de {…} » s’élident ; l’anglais ne change pas.
  const fr = makeT("fr");
  const en = makeT("en");
  assert.equal(fr("name.pageTitle", {name: "Inès"}), "Le tableau d’Inès — The Unreal Museum");
  assert.equal(fr("name.pageTitle", {name: "Léa"}), "Le tableau de Léa — The Unreal Museum");
  assert.equal(fr("name.painting", {name: "Hugo"}), "Le musée peint le tableau d’Hugo…");
  assert.match(fr("name.done", {name: "Arthur"}), /^Voici le tableau d’Arthur\. /);
  assert.equal(fr("gallery.signedName", {name: "Anna"}), "Œuvre d’Anna");
  assert.equal(en("name.pageTitle", {name: "Inès"}), "Inès’s painting — The Unreal Museum");
  // Un texte sans « de » devant son champ n’est pas touché ; un champ absent reste visible.
  assert.equal(fr("name.cartelTitle", {name: "Inès"}), "« Inès »");
  assert.equal(fr("name.pageTitle", {}), "Le tableau de {name} — The Unreal Museum");
  // La page du tableau fait de même, et garde le prénom seul dans la partie mise en valeur du titre.
  const page = read("accueil-prenom.js");
  assert.match(page, /titleOf: name => \(ofName\(name\)\.startsWith\("d’"\) \? \["Voici le tableau ", ofName\(name\) \+ "\."\] : \["Voici le tableau de ", name \+ "\."\]\),/);
  assert.match(page, /painting: name => `Le musée peint le tableau \$\{ofName\(name\)\}…`,/);
  assert.match(page, /pageTitle: name => `Le tableau \$\{ofName\(name\)\} — The Unreal Museum`,/);
  assert.doesNotMatch(page, /tableau de \$\{name\}/);
});

test("a painting can be offered: the link says who it comes from, and nothing else changes", async () => {
  const {nameLink, parseNameLink, giverFromHash, ownNameHash} = await import("../rotonde-tableau.mjs");
  const home = "https://gbostudio.fr/the-unreal-museum/";
  // Sans donateur, le lien est celui d’avant, au caractère près.
  assert.equal(nameLink("Léa", home), home + "tableau/#tableau=L%C3%A9a");
  assert.equal(nameLink("Léa", home, ""), nameLink("Léa", home));
  // Avec : « &de=… » après le prénom, toujours après « # » (rien ne part chez l’hébergeur).
  const gift = new URL(nameLink("Léa", home, "Tom"));
  assert.equal(gift.search, "");
  assert.equal(gift.hash, "#tableau=L%C3%A9a&de=Tom");
  assert.equal(parseNameLink(gift.search, gift.hash), "Léa", "the giver is not part of the name");
  assert.equal(giverFromHash(gift.hash), "Tom");
  // Deux prénoms offerts par une troisième personne.
  const duo = new URL(nameLink("Léa & Tom", home, "Mamie Rose"));
  assert.equal(parseNameLink("", duo.hash), "Léa & Tom");
  assert.equal(giverFromHash(duo.hash), "Mamie Rose");
  // Même filtre que pour un prénom : un donateur refusé disparaît, le tableau reste.
  assert.equal(nameLink("Léa", home, "www.exemple.com"), nameLink("Léa", home));
  assert.equal(giverFromHash("#tableau=L%C3%A9a&de=www.exemple.com"), "");
  assert.equal(giverFromHash("#tableau=L%C3%A9a&de=%E0%A4%A"), "");
  assert.equal(giverFromHash("#tableau=L%C3%A9a"), "");
  assert.equal(parseNameLink("", "#tableau=L%C3%A9a&de=www.exemple.com"), "Léa");
  assert.ok(ownNameHash("#mon-tableau=L%C3%A9a&de=Tom"));
  // La page : un petit champ sous les boutons, caché à qui reçoit ; celui qui reçoit lit de qui vient le tableau.
  const page = readFileSync(new URL("../accueil-prenom.js", import.meta.url), "utf8");
  assert.match(page, /const linkOf = name => nameLink\(name, location\.href, giver\?\.value \|\| ""\);/);
  assert.match(page, /gift = giverFromHash\(location\.hash\);\s*show\(guest, \{guest: true, seconds: GUEST_SECONDS\}\);/);
  assert.match(page, /if \(giver\) giver\.hidden = guest;/);
  assert.match(page, /gift: from => `De la part de \$\{from\}\. Et le vôtre\\u00a0\?`,/);
  for (const file of ["../index.html", "../tableau/index.html"]) {
    assert.match(readFileSync(new URL(file, import.meta.url), "utf8"), /<input type="text" class="um-tableau-de" maxlength="24" placeholder="De la part de… \(facultatif\)"[^>]* hidden data-prenom-de>/);
  }
});
