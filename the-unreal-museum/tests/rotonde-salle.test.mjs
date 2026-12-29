// Passe « réel 6 » : la Rotonde. Vraie nuit, colonnes reliées aux murs, blocs de carrière, dorure commune aux deux
// salles, entrée dont l’écran clair dure moins, sculptures éclairées de face.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import * as THREE from "../lib/three-0.186.1/build/three.module.js";
import {
  ENTABLATURE,
  FRAME_BORDER,
  FRAME_PROFILE,
  columnParts,
  hewnBlockFaces,
  hewnBlockGeometry,
  hewnBlockPlanes,
  mouldedFrameGeometry,
  ornateFrameParts
} from "../rotonde-decor.js";
import {ENTRANCE, GALLERY, RING, ROTONDE, columnPositions, entranceCamera} from "../rotonde-layout.mjs";
import {BAKE, bakeLamps} from "../rotonde-lumiere.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = name => readFileSync(join(root, name), "utf8");

test("a floating block is a closed quarry block: sawn faces, broken edges, a few chipped corners", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const {half, planes} = hewnBlockPlanes(seed);
    // Six faces sciées, douze arêtes abattues, deux à quatre coins partis.
    assert.ok(planes.length >= 20 && planes.length <= 22, "planes of block " + seed);
    for (const plane of planes) assert.ok(Math.abs(Math.hypot(...plane.n) - 1) < 1e-9, "unit normals");
    const faces = hewnBlockFaces(seed);
    // Presque chaque coup se voit (un éclat peut emporter un bout d’arête abattue avec lui).
    assert.ok(faces.length >= 18 && faces.length <= planes.length, "faces of block " + seed);
    const edges = new Map();
    const corners = new Set();
    for (const face of faces) {
      assert.ok(face.points.length >= 3);
      for (let i = 0; i < face.points.length; i++) {
        const a = face.points[i];
        const b = face.points[(i + 1) % face.points.length];
        const key = [a, b].map(point => point.map(value => value.toFixed(5)).join(",")).sort().join("|");
        edges.set(key, (edges.get(key) || 0) + 1);
        corners.add(a.map(value => value.toFixed(5)).join(","));
        // Le bloc tient dans son pavé d’origine : on n’ajoute pas de pierre, on en retire.
        for (let k = 0; k < 3; k++) assert.ok(Math.abs(a[k]) <= half[k] + 1e-6);
      }
      // Chaque face est plane, et tournée vers l’extérieur.
      const centre = [0, 1, 2].map(k => face.points.reduce((sum, point) => sum + point[k], 0) / face.points.length);
      assert.ok(face.normal[0] * centre[0] + face.normal[1] * centre[1] + face.normal[2] * centre[2] > 0, "faces look outward");
    }
    // Solide fermé : chaque arête est partagée par deux faces exactement, et la formule d’Euler tient.
    assert.ok([...edges.values()].every(count => count === 2), "block " + seed + " is closed");
    assert.equal(corners.size - edges.size + faces.length, 2, "Euler on block " + seed);
    // Les arêtes sont abattues de peu (un à trois centimètres pour un bloc d’un mètre), les éclats restent des éclats.
    assert.ok(half[0] === 0.5 && half[1] >= 0.36 && half[1] <= 0.51 && half[2] >= 0.4 && half[2] <= 0.55);
  }
  // La géométrie : de grandes faces planes (une normale par face), et une matière qui garde son échelle.
  const geometry = hewnBlockGeometry(THREE, 3);
  const {position, normal, uv} = geometry.attributes;
  assert.ok(position.count >= 3 * 36 && position.count === normal.count && position.count === uv.count);
  for (let i = 0; i < position.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(position, i);
    const b = new THREE.Vector3().fromBufferAttribute(position, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(position, i + 2);
    const facing = b.sub(a).cross(c.sub(a)).normalize();
    assert.ok(facing.dot(new THREE.Vector3().fromBufferAttribute(normal, i)) > 0.999, "the triangle faces its normal");
  }
  // Fini les petites facettes : plus de pavé subdivisé aux sommets déplacés.
  assert.doesNotMatch(read("rotonde-decor.js"), /BoxGeometry\(1, 0\.72 \+ random\(\) \* 0\.3, 0\.8 \+ random\(\) \* 0\.3, 3, 3, 3\)/);
});

