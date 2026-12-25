/**
 * Passe « réel 8 » : l’affiche d’une œuvre essayée, composée en deux dimensions.
 * L’image du visiteur — dans un cadre, ou sur un mur entier — est dessinée nette sur la cimaise du musée, comme
 * l’affiche du tableau de prénom. Rien n’est envoyé ; rien ne dit que l’œuvre est exposée au public.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compositionLayout, drawTrialPoster, drawWallPoster, drawWorkPoster, imageSize, workPosterLayout} from "../rotonde-affiche.mjs";
import {POSTER_SAFE, POSTER_SIZE, drawNamePoster, posterLayout} from "../rotonde-cimaise.mjs";
import {GALLERY_BESPOKE, GALLERY_BESPOKE_BAR, galleryBespokeComposition, galleryBespokeCover, galleryBespokeLayout} from "../rotonde-galerie.mjs";
import {STRINGS} from "../rotonde-i18n.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

/** Contexte de remplacement : il accepte tous les gestes du dessin et en garde la trace. */
function fakeContext() {
  const calls = [];
  const gradient = {addColorStop() {}};
  const ctx = new Proxy({calls}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "measureText") return text => ({width: String(text).length * 10});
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
  return ctx;
}
const texts = ctx => ctx.calls.filter(call => call[0] === "fillText").map(call => String(call[1]));
const images = ctx => ctx.calls.filter(call => call[0] === "drawImage");
const {width: W, height: H} = POSTER_SIZE;
const WORDS = {name: "Camille Roy", plate: "Marée basse", kicker: "À l’essai au musée", address: "gbostudio.fr/the-unreal-museum", foot: "essayez votre image"};

test("an image is measured whatever carries it, and an unreadable one is refused", () => {
  assert.deepEqual(imageSize({naturalWidth: 1600, naturalHeight: 900, width: 80, height: 45}), {width: 1600, height: 900});
  assert.deepEqual(imageSize({width: 512, height: 768}), {width: 512, height: 768});
  assert.deepEqual(imageSize({videoWidth: 720, videoHeight: 1280}), {width: 720, height: 1280});
  for (const bad of [null, undefined, {}, {width: 0, height: 10}, {width: 10}, {width: "x", height: 3}]) assert.equal(imageSize(bad), null);
});

test("the poster of a framed work shows the whole image, in a frame of its own shape, lit, with its plate", () => {
  for (const [w, h] of [[1600, 900], [900, 1600], [1000, 1000], [3000, 1000], [600, 2400], [768, 1024]]) {
    const ctx = fakeContext();
    const image = {width: w, height: h};
    const layout = drawWorkPoster(ctx, W, H, {image, ...WORDS});
    const drawn = images(ctx);
    // L’image est dessinée une fois, entière, dans l’ouverture du cadre — qui a pris sa forme.
    assert.equal(drawn.length, 1);
    assert.deepEqual(drawn[0].slice(1), [image, layout.opening.x, layout.opening.y, layout.opening.w, layout.opening.h]);
    assert.ok(Math.abs(layout.opening.w / layout.opening.h - w / h) < 0.01, `${w}×${h} keeps its shape`);
    // Tout tient dans l’affiche : l’applique au-dessus, la plaque en dessous.
    assert.ok(layout.frame.x >= 0 && layout.frame.x + layout.frame.w <= W);
    // (Passe « réel 10 » : le cadre prend au plus la moitié de la hauteur, et pend plus haut — voir le test de
    // la zone sûre, plus bas.)
    assert.ok(layout.lamp.y > H * 0.16 && layout.plate.y + layout.plate.h < H * 0.8, `${w}×${h} leaves room for the texts`);
    assert.ok(layout.frame.h <= H * 0.5 + 1e-6, `${w}×${h} is not taller than its share`);
    const written = texts(ctx);
    // Le nom en grand, le titre sur la plaque, le musée et son adresse en bas.
    for (const text of ["Camille Roy", "Marée basse", "THE UNREAL MUSEUM", "gbostudio.fr/the-unreal-museum", "essayez votre image", "À L’ESSAI AU MUSÉE"]) assert.ok(written.includes(text), text);
  }
  // Une image en largeur prend presque toute la largeur ; une image très haute est réduite, pas coupée.
  assert.ok(workPosterLayout(W, H, {width: 1600, height: 900}).frame.w > W * 0.84);
  assert.ok(workPosterLayout(W, H, {width: 600, height: 2400}).frame.w < W * 0.4);
  // Sans titre, la plaque porte le nom ; sans image lisible, le cadre reste vide mais l’affiche se dessine.
  const untitled = fakeContext();
  drawWorkPoster(untitled, W, H, {image: {width: 800, height: 600}, name: "Camille Roy"});
  assert.equal(texts(untitled).filter(text => text === "Camille Roy").length, 2, "once in large, once on the plate");
  const empty = fakeContext();
  drawWorkPoster(empty, W, H, {image: null, name: "Camille Roy"});
  assert.equal(images(empty).length, 0);
});

