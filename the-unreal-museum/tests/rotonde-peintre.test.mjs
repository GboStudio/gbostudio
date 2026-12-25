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
  paintingPlan,
  paintingStars,
  planetAt,
  starLines
} from "../rotonde-peintre.mjs";
import {GALLERY_BESPOKE, GALLERY_COLLECTION, galleryBespokeLayout, galleryBespokePanes, galleryBespokeShares} from "../rotonde-galerie.mjs";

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
  // Le temple du musée, pictogramme posé sur l’horizon d’un tableau sur sept, est retiré : plus aucun tableau
  // ne le porte. Ses tirages au sort restent, pour que rien d’autre n’ait changé.
  for (let i = 0; i < 300; i++) assert.equal("temple" in paintingPlan("temple" + i), false);
  assert.doesNotMatch(painter, /plan\.temple/);
  assert.match(painter, /if \(random\(\) < 0\.14\) \{\s*random\(\);\s*random\(\);\s*\}/);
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
  assert.match(page, /rarity\.textContent = \(paintingStars\(name\) \? TEXT\.stars\(name\) : ""\) \+ card\.rarity;/);
  assert.match(page, /\$\{paintingCard\(paintingPlan\(name\)\)\.scene\}\$\{paintingStars\(name\) \? ", et le prénom écrit dans les étoiles" : ""\}\. Et le tien\u00a0\?/);
  assert.match(page, /if \(sheetOf\) sheetOf\.hidden = true;/);
  for (const file of ["index.html", "tableau/index.html"]) assert.match(read(file), /<p class="um-tableau-fiche" data-prenom-fiche hidden><\/p>/, file);
});

test("the nave and the bespoke walls show the new painter: every subject is on a wall", () => {
  const collection = new Set(GALLERY_COLLECTION.map(item => paintingPlan(item.word).subject));
  assert.equal(collection.size, PAINTING_SUBJECTS.length, "the collection shows every subject: " + [...collection].join(", "));
  assert.ok(new Set(GALLERY_COLLECTION.map(item => paintingPlan(item.word).touch)).size === PAINTING_TOUCHES.length, "and every hand");
  // Les quatre murs sur mesure : une ville pour un lancement, une marine pour un hommage, deux astres pour un
  // mariage, un astre à anneaux pour une naissance — quatre sujets, quatre palettes.
  const walls = Object.fromEntries(GALLERY_BESPOKE.map(item => [item.use, paintingPlan(item.word)]));
  assert.deepEqual([walls.lancement.subject, walls.hommage.subject, walls.mariage.subject, walls.naissance.subject], ["ville", "marine", "jumeaux", "astre"]);
  assert.deepEqual([walls.lancement.palette.id, walls.hommage.palette.id, walls.mariage.palette.id, walls.naissance.palette.id], ["corail", "or", "givre", "ambre"]);
  assert.ok(walls.naissance.ring, "the birth wall shows the museum’s ringed planet");
  // Sur l’arche, les cinq lettres de l’hommage suivent les cinq toiles, une par toile.
  const arch = galleryBespokeLayout("arche");
  const letters = starLines(walls.hommage, 1500, Math.round(1500 * arch.height / arch.width), galleryBespokePanes(arch), undefined, galleryBespokeShares);
  assert.deepEqual(letters.map(line => line.text), ["M", "E", "R", "C", "I"]);
  assert.ok(letters[2].y < letters[1].y && letters[1].y < letters[0].y && letters[3].y < letters[4].y, "the letters climb and come down with the arch");
});

