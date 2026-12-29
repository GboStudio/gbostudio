/**
 * Passe « réel 9 » : le peintre a huit sujets (dont trois sans astre) et cinq mains, chaque tableau a sa fiche,
 * et le peintre est FIGÉ : un prénom déjà envoyé à un ami doit toujours donner le même tableau.
 * Passe « réel 13 » : le trait repris une dernière fois (cerne, lavis, marques de machine, mot dans les étoiles),
 * puis figé à son tour — le plan, la place du mot et le code du peintre.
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
  starLines,
  starText
} from "../rotonde-peintre.mjs";
import {GALLERY_BESPOKE, GALLERY_COLLECTION, galleryBespokeLayout, galleryBespokePanes, galleryBespokeShares, gallerySyllables} from "../rotonde-galerie.mjs";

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
  // Passe « réel 13 » (critique n° 7 : « un feutre passé sur une image », « un lavis gris, peu contrasté ») : le
  // cerne est un trait d’encre continu, fin, effilé aux deux bouts, qui remonte et descend le bord d’une forme
  // en se recalant dessus ; il ne cerne ni une lueur ni un bord déjà cerné. Le lavis porte plus de pigment.
  assert.match(painter, /const shape = \(x, y, found\) => found\[2\] >= 46 && found\[3\] < 0\.84 && !\(beacon && Math\.hypot\(x - beacon\[0\], y - beacon\[1\]\) < beacon\[2\]\)\s*&& !\(Math\.abs\(y - level\) < height \* 0\.022 && Math\.abs\(found\[0\]\) < Math\.abs\(found\[1\]\) \* 0\.6\)\s*\/\/[^\n]*\n\s*&& !\(y > level - height \* 0\.05 && !plan\.marine && !plan\.city && !plan\.forest\)\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*&& \(Boolean\(plan\.marine \|\| plan\.city \|\| plan\.forest\) \|\| bodies\.some\(body => \{/);
  assert.match(painter, /const points = \[\.\.\.walk\(-1\)\.reverse\(\), \[item\.x, item\.y\], \.\.\.walk\(1\)\];\s*if \(points\.length < 7\) return;\s*for \(const \[qx, qy\] of points\) inked\[inkAt\(qx, qy\)\] = 1;/);
  assert.match(painter, /coatCtx\.lineWidth = Math\.max\(0\.6, full \* \(0\.28 \+ 0\.72 \* Math\.sin\(Math\.PI \* i \/ last\) \*\* 0\.7\)\);/);
  assert.match(painter, /if \(part >= 1 && plan\.touch === "lavis"\) \{\s*\/\/[^\n]*\n\s*primed\(\);\s*ctx\.globalAlpha = 0\.72;/);
  assert.match(painter, /color = color\.map\(value => clamp8\(grey \+ \(value - grey\) \* \(item\.layer === 3 \? 1\.5 : 1\.32\)\)\);/);
  // Les marques de machine sont parties : plus de grille de fenêtres égales, plus de lampes à tige en rang, plus
  // de tirets tous pareils sur l’eau, plus de trait d’écume uniforme dans l’ébauche.
  assert.match(painter, /const floor = 0\.3 \+ lamp\(\) \* 1\.35;/);
  assert.match(painter, /const posts = 7 \+ Math\.floor\(random\(\) \* 6\);/);
  assert.match(painter, /const far = random\(\) \*\* 1\.5;/);
  assert.doesNotMatch(painter, /for \(let i = 0; i < 11; i\+\+\) \{\s*const qx = width \* \(0\.04 \+ 0\.92/);
  assert.doesNotMatch(painter.slice(0, painter.indexOf("export function createPainting")), /L’écume au pied de la falaise\.\s*ctx\.strokeStyle/);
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
  // Sur l’arche, l’hommage s’écrit entier, de haut en bas, sur la toile du milieu — la plus haute. (Jusqu’à la
  // passe « réel 17 » : une lettre par toile, à cinq hauteurs ; la critique n° 8 ne pouvait pas le lire.)
  const arch = galleryBespokeLayout("arche");
  const letters = starLines(walls.hommage, 1500, Math.round(1500 * arch.height / arch.width), galleryBespokePanes(arch), undefined, galleryBespokeShares);
  assert.deepEqual(letters.map(line => line.text), ["M", "E", "R", "C", "I"]);
  assert.ok(letters.every((line, index) => !index || (line.y > letters[index - 1].y && Math.abs(line.x + line.size * 0.5 - letters[0].x - letters[0].size * 0.5) < line.size)), "one letter under the other");
  assert.ok(Math.abs(letters[0].x + letters[0].size / 2 - 750) < 1500 * 0.07, "on the middle canvas");
});

test("the word is written in the stars: at the top of the sky, at full size, in the order and with the accents it was written", () => {
  // Passe « réel 13 », d’après la critique n° 7 : « faible pour un prénom sur dix », « 24 prénoms sur 230 ont leur
  // mot ailleurs qu’en haut », « aucun accent », « on écrit « Tom & Léa », le ciel écrit « LEA & TOM » », « la
  // place du mot change entre la page, l’affiche, le film et la visite », « sur les murs : du charabia ».
  // La clé d’un tableau ne change pas : c’est elle qui dit si le mot peut s’écrire.
  assert.equal(paintingStars("Léa"), "LEA");
  assert.equal(paintingStars("Tom & Léa"), "LEA & TOM");
  assert.equal(paintingStars("Jean-Baptiste"), "JEAN BAPTISTE");
  assert.equal(paintingStars("Œdipe"), "OEDIPE");
  assert.equal(paintingStars("Studio 54"), "STUDIO 54");
  assert.equal(paintingStars("Мария"), "");
  assert.equal(paintingStars(""), "");
  assert.deepEqual(starLines(paintingPlan("Мария"), 720, 960), []);
  // Ce que le ciel écrit : le mot du visiteur, dans son ordre, avec ses accents ; à défaut, la clé.
  for (const [written, shown] of [["Léa", "LÉA"], ["Tom & Léa", "TOM & LÉA"], ["Tom et Léa", "TOM & LÉA"], ["léa + tom", "LÉA & TOM"], ["Inès", "INÈS"], ["Zoé", "ZOÉ"], ["François", "FRANÇOIS"], ["Noël", "NOËL"], ["Anaïs", "ANAÏS"], ["Jérôme", "JÉRÔME"], ["Señor", "SEÑOR"], ["Jean-Baptiste", "JEAN BAPTISTE"], ["Œdipe", "OEDIPE"], ["Studio 54", "STUDIO 54"], ["Мария", ""], ["", ""]]) {
    assert.equal(starText(written), shown, written);
    // Les mêmes lettres que la clé, à l’ordre et aux accents près : le tableau reste celui de la clé.
    assert.equal([...shown.normalize("NFD").replace(/\p{M}/gu, "")].sort().join(""), [...paintingStars(written)].sort().join(""), written);
  }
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
  // Six accents : aigu, grave, circonflexe, tilde, tréma, cédille — une ou deux étoiles de plus par lettre.
  assert.deepEqual([...painter.match(/const STAR_MARKS = \{([\s\S]*?)\n\};/)[1].matchAll(/"\\u(03[0-9a-f]{2})"/g)].map(match => match[1]).sort(), ["0300", "0301", "0302", "0303", "0308", "0327"]);
  // Sur une toile : le mot est en haut du ciel, à sa pleine taille, entre les bords, au-dessus de l’horizon.
  const width = 720;
  const height = 960;
  const span = text => (text.length * 7 - 3) / 6;
  const tall = width * 0.07;
  const inner = width - 2 * width * 0.05;
  for (const word of ["Léa", "Guillaume", "Mathilde", "Capucine", "Valentin", "Camille", "Inès", "Jade", "Hugo", "Lana", "Suzanne", "Léa & Tom", "Tom & Léa", "Jean-Baptiste", "Anne-Sophie & Marc", "Maximilien", "Zoé", "Al", "Marie-Antoinette"]) {
    const plan = paintingPlan(word);
    const lines = starLines(plan, width, height, undefined, undefined, null, word);
    assert.ok(lines.length >= 1 && lines.length <= 2, word);
    assert.equal(lines.map(line => line.text).join(" "), starText(word), word);
    const sky = plan.horizon * height;
    const top = width * 0.06;
    for (const line of lines) {
      const right = line.x + span(line.text) * line.size;
      assert.ok(line.x >= 0 && right <= width, `${word}: inside the canvas`);
      assert.ok(line.y >= 0 && line.y + line.size <= sky, `${word}: above the horizon`);
      // Jamais en petit dans un coin : la taille que le mot aurait seul sur la toile.
      const full = Math.min(tall, ...lines.map(row => inner / span(row.text)));
      assert.ok(Math.abs(line.size - full) < 0.01, `${word}: letters of ${line.size.toFixed(1)} px for ${full.toFixed(1)}`);
      assert.equal(line.pales.length, [...line.text].length, word);
    }
    // Toujours dans le premier tiers du ciel.
    assert.ok(lines[0].y <= top + (sky - top) * 0.3 + 0.01, `${word}: at the top of the sky`);
    // Deux lignes pour un mot long : la même taille de lettre, l’une sous l’autre.
    if (lines.length === 2) {
      assert.equal(lines[0].size, lines[1].size);
      assert.ok(lines[1].y > lines[0].y + lines[0].size);
    }
    // À côté de l’astre quand le mot y tient à sa pleine taille ; sinon en travers, tout en haut.
    if (!plan.bare && lines.length === 1) {
      const at = planetAt(plan, width, height);
      const [line] = lines;
      const right = line.x + span(line.text) * line.size;
      const nx = Math.max(line.x, Math.min(right, at.px));
      const ny = Math.max(line.y, Math.min(line.y + line.size, at.py));
      if (Math.hypot(nx - at.px, ny - at.py) < at.pr) assert.ok(Math.abs(line.y - top) < 0.01, `${word}: across the planet, on the top line`);
    }
    // La place du mot ne dépend pas de la taille peinte : la page, l’affiche et le film écrivent au même endroit.
    for (const scale of [0.32, 1.5]) {
      const other = starLines(plan, width * scale, height * scale, undefined, undefined, null, word);
      other.forEach((line, index) => {
        assert.ok(Math.abs(line.x / scale - lines[index].x) < 0.01 && Math.abs(line.y / scale - lines[index].y) < 0.01 && Math.abs(line.size / scale - lines[index].size) < 0.01, `${word} × ${scale}`);
      });
    }
  }
  // La clarté du ciel se lit sur une ébauche de référence, de taille fixe : l’encre ne dépend pas non plus de la
  // taille peinte.
  assert.match(painter, /const rh = 96;\s*const rw = Math\.max\(24, Math\.round\(rh \* width \/ height\)\);\s*const refCtx = makeCanvas\(rw, rh\)\.getContext\("2d", \{willReadFrequently: true\}\);\s*paintingSketch\(refCtx, plan, rw, rh\);/);
  // Les syllabes : un nom ne se coupe qu’entre elles.
  for (const [word, parts] of [["COLLECTION", "COL·LEC·TION"], ["BOULANGERIE", "BOU·LAN·GE·RIE"], ["GUILLAUME", "GUIL·LAU·ME"], ["MATHILDE", "MA·THIL·DE"], ["MAISON", "MAI·SON"], ["TOUJOURS", "TOU·JOURS"], ["FAMILLE", "FA·MIL·LE"], ["CHRISTOPHE", "CHRIS·TO·PHE"], ["STÉPHANIE", "STÉ·PHA·NIE"], ["AGNÈS", "A·GNÈS"], ["LÉA", "LÉA"], ["NIKE", "NI·KE"]]) {
    assert.equal(gallerySyllables(word).join("·"), parts);
    assert.equal(gallerySyllables(word).join(""), word);
  }
  // Sur un mur en plusieurs toiles : aucune lettre ne tombe entre deux toiles ; le mot se lit de gauche à droite,
  // ou de haut en bas sur une toile haute et étroite ; une seule taille de lettre.
  const wall = (kind, word) => {
    const layout = galleryBespokeLayout(kind);
    return starLines(paintingPlan(word), 1500, Math.round(1500 * layout.height / layout.width), galleryBespokePanes(layout), undefined, galleryBespokeShares, word);
  };
  const texts = lines => lines.map(line => line.text);
  /** Les toiles d’un mur, chacune avec ses lignes : « POUR↓ » pour un mot écrit de haut en bas. */
  const read2 = (kind, word) => {
    const layout = galleryBespokeLayout(kind);
    const panes = galleryBespokePanes(layout);
    const h = Math.round(1500 * layout.height / layout.width);
    const lines = wall(kind, word);
    return panes.map(([x, , pw]) => {
      const rows = lines.filter(line => line.x >= x * 1500 - 0.01 && line.x < (x + pw) * 1500).sort((a, b) => a.y - b.y).map(line => line.text);
      return rows.length > 1 && rows.every(row => [...row].length === 1) ? rows.join("") + "↓" : rows.join(" / ");
    }).join(" | ") + (h ? "" : "");
  };
  for (const {kind, word} of GALLERY_BESPOKE) {
    const layout = galleryBespokeLayout(kind);
    const panes = galleryBespokePanes(layout);
    assert.equal(panes.length, layout.panels.length);
    const w = 1500;
    const h = Math.round(w * layout.height / layout.width);
    const lines = wall(kind, word);
    assert.equal(lines.map(line => line.text).join("").replace(/ /g, ""), starText(word).replace(/ /g, ""), kind);
    for (const line of lines) {
      const right = line.x + span(line.text) * line.size;
      const inside = panes.filter(([x, y, pw, ph]) => line.x >= x * w && right <= (x + pw) * w && line.y >= y * h && line.y + line.size <= (y + ph) * h);
      assert.equal(inside.length, 1, `${kind}: « ${line.text} » sits inside one canvas`);
    }
    assert.ok(lines.every((line, index) => !index || line.x > lines[index - 1].x - 0.01), kind + ": left to right");
    assert.ok(new Set(lines.map(line => line.size)).size === 1, kind + ": one letter size");
  }
  // Les quatre exemples du musée.
  assert.equal(read2("triptyque", "Collection"), "COL | LEC | TION");
  // (Passe « réel 18 » : le mot entier sur la toile du milieu, de haut en bas.)
  assert.equal(read2("arche", "Merci"), " |  | MERCI↓ |  | ");
  assert.equal(read2("diptyque", "Toi & Moi"), "TOI | & MOI");
  assert.deepEqual(texts(wall("toile", "Alba")), ["ALBA"]);
  // Un nom court d’un seul tenant sur la toile du milieu ; deux prénoms de part et d’autre.
  assert.equal(read2("triptyque", "Nike"), " | NIKE | ");
  const nike = wall("triptyque", "Nike")[0];
  assert.ok(Math.abs(nike.x + (4 * 7 - 3) / 6 * nike.size / 2 - 750) < 2, "centred on the middle canvas");
  assert.equal(read2("triptyque", "Tom & Léa"), "TOM | & | LÉA");
  assert.equal(read2("diptyque", "Léa & Tom"), "LÉA | & TOM");
  assert.equal(read2("arche", "Léa & Tom"), " | LÉA↓ | & | TOM↓ | ");
  // Des mots entiers : un par toile, ou l’un sous l’autre sur la toile du milieu — jamais « MAI · SON L · UNE ».
  assert.equal(read2("diptyque", "Maison Lune"), "MAISON | LUNE");
  assert.equal(read2("triptyque", "Maison Lune"), " | MAISON / LUNE | ");
  // Sur l’arche, haute et étroite : de haut en bas — jamais « POU · R · TOU · JO · URS ».
  assert.equal(read2("arche", "Pour toujours"), " | POUR↓ | TOUJOURS↓ |  | ");
  assert.equal(read2("arche", "Famille Martin"), " |  | FAMILLE↓ | MARTIN↓ | ");
  assert.equal(read2("arche", "Papa"), " |  | PAPA↓ |  | ");
  // Sur deux toiles, un nom court va sur celle que l’astre laisse libre.
  for (const word of ["Nike", "Alba", "Merci"]) {
    const [only, more] = wall("diptyque", word);
    assert.equal(more, undefined, word);
    assert.equal(only.x > 750, paintingPlan(word).planet.x < 0.5, word);
  }
  // Partout : un mot n’est jamais écrit à moitié, et ne se coupe qu’à une espace ou entre deux syllabes.
  for (const kind of ["triptyque", "arche", "diptyque", "toile"]) {
    const layout = galleryBespokeLayout(kind);
    const panes = galleryBespokePanes(layout);
    const h = Math.round(1500 * layout.height / layout.width);
    for (const word of ["Mémé", "Abuela", "Simone", "Paul", "Lumière", "Maison Lune", "Léa & Tom", "Anne-Sophie & Marc", "Nike", "Boulangerie Martin", "A", "Collection", "Guillaume", "Pour toujours", "Famille Martin", "Le Petit Atelier", "Bienvenue chez nous"]) {
      const lines = starLines(paintingPlan(word), 1500, h, panes, undefined, galleryBespokeShares, word);
      const shown = starText(word);
      assert.equal(lines.map(line => line.text).join("").replace(/ /g, ""), shown.replace(/ /g, ""), `${kind}: ${word}`);
      assert.ok(lines.every(line => line.size > 0 && Number.isFinite(line.x) && Number.isFinite(line.y)), `${kind}: ${word}`);
      // Les coupes permises : après un mot, ou entre deux syllabes d’un mot.
      const allowed = new Set();
      let at = 0;
      for (const part of shown.split(" ")) {
        let inside = at;
        for (const syllable of gallerySyllables(part)) {
          inside += [...syllable].length;
          allowed.add(inside);
        }
        at += [...part].length;
        allowed.add(at);
      }
      let passed = 0;
      lines.forEach((line, index) => {
        passed += [...line.text.replace(/ /g, "")].length;
        const next = lines[index + 1];
        // Deux lettres l’une sous l’autre sur la même toile : un mot écrit de haut en bas, pas une coupe.
        if (next && [...line.text].length === 1 && [...next.text].length === 1 && Math.abs(next.x + next.size / 3 - line.x - line.size / 3) < line.size) return;
        assert.ok(allowed.has(passed), `${kind}: « ${word} » cut after ${passed} letters (« ${line.text} »)`);
      });
    }
  }
  // Le mot ne change rien au reste du tableau (sa suite de nombres est à part), et il se pose à la fin.
  assert.match(painter, /const twinkle = paintingRandom\(paintingSeed\(plan\.word \+ "\\u0001etoiles"\)\);/);
  assert.match(painter, /const written = starLines\(plan, width, height, panes, lightAt, share, word\);/);
  // L’encre se choisit lettre par lettre : claire sur un ciel sombre, sombre sur un ciel clair ou sur un astre.
  const plan = paintingPlan("Guillaume");
  const dark = starLines(plan, width, height);
  const bright = starLines(plan, width, height, undefined, () => 0.9);
  assert.ok(dark.every(line => line.pale === false && line.pales.every(pale => !pale)) && bright.every(line => line.pale === true && line.pales.every(Boolean)));
  const half = starLines(plan, width, height, undefined, x => (x > width / 2 ? 0.9 : 0.1));
  assert.ok(half[0].pales.includes(true) && half[0].pales.includes(false), "dark ink on one side, bright stars on the other");
  // Sous chaque lettre, un voile qui suit son tracé : le mot se lit aussi sur un ciel de demi-teinte.
  // (Passe « réel 18 » : plus de voile gris sous tout le mot. Une seule encre, celle des étoiles ; le haut d’un
  // ciel pâle fonce vers le zénith, et un halo étroit ne vient que sous la lettre qui manque de contraste.)
  assert.match(painter, /const dim = written\.filter\(line => line\.pale\);/);
  assert.match(painter, /pale: false,/);
  assert.match(painter, /for \(const \[wide, alpha\] of \[\[2\.4, 0\.22\], \[1\.3, 0\.34\]\]\) \{/);
  assert.ok(half[0].lights.length === half[0].pales.length);
  // Le peintre ne relit jamais la toile qu’il vient de peindre (une relecture ralentit le navigateur) : seulement
  // son ébauche et l’ébauche de référence.
  assert.equal((painter.match(/getImageData\(/g) || []).length, 2, "only the two sketches are read back");
  // La signature ne double plus le mot : elle ne reste que là où les étoiles ne peuvent pas l’écrire.
  assert.match(painter, /const name = sparks\.length \? "" : paintingName\(signature\);/);
  // La galerie donne au peintre les toiles de chaque mur, pour l’exemple du musée comme pour les mots du visiteur.
  const gallery = read("rotonde-galerie.js");
  // (La règle de répartition sur les toiles vit dans la galerie, pas dans le peintre : la page du tableau, qui
  // n’a qu’une toile, ne la charge pas.)
  assert.match(gallery, /panes: next\.whole \? galleryBespokePanes\(next\.entry\.bespoke\.layout\) : undefined, share: galleryBespokeShares\}\)/);
  assert.match(gallery, /live: true, panes: galleryBespokePanes\(bespoke\.layout\), share: galleryBespokeShares\}\);/);
  assert.doesNotMatch(painter, /panes\.length % 2|gallerySyllables/);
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
    ["Camille", "foret", "aube", "dunes", "lavis", "c47729730389"], ["Noah", "foret", "rose-noir", "dunes", "cerne", "71e97539465b"],
    ["Inès", "aurore", "azur", "nuages", "tourbillons", "f8706c676ca1"], ["Lucas", "comete", "orage", "dunes", "lavis", "23b78fc4446a"],
    ["Emma", "marine", "aube", "mer", "aplats", "1bd3c8c50af9"], ["Mohamed", "foret", "rose-noir", "dunes", "aplats", "fb2139988c5d"],
    ["Jade", "ville", "rose-noir", "mer", "touches", "06beebee6b9c"], ["Louis", "marine", "aube", "mer", "lavis", "932caba934b7"],
    ["Chloé", "jumeaux", "lavande", "montagnes", "tourbillons", "4b9b58a33d9b"], ["Gabriel", "aurore", "givre", "montagnes", "aplats", "d9cac8db13ad"],
    ["Manon", "astre", "givre", "mer", "cerne", "c85f938bcc3e"], ["Raphaël", "comete", "azur", "mer", "lavis", "aed0c7639a4b"],
    ["Zoé", "aurore", "orage", "montagnes", "cerne", "4dcc23c9d2e5"], ["Arthur", "comete", "corail", "mer", "lavis", "e58771ed8aa7"],
    ["Lina", "croissant", "emeraude", "nuages", "lavis", "2200a7abf5db"], ["Hugo", "astre", "givre", "montagnes", "touches", "a8305a7d8e91"],
    ["Sarah", "marine", "aube", "mer", "lavis", "8f97a4e633bd"], ["Adam", "jumeaux", "rose-noir", "nuages", "aplats", "6c697cff4f63"],
    ["Alice", "foret", "rose-noir", "dunes", "touches", "9de97ea34f7c"], ["Jules", "astre", "lavande", "mer", "touches", "4d924eaf393a"],
    ["Rose", "ville", "emeraude", "mer", "cerne", "3a6dc6ed0fcc"], ["Tom", "marine", "braise", "mer", "touches", "f86e8e7998eb"],
    ["Léa & Tom", "jumeaux", "aube", "dunes", "aplats", "ef6427135af4"], ["Aurore", "ville", "aube", "mer", "lavis", "407d5970b220"],
    ["Collection", "ville", "corail", "mer", "touches", "4f18957b61b5"], ["Merci", "marine", "or", "mer", "aplats", "f57fcf76b92e"],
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
  // Passe « réel 13 » : sur l’avis de la critique n° 7 (« le faire maintenant : chaque jour ajoute des liens
  // partagés »), le trait a été repris une dernière fois — le sujet, la palette, la main et le plan de chaque
  // tableau n’ont pas bougé (les empreintes ci-dessus sont celles de la passe « réel 9 »). Depuis, deux choses
  // de plus sont figées. La place du mot dans le ciel, pour ces trente-quatre tableaux, sur une toile de 720 × 960 :
  const digest = text => createHash("sha256").update(text).digest("hex").slice(0, 12);
  const places = frozen.map(([word]) => starLines(paintingPlan(word), 720, 960, undefined, undefined, null, word).map(line => [line.text, Math.round(line.x * 10) / 10, Math.round(line.y * 10) / 10, Math.round(line.size * 100) / 100]));
  assert.equal(digest(JSON.stringify(places)), "5dfb6a31351a", "the word has moved in the sky");
  // Et le trait lui-même : l’empreinte du code du peintre, commentaires et blancs retirés. Un commentaire peut
  // changer ; une ligne de code, non — pas sans une décision écrite dans le registre du projet.
  const code = read("rotonde-peintre.mjs").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s+/g, " ");
  // Passe « réel 18 » (25 décembre 2026) : décision du propriétaire, écrite en réponse à la critique n° 8
  // (« 3/4/5 » : plusieurs gabarits par sujet, une seule encre pour le mot en étoiles). Quatre plans sur
  // trente-quatre changent — des marines et des villes qui prennent un autre gabarit (« Emma », « Louis »,
  // « Merci » : une pointe basse ; « Jade » : une vieille ville et son campanile) ; la place du mot n’a pas
  // bougé ; le trait change (cerne réservé aux formes fermées, glacis de nuit sous un mot écrit sur ciel pâle).
  // 29 décembre 2026 (« Go tout » du propriétaire, après la critique n° 9) : le sous-bois reçoit deux gabarits
  // (clairière, taillis) — quatre plans de plus changent (« Camille », « Noah », « Mohamed », « Alice ») ; le
  // cerne ne suit plus que le bord des astres hors marine, ville et sous-bois ; le glacis de nuit est plus fondu.
  assert.equal(digest(code), "eb7fbfdf1148", "the painter’s hand has changed");
});
