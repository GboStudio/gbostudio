import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {MUSEUM_OBJECTS} from "./objects-catalog.mjs?v=20261220fin3d1";
import {benchLayout} from "./origin-room-geometry.mjs?v=20261220fin3d1";
import {buildRaisedText} from "./museum-glyphs.js?v=20261219studio";
import {CUSTOM_STELE, customSteleMessage, parseNeonShare} from "./neon-share.mjs?v=20261219studio";

const END_ALONG = 0.46;
const PLINTH_TOP = 0.84;
// Messages above their own stele, on the left of the statue aisle.
// text: words, with \n for a second line. Dream Orphans draws the letters.
// style: "neon" or "gold". color: any CSS hex, for example "#2dd8e8".
// shape: "flat", "arc", "ring", "heart" or "halo".
// rotate: true turns the sign on Y. rotationSpeed is radians per second.
// scale: size of the letters. 1 is the base size; above 1 is larger.
export const MUSEUM_MESSAGES = [
  {id: "promo-gbo", text: "GBO STUDIO", x: -1.85, z: 22.2, style: "neon", color: "#2dd8e8", shape: "ring", rotate: true, rotationSpeed: 0.35, scale: 1.35},
  {id: "proposal", text: "VEUX-TU M’ÉPOUSER,\nLÉA", x: -1.85, z: 40.25, style: "neon", color: "#e85696", shape: "heart", rotate: true, rotationSpeed: 0.28, scale: 1.2}
];

const HOSTED_MODELS = [
  {id: "OBJ-015", file: "./assets/models/marble-bust-01.glb", x: 2.6, z: 22.2, height: 0.64},
  {id: "OBJ-016", file: "./assets/models/horse-statue-01.glb", x: 2.6, z: 40.25, height: 0.58},
  {id: "OBJ-017", file: "./assets/models/brass-vase-01.glb", x: 2.6, z: 50.75, height: 0.62},
  {id: "OBJ-018", file: "./assets/models/ceramic-vase-01.glb", x: -2.6, z: 71.75, height: 0.56}
];

function seatTop(mobile) {
  // Desktop walnut seat tops out at 0.595. The phone keeps the kit bench,
  // whose mesh stops at 0.45, so the same object sits on that surface.
  return mobile ? 0.45 : 0.595;
}

function placeOf(item, benches, mobile) {
  if (item.placement && item.placement !== "bench") return null;
  const bench = benches.find(entry => entry.side === item.side && entry.z === item.benchZ);
  if (!bench) return null;
  const y = seatTop(mobile) + (item.kind === "sphere" ? item.dimensionsCm.hauteur / 200 : 0);
  return {
    x: bench.x,
    y,
    z: bench.z + item.end * END_ALONG
  };
}

function lathe(THREE, points, segments) {
  return new THREE.LatheGeometry(points.map(pair => new THREE.Vector2(pair[0], pair[1])), segments);
}

function material(THREE, color, roughness, metalness, env) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: env,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
}

