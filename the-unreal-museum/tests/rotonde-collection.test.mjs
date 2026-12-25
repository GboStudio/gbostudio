// Collection d’ouverture : la nef n’est plus vide, la visite commence devant une œuvre, et les cadres restent libres.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  GALLERY_COLLECTION,
  GALLERY_EXAMPLES,
  galleryCount,
  galleryFirstFree,
  galleryModules,
  galleryOrder,
  galleryPaintingSize,
  gallerySlots
} from "../rotonde-galerie.mjs";
import {paintingPlan} from "../rotonde-peintre.mjs";
import {paintableName} from "../rotonde-viral.mjs";
import {GALLERY} from "../rotonde-layout.mjs";
import {STRINGS} from "../rotonde-i18n.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const modules = galleryModules();
const moduleOf = number => modules[number - 1];

test("every work of the opening collection hangs in a real, saleable frame, alone in it", () => {
  const places = new Set();
  const words = new Set();
  const plans = new Set();
  for (const item of GALLERY_COLLECTION) {
    const module = moduleOf(item.module);
    assert.ok(module && module.number === item.module, `module ${item.module} exists`);
    assert.equal(module.partner, false, `module ${item.module} is not a partner wall`);
    const slots = gallerySlots(module);
    assert.ok(item.slot >= 1 && item.slot <= slots.length, `module ${item.module} has a frame ${item.slot}`);
    const place = `${item.module}/${item.slot}`;
    assert.ok(!places.has(place), `${place} holds one work only`);
    places.add(place);
    assert.ok(!GALLERY_EXAMPLES.some(example => example.module === item.module && example.slot === item.slot), `${place} is not the frame of a public-domain example`);
    // Le mot passe le même filtre que les prénoms, et chaque mot est unique.
    assert.equal(paintableName(item.word), item.word);
    assert.ok(!words.has(item.word.toLowerCase()), `${item.word} appears once`);
    words.add(item.word.toLowerCase());
    plans.add(JSON.stringify(paintingPlan(item.word)));
  }
  assert.equal(plans.size, GALLERY_COLLECTION.length, "no two paintings are the same");
  // Une collection, pas un papier peint : plusieurs sujets, plusieurs palettes, et aucun ne domine.
  const subjects = GALLERY_COLLECTION.map(item => paintingPlan(item.word).subject);
  const palettes = new Set(GALLERY_COLLECTION.map(item => paintingPlan(item.word).palette.id));
  assert.ok(new Set(subjects).size >= 5, "at least five subjects in the nave");
  assert.ok(palettes.size >= 8, "at least eight palettes in the nave");
  for (const subject of new Set(subjects)) assert.ok(subjects.filter(item => item === subject).length <= GALLERY_COLLECTION.length * 0.4, subject + " does not dominate");
});

test("the nave looks inhabited near the portal, and most frames stay free", () => {
  const total = galleryCount().slots ?? 116;
  const hung = GALLERY_COLLECTION.length + GALLERY_EXAMPLES.length;
  assert.ok(GALLERY_COLLECTION.length >= 30, "enough works to fill the eye");
  assert.ok(hung <= total / 2, `${hung} works for ${total} frames: more than half stay free`);
  // Les quatre premières travées de cadres après le portail portent au moins dix œuvres, des deux côtés.
  const near = modules.filter(module => !module.partner).slice(0, 8);
  const nearHung = near.flatMap(module => [...GALLERY_COLLECTION.filter(item => item.module === module.number), ...GALLERY_EXAMPLES.filter(item => item.module === module.number)]);
  assert.ok(nearHung.length >= 10, `${nearHung.length} works on the first eight walls`);
  for (const side of [-1, 1]) assert.ok(near.filter(module => Math.sign(module.x) === side).some(module => nearHung.some(item => item.module === module.number)), `the wall at x ${side > 0 ? "+" : "−"}5 is not bare`);
  assert.ok(near.every(module => module.z > GALLERY.portal.z - 26));
  // Aucun mur à cadres n’est entièrement plein : il reste toujours une place à prendre, sauf sur un mur à cadre unique.
  for (const module of modules.filter(item => !item.partner)) {
    const slots = gallerySlots(module).length;
    const taken = GALLERY_COLLECTION.filter(item => item.module === module.number).length + GALLERY_EXAMPLES.filter(item => item.module === module.number).length;
    if (slots > 1) assert.ok(taken < slots, `wall ${module.number} keeps a free frame`);
  }
  // Les très grands formats restent pour la plupart à prendre.
  const single = modules.filter(module => !module.partner && gallerySlots(module).length === 1);
  const freeSingle = single.filter(module => !GALLERY_COLLECTION.some(item => item.module === module.number) && !GALLERY_EXAMPLES.some(item => item.module === module.number));
  assert.ok(freeSingle.length >= 4, `${freeSingle.length} very large frames are free`);
});