test("a whole wall is laid flat on the poster: every canvas at its place, to scale, under its own lamp", () => {
  for (const item of GALLERY_BESPOKE) {
    const composition = galleryBespokeComposition(galleryBespokeLayout(item.kind));
    const layout = compositionLayout(W, H, composition);
    assert.equal(layout.panels.length, composition.panels.length, item.kind);
    const scale = layout.frame.w / composition.width;
    assert.ok(Math.abs(layout.frame.h / composition.height - scale) < 1e-9, "one scale for both directions");
    assert.ok(layout.frame.w <= W * 0.84 + 1e-6 && layout.frame.h <= H * 0.5 + 1e-6, item.kind + " fits its share of the poster");
    layout.panels.forEach((panel, index) => {
      const source = composition.panels[index];
      // À l’échelle, à sa place dans la boîte, sans sortir de l’affiche.
      assert.ok(Math.abs(panel.frame.w - source.w * scale) < 1e-6 && Math.abs(panel.frame.h - source.h * scale) < 1e-6);
      assert.ok(Math.abs(panel.frame.x - (layout.frame.x + source.x * scale)) < 1e-6);
      assert.ok(panel.frame.x >= 0 && panel.frame.x + panel.frame.w <= W && panel.frame.y >= 0 && panel.frame.y + panel.frame.h <= H);
      // La moulure garde son épaisseur ; l’ouverture est le cadre moins la moulure.
      assert.ok(Math.abs(panel.bar - GALLERY_BESPOKE_BAR * scale) < 1e-6);
      assert.ok(Math.abs(panel.opening.w - (panel.frame.w - panel.bar * 2)) < 1e-9);
      // Son applique, juste au-dessus, centrée.
      assert.ok(panel.lamp.y < panel.frame.y && Math.abs(panel.lamp.x - (panel.frame.x + panel.frame.w / 2)) < 1e-9);
    });
    // Le nom se pose au-dessus de la plus haute toile ; la plaque sous l’ensemble, lisible.
    assert.ok(layout.lamp.y < Math.min(...layout.panels.map(panel => panel.frame.y)));
    assert.ok(layout.lamp.y > H * 0.14, item.kind + " leaves room for the name");
    assert.ok(layout.plate.y - layout.plate.h / 2 > layout.frame.y + layout.frame.h);
    assert.ok(layout.plate.h >= W * 0.03 && layout.plate.y + layout.plate.h < H * 0.8, item.kind + " leaves room for the museum and its address");
  }
});

