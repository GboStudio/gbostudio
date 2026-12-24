import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  ARTWORKS,
  FREE_FRAMES,
  SCULPTURES,
  NEON_SIGN,
  RING,
  insideWalkable,
  clampToWalkable,
  slideMove,
  startPose,
  wallPose,
  columnPositions
} from "../rotonde-layout.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("the dedicated rotunda URL loads a separate module and keeps the classic engine", () => {
  const loader = read("engine-loader.js");
  const index = read("index.html");
  assert.match(loader, /get\("scene"\)==="rotonde"/);
  assert.match(loader, /import\("\.\/rotonde-pilote\.js\?v=/);
  assert.match(loader, /import\("\.\/engine3d\.js\?v=/);
  assert.match(index, /visitParams\.get\('scene'\)==='rotonde'/);
  assert.match(index, /\?visit=immersive/);
  assert.match(index, /VERSION DÉMONSTRATION/);
});

test("the rotunda catalog reuses the museum demo artworks and CC0 sculptures", () => {
  assert.equal(ARTWORKS.length, 5);
  assert.equal(FREE_FRAMES.length, 3);
  assert.equal(SCULPTURES.length, 3);
  assert.equal(NEON_SIGN.text, "Rotonde");
  assert.ok(Math.hypot(NEON_SIGN.x, NEON_SIGN.z) < 0.01, "the neon hangs in the axis of the portal");
  assert.ok(NEON_SIGN.y > RING.y + 0.5 && NEON_SIGN.y + NEON_SIGN.cap < RING.y + RING.inner, "the neon hangs in the upper part of the portal, under the keystone");
  const chord = 2 * Math.sqrt(RING.inner ** 2 - (NEON_SIGN.y - RING.y) ** 2);
  assert.ok(NEON_SIGN.width < chord - 0.3, "the neon fits inside the ring at the height where it hangs");
  for (const art of ARTWORKS) {
    assert.ok(readFileSync(new URL("../" + art.file.replace("./", ""), import.meta.url)).byteLength > 1000);
  }
  for (const item of SCULPTURES) {
    assert.equal(readFileSync(new URL("../" + item.file.replace("./", ""), import.meta.url)).toString("ascii", 0, 4), "glTF");
  }
});

test("the start pose is walkable and the bench, columns and walls stay solid", () => {
  const start = startPose();
  assert.equal(insideWalkable(start.x, start.z), true);
  assert.equal(insideWalkable(0, 0), false);
  assert.equal(insideWalkable(0, 8.4), false);
  const column = columnPositions()[0];
  assert.equal(insideWalkable(column.x, column.z), false);
  const pushed = clampToWalkable(0, 0);
  assert.equal(insideWalkable(pushed.x, pushed.z), true);
  const slid = slideMove(start.x, start.z, 0, -0.4);
  assert.equal(insideWalkable(slid.x, slid.z), true);
  const wall = wallPose(1);
  assert.ok(Math.hypot(wall.x, wall.z) > 7);
});

test("on the landing page, « Entrer dans le musée » opens the rotunda", () => {
  const index = read("index.html");
  const links = [...index.matchAll(/<a\b[^>]*href="([^"]*visit=immersive[^"]*)"[^>]*>/g)].map(match => match[1]);
  assert.equal(links.length, 4, "header, menu, hero and closing section");
  for (const href of links) assert.equal(href, "./?visit=immersive&amp;scene=rotonde");
  // Le clic reste intercepté sans recharger la page, et le chargeur choisit la Rotonde.
  assert.match(index, /closest\('a\[href\*="visit=immersive"\]'\)/);
  assert.match(read("engine-loader.js"), /const wantsRotonde=visitParams\.get\("scene"\)==="rotonde";/);
  // L’ancienne visite reste joignable par son adresse, et depuis le menu de la Rotonde.
  assert.match(read("rotonde-pilote.js"), /location\.href = "\.\/\?visit=immersive";/);
  const contract = JSON.parse(read("project-contract.json"));
  assert.equal(contract.landingEntryScene, "rotonde");
  assert.equal(contract.visitQuery, "visit=immersive");
});
