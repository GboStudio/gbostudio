// Rotonde Pilote — le portail vivant, la traversée et la galerie.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import mix from "../gallery-mix.js";
import {DEFAULT_COMMERCE_CONFIG, WALL_FORMATS, makeWallSlots} from "../commerce-model.mjs";
import {
  FREE_PLINTH,
  GALLERY,
  RING,
  ROTONDE,
  SCULPTURES,
  clampToWalkable,
  galleryFront,
  insideWalkable,
  plinthObstacles,
  ringFront,
  roomAt,
  slideMove
} from "../rotonde-layout.mjs";
import {RING_LIFE, ringAway, ringFixed, ringMovable, ringOpeningEnd, ringPeriod, ringTurn} from "../rotonde-claveaux.mjs";
import {
  DISPLAY,
  GALLERY_FORMAT_IDS,
  GALLERY_PORTAL_ID,
  cloudPassing,
  galleryClipCamera,
  GALLERY_EXAMPLES,
  galleryCount,
  galleryExample,
  galleryModuleId,
  galleryModules,
  galleryOffer,
  galleryOrder,
  gallerySlotAt,
  gallerySlots,
  galleryWallOfFormat,
  skylightHeight,
  skylightPatch
} from "../rotonde-galerie.mjs";
import {PLANET, clockSun, galleryVantage, planetDirection, planetRadius, sunVector} from "../rotonde-astres.mjs";
import {existsSync} from "node:fs";
import {knownStopIds, parseWorkParam, roomOfStop, tourComplete, tourOrder, tourStep, workLink} from "../rotonde-viral.mjs";
import {PASSAGE, approachPath, walkToward} from "../rotonde-passage.js";
import {STRINGS, makeT} from "../rotonde-i18n.mjs";
import {RESERVE_LIMITS, reservationFormatFor, reservationRequest, reservationSummary} from "../rotonde-demande.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const contract = JSON.parse(read("project-contract.json"));

test("the portal keeps its keystone and its buried stones; the others take turns", () => {
  const fixed = ringFixed();
  const movable = ringMovable();
  assert.equal(fixed.length + movable.length, RING.blocks);
  assert.ok(fixed.includes(RING.blocks / 4), "the keystone carries the neon and never moves");
  const step = Math.PI * 2 / RING.blocks;
  const middle = (RING.inner + RING.outer) / 2;
  for (const index of movable) {
    assert.ok(RING.y + Math.sin(index * step) * middle >= RING.platform.top + 0.6, "stone " + index + " is clear of the steps");
  }
  // Tout le bas de l’anneau est pris dans les marches.
  for (let index = RING.blocks / 2 + 2; index < RING.blocks - 1; index++) assert.ok(fixed.includes(index), "stone " + index + " is held by the steps");
  assert.ok(movable.length >= 10);
  for (const index of RING_LIFE.opening) assert.ok(movable.includes(index), "an opening stone can move: " + index);
  assert.equal(new Set(RING_LIFE.opening).size, RING_LIFE.opening.length);
});

test("the stones come down one by one, then one leaves and one arrives, forever", () => {
  const movable = ringMovable();
  const away = seconds => movable.filter(index => ringAway(seconds, index) > 0);
  // À l’arrivée, les derniers claveaux sont encore dans le ciel.
  assert.deepEqual(away(0).sort((a, b) => a - b), [...RING_LIFE.opening].sort((a, b) => a - b));
  for (const index of RING_LIFE.opening) assert.equal(ringAway(0, index), 1);
  // Ils se calent dans l’ordre annoncé.
  const landing = index => {
    for (let t = 0; t < 60; t += 0.01) if (ringAway(t, index) === 0) return t;
    return Infinity;
  };
  const times = RING_LIFE.opening.map(landing);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1] + 1, "one stone at a time");
  assert.ok(Math.abs(times.at(-1) - ringOpeningEnd()) < 0.02);
  assert.deepEqual(away(ringOpeningEnd() + 0.01), [], "the portal is whole once the opening is over");
  // Ensuite : jamais plus d’un claveau en l’air, et chacun y passe à son tour.
  const period = ringPeriod();
  const seen = new Set();
  let previous = -1;
  for (let turn = 0; turn < movable.length * 2; turn++) {
    const from = ringOpeningEnd() + RING_LIFE.rest + turn * period;
    let flying = null;
    for (let t = from; t < from + period; t += 0.05) {
      const list = away(t);
      assert.ok(list.length <= 1, "at most one stone in flight");
      if (list.length) flying = list[0];
    }
    assert.equal(flying, ringTurn(turn));
    assert.notEqual(flying, previous, "never the same stone twice in a row");
    previous = flying;
    seen.add(flying);
    // Il part, disparaît, et revient à la même place.
    assert.equal(ringAway(from + RING_LIFE.flight + RING_LIFE.hold / 2, flying), 1);
    assert.equal(ringAway(from + period - 0.01, flying), 0);
  }
  assert.equal(seen.size, movable.length, "every movable stone takes its turn");
  // Le mouvement est continu, sans saut, et les pierres fixes ne bougent jamais.
  for (const index of movable) {
    let last = ringAway(0, index);
    for (let t = 1 / 60; t < 120; t += 1 / 60) {
      const now = ringAway(t, index);
      assert.ok(now >= 0 && now <= 1);
      assert.ok(Math.abs(now - last) < 0.02, "no jump for stone " + index + " at " + t.toFixed(2));
      last = now;
    }
  }
  for (const index of ringFixed()) for (const t of [0, 3, 17, 40, 400]) assert.equal(ringAway(t, index), 0);
  for (const bad of [NaN, undefined, "x"]) assert.equal(ringAway(bad, movable[0]), 0);
  assert.equal(ringAway(-5, RING_LIFE.opening[0]), 1, "before the visitor walks in, the last stones wait in the sky");
});

