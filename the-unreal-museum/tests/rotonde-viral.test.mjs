import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {insideWalkable, octagonApothem, startPose, approachPose, wallPose, ARTWORKS} from "../rotonde-layout.mjs";
import {
  CLIP_SECONDS,
  NEON_TTL_S,
  clipCamera,
  clipFileName,
  collectShard,
  freeFrameNumber,
  huntComplete,
  neonLink,
  neonUntilLabel,
  normalizeHunt,
  parseNeonLink,
  parseWorkParam,
  phaseForHour,
  pickClipMime,
  resolvePhase,
  rotondeNeonText,
  shardIds,
  shardInReach,
  shardSpots,
  tourOrder,
  tourStep,
  workLink
} from "../rotonde-viral.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const HOME = "https://gbostudio.fr/the-unreal-museum/?visit=immersive&scene=rotonde#x";

test("the one-thumb tour visits every stop once and loops both ways", () => {
  const order = tourOrder();
  assert.equal(order.length, 12);
  assert.equal(new Set(order).size, 12);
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
});

test("the five shards sit inside the room, can be reached, and stored state is cleaned", () => {
  const spots = shardSpots();
  assert.equal(spots.length, 5);
  assert.equal(new Set(shardIds()).size, 5);
  const limit = octagonApothem(undefined, 0);
  for (const spot of spots) {
    assert.ok(Math.hypot(spot.x, spot.z) < limit, spot.id + " must stay inside the walls");
    assert.ok(spot.y > 0.2 && spot.y < 4, spot.id + " must stay within sight");
    // Un point où l’on peut marcher se trouve à portée de chaque éclat.
    let reachable = false;
    for (let x = -8; x <= 8 && !reachable; x += 0.25) {
      for (let z = -8; z <= 8 && !reachable; z += 0.25) {
        if (insideWalkable(x, z) && shardInReach(spot, x, z)) reachable = true;
      }
    }
    assert.ok(reachable, spot.id + " must be reachable");
  }
  const start = startPose();
  assert.equal(shardInReach(spots[0], start.x, start.z), false, "a shard is not collected from the entrance");
  assert.deepEqual(normalizeHunt('["eclat-cadre","eclat-cadre","pirate",42]'), ["eclat-cadre"]);
  assert.deepEqual(normalizeHunt("{oops"), []);
  assert.deepEqual(normalizeHunt(null), []);
  let found = [];
  for (const id of shardIds()) {
    assert.equal(huntComplete(found), false);
    found = collectShard(found, id);
  }
  assert.equal(huntComplete(found), true);
  assert.equal(collectShard(found, "pirate").length, 5);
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
  const logic = read("rotonde-viral.mjs");
  for (const source of [engine, logic]) {
    assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/);
  }
  // Un seul innerHTML : le gabarit fixe du HUD. Les textes du visiteur passent par textContent.
  assert.equal((engine.match(/innerHTML/g) || []).length, 1);
  assert.match(engine, /cartel\.querySelector\("h2"\)\.textContent/);
  assert.match(engine, /Rien n’est publié dans la salle/);
  assert.match(engine, /15 \* 1024 \* 1024/);
  assert.match(read("engine-loader.js"), /rotonde-pilote\.js\?v=20261223decor2/);
  assert.match(read("index.html"), /engine-loader\.js\?v=20261223decor2/);
});

test("the decor stays above the visitors and every large work can be seen whole", async () => {
  const {DOME, FLOATING_BLOCKS, FREE_FRAMES, ROTONDE, ART_Y, FREE_Y, fitDistance} = await import("../rotonde-layout.mjs");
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
  const decor = read("rotonde-decor.js");
  assert.doesNotMatch(decor, /\bfetch\s*\(|TextureLoader|GLTFLoader/, "the decor is built in the browser, with no download");
  assert.match(read("rotonde-pilote.js"), /rotonde-decor\.js\?v=20261223decor2/);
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
  const {NEON_COLORS, neonColorId, neonLink: link, parseNeonLink: parse} = await import("../rotonde-viral.mjs");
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
