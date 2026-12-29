import test from "node:test";
import assert from "node:assert/strict";
import {existsSync, readdirSync, readFileSync, statSync} from "node:fs";
import {
  ENTRANCE,
  ROTONDE,
  SCULPTURES,
  insideWalkable,
  octagonApothem,
  startPose,
  approachPose,
  wallPose,
  entranceCamera,
  ARTWORKS
} from "../rotonde-layout.mjs";
import {
  CLIP_REVEAL_AT,
  CLIP_SECONDS,
  COACH_STEPS,
  HANG_SECONDS,
  HUNT_SIZE,
  NEON_COLORS,
  NEON_TTL_S,
  ZOOM_MAX,
  ZOOM_TAP,
  clampZoom,
  clipCamera,
  clipFileName,
  coachAdvance,
  coachCurrent,
  containSize,
  dayKey,
  devicePose,
  formatChrono,
  frameLens,
  freeFrameNumber,
  hangState,
  huntCollect,
  huntComplete,
  huntReset,
  lensScreen,
  neonLink,
  neonUntilLabel,
  normalizeHuntState,
  parseNeonLink,
  parseWorkParam,
  phaseForHour,
  pickClipMime,
  resolvePhase,
  rotondeNeonText,
  shardIds,
  shardInReach,
  shardPool,
  shardSpots,
  shouldPlayEntrance,
  tourOrder,
  tourStep,
  workLink,
  zoomFov,
  zoomShiftLimit
} from "../rotonde-viral.mjs";
import {LANGS, STRINGS, langLink, makeT, resolveLang} from "../rotonde-i18n.mjs";
import {ICONS, ICON_NAMES, iconMarkup} from "../rotonde-icons.mjs";
import {
  METEOR_FIELD,
  PLANET,
  SEASONS,
  SUN_HIGH,
  SUN_LOW,
  beamLanding,
  clockSun,
  meteorPath,
  meteorWait,
  planetDirection,
  resolveClock,
  resolveSeason,
  seasonForDate,
  sunVector
} from "../rotonde-astres.mjs";
import {
  MODEL_BLOCKED_URL,
  MODEL_MAX_BYTES,
  MODEL_MAX_TRIANGLES,
  RESERVE_FORMATS,
  SPECIAL_KINDS,
  RESERVE_MAILTO,
  modelKind,
  modelScale,
  modelUrl,
  reservationError,
  reservationFormatFor,
  reservationMailto,
  reservationRequest,
  reservationSummary
} from "../rotonde-demande.mjs";
import {ART_Y, FREE_FRAMES, FREE_PLINTH, FREE_Y, NEON_SIGN, RING, plinthObstacles, ringFront} from "../rotonde-layout.mjs";
import {NEON_DEFAULT_FONT, NEON_FONT_IDS, neonChars, neonFontFile, neonFontId, neonGlyph, neonLayout, neonLines, outlineFont, roundCorners} from "../rotonde-polices.mjs";
import {cleanCaption, isCleanText, plainText, textVerdict} from "../rotonde-mots.mjs";
import {WALL, wallSlabs} from "../rotonde-murs.js";
import {GALLERY_BESPOKE, GALLERY_FORMAT_IDS} from "../rotonde-galerie.mjs";
import {PASSAGE} from "../rotonde-passage.js";
import {CAPTION_TEXT_MAX, CAPTION_TITLE_MAX, captionOf, frameFit, neonAllowed, roomLink, tourComplete} from "../rotonde-viral.mjs";
import {ATLAS, BAKE, DOME_SPAN, FLOOR_SPAN, WALL_SPAN, WALL_TOP, bakeLamps, bakeShade, domeUv, floorUv, lightmapSpec, wallIndex, wallUv} from "../rotonde-lumiere.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const HOME = "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde#x";
const VERSION = "20261229reel25";
const exists = name => existsSync(new URL("../" + name, import.meta.url));
/** Modules du navigateur chargés par la rotonde : moteur, décor, entrée, puis chaque module annexe présent. */
const BROWSER_MODULES = readdirSync(new URL("../", import.meta.url)).filter(name => /^rotonde-[a-z]+\.js$/.test(name)).sort();
const PURE_MODULES = ["rotonde-viral.mjs", "rotonde-layout.mjs", "rotonde-i18n.mjs", "rotonde-icons.mjs", "rotonde-astres.mjs", "rotonde-demande.mjs", "rotonde-lumiere.mjs", "rotonde-polices.mjs", "rotonde-mots.mjs", "rotonde-claveaux.mjs", "rotonde-galerie.mjs", "rotonde-peintre.mjs"];

test("the one-thumb tour visits every stop once and loops both ways", () => {
  const order = tourOrder();
  assert.equal(order.length, 13);
  assert.equal(new Set(order).size, 13);
  assert.ok(order.includes("socle"), "the free plinth is a stop of the tour");
  let id = null;
  const seen = [];
  for (let i = 0; i < order.length; i++) {
    id = tourStep(id, 1);
    seen.push(id);
  }
  assert.deepEqual(seen, order);
  assert.equal(tourStep(order[order.length - 1], 1), order[0]);
  assert.equal(tourStep(order[0], -1), order[order.length - 1]);
  assert.equal(tourStep("inconnu", -1), order[order.length - 1]);
});

test("a work link opens the rotunda on a known work and ignores anything else", () => {
  const link = new URL(workLink("chair-04", HOME));
  assert.equal(link.pathname, "/the-unreal-museum/");
  assert.equal(link.search, "?scene=rotonde&oeuvre=chair-04");
  assert.equal(link.hash, "");
  assert.equal(parseWorkParam(link.search), "chair-04");
  assert.equal(parseWorkParam("?oeuvre=CHAIR-04"), "chair-04");
  assert.equal(parseWorkParam("?oeuvre=<script>"), null);
  assert.equal(parseWorkParam("?oeuvre=eclat-cadre"), null);
  assert.equal(new URL(workLink("<script>", HOME)).search, "?scene=rotonde");
});

test("day and night follow the visitor clock unless the link forces one", () => {
  assert.equal(phaseForHour(7), "jour");
  assert.equal(phaseForHour(18), "jour");
  assert.equal(phaseForHour(19), "nuit");
  assert.equal(phaseForHour(3), "nuit");
  assert.equal(resolvePhase("?heure=nuit", new Date(2026, 11, 23, 12)), "nuit");
  assert.equal(resolvePhase("?heure=jour", new Date(2026, 11, 23, 23)), "jour");
  assert.equal(resolvePhase("?heure=midi", new Date(2026, 11, 23, 23)), "nuit");
  assert.equal(resolvePhase("", new Date(2026, 11, 23, 12)), "jour");
});

test("a neon link lights for 24 hours at most and never trusts its own deadline", () => {
  const now = Date.UTC(2026, 11, 23, 12);
  const link = new URL(neonLink("léa + tom\n<b>", {now, gold: true}, HOME));
  assert.equal(link.searchParams.get("scene"), "rotonde");
  assert.equal(link.searchParams.get("fin"), String(now / 1000 + NEON_TTL_S));
  const lit = parseNeonLink(link.search, now + 3600e3);
  assert.equal(lit.state, "allume");
  assert.equal(lit.gold, true);
  assert.ok(lit.text.length > 0 && lit.text.length <= 24);
  // Le texte ne devient jamais du HTML : il est dessiné en 3D, glyphe par glyphe, sur une seule ligne.
  assert.doesNotMatch(lit.text, /\n/);
  assert.equal(parseNeonLink(link.search, now + NEON_TTL_S * 1000 + 1000).state, "eteint");
  assert.equal(parseNeonLink(`?msg=SALUT&fin=${now / 1000 + NEON_TTL_S * 30}`, now).state, "eteint");
  assert.equal(parseNeonLink("?msg=SALUT", now).state, "eteint");
  assert.equal(parseNeonLink("?msg=SALUT&fin=abc", now).state, "eteint");
  assert.equal(parseNeonLink("?scene=rotonde", now).state, null);
  assert.equal(rotondeNeonText("A".repeat(80)).length, 24);
  assert.match(neonUntilLabel(new Date(2026, 11, 23, 18, 5).getTime(), new Date(2026, 11, 23, 9).getTime()), /^18:05$/);
  assert.match(neonUntilLabel(new Date(2026, 11, 24, 9, 5).getTime(), new Date(2026, 11, 23, 10).getTime()), /^demain à 09:05$/);
  assert.equal(neonUntilLabel(new Date(2026, 11, 24, 9, 5).getTime(), new Date(2026, 11, 23, 10).getTime(), "tomorrow at"), "tomorrow at 09:05");
});

test("every hiding place sits inside the room, within sight, and can be reached on foot", () => {
  const pool = shardPool();
  assert.equal(pool.length, 13);
  assert.equal(new Set(pool.map(spot => spot.id)).size, pool.length);
  const limit = octagonApothem(undefined, 0);
  for (const spot of pool) {
    assert.match(spot.id, /^eclat-[a-z-]+$/);
    assert.ok(Math.hypot(spot.x, spot.z) < limit, spot.id + " must stay inside the walls");
    assert.ok(spot.y > 0.2 && spot.y < 4, spot.id + " must stay within sight");
    let reachable = false;
    for (let x = -8; x <= 8 && !reachable; x += 0.25) {
      for (let z = -8; z <= 8 && !reachable; z += 0.25) {
        if (insideWalkable(x, z) && shardInReach(spot, x, z)) reachable = true;
      }
    }
    assert.ok(reachable, spot.id + " must be reachable");
  }
});

test("the daily hunt draws five hiding places, the same for everyone, different from day to day", () => {
  const known = new Set(shardPool().map(spot => spot.id));
  const start = startPose();
  const draws = new Set();
  for (let d = 1; d <= 60; d++) {
    const day = dayKey(new Date(2026, 11, d));
    const spots = shardSpots(day);
    assert.equal(spots.length, HUNT_SIZE);
    assert.equal(new Set(spots.map(spot => spot.id)).size, HUNT_SIZE);
    for (const spot of spots) assert.ok(known.has(spot.id));
    assert.deepEqual(shardIds(day), shardSpots(day).map(spot => spot.id), "the same day gives the same draw");
    // Il faut explorer : jamais les cinq à portée depuis l’entrée.
    assert.ok(spots.filter(spot => shardInReach(spot, start.x, start.z)).length <= 3, day + " would be won from the door");
    draws.add(shardIds(day).slice().sort().join(","));
  }
  assert.ok(draws.size >= 30, "the draw must change from day to day");
  assert.equal(dayKey(new Date(2026, 0, 5)), "2026-01-05");
});