test("in the Rotonde each column carries a projecting entablature tied to the wall; the temple keeps its own", () => {
  const box = parts => {
    const whole = new THREE.Box3();
    for (const part of parts) {
      part.computeBoundingBox();
      whole.union(part.boundingBox);
    }
    return whole;
  };
  for (const column of columnPositions()) {
    const parts = columnParts(THREE, column, {ressaut: true});
    const whole = box(parts);
    const radius = Math.hypot(column.x, column.z);
    // La poutre part de l’abaque, rejoint l’angle des murs (elle s’y encastre) et monte jusqu’au-dessus de la corniche.
    const far = Math.max(Math.hypot(whole.min.x, whole.min.z), Math.hypot(whole.max.x, whole.max.z), Math.hypot(whole.min.x, whole.max.z), Math.hypot(whole.max.x, whole.min.z));
    assert.ok(far > ROTONDE.radius - 0.35, "the entablature reaches the wall corner");
    assert.ok(Math.abs(whole.max.y - (ROTONDE.wallHeight + 0.03)) < 1e-6, "its cornice ends with the wall’s");
    assert.ok(ROTONDE.radius - radius > 2, "there is a real span to bridge");
    // Une teinte par sommet sur chaque pièce, pour fusionner le tout sous un seul marbre.
    for (const part of parts) {
      assert.ok(part.attributes.color && !part.index);
      assert.equal(part.attributes.color.count, part.attributes.position.count);
    }
    const tones = [...new Set(parts.map(part => Math.round(part.attributes.color.getX(0) * 1000) / 1000))].sort();
    assert.deepEqual(tones, [ENTABLATURE.tone, 1].sort());
  }
  assert.ok(ENTABLATURE.tone > 0.7 && ENTABLATURE.tone < 1);
  // Le temple de l’entrée porte son propre entablement : ses colonnes gardent le dé, sans teinte par sommet.
  const temple = columnParts(THREE, {x: 0, z: 6.15});
  assert.ok(temple.every(part => !part.attributes.color));
  assert.ok(Math.abs(box(temple).max.y - ROTONDE.wallHeight) < 1e-6);
  assert.ok(box(temple).max.z < 6.15 + 0.5);
  assert.match(read("rotonde-entree.js"), /columnParts\(THREE, \{x: x \/ S, z: 0\.8 \/ S\}\)\)/);
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /shafts\.push\(\.\.\.columnParts\(THREE, column, \{ressaut: true\}\)\);/);
  // Leur marbre garde un reste de clarté la nuit : ni silhouettes noires, ni pierre brûlée sous l’oculus.
  assert.match(engine, /columnMarble\.vertexColors = true;/);
  assert.match(engine, /nightGlow\.push\(\{material: columnMarble, max: 0\.16\}\);/);
});

test("one gilding for both rooms: the same mitred moulding and the same gold leaf", () => {
  // Le profil va du bord extérieur au bord de la toile.
  assert.deepEqual(FRAME_PROFILE[0], [0, 0]);
  assert.equal(FRAME_PROFILE.at(-1)[0], 1);
  for (let i = 1; i < FRAME_PROFILE.length; i++) assert.ok(FRAME_PROFILE[i][0] >= FRAME_PROFILE[i - 1][0]);
  for (const [w, h] of [[1.2, 0.9], [0.6, 1.4], [2, 2]]) {
    const geometry = mouldedFrameGeometry(THREE, w, h, FRAME_BORDER);
    geometry.computeBoundingBox();
    const {min, max} = geometry.boundingBox;
    // La moulure entoure l’ouverture, sans la couvrir, et ne s’enfonce pas dans le mur.
    assert.ok(Math.abs(max.x - (w / 2 + FRAME_BORDER)) < 1e-6 && Math.abs(max.y - (h / 2 + FRAME_BORDER)) < 1e-6);
    assert.ok(Math.abs(min.z) < 1e-9 && max.z > 0.1 && max.z < FRAME_BORDER);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(position, i);
      const b = new THREE.Vector3().fromBufferAttribute(position, i + 1);
      const c = new THREE.Vector3().fromBufferAttribute(position, i + 2);
      const middle = a.clone().add(b).add(c).divideScalar(3);
      assert.ok(Math.abs(middle.x) >= w / 2 - 1e-6 || Math.abs(middle.y) >= h / 2 - 1e-6, "nothing over the opening");
      // Aucune face ne regarde le mur.
      assert.ok(b.sub(a).cross(c.sub(a)).z > -1e-9);
    }
  }
  // Le cadre de la Rotonde : la moulure, et une applique d’or uni ; tout se fusionne.
  const parts = ornateFrameParts(THREE, 1.2, 0.9);
  assert.equal(parts.length, 4);
  for (const part of parts) assert.deepEqual(Object.keys(part.attributes).sort(), ["normal", "position", "uv"]);
  const decor = read("rotonde-decor.js");
  assert.match(decor, /export function gildedMouldingTexture\(THREE\)/);
  assert.doesNotMatch(decor, /rosettes d’angle/);
  // Les deux salles prennent la dorure au même endroit.
  const gallery = read("rotonde-galerie.js");
  assert.match(gallery, /import \{DAMASK, FRAME_PROFILE as PROFILE, damaskTexture, gildedMouldingTexture\} from "\.\/rotonde-decor\.js\?v=/);
  assert.match(gallery, /const giltMap = gildedMouldingTexture\(THREE\);/);
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /const mouldingMap = gildedMouldingTexture\(THREE\);/);
  assert.match(engine, /new THREE\.Mesh\(mergeGeometries\(ornateFrameParts\(THREE, w, h\), false\), giltMoulding\);/);
});