test("the word is written in the stars: one constellation per letter, beside the planets, never cut by a frame", () => {
  // Ce que le ciel écrit : le mot en capitales sans accents ; un autre alphabet ne s’écrit pas à moitié.
  assert.equal(paintingStars("Léa"), "LEA");
  assert.equal(paintingStars("Tom & Léa"), "LEA & TOM");
  assert.equal(paintingStars("Jean-Baptiste"), "JEAN BAPTISTE");
  assert.equal(paintingStars("Œdipe"), "OEDIPE");
  assert.equal(paintingStars("Studio 54"), "STUDIO 54");
  assert.equal(paintingStars("Мария"), "");
  assert.equal(paintingStars(""), "");
  assert.deepEqual(starLines(paintingPlan("Мария"), 720, 960), []);
  // Chaque lettre de la police tient dans sa grille de 5 sur 7, par traits d’au moins deux étoiles.
  const painter = read("rotonde-peintre.mjs");
  const font = painter.match(/const STAR_LETTERS = \{([\s\S]*?)\n\};/)[1];
  const glyphs = [...font.matchAll(/(?:"(&)"|([A-Z0-9])): "([0-9,]+)"/g)];
  assert.deepEqual(glyphs.map(match => match[1] || match[2]).sort().join(""), "&0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  for (const [, , , strokes] of glyphs) {
    for (const stroke of strokes.split(",")) {
      assert.ok(stroke.length >= 4 && stroke.length % 2 === 0, stroke);
      for (let i = 0; i < stroke.length; i += 2) assert.ok(Number(stroke[i]) <= 4 && Number(stroke[i + 1]) <= 6, stroke);
    }
  }
  // Sur une toile : le mot tient dans le ciel, entre les bords, au-dessus de l’horizon, et hors des astres.
  const width = 720;
  const height = 960;
  const span = text => (text.length * 7 - 3) / 6;
  for (const word of ["Léa", "Guillaume", "Camille", "Inès", "Jade", "Léa & Tom", "Jean-Baptiste", "Anne-Sophie & Marc", "Maximilien", "Zoé", "Al", "Marie-Antoinette"]) {
    const plan = paintingPlan(word);
    const lines = starLines(plan, width, height);
    assert.ok(lines.length >= 1 && lines.length <= 2, word);
    assert.equal(lines.map(line => line.text).join(" "), paintingStars(word), word);
    const at = planetAt(plan, width, height);
    for (const line of lines) {
      const right = line.x + span(line.text) * line.size;
      assert.ok(line.x >= 0 && right <= width, `${word}: inside the canvas`);
      assert.ok(line.y >= 0 && line.y + line.size <= plan.horizon * height, `${word}: above the horizon`);
      assert.ok(line.size >= width * 0.02 && line.size <= width * 0.0701, `${word}: letters of ${Math.round(line.size)} px`);
      if (plan.bare) continue;
      // Le coin de la ligne le plus proche de l’astre reste hors de son disque.
      const nx = Math.max(line.x, Math.min(right, at.px));
      const ny = Math.max(line.y, Math.min(line.y + line.size, at.py));
      assert.ok(Math.hypot(nx - at.px, ny - at.py) >= at.pr, `${word}: clear of the planet`);
    }
    // Deux lignes pour un mot long : la même taille de lettre, l’une sous l’autre.
    if (lines.length === 2) {
      assert.equal(lines[0].size, lines[1].size);
      assert.ok(lines[1].y > lines[0].y + lines[0].size);
    }
  }
  // Sur un mur en plusieurs toiles : aucune lettre ne tombe entre deux toiles, et le mot se lit de gauche à droite.
  for (const {kind, word} of GALLERY_BESPOKE) {
    const layout = galleryBespokeLayout(kind);
    const panes = galleryBespokePanes(layout);
    assert.equal(panes.length, layout.panels.length);
    const w = 1500;
    const h = Math.round(w * layout.height / layout.width);
    const lines = starLines(paintingPlan(word), w, h, panes, undefined, galleryBespokeShares);
    assert.equal(lines.map(line => line.text).join("").replace(/ /g, ""), paintingStars(word).replace(/ /g, ""), kind);
    for (const line of lines) {
      const right = line.x + span(line.text) * line.size;
      const inside = panes.filter(([x, y, pw, ph]) => line.x >= x * w && right <= (x + pw) * w && line.y >= y * h && line.y + line.size <= (y + ph) * h);
      assert.equal(inside.length, 1, `${kind}: « ${line.text} » sits inside one canvas`);
    }
    assert.ok(lines.every((line, index) => !index || line.x > lines[index - 1].x), kind + ": left to right");
    assert.ok(new Set(lines.map(line => line.size)).size === 1, kind + ": one letter size");
  }
  // Un nom court s’écrit d’un seul tenant sur la toile du milieu ; deux prénoms prennent chacun leur côté, le
  // « & » au milieu d’un triptyque ; sur deux toiles, un nom court va sur celle que l’astre laisse libre
  // (passe « réel 10 » : « N · IK · E » se lisait mal).
  const wall = (kind, word) => {
    const layout = galleryBespokeLayout(kind);
    return starLines(paintingPlan(word), 1500, Math.round(1500 * layout.height / layout.width), galleryBespokePanes(layout), undefined, galleryBespokeShares);
  };
  const texts = lines => lines.map(line => line.text);
  assert.deepEqual(texts(wall("triptyque", "Nike")), ["NIKE"]);
  const nike = wall("triptyque", "Nike")[0];
  assert.ok(Math.abs(nike.x + (4 * 7 - 3) / 6 * nike.size / 2 - 750) < 2, "centred on the middle canvas");
  assert.deepEqual(texts(wall("triptyque", "Léa & Tom")), ["LEA", "&", "TOM"]);
  assert.deepEqual(texts(wall("arche", "Léa & Tom")), ["LE", "A", "&", "TO", "M"]);
  assert.deepEqual(texts(wall("diptyque", "Léa & Tom")), ["LEA", "& TOM"]);
  assert.deepEqual(texts(wall("diptyque", "Maison Lune")), ["MAISON", "LUNE"]);
  assert.deepEqual(texts(wall("triptyque", "Collection")), ["COL", "LECT", "ION"]);
  // Une espace reste visible à l’intérieur d’une toile.
  assert.deepEqual(texts(wall("triptyque", "Maison Lune")), ["MAI", "SON L", "UNE"]);
  for (const word of ["Nike", "Alba", "Merci"]) {
    const [only, more] = wall("diptyque", word);
    assert.equal(more, undefined, word);
    // Du côté que l’astre laisse libre.
    assert.equal(only.x > 750, paintingPlan(word).planet.x < 0.5, word);
  }
  // Un mot n’est jamais écrit à moitié : même quand un astre emplit le ciel d’une toile, toutes ses lettres y sont.
  for (const kind of ["triptyque", "arche", "diptyque", "toile"]) {
    const layout = galleryBespokeLayout(kind);
    const panes = galleryBespokePanes(layout);
    const h = Math.round(1500 * layout.height / layout.width);
    for (const word of ["Mémé", "Abuela", "Simone", "Paul", "Lumière", "Maison Lune", "Léa & Tom", "Anne-Sophie & Marc", "Nike", "Boulangerie Martin", "A"]) {
      const lines = starLines(paintingPlan(word), 1500, h, panes, undefined, galleryBespokeShares);
      assert.equal(lines.map(line => line.text).join("").replace(/ /g, ""), paintingStars(word).replace(/ /g, ""), `${kind}: ${word}`);
      assert.ok(lines.every(line => line.size > 0 && Number.isFinite(line.x) && Number.isFinite(line.y)), `${kind}: ${word}`);
    }
  }
  // Le mot ne change rien au reste du tableau (sa suite de nombres est à part), et il se pose à la fin.
  assert.match(painter, /const twinkle = paintingRandom\(paintingSeed\(plan\.word \+ "\\u0001etoiles"\)\);/);
  assert.match(painter, /for \(const line of starLines\(plan, width, height, panes, lightAt, share\)\) \{/);
  // Un ciel sombre d’abord (les étoiles y brillent) ; sur un ciel clair, les étoiles se posent à l’encre.
  const plan = paintingPlan("Guillaume");
  const dark = starLines(plan, width, height);
  const bright = starLines(plan, width, height, undefined, () => 0.9);
  assert.ok(dark.every(line => line.pale === false) && bright.every(line => line.pale === true));
  // Clair en bas seulement : le mot reste dans le haut du ciel, quitte à s’écrire plus petit.
  const upper = starLines(plan, width, height, undefined, (x, y) => (y > height * 0.2 ? 0.9 : 0.1));
  assert.ok(upper[0].pale === false && upper[0].y < height * 0.2 && upper[0].size <= dark[0].size);
  assert.match(painter, /const lightAt = \(x, y\) => \(plan\.touch === "lavis" \? luma\(colorAt\(x, y\)\) \* 0\.55 \+ 0\.36 : luma\(colorAt\(x, y\)\)\);/);
  // Le peintre ne relit jamais la toile qu’il vient de peindre (une relecture ralentit le navigateur).
  assert.equal((painter.match(/getImageData\(/g) || []).length, 1, "only the sketch is read back");
  // La galerie donne au peintre les toiles de chaque mur, pour l’exemple du musée comme pour les mots du visiteur.
  const gallery = read("rotonde-galerie.js");
  // (La règle de répartition sur les toiles vit dans la galerie, pas dans le peintre : la page du tableau, qui
  // n’a qu’une toile, ne la charge pas.)
  assert.match(gallery, /panes: next\.whole \? galleryBespokePanes\(next\.entry\.bespoke\.layout\) : undefined, share: galleryBespokeShares\}\)/);
  assert.match(gallery, /live: true, panes: galleryBespokePanes\(bespoke\.layout\), share: galleryBespokeShares\}\);/);
  assert.doesNotMatch(painter, /panes\.length % 2|split\(" & "\)/);
  // Sans règle, un mur écrit le mot entier sur sa première toile : jamais à moitié.
  assert.deepEqual(starLines(paintingPlan("Nike"), 1500, 900, galleryBespokePanes(galleryBespokeLayout("triptyque"))).map(line => line.text), ["NIKE"]);
  // La fiche et le message d’envoi le disent, quand le mot peut s’écrire.
  const page = read("accueil-prenom.js");
  // (Passe « réel 12 » : « Ses étoiles écrivent… » — un sous-bois n’a pas de ciel, critique n° 7.)
  assert.match(page, /stars: name => `Ses étoiles écrivent \$\{name\}\. `,/);
});