test("the hunt state survives bad storage, starts and stops the clock, and keeps the gold", () => {
  const day = "2026-12-24";
  const ids = shardIds(day);
  assert.deepEqual(normalizeHuntState("{oops", day), {day, found: [], startedAt: 0, finishedMs: 0, bestMs: 0, gold: false});
  assert.deepEqual(normalizeHuntState(null, day).found, []);
  const dirty = JSON.stringify({day, found: [ids[1], ids[1], "pirate", 42], startedAt: -5, finishedMs: 99, bestMs: "x", gold: "yes"});
  const cleaned = normalizeHuntState(dirty, day);
  assert.deepEqual(cleaned.found, [ids[1]]);
  assert.equal(cleaned.startedAt, 0);
  assert.equal(cleaned.finishedMs, 0, "an unfinished hunt has no finish time");
  assert.equal(cleaned.gold, false, "gold is a strict boolean");
  // Une partie d’hier ne compte plus ; l’or, lui, reste acquis.
  const yesterday = JSON.stringify({day: "2026-12-23", found: shardIds("2026-12-23"), startedAt: 5, finishedMs: 4000, bestMs: 4000, gold: true});
  const fresh = normalizeHuntState(yesterday, day);
  assert.deepEqual([fresh.found, fresh.startedAt, fresh.finishedMs, fresh.bestMs, fresh.gold], [[], 0, 0, 0, true]);
  // L’ancienne chasse terminée donne l’or ; incomplète, non.
  const legacy = JSON.stringify(["eclat-colonne", "eclat-cadre", "eclat-lumiere", "eclat-socle", "eclat-plinthe"]);
  assert.equal(normalizeHuntState(null, day, legacy).gold, true);
  assert.equal(normalizeHuntState(null, day, JSON.stringify(["eclat-colonne"])).gold, false);

  let state = normalizeHuntState(null, day);
  const t0 = 1_800_000_000_000;
  state = huntCollect(state, "pirate", t0);
  assert.equal(state.found.length, 0);
  state = huntCollect(state, ids[0], t0);
  assert.equal(state.startedAt, t0, "the clock starts on the first shard");
  assert.equal(huntCollect(state, ids[0], t0 + 5000), state, "a shard counts once");
  for (let i = 1; i < ids.length; i++) {
    assert.equal(huntComplete(state), false);
    state = huntCollect(state, ids[i], t0 + i * 10_000);
  }
  assert.equal(huntComplete(state), true);
  assert.equal(state.finishedMs, 40_000);
  assert.equal(state.bestMs, 40_000);
  assert.equal(state.gold, true);
  // Rejouer : la partie repart de zéro, le meilleur temps et l’or restent.
  let again = huntReset(state);
  assert.deepEqual([again.found, again.startedAt, again.finishedMs, again.bestMs, again.gold], [[], 0, 0, 40_000, true]);
  ids.forEach((id, i) => {
    again = huntCollect(again, id, t0 + 100_000 + i * 20_000);
  });
  assert.equal(again.finishedMs, 80_000);
  assert.equal(again.bestMs, 40_000, "a slower run does not replace the best time");
  const stored = normalizeHuntState(JSON.stringify(state), day);
  assert.deepEqual(stored, state, "a saved hunt comes back as it was");
  assert.equal(formatChrono(47_900), "0:47");
  assert.equal(formatChrono(725_000), "12:05");
  assert.equal(formatChrono(3_723_000), "1:02:03");
  assert.equal(formatChrono(-5), "0:00");
});

test("the vertical clip camera stays in the room and ends in front of the work", () => {
  for (const art of ARTWORKS) {
    const pose = wallPose(art.wall);
    const target = {x: pose.x + pose.nx * 0.34, y: 2.32, z: pose.z + pose.nz * 0.34, lookX: pose.nx, lookZ: pose.nz};
    const end = approachPose({...target, stand: 2.85});
    const limit = octagonApothem(undefined, 0);
    for (let i = 0; i <= 40; i++) {
      const cam = clipCamera(i / 40, end, target);
      assert.ok(Math.hypot(cam.x, cam.z) < limit, "camera leaves the room at " + i);
      assert.ok(cam.y >= 1.6 && cam.y < 2.6);
      assert.equal(cam.lookX, target.x);
      assert.ok(cam.signature >= 0 && cam.signature <= 1);
    }
    const last = clipCamera(1, end, target);
    assert.ok(Math.hypot(last.x - end.x, last.z - end.z) < 0.3);
    assert.equal(last.signature, 1);
    assert.equal(clipCamera(0, end, target).signature, 0);
  }
  assert.equal(CLIP_SECONDS, 8);
});

test("clip files prefer MP4 and get a safe name", () => {
  assert.equal(pickClipMime(type => type.startsWith("video/webm")), "video/webm;codecs=vp9");
  assert.equal(pickClipMime(() => true), "video/mp4;codecs=avc1.42E01E");
  assert.equal(pickClipMime(() => false), "");
  assert.equal(pickClipMime(() => { throw new Error("x"); }), "");
  assert.equal(clipFileName("after-the-rain", "video/mp4"), "the-unreal-museum-after-the-rain.mp4");
  assert.equal(clipFileName("../../Évil name", "video/webm"), "the-unreal-museum-vil-name.webm");
  assert.equal(freeFrameNumber("free-b"), "02");
  assert.equal(freeFrameNumber("x"), "");
});

test("the rotunda stays a local demonstration: no network call, no HTML built from visitor text", () => {
  const engine = read("rotonde-pilote.js");
  for (const name of [...BROWSER_MODULES, ...PURE_MODULES]) {
    assert.doesNotMatch(read(name), /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts/, name + " must not talk to a server");
  }
  // Un seul innerHTML dans toute la rotonde : le gabarit fixe de l’interface.
  assert.equal((engine.match(/innerHTML/g) || []).length, 1);
  assert.ok(BROWSER_MODULES.includes("rotonde-pilote.js") && BROWSER_MODULES.includes("rotonde-entree.js"));
  for (const name of [...BROWSER_MODULES.filter(name => name !== "rotonde-pilote.js"), ...PURE_MODULES]) {
    assert.doesNotMatch(read(name), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, name);
  }
  // Ce gabarit ne reçoit que des textes traduits et échappés, des pictogrammes et des constantes.
  const template = engine.slice(engine.indexOf("hud.innerHTML = `"), engine.indexOf("`;\noverlay.appendChild(hud);"));
  assert.ok(template.length > 2000, "the HUD template must be found");
  const slots = template.match(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g) || [];
  assert.ok(slots.length > 60);
  for (const slot of slots) {
    assert.match(slot, /^\$\{(tx\("[a-z.A-Z]+"(, \{s: CLIP_SECONDS\})?\)|tx\(playEntrance \? "veil\.doors" : "veil\.room"\)|iconMarkup\("[a-z]+"\)(\.repeat\(HUNT_SIZE\))?|tx\("finale\.text", \{n: tourOrder\(\)\.length\}\)|HUNT_SIZE|NEON_ROTONDE_MAX|CAPTION_TITLE_MAX|CAPTION_TEXT_MAX|lang === "en" \? "fr" : "en")\}$/, "unexpected value in the HUD template: " + slot);
  }
  assert.match(engine, /const tx = \(key, vars\) => html\(t\(key, vars\)\);/);
  assert.match(engine, /cartel\.querySelector\("h2"\)\.textContent/);
  assert.match(STRINGS.fr["neon.note"], /Rien n’est publié dans la salle/);
  assert.match(STRINGS.en["neon.note"], /Nothing is published in the room/);
  assert.match(engine, /15 \* 1024 \* 1024/);
  assert.match(read("engine-loader.js"), new RegExp(`rotonde-pilote\\.js\\?v=${VERSION}`));
  assert.match(read("index.html"), new RegExp(`engine-loader\\.js\\?v=${VERSION}`));
});

test("every rotunda module is imported with the current version", () => {
  for (const name of [...BROWSER_MODULES, ...PURE_MODULES]) {
    const source = read(name);
    const imports = source.match(/from "\.\/rotonde-[a-z0-9-]+\.m?js[^"]*"/g) || [];
    for (const line of imports) assert.ok(line.endsWith(`?v=${VERSION}"`), `${name}: ${line}`);
  }
});