test("both visits of the nave start in front of a work", () => {
  const first = modules.find(module => module.id === galleryOrder()[0]);
  // Le cadre choisi par défaut est le premier : c’est lui qui porte l’œuvre.
  assert.ok(GALLERY_COLLECTION.some(item => item.module === first.number && item.slot === 1) || GALLERY_EXAMPLES.some(item => item.module === first.number && item.slot === 1));
});

test("a wall first offers a frame that is really empty", () => {
  for (const module of modules.filter(item => !item.partner)) {
    const slots = gallerySlots(module);
    const ordinal = galleryFirstFree(module);
    assert.ok(ordinal >= 1 && ordinal <= slots.length);
    const held = GALLERY_COLLECTION.some(item => item.module === module.number && item.slot === ordinal) || GALLERY_EXAMPLES.some(item => item.module === module.number && item.slot === ordinal);
    if (slots.length > 1) assert.equal(held, false, `wall ${module.number} opens on an empty frame`);
  }
  assert.match(read("rotonde-galerie.js"), /chosen: galleryFirstFree\(module\),/);
});

test("the canvas takes the shape the frame offers", () => {
  assert.deepEqual(galleryPaintingSize({w: 2.76, h: 2.16}, 400), {width: 400, height: 300});
  assert.deepEqual(galleryPaintingSize({w: 0.66, h: 1.06}, 256), {width: 192, height: 256});
  assert.deepEqual(galleryPaintingSize({w: 1, h: 1.05}, 256), {width: 256, height: 256});
  assert.deepEqual(galleryPaintingSize({w: 1, h: 1}, 10), {width: 64, height: 64}, "never smaller than 64 pixels");
});

test("the museum paints its collection a few milliseconds at a time, and a visitor’s image takes the place", () => {
  const gallery = read("rotonde-galerie.js");
  // Un budget de temps par image : 5 à 7 ms, jusqu’à 24 ms sur un appareil lent, et moitié moins tant que le
  // visiteur est encore dans la Rotonde.
  assert.match(gallery, /const until = performance\.now\(\) \+ Math\.min\(24, Math\.max\(mobile \? 5 : 7, \(Number\(dt\) \|\| 0\) \* 120\)\) \* share;\s*do underBrush\.work\.step\(120\);\s*while \(!underBrush\.work\.finished && performance\.now\(\) < until\);/);
  // La nef se prépare dès l’arrivée dans la Rotonde, jamais pendant l’entrée ni un passage filmé.
  assert.match(gallery, /if \(app\.room !== "galerie"\) \{\s*if \(!app\.busy\) \{\s*askCollection\(\);\s*tickCollection\(now, dt, 0\.5\);/);
  assert.match(gallery, /tickCollection\(now, dt\);/);
  assert.match(gallery, /const owned = entry\.collection\.get\(slot\.ordinal\);\s*if \(owned\) owned\.mesh\.visible = false;/);
  assert.match(gallery, /if \(owned\?\.mesh\.visible\) lines\.push\(t\("gallery\.collection", \{word: owned\.word\}\)\);/);
  assert.doesNotMatch(gallery, /localStorage|sessionStorage|\bfetch\(/);
  for (const lang of ["fr", "en"]) assert.match(STRINGS[lang]["gallery.collection"], /\{word\}/);
  assert.match(STRINGS.fr["gallery.collection"], /reste libre/);
});