test("night in the Rotonde is a real night, and day does not change", () => {
  const engine = read("rotonde-pilote.js");
  const line = phase => engine.split("\n").find(text => text.startsWith(`  ${phase}: {top:`));
  const value = (text, key) => {
    const found = text.match(new RegExp("\\b" + key + ": (?:mobile \\? ([0-9.]+) : )?([0-9.]+)"));
    assert.ok(found, key);
    return {mobile: Number(found[1] ?? found[2]), desktop: Number(found[2])};
  };
  const night = line("nuit");
  const day = line("jour");
  // La nuit : peu de ciel, peu de reflets, une exposition plus basse, une rampe de corniche discrète.
  assert.ok(value(night, "hemi").desktop <= 0.07);
  assert.ok(value(night, "env").desktop <= 0.1 && value(night, "env").mobile <= 0.1);
  assert.ok(value(night, "exposure").desktop <= 0.82 && value(night, "exposure").mobile <= 0.8);
  assert.ok(value(night, "cove").desktop <= 0.34);
  // Le jour reste ce qu’il était : nettement plus clair sur chacun de ces réglages.
  assert.ok(value(day, "hemi").desktop > value(night, "hemi").desktop * 3);
  assert.ok(value(day, "env").desktop > value(night, "env").desktop * 3);
  assert.ok(value(day, "exposure").desktop > value(night, "exposure").desktop);
  // Les lampes font la salle la nuit, sans l’éclairer comme en plein jour ; de jour, leur part change à peine.
  assert.ok(BAKE.lampPeak <= 1.2);
  assert.ok(bakeLamps(1) > bakeLamps(0) * 2.5);
  assert.ok(Math.abs(bakeLamps(0) * 0.92 - 1.55 * 0.3) < 0.04, "day lamps stay where they were");
  // Sculptures : un projecteur de face, et un reste de clarté la nuit.
  assert.match(engine, /spot\.position\.set\(item\.x - item\.x \/ toCentre \* 1\.2, 4\.5, item\.z - item\.z \/ toCentre \* 1\.2\);/);
  assert.match(engine, /material\.userData\.nightFill = true;[\s\S]{0,260}nightGlow\.push\(\{material, max: 0\.2\}\);/);
});

test("the entrance’s clear screen lasts under a second, and the doors are still crossed in the light", () => {
  let above = 0;
  const steps = 4000;
  for (let i = 0; i <= steps; i++) if (entranceCamera(i / steps).flash > 0.5) above++;
  const before = above / steps * ENTRANCE.seconds;
  // Écran clair avant la salle, plus la moitié du lever du voile.
  assert.ok(before + ENTRANCE.flashOutSeconds / 2 < 1, `${(before + ENTRANCE.flashOutSeconds / 2).toFixed(2)} s`);
  assert.ok(ENTRANCE.flashOutSeconds <= 0.6);
  assert.ok(entranceCamera(1).z < 0 && entranceCamera(1).z >= -0.3, "the walk ends just past the doors");
  assert.equal(entranceCamera(1).flash, 1);
});

test("the landing page opens on its question: nothing sits above the painting", () => {
  const home = read("index.html");
  const main = home.indexOf('<main id="top">');
  const painting = home.indexOf('<section class="um-tableau"');
  const banner = home.indexOf('class="um-demo demo-banner"');
  const temple = home.indexOf('class="um-hero editorial-hero um-hero-temple"');
  assert.ok(main > 0 && painting > main && banner > painting && temple > banner, "header, painting, notice, temple");
  // Rien entre l’en-tête et la question.
  assert.equal(home.slice(main + '<main id="top">'.length, painting).trim(), "");
  // Le bandeau dit toujours la même chose, et reste annoncé aux lecteurs d’écran.
  assert.match(home, /<div class="um-demo demo-banner" role="status"><span>Les créations ajoutées restent sur votre appareil\.<\/span><\/div>/);
});