test("the decor stays above the visitors and every large work can be seen whole", async () => {
  const {DOME, FLOATING_BLOCKS, FREE_FRAMES, ART_Y, FREE_Y, fitDistance} = await import("../rotonde-layout.mjs");
  assert.equal(DOME.baseY, ROTONDE.wallHeight);
  assert.ok(DOME.topY > DOME.baseY + 3 && DOME.oculusRadius < DOME.baseRadius / 2);
  for (const block of FLOATING_BLOCKS) {
    assert.ok(block.y - block.s > 3.2, "a floating block must clear heads and the central ring");
    assert.ok(Math.hypot(block.x, block.z) + block.s * 0.7 < DOME.oculusRadius, "a block must fit through the oculus");
  }
  // Largeur d’un mur d’octogone : aucune œuvre ne dépasse, cadre et panneau compris.
  const wallWidth = 2 * ROTONDE.radius * Math.sin(Math.PI / 8);
  for (const item of [...ARTWORKS, ...FREE_FRAMES]) {
    assert.ok(item.w + 0.3 + 1.5 < wallWidth - 0.8, item.id + " must fit between two columns");
    const y = ARTWORKS.includes(item) ? ART_Y : FREE_Y;
    assert.ok(y - item.h / 2 > 1.0 && y + item.h / 2 + 1.2 < ROTONDE.wallHeight);
    // Téléphone tenu droit : le recul calculé montre toute la largeur et reste dans la salle.
    const phone = fitDistance(item.w + 0.3, 62, 390 / 844);
    assert.ok(phone <= 6.2 + 1e-9 || item.w > 2.2, item.id + " needs too much distance");
    assert.ok(fitDistance(item.w + 0.3, 52, 1.6) >= 2.85);
  }
  for (const name of ["rotonde-decor.js", "rotonde-entree.js"]) {
    assert.doesNotMatch(read(name), /TextureLoader|GLTFLoader|\.loadAsync\(/, name + " is built in the browser, with no download");
  }
});

test("quality starts by device, can be forced, and only steps down after two slow windows", async () => {
  const {QUALITY_TIERS, lowerQuality, resolveQuality, shouldLowerQuality} = await import("../rotonde-viral.mjs");
  assert.deepEqual(QUALITY_TIERS, ["haute", "moyenne", "legere"]);
  assert.deepEqual(resolveQuality("", true), {tier: "moyenne", auto: true});
  assert.deepEqual(resolveQuality("", false), {tier: "haute", auto: true});
  assert.deepEqual(resolveQuality("?qualite=LEGERE", false), {tier: "legere", auto: false});
  assert.deepEqual(resolveQuality("?qualite=ultra", true), {tier: "moyenne", auto: true});
  assert.equal(lowerQuality("haute"), "moyenne");
  assert.equal(lowerQuality("moyenne"), "legere");
  assert.equal(lowerQuality("legere"), null);
  const slow = {frames: 30, spanMs: 2000, longestGapMs: 90};
  const fast = {frames: 110, spanMs: 2000, longestGapMs: 30};
  const paused = {frames: 2, spanMs: 6000, longestGapMs: 5200};
  const crawling = {frames: 2, spanMs: 2600, longestGapMs: 1400};
  assert.equal(shouldLowerQuality([slow]), false);
  assert.equal(shouldLowerQuality([slow, slow]), true);
  assert.equal(shouldLowerQuality([slow, fast]), false);
  assert.equal(shouldLowerQuality([fast, slow, slow]), true);
  assert.equal(shouldLowerQuality([slow, paused, paused]), false, "a hidden tab is not a slow device");
  assert.equal(shouldLowerQuality([crawling, crawling]), true, "a device at one frame per second still steps down");
  assert.equal(shouldLowerQuality(null), false);
});

test("neon colours: five free tubes, gold only once unlocked, and links carry the colour", async () => {
  const {neonColorId, neonLink: link, parseNeonLink: parse} = await import("../rotonde-viral.mjs");
  assert.deepEqual(Object.keys(NEON_COLORS), ["rose", "bleu", "blanc", "ambre", "vert", "or"]);
  assert.equal(neonColorId("BLEU"), "bleu");
  assert.equal(neonColorId("fuchsia"), "rose");
  assert.equal(neonColorId("__proto__"), "rose");
  assert.equal(neonColorId("or", false), "rose", "gold stays locked until the hunt is complete");
  assert.equal(neonColorId("or", true), "or");
  const now = Date.UTC(2026, 11, 23, 12);
  const blue = new URL(link("SALUT", {now, color: "bleu"}, HOME));
  assert.equal(blue.searchParams.get("c"), "bleu");
  assert.equal(parse(blue.search, now).color, "bleu");
  assert.equal(new URL(link("SALUT", {now}, HOME)).searchParams.has("c"), false);
  assert.equal(parse(link("SALUT", {now, color: "or"}, HOME).split("?")[1], now).color, "or");
  assert.equal(parse(`?msg=SALUT&fin=${now / 1000 + 60}&c=or`, now).color, "rose", "c=or alone does not unlock gold");
  assert.equal(parse(`?msg=SALUT&fin=${now / 1000 + 60}&c=<x>`, now).color, "rose");
  assert.equal(parse(`?msg=SALUT&fin=1&c=bleu`, now).color, "rose", "an expired link carries no colour");
});

test("the entrance walks up to the doors, which are open before the threshold, then light fills the screen", () => {
  let previous = entranceCamera(0);
  assert.equal(previous.z, ENTRANCE.startZ);
  assert.equal(previous.doors, 0);
  assert.equal(previous.flash, 0);
  assert.ok(Math.abs(previous.y - ROTONDE.eye) < 1e-9, "the walk starts at eye height on the forecourt");
  for (let i = 1; i <= 200; i++) {
    const cam = entranceCamera(i / 200);
    assert.ok(cam.z < previous.z, "the camera never stops or steps back");
    assert.ok(cam.y >= previous.y - 1e-9, "the camera never goes down");
    assert.ok(cam.doors >= previous.doors && cam.flash >= previous.flash);
    assert.equal(cam.x, 0);
    // Les vantaux s’ouvrent vers l’intérieur : grands ouverts avant d’arriver sur le seuil.
    if (cam.z < 2.2) assert.equal(cam.doors, 1, "doors must be open at z=" + cam.z.toFixed(2));
    // On ne traverse le plan des portes que dans la lumière.
    if (cam.z < 0.4) assert.ok(cam.flash > 0.7, "light is already filling the screen on the threshold");
    if (cam.z <= 0) assert.ok(cam.flash > 0.85, "the door plane is crossed in full light");
    previous = cam;
  }
  assert.ok(previous.z < 0, "the walk ends past the doors");
  assert.ok(Math.abs(previous.y - (ROTONDE.eye + ENTRANCE.podium)) < 1e-9);
  assert.equal(previous.flash, 1);
  // Écran tenu en hauteur : départ plus lointain, même arrivée.
  assert.equal(entranceCamera(0, 390 / 844).z, ENTRANCE.startZPortrait);
  assert.ok(Math.abs(entranceCamera(1, 390 / 844).z - ENTRANCE.endZ) < 1e-9);
  assert.equal(entranceCamera(0, 1280 / 800).z, ENTRANCE.startZ);
  assert.equal(entranceCamera(-3).z, ENTRANCE.startZ);
  assert.equal(entranceCamera("x").z, ENTRANCE.startZ);
  // Le parvis est loin de la salle : il ne se voit jamais depuis la rotonde.
  assert.ok(Math.hypot(ENTRANCE.x, ENTRANCE.z) > 200);
});

test("the entrance plays once per session, never on a direct link or with reduced motion", () => {
  assert.equal(shouldPlayEntrance({}), true);
  assert.equal(shouldPlayEntrance({seen: true}), false);
  assert.equal(shouldPlayEntrance({hasTarget: true}), false);
  assert.equal(shouldPlayEntrance({reducedMotion: true}), false);
  assert.equal(shouldPlayEntrance({search: "?entree=non"}), false);
  assert.equal(shouldPlayEntrance({search: "?entree=oui", seen: true}), true);
  assert.equal(shouldPlayEntrance({search: "?entree=oui", reducedMotion: true}), false, "reduced motion always wins");
  assert.equal(shouldPlayEntrance({search: "?entree=oui", hasTarget: true}), false);
  assert.equal(shouldPlayEntrance({search: "?entree=peut-etre", seen: true}), false);
});

test("hanging an image: it fades in, the frame flares then settles, and the picture is never distorted", () => {
  const start = hangState(0);
  assert.equal(start.opacity, 0);
  assert.equal(start.done, false);
  let previous = start;
  let peak = 0;
  for (let s = 0.02; s <= HANG_SECONDS + 0.5; s += 0.02) {
    const state = hangState(s);
    assert.ok(state.opacity >= previous.opacity - 1e-9 && state.opacity <= 1);
    assert.ok(state.scale > 0.9 && state.scale <= 1 + 1e-9);
    assert.ok(state.flare >= 0 && state.flare <= 1);
    peak = Math.max(peak, state.flare);
    previous = state;
  }
  assert.ok(peak > 0.95);
  assert.deepEqual(hangState(HANG_SECONDS), {opacity: 1, scale: 1, flare: 0, done: true});
  assert.equal(hangState(-4).opacity, 0);
  assert.equal(hangState("x").opacity, 0);
  for (const [iw, ih] of [[900, 1200], [1600, 900], [500, 500], [4000, 300]]) {
    const fit = containSize(iw, ih, 1.4, 1.8);
    assert.ok(fit.w <= 1.4 + 1e-9 && fit.h <= 1.8 + 1e-9);
    assert.ok(Math.abs(fit.w / fit.h - iw / ih) < 1e-9, "the image keeps its proportions");
    assert.ok(Math.abs(fit.w - 1.4) < 1e-9 || Math.abs(fit.h - 1.8) < 1e-9, "the image is as large as the frame allows");
  }
  assert.deepEqual(containSize(0, 0, 1.4, 1.8), {w: 1.4, h: 1.8});
  // Dans la vidéo, l’image apparaît quand la caméra s’arrête devant le cadre, et il reste le temps de la voir.
  assert.ok(CLIP_REVEAL_AT > 0.5 && CLIP_SECONDS * (1 - CLIP_REVEAL_AT) > 1.6);
});

test("zoom narrows the field, stays between 1 and the maximum, and never leaves the starting picture", () => {
  assert.equal(clampZoom(0.2), 1);
  assert.equal(clampZoom(99), ZOOM_MAX);
  assert.equal(clampZoom("x"), 1);
  assert.ok(ZOOM_TAP > 1.5 && ZOOM_TAP <= ZOOM_MAX);
  assert.ok(Math.abs(zoomFov(52, 1) - 52) < 1e-9);
  let previous = 52;
  const tanV = Math.tan(26 * Math.PI / 180);
  for (let z = 1.25; z <= ZOOM_MAX; z += 0.25) {
    const fov = zoomFov(52, z);
    assert.ok(fov < previous);
    previous = fov;
    const limit = zoomShiftLimit(52, 1.6, z);
    // Au bord du déplacement permis, le bord de la vue zoomée touche le bord de la vue de départ.
    assert.ok(Math.abs(limit.y + Math.tan(fov * Math.PI / 360) - tanV) < 1e-9);
    assert.ok(Math.abs(limit.x - limit.y * 1.6) < 1e-9, "the same rule holds sideways");
  }
  assert.deepEqual(zoomShiftLimit(52, 1.6, 1), {x: 0, y: 0});
});

test("a work is framed in the free part of the screen by shifting the lens, never by tilting the camera", () => {
  const tanV = Math.tan(31 * Math.PI / 180);
  const tanH = tanV * (390 / 844);
  // Une œuvre accrochée un mètre plus haut que l’œil, vue à quatre mètres.
  const rise = 1 / 4;
  // Sans cartel : l’œuvre est au centre de l’écran, et l’objectif s’est seulement levé vers elle.
  const plain = frameLens(rise, tanH, tanV);
  assert.deepEqual(plain, {x: 0, y: rise});
  assert.deepEqual(lensScreen(0, rise, plain, tanH, tanV), {x: 0.5, y: 0.5});
  // Avec un cartel en bas (téléphone) ou à droite (ordinateur) : l’œuvre tombe au milieu de la zone libre.
  for (const area of [{cx: 0.5, cy: 0.37}, {cx: 0.366, cy: 0.5}, {cx: 0.64, cy: 0.44}]) {
    const lens = frameLens(rise, tanH, tanV, area);
    const at = lensScreen(0, rise, lens, tanH, tanV);
    assert.ok(Math.abs(at.x - area.cx) < 1e-9 && Math.abs(at.y - area.cy) < 1e-9);
    // Le décalage ne dépend pas de la profondeur : un tableau reste un rectangle, ses bords restent parallèles.
    const top = lensScreen(0, rise + 0.2, lens, tanH, tanV);
    const side = lensScreen(0.2, rise, lens, tanH, tanV);
    assert.ok(Math.abs(top.x - at.x) < 1e-9, "a vertical edge stays vertical");
    assert.ok(Math.abs(side.y - at.y) < 1e-9, "a horizontal edge stays horizontal");
  }
});

test("the gyroscope turns a phone orientation into a look direction", () => {
  const rad = Math.PI / 180;
  const upright = devicePose(0, 90 * rad, 0, 0);
  assert.ok(Math.abs(upright.yaw) < 1e-9 && Math.abs(upright.pitch) < 1e-9, "a phone held upright looks straight ahead");
  const up = devicePose(0, 120 * rad, 0, 0);
  assert.ok(Math.abs(up.pitch - 30 * rad) < 1e-9, "tilting the top of the phone back looks up");
  assert.ok(devicePose(0, 60 * rad, 0, 0).pitch < 0);
  const left = devicePose(90 * rad, 90 * rad, 0, 0);
  assert.ok(Math.abs(left.yaw - 90 * rad) < 1e-9 && Math.abs(left.pitch) < 1e-9, "turning the body turns the view");
  for (const pose of [devicePose(1, 2, 3, 0), devicePose(0, 0, 0, Math.PI / 2), devicePose(6, -3, 1.5, -Math.PI / 2)]) {
    assert.ok(Number.isFinite(pose.yaw) && Number.isFinite(pose.pitch));
    assert.ok(Math.abs(pose.pitch) <= Math.PI / 2 + 1e-9);
  }
});

test("the three gestures are taught in order and an unknown gesture changes nothing", () => {
  assert.deepEqual(COACH_STEPS, ["look", "walk", "work"]);
  assert.equal(coachCurrent([]), "look");
  assert.equal(coachCurrent(null), "look");
  let done = coachAdvance([], "walk");
  assert.deepEqual(done, ["walk"]);
  assert.equal(coachCurrent(done), "look", "a gesture done early is kept, the missing one is still shown");
  done = coachAdvance(done, "pirouette");
  assert.deepEqual(done, ["walk"]);
  done = coachAdvance(done, "look");
  assert.equal(coachCurrent(done), "work");
  done = coachAdvance(done, "work");
  assert.equal(coachCurrent(done), null);
  assert.deepEqual(coachAdvance(done, "look"), ["look", "walk", "work"]);
});

test("French and English say the same things, and every text the rotunda asks for exists", () => {
  assert.deepEqual(LANGS, ["fr", "en"]);
  const keys = Object.keys(STRINGS.fr).sort();
  assert.deepEqual(Object.keys(STRINGS.en).sort(), keys);
  for (const lang of LANGS) {
    for (const [key, value] of Object.entries(STRINGS[lang])) {
      assert.equal(typeof value, "string");
      assert.ok(value.trim().length > 0, `${lang}:${key} is empty`);
      assert.doesNotMatch(value, /[<>]/, `${lang}:${key} must stay plain text`);
    }
  }
  // Mêmes variables dans les deux langues.
  const vars = text => (text.match(/\{\w+\}/g) || []).sort().join();
  for (const key of keys) assert.equal(vars(STRINGS.en[key]), vars(STRINGS.fr[key]), key);
  // Chaque clé écrite en toutes lettres dans le code existe.
  const used = new Set();
  for (const name of BROWSER_MODULES) {
    for (const match of read(name).matchAll(/\bt[x]?\("([a-zA-Z]+(?:\.[a-zA-Z]+)*)"/g)) used.add(match[1]);
  }
  assert.ok(used.size > 80);
  for (const key of used) assert.ok(Object.hasOwn(STRINGS.fr, key), "missing text: " + key);
  // Clés composées pendant la visite.
  const composed = [
    ...["artwork", "free", "sculpture", "neon", "plinth", "wall", "portal"].map(kind => `kind.${kind}`),
    ...GALLERY_FORMAT_IDS.flatMap(id => [`format.${id}`, `formatShort.${id}`]),
    ...SCULPTURES.map(item => `sculpture.${item.id}`),
    ...Object.keys(NEON_COLORS).map(id => `neon.color.${id}`),
    ...NEON_FONT_IDS.map(id => `neon.font.${id}`),
    ...COACH_STEPS.flatMap(step => [`coach.${step}`, `coach.${step}Desk`]),
    "coach.done", "sound.on", "sound.off", "phase.toDay", "phase.toNight", "veil.doors", "veil.room",
    "tour.autoOn", "tour.autoOff", "zoom.hint", "zoom.hintDesk", "hunt.gold", "hunt.goldOn", "share.video", "share.photo", "share.inAppVideo", "share.inAppPhoto", "caption.signed", "caption.saved", "reserve.titleSpecial", "reserve.title", "reserve.next1", "reserve.next2", "reserve.next3", "reserve.place", "reserve.tried", "name.cartelGuest", "name.cartelText", "name.doneGuest", "name.done", "name.refused", "name.empty", "action.more", "action.less",
    ...RESERVE_FORMATS.map(item => `reserve.format.${item.id}`), "reserve.errEmail", "reserve.errName", "reserve.errFormat",
    // La fiche d’une demande particulière : libellés choisis selon le mode, et ses exemples à toucher.
    ...SPECIAL_KINDS.map(item => `reserve.kind.${item.id}`), "reserve.project", "reserve.note", "reserve.errProject", "reserve.quote", "reserve.demo", "reserve.nextSpecial1", "reserve.nextSpecial3", "reserve.triedWall",
    // Les compositions des murs sur mesure, l’usage que chacune illustre, et ce que dit le cartel après un essai.
    ...GALLERY_BESPOKE.flatMap(item => [`gallery.bespoke.${item.kind}`, `gallery.use.${item.use}`]),
    "gallery.bespokeTried", "gallery.bespokeExample",
    // Le mur peint aux mots du visiteur : le bouton, le champ et la plaque suivent l’usage du mur.
    ...GALLERY_BESPOKE.flatMap(item => [`gallery.bespokeWrite.${item.use}`, `gallery.bespokeWord.${item.use}`, `gallery.useShort.${item.use}`, `short.write.${item.use}`]),
    // La phrase de projet que le mur écrit d’avance dans la demande.
    ...GALLERY_BESPOKE.map(item => `gallery.bespokeProject.${item.use}`),
    // Le tableau à deux prénoms : ses textes au pluriel.
    "name.cartelTextDuo", "name.cartelGuestDuo", "name.shareTextDuo", "name.shareText"
  ];
  for (const key of composed) assert.ok(Object.hasOwn(STRINGS.fr, key), "missing text: " + key);
  // Aucune clé morte : tout texte écrit sert. Les textes d’un module annexe ne sont tolérés
  // sans usage que tant que ce module n’est pas dans le dépôt.
  const pending = [];
  if (!exists("rotonde-reserve.js")) pending.push("reserve.");
  if (!exists("rotonde-socle.js")) pending.push("plinth.");
  if (!exists("rotonde-luciole.js")) pending.push("hunt.firefly");
  if (!exists("rotonde-ciel.js")) pending.push("help.sun");
  for (const key of keys) {
    assert.ok(used.has(key) || composed.includes(key) || pending.some(prefix => key.startsWith(prefix)), "unused text: " + key);
  }
});

test("the language follows the link, then the saved choice, then the browser", () => {
  assert.equal(resolveLang("?lang=en", "fr", ["fr-FR"]), "en");
  assert.equal(resolveLang("?lang=EN", "", []), "en");
  assert.equal(resolveLang("?lang=de", "en", ["fr-FR"]), "en", "an unknown language in the link is ignored");
  assert.equal(resolveLang("", "", ["en-US", "fr"]), "en");
  assert.equal(resolveLang("", "", ["fr-FR", "en"]), "fr");
  assert.equal(resolveLang("", "", ["de-DE"]), "fr");
  assert.equal(resolveLang("", "", "en-GB"), "en");
  assert.equal(resolveLang(), "fr");
  const t = makeT("en");
  assert.equal(t("kind.count", {kind: "Work", n: 2, total: 12}), makeT("en")("kind.count", {kind: "Work", n: 2, total: 12}));
  assert.match(t("kind.count", {kind: "Work", n: 2, total: 12}), /Work/);
  assert.match(t("kind.count", {kind: "Work", n: 2, total: 12}), /2/);
  assert.equal(t("cle.absente"), "cle.absente", "a missing key shows itself and breaks nothing");
  assert.equal(makeT("klingon")("title.name"), STRINGS.fr["title.name"]);
  assert.equal(makeT("fr")("hunt.found", {n: "<b>", total: 5}).includes("<b>"), true, "values are inserted as text; the page writes them with textContent");
  const link = new URL(langLink("en", HOME));
  assert.equal(link.searchParams.get("lang"), "en");
  assert.equal(link.searchParams.get("scene"), "rotonde");
  assert.equal(new URL(langLink("xx", HOME)).searchParams.get("lang"), "fr");
});

test("every pictogram the rotunda draws exists and is plain line art", () => {
  assert.deepEqual(ICON_NAMES, Object.keys(ICONS));
  const used = new Set();
  for (const name of BROWSER_MODULES) {
    for (const match of read(name).matchAll(/\bicon(?:Markup|Node)\("([a-z]+)"/g)) used.add(match[1]);
  }
  assert.ok(used.size >= 15);
  for (const name of used) assert.ok(Object.hasOwn(ICONS, name), "missing pictogram: " + name);
  for (const name of ICON_NAMES) {
    const markup = iconMarkup(name);
    assert.match(markup, /^<svg class="rotonde-icon" viewBox="0 0 24 24" aria-hidden="true"/);
    assert.doesNotMatch(markup, /script|href|on[a-z]+=|url\(|javascript:/i, name);
    for (const [tag] of ICONS[name]) assert.ok(["path", "circle", "ellipse", "rect", "line"].includes(tag), name + " uses " + tag);
  }
  assert.equal(iconMarkup("inconnu"), "");
  assert.equal(iconMarkup("__proto__"), "");
});

test("the rotunda only loads files of the museum: no other host appears in its code", () => {
  for (const name of [...BROWSER_MODULES, ...PURE_MODULES]) {
    const hosts = (read(name).match(/https?:\/\/[^\s"'`)]+/g) || []).filter(url => !url.startsWith("http://www.w3.org/2000/svg"));
    assert.deepEqual(hosts, [], name + " must not name another host");
    assert.doesNotMatch(read(name), /["'`]\/\/[a-z0-9.-]+\.[a-z]{2,}\//i, name + " must not use a protocol-relative address");
  }
});

test("the season follows the calendar and what falls through the oculus can be forced", () => {
  assert.deepEqual(SEASONS, ["hiver", "printemps", "ete", "automne"]);
  const expected = ["hiver", "hiver", "printemps", "printemps", "printemps", "ete", "ete", "ete", "automne", "automne", "automne", "hiver"];
  expected.forEach((season, month) => assert.equal(seasonForDate(new Date(2026, month, 15)), season));
  assert.equal(resolveSeason("?saison=ete", new Date(2026, 11, 24)), "ete");
  assert.equal(resolveSeason("?saison=Été", new Date(2026, 11, 24)), "ete");
  assert.equal(resolveSeason("?saison=mousson", new Date(2026, 11, 24)), "hiver");
  assert.equal(resolveSeason("", new Date(2026, 3, 2)), "printemps");
});

test("the oculus ray follows the visitor clock and always lands inside the room", () => {
  const deg = 180 / Math.PI;
  assert.equal(resolveClock("?soleil=14h30", new Date(2026, 0, 1, 3)), 14.5);
  assert.equal(resolveClock("?soleil=9:15", new Date(2026, 0, 1, 3)), 9.25);
  assert.equal(resolveClock("?soleil=7", new Date(2026, 0, 1, 3)), 7);
  assert.equal(resolveClock("?soleil=25h", new Date(2026, 0, 1, 3, 30)), 3.5, "an impossible hour is ignored");
  assert.equal(resolveClock("?soleil=<x>", new Date(2026, 0, 1, 3, 30)), 3.5);
  // À midi le soleil est au sud, au plus haut : le rayon tombe au sol, côté nord, devant le visiteur qui entre.
  const noon = clockSun(12);
  assert.ok(Math.abs(noon.azimuth * deg - 180) < 1e-9 && Math.abs(noon.elevation - SUN_HIGH) < 1e-9);
  const noonLanding = beamLanding(sunVector(noon));
  assert.equal(noonLanding.onFloor, true);
  assert.ok(noonLanding.z < -4 && Math.abs(noonLanding.x) < 1e-9);
  // Le matin il est à l’est : le rayon se pose à l’ouest, sur le mur. Le soir, l’inverse.
  const morning = beamLanding(sunVector(clockSun(8)));
  const evening = beamLanding(sunVector(clockSun(16)));
  assert.ok(morning.x < -3 && evening.x > 3);
  assert.equal(morning.onFloor, false);
  assert.ok(Math.abs(morning.x + evening.x) < 1e-9 && Math.abs(morning.y - evening.y) < 1e-9, "morning and evening mirror each other");
  // La lune suit la même course, douze heures plus tard.
  assert.deepEqual(clockSun(0, true), clockSun(12));
  const reach = octagonApothem(undefined, 0);
  let previous = null;
  for (const night of [false, true]) {
    for (let h = 0; h <= 24; h += 0.05) {
      const sun = clockSun(h, night);
      assert.ok(sun.elevation >= SUN_LOW - 1e-9 && sun.elevation <= SUN_HIGH + 1e-9);
      const vector = sunVector(sun);
      assert.ok(Math.abs(Math.hypot(vector.x, vector.y, vector.z) - 1) < 1e-9);
      const landing = beamLanding(vector);
      assert.ok(Math.hypot(landing.x, landing.z) < reach, "the ray stays inside the walls");
      assert.ok(landing.y >= 0 && landing.y < 6, "the ray lands on the floor or on the wall, below the vault");
      assert.equal(landing.onFloor, landing.y === 0);
      // Le rayon glisse : trois minutes ne le déplacent jamais de plus d’un pas.
      if (previous && !night) assert.ok(Math.hypot(landing.x - previous.x, landing.y - previous.y, landing.z - previous.z) < 0.6, "jump at " + h.toFixed(2));
      previous = night ? null : landing;
    }
    previous = null;
  }
  assert.deepEqual(beamLanding({x: 0, y: 1, z: 0}), {x: 0, y: 0, z: 0, onFloor: true});
});

test("meteors cross the visible sky, a few are fireballs, and nights get more of them", () => {
  let big = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const path = meteorPath(seed);
    assert.deepEqual(path, meteorPath(seed), "a seed always gives the same meteor");
    for (const end of [path.from, path.to]) assert.ok(Math.abs(end.u) <= METEOR_FIELD && Math.abs(end.v) <= METEOR_FIELD);
    assert.ok(Math.hypot(path.to.u - path.from.u, path.to.v - path.from.v) > 0.02);
    assert.ok(path.seconds >= 0.6 && path.seconds <= 2.3);
    assert.ok(path.glow > 0.5 && path.glow <= 1);
    if (path.big) big++;
    assert.ok(meteorWait(seed, true) < meteorWait(seed, false));
    assert.ok(meteorWait(seed, true) >= 3.5 && meteorWait(seed, false) <= 20);
  }
  assert.ok(big > 20 && big < 110, "about one meteor in seven is a fireball");
});

test("the ringed planet fills the oculus seen from the entrance and rises beside the pediment outside", () => {
  const room = planetDirection("salle");
  assert.ok(Math.abs(Math.hypot(room.x, room.y, room.z) - 1) < 1e-9);
  // Depuis l’entrée, la planète est dans l’axe du centre de l’oculus.
  const start = startPose();
  const toOculus = {x: -start.x, y: 11.4 - ROTONDE.eye, z: -start.z};
  const length = Math.hypot(toOculus.x, toOculus.y, toOculus.z);
  assert.ok(Math.abs(room.x - toOculus.x / length) < 1e-6 && Math.abs(room.y - toOculus.y / length) < 1e-6);
  for (const aspect of [1.6, 390 / 844]) {
    const outside = planetDirection("parvis", aspect);
    assert.ok(Math.abs(Math.hypot(outside.x, outside.y, outside.z) - 1) < 1e-9);
    assert.ok(outside.z < 0 && outside.y > 0.4, "the planet stands ahead of the visitor, above the horizon");
  }
  assert.ok(planetDirection("parvis", 0.46).y > planetDirection("parvis", 1.6).y, "on a tall screen it stands higher, above the pediment");
  assert.ok(PLANET.ringInner > 1.1 && PLANET.ringOuter > PLANET.ringInner + 0.6);
  assert.ok(PLANET.forecourtRadius > PLANET.roomRadius);
});

test("the in-room pre-booking says exactly what the home page says, and sends nothing", () => {
  const landing = read("prereservation.js");
  const home = read("index.html");
  // Mêmes formats que l’accueil, dans le même ordre.
  const options = [...home.slice(home.indexOf('id="prereserveFormat"')).split("</select>")[0].matchAll(/<option>([^<]+)<\/option>/g)].map(match => match[1]);
  assert.deepEqual(RESERVE_FORMATS.map(item => item.label), options);
  assert.deepEqual(RESERVE_FORMATS.map(item => STRINGS.fr[`reserve.format.${item.id}`]), options);
  assert.ok(landing.includes(RESERVE_MAILTO) && home.includes(`data-mailto="${RESERVE_MAILTO}"`));
  const request = reservationRequest({email: " lea@example.org ", name: "Léa\nAtelier", format: "frame", note: "https://example.org/oeuvre", tried: "Votre création · N° 01"});
  assert.equal(request.name, "Léa Atelier", "one line per field");
  assert.equal(reservationError(request), "");
  const text = reservationSummary(request);
  const lines = text.split("\n");
  // Chaque ligne fixe du résumé existe à l’identique dans le script de l’accueil.
  for (const fixed of ["Pré-réservation — The Unreal Museum", "E-mail : ", "Nom ou marque : ", "Format souhaité : ", "Note / lien : ", "Demande préparée sur la page, en attendant l’ouverture du paiement direct. Aucun paiement n’a été prélevé."]) {
    assert.ok(landing.includes(fixed), "the home page no longer says: " + fixed);
    assert.ok(lines.some(line => line.startsWith(fixed)), "the room no longer says: " + fixed);
  }
  assert.equal(lines[3], "Format souhaité : Cadre mural fondateur");
  assert.equal(lines[5], "Essai fait dans la Rotonde : Votre création · N° 01.");
  assert.equal(reservationSummary({...request, tried: ""}).split("\n").length, lines.length - 1);
  const mailto = reservationMailto(text);
  assert.ok(mailto.startsWith(`mailto:${RESERVE_MAILTO}?subject=`));
  assert.equal(decodeURIComponent(mailto.split("&body=")[1]), text);
  assert.ok(landing.includes(decodeURIComponent(mailto.split("subject=")[1].split("&")[0])), "same subject as the home page");
  // Erreurs. Seule différence voulue avec l’accueil : ici l’e-mail est facultatif.
  // Le nom d’abord ; l’e-mail est facultatif (la demande part de la messagerie du visiteur) mais lisible s’il est donné.
  assert.equal(reservationError(reservationRequest({})), "reserve.errName");
  assert.equal(reservationError(reservationRequest({email: "a@x.fr"})), "reserve.errName");
  assert.equal(reservationError(reservationRequest({name: "A", email: "@x"})), "reserve.errEmail");
  assert.equal(reservationError(reservationRequest({name: "A", email: "a b@x.fr"})), "reserve.errEmail");
  assert.equal(reservationError(reservationRequest({name: "A", format: "gratuit"})), "reserve.errFormat");
  assert.equal(reservationError(reservationRequest({name: "A", format: "frame"})), "");
  assert.ok(reservationSummary(reservationRequest({name: "A", format: "frame"})).includes("E-mail : —"));
  assert.equal(reservationRequest({note: "x".repeat(900)}).note.length, 500);
  assert.equal(reservationFormatFor("free"), "frame");
  assert.equal(reservationFormatFor("neon"), "neon");
  assert.equal(reservationFormatFor("plinth"), "");
  // La fiche reste une démonstration : elle le dit, et son module ne peut rien envoyer.
  assert.match(STRINGS.fr["reserve.demo"], /VERSION DÉMONSTRATION/);
  assert.match(STRINGS.fr["reserve.footTo"], /Rien n’est transmis à un serveur/);
  assert.match(STRINGS.en["reserve.footTo"], /Nothing is sent to a server/);
  const sheet = read("rotonde-reserve.js");
  assert.doesNotMatch(sheet, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|\.submit\(|action\s*=|method\s*=/);
  assert.match(sheet, /t\("reserve\.demo"\)/);
});

test("a visitor 3D model is checked before it enters the room and can fetch nothing", () => {
  assert.equal(modelKind("Statue.GLB", 1024), "glb");
  assert.equal(modelKind("buste.stl", 5 * 1024 * 1024), "stl");
  assert.equal(modelKind("scene.gltf", 1024), "", "a .gltf would need side files");
  assert.equal(modelKind("virus.glb.exe", 1024), "");
  assert.equal(modelKind("lourd.glb", MODEL_MAX_BYTES + 1), "");
  assert.equal(modelKind("vide.glb", 0), "");
  assert.equal(MODEL_MAX_TRIANGLES, 400000);
  for (const url of ["https://example.org/t.png", "//example.org/t.png", "texture.png", "../secret.bin", "javascript:alert(1)", "", null]) {
    assert.equal(modelUrl(url), MODEL_BLOCKED_URL, "blocked: " + url);
  }
  assert.equal(modelUrl("blob:https://gbostudio.fr/1234"), "blob:https://gbostudio.fr/1234");
  assert.equal(modelUrl("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");
  // Le modèle tient sur le socle, quel que soit son format.
  for (const size of [{x: 1, y: 10, z: 1}, {x: 30, y: 2, z: 4}, {x: 0.01, y: 0.02, z: 0.015}]) {
    const scale = modelScale(size);
    assert.ok(size.y * scale <= 0.95 + 1e-9 && Math.max(size.x, size.z) * scale <= 0.74 + 1e-9);
    assert.ok(Math.abs(size.y * scale - 0.95) < 1e-9 || Math.abs(Math.max(size.x, size.z) * scale - 0.74) < 1e-9);
  }
  assert.equal(modelScale({x: 0, y: 0, z: 0}), 1);
  const loader = read("rotonde-socle.js");
  assert.match(loader, /manager\.setURLModifier\(modelUrl\)/);
  assert.match(loader, /node\.isLight \|\| node\.isCamera/);
  assert.doesNotMatch(loader, /DRACOLoader|KTX2Loader/, "no decoder is fetched from another host");
  // Le socle libre est un obstacle, loin des autres et hors de l’axe des œuvres.
  assert.equal(insideWalkable(FREE_PLINTH.x, FREE_PLINTH.z), false);
  assert.ok(plinthObstacles().some(item => item.x === FREE_PLINTH.x && item.z === FREE_PLINTH.z));
  for (const item of SCULPTURES) assert.ok(Math.hypot(item.x - FREE_PLINTH.x, item.z - FREE_PLINTH.z) > 2.5);
  assert.ok(Math.hypot(FREE_PLINTH.x, FREE_PLINTH.z) > ROTONDE.benchRadius + 1.5);
});

test("each surface of the room reads its own part of the precomputed light, the way the bake wrote it", () => {
  const px = uv => ({x: uv.u * ATLAS.size, y: (1 - uv.v) * ATLAS.size});
  const within = (uv, rect) => {
    const p = px(uv);
    return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
  };
  // Les trois zones tiennent dans l’atlas et ne se recouvrent pas.
  const rects = [ATLAS.floor, ATLAS.dome, ATLAS.walls];
  for (const rect of rects) assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= ATLAS.size && rect.y + rect.h <= ATLAS.size);
  for (let a = 0; a < rects.length; a++) {
    for (let b = a + 1; b < rects.length; b++) {
      const apart = rects[a].x + rects[a].w <= rects[b].x || rects[b].x + rects[b].w <= rects[a].x || rects[a].y + rects[a].h <= rects[b].y || rects[b].y + rects[b].h <= rects[a].y;
      assert.ok(apart, "two areas of the atlas overlap");
    }
  }
  // Sol : vue de dessus, x vers la droite, z vers le bas ; toute la salle y tient.
  const centre = px(floorUv(0, 0));
  assert.ok(Math.abs(centre.x - 512) < 1e-6 && Math.abs(centre.y - 512) < 1e-6);
  assert.ok(px(floorUv(3, 0)).x > centre.x && px(floorUv(0, 3)).y > centre.y);
  assert.ok(FLOOR_SPAN / 2 > ROTONDE.radius);
  for (const [x, z] of [[-9, -9], [9, 9], [-40, 40]]) assert.ok(within(floorUv(x, z), ATLAS.floor), "the floor never reads outside its area");
  // Voûte : vue de dessous, x vers la droite, z vers le haut de l’image.
  const top = px(domeUv(0, 0));
  assert.ok(Math.abs(top.x - 1536) < 1e-6 && Math.abs(top.y - 512) < 1e-6);
  assert.ok(px(domeUv(3, 0)).x > top.x && px(domeUv(0, 3)).y < top.y);
  assert.ok(DOME_SPAN / 2 > 8.7);
  // Murs : une case par pan, vue de face ; la droite du visiteur à droite, le haut en haut.
  const cell = ATLAS.walls.w / ROTONDE.sides;
  for (let index = 0; index < ROTONDE.sides; index++) {
    const pose = wallPose(index);
    assert.equal(wallIndex(pose.x, pose.z), index);
    const mid = px(wallUv(pose.x, WALL_TOP / 2, pose.z, index));
    assert.ok(Math.abs(mid.x - (ATLAS.walls.x + (index + 0.5) * cell)) < 1e-6);
    assert.ok(Math.abs(mid.y - (ATLAS.walls.y + ATLAS.walls.h / 2)) < 1e-6);
    // Droite du visiteur qui regarde le mur : regard = -normale, droite = (-regard.z, regard.x).
    const right = {x: pose.nz, z: -pose.nx};
    assert.ok(px(wallUv(pose.x + right.x, 2, pose.z + right.z, index)).x > mid.x, "wall " + index + " is mirrored");
    assert.ok(px(wallUv(pose.x, 6, pose.z, index)).y < px(wallUv(pose.x, 1, pose.z, index)).y);
    // Même très au-delà du pan, on ne lit jamais la case voisine.
    for (const side of [-9, 9]) {
      const p = px(wallUv(pose.x + right.x * side, 3, pose.z + right.z * side, index));
      assert.ok(p.x >= ATLAS.walls.x + index * cell && p.x <= ATLAS.walls.x + (index + 1) * cell);
    }
  }
  // Pixels carrés sur les murs : la largeur couverte suit la forme de la case.
  assert.ok(Math.abs(WALL_SPAN / WALL_TOP - cell / ATLAS.walls.h) < 1e-9);
  assert.ok(WALL_SPAN > 6.7, "a whole wall, cornice included, fits in its cell");
});

test("the computed light only shades and adds: open surfaces keep their look, lamps take over at night", () => {
  for (const surface of ["floor", "walls", "dome"]) {
    // À découvert, la surface garde exactement son éclat d’avant.
    assert.ok(Math.abs(bakeShade(BAKE.open[surface], surface) - 1) < 1e-9);
    // À l’ombre elle s’assombrit nettement, sans jamais s’éteindre ni passer sous zéro.
    assert.ok(bakeShade(0, surface) >= 0.05 && bakeShade(0, surface) <= 0.6, surface);
    // Mieux exposée que la moyenne, elle ne gagne qu’un peu : jamais de surbrillance.
    assert.ok(bakeShade(1, surface) > 1 && bakeShade(1, surface) <= BAKE.ceiling + 1e-9);
    let last = -1;
    for (let value = 0; value <= 1.0001; value += 0.05) {
      const shade = bakeShade(value, surface);
      assert.ok(shade >= last - 1e-12, "more light in the map never means a darker surface");
      last = shade;
    }
    assert.ok(BAKE.open[surface] > 0.3 && BAKE.open[surface] < BAKE.white);
  }
  assert.equal(bakeShade(0.2, "elsewhere"), 1, "a surface without a map is left alone");
  assert.equal(bakeShade("x", "floor"), bakeShade(0, "floor"));
  // Lampes : discrètes le jour, elles font la salle la nuit.
  assert.ok(bakeLamps(0) > 0);
  assert.ok(bakeLamps(1) > bakeLamps(0) * 2.5);
  assert.ok(bakeLamps(0.5) > bakeLamps(0) && bakeLamps(0.5) < bakeLamps(1));
  assert.equal(bakeLamps("x"), bakeLamps(0));
  assert.equal(bakeLamps(7), bakeLamps(1));
  assert.ok(Math.abs(bakeLamps(1) * BAKE.white - BAKE.lampPeak) < 1e-9);
  // Le script de précalcul lit ce que la page écrit.
  const spec = lightmapSpec();
  const script = read("blender/bake_rotonde.py");
  const asked = new Set([...script.matchAll(/spec\["([a-zA-Z]+)"\]/g)].map(match => match[1]));
  assert.ok(asked.size >= 8);
  for (const key of asked) assert.ok(Object.hasOwn(spec, key), "the bake script asks for " + key);
  // (26 décembre 2026 : six œuvres et deux places libres — toujours huit cadres, un par mur.)
  assert.equal(spec.hung.length, ARTWORKS.length + 2);
  assert.equal(spec.plinths.length, SCULPTURES.length + 1);
  assert.equal(spec.walls.length, ROTONDE.sides);
  // Le soleil reste en temps réel : le précalcul ne l’embarque pas.
  assert.doesNotMatch(script, /"SUN"/);
});

test("the light maps are delivered in both sizes, stay light, and can be switched off to compare", () => {
  const page = read("rotonde-reel.js");
  assert.match(page, /get\("lumiere"\) === "non"/);
  assert.match(page, /\.\/assets\/rotonde\/lumiere-\$\{name\}-\$\{suffix\}\.webp/);
  assert.match(page, /lights_fragment_maps/);
  // Si le moteur 3D change de forme, ou si une carte manque, la salle garde son rendu d’avant.
  assert.match(page, /rotondeLumiere = "absente"/);
  let total = 0;
  for (const name of ["ciel", "lampes"]) {
    for (const size of ["1k", "2k"]) {
      const file = new URL(`../assets/rotonde/lumiere-${name}-${size}.webp`, import.meta.url);
      assert.ok(existsSync(file), `lumiere-${name}-${size}.webp is delivered`);
      const bytes = statSync(file).size;
      assert.ok(bytes > 4000 && bytes < 400 * 1024, `lumiere-${name}-${size}.webp weighs ${bytes} bytes`);
      if (size === "1k") total += bytes;
    }
  }
  assert.ok(total < 200 * 1024, "a phone downloads less than 200 KB of light maps");
  assert.match(read("assets/rotonde/README.md"), /bake_rotonde\.py/);
});

/* ---------- Lot « salle » : anneau, néon, polices, filtre, cadres, murs, fin de visite ---------- */

test("the portal faces the entrance, stands on its steps, and the neon hangs under its keystone", async () => {
  const front = ringFront();
  assert.ok(Math.abs(Math.hypot(front.x, front.z) - 1) < 1e-9);
  const start = startPose();
  const toStart = Math.hypot(start.x, start.z);
  assert.ok((front.x * start.x + front.z * start.z) / toStart > 0.99, "the portal looks at the visitor who walks in");
  assert.ok(RING.inner < RING.outer && RING.depth > 0.3 && RING.blocks % 4 === 0);
  // Il sort de son emmarchement : deux marches, et une ouverture où l’on passe debout.
  const {top, radius, stepRadius} = RING.platform;
  assert.equal(stepRadius, ROTONDE.benchRadius);
  assert.ok(top > 0.2 && top <= 0.36, "two shallow steps");
  assert.ok(RING.outer < radius && radius < stepRadius, "the ring stands on the upper step");
  assert.ok(RING.y - RING.outer < 0, "the ring is sunk in its steps");
  const sill = Math.sqrt(RING.inner ** 2 - (RING.y - top) ** 2);
  assert.ok(sill >= 0.75, "the threshold is wide enough to walk through: " + sill.toFixed(2));
  assert.ok(RING.y + RING.inner - top >= ROTONDE.eye + 0.9, "there is headroom under the keystone");
  assert.equal(NEON_SIGN.id, "neon");
  // On passe sous le néon : même sur deux lignes, il reste au-dessus du regard de qui est sur les marches.
  for (const id of NEON_FONT_IDS) {
    const file = neonFontFile(id);
    if (!file) continue;
    const font = (await import("../" + file.slice(2))).default;
    for (const text of ["Rotonde", "Bienvenue à tous", "Le musée de Guillaume", "Bonne année à tous ♥ 2027", "MMMMMMMMMMMMMMMMMMMMMMMM"]) {
      const layout = neonLayout(font, text, {maxWidth: NEON_SIGN.width, maxCap: NEON_SIGN.cap, minCap: NEON_SIGN.minCap});
      assert.ok(NEON_SIGN.y + layout.bottom > top + ROTONDE.eye + 0.1, `${id}: « ${text} » hangs above the visitor: ${(NEON_SIGN.y + layout.bottom).toFixed(2)}`);
      assert.ok(NEON_SIGN.y + layout.top < RING.y + RING.inner - 0.04, `${id}: « ${text} » stays under the keystone: ${(NEON_SIGN.y + layout.top).toFixed(2)}`);
      // Même le coin le plus haut du texte reste dans l’ouverture, sans toucher la pierre.
      const corner = Math.hypot(layout.width / 2, NEON_SIGN.y + layout.top - RING.y);
      assert.ok(corner < RING.inner - 0.02, `${id}: « ${text} » stays clear of the stone: ${(RING.inner - corner).toFixed(3)}`);
    }
  }
  // La personne qui lit le néon a de la place pour reculer, et le chemin est libre.
  for (const stand of [PASSAGE.gate, NEON_SIGN.stand]) assert.ok(insideWalkable(front.x * stand, front.z * stand), "standing " + stand + " m in front of the portal");
  assert.ok(!insideWalkable(0, 0) && !insideWalkable(front.x * 2.4, front.z * 2.4), "nobody walks onto the steps: the crossing is led");
  assert.ok(!plinthObstacles().slice(1).some(item => Math.hypot(item.x - front.x * PASSAGE.gate, item.z - front.z * PASSAGE.gate) < item.r + ROTONDE.visitorRadius));
  // Le néon clôt le tour.
  assert.equal(tourOrder().at(-1), "neon");
  const engine = read("rotonde-pilote.js");
  assert.doesNotMatch(engine, /TorusGeometry\(1\.02/, "the smooth torus is gone");
  assert.match(read("rotonde-anneau.js"), /rotonde-ring-stones/);
  assert.match(read("rotonde-anneau.js"), /rotonde-ring-veil/);
});

test("neon text is one clean line: letters, accents, a heart, nothing to interpret", () => {
  assert.equal(neonChars("  Hé—llo ❤️ <b>x</b> œuvre’s\n2026 "), "Hé-llo ♥ bx/b oeuvre's 2");
  assert.equal(neonChars("x".repeat(60)).length, 24);
  assert.equal(neonChars("a\u0000b\u202ec"), "abc");
  assert.equal(neonChars("été ★ ÇA"), "été ★ ÇA");
  assert.equal(neonChars(null), "");
  assert.equal(rotondeNeonText("  Salut   toi  "), "Salut toi");
  assert.deepEqual(neonLines("Rotonde"), ["Rotonde"]);
  assert.deepEqual(neonLines("Bonne année à tous"), ["Bonne année", "à tous"]);
  assert.deepEqual(neonLines("Anticonstitutionnellement"), ["Anticonstitutionnellement"], "a single long word is never cut");
  assert.deepEqual(neonLines(""), []);
});

test("every neon style is delivered with its strokes, its accents and its licence", async () => {
  assert.equal(NEON_FONT_IDS.length, 11);
  assert.equal(new Set(NEON_FONT_IDS).size, 11);
  assert.ok(NEON_FONT_IDS.includes(NEON_DEFAULT_FONT));
  assert.equal(neonFontId("FUTUR "), "futur");
  assert.equal(neonFontId("../../x"), NEON_DEFAULT_FONT);
  assert.equal(neonFontId(null), NEON_DEFAULT_FONT);
  assert.equal(neonFontFile("contour"), "");
  const credits = read("assets/fonts/neon/CREDITS.md");
  assert.match(read("assets/fonts/neon/OFL.txt"), /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(credits, /Dr\.\s+A\. V\. Hershey/, "the Hershey acknowledgement travels with the data");
  const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789éèêëàâçîïôùûüÉÈÀÇ!?&'.,-"];
  let total = 0;
  for (const id of NEON_FONT_IDS.filter(name => name !== "contour")) {
    const file = neonFontFile(id);
    assert.match(file, /^\.\/assets\/fonts\/neon\/[a-z]+\.mjs$/);
    assert.ok(exists(file.slice(2)), file);
    assert.match(credits, new RegExp("\\| " + id + " \\|"), id + " is credited");
    const bytes = statSync(new URL("../" + file.slice(2), import.meta.url)).size;
    assert.ok(bytes < 64 * 1024, id + " weighs " + bytes);
    total += bytes;
    const font = (await import("../" + file.slice(2))).default;
    assert.equal(font.id, id);
    assert.ok(font.cap > 400 && font.cap < 900);
    for (const ch of letters) {
      const glyph = neonGlyph(font, ch);
      assert.ok(glyph && glyph[0] > 0 && glyph.length >= 2, id + " draws " + ch);
      for (const stroke of glyph.slice(1)) {
        assert.ok(stroke.length >= 4 && stroke.length % 2 === 0);
        assert.ok(stroke.every(Number.isInteger));
      }
    }
    // Un mot court s’étale, un texte long tient dans la largeur, sur deux lignes au besoin.
    const short = neonLayout(font, "Oui", {maxWidth: 2.05, maxCap: 0.4});
    assert.ok(Math.abs(short.cap - 0.4) < 1e-9 && short.width <= 2.05);
    const long = neonLayout(font, "Bonne année à tous ♥ 2027", {maxWidth: 2.05, maxCap: 0.4});
    assert.equal(long.lines, 2);
    assert.ok(long.width <= 2.05 + 1e-9 && long.cap >= 0.09);
    assert.ok(long.top > long.bottom);
    for (const stroke of long.strokes) for (const point of stroke) assert.ok(Number.isFinite(point[0]) && Number.isFinite(point[1]) && Math.abs(point[0]) <= 1.1 && Math.abs(point[1]) <= 0.6, id + " stays inside the ring");
    assert.equal(neonLayout(font, "", {}).strokes.length, 0);
  }
  assert.ok(total < 320 * 1024, "ten styles weigh " + total);
  // Seul le style par défaut voyage avec la page ; les autres attendent d’être choisis.
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /import signatureFont from "\.\/assets\/fonts\/neon\/signature\.mjs\?v=/);
  assert.doesNotMatch(engine, /^import .*dream-orphans/m, "the outline font no longer loads with the page");
  assert.doesNotMatch(read("rotonde-viral.mjs"), /neon-share\.mjs/);
  // Le style « contour » se déduit de la police CC0 du musée : des boucles fermées.
  const {CC0_FONT} = await import("../assets/fonts/dream-orphans.js");
  const outline = outlineFont(CC0_FONT);
  assert.equal(outline.id, "contour");
  for (const stroke of outline.glyphs.O.slice(1)) assert.deepEqual(stroke.slice(0, 2), stroke.slice(-2));
  assert.ok(neonLayout(outline, "Rotonde", {maxWidth: 2.05}).strokes.length >= 8);
  // Les angles s’arrondissent sans déplacer les bouts du tube.
  const bent = roundCorners([[0, 0], [1, 0], [1, 1]], 0.2, 3);
  assert.deepEqual(bent[0], [0, 0]);
  assert.deepEqual(bent.at(-1), [1, 1]);
  assert.ok(bent.length > 3 && bent.every(point => point[0] <= 1 + 1e-9 && point[1] >= -1e-9));
});

test("the word filter stops insults, hate, threats and adverts, and leaves ordinary words alone", () => {
  const fine = ["Rotonde", "Été 2026", "Je t'aime à mort", "Concert contemporain", "J'habite ici", "Salopette bleue", "Niger", "En retard",
    "Scunthorpe", "English items", "Fromage râpé", "Un baiser", "Moby Dick", "Gogol", "La pédale", "@guillaume", "Vive la mariée",
    "Class of 2026", "L'analyse", "Assassin's Creed", "Sussex", "Cocktail", "Pussycat", "Vendée ♥", "Bonne année à tous", "", "   "];
  for (const text of fine) assert.ok(isCleanText(text), "refused by mistake: " + text);
  const rude = ["connard", "CONNARD", "c0nnard", "coooonnard", "c o n n a r d", "t'es con", "sale arabe", "Fils de pute", "fils-de-pute",
    "filsdepute", "FUCK", "f.u.c.k", "fuuuuck", "motherfucker", "bitches", "enculés", "saloperie", "ta gueule", "nique ta mère",
    "va te faire foutre", "heil hitler", "putain", "merde", "kill yourself", "p.u.t.e", "PD", "tue-toi", "sh1t", "b1tch"];
  for (const text of rude) assert.deepEqual(textVerdict(text), {ok: false, reason: "mots"}, "let through: " + text);
  for (const text of ["www.site.com", "mon-site.fr", "a@b.fr", "06 12 34 56 78", "https://x.io/y", "+33 6 12 34 56 78"]) {
    assert.deepEqual(textVerdict(text), {ok: false, reason: "lien"}, text);
  }
  assert.equal(plainText("Été À C0N"), "ete a con");
  // Un néon injurieux ne s’allume pas, ni tapé sur place, ni reçu par lien, et ne part jamais dans un lien.
  assert.equal(neonAllowed("Bravo"), true);
  assert.equal(neonAllowed("connard"), false);
  const fin = Math.floor(Date.now() / 1000) + 600;
  assert.equal(parseNeonLink("?msg=connard&fin=" + fin).state, "eteint");
  assert.equal(parseNeonLink("?msg=Bravo&p=futur&fin=" + fin).font, "futur");
  assert.equal(parseNeonLink("?msg=Bravo&p=%3Cscript%3E&fin=" + fin).font, NEON_DEFAULT_FONT);
  const sent = new URL(neonLink("sale connard", {font: "gothique"}, "https://example.test/the-unreal-museum/"));
  assert.equal(sent.searchParams.get("msg"), NEON_SIGN.text);
  assert.equal(sent.searchParams.get("p"), "gothique");
  assert.equal(new URL(neonLink("Bravo", {}, "https://example.test/the-unreal-museum/")).searchParams.has("p"), false);
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /neonAllowed\(typed\)/);
  assert.match(engine, /captionOf\(captionTitle\.value, captionText\.value\)/);
});

test("a visitor can title and describe their image: cleaned, bounded, refused when rude", () => {
  assert.deepEqual(captionOf("  Mon   chien ", "Sur la plage"), {title: "Mon chien", text: "Sur la plage", error: ""});
  assert.equal(captionOf("x".repeat(90), "").title.length, CAPTION_TITLE_MAX);
  assert.equal(captionOf("", "y".repeat(400)).text.length, CAPTION_TEXT_MAX);
  assert.equal(captionOf("Mon chien", "connard").error, "mots");
  assert.equal(captionOf("Voir www.pub.com", "").error, "lien");
  assert.deepEqual(captionOf("", ""), {title: "", text: "", error: ""});
  assert.equal(cleanCaption("a\u202eb\u0007c\n d", 20), "a b c d");
  assert.equal(cleanCaption("<img src=x onerror=1>", 60), "<img src=x onerror=1>", "markup is kept as plain text, never interpreted");
  // Le texte d’un visiteur n’entre dans la page que par textContent, value ou le dessin d’une plaque.
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /cartel\.querySelector\("h2"\)\.textContent = exhibit\.title/);
  assert.match(engine, /cartel\.querySelector\("p"\)\.textContent = exhibit\.artist/);
});

test("a free frame takes the proportions of the image and never leaves its panel", () => {
  for (const frame of FREE_FRAMES) {
    for (const [w, h] of [[4000, 3000], [3000, 4000], [1080, 1920], [1920, 1080], [1000, 1000], [6000, 500], [500, 6000], [640, 479]]) {
      const fit = frameFit(w, h, frame);
      const ratio = Math.max(1 / 2.4, Math.min(2.4, w / h));
      assert.ok(Math.abs(fit.w / fit.h - ratio) < 0.01, `${frame.id} keeps ${w}x${h}`);
      assert.ok(fit.w <= frame.w * 1.18 + 1e-3 && fit.h <= frame.h * 1.18 + 1e-3, `${frame.id} stays within its bounds for ${w}x${h}`);
      assert.ok(fit.w * fit.h <= frame.w * frame.h + 0.005, "the canvas never grows");
      assert.ok(fit.w > 0.4 && fit.h > 0.4);
      // Moulure comprise, le cadre reste à l’intérieur de la cimaise, au-dessus du soubassement.
      assert.ok(fit.w + 0.16 + 0.3 < frame.w + 1.5);
      assert.ok(fit.h + 0.16 + 0.3 < frame.h + 1.7);
      assert.ok(FREE_Y - (fit.h + 0.16) / 2 - 0.15 - 0.3 > WALL.dadoTop + WALL.railHeight);
    }
    assert.deepEqual(frameFit(0, 10, frame), {w: frame.w, h: frame.h, ratio: frame.w / frame.h});
    assert.deepEqual(frameFit("x", null, frame), {w: frame.w, h: frame.h, ratio: frame.w / frame.h});
  }
  const engine = read("rotonde-pilote.js");
  // Le cadre épouse l’image, avec la marge de lin demandée (celle d’un cadre libre par défaut, aucune pour un tableau).
  assert.match(engine, /function hangInFree\(target, texture, \{margin = FREE_MAT, /);
  assert.match(engine, /resizeFrame\(group, fit\.w \+ margin, fit\.h \+ margin, margin\)/);
  // Un cadre libre est un cadre vide : la tenture se voit au travers, la toile et sa vitre n’arrivent qu’avec l’image.
  assert.match(engine, /for \(const part of \["mat", "art", "pane"\]\) group\.userData\.parts\[part\]\.visible = false;/, "an empty frame is empty: the wall hanging shows through");
  // Depuis la passe « réel 8 », son applique s’allume en même temps (la fente de lumière sous la rampe).
  assert.match(engine, /for \(const part of \["mat", "art", "pane", "slit"\]\) group\.userData\.parts\[part\]\.visible = true;/, "the canvas arrives with the image, and its lamp lights up");
  assert.match(engine, /const slit = new THREE\.Mesh\(lampSlitGeometry\(w, h\), lampSlitMaterial\(\)\);\s*slit\.visible = !free;/);
  assert.doesNotMatch(engine, /freePlaceholder/);
});

test("the walls are laid in stone slabs: a dado, staggered courses, nothing left bare", () => {
  const slabs = wallSlabs(ROTONDE.wallHeight);
  const area = slabs.reduce((sum, slab) => sum + slab.w * slab.h, 0);
  assert.ok(Math.abs(area - WALL.width * ROTONDE.wallHeight) < 1e-6, "the slabs cover the wall exactly");
  for (const slab of slabs) {
    assert.ok(slab.x >= -1e-9 && slab.x + slab.w <= WALL.width + 1e-9 && slab.y >= 0 && slab.y + slab.h <= ROTONDE.wallHeight + 1e-9);
    assert.ok(slab.w > 0.5 && slab.h > 0.3 && slab.u >= 0 && slab.u < 1);
  }
  const dado = slabs.filter(slab => slab.dado);
  assert.equal(dado.length, WALL.dadoAcross);
  assert.ok(dado.every(slab => slab.y === 0 && Math.abs(slab.h - WALL.dadoTop) < 1e-9));
  // Quinconce : les joints verticaux de deux rangs voisins ne s’alignent jamais.
  const rows = new Map();
  for (const slab of slabs.filter(item => !item.dado)) {
    const key = slab.y.toFixed(3);
    if (!rows.has(key)) rows.set(key, new Set());
    if (slab.x > 1e-6) rows.get(key).add(slab.x.toFixed(3));
  }
  const courses = [...rows.values()];
  assert.ok(courses.length >= 5);
  for (let i = 1; i < courses.length; i++) for (const joint of courses[i]) assert.ok(!courses[i - 1].has(joint), "aligned joints between two courses");
  // La cimaise du soubassement passe sous la plus basse des cimaises d’œuvre.
  const lowest = Math.min(...ARTWORKS.map(art => ART_Y + 0.12 - (art.h + 1.7) / 2), ...FREE_FRAMES.map(frame => FREE_Y + 0.12 - (frame.h + 1.7) / 2));
  assert.ok(WALL.dadoTop + WALL.railHeight / 2 + 0.012 < lowest, "the rail runs below every panel");
  assert.match(read("rotonde-murs.js"), /rotondeMurs = "appareil"/);
});

test("the tour ends on a closing screen, and one button shares the room", () => {
  const order = tourOrder();
  assert.equal(tourComplete(order), true);
  assert.equal(tourComplete(new Set(order.slice(1))), false);
  assert.equal(tourComplete(null), false);
  assert.equal(tourComplete([...order, "inconnu"]), true);
  assert.equal(roomLink("https://example.test/the-unreal-museum/?scene=rotonde&oeuvre=bust&msg=x&fin=1#prereservation"), "https://example.test/the-unreal-museum/?scene=rotonde");
  assert.equal(roomLink("https://example.test/the-unreal-museum/?lang=en&msg=x"), "https://example.test/the-unreal-museum/?scene=rotonde&lang=en");
  assert.equal(roomLink("https://example.test/the-unreal-museum/?lang=%3Cx%3E"), "https://example.test/the-unreal-museum/?scene=rotonde");
  const engine = read("rotonde-pilote.js");
  for (const hook of ["data-rotonde-finale-share", "data-rotonde-finale-reserve", "data-rotonde-finale-again", "data-rotonde-share-room", 'data-rotonde-sharing="lien"', 'data-rotonde-sharing="photo"', 'data-rotonde-sharing="video"']) {
    assert.ok(engine.includes(hook), hook);
  }
  // « Reprendre la visite » est un vrai bouton, pleine largeur.
  const css = read("rotonde-pilote.css");
  const rule = css.slice(css.indexOf(".rotonde-resume {"), css.indexOf("}", css.indexOf(".rotonde-resume {")));
  assert.match(rule, /min-height: 4[4-9]px/);
  assert.match(rule, /border: 1\.5px solid/);
  assert.match(rule, /font-weight: 600/);
});

test("the first load stays light: smaller textures for the rotunda, heavy ones left to the classic visit", () => {
  const engine = read("rotonde-pilote.js");
  assert.doesNotMatch(engine, /marble005-[a-z]+-[12]k\.jpg/);
  assert.match(read("rotonde-ciel.js"), /rocks\/ph-b\/rotonde\.gltf/);
  // Les panneaux d’accrochage portent une tenture dessinée dans la page : plus aucune texture de plâtre à charger.
  assert.doesNotMatch(read("rotonde-reel.js"), /white-plaster/);
  const limits = {
    // (29 décembre 2026 : deux textures de marbre allégées, le maillage des rochers compressé — meshopt.)
    "assets/marble/marble005-color-1k.webp": 70, "assets/marble/marble005-normal-1k.webp": 60, "assets/marble/marble005-rough-1k.webp": 90,
    "assets/rocks/ph-b/rotonde.bin": 190,
    "assets/marble/marble005-color-2k.webp": 340,
    "assets/rocks/ph-b/rotonde-diff.jpg": 50, "assets/rocks/ph-b/rotonde-nor.jpg": 80, "assets/rocks/ph-b/rotonde-arm.jpg": 40
  };
  for (const [file, kb] of Object.entries(limits)) {
    assert.ok(exists(file), file);
    const bytes = statSync(new URL("../" + file, import.meta.url)).size;
    assert.ok(bytes < kb * 1024, `${file} weighs ${bytes} bytes`);
  }
  const gltf = JSON.parse(read("assets/rocks/ph-b/rotonde.gltf"));
  for (const image of gltf.images) assert.match(image.uri, /^rotonde-(diff|nor|arm)\.jpg/);
  assert.equal(gltf.buffers[0].uri, "rotonde.bin");
  assert.deepEqual(gltf.extensionsUsed, ["EXT_meshopt_compression"]);
  // (Les coordonnées restent en nombres à virgule : le ciel recentre et redimensionne ce maillage.)
  assert.ok(!(gltf.extensionsUsed || []).includes("KHR_mesh_quantization"));
});

test("a shared link previews the name paintings, with an image that exists and stays light", () => {
  const page = read("index.html");
  const images = [...page.matchAll(/<meta (?:property="og:image"|name="twitter:image") content="([^"]+)">/g)].map(match => match[1]);
  assert.equal(images.length, 2);
  for (const url of images) {
    // Depuis le 25 décembre 2026, l’aperçu montre trois tableaux de prénoms : c’est ce que le lien ouvre.
    assert.match(url, /^https:\/\/gbostudio\.fr\/the-unreal-museum\/assets\/og\/partage-prenom\.jpg\?v=[a-z0-9]+$/);
  }
  const file = new URL("../assets/og/partage-prenom.jpg", import.meta.url);
  const bytes = readFileSync(file);
  assert.ok(bytes.length > 30 * 1024 && bytes.length < 300 * 1024, "the preview weighs " + bytes.length);
  assert.equal(bytes.readUInt16BE(0), 0xffd8, "the preview is a JPEG");
  // Dimensions annoncées dans la page : 1200 × 630, lues dans l’en-tête du fichier.
  let at = 2;
  let size = null;
  while (at < bytes.length - 9) {
    const marker = bytes.readUInt16BE(at);
    const length = bytes.readUInt16BE(at + 2);
    if (marker >= 0xffc0 && marker <= 0xffc2) {
      size = {h: bytes.readUInt16BE(at + 5), w: bytes.readUInt16BE(at + 7)};
      break;
    }
    at += 2 + length;
  }
  assert.deepEqual(size, {h: 630, w: 1200});
  assert.match(page, /<meta property="og:image:width" content="1200">/);
  assert.match(page, /<meta property="og:image:height" content="630">/);
  assert.match(page, /og:image:alt" content="Trois tableaux de prénoms dans leurs cadres dorés/);
});


test("the code to scan is drawn in the page and carries the link of the painting, the wall or the museum", async () => {
  const {qrGrid, drawQr, stampPosterQr, QR_MAX_BYTES} = await import("../rotonde-qr.mjs");
  // Tailles : 21 cases pour un texte court, quatre de plus par version, jusqu’à 41 (106 octets).
  assert.equal(qrGrid("A").length, 21);
  assert.equal(qrGrid("x".repeat(14)).length, 21);
  assert.equal(qrGrid("x".repeat(15)).length, 25);
  assert.equal(qrGrid("https://gbostudio.fr/the-unreal-museum/tableau/#tableau=L%C3%A9a").length, 37);
  assert.equal(qrGrid("x".repeat(QR_MAX_BYTES)).length, 41);
  assert.equal(qrGrid("x".repeat(QR_MAX_BYTES + 1)), null);
  assert.equal(qrGrid("é".repeat(54)), null, "bytes are counted, not letters");
  assert.equal(qrGrid(""), null);
  // Les trois repères d’angle, la ligne de synchronisation et la case sombre sont à leur place.
  const grid = qrGrid("https://gbostudio.fr/the-unreal-museum/");
  const size = grid.length;
  for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    assert.ok(grid[y][x] && grid[y + 6][x + 6] && grid[y + 3][x + 3] && !grid[y + 1][x + 1] && !grid[y + 5][x + 5]);
  }
  for (let i = 8; i < size - 8; i++) assert.equal(grid[6][i], i % 2 === 0);
  assert.ok(grid[size - 8][8]);
  // Le même texte donne toujours la même grille.
  assert.deepEqual(qrGrid("Léa"), qrGrid("Léa"));
  assert.notDeepEqual(qrGrid("Léa"), qrGrid("Lea"));
  // Dessiné avec sa marge de quatre cases ; un texte trop long ne dessine rien.
  const calls = [];
  const ctx = {fillRect: (...args) => calls.push(args), strokeRect: (...args) => calls.push(["stroke", ...args])};
  assert.equal(drawQr(ctx, "x".repeat(200), 0, 0, 100), false);
  assert.equal(calls.length, 0);
  assert.equal(drawQr(ctx, "A", 10, 20, 290), true);
  assert.deepEqual(calls[0], [10, 20, 290, 290]);
  assert.ok(calls.slice(1).every(([x, y]) => x >= 10 + 40 && y >= 20 + 40 && x < 10 + 250 && y < 20 + 250), "a quiet margin of four cells");
  // Sur l’affiche : le premier lien qui tient dans un code (le lien long d’un mur cède au lien de sa place).
  calls.length = 0;
  assert.equal(stampPosterQr(ctx, 1080, 1920, "x".repeat(200), "", "https://gbostudio.fr/the-unreal-museum/"), "https://gbostudio.fr/the-unreal-museum/");
  assert.deepEqual(calls[0], [455, 1667, 171, 171]);
  assert.equal(stampPosterQr(ctx, 1080, 1920, "x".repeat(200)), "");
  // Aucun service, aucune bibliothèque : le module n’importe rien et n’appelle rien.
  const source = read("rotonde-qr.mjs");
  assert.doesNotMatch(source, /\bimport\b|fetch\(|XMLHttpRequest|https?:\/\//);
  // Les quatre affiches le portent.
  assert.match(read("rotonde-pilote.js"), /stampPosterQr\(out\.getContext\("2d"\), out\.width, out\.height, words\?\.link, workLink\(exhibit\.id, location\.href\)\);/);
  assert.match(read("rotonde-prenom.js"), /stampPosterQr\(poster\.getContext\("2d"\), poster\.width, poster\.height, nameLink\(name, location\.href\)\);/);
  assert.match(read("accueil-prenom.js"), /\(await qr\(\)\)\.stampPosterQr\(poster\.getContext\("2d"\), poster\.width, poster\.height, linkOf\(name\), nameLink\(name, location\.href\)\);/);
  assert.match(read("accueil-oeuvre.mjs"), /if \(qr\) \(await qr\(\)\)\.stampPosterQr\(poster\.getContext\("2d"\), POSTER_SIZE\.width, POSTER_SIZE\.height, link\(\)\);/);
  assert.match(read("rotonde-galerie.js"), /link: wallLink\(module\.id, shown\.said, shown\.note, location\.href\)/);
});
