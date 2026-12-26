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
import {tourOrder} from "../rotonde-viral.mjs";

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
  // (26 décembre 2026 : « Napouléonne », accrochée à la demande du propriétaire, prend le huitième mur à la
  // place du troisième cadre libre. Cinq œuvres de démonstration, la sienne, deux places libres.)
  assert.equal(ARTWORKS.length, 6);
  assert.equal(FREE_FRAMES.length, 2);
  assert.deepEqual(ARTWORKS.at(-1), {id: "napouleonne", title: "Napouléonne", artist: "GBO Studio", file: "./assets/demo-artworks/napouleonne.webp", wall: 7, w: 1.4, h: 1.94});
  assert.equal(new Set([...ARTWORKS, ...FREE_FRAMES].map(item => item.wall)).size, 8, "one work or one free place per wall");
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
  const entrance = "./?visit=immersive&amp;scene=rotonde";
  // L’en-tête, le menu, le tableau de prénom, l’essai de l’artiste (« La voir dans le musée », passe « réel 16 »),
  // le temple et la section finale ouvrent la Rotonde ; deux portes mènent droit devant un mur de sa galerie.
  assert.equal(links.filter(href => href === entrance).length, 6);
  assert.deepEqual(links.filter(href => href !== entrance), [entrance + "&amp;oeuvre=mur-07", entrance + "&amp;oeuvre=mur-01"]);
  const stops = new Set(tourOrder("galerie"));
  for (const id of ["mur-07", "mur-01"]) assert.ok(stops.has(id), id + " is a stop of the gallery");
  // Le clic reste intercepté sans recharger la page, et le chargeur choisit la Rotonde.
  assert.match(index, /closest\('a\[href\*="visit=immersive"\]'\)/);
  assert.match(read("engine-loader.js"), /const wantsRotonde=visitParams\.get\("scene"\)==="rotonde";/);
  // L’ancienne visite reste joignable par son adresse, et depuis le menu de la Rotonde.
  assert.match(read("rotonde-pilote.js"), /location\.href = "\.\/\?visit=immersive";/);
  const contract = JSON.parse(read("project-contract.json"));
  assert.equal(contract.landingEntryScene, "rotonde");
  assert.equal(contract.visitQuery, "visit=immersive");
});

test("the view is reframed whenever the label changes size, and comes back when it folds", () => {
  // Critique n° 6 : après « Plus », la vue restait reculée (le mur coupé en haut, le sol sur la moitié de
  // l’écran). Un recadrage ne partait pas tant que le précédent n’était pas fini, et un cartel refait (une
  // image posée, un mur peint) ne recadrait rien (passe « réel 9 »).
  const engine = read("rotonde-pilote.js");
  // Un recadrage peut en interrompre un autre, jamais le trajet vers une œuvre.
  assert.match(engine, /if \(!focused \|\| clip \|\| zoom > 1\.01 \|\| !travelling \|\| \(!travelling\.done && !travelling\.reframe\)\) return;/);
  assert.match(engine, /glideTo\(pose\);\s*travelling\.reframe = true;/);
  // Déjà au bon endroit : on ne repart pas (ni mouvement, ni mise au point perdue).
  assert.match(engine, /if \(to && Math\.hypot\(pose\.x - to\.x, pose\.z - to\.z\) < 0\.02 && Math\.abs\(pose\.pitch - to\.pitch\) < 0\.004 && Math\.abs\(\(pose\.lens\?\.y \|\| 0\) - \(to\.lens\?\.y \|\| 0\)\) < 0\.004\) return;/);
  // Déplier, replier, refaire le cartel : trois occasions de recadrer.
  assert.match(engine, /labelActions\(!open\);\s*reframe\(\);/);
  assert.match(engine, /if \(focused\?\.id === exhibit\.id\) reframe\(\);\s*\}\s*\n\s*\/\*\* Met à jour le seul texte du cartel ouvert/);
  // Mettre à jour le seul texte du cartel ne déplace pas la vue.
  const refresh = engine.slice(engine.indexOf("function refreshCartel(exhibit)"), engine.indexOf("function refreshCartel(exhibit)") + 700);
  assert.doesNotMatch(refresh, /reframe\(\)/);
});