test("each canvas of a wall shows its own part of the image, never stretched, whatever the image", () => {
  for (const item of GALLERY_BESPOKE) {
    const layout = galleryBespokeLayout(item.kind);
    const wall = layout.width / layout.height;
    for (const [w, h] of [[1600, 900], [900, 1600], [1000, 1000], [Math.round(1000 * wall), 1000]]) {
      const composition = galleryBespokeComposition(layout, galleryBespokeCover(layout, w, h));
      // La boîte est celle des cadres, moulures comprises.
      assert.ok(Math.abs(composition.width - (layout.width + GALLERY_BESPOKE_BAR * 2)) < 1e-9, item.kind);
      for (const panel of composition.panels) {
        assert.ok(panel.x >= -1e-9 && panel.x + panel.w <= composition.width + 1e-9 && panel.y >= -1e-9 && panel.y + panel.h <= composition.height + 1e-9);
        // La part montrée reste dans l’image…
        assert.ok(panel.sx >= -1e-9 && panel.sy >= -1e-9 && panel.sx + panel.sw <= 1 + 1e-9 && panel.sy + panel.sh <= 1 + 1e-9, `${item.kind} ${w}×${h}`);
        // … et garde les proportions de l’ouverture de sa toile : rien n’est étiré.
        const opening = (panel.w - GALLERY_BESPOKE_BAR * 2) / (panel.h - GALLERY_BESPOKE_BAR * 2);
        assert.ok(Math.abs((panel.sw * w) / (panel.sh * h) / opening - 1) < 0.01, `${item.kind} ${w}×${h} is not stretched`);
      }
      // Les toiles se suivent de gauche à droite dans l’image comme sur le mur.
      const order = composition.panels.map(panel => panel.sx);
      assert.deepEqual(order, [...order].sort((a, b) => a - b));
    }
    // Sans cadrage (un mur peint à la taille de la composition) : l’image entière, la plus haute toile du haut en bas.
    const whole = galleryBespokeComposition(layout);
    const tallest = whole.panels.reduce((best, panel) => (panel.h > best.h ? panel : best));
    assert.ok(Math.abs(tallest.sy) < 1e-9 && Math.abs(tallest.sh - 1) < 1e-9, item.kind);
    assert.ok(Math.abs(whole.panels[0].sx) < 1e-9 && Math.abs(whole.panels.at(-1).sx + whole.panels.at(-1).sw - 1) < 1e-9);
  }
});

test("the poster of a wall draws every canvas from the image, then its frame, and one plate for the whole", () => {
  const layoutOf = kind => galleryBespokeComposition(galleryBespokeLayout(kind));
  for (const item of GALLERY_BESPOKE) {
    const ctx = fakeContext();
    const image = {width: 900, height: 1300};
    const composition = layoutOf(item.kind);
    const layout = drawWallPoster(ctx, W, H, {image, composition, name: "Léa & Tom", plate: "Léa & Tom · 14 juin 2027", kicker: "Un mur peint pour", address: "gbostudio.fr/the-unreal-museum", foot: "et le vôtre ?"});
    const drawn = images(ctx);
    assert.equal(drawn.length, composition.panels.length, item.kind);
    drawn.forEach((call, index) => {
      const panel = layout.panels[index];
      const source = composition.panels[index];
      assert.equal(call[1], image);
      // La part de l’image, en points de l’image, puis la place de la toile sur l’affiche.
      const expected = [source.sx * 900, source.sy * 1300, source.sw * 900, source.sh * 1300, panel.opening.x, panel.opening.y, panel.opening.w, panel.opening.h];
      call.slice(2).forEach((value, at) => assert.ok(Math.abs(value - expected[at]) < 1e-6, `${item.kind} canvas ${index + 1}`));
    });
    const written = texts(ctx);
    assert.equal(written.filter(text => text === "Léa & Tom · 14 juin 2027").length, 1, "one plate");
    for (const text of ["Léa & Tom", "UN MUR PEINT POUR", "THE UNREAL MUSEUM", "gbostudio.fr/the-unreal-museum", "et le vôtre ?"]) assert.ok(written.includes(text), text);
  }
  // Une affiche choisit sa forme : un mur si une composition est donnée, un cadre sinon.
  const wall = fakeContext();
  drawTrialPoster(wall, W, H, {image: {width: 10, height: 10}, composition: layoutOf("triptyque"), name: "A"});
  assert.equal(images(wall).length, 3);
  const frame = fakeContext();
  drawTrialPoster(frame, W, H, {image: {width: 10, height: 10}, name: "A"});
  assert.equal(images(frame).length, 1);
});

