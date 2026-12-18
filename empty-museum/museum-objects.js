import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {MUSEUM_OBJECTS} from "./objects-catalog.mjs?v=20261217cc0";
import {benchLayout} from "./origin-room-geometry.mjs?v=20261211murs";

const END_ALONG = 0.46;
const PLINTH_TOP = 0.84;
// Raised letters in front of a statue. Change `text` here. Keep it short.
// x and z match the statue plinth. The letters face the aisle.
export const MUSEUM_MESSAGES = [
  {id: "promo-gbo", text: "GBO STUDIO", x: 2.6, z: 22.2, y: 1.02},
  {id: "proposal", text: "VEUX-TU M'EPOUSER", x: 2.6, z: 40.25, y: 1.02}
];

const HOSTED_MODELS = [
  {id: "OBJ-015", file: "./assets/models/marble-bust-01.glb", x: 2.6, z: 22.2, height: 0.4},
  {id: "OBJ-016", file: "./assets/models/horse-statue-01.glb", x: 2.6, z: 40.25, height: 0.36},
  {id: "OBJ-017", file: "./assets/models/brass-vase-01.glb", x: 2.6, z: 50.75, height: 0.4},
  {id: "OBJ-018", file: "./assets/models/ceramic-vase-01.glb", x: -2.6, z: 71.75, height: 0.36}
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
  context.fillStyle = "#cbbfae";
  context.fillRect(0, 0, canvas.width, canvas.height);
  entries.forEach((entry, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = col * cellW;
    const y = row * cellH;
    context.fillStyle = "#f4efe6";
    context.fillRect(x + 4, y + 4, cellW - 8, cellH - 8);
    context.fillStyle = "#1a1612";
    context.font = "700 64px Arial, sans-serif";
    context.fillText(entry.id, x + 28, y + 74);
    context.font = "600 46px Arial, sans-serif";
    context.fillText(String(entry.title || "").slice(0, 22), x + 28, y + 140);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.02,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
  const quads = entries.map((entry, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const geometry = new THREE.PlaneGeometry(0.28, 0.1);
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
  if (kind === "knot") return sit(new THREE.TorusKnotGeometry(0.1, 0.028, 40, 8, 2, 3));
  if (kind === "rings") {
    const left = new THREE.TorusGeometry(0.11, 0.016, 8, 22);
    left.rotateZ(0.4);
    const right = new THREE.TorusGeometry(0.11, 0.016, 8, 22);
    right.rotateX(Math.PI / 2);
    right.rotateY(0.5);
    const merged = concat(THREE, [left, right]).geometry;
    return sit(merged);
  }
  if (kind === "sphere-bronze") return sit(new THREE.SphereGeometry(0.12, 18, 12));
  return sit(new THREE.BoxGeometry(0.16, 0.48, 0.12));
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

export function mountMuseumObjects({THREE, scene, mobile}) {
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
    {x: 2.3, z: 11.7},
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
    [0.018, 0], [0.04, 0.012], [0.07, 0.07], [0.066, 0.13], [0.038, 0.19], [0.026, 0.22]
  ], 18);
  const bowlGeo = lathe(THREE, [
    [0.018, 0], [0.055, 0.015], [0.082, 0.045], [0.05, 0.078]
  ], 18);
  const sphereGeo = new THREE.SphereGeometry(0.055, 18, 12);

  const ceramic = material(THREE, 0xffffff, 0.94, 0, 0.05);
  const stoneware = material(THREE, 0xffffff, 0.82, 0.04, 0.06);
  const bronzeMat = material(THREE, 0xffffff, 0.58, 0.55, 0.16);
  const stone = material(THREE, 0xd5cfc6, 0.9, 0.02, 0.05);
  const monolithMat = material(THREE, 0xb7aea4, 0.86, 0.03, 0.05);
  const brassMat = material(THREE, 0x8a7348, 0.46, 0.62, 0.22);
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
    id: MUSEUM_OBJECTS.find(entry => entry.placement === "sculpture" && entry.x === item.x && entry.z === item.z)?.id || "",
    position: {x: item.x, y: PLINTH_TOP / 2, z: item.z},
    tint: ["#e4ded6", "#d8d2c8", "#cfc8bd"][index % 3]
  })), mobile);
  plinthMesh.name = "museum-plinths";
  group.add(plinthMesh);

  const bronzeParts = [];
  const monolithParts = [];
  for (const item of MUSEUM_OBJECTS.filter(entry => entry.placement === "sculpture")) {
    const geometry = sculptureGeometry(THREE, item.kind);
    geometry.translate(item.x, PLINTH_TOP, item.z);
    if (item.kind === "monolith") monolithParts.push({geometry, id: item.id});
    else bronzeParts.push({geometry, id: item.id});
  }
  let bronzeMesh = null;
  let monolithMesh = null;
  if (bronzeParts.length) {
    const bronze = mergeTagged(THREE, bronzeParts);
    bronzeMesh = new THREE.Mesh(bronze.geometry, material(THREE, 0x6a5344, 0.56, 0.58, 0.14));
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
    const side = Math.sign(item.x) || 1;
    const onPlinth = item.placement === "sculpture" || item.placement === "hosted";
    cartelEntries.push({
      id: item.id,
      title: item.title,
      x: item.x - side * (onPlinth ? 0.38 : 0.36),
      y: onPlinth ? 0.72 : 0.28,
      z: item.z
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
            if (mat.emissive) mat.emissive.setHex(0x1c1610);
            mat.emissiveIntensity = 0.035;
            if (mat.roughness < 0.35) mat.roughness = 0.4;
            if (mat.metalness > 0.55) mat.metalness = 0.45;
            mat.envMapIntensity = Math.min(Math.max(mat.envMapIntensity || 0.2, 0.24), 0.36);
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
  mountRaisedMessages(THREE, group);
  return {group, obstacles, placed, clickable, approach};
}

const GLYPHS = {
  " ": [],
  "'": ["00100","00100","00000","00000","00000","00000","00000"],
  "-": ["00000","00000","00000","11111","00000","00000","00000"],
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01111","10000","10000","10000","10000","10000","01111"],
  D: ["11110","10001","10001","10001","10001","10001","11110"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  G: ["01111","10000","10000","10111","10001","10001","01111"],
  I: ["11111","00100","00100","00100","00100","00100","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"],
  V: ["10001","10001","10001","10001","10001","01010","00100"],
  X: ["10001","10001","01010","00100","01010","10001","10001"],
  Y: ["10001","10001","01010","00100","00100","00100","00100"]
};

function mountRaisedMessages(THREE, group) {
  const cell = 0.012;
  const depth = 0.014;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xb8924a, roughness: 0.42, metalness: 0.55, envMapIntensity: 0.35
  });
  for (const message of MUSEUM_MESSAGES) {
    const letters = message.text.toUpperCase().split("");
    const boxes = [];
    let cursor = 0;
    for (const letter of letters) {
      const rows = GLYPHS[letter] || GLYPHS[" "];
      if (!rows.length) { cursor += cell * 3; continue; }
      rows.forEach((row, rowIndex) => {
        for (let col = 0; col < row.length; col++) {
          if (row[col] !== "1") continue;
          const box = new THREE.BoxGeometry(cell * 0.92, cell * 0.92, depth);
          box.translate(cursor + col * cell, (6 - rowIndex) * cell, 0);
          boxes.push(box);
        }
      });
      cursor += cell * 6;
    }
    if (!boxes.length) continue;
    let vertices = 0;
    for (const box of boxes) vertices += box.attributes.position.count;
    const positions = new Float32Array(vertices * 3);
    const normals = new Float32Array(vertices * 3);
    let write = 0;
    for (const box of boxes) {
      const p = box.attributes.position;
      const n = box.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        positions.set([p.getX(i), p.getY(i), p.getZ(i)], write * 3);
        normals.set([n.getX(i), n.getY(i), n.getZ(i)], write * 3);
        write++;
      }
      box.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.translate(-cursor / 2, 0, 0);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = "museum-message-" + message.id;
    mesh.position.set(message.x - 0.38, message.y, message.z);
    mesh.rotation.y = -Math.PI / 2;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
  }
}