test("the room is finished: an entablature on each column, a vault that goes dark at night, a niche behind the twin portal", () => {
  // Critique n° 6, défaut n° 8 (passe « réel 11 ») : « des enclumes sombres sur les colonnes », « une voûte de
  // plein jour sur des murs de nuit », « un portail devant un mur nu », « la luciole au pied des tableaux ».
  const engine = read("rotonde-pilote.js");
  const column = columnPositions()[0];
  const parts = columnParts(THREE, column, {ressaut: true});
  const carried = parts.filter(part => part.userData.ressaut);
  const shaft = parts.filter(part => !part.userData.ressaut);
  // La poutre, sa corniche, et deux filets de laiton aux lignes de la frise des murs.
  assert.equal(carried.length, 4);
  assert.ok(shaft.length >= 6);
  const fillets = carried.filter(part => Math.abs(part.attributes.color.getZ(0) - ENTABLATURE.fillet[2]) < 1e-6);
  assert.equal(fillets.length, 2);
  assert.ok(ENTABLATURE.fillet[0] > ENTABLATURE.fillet[1] && ENTABLATURE.fillet[1] > ENTABLATURE.fillet[2], "the colour of brass");
  const heights = fillets.map(part => {
    part.computeBoundingBox();
    return (part.boundingBox.min.y + part.boundingBox.max.y) / 2;
  }).sort();
  // La frise des murs est centrée à 0,50 m sous le haut du mur, haute de 0,46 m : les filets la bordent.
  assert.ok(Math.abs(heights[0] - (ROTONDE.wallHeight - 0.73)) < 1e-6 && Math.abs(heights[1] - (ROTONDE.wallHeight - 0.27)) < 1e-6);
  assert.match(engine, /frieze\.translate\(pose\.x \+ pose\.nx \* 0\.2, ROTONDE\.wallHeight - 0\.5, pose\.z \+ pose\.nz \* 0\.2\);/);
  // L’entablement a sa matière : la nuit, il garde la clarté de la frise et de la rampe de la corniche.
  assert.match(engine, /addMesh\(mergeGeometries\(shafts\.filter\(part => !part\.userData\.ressaut\), false\), columnMarble\)\.name = "rotonde-colonnes";/);
  assert.match(engine, /const ressautMarble = columnMarble\.clone\(\);\s*nightGlow\.push\(\{material: ressautMarble, max: 0\.23\}\);/);
  assert.match(engine, /addMesh\(mergeGeometries\(shafts\.filter\(part => part\.userData\.ressaut\), false\), ressautMarble\)\.name = "rotonde-ressauts";/);
  // La voûte s’assombrit la nuit avec les murs ; la rampe de la corniche y laisse un liseré plus discret.
  const day = engine.match(/jour: \{[^}]*\}/)[0];
  const night = engine.match(/nuit: \{[^}]*\}/)[0];
  const value = (phase, key) => Number(phase.match(new RegExp(`\\b${key}: ([0-9.]+)`))[1]);
  assert.equal(value(day, "vault"), 1);
  assert.ok(value(night, "vault") >= 0.3 && value(night, "vault") <= 0.5);
  assert.ok(value(night, "cove") < 0.2 && value(night, "cove") > value(day, "cove"));
  assert.match(engine, /world\.dome\.color\.setScalar\(mix\("vault"\)\);/);
  // Le jour, le halo des lumières vives se fait discret : un mur clair ne voile plus de blanc tout un côté de la
  // salle (critique n° 6 : « de jour, son côté gauche est brûlé »). La nuit, il reste celui du néon et des lampes.
  const halo = (phase, key) => phase.match(new RegExp(`\\b${key}: (?:mobile \\? ([0-9.]+) : )?([0-9.]+)`)).slice(1).filter(Boolean).map(Number);
  assert.deepEqual(halo(night, "bloom"), [0.12, 0.18]);
  assert.ok(halo(day, "bloom").every((force, index) => force <= halo(night, "bloom")[index] / 2 && force > 0));
  assert.ok(halo(day, "bloomAt")[0] > halo(night, "bloomAt")[0] && halo(night, "bloomAt")[0] === 0.82);
  assert.match(engine, /world\.bloom\.strength = mix\("bloom"\);\s*world\.bloom\.threshold = mix\("bloomAt"\);/);
  // L’or des cadres : sa lueur propre suit le relief de la dorure (reflets clairs, creux sombres), au lieu d’une
  // teinte ambrée uniforme qui faisait lire le cadre brun la nuit. La plaque reste lisible le jour comme la nuit.
  const gilt = engine.match(/const giltMoulding = new THREE\.MeshStandardMaterial\(\{[\s\S]*?\}\);/)[0];
  assert.match(gilt, /emissive: 0xffffff,\s*emissiveMap: mouldingMap,\s*emissiveIntensity: 0\.16,/);
  assert.match(engine, /giltMoulding\.emissiveIntensity = 0\.16 \+ 0\.42 \* k;/);
  assert.match(engine, /nightGlow\.push\(\{material: mesh\.material, min: 0\.2, max: 0\.46\}\);/);
  assert.match(engine, /item\.material\.emissiveIntensity = \(item\.min \|\| 0\) \+ \(item\.max - \(item\.min \|\| 0\)\) \* k;/);
  // La luciole est la compagne de la Rotonde : dans la nef, elle s’efface.
  assert.match(read("rotonde-luciole.js"), /const hidden = app\.busy \|\| Boolean\(app\.focused\) \|\| app\.room !== "rotonde";/);
  // Derrière le portail de la nef : une niche en plein cintre, tendue comme les murs, cernée de pierre et de laiton.
  const gallery = read("rotonde-galerie.js");
  const niche = gallery.match(/const NICHE = \{half: ([0-9.]+), foot: WALL\.dadoTop, spring: ([0-9.]+), band: ([0-9.]+)\};/);
  const [half, spring] = [Number(niche[1]), Number(niche[2])];
  assert.ok(half > RING.outer + 0.8, "wider than the ring it frames");
  assert.ok(half < GALLERY.halfWidth - 1 && spring + half < GALLERY.wallHeight - 0.35, "inside the end wall, under its cornice");
  assert.match(gallery, /merged\(\[nicheBack\.rotateY\(Math\.PI\)\.translate\(0, 0, GALLERY\.nearZ - 0\.012\)\], damask, "galerie-niche", \{light: "wall"\}\);/);
  assert.match(gallery, /nicheGlow\.color\.setRGB\(1, 0\.76, 0\.48\)\.multiplyScalar\(0\.06 \+ 0\.22 \* night\);/);
});