test("the room composes the poster from the image the visitor tried, in the three places, and sends nothing", () => {
  const engine = read("rotonde-pilote.js");
  const gallery = read("rotonde-galerie.js");
  const poster = read("rotonde-affiche.mjs");
  // Le module de l’affiche ne touche ni la page ni le réseau : il dessine.
  assert.doesNotMatch(poster, /\bdocument\.|\bwindow\.|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|navigator\.|innerHTML|https?:\/\//);
  assert.deepEqual([...poster.matchAll(/from "\.\/([a-z-]+\.mjs)\?v=/g)].map(match => match[1]), ["rotonde-cimaise.mjs"]);
  // 1. Un cadre libre de la Rotonde tient l’image dans son cadre ; 2. un cadre de la nef, dans le cadre choisi ;
  // 3. un mur sur mesure donne aussi sa composition.
  assert.match(engine, /if \(typeof exhibit\.posterImage === "function"\) return exhibit\.posterImage\(\);\s*if \(exhibit\.kind !== "free" \|\| !exhibit\.filled\) return null;\s*const image = frameGroupOf\(exhibit\.id\)\?\.userData\.art\?\.material\.map\?\.image;/);
  assert.match(gallery, /exhibit\.posterImage = \(\) => \{\s*const entry = entries\.get\(module\.id\);\s*const image = entry\.arts\.get\(entry\.chosen\)\?\.mesh\.material\.map\?\.image;\s*return image \? \{image\} : null;\s*\};/);
  assert.match(gallery, /exhibit\.posterImage = \(\) => bespokePoster\(entries\.get\(module\.id\)\);/);
  assert.match(gallery, /return \{image: texture\.image, composition: galleryBespokeComposition\(bespoke\.layout, \{repeatX: repeat\.x, repeatY: repeat\.y, offsetX: offset\.x, offsetY: offset\.y\}\)\};/);
  // L’affiche est composée ; la salle n’est photographiée que faute d’image lisible.
  assert.match(engine, /if \(!source \|\| !imageSize\(source\.image\)\) return null;/);
  assert.match(engine, /const out = composed \|\| renderPortrait\(hero\);/);
  assert.match(engine, /out\.width = POSTER_SIZE\.width;\s*out\.height = POSTER_SIZE\.height;/);
  // Elle se signe d’abord (le nom de l’artiste), sauf un mur peint à des mots, qui les porte déjà.
  assert.match(engine, /const words = \(typeof exhibit\.poster === "function" \? exhibit\.poster\(\) : exhibit\.poster\) \|\| null;\s*if \(!words && !exhibit\.caption\?\.text\) \{/);
  assert.match(gallery, /exhibit\.poster = \(\) => \{\s*const shown = entries\.get\(module\.id\)\?\.bespoke;\s*if \(!shown\?\.said\) return null;/);
  // Premier geste après l’essai, dans les trois endroits.
  assert.match(engine, /cartelActions\.append\(\s*actionButton\(t\("poster\.make"\), \(\) => capturePoster\(exhibit\), "cadre", "is-primary"\),/);
  assert.match(gallery, /return \[\s*\{label: t\("poster\.make"\), run: \(\) => app\.sharePoster\(exhibit\), icon: "cadre", primary: true\},\s*reserve,/);
  assert.match(gallery, /return \[\s*poster,\s*\{label: t\("gallery\.bespokeAsk"\)/);
  // Ce que dit l’affiche : un essai, jamais une exposition.
  for (const lang of ["fr", "en"]) {
    for (const key of ["poster.preview", "poster.free", "poster.note", "poster.wallKicker", "poster.wallFoot", "poster.wallNote"]) {
      assert.ok(STRINGS[lang][key], key);
      assert.doesNotMatch(STRINGS[lang][key], /expos[ée]|exhibit|avant-première|entrée libre|free entry|sera accroch|will hang|en ligne|online/i, key);
    }
  }
  assert.match(STRINGS.fr["poster.preview"], /essai/i);
  assert.match(STRINGS.fr["poster.note"], /reste sur votre appareil/);
});

test("every poster keeps what matters inside the safe zone: nothing in the bottom of the picture, where an app writes", () => {
  // Critique n° 6 : « THE UNREAL MUSEUM », l’adresse et « et le tien ? » étaient dans le cinquième bas de
  // l’affiche, sous la légende ou la barre de réponse d’une application (passe « réel 10 »).
  const {width: W, height: H} = POSTER_SIZE;
  assert.ok(POSTER_SAFE.top <= 0.07 && POSTER_SAFE.bottom <= 0.86 && POSTER_SAFE.bottom > 0.8);
  const words = {name: "Léa", plate: "Lueur", kicker: "À l’essai au musée", address: "gbostudio.fr/the-unreal-museum/tableau", foot: "et le tien ?"};
  const check = (label, draw) => {
    const ctx = fakeContext();
    const layout = draw(ctx);
    const lines = ctx.calls.filter(call => call[0] === "fillText");
    const rows = lines.map(call => call[3] / H);
    assert.ok(Math.min(...rows) >= POSTER_SAFE.top, `${label}: first line at ${Math.round(Math.min(...rows) * 100)} %`);
    assert.ok(Math.max(...rows) <= POSTER_SAFE.bottom, `${label}: last line at ${Math.round(Math.max(...rows) * 100)} %`);
    // Le musée, l’adresse et l’invitation se suivent sous la plaque, dans cet ordre.
    const under = ["THE UNREAL MUSEUM", words.address, words.foot].map(text => lines.find(call => call[1] === text)[3]);
    assert.ok(layout.plate.y + layout.plate.h / 2 < under[0] && under[0] < under[1] && under[1] < under[2], label);
    assert.ok(layout.frame.y + layout.frame.h <= H * 0.72, `${label}: the frame ends at ${Math.round((layout.frame.y + layout.frame.h) / H * 100)} %`);
    // L’adresse tient dans la largeur que laissent les boutons d’une application.
    assert.ok(layout.frame.x >= 0 && layout.frame.x + layout.frame.w <= W);
  };
  check("name", ctx => drawNamePoster(ctx, W, H, {painting: {width: 600, height: 800}, ...words}));
  for (const [w, h] of [[3, 4], [4, 3], [1, 1], [16, 9], [9, 16], [1, 3]]) check(`work ${w}:${h}`, ctx => drawWorkPoster(ctx, W, H, {image: {width: w * 100, height: h * 100}, ...words}));
  for (const item of GALLERY_BESPOKE) check("wall " + item.kind, ctx => drawWallPoster(ctx, W, H, {image: {width: 900, height: 700}, composition: galleryBespokeComposition(galleryBespokeLayout(item.kind)), ...words}));
  // L’affiche du prénom est peinte à la taille de son cadre : la page et la visite demandent la même mise en place.
  const pose = posterLayout(W, H, {width: 3, height: 4});
  assert.ok(Math.abs(pose.opening.w / pose.opening.h - 3 / 4) < 0.01);
  for (const file of ["accueil-prenom.js", "rotonde-prenom.js"]) {
    assert.match(read(file), /const pose = posterLayout\(poster\.width, poster\.height, \{width: PAINTING_PORTRAIT\.w, height: PAINTING_PORTRAIT\.h\}\);/, file);
    assert.doesNotMatch(read(file), /span: 0\.8, centre: 0\.515/, file);
  }
});