function grainMaps(THREE, base, variance, metal) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(64, 64);
  const rgb = [
    (base >> 16) & 255,
    (base >> 8) & 255,
    base & 255
  ];
  for (let i = 0; i < image.data.length; i += 4) {
    const n = ((i * 17 + 31) % 47) / 47;
    const d = (n - 0.5) * variance;
    image.data[i] = Math.max(18, Math.min(232, rgb[0] + d));
    image.data[i + 1] = Math.max(16, Math.min(228, rgb[1] + d * 0.92));
    image.data[i + 2] = Math.max(14, Math.min(220, rgb[2] + d * 0.8));
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(metal ? 2.4 : 3.2, metal ? 2.4 : 3.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = roughCanvas.height = 64;
  const rg = roughCanvas.getContext("2d");
  const rough = rg.createImageData(64, 64);
  for (let i = 0; i < rough.data.length; i += 4) {
    const n = 150 + ((i * 13) % 70);
    rough.data[i] = rough.data[i + 1] = rough.data[i + 2] = n;
    rough.data[i + 3] = 255;
  }
  rg.putImageData(rough, 0, 0);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.copy(map.repeat);
  roughnessMap.needsUpdate = true;
  return {map, roughnessMap};
}

function texturedMaterial(THREE, color, roughness, metalness, env, metal) {
  const maps = grainMaps(THREE, color, metal ? 18 : 22, metal);
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: maps.map,
    roughnessMap: maps.roughnessMap,
    roughness,
    metalness,
    envMapIntensity: env,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
}

function stamp(THREE, geometry, mat, items, mobile) {
  const mesh = new THREE.InstancedMesh(geometry, mat, items.length);
  mesh.castShadow = false;
  mesh.receiveShadow = !mobile;
  mesh.frustumCulled = false;
  mesh.userData.catalogIds = items.map(item => item.id);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  items.forEach((item, index) => {
    dummy.position.set(item.position.x, item.position.y, item.position.z);
    dummy.rotation.set(0, item.spin || 0, 0);
    dummy.scale.setScalar(item.scale || 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    tint.set(item.tint);
    mesh.setColorAt(index, tint);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

function sit(geometry) {
  geometry.computeBoundingBox();
  geometry.translate(0, -geometry.boundingBox.min.y, 0);
  return geometry;
}

function boxAt(THREE, sx, sy, sz, x, y, z) {
  const geometry = new THREE.BoxGeometry(sx, sy, sz);
  geometry.translate(x, y, z);
  return geometry;
}

function concat(THREE, geometries) {
  const parts = geometries.map(geometry => geometry.index ? geometry.toNonIndexed() : geometry);
  let count = 0;
  for (const geometry of parts) count += geometry.getAttribute("position").count;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  let offset = 0;
  for (const geometry of parts) {
    const pos = geometry.getAttribute("position");
    const nrm = geometry.getAttribute("normal");
    position.set(pos.array, offset * 3);
    normal.set(nrm.array, offset * 3);
    offset += pos.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  return {geometry, count};
}

function mergeTagged(THREE, chunks) {
  const parts = chunks.map(chunk => chunk.geometry.index ? chunk.geometry.toNonIndexed() : chunk.geometry);
  const spans = [];
  let triangles = 0;
  for (let index = 0; index < parts.length; index++) {
    const count = parts[index].getAttribute("position").count / 3;
    spans.push({id: chunks[index].id, start: triangles, count});
    triangles += count;
  }
  return {geometry: concat(THREE, parts).geometry, spans};
}

function cartelQuads(THREE, entries) {
  const cols = 4;
  const rows = Math.ceil(entries.length / cols);
  const cellW = 512;
  const cellH = 192;
  const canvas = document.createElement("canvas");
  canvas.width = cols * cellW;
  canvas.height = rows * cellH;
  const context = canvas.getContext("2d");
  context.fillStyle = "#8a7348";
  context.fillRect(0, 0, canvas.width, canvas.height);
  entries.forEach((entry, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = col * cellW;
    const y = row * cellH;
    const plate = context.createLinearGradient(x, y, x + cellW, y + cellH);
    plate.addColorStop(0, "#d8c49a");
    plate.addColorStop(0.42, "#c4aa78");
    plate.addColorStop(0.58, "#e0cc9e");
    plate.addColorStop(1, "#b39462");
    context.fillStyle = plate;
    context.fillRect(x + 6, y + 6, cellW - 12, cellH - 12);
    for (let i = 0; i < 28; i++) {
      context.fillStyle = "rgba(90,68,36,.05)";
      context.fillRect(x + 8, y + 10 + i * 6, cellW - 16, 1);
    }
    context.strokeStyle = "rgba(92,70,36,.45)";
    context.lineWidth = 3;
    context.strokeRect(x + 14, y + 14, cellW - 28, cellH - 28);
    context.fillStyle = "#3a2c1c";
    context.font = "500 34px Georgia, serif";
    context.fillText(String(entry.id || ""), x + 32, y + 68);
    context.fillStyle = "#2a2118";
    context.font = "400 46px Georgia, serif";
    context.fillText(String(entry.title || "").slice(0, 22), x + 32, y + 132);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.42,
    metalness: 0.58,
    envMapIntensity: 0.38,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
  const quads = entries.map((entry, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const geometry = new THREE.PlaneGeometry(0.30, 0.086);
    const uv = geometry.getAttribute("uv");
    const u0 = col / cols;
    const u1 = (col + 1) / cols;
    const vTop = 1 - row / rows;
    const vBottom = 1 - (row + 1) / rows;
    for (let vertex = 0; vertex < uv.count; vertex++) {
      const u = uv.getX(vertex);
      const v = uv.getY(vertex);
      uv.setXY(vertex, u0 + u * (u1 - u0), vBottom + v * (vTop - vBottom));
    }
    const side = Math.sign(entry.x) || 1;
    geometry.rotateX(-0.5);
    geometry.rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    geometry.translate(entry.x, entry.y, entry.z);
    return geometry;
  });
  const mesh = new THREE.Mesh(concatWithUV(THREE, quads), material);
  mesh.name = "museum-object-cartels";
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  mesh.userData.catalogSpans = entries.map((entry, index) => ({id: entry.id, start: index * 2, count: 2}));
  return mesh;
}

function concatWithUV(THREE, geometries) {
  const parts = geometries.map(geometry => geometry.index ? geometry.toNonIndexed() : geometry);
  let count = 0;
  for (const geometry of parts) count += geometry.getAttribute("position").count;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let offset = 0;
  for (const geometry of parts) {
    position.set(geometry.getAttribute("position").array, offset * 3);
    normal.set(geometry.getAttribute("normal").array, offset * 3);
    uv.set(geometry.getAttribute("uv").array, offset * 2);
    offset += geometry.getAttribute("position").count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}

function obstacle(x, z, sizeX, sizeZ) {
  return {
    minX: x - sizeX / 2,
    maxX: x + sizeX / 2,
    minZ: z - sizeZ / 2,
    maxZ: z + sizeZ / 2
  };
}

function sculptureGeometry(THREE, kind) {
  if (kind === "knot") {
    const knot = new THREE.TorusKnotGeometry(0.105, 0.03, 96, 14, 2, 3);
    const foot = new THREE.CylinderGeometry(0.07, 0.082, 0.028, 18);
    foot.translate(0, 0.014, 0);
    return sit(concat(THREE, [knot, foot]).geometry);
  }
  if (kind === "rings") {
    const left = new THREE.TorusGeometry(0.112, 0.018, 12, 36);
    left.rotateZ(0.42);
    const right = new THREE.TorusGeometry(0.112, 0.018, 12, 36);
    right.rotateX(Math.PI / 2);
    right.rotateY(0.55);
    const mid = new THREE.TorusGeometry(0.078, 0.014, 10, 28);
    mid.rotateX(0.7);
    mid.rotateZ(-0.35);
    const foot = new THREE.CylinderGeometry(0.055, 0.068, 0.024, 16);
    foot.translate(0, 0.012, 0);
    return sit(concat(THREE, [left, right, mid, foot]).geometry);
  }
  if (kind === "sphere-bronze") {
    const ball = new THREE.SphereGeometry(0.12, 28, 20);
    const foot = new THREE.CylinderGeometry(0.046, 0.058, 0.03, 16);
    foot.translate(0, -0.105, 0);
    return sit(concat(THREE, [ball, foot]).geometry);
  }
  const shaft = new THREE.CylinderGeometry(0.062, 0.078, 0.46, 6);
  shaft.translate(0, 0.25, 0);
  const cap = new THREE.CylinderGeometry(0.05, 0.064, 0.05, 6);
  cap.translate(0, 0.50, 0);
  const base = new THREE.BoxGeometry(0.18, 0.04, 0.14);
  base.translate(0, 0.02, 0);
  const chip = new THREE.BoxGeometry(0.03, 0.08, 0.04);
  chip.translate(0.055, 0.34, 0.04);
  return sit(concat(THREE, [shaft, cap, base, chip]).geometry);
}

function caseParts(THREE, item) {
  const glass = [];
  const brass = [];
  const baseH = 0.07;
  brass.push(boxAt(THREE, 0.5, baseH, 0.64, item.x, baseH / 2, item.z));
  const rise = 0.82;
  const glassY = baseH + rise / 2;
  const wallT = 0.008;
  const innerX = 0.4;
  const innerZ = 0.52;
  glass.push(boxAt(THREE, wallT, rise, innerZ, item.x - innerX / 2, glassY, item.z));
  glass.push(boxAt(THREE, wallT, rise, innerZ, item.x + innerX / 2, glassY, item.z));
  glass.push(boxAt(THREE, innerX, rise, wallT, item.x, glassY, item.z - innerZ / 2));
  glass.push(boxAt(THREE, innerX, rise, wallT, item.x, glassY, item.z + innerZ / 2));
  glass.push(boxAt(THREE, innerX, wallT, innerZ, item.x, baseH + rise, item.z));
  const post = 0.028;
  const postY = baseH + rise / 2;
  const hx = 0.2;
  const hz = 0.26;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      brass.push(boxAt(THREE, post, rise, post, item.x + sx * hx, postY, item.z + sz * hz));
    }
  }
  const topY = baseH + rise;
  brass.push(boxAt(THREE, 0.32, 0.012, 0.42, item.x, 0.42, item.z));
  brass.push(boxAt(THREE, innerX + post, post, post, item.x, topY, item.z - hz));
  brass.push(boxAt(THREE, innerX + post, post, post, item.x, topY, item.z + hz));
  brass.push(boxAt(THREE, post, post, innerZ, item.x - hx, topY, item.z));
  brass.push(boxAt(THREE, post, post, innerZ, item.x + hx, topY, item.z));
  return {glass, brass, floorY: baseH};
}

export function mountMuseumObjects({THREE, scene, mobile, customMessage = null}) {
  const benches = benchLayout();
  const placed = [];
  for (const item of MUSEUM_OBJECTS) {
    const at = placeOf(item, benches, mobile);
    if (!at) continue;
    placed.push({...item, position: at});
  }
  const group = new THREE.Group();
  group.name = "museum-objects";
  scene.add(group);

  const byKind = kind => placed.filter(item => item.kind === kind);
  const vases = byKind("vase").map((item, index) => ({
    ...item,
    tint: ["#cbb8a4", "#b7a492", "#d4c4b0"][index % 3],
    spin: index * 0.4
  }));
  const bowls = byKind("bowl").map((item, index) => ({
    ...item,
    tint: ["#8a7362", "#6f5c4e", "#9a8472"][index % 3],
    spin: index * 0.6
  }));
  const spheres = byKind("sphere").map((item, index) => ({
    ...item,
    tint: ["#6a5344", "#58483c"][index % 2]
  }));

  const plinths = [
    {x: 2.6, z: 34.6, id: "OBJ-009"},
    {x: 2.6, z: 22.2},
    {x: 2.6, z: 29.75},
    {x: 2.6, z: 40.25},
    {x: 2.6, z: 50.75},
    {x: -2.6, z: 61.25},
    {x: -2.6, z: 71.75},
    {x: -2.6, z: 82.25}
  ];
  const cases = MUSEUM_OBJECTS.filter(item => item.placement === "case");
  for (const item of cases) {
    bowls.push({
      ...item,
      position: {x: item.x, y: 0.426, z: item.z},
      tint: "#9a8472",
      spin: 0.4,
      scale: 1.15
    });
  }

  const vaseGeo = lathe(THREE, [
    [0.016, 0], [0.034, 0.008], [0.046, 0.018], [0.068, 0.055],
    [0.074, 0.09], [0.07, 0.125], [0.052, 0.165], [0.034, 0.195],
    [0.03, 0.214], [0.036, 0.226], [0.028, 0.232]
  ], 28);
  const bowlGeo = lathe(THREE, [
    [0.014, 0], [0.04, 0.008], [0.062, 0.018], [0.084, 0.038],
    [0.09, 0.058], [0.078, 0.074], [0.058, 0.082], [0.05, 0.078]
  ], 28);
  const sphereGeo = new THREE.SphereGeometry(0.055, 24, 16);

  const ceramic = texturedMaterial(THREE, 0xd4c2ae, 0.62, 0.04, 0.28, false);
  const stoneware = texturedMaterial(THREE, 0x9a7d68, 0.58, 0.08, 0.3, false);
  const bronzeMat = texturedMaterial(THREE, 0x7a5c42, 0.34, 0.72, 0.46, true);
  const stone = texturedMaterial(THREE, 0xe0d8cc, 0.7, 0.04, 0.26, false);
  const monolithMat = texturedMaterial(THREE, 0xcfc4b6, 0.58, 0.06, 0.3, false);
  const brassMat = texturedMaterial(THREE, 0xa88852, 0.28, 0.78, 0.5, true);
  // Transmission re-renders the whole room and pushed the desktop past 200
  // draw calls. Both devices use a faint alpha, which is what the phone needs.
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xb7c4c8,
    roughness: 0.18,
    metalness: 0.02,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    envMapIntensity: 0.48,
    emissive: 0x000000,
    emissiveIntensity: 0
  });

  const vaseMesh = stamp(THREE, vaseGeo, ceramic, vases, mobile);
  const bowlMesh = stamp(THREE, bowlGeo, stoneware, bowls, mobile);
  const sphereMesh = stamp(THREE, sphereGeo, bronzeMat, spheres, mobile);
  vaseMesh.name = "museum-objects-ceramic";
  bowlMesh.name = "museum-objects-stoneware";
  sphereMesh.name = "museum-objects-bronze";
  group.add(vaseMesh, bowlMesh, sphereMesh);

  const plinthGeo = new THREE.BoxGeometry(0.5, PLINTH_TOP, 0.5);
  const plinthMesh = stamp(THREE, plinthGeo, stone, plinths.map((item, index) => ({
    ...item,
    id: item.id || MUSEUM_OBJECTS.find(entry => entry.placement === "sculpture" && entry.x === item.x && entry.z === item.z)?.id || "",
    position: {x: item.x, y: PLINTH_TOP / 2, z: item.z},
    tint: ["#e4ded6", "#d8d2c8", "#cfc8bd"][index % 3]
  })), mobile);
  plinthMesh.name = "museum-plinths";
  group.add(plinthMesh);

  const bronzeParts = [];
  const monolithParts = [];
  for (const item of MUSEUM_OBJECTS.filter(entry => entry.placement === "sculpture").map(entry => entry.id === "OBJ-009" ? {...entry, x: 2.6, z: 34.6} : entry).filter(entry => entry.z >= 16.55)) {
    const geometry = sculptureGeometry(THREE, item.kind);
    geometry.translate(item.x, PLINTH_TOP, item.z);
    if (item.kind === "monolith") monolithParts.push({geometry, id: item.id});
    else bronzeParts.push({geometry, id: item.id});
  }
  let bronzeMesh = null;
  let monolithMesh = null;
  if (bronzeParts.length) {
    const bronze = mergeTagged(THREE, bronzeParts);
    bronzeMesh = new THREE.Mesh(bronze.geometry, texturedMaterial(THREE, 0x7a5c42, 0.32, 0.74, 0.48, true));
    bronzeMesh.name = "museum-sculptures-bronze";
    bronzeMesh.castShadow = false;
    bronzeMesh.receiveShadow = !mobile;
    bronzeMesh.frustumCulled = false;
    bronzeMesh.userData.catalogSpans = bronze.spans;
    group.add(bronzeMesh);
  }
  if (monolithParts.length) {
    const monolith = mergeTagged(THREE, monolithParts);
    monolithMesh = new THREE.Mesh(monolith.geometry, monolithMat);
    monolithMesh.name = "museum-sculptures-monolith";
    monolithMesh.castShadow = false;
    monolithMesh.receiveShadow = !mobile;
    monolithMesh.frustumCulled = false;
    monolithMesh.userData.catalogId = monolithParts[0].id;
    group.add(monolithMesh);
  }

  const caseChunks = [];
  for (const item of cases) {
    const parts = caseParts(THREE, item);
    caseChunks.push({geometry: concat(THREE, parts.glass).geometry, id: item.id, glass: true});
    caseChunks.push({geometry: concat(THREE, parts.brass).geometry, id: item.id, glass: false});
  }
  const glassChunks = caseChunks.filter(chunk => chunk.glass);
  const brassChunks = caseChunks.filter(chunk => !chunk.glass);
  const glassJoined = concat(THREE, glassChunks.map(chunk => chunk.geometry));
  const brassJoined = concat(THREE, brassChunks.map(chunk => chunk.geometry));
  const caseJoined = concat(THREE, [glassJoined.geometry, brassJoined.geometry]);
  caseJoined.geometry.addGroup(0, glassJoined.count, 0);
  caseJoined.geometry.addGroup(glassJoined.count, brassJoined.count, 1);
  const caseTagged = mergeTagged(THREE, [...glassChunks, ...brassChunks]);
  const caseMesh = new THREE.Mesh(caseJoined.geometry, [glassMat, brassMat]);
  caseMesh.userData.catalogSpans = caseTagged.spans;
  caseMesh.name = "museum-vitrines";
  caseMesh.castShadow = false;
  caseMesh.receiveShadow = !mobile;
  caseMesh.frustumCulled = false;
  caseMesh.renderOrder = 2;
  group.add(caseMesh);

  for (const item of MUSEUM_OBJECTS) {
    if (!item.id) continue;
    const marker = new THREE.Object3D();
    const y = item.placement === "sculpture" ? PLINTH_TOP : item.placement === "case" ? 0.07 : 0;
    marker.position.set(item.x || 0, y, item.z || 0);
    if (item.placement === "bench" || !item.placement) {
      const found = placed.find(entry => entry.id === item.id);
      if (!found) continue;
      marker.position.set(found.position.x, found.position.y, found.position.z);
    }
    marker.userData.catalogId = item.id;
    group.add(marker);
  }

  const cartelEntries = [];
  for (const item of placed) {
    const side = Math.sign(item.position.x) || 1;
    cartelEntries.push({
      id: item.id,
      title: item.title,
      x: item.position.x - side * 0.16,
      y: seatTop(mobile) + 0.08,
      z: item.position.z
    });
  }
  for (const item of MUSEUM_OBJECTS) {
    if (item.placement !== "sculpture" && item.placement !== "case" && item.placement !== "hosted") continue;
    const at = item.id === "OBJ-009" ? {x: 2.6, z: 34.6} : {x: item.x, z: item.z};
    if (Number(at.z) < 16.55) continue;
    const side = Math.sign(at.x) || 1;
    const onPlinth = item.placement === "sculpture" || item.placement === "hosted";
    cartelEntries.push({
      id: item.id,
      title: item.title,
      x: at.x - side * (onPlinth ? 0.38 : 0.36),
      y: onPlinth ? 0.72 : 0.28,
      z: at.z
    });
  }
  const cartelMesh = cartelQuads(THREE, cartelEntries);
  cartelMesh.receiveShadow = !mobile;
  group.add(cartelMesh);

  const obstacles = placed.map(item => {
    const radius = item.kind === "bowl" ? 0.09 : item.kind === "sphere" ? 0.07 : 0.08;
    return obstacle(item.position.x, item.position.z, radius * 2, radius * 2);
  });
  for (const item of plinths) obstacles.push(obstacle(item.x, item.z, 0.5, 0.5));
  for (const message of MUSEUM_MESSAGES) obstacles.push(obstacle(message.x, message.z, 0.38, 0.66));
  const share = parseNeonShare(typeof location === "undefined" ? "" : location.search);
  const initialCustom = customMessage || (share.arrival ? customSteleMessage(share.state) : null);
  if (initialCustom) obstacles.push(obstacle(CUSTOM_STELE.x, CUSTOM_STELE.z, 0.38, 0.66));
  for (const item of cases) obstacles.push(obstacle(item.x, item.z, 0.5, 0.64));
  const clickable = [vaseMesh, bowlMesh, sphereMesh, plinthMesh, caseMesh, cartelMesh];
  if (bronzeMesh) clickable.push(bronzeMesh);
  if (monolithMesh) clickable.push(monolithMesh);

  const started = new Set();
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  function approach(x, z, addMesh) {
    for (const item of HOSTED_MODELS) {
      if (started.has(item.id)) continue;
      const dx = x - item.x;
      const dz = z - item.z;
      if (dx * dx + dz * dz > 64) continue;
      started.add(item.id);
      loader.load(item.file, gltf => {
        const root = gltf.scene;
        root.traverse(obj => {
          if (!obj.isMesh) return;
          obj.castShadow = false;
          obj.frustumCulled = true;
          obj.userData.catalogId = item.id;
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of materials) {
            if (!mat) continue;
            if (mat.emissive) mat.emissive.setHex(0x24180e);
            mat.emissiveIntensity = 0.04;
            if (mat.roughness < 0.22) mat.roughness = 0.28;
            if (mat.metalness > 0.78) mat.metalness = 0.7;
            mat.envMapIntensity = Math.min(Math.max(mat.envMapIntensity || 0.36, 0.42), 0.62);
          }
        });
        const probe = new THREE.Box3().setFromObject(root);
        const height = probe.getSize(new THREE.Vector3()).y || 1;
        root.scale.setScalar(item.height / height);
        root.updateMatrixWorld(true);
        const fitted = new THREE.Box3().setFromObject(root);
        const center = fitted.getCenter(new THREE.Vector3());
        root.position.x += item.x - center.x;
        root.position.z += item.z - center.z;
        root.position.y += PLINTH_TOP - fitted.min.y;
        group.add(root);
        root.traverse(obj => {
          if (obj.isMesh) addMesh(obj);
        });
      });
    }
  }
  const raised = mountRaisedMessages(THREE, group, initialCustom);
  const signs = raised.signs;
  function ensureCustomStele(state) {
    const message = customSteleMessage(state || parseNeonShare(location.search).state);
    const handle = raised.ensureCustom(message);
    if (!obstacles.some(box => box.minX < CUSTOM_STELE.x && box.maxX > CUSTOM_STELE.x && box.minZ < CUSTOM_STELE.z && box.maxZ > CUSTOM_STELE.z)) {
      obstacles.push(obstacle(CUSTOM_STELE.x, CUSTOM_STELE.z, 0.38, 0.66));
    }
    return handle;
  }
  function updateCustomStele(state) {
    return raised.updateCustom(customSteleMessage(state));
  }
  return {group, obstacles, placed, clickable, approach, signs, ensureCustomStele, updateCustomStele, customStele: raised.custom};
}

function plainGeometry(THREE, geom) {
  const src = geom.index ? geom.toNonIndexed() : geom;
  const plain = new THREE.BufferGeometry();
  plain.setAttribute("position", src.getAttribute("position"));
  if (!src.getAttribute("normal")) src.computeVertexNormals();
  plain.setAttribute("normal", src.getAttribute("normal"));
  return plain;
}

function signMaterial(THREE, message) {
  const color = new THREE.Color(message.color || "#e8b85a");
  const neon = message.style !== "gold";
  const material = new THREE.MeshStandardMaterial({
    color: neon ? color.clone().multiplyScalar(0.22) : color,
    emissive: color,
    emissiveIntensity: neon ? 0.62 : 0.16,
    roughness: neon ? 0.28 : 0.32,
    metalness: neon ? 0.15 : 0.78,
    envMapIntensity: neon ? 0.2 : 0.4,
    side: THREE.DoubleSide
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      "gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.78));\n#include <tonemapping_fragment>"
    );
  };
  material.customProgramCacheKey = () => "museum-sign-" + (neon ? "neon" : "gold") + "-" + color.getHexString();
  return material;
}

function heartGeometry(THREE, size) {
  const points = [];
  for (let i = 0; i <= 56; i++) {
    const t = (i / 56) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    points.push(new THREE.Vector3(x * size, y * size, 0));
  }
  const curve = new THREE.CatmullRomCurve3(points, true);
  return new THREE.TubeGeometry(curve, 56, size * 1.15, 6, true);
}

function shapeGeometry(THREE, shape, width, height) {
  if (shape === "ring") {
    const radius = Math.max(width * 0.62, height * 0.95);
    const outer = new THREE.TorusGeometry(radius, 0.012, 6, 36);
    const inner = new THREE.TorusGeometry(radius * 0.9, 0.006, 6, 36);
    const merged = mergeGeometries([plainGeometry(THREE, outer), plainGeometry(THREE, inner)], false);
    outer.dispose();
    inner.dispose();
    return merged;
  }
  if (shape === "heart") {
    const geom = heartGeometry(THREE, Math.max(0.012, width * 0.016));
    geom.computeBoundingBox();
    const box = geom.boundingBox;
    geom.translate(0, -(box.min.y + box.max.y) / 2, -0.02);
    return geom;
  }
  if (shape === "halo") {
    const geom = new THREE.TorusGeometry(Math.max(width, 0.28) * 0.55, 0.01, 6, 36);
    geom.rotateX(Math.PI / 2);
    return geom;
  }
  return null;
}

function disposeTree(node) {
  if (!node) return;
  const materials = new Set();
  node.traverse(child => {
    if (child.geometry) child.geometry.dispose();
    const list = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
    for (const mat of list) materials.add(mat);
  });
  for (const mat of materials) mat.dispose();
}

function fillSpinner(THREE, spinner, message, material) {
  const steleH = 1.08;
  const lines = String(message.text || "").split("\n").filter(Boolean);
  const scale = Number(message.scale) > 0 ? Number(message.scale) : 1;
  const cap = 0.078 * scale;
  const arc = message.shape === "arc";
  const letters = [];
  let maxW = 0.2;
  const lineH = cap * 1.28;
  lines.forEach((line, lineIndex) => {
    const chars = [...line.normalize("NFC")];
    const widths = chars.map(ch => buildRaisedText(THREE, ch, cap, 0).width || cap * 0.35);
    const total = widths.reduce((sum, w) => sum + w, 0);
    maxW = Math.max(maxW, total);
    const radius = Math.max(0.55, total * 0.85);
    let cursor = -total / 2;
    const yBase = steleH + 0.06 + lineH * (lines.length - lineIndex - 0.2);
    chars.forEach((ch, index) => {
      const built = buildRaisedText(THREE, ch, cap, 0);
      const mid = cursor + widths[index] / 2;
      built.parts.forEach(geom => {
        if (arc) {
          const angle = mid / radius;
          geom.translate(-mid, 0, 0);
          geom.rotateZ(-angle);
          geom.translate(Math.sin(angle) * radius, yBase + radius * (1 - Math.cos(angle)), 0);
        } else {
          geom.translate(cursor, yBase, 0);
        }
        letters.push(plainGeometry(THREE, geom));
        geom.dispose();
      });
      cursor += widths[index];
    });
  });
  if (!letters.length) return false;
  const letterGeom = mergeGeometries(letters, false);
  letters.forEach(part => part.dispose());
  if (!letterGeom) return false;
  const text = new THREE.Mesh(letterGeom, material);
  text.name = "museum-message-text-" + message.id;
  spinner.add(text);
  const textHeight = lineH * Math.max(lines.length, 1);
  const decor = shapeGeometry(THREE, message.shape, maxW, textHeight);
  if (decor) {
    const ornament = new THREE.Mesh(decor, material);
    ornament.name = "museum-message-shape-" + message.id;
    ornament.position.y = steleH + 0.06 + textHeight * 0.48;
    if (message.shape === "heart") ornament.position.y = steleH + 0.12 + textHeight + 0.28;
    if (message.shape === "halo") ornament.position.y = steleH + 0.06 + textHeight + 0.05;
    spinner.add(ornament);
  }
  if (message.style !== "gold") {
    const glow = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(maxW, 0.3) * 0.42, 0.018, 6, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(message.color || "#2dd8e8"),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        toneMapped: true
      })
    );
    glow.name = "museum-message-halo-" + message.id;
    glow.position.y = steleH + 0.06 + textHeight * 0.42;
    glow.scale.set(1.15, 0.72, 1);
    spinner.add(glow);
  }
  return true;
}

function buildMessageSign(THREE, group, stone, message) {
  const steleH = 1.08;
  const material = signMaterial(THREE, message);
  const stele = new THREE.Mesh(new THREE.BoxGeometry(0.62, steleH, 0.34), stone);
  stele.position.set(0, steleH / 2, 0);
  stele.name = "museum-message-stele-" + message.id;
  const spinner = new THREE.Group();
  spinner.name = "museum-message-spin-" + message.id;
  if (!fillSpinner(THREE, spinner, message, material)) {
    stele.geometry.dispose();
    material.dispose();
    return null;
  }
  const root = new THREE.Group();
  root.name = "museum-message-" + message.id;
  root.add(stele, spinner);
  root.position.set(message.x, 0, message.z);
  // Local +Z faces +X, toward the aisle, at load.
  root.rotation.y = Math.PI / 2;
  root.frustumCulled = false;
  group.add(root);
  const sign = {
    spinner,
    rotate: message.rotate === true,
    speed: Number(message.rotationSpeed) || 0.35,
    root,
    material
  };
  return sign;
}

function rebuildSpinner(THREE, sign, message) {
  const spinner = sign.spinner;
  const stale = spinner.children.slice();
  const materials = new Set();
  for (const child of stale) {
    spinner.remove(child);
    child.traverse(node => {
      if (node.geometry) node.geometry.dispose();
      const list = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
      for (const mat of list) materials.add(mat);
    });
  }
  for (const mat of materials) mat.dispose();
  const material = signMaterial(THREE, message);
  sign.material = material;
  fillSpinner(THREE, spinner, message, material);
  sign.rotate = message.rotate === true;
  sign.speed = Number(message.rotationSpeed) || 0.35;
  if (!sign.rotate) spinner.rotation.y = 0;
}

function mountRaisedMessages(THREE, group, customMessage) {
  const stone = new THREE.MeshStandardMaterial({
    color: 0xd8d2c8, roughness: 0.62, metalness: 0.02, envMapIntensity: 0.22
  });
  const signs = [];
  for (const message of MUSEUM_MESSAGES) {
    const sign = buildMessageSign(THREE, group, stone, message);
    if (sign) signs.push(sign);
  }
  let custom = null;
  function ensureCustom(message) {
    if (custom) {
      rebuildSpinner(THREE, custom, message);
      return custom;
    }
    custom = buildMessageSign(THREE, group, stone, message);
    if (custom) signs.push(custom);
    return custom;
  }
  function updateCustom(message) {
    return ensureCustom(message);
  }
  if (customMessage) ensureCustom(customMessage);
  return {signs, ensureCustom, updateCustom, get custom() { return custom; }};
}