test("the first image of the visit is the room coming out of the dark, and the nave shows its scale", () => {
  const engine = readFileSync(new URL("../rotonde-pilote.js", import.meta.url), "utf8");
  // Passe « réel 19 » : plus de portail crème à la première arrivée ; il ne se joue que sur demande.
  assert.match(engine, /const playEntrance = firstArrival && new URLSearchParams\(location\.search\)\.get\("entree"\) === "oui";/);
  assert.match(engine, /intro = \{t: 0, from: 0\.5, to: start\.pitch, rise: firstArrival\};/);
  assert.match(engine, /if \(intro\.rise\) renderer\.toneMappingExposure = world\.exposure \* \(0\.05 \+ 0\.95 \* Math\.min\(1, intro\.t \* 1\.25\) \*\* 1\.6\);/);
  assert.match(engine, /if \(!intro\?\.rise\) renderer\.toneMappingExposure = world\.exposure;/);
  // Les blocs en apesanteur gardent, la nuit, la clarté de la salle : plus de cubes noirs devant la voûte.
  assert.match(engine, /nightGlow\.push\(\{material: blockMarble, max: 0\.26\}\);/);
  // Deux silhouettes de dos dans la nef, devant un trumeau : le témoin de la hauteur des murs.
  const gallery = readFileSync(new URL("../rotonde-galerie.js", import.meta.url), "utf8");
  // (29 décembre 2026 : redessinées — bord flou, sans trou — et déplacées : aucune ne cache l’arche.)
  assert.match(gallery, /for \(const \[x, z, tall\] of \[\[-3\.5, GALLERY\.firstZ - 1\.5, 1\.74\], \[3\.5, GALLERY\.firstZ - 13\.5, 1\.66\]\]\) \{/);
  assert.match(gallery, /const figureInk = new THREE\.MeshBasicMaterial\(\{map: figureMap, transparent: true, opacity: 0\.9, depthWrite: false,/);
  assert.match(gallery, /figure\.name = "galerie-silhouette";/);
  assert.match(gallery, /for \(const figure of figures\) figure\.rotation\.y = Math\.atan2\(app\.camera\.position\.x - figure\.position\.x, app\.camera\.position\.z - figure\.position\.z\);/);
});