test("the gallery is another room: its own walls, the same rules for walking", () => {
  assert.equal(roomAt(0, 0), "rotonde");
  assert.equal(roomAt(4, -7), "rotonde");
  assert.equal(roomAt(GALLERY.portal.x, GALLERY.portal.z), "galerie");
  assert.equal(roomAt(0, GALLERY.farZ + 1), "galerie");
  // Les deux salles sont assez loin l’une de l’autre pour ne jamais se voir (la caméra porte à 80 m).
  assert.ok(Math.abs(GALLERY.nearZ) - ROTONDE.radius > 120);
  assert.ok(GALLERY.nearZ > GALLERY.portal.z && GALLERY.portal.z > GALLERY.firstZ && GALLERY.firstZ > GALLERY.farZ);
  const front = galleryFront();
  assert.ok(Math.abs(Math.hypot(front.x, front.z) - 1) < 1e-9);
  assert.ok(front.z < -0.99, "the twin portal looks down the nave");
  // On ne monte pas sur les marches du portail jumeau, on ne traverse pas les murs.
  assert.ok(!insideWalkable(GALLERY.portal.x, GALLERY.portal.z));
  assert.ok(insideWalkable(GALLERY.portal.x + front.x * PASSAGE.gate, GALLERY.portal.z + front.z * PASSAGE.gate));
  assert.ok(insideWalkable(0, -260) && insideWalkable(4, -280) && insideWalkable(-4, -240));
  assert.ok(!insideWalkable(GALLERY.halfWidth - 0.2, -260) && !insideWalkable(0, GALLERY.farZ - 0.1) && !insideWalkable(0, GALLERY.nearZ + 0.1));
  // Tout point ramené dans la salle est praticable, et un pas ne fait jamais sortir.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) {
    const x = (random() - 0.5) * 30;
    const z = GALLERY.farZ - 10 + random() * (GALLERY.nearZ - GALLERY.farZ + 20);
    const spot = clampToWalkable(x, z);
    assert.ok(insideWalkable(spot.x, spot.z), `clamped ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.equal(roomAt(spot.x, spot.z), "galerie");
    const next = slideMove(spot.x, spot.z, (random() - 0.5) * 0.4, (random() - 0.5) * 0.4);
    assert.ok(insideWalkable(next.x, next.z));
  }
  // Le sol de la Rotonde garde ses règles : le centre est pris par les marches du portail.
  assert.ok(!insideWalkable(0, 0));
  assert.equal(plinthObstacles()[0].r, ROTONDE.benchRadius + 0.18);
});

test("the gallery hangs the museum's own grid: 34 modules, 116 frames, 4 partner modules", () => {
  const modules = galleryModules();
  assert.equal(modules.length, contract.galleryPhysicalBays);
  assert.equal(modules.length, DEFAULT_COMMERCE_CONFIG.wall.moduleCount);
  const count = galleryCount();
  assert.deepEqual(count.mix, contract.galleryCommercialMix);
  assert.equal(count.modules, contract.wallSaleableModuleCount);
  assert.equal(count.partners, contract.wallPartnerModuleCount);
  assert.equal(count.slots, contract.galleryCommercialSlots);
  assert.deepEqual(modules.filter(module => module.partner).map(module => module.number - 1), contract.galleryPartnerBays);
  assert.deepEqual(GALLERY_FORMAT_IDS, WALL_FORMATS.map(format => format.id));
  // La suite des formats est celle du musée, module par module.
  modules.forEach((module, index) => {
    assert.equal(module.number, index + 1);
    assert.equal(module.id, galleryModuleId(index + 1));
    assert.equal(module.formatId, mix.formatForBay(index));
  });
  // Les modules de 3 m se suivent sans se chevaucher, d’un mur à l’autre, dans les murs de la nef.
  assert.equal(GALLERY.module, DEFAULT_COMMERCE_CONFIG.wall.moduleLengthM);
  assert.equal(DISPLAY.width, 3);
  assert.equal(DISPLAY.height, DEFAULT_COMMERCE_CONFIG.wall.exhibitHeightM);
  for (const side of ["gauche", "droite"]) {
    const row = modules.filter(module => module.side === side);
    assert.equal(row.length, GALLERY.perSide);
    for (let i = 1; i < row.length; i++) assert.ok(Math.abs(row[i - 1].z - row[i].z - GALLERY.module) < 1e-9);
    assert.ok(row[0].z + GALLERY.module / 2 < GALLERY.portal.z - ROTONDE.benchRadius, "the first module starts past the portal");
    assert.ok(row.at(-1).z - GALLERY.module / 2 > GALLERY.farZ + 0.5);
    for (const module of row) {
      assert.equal(Math.abs(module.x), GALLERY.halfWidth);
      assert.equal(module.nx, -Math.sign(module.x), "the wall looks at the nave");
      // À qui lui fait face, la droite est bien à droite.
      const forward = {x: -module.nx, z: 0};
      assert.equal(module.ux, 0);
      assert.equal(module.uz, forward.x, "the viewer's right");
    }
  }
  assert.ok(modules[0].side === "gauche" && modules[1].side === "droite" && modules[0].z === modules[1].z, "the walls are numbered as one walks");
  assert.ok(DISPLAY.bottom > 0.85 && DISPLAY.bottom + DISPLAY.height < GALLERY.wallHeight - 1.5, "the frames hang above the dado, under the cornice");
});

test("every frame is the commerce model's frame, in its place on the wall", () => {
  const ids = new Set();
  let total = 0;
  for (const module of galleryModules()) {
    const slots = gallerySlots(module);
    if (module.partner) {
      assert.deepEqual(slots, []);
      continue;
    }
    const model = makeWallSlots(DEFAULT_COMMERCE_CONFIG, module.number, module.formatId);
    assert.equal(slots.length, model.length);
    assert.equal(slots.length, galleryOffer(module.formatId).count);
    slots.forEach((slot, index) => {
      assert.equal(slot.id, model[index].id);
      assert.equal(slot.id, mix.slotsForBay(module.number - 1)[index].id, "same identifier as the classic museum");
      assert.ok(Math.abs(slot.w - model[index].widthM) < 1e-9 && Math.abs(slot.h - model[index].heightM) < 1e-9);
      assert.ok(!ids.has(slot.id));
      ids.add(slot.id);
      // Dans la zone d’accrochage de son module, sur son mur.
      assert.equal(slot.x, module.x);
      assert.ok(Math.abs(slot.z - module.z) + slot.w / 2 <= DISPLAY.width / 2 + 1e-9);
      assert.ok(slot.y - slot.h / 2 >= DISPLAY.bottom - 1e-9 && slot.y + slot.h / 2 <= DISPLAY.bottom + DISPLAY.height + 1e-9);
    });
    // Le premier cadre est en haut à gauche pour qui regarde le mur ; aucun cadre n’en recouvre un autre.
    const first = slots[0];
    for (const slot of slots) {
      assert.ok(slot.y <= first.y + 1e-9);
      assert.ok((slot.z - first.z) * module.uz >= -1e-9, "the first frame is the leftmost");
    }
    for (let a = 0; a < slots.length; a++) {
      for (let b = a + 1; b < slots.length; b++) {
        const apart = Math.abs(slots[a].z - slots[b].z) >= (slots[a].w + slots[b].w) / 2 - 1e-9 || Math.abs(slots[a].y - slots[b].y) >= (slots[a].h + slots[b].h) / 2 - 1e-9;
        assert.ok(apart, `${slots[a].id} and ${slots[b].id} overlap`);
      }
    }
    total += slots.length;
  }
  assert.equal(total, contract.wallSaleableSlots);
});

test("the gallery shows the museum's prices, and says they are a demonstration", () => {
  for (const id of GALLERY_FORMAT_IDS) {
    const offer = galleryOffer(id);
    assert.equal(offer.monthly, DEFAULT_COMMERCE_CONFIG.wall.pricing[id].monthly);
    assert.equal(offer.annual, DEFAULT_COMMERCE_CONFIG.wall.pricing[id].annual);
    assert.equal(offer.count, WALL_FORMATS.find(format => format.id === id).count);
    assert.ok(STRINGS.fr["format." + id] && STRINGS.en["format." + id]);
  }
  assert.equal(galleryOffer("inconnu"), null);
  assert.equal(contract.commercialState, "demo-no-live-payments");
  // Partout où un prix s’affiche, il est dit que c’est une démonstration.
  for (const key of ["gallery.framesOne", "gallery.frameChosen", "formats.note"]) {
    assert.match(STRINGS.fr[key], /démonstration/i);
    assert.match(STRINGS.en[key], /demonstration/i);
  }
  assert.match(STRINGS.fr["gallery.price"], /\{monthly\}.*\{annual\}/);
  assert.match(STRINGS.fr["formats.price"], /\{price\}/);
  assert.match(STRINGS.fr["gallery.tried"], /reste sur votre appareil/);
  const source = read("rotonde-galerie.js");
  // Aucun prix écrit en dur, aucune réservation directe : la salle lit le modèle et renvoie à la pré-réservation.
  assert.doesNotMatch(source, /\d+[.,]\d{1,2}\s*€|EUR\s*\d/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|document\.cookie/);
  assert.match(source, /galleryOffer\(module\.formatId\)/);
  assert.match(source, /app\.pickImage\(/, "the image goes through the engine's checks");
});

test("each room has its own tour, and a link can open the gallery in front of a wall", () => {
  const rotunda = tourOrder();
  const gallery = tourOrder("galerie");
  assert.deepEqual(gallery, galleryOrder());
  assert.equal(gallery.length, 38);
  // La visite commence devant un mur à cadres ; les quatre murs sur mesure viennent en dernier.
  const partners = new Set(galleryModules().filter(module => module.partner).map(module => module.id));
  assert.ok(!partners.has(gallery[0]));
  assert.deepEqual(gallery.slice(-partners.size).sort(), [...partners].sort());
  assert.ok(rotunda.every(id => !gallery.includes(id)));
  for (const id of rotunda) assert.equal(roomOfStop(id), "rotonde");
  for (const id of gallery) assert.equal(roomOfStop(id), "galerie");
  assert.equal(roomOfStop(GALLERY_PORTAL_ID), "galerie");
  assert.equal(roomOfStop("inconnu"), "rotonde");
  // « Suivant » ne change jamais de salle.
  let id = gallery[0];
  for (let i = 0; i < gallery.length; i++) {
    assert.equal(roomOfStop(id), "galerie");
    id = tourStep(id, 1);
  }
  assert.equal(id, gallery[0]);
  assert.equal(tourStep(gallery[0], -1), gallery.at(-1));
  assert.equal(tourStep("neon", 1), rotunda[0]);
  // Arrivé dans la galerie depuis le néon : le premier mur, pas la suite de la Rotonde.
  assert.equal(tourStep("neon", 1, "galerie"), gallery[0]);
  assert.equal(tourStep("neon", -1, "galerie"), gallery.at(-1));
  assert.equal(tourStep(gallery[3], 1, "rotonde"), rotunda[0]);
  // La fin de visite reste celle de la Rotonde.
  assert.equal(tourComplete(rotunda), true);
  assert.equal(tourComplete(gallery), false);
  // Liens directs.
  assert.ok(knownStopIds().has("mur-07") && knownStopIds().has("neon"));
  assert.equal(parseWorkParam("?oeuvre=mur-07"), "mur-07");
  assert.equal(parseWorkParam("?oeuvre=MUR-38"), "mur-38");
  assert.equal(parseWorkParam("?oeuvre=mur-39"), null);
  assert.equal(parseWorkParam("?oeuvre=portail"), null, "the twin portal is not a destination");
  const link = new URL(workLink("mur-12", "https://gbostudio.fr/the-unreal-museum/?scene=rotonde&x=1#a"));
  assert.equal(link.searchParams.get("oeuvre"), "mur-12");
  assert.equal(link.searchParams.get("scene"), "rotonde");
  assert.equal(link.hash, "");
});

test("the walk to a portal goes round its steps and the plinths, from anywhere in either room", () => {
  const rooms = [
    {name: "rotonde", centre: {x: 0, z: 0}, front: ringFront(), obstacles: [...SCULPTURES, FREE_PLINTH]},
    {name: "galerie", centre: GALLERY.portal, front: galleryFront(), obstacles: []}
  ];
  for (const room of rooms) {
    const gate = {x: room.centre.x + room.front.x * PASSAGE.gate, z: room.centre.z + room.front.z * PASSAGE.gate};
    assert.ok(insideWalkable(gate.x, gate.z));
    // De face, on va droit au portail.
    assert.deepEqual(approachPath({x: room.centre.x + room.front.x * 5, z: room.centre.z + room.front.z * 5}, room.centre, room.front), [gate]);
    // De derrière, on fait le tour, sur du sol praticable.
    const behind = approachPath({x: room.centre.x - room.front.x * 3.3, z: room.centre.z - room.front.z * 3.3}, room.centre, room.front);
    assert.ok(behind.length > 4);
    assert.deepEqual(behind.at(-1), gate);
    for (const point of behind) assert.ok(insideWalkable(point.x, point.z), room.name + ": a waypoint is on walkable floor");
    let starts = 0;
    for (let angle = 0; angle < 360; angle += 12) {
      for (const radius of [3.1, 4.4, 5.6, 7.2, 12, 30, 60]) {
        let spot = {x: room.centre.x + Math.sin(angle * Math.PI / 180) * radius, z: room.centre.z + Math.cos(angle * Math.PI / 180) * radius};
        if (roomAt(spot.x, spot.z) !== room.name || !insideWalkable(spot.x, spot.z)) continue;
        starts++;
        const path = approachPath(spot, room.centre, room.front);
        let step = 0;
        let lean = 0;
        let clock = 0;
        let arrived = false;
        while (clock < 30 && !arrived) {
          clock += 1 / 60;
          const target = path[step];
          const last = step === path.length - 1;
          const gap = Math.hypot(target.x - spot.x, target.z - spot.z);
          const pace = Math.min(PASSAGE.speed, 1.1 + clock * 7, last ? 0.5 + gap * 3.2 : PASSAGE.speed);
          const next = walkToward(spot.x, spot.z, target, Math.min(gap, pace / 60), lean);
          spot = {x: next.x, z: next.z};
          lean = next.lean;
          assert.ok(insideWalkable(spot.x, spot.z), `${room.name}: off the floor from ${angle}°, ${radius} m`);
          const reached = Math.hypot(target.x - spot.x, target.z - spot.z) < (last ? 0.03 : 0.3);
          if (reached && !last) step++;
          arrived = reached && last;
        }
        assert.ok(arrived, `${room.name}: the gate is reached from ${angle}°, ${radius} m`);
        // Dans la Rotonde, toute approche tient dans le temps que la traversée s’accorde.
        if (room.name === "rotonde") assert.ok(clock < PASSAGE.approachMax, `reached in ${clock.toFixed(1)} s`);
      }
    }
    assert.ok(starts > (room.name === "rotonde" ? 60 : 40), room.name + ": " + starts + " starts tried");
  }
  assert.deepEqual(walkToward(1, 1, {x: 1, z: 1}, 0.1), {x: 1, z: 1, lean: 0});
  // Les marches : on y monte pendant la traversée, pas à pied.
  assert.ok(PASSAGE.gate > ROTONDE.benchRadius + 0.18 + ROTONDE.visitorRadius);
  assert.ok(PASSAGE.veilAt < RING.platform.radius, "the veil takes the visitor once on the steps");
});

test("the engine lends its camera for the crossing and nothing else changes hands", () => {
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /features\.push\(.*initGalerie\(app\), initPassage\(app\)\);/);
  // Pendant la traversée, les gestes du visiteur sont ignorés et l’interface se retire.
  assert.match(engine, /if \(event\.target !== canvas \|\| clip \|\| director\) return;/);
  assert.match(engine, /if \(director\) return;\n {2}if \(event\.key === "Escape"\)/);
  assert.match(engine, /return Boolean\(clip \|\| entrance \|\| director\);/);
  assert.match(engine, /overlay\.classList\.add\("is-directed"\)/);
  assert.match(read("rotonde-pilote.css"), /#walkOverlay\.is-directed \.rotonde-hud > :not\(\.rotonde-status\)/);
  // La hauteur gagnée sur les marches est rendue à la fin.
  assert.match(engine, /camera\.position\.set\(view\.x, ROTONDE\.eye \+ view\.lift, view\.z\);/);
  assert.match(engine, /director = null;\n {4}view\.lift = 0;/);
  // Une œuvre de l’autre salle : on y entre d’abord.
  assert.match(engine, /if \(there !== roomAt\(view\.x, view\.z\)\) enterRoom\(there\);/);
  // L’image essayée dans la galerie passe par les mêmes contrôles que celle d’un cadre libre.
  assert.match(engine, /const pick = pendingPick;[\s\S]{0,400}15 \* 1024 \* 1024[\s\S]{0,400}if \(pick\) \{/);
  const passage = read("rotonde-passage.js");
  assert.match(passage, /if \(app\.reducedMotion\) \{[\s\S]{0,200}app\.enterRoom\(to\);/, "without motion, the room simply changes");
  assert.match(passage, /app\.flash\(1\);/);
  assert.match(passage, /app\.flash\(0\);/);
  for (const key of ["portal.cross", "portal.back", "formats.title", "gallery.back", "title.gallery", "tour.nextWall", "tour.prevWall"]) {
    assert.ok(STRINGS.fr[key] && STRINGS.en[key], key);
  }
  // La galerie se construit dans la même scène. Ses seuls fichiers : les tableaux d’exemple, chargés à la première entrée.
  const gallery = read("rotonde-galerie.js");
  assert.doesNotMatch(gallery, /loadAsync|loadModel|\.webp|\.png|\.gltf|\.glb/);
  assert.deepEqual(gallery.match(/["'`][^"'`]*\.jpg[^"'`]*["'`]/g) || [], [], "no image address written in the gallery module: they come from the list of examples");
  assert.match(gallery, /loader\.load\("\.\/assets\/paintings\/" \+ example\.file,/);
  assert.match(gallery, /function loadExamples\(\) \{\n {4}if \(examplesAsked\) return;/);
  assert.match(gallery, /directLight\.color \*= galerieSoleil;/, "the sun of the rotunda does not light the closed nave");
});

test("the video of a gallery wall is filmed in the gallery, along the nave", () => {
  for (const module of galleryModules()) {
    if (module.partner) continue;
    const target = {x: module.x, y: DISPLAY.bottom + DISPLAY.height / 2, z: module.z};
    // Pose d’arrêt : face au mur, à quelques mètres, dans la nef.
    for (const stand of [2.6, 4.2, 6.2]) {
      const end = {x: module.x + module.nx * stand, z: module.z};
      let last = null;
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const cam = galleryClipCamera(t, end, target);
        assert.equal(roomAt(cam.x, cam.z), "galerie", module.id + " is filmed in the gallery");
        assert.ok(Math.abs(cam.x) < GALLERY.halfWidth - 0.3 && cam.z < GALLERY.nearZ - 0.5 && cam.z > GALLERY.farZ + 0.5, module.id + ": the camera stays between the walls");
        assert.ok(Math.hypot(cam.x - GALLERY.portal.x, cam.z - GALLERY.portal.z) > ROTONDE.benchRadius + 0.3, module.id + ": the camera does not cross the portal steps");
        assert.ok(cam.y >= ROTONDE.eye - 1e-9 && cam.y < ROTONDE.eye + 0.5);
        assert.deepEqual([cam.lookX, cam.lookZ], [target.x, target.z]);
        assert.ok(cam.signature >= 0 && cam.signature <= 1);
        if (last) assert.ok(Math.hypot(cam.x - last.x, cam.z - last.z) < 0.45, "no jump in the travelling");
        last = cam;
      }
      const stop = galleryClipCamera(0.78, end, target);
      assert.ok(Math.hypot(stop.x - end.x, stop.z - end.z) < 1e-6, "the travelling stops at the stand");
      assert.equal(galleryClipCamera(1, end, target).signature, 1);
      assert.equal(galleryClipCamera(0, end, target).signature, 0);
      assert.ok(Math.abs(galleryClipCamera(0, end, target).z - end.z) > 5, "the shot starts well to the side");
    }
  }
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /roomOfStop\(clip\.exhibit\.id\) === "galerie" \? galleryClipCamera\(k, clip\.end, clip\.exhibit\) : clipCamera\(k, clip\.end, clip\.exhibit\)/);
});

test("the paintings hung as examples are public-domain files of the repository, in frames that exist", () => {
  const credits = read("assets/paintings/CREDITS.md");
  assert.match(credits, /domaine public/);
  const modules = galleryModules();
  const seenFiles = new Set();
  const seenModules = new Set();
  for (const example of GALLERY_EXAMPLES) {
    assert.match(example.file, /^pd-\d{2}-m\.jpg$/);
    assert.ok(existsSync(new URL("../assets/paintings/" + example.file, import.meta.url)), example.file + " is in the repository");
    // La version réduite d’un fichier crédité.
    assert.ok(credits.includes("`" + example.file.replace("-m.jpg", ".jpg") + "`"), example.file + " is credited");
    assert.ok(!seenFiles.has(example.file) && !seenModules.has(example.module), "one painting per wall, each painting once");
    seenFiles.add(example.file);
    seenModules.add(example.module);
    assert.ok(example.artist && example.fr && example.en);
    const module = modules[example.module - 1];
    assert.ok(!module.partner, "partner walls stay empty");
    const slots = gallerySlots(module);
    assert.ok(Number.isInteger(example.slot) && example.slot >= 1 && example.slot <= slots.length);
    // Le premier cadre reste libre pour l’essai du visiteur, sauf sur un mur à un seul cadre.
    if (slots.length > 1) assert.ok(example.slot > 1, "wall " + example.module + " keeps its first frame free");
    assert.deepEqual(galleryExample(example.module), example);
  }
  assert.equal(galleryExample(5), null, "the first wall to rent stays empty: it shows the offer");
  assert.ok(GALLERY_EXAMPLES.length >= 6 && GALLERY_EXAMPLES.length <= 14, "enough to bring the nave to life, few enough to leave the places free");
  const left = GALLERY_EXAMPLES.filter(item => item.module % 2 === 1).length;
  assert.ok(Math.abs(left * 2 - GALLERY_EXAMPLES.length) <= 2, "both walls carry paintings");
  for (const lang of ["fr", "en"]) assert.match(STRINGS[lang]["gallery.example"], /\{title\}.*\{artist\}/);
  assert.match(STRINGS.fr["gallery.example"], /domaine public/);
  assert.match(credits, /Rotonde|galerie/i, "the credits say where these files are shown");
});

test("choosing a format leads to the nearest wall of that format", () => {
  for (const id of GALLERY_FORMAT_IDS) {
    const wall = galleryWallOfFormat(id);
    assert.equal(wall.formatId, id);
    const others = galleryModules().filter(module => module.formatId === id);
    for (const other of others) assert.ok(Math.abs(wall.z - GALLERY.portal.z) <= Math.abs(other.z - GALLERY.portal.z) + 1e-9);
    assert.ok(STRINGS.fr["formatShort." + id] && STRINGS.en["formatShort." + id]);
    // Du fond de la nef, on est mené au mur le plus proche, pas au premier.
    const far = galleryWallOfFormat(id, GALLERY.farZ);
    for (const other of others) assert.ok(Math.abs(far.z - GALLERY.farZ) <= Math.abs(other.z - GALLERY.farZ) + 1e-9);
  }
  assert.equal(galleryWallOfFormat("inconnu"), null);
});

test("the daylight of the skylight falls where the hour says, and stays in the nave", () => {
  assert.ok(skylightHeight() > GALLERY.wallHeight + 1 && skylightHeight() <= GALLERY.wallHeight + GALLERY.vaultRise);
  const half = GALLERY.halfWidth;
  for (let hour = 0; hour < 24; hour += 0.25) {
    for (const night of [false, true]) {
      const patch = skylightPatch(sunVector(clockSun(hour, night)));
      assert.ok(patch.floor || patch.wall, "the light lands somewhere at " + hour);
      if (patch.floor) {
        assert.ok(patch.floor.x0 >= -half - 1e-9 && patch.floor.x1 <= half + 1e-9 && patch.floor.x1 > patch.floor.x0);
        assert.ok(patch.floor.x1 - patch.floor.x0 <= GALLERY.skylight * 2 + 1e-9, "never wider than the skylight");
        assert.ok(Math.abs(patch.floor.shift) < 12);
      }
      if (patch.wall) {
        assert.ok(patch.wall.side === 1 || patch.wall.side === -1);
        assert.ok(patch.wall.y0 >= 0 && patch.wall.y1 > patch.wall.y0 && patch.wall.y1 < GALLERY.wallHeight);
      }
    }
  }
  // Midi : dans l’axe. Matin : vers le mur ouest. Soir : vers le mur est.
  const noon = skylightPatch(sunVector(clockSun(12)));
  assert.ok(Math.abs(noon.floor.x0 + noon.floor.x1) < 1e-6 && !noon.wall);
  assert.equal(skylightPatch(sunVector(clockSun(7))).wall.side, -1);
  assert.equal(skylightPatch(sunVector(clockSun(17))).wall.side, 1);
  assert.deepEqual(skylightPatch({x: 0, y: -1, z: 0}), {floor: null, wall: null});
  assert.deepEqual(skylightPatch(null), {floor: null, wall: null});
});

test("the benches stand in the axis of the nave and nobody walks through them", () => {
  const {length, width} = GALLERY.bench;
  assert.ok(GALLERY.benches.length >= 1);
  for (const z of GALLERY.benches) {
    assert.ok(z < GALLERY.portal.z - 8 && z > GALLERY.farZ + 6, "clear of the portal and of the end wall");
    assert.ok(!insideWalkable(0, z) && !insideWalkable(width / 2, z + length / 2));
    assert.ok(insideWalkable(width / 2 + ROTONDE.visitorRadius + 0.05, z), "one walks round a bench");
    const spot = clampToWalkable(0.05, z);
    assert.ok(insideWalkable(spot.x, spot.z));
  }
  // Les bancs sont loin des murs : chaque arrêt devant un mur garde sa place.
  assert.ok(width / 2 + ROTONDE.visitorRadius < GALLERY.skylight);
});

test("touching a frame chooses that frame, and the pre-reservation names it", () => {
  const ids = new Set();
  for (const module of galleryModules()) {
    const slots = gallerySlots(module);
    for (const slot of slots) {
      // Le milieu et les coins du cadre sont bien « ce cadre ».
      assert.equal(gallerySlotAt(module, slot.y, slot.z), slot.ordinal);
      assert.equal(gallerySlotAt(module, slot.y + slot.h / 2 - 0.01, slot.z - slot.w / 2 + 0.01), slot.ordinal);
      ids.add(slot.id);
    }
    // Hors de la zone d’accrochage : aucun cadre.
    assert.equal(gallerySlotAt(module, 0.3, module.z), 0);
    assert.equal(gallerySlotAt(module, DISPLAY.bottom + DISPLAY.height + 0.5, module.z), 0);
    assert.equal(gallerySlotAt(module, DISPLAY.bottom + 1, module.z + 4), 0);
    if (module.partner) assert.equal(gallerySlotAt(module, DISPLAY.bottom + 1.2, module.z), 0);
  }
  assert.equal(ids.size, contract.wallSaleableSlots);
  // La ligne « ce que j’ai choisi » tient dans la demande, dans les deux langues, et dit que le tarif est une démonstration.
  for (const lang of ["fr", "en"]) {
    const t = makeT(lang);
    const money = new Intl.NumberFormat(lang === "en" ? "en-GB" : "fr-FR", {style: "currency", currency: "EUR"});
    for (const module of galleryModules()) {
      for (const slot of gallerySlots(module)) {
        const what = t("gallery.reserveWhat", {wall: String(module.number).padStart(2, "0"), n: slot.ordinal, id: slot.id, price: money.format(galleryOffer(module.formatId).monthly)});
        assert.ok(what.length <= RESERVE_LIMITS.tried, `${slot.id} (${lang}): ${what.length} characters`);
        assert.ok(what.includes(slot.id), "the request carries the frame reference");
        assert.match(what, /d[ée]monstration/);
        const request = reservationRequest({email: "a@b.fr", name: "Essai", format: reservationFormatFor("wall"), tried: what});
        // Seuls les blancs changent : les espaces insécables du prix deviennent des espaces simples.
        assert.equal(request.tried, what.replace(/\s+/g, " "));
        assert.ok(reservationSummary(request).includes(slot.id));
        // Dans la galerie, la demande dit « emplacement choisi » ; la fiche, elle, montre la ligne sans la référence.
        assert.ok(reservationSummary(reservationRequest({...request, place: true})).includes("Emplacement choisi : " + request.tried + "."));
        const show = t("gallery.reserveShow", {wall: String(module.number).padStart(2, "0"), n: slot.ordinal, price: money.format(galleryOffer(module.formatId).monthly)});
        assert.ok(!show.includes(slot.id), "the sheet shows no internal reference");
        assert.match(show, /d[ée]monstration/);
      }
    }
  }
  assert.equal(reservationFormatFor("wall"), "frame");
  // Le moteur transmet le point touché ; la galerie choisit, puis ouvre l’image sur le cadre déjà choisi.
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /lastHit = hit\.point\.clone\(\);/);
  assert.match(engine, /\(exhibit\.pickAlways \|\| !exhibit\.filled\)\) exhibit\.pick\(lastHit\);/);
  assert.match(engine, /if \(typeof exhibit\.aim === "function"\) exhibit\.aim\(lastHit\);/);
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /if \(ordinal && ordinal !== entry\.chosen\) select\(module\.id, ordinal\);/);
  assert.match(gallery, /app\.openReserve\(\{what, show, kind: "wall"\}\)/);
  assert.match(STRINGS.fr["gallery.frameChosen"], /démonstration/);
  assert.match(STRINGS.en["gallery.frameChosen"], /demonstration/);
});

test("in the gallery the planet rises in the axis of the nave, behind the round window of the far wall", () => {
  const DEG = Math.PI / 180;
  const dir = planetDirection("galerie");
  assert.ok(Math.abs(Math.hypot(dir.x, dir.y, dir.z) - 1) < 1e-9);
  assert.ok(Math.abs(dir.x) < 1e-9 && dir.z < -0.99, "straight down the nave");
  const elevation = Math.asin(dir.y);
  const radius = planetRadius("galerie");
  assert.ok(elevation - radius > 0, "the whole globe stands above the horizon");
  // Du second banc, dans l’axe : elle est au centre de la fenêtre et l’emplit presque.
  const vantage = galleryVantage();
  assert.equal(vantage.z, GALLERY.benches[GALLERY.benches.length - 1]);
  assert.equal(roomAt(vantage.x, vantage.z), "galerie");
  const windowAt = (z, eye = ROTONDE.eye) => {
    const distance = Math.abs(GALLERY.farZ - z);
    return {centre: Math.atan2(GALLERY.window.y - eye, distance), radius: Math.atan(GALLERY.window.radius / distance), distance};
  };
  const seen = windowAt(vantage.z);
  assert.ok(Math.abs(seen.centre - elevation) < 0.2 * DEG, "centred in the window from the second bench");
  assert.ok(radius < seen.radius && radius > seen.radius * 0.85, "it nearly fills the window, with a rim of sky");
  // Partout dans l’axe de la nef, du seuil jusqu’au pied du mur du fond, on en voit une part par la fenêtre.
  const threshold = GALLERY.portal.z + galleryFront().z * 3.4;
  for (let z = threshold; z > GALLERY.farZ + 2; z -= 0.5) {
    const view = windowAt(z);
    assert.ok(Math.abs(view.centre - elevation) < view.radius + radius, `some of it shows from z = ${z}`);
    // Du second banc au mur, son centre reste dans la fenêtre : on la voit entière, puis ses anneaux.
    if (z <= vantage.z) {
      const height = ROTONDE.eye + view.distance * Math.tan(elevation);
      assert.ok(Math.abs(height - GALLERY.window.y) < GALLERY.window.radius, `its centre is in the window from z = ${z}`);
    }
  }
  // Du seuil, la fenêtre n’en montre qu’un éclat : son centre de fenêtre tombe sur le globe.
  const first = windowAt(threshold);
  assert.ok(Math.abs(first.centre - elevation) < radius);
  // Ailleurs, rien ne change : oculus de la Rotonde, parvis.
  assert.equal(planetRadius("salle"), PLANET.roomRadius);
  assert.equal(planetRadius("parvis"), PLANET.forecourtRadius);
  assert.ok(planetDirection("salle").y > 0.5);
  const sky = read("rotonde-ciel.js");
  assert.match(sky, /const here = outside \? "parvis" : app\.room === "galerie" \? "galerie" : "salle";/);
  assert.match(sky, /if \(here !== placed\) placePlanet\(here\);/);
  assert.match(sky, /planet\.scale\.setScalar\(FAR \* Math\.tan\(planetRadius\(where\)\)\);/);
});

test("clouds pass in front of the sun: slowly, smoothly, and it is sunny most of the time", () => {
  let sunny = 0;
  let veiled = 0;
  let count = 0;
  let previous = cloudPassing(0);
  assert.equal(previous, 0, "the visit opens in full sun");
  for (let t = 0; t <= 3600; t += 0.1) {
    const value = cloudPassing(t);
    assert.ok(value >= 0 && value <= 1);
    // Aucun à-coup : moins de deux centièmes par dixième de seconde.
    assert.ok(Math.abs(value - previous) < 0.02, `no jump at ${t.toFixed(1)} s`);
    previous = value;
    count++;
    if (value < 0.05) sunny++;
    if (value > 0.9) veiled++;
  }
  assert.ok(sunny / count > 0.6, "full sun more than half of the time");
  assert.ok(veiled > 0, "a cloud does veil the sun now and then");
  assert.equal(cloudPassing(1234.5), cloudPassing(1234.5));
  // La galerie ne fait passer les nuages que si l’appareil accepte le mouvement, et jamais la nuit.
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /const cloud = app\.reducedMotion \? 0 : cloudPassing\(now \/ 1000\) \* \(1 - night\);/);
});