test("the painter is frozen: a name already sent to a friend keeps its painting", () => {
  // L’empreinte du plan de trente-quatre tableaux (tout ce que le mot décide). Si ce test échoue, le peintre a
  // changé : tous les liens déjà partagés montreraient un autre tableau. Ne pas mettre ces empreintes à jour
  // sans une décision écrite dans le registre du projet.
  const frozen = [
    ["Léa", "marine", "rose-noir", "mer", "cerne", "647dee560fa7"], ["Guillaume", "jumeaux", "azur", "nuages", "cerne", "4e473e96a30e"],
    ["Camille", "foret", "aube", "dunes", "lavis", "7fc691f16f6e"], ["Noah", "foret", "rose-noir", "dunes", "cerne", "9c826910fe99"],
    ["Inès", "aurore", "azur", "nuages", "tourbillons", "f8706c676ca1"], ["Lucas", "comete", "orage", "dunes", "lavis", "23b78fc4446a"],
    ["Emma", "marine", "aube", "mer", "aplats", "bfd9295c52b0"], ["Mohamed", "foret", "rose-noir", "dunes", "aplats", "e5ee52267e69"],
    ["Jade", "ville", "rose-noir", "mer", "touches", "c0b79fa760ff"], ["Louis", "marine", "aube", "mer", "lavis", "62daa78c9764"],
    ["Chloé", "jumeaux", "lavande", "montagnes", "tourbillons", "4b9b58a33d9b"], ["Gabriel", "aurore", "givre", "montagnes", "aplats", "d9cac8db13ad"],
    ["Manon", "astre", "givre", "mer", "cerne", "c85f938bcc3e"], ["Raphaël", "comete", "azur", "mer", "lavis", "aed0c7639a4b"],
    ["Zoé", "aurore", "orage", "montagnes", "cerne", "4dcc23c9d2e5"], ["Arthur", "comete", "corail", "mer", "lavis", "e58771ed8aa7"],
    ["Lina", "croissant", "emeraude", "nuages", "lavis", "2200a7abf5db"], ["Hugo", "astre", "givre", "montagnes", "touches", "a8305a7d8e91"],
    ["Sarah", "marine", "aube", "mer", "lavis", "8f97a4e633bd"], ["Adam", "jumeaux", "rose-noir", "nuages", "aplats", "6c697cff4f63"],
    ["Alice", "foret", "rose-noir", "dunes", "touches", "caa3acd3bdba"], ["Jules", "astre", "lavande", "mer", "touches", "4d924eaf393a"],
    ["Rose", "ville", "emeraude", "mer", "cerne", "3a6dc6ed0fcc"], ["Tom", "marine", "braise", "mer", "touches", "f86e8e7998eb"],
    ["Léa & Tom", "jumeaux", "aube", "dunes", "aplats", "ef6427135af4"], ["Aurore", "ville", "aube", "mer", "lavis", "407d5970b220"],
    ["Collection", "ville", "corail", "mer", "touches", "4f18957b61b5"], ["Merci", "marine", "or", "mer", "aplats", "bdd5cb18d16f"],
    ["Toi & Moi", "jumeaux", "givre", "mer", "aplats", "976e79de005e"], ["Alba", "astre", "ambre", "dunes", "tourbillons", "de1e21029496"],
    ["Pour toujours", "aurore", "lavande", "mer", "tourbillons", "2599a90ae3d9"], ["Premier matin", "astre", "aube", "mer", "tourbillons", "2ae2ebc9f4f7"],
    ["Jean-Baptiste", "comete", "lavande", "montagnes", "tourbillons", "075208ee79f4"], ["Anne-Sophie & Marc", "jumeaux", "or", "dunes", "lavis", "67b84f49670d"]
  ];
  for (const [word, subject, palette, terrain, touch, print] of frozen) {
    const plan = paintingPlan(word);
    assert.deepEqual([plan.subject, plan.palette.id, plan.terrain, plan.touch], [subject, palette, terrain, touch], word);
    assert.equal(createHash("sha256").update(JSON.stringify(plan)).digest("hex").slice(0, 12), print, word + " — the painter has changed");
  }
  // Le nombre de touches d’un tableau ne dépend que de sa taille et de sa main : lui aussi est figé.
  assert.deepEqual(["Jade", "Inès", "Emma", "Léa", "Camille"].map(word => paint(word).total), [13028, 9119, 6080, 6514, 5700]);
});
