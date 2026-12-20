/**
 * Compact geometry for the marble trial: one stone shell, instanced
 * pilasters, benches, spot heads and empty frames. Draw calls stay low
 * enough for a phone. The rollback flag lives in origin-room-look.js.
 *
 * When the modelled kit loads, its pieces replace the box stand-ins at the
 * same positions. Collider sizes stay in origin-room-geometry.mjs.
 */
import {mergeGeometries, mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {instancingSupported, instancedDrawAccepted, mergedFrom} from "./physical-gallery-v3.js?v=20261205finitions3";
import {
  FRAME,
  PILASTER,
  wallInnerFaceX,
  originPilasters,
  benchLayout,
  flagshipBenches
} from "./origin-room-geometry.mjs?v=20261220fin3d1";
import { HALL_END_Z } from "./origin-hall-layout.mjs?v=20261220fin3d1";
import {CC0_FRAME} from "./assets/models/cc0-frame-parts.js?v=20261219stele";

const KIT_URL = "./assets/kit/origin-kit.glb";
const PLINTH_MODULE = 2;
const CORNICE_Y = 6.08;
const PANEL_Y = 0.18;
const PANEL_WIDE = 4.08;
const PANEL_NARROW = 0.92;

function placedBox(THREE, w, h, d, x, y, z) {
  const geom = new THREE.BoxGeometry(w, h, d);
  geom.translate(x, y, z);
  return geom;
}

function frameRing(THREE, outerW, outerH, innerW, innerH, depth, bevel) {
  const shape = new THREE.Shape();
  shape.moveTo(-outerW / 2, -outerH / 2);
  shape.lineTo(outerW / 2, -outerH / 2);
  shape.lineTo(outerW / 2, outerH / 2);
  shape.lineTo(-outerW / 2, outerH / 2);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-innerW / 2, -innerH / 2);
  hole.lineTo(-innerW / 2, innerH / 2);
  hole.lineTo(innerW / 2, innerH / 2);
  hole.lineTo(innerW / 2, -innerH / 2);
  hole.closePath();
  shape.holes.push(hole);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: Math.min(0.012, depth * 0.45),
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
    steps: 1
  });
  geom.computeBoundingBox();
  geom.translate(0, 0, FRAME.backLocalZ - geom.boundingBox.min.z);
  return geom;
}

function leafGeometry(THREE) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.006);
  shape.bezierCurveTo(0.018, -0.004, 0.034, 0.012, 0.012, 0.046);
  shape.bezierCurveTo(0.006, 0.028, 0.002, 0.012, 0, -0.006);
  shape.bezierCurveTo(-0.002, 0.012, -0.006, 0.028, -0.012, 0.046);
  shape.bezierCurveTo(-0.034, 0.012, -0.018, -0.004, 0, -0.006);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 8,
    steps: 1
  });
  geom.translate(0, 0, 0.02);
  return geom;
}

const sculptCache = new Map();
const FRAME_INSET = 0.03;

export function frameMouldWidth(w, h) {
  return Math.min(0.072, Math.min(w, h) * 0.085);
}

export function frameOpening(w, h) {
  const mould = frameMouldWidth(w, h);
  return {
    w: Math.max(0.08, w - FRAME_INSET * 2 - mould * 2 + 0.012),
    h: Math.max(0.08, h - FRAME_INSET * 2 - mould * 2 + 0.012)
  };
}

function pushQuad(pos, uv, idx, a, b, c, d, uvs) {
  const base = pos.length / 3;
  for (const p of [a, b, c, d]) pos.push(p[0], p[1], p[2]);
  for (const t of uvs) uv.push(t[0], t[1]);
  idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// Atlas, flipY: rail tile is the top-left half, corner the right half,
// plain gold the bottom-left. v = 1 is the top of the image.
function railUv(along, across) {
  return [along * 0.5, 1 - across * 0.5];
}
function cornerUv(u, v) {
  return [0.5 + u * 0.5, 1 - v];
}
const PLAIN_UV = [0.25, 0.25];

function addMouldBox(pos, uv, idx, x0, x1, y0, y1, z0, z1, front) {
  const faces = [
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], front],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], null],
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], null],
    [[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], null],
    [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], null],
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], null]
  ];
  for (const [a, b, c, d, frontUv] of faces) {
    const uvs = frontUv || [PLAIN_UV, PLAIN_UV, PLAIN_UV, PLAIN_UV];
    pushQuad(pos, uv, idx, a, b, c, d, uvs);
  }
}

function cc0Part(THREE, packed) {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(packed.position, 3));
  geom.setIndex(packed.index);
  geom.computeVertexNormals();
  return geom;
}

function stampPart(source, matrix) {
  const geom = source.clone();
  geom.applyMatrix4(matrix);
  if (matrix.determinant() < 0 && geom.index) {
    const arr = geom.index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const swap = arr[i];
      arr[i] = arr[i + 1];
      arr[i + 1] = swap;
    }
  }
  return geom;
}

export function sculptedFrameGeometry(THREE, slotW, slotH) {
  const key = slotW.toFixed(3) + "x" + slotH.toFixed(3);
  const cached = sculptCache.get(key);
  if (cached) return cached;
  // Each slot keeps its own moulding, inset so a strip of wall stays visible
  // between neighbouring frames. The carved maps come from the CC0 atlas.
  const w = slotW - FRAME_INSET * 2;
  const h = slotH - FRAME_INSET * 2;
  const mould = frameMouldWidth(slotW, slotH);
  const corner = mould * 1.05;
  const pos = [];
  const uv = [];
  const idx = [];
  const depth = 0.028;
  const step = 0.012;
  const addRail = (x0, x1, y0, y1, horizontal) => {
    const length = horizontal ? x1 - x0 : y1 - y0;
    if (length < 0.02) return;
    const tiles = Math.max(1, Math.round(length / 0.16));
    for (let i = 0; i < tiles; i++) {
      const a = i / tiles;
      const b = (i + 1) / tiles;
      const xa = horizontal ? x0 + (x1 - x0) * a : x0;
      const xb = horizontal ? x0 + (x1 - x0) * b : x1;
      const ya = horizontal ? y0 : y0 + (y1 - y0) * a;
      const yb = horizontal ? y1 : y0 + (y1 - y0) * b;
      // across: 0 at the outer edge, 1 at the inner lip
      const outerFirst = horizontal ? y1 > 0 : x1 > 0;
      const front = horizontal
        ? (outerFirst
          ? [railUv(0, 0), railUv(1, 0), railUv(1, 1), railUv(0, 1)]
          : [railUv(0, 1), railUv(1, 1), railUv(1, 0), railUv(0, 0)])
        : (outerFirst
          ? [railUv(0, 1), railUv(0, 0), railUv(1, 0), railUv(1, 1)]
          : [railUv(0, 0), railUv(0, 1), railUv(1, 1), railUv(1, 0)]);
      addMouldBox(pos, uv, idx, Math.min(xa, xb), Math.max(xa, xb), Math.min(ya, yb), Math.max(ya, yb), 0, depth, front);
      // A second, slightly proud inner bead so the profile is not a single slab.
      const lip = mould * 0.28;
      if (horizontal) {
        const iy0 = y0 > 0 ? y0 : y1 - lip;
        const iy1 = y0 > 0 ? y0 + lip : y1;
        addMouldBox(pos, uv, idx, Math.min(xa, xb), Math.max(xa, xb), iy0, iy1, depth, depth + step, front);
      } else {
        const ix0 = x0 > 0 ? x0 : x1 - lip;
        const ix1 = x0 > 0 ? x0 + lip : x1;
        addMouldBox(pos, uv, idx, ix0, ix1, Math.min(ya, yb), Math.max(ya, yb), depth, depth + step, front);
      }
    }
  };
  const hw = w / 2;
  const hh = h / 2;
  addRail(-hw + corner, hw - corner, hh - mould, hh, true);
  addRail(-hw + corner, hw - corner, -hh, -hh + mould, true);
  addRail(-hw, -hw + mould, -hh + corner, hh - corner, false);
  addRail(hw - mould, hw, -hh + corner, hh - corner, false);
  const corners = [
    [hw - corner, hh - corner, hw, hh, 1, 1],
    [-hw, hh - corner, -hw + corner, hh, 0, 1],
    [hw - corner, -hh, hw, -hh + corner, 1, 0],
    [-hw, -hh, -hw + corner, -hh + corner, 0, 0]
  ];
  for (const [x0, y0, x1, y1, u1, v1] of corners) {
    const u0 = u1 ? 0 : 1;
    const v0 = v1 ? 0 : 1;
    const front = [
      cornerUv(u0, 1 - v0),
      cornerUv(u1, 1 - v0),
      cornerUv(u1, 1 - v1),
      cornerUv(u0, 1 - v1)
    ];
    addMouldBox(pos, uv, idx, x0, x1, y0, y1, 0, depth + step, front);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  sculptCache.set(key, geom);
  return geom;
}

function ringsFor(THREE, w, h) {
  return [sculptedFrameGeometry(THREE, w, h)];
}

function stampInstances(THREE, mesh, nodes, localZ) {
  const dummy = new THREE.Object3D();
  const shift = new THREE.Matrix4();
  nodes.forEach((node, index) => {
    dummy.position.copy(node.position);
    dummy.rotation.copy(node.rotation);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    if (localZ) {
      shift.makeTranslation(0, 0, localZ);
      dummy.matrix.multiply(shift);
    }
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.computeBoundingSphere();
}

function tagStandIn(mesh) {
  mesh.name = "origin-box-standin";
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

function addBoxStandIns({THREE, architecture, wallMaterial, posts, length, half, height, startZ = 0}) {
  for (const side of [-1, 1]) {
    const face = wallInnerFaceX(side, half);
    const run = Math.max(1, length - startZ);
    const mid = startZ + run / 2;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, run), wallMaterial);
    plinth.position.set(face - side * 0.04, 0.09, mid);
    architecture.add(tagStandIn(plinth));
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, run), wallMaterial);
    cornice.position.set(face - side * 0.08, height - 0.2, mid);
    architecture.add(tagStandIn(cornice));
  }
  if (posts.length) {
    const shaftH = height - 0.72;
    const parts = [
      [PILASTER.into * 0.72, shaftH, PILASTER.along * 0.72, 0.22 + shaftH / 2],
      [PILASTER.into * 1.05, 0.22, PILASTER.along * 1.08, 0.11],
      [PILASTER.into * 1.02, 0.16, PILASTER.along * 1.05, height - 0.28]
    ];
    for (const [sx, sy, sz, y] of parts) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(sx, sy, sz), wallMaterial, posts.length);
      const dummy = new THREE.Object3D();
      posts.forEach((post, index) => {
        dummy.position.set(post.x, y, post.z);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      architecture.add(tagStandIn(mesh));
    }
  }
  const benches = benchLayout(length).filter(bench => bench.z >= startZ);
  if (benches.length) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.42, 1.4), wallMaterial, benches.length);
    const dummy = new THREE.Object3D();
    benches.forEach((bench, index) => {
      dummy.position.set(bench.x, 0.32, bench.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    architecture.add(tagStandIn(mesh));
  }
}

function removeStandIns(architecture) {
  const stale = [];
  architecture.traverse(obj => {
    if (obj.name === "origin-box-standin") stale.push(obj);
  });
  for (const obj of stale) {
    obj.parent.remove(obj);
    obj.geometry?.dispose();
  }
}

function panelSpans(posts) {
  const spans = [];
  for (const side of [-1, 1]) {
    const zs = posts.filter(post => post.side === side).map(post => post.z).sort((a, b) => a - b);
    for (let i = 0; i < zs.length - 1; i++) {
      const start = zs[i] + PILASTER.along / 2;
      const end = zs[i + 1] - PILASTER.along / 2;
      const width = end - start;
      if (width < 0.4) continue;
      spans.push({
        side,
        z: (start + end) / 2,
        width,
        wide: Math.abs(width - PANEL_WIDE) <= Math.abs(width - PANEL_NARROW)
      });
    }
  }
  return spans;
}

function floatAttribute(THREE, attr) {
  if (!attr) return null;
  if (attr.array instanceof Float32Array && !attr.normalized) return attr;
  const item = attr.itemSize;
  const floats = new Float32Array(attr.count * item);
  for (let i = 0; i < attr.count; i++) {
    for (let k = 0; k < item; k++) floats[i * item + k] = attr.getComponent(i, k);
  }
  return new THREE.BufferAttribute(floats, item, false);
}

function kitGeometry(THREE, root, name) {
  let mesh = null;
  root.traverse(obj => {
    if (!mesh && obj.isMesh && obj.name === name) mesh = obj;
  });
  if (!mesh) throw new Error("Architecture kit is missing " + name);
  // Meshopt quantization stores positions as normalized integers, with the
  // real metres on the node. Copy them to floats before baking that transform,
  // or a 6 m pilaster is clamped back into the -1..1 range.
  const geom = mesh.geometry.clone();
  for (const key of ["position", "normal"]) {
    const attr = geom.getAttribute(key);
    if (attr) geom.setAttribute(key, floatAttribute(THREE, attr));
  }
  mesh.updateWorldMatrix(true, false);
  geom.applyMatrix4(mesh.matrixWorld);
  return geom;
}

function stampKit(THREE, geometry, material, count, place) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  for (let index = 0; index < count; index++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    place(dummy, index);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.kit = true;
  return mesh;
}

function againstWall(dummy, side, face, y, z, scaleZ = 1) {
  dummy.position.set(face, y, z);
  dummy.rotation.set(0, side < 0 ? 0 : Math.PI, 0);
  dummy.scale.set(1, 1, scaleZ);
}

// Desktop finishes. The phone keeps the kit. The cornice stays the original
// white moulding; only a soft contact shadow is added under it.
// One toe, one chamfer, one face, one top chamfer. The back stops short of
// the wall so it is not coplanar with it.
const PLINTH_POINTS = [
  [0.02, 0], [0.10, 0], [0.10, 0.03], [0.058, 0.078], [0.058, 0.15], [0.02, 0.15]
];
const PLINTH_GAP = 0.016;
const WOOD_URL = "./assets/finishes/smoked-walnut-";

function extrudeProfile(THREE, points, depth, bevel) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: Boolean(bevel),
    bevelThickness: bevel ? 0.006 : 0,
    bevelSize: bevel ? 0.016 : 0,
    bevelSegments: bevel ? 3 : 0,
    steps: 1,
    curveSegments: 1
  });
  geom.translate(0, 0, -depth / 2);
  return geom;
}

function roundedPiece(w, h, d, x, y, z) {
  const radius = Math.min(0.014, w * 0.28, h * 0.28, d * 0.28);
  const geom = new RoundedBoxGeometry(w, h, d, 3, radius);
  geom.translate(x, y, z);
  return geom;
}

function fadeTexture(THREE, peak) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 4;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(64, 4);
  for (let x = 0; x < 64; x++) {
    const alpha = Math.round(peak * Math.pow(1 - x / 63, 1.7));
    for (let y = 0; y < 4; y++) {
      const i = (y * 64 + x) * 4;
      img.data[i] = 36;
      img.data[i + 1] = 34;
      img.data[i + 2] = 32;
      img.data[i + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function shadowMaterial(THREE, map) {
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
}

function quadGeometry(THREE, corners, darkFirst) {
  const geom = new THREE.BufferGeometry();
  const position = new Float32Array(12);
  const uv = new Float32Array(8);
  corners.forEach((corner, index) => {
    position[index * 3] = corner[0];
    position[index * 3 + 1] = corner[1];
    position[index * 3 + 2] = corner[2];
    const edge = darkFirst ? (index < 2 ? 0 : 1) : (index < 2 ? 1 : 0);
    uv[index * 2] = edge;
    uv[index * 2 + 1] = 0.5;
  });
  geom.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geom.setIndex([0, 1, 2, 0, 2, 3]);
  geom.computeVertexNormals();
  return geom;
}

function benchShadowGeometry(THREE) {
  const hw = 0.46;
  const hd = 1.02;
  const y = 0.152;
  const position = new Float32Array([
    0, y, 0,
    -hw, y, -hd,
    hw, y, -hd,
    hw, y, hd,
    -hw, y, hd
  ]);
  const uv = new Float32Array([
    0, 0.5,
    1, 0.5,
    1, 0.5,
    1, 0.5,
    1, 0.5
  ]);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geom.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  geom.computeVertexNormals();
  return geom;
}

function stampOrMerge(THREE, geometry, material, placements, renderer, mode) {
  if (!placements.length) return null;
  if (mode.kind !== "merged" && instancingSupported()) {
    try {
      const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
      const dummy = new THREE.Object3D();
      placements.forEach((place, index) => {
        dummy.position.copy(place.position);
        dummy.rotation.copy(place.rotation);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      const accepted = mode.kind === "instanced" || !renderer || instancedDrawAccepted(renderer, mesh);
      if (accepted) {
        mode.kind = "instanced";
        return mesh;
      }
      mode.kind = "merged";
      console.warn("[TEM] Finish instancing was rejected by the GPU; using one merged mesh");
    } catch (error) {
      mode.kind = "merged";
      console.warn("[TEM] Finish instancing failed; merging", error);
    }
  } else if (mode.kind !== "instanced") {
    mode.kind = "merged";
  }
  const mesh = mergedFrom(geometry, material, placements);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

function writeWallUVs(geometry) {
  const pos = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  if (!uv) return;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getZ(i) * 0.45, pos.getY(i) * 1.6);
  }
  uv.needsUpdate = true;
}

function dressMarble(THREE, materials) {
  const load = (file, colorSpace) => new Promise(resolve => {
    new THREE.TextureLoader().load("./assets/marble/marble005-" + file + "-1k.jpg", tex => {
      tex.colorSpace = colorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, () => resolve(null));
  });
  Promise.all([
    load("color", THREE.SRGBColorSpace),
    load("normal", THREE.LinearSRGBColorSpace),
    load("rough", THREE.LinearSRGBColorSpace)
  ]).then(([color, normal, rough]) => {
    if (!color || !normal || !rough) return;
    for (const material of materials) {
      material.map = color;
      material.normalMap = material.userData.noNormal ? null : normal;
      material.roughnessMap = rough;
      material.color.set(0x8d877f);
      material.needsUpdate = true;
    }
  });
}

function dressWood(THREE, material) {
  const overlay = document.getElementById("walkOverlay");
  if (overlay) overlay.dataset.originWood = "loading";
  const load = (file, colorSpace) => new Promise(resolve => {
    new THREE.TextureLoader().load(WOOD_URL + file, tex => {
      tex.colorSpace = colorSpace;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, () => resolve(null));
  });
  Promise.all([
    load("diff.webp", THREE.SRGBColorSpace),
    load("normal.webp", THREE.LinearSRGBColorSpace),
    load("rough.webp", THREE.LinearSRGBColorSpace)
  ]).then(([color, normal, rough]) => {
    if (!color || !normal || !rough) {
      if (overlay) overlay.dataset.originWood = "fallback";
      return;
    }
    material.map = color;
    material.normalMap = normal;
    material.roughnessMap = rough;
    material.color.set(0x74685e);
    material.needsUpdate = true;
    if (overlay) overlay.dataset.originWood = "ready";
  });
}

export function placeDesktopFinishes({THREE, length, half, renderer}) {
  const mode = {kind: "pending"};
  const marble = new THREE.MeshStandardMaterial({
    color: 0x6a6560,
    roughness: 0.74,
    metalness: 0,
    envMapIntensity: 0.16
  });
  const plinthMarble = marble.clone();
  plinthMarble.polygonOffset = true;
  plinthMarble.polygonOffsetFactor = -2;
  plinthMarble.polygonOffsetUnits = -2;
  plinthMarble.userData.noNormal = true;
  // Satin stone against the matte plaster, so the bevel catches the light.
  plinthMarble.roughness = 0.52;
  plinthMarble.envMapIntensity = 0.3;
  dressMarble(THREE, [marble, plinthMarble]);
  const wood = new THREE.MeshStandardMaterial({
    color: 0x5c4b3e,
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.18
  });
  dressWood(THREE, wood);
  const plinthParts = [];
  const plinthRun = Math.max(1, length - HALL_END_Z);
  const plinthMid = HALL_END_Z + plinthRun / 2;
  for (const side of [-1, 1]) {
    const piece = extrudeProfile(THREE, PLINTH_POINTS, plinthRun, false);
    const dummy = new THREE.Object3D();
    const face = wallInnerFaceX(side, half);
    againstWall(dummy, side, face - side * PLINTH_GAP, 0.145, plinthMid, 1);
    dummy.updateMatrix();
    piece.applyMatrix4(dummy.matrix);
    writeWallUVs(piece);
    plinthParts.push(piece);
  }
  let plinthGeom = mergeGeometries(plinthParts, false);
  plinthParts.forEach(part => part.dispose());
  plinthGeom = mergeVertices(plinthGeom);
  plinthGeom.computeTangents();
  const plinth = new THREE.Mesh(plinthGeom, plinthMarble);
  plinth.name = "origin-finish-plinth";
  plinth.frustumCulled = false;
  plinth.castShadow = false;
  plinth.receiveShadow = true;

  let stone = mergeGeometries([
    roundedPiece(0.42, 0.11, 1.40, 0, 0.20, 0),
    roundedPiece(0.36, 0.22, 0.20, 0, 0.365, -0.50),
    roundedPiece(0.36, 0.22, 0.20, 0, 0.365, 0.50)
  ], false);
  let seat = roundedPiece(0.50, 0.08, 1.60, 0, 0.555, 0);
  stone = mergeVertices(stone);
  seat = mergeVertices(seat);
  stone.computeTangents();
  seat.computeTangents();
  const benches = benchLayout(length).concat(flagshipBenches()).filter(bench => bench.z >= HALL_END_Z);
  const placements = benches.map(bench => ({
    position: new THREE.Vector3(bench.x, 0, bench.z),
    rotation: new THREE.Euler()
  }));
  const stoneMesh = stampOrMerge(THREE, stone, marble, placements, renderer, mode);
  const woodMesh = stampOrMerge(THREE, seat, wood, placements, renderer, mode);
  stoneMesh.name = "origin-finish-bench-stone";
  woodMesh.name = "origin-finish-bench-wood";

  const floorShadows = [];
  const corniceShadows = [];
  for (const side of [-1, 1]) {
    const face = wallInnerFaceX(side, half);
    const toe = face - side * (PLINTH_GAP + 0.108);
    const outer = face - side * 0.34;
    floorShadows.push(quadGeometry(THREE, [
      [toe, 0.152, HALL_END_Z],
      [toe, 0.152, length],
      [outer, 0.152, length],
      [outer, 0.152, HALL_END_Z]
    ], true));
    const x = face - side * 0.016;
    corniceShadows.push(quadGeometry(THREE, [
      [x, CORNICE_Y - 0.002, HALL_END_Z],
      [x, CORNICE_Y - 0.002, length],
      [x, CORNICE_Y - 0.22, length],
      [x, CORNICE_Y - 0.22, HALL_END_Z]
    ], true));
  }
  const shadowTemplate = benchShadowGeometry(THREE);
  for (const bench of benches) {
    const piece = shadowTemplate.clone();
    piece.translate(bench.x, 0, bench.z);
    floorShadows.push(piece);
  }
  shadowTemplate.dispose();
  const floorShadow = new THREE.Mesh(mergeGeometries(floorShadows, false), shadowMaterial(THREE, fadeTexture(THREE, 190)));
  const corniceShadow = new THREE.Mesh(mergeGeometries(corniceShadows, false), shadowMaterial(THREE, fadeTexture(THREE, 120)));
  floorShadows.forEach(part => part.dispose());
  corniceShadows.forEach(part => part.dispose());
  for (const mesh of [floorShadow, corniceShadow]) {
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 3;
  }
  floorShadow.name = "origin-finish-floor-shadow";
  corniceShadow.name = "origin-finish-cornice-shadow";
  return {meshes: [plinth, stoneMesh, woodMesh, floorShadow, corniceShadow], mode: mode.kind};
}

const LIGHT_CELLS = {
  pilaster: [0.02, 0.52, 0.46, 0.46],
  plinth: [0.52, 0.52, 0.46, 0.46],
  cornice: [0.02, 0.27, 0.46, 0.22],
  "panel-wide": [0.52, 0.27, 0.46, 0.22],
  "panel-narrow": [0.02, 0.02, 0.46, 0.22],
  bench: [0.52, 0.02, 0.46, 0.22]
};

function litMaterial(THREE, wallMaterial, lightMap, cell, trackMarble) {
  const material = wallMaterial.clone();
  const map = lightMap.clone();
  map.channel = 2;
  map.flipY = false;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  map.offset.set(cell[0], cell[1]);
  map.repeat.set(cell[2], cell[3]);
  map.needsUpdate = true;
  material.lightMap = map;
  material.lightMapIntensity = 0;
  if (trackMarble) trackMarble(material);
  return material;
}

export function placeWarmHalos({THREE, interactive, minZ = 0}) {
  const previous = interactive.getObjectByName("origin-warm-halos");
  if (previous) {
    interactive.remove(previous);
    previous.geometry?.dispose();
  }
  const nodes = [];
  for (const child of interactive.children) {
    if (!child.userData?.wallFrame || !child.userData.w || child.position.z < minZ) continue;
    nodes.push(child);
  }
  if (!nodes.length) return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const down = y / 255;
    const vertical = Math.pow(1 - down, 1.35);
    for (let x = 0; x < 64; x++) {
      const side = Math.abs(x / 63 - 0.5) * 2;
      const cone = Math.max(0, 1 - side * (0.55 + down * 0.9));
      const alpha = Math.round(vertical * cone * 28);
      const i = (y * 64 + x) * 4;
      img.data[i] = 214;
      img.data[i + 1] = 196;
      img.data[i + 2] = 174;
      img.data[i + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: true
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, nodes.length);
  mesh.name = "origin-warm-halos";
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const dummy = new THREE.Object3D();
  const local = new THREE.Object3D();
  nodes.forEach((node, index) => {
    node.updateWorldMatrix(true, false);
    const w = node.userData.w;
    const h = node.userData.h;
    // The card used to sit in front of the paint and past the top of the
    // moulding. On a phone that was a milky veil and a bright lip above the
    // frame. It stays on the wall, inside the canvas, so the paint covers it.
    const coverW = Math.max(0.12, (w - 0.03) * 0.9);
    const coverH = Math.max(0.12, (h - 0.03) * 0.9);
    local.position.set(0, 0, FRAME.backLocalZ - 0.004);
    local.rotation.set(0, 0, 0);
    local.scale.set(coverW, coverH, 1);
    local.updateMatrix();
    dummy.matrix.copy(node.matrixWorld).multiply(local.matrix);
    dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  interactive.add(mesh);
  return mesh;
}

// One baked warm pool per frame. Desktop only: a second mesh would cost the phone a draw call.
export function placePictureLights({THREE, interactive}) {
  const previous = interactive.getObjectByName("origin-picture-lights");
  if (previous) {
    interactive.remove(previous);
    previous.geometry?.dispose();
  }
  const nodes = [];
  for (const child of interactive.children) {
    if (!child.userData?.wallFrame || !child.userData.w || !child.userData.h) continue;
    nodes.push(child);
  }
  if (!nodes.length) return null;
  const loader = new THREE.TextureLoader();
  const material = new THREE.MeshBasicMaterial({
    // Warm, below white, so a bright cookie cannot land on 255.
    color: 0xe2c49a,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
    toneMapped: true
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, nodes.length);
  mesh.name = "origin-picture-lights";
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const dummy = new THREE.Object3D();
  const local = new THREE.Object3D();
  nodes.forEach((node, index) => {
    node.updateWorldMatrix(true, false);
    const w = node.userData.w;
    const h = node.userData.h;
    // Cookie peak (v=0.30) sits just above the frame. The plane stops
    // before the bright band at the top of the wall, so the cones do not
    // stack on the skylight and clip.
    const planeH = Math.max(1.2, h * 0.92);
    const peakLocal = h / 2 + 0.38;
    const centerLocal = peakLocal - (0.5 - 0.30) * planeH;
    local.position.set(0, centerLocal, 0.034);
    local.rotation.set(0, 0, 0);
    local.scale.set(w, planeH, 1);
    local.updateMatrix();
    dummy.matrix.copy(node.matrixWorld).multiply(local.matrix);
    dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.count = nodes.length;
  framePoolTexture(THREE).then(tex => {
    if (!tex) return;
    material.map = tex;
    material.needsUpdate = true;
  });
  interactive.add(mesh);
  return mesh;
}

export function placeFrameReflections({THREE, interactive}) {
  const previous = interactive.getObjectByName("origin-frame-reflections");
  if (previous) {
    interactive.remove(previous);
    previous.geometry?.dispose();
  }
  const nodes = [];
  for (const child of interactive.children) {
    if (!child.userData?.wallFrame || !child.userData.w) continue;
    nodes.push(child);
  }
  if (!nodes.length) return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const fade = ctx.createLinearGradient(0, 0, 0, 128);
  fade.addColorStop(0, "rgba(226, 179, 74, 0.0)");
  fade.addColorStop(0.42, "rgba(210, 164, 68, 0.55)");
  fade.addColorStop(1, "rgba(186, 140, 52, 0.0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, nodes.length);
  mesh.name = "origin-frame-reflections";
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const pos = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  nodes.forEach((node, index) => {
    node.updateWorldMatrix(true, false);
    node.getWorldPosition(pos);
    const side = pos.x < 0 ? -1 : 1;
    const w = node.userData.w;
    dummy.position.set(pos.x - side * 0.72, 0.045, pos.z);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(1.15, Math.max(0.55, w * 0.92), 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  interactive.add(mesh);
  return mesh;
}

export function mountArchitectureKit({
  THREE, architecture, wallMaterial, length, half, height, mobile, trackMarble, renderer, startZ = 0
}) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const lightName = mobile ? "origin-kit-light-512.webp" : "origin-kit-light.webp";
  const lightMap = new Promise(resolve => {
    new THREE.TextureLoader().load("./assets/kit/" + lightName, tex => {
      tex.colorSpace = THREE.NoColorSpace;
      tex.flipY = false;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, () => resolve(null));
  });
  return new Promise((resolve, reject) => {
    loader.load(KIT_URL, gltf => {
      lightMap.then(baked => {
        try {
        const posts = originPilasters({half, length}).filter(post => post.z >= startZ);
        const benches = benchLayout(length).filter(bench => bench.z >= startZ);
        const spans = panelSpans(posts);
        const wide = spans.filter(span => span.wide);
        const narrow = spans.filter(span => !span.wide);
        const modules = Math.max(1, Math.ceil(length / PLINTH_MODULE));
        const geom = name => kitGeometry(THREE, gltf.scene, name);
        const materialFor = name => {
          const material = baked && LIGHT_CELLS[name]
            ? litMaterial(THREE, wallMaterial, baked, LIGHT_CELLS[name], trackMarble)
            : wallMaterial;
          if (name !== "plinth" && name !== "cornice") return material;
          const trim = material === wallMaterial ? wallMaterial.clone() : material;
          if (trim !== material && trackMarble) trackMarble(trim);
          trim.roughness = name === "plinth" ? 0.52 : 0.34;
          trim.envMapIntensity = 0.3;
          return trim;
        };
        const meshes = [];
        const run = (geometry, name) => {
          const mesh = stampKit(THREE, geometry, materialFor(name), modules * 2, (dummy, index) => {
            const side = index < modules ? -1 : 1;
            const slot = index % modules;
            const remain = slot === modules - 1 ? length - (modules - 1) * PLINTH_MODULE : PLINTH_MODULE;
            const z = slot * PLINTH_MODULE + remain / 2;
            if (z + remain / 2 <= startZ) {
              dummy.position.set(0, -20, 0);
              dummy.scale.set(0.0001, 0.0001, 0.0001);
              return;
            }
            againstWall(dummy, side, wallInnerFaceX(side, half), name === "cornice" ? CORNICE_Y : 0, z, remain / PLINTH_MODULE);
          });
          mesh.name = "origin-kit-" + name;
          meshes.push(mesh);
        };
        let finishMode = null;
        if (!mobile) {
          try {
            const finishes = placeDesktopFinishes({THREE, length, half, renderer});
            finishMode = finishes.mode;
            for (const mesh of finishes.meshes) meshes.push(mesh);
          } catch (error) {
            finishMode = null;
            console.warn("[TEM] Desktop finishes failed; keeping the kit mouldings", error);
          }
        }
        run(geom("cornice"), "cornice");
        if (finishMode == null) run(geom("plinth"), "plinth");
        if (posts.length) {
          const mesh = stampKit(THREE, geom("pilaster"), materialFor("pilaster"), posts.length, (dummy, index) => {
            const post = posts[index];
            againstWall(dummy, post.side, wallInnerFaceX(post.side, half), 0, post.z);
          });
          mesh.name = "origin-kit-pilaster";
          meshes.push(mesh);
        }
        const placePanels = (list, geometry, name) => {
          if (!list.length) return;
          const mesh = stampKit(THREE, geometry, materialFor(name), list.length, (dummy, index) => {
            const span = list[index];
            const nominal = span.wide ? PANEL_WIDE : PANEL_NARROW;
            againstWall(dummy, span.side, wallInnerFaceX(span.side, half), PANEL_Y, span.z, span.width / nominal);
          });
          mesh.name = "origin-kit-" + name;
          meshes.push(mesh);
        };
        placePanels(wide, geom("panel-wide"), "panel-wide");
        placePanels(narrow, geom("panel-narrow"), "panel-narrow");
        if (finishMode == null && benches.length) {
          const mesh = stampKit(THREE, geom("bench"), materialFor("bench"), benches.length, (dummy, index) => {
            const bench = benches[index];
            dummy.position.set(bench.x, 0, bench.z);
          });
          mesh.name = "origin-kit-bench";
          meshes.push(mesh);
        }
        removeStandIns(architecture);
        for (const mesh of meshes) architecture.add(mesh);
        resolve({ready: true, pieces: meshes.length, lightmap: Boolean(baked), finishes: finishMode});
        } catch (error) {
          reject(error);
        }
      }).catch(reject);
    }, undefined, reject);
  });
}

export function buildStoneShell({
  THREE, architecture, wallMaterial, length, half, height, mobile, startZ = 0
}) {
  const geos = [];
  const yMid = height * 0.5;
  const span = Math.max(1, length - startZ);
  const mid = startZ + span / 2;
  for (const side of [-1, 1]) {
    geos.push(placedBox(THREE, 0.22, height, span + 0.2, side * (half + 0.03), yMid, mid));
  }
  // Solid end. The first room used to open here; the doorway is gone.
  const capZ = startZ > 0 ? startZ : -0.2;
  const capD = startZ > 0 ? 0.5 : 0.28;
  geos.push(placedBox(THREE, half * 2 + 0.4, height, capD, 0, yMid, capZ));
  geos.push(placedBox(THREE, half * 2 + 0.4, height, 0.28, 0, yMid, length + 0.1));
  const shell = new THREE.Mesh(mergeGeometries(geos, false), wallMaterial);
  geos.forEach(geom => geom.dispose());
  shell.name = "origin-stone-shell";
  shell.castShadow = true;
  shell.receiveShadow = true;
  architecture.add(shell);
  const floor = new THREE.Mesh(
    placedBox(THREE, half * 2 - 0.2, 0.08, span - 0.2, 0, 0.04, startZ + span / 2),
    wallMaterial
  );
  floor.name = "origin-shell-floor";
  floor.receiveShadow = true;
  architecture.add(floor);

  const posts = originPilasters({half, length}).filter(post => post.z >= startZ);
  const black = new THREE.MeshStandardMaterial({color: 0x1c1b19, roughness: 0.45, metalness: 0.65});
  addBoxStandIns({THREE, architecture, wallMaterial, posts, length, half, height, startZ});

  const heads = [];
  for (const side of [-1, 1]) {
    for (let z = Math.max(6, startZ); z < length - 3; z += 3.5) heads.push({side, z});
  }
  if (heads.length) {
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.06, 0.12, 8), black, heads.length);
    const dummy = new THREE.Object3D();
    heads.forEach((head, index) => {
      dummy.position.set(head.side * (half - 0.95), height - 0.55, head.z);
      dummy.rotation.z = head.side * 0.5;
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    architecture.add(mesh);
  }
  return {shell};
}

let poolPromise = null;
export function framePoolTexture(THREE) {
  if (!poolPromise) {
    poolPromise = new Promise(resolve => {
      new THREE.TextureLoader().load("./assets/lights/frame-pool.png?v=20261205shade", tex => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = true;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        resolve(tex);
      }, undefined, () => resolve(null));
    });
  }
  return poolPromise;
}

function hangShadowMaterial(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const u = Math.abs(x / 63 - 0.5) * 2;
      const v = Math.abs(y / 63 - 0.5) * 2;
      const edge = Math.max(u, v);
      const alpha = Math.round(Math.pow(Math.max(0, 1 - edge), 1.6) * 70);
      const i = (y * 64 + x) * 4;
      img.data[i] = 42;
      img.data[i + 1] = 36;
      img.data[i + 2] = 30;
      img.data[i + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  });
}

export function mountOrnateFrames({THREE, interactive, gold}) {
  // Empty commercial frames already carry the sculpted instanced moulding.
  // Hide only their thin stand-in lip. Frames that hold a work keep the
  // sculpted lip built with them. The faceted kit is not used.
  for (const child of interactive.children) {
    if (child.userData?.wallFrame !== "commercial" || child.userData.hasPiece) continue;
    child.traverse(obj => {
      if (obj.userData?.ornateStandIn) obj.visible = false;
    });
  }
  if (!gold) return Promise.resolve(null);
  return Promise.resolve(null);
}

export function compactWallFrames({THREE, interactive, gold, bare}) {
  const previous = interactive.getObjectByName("origin-frame-instances");
  if (previous) {
    interactive.remove(previous);
    previous.traverse(obj => {
      if (obj.geometry && !obj.userData.keepGeometry) obj.geometry.dispose();
    });
  }
  const buckets = new Map();
  for (const child of [...interactive.children]) {
    if (child.userData?.wallFrame !== "commercial" || child.userData.hasPiece) continue;
    child.visible = false;
    const key = child.userData.w.toFixed(2) + "x" + child.userData.h.toFixed(2);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(child);
  }
  const root = new THREE.Group();
  root.name = "origin-frame-instances";
  for (const list of buckets.values()) {
    const {w, h} = list[0].userData;
    for (const geom of ringsFor(THREE, w, h)) {
      const mesh = new THREE.InstancedMesh(geom, gold, list.length);
      mesh.userData.keepGeometry = true;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      stampInstances(THREE, mesh, list, 0);
      root.add(mesh);
    }
    const opening = frameOpening(w, h);
    const art = new THREE.InstancedMesh(new THREE.PlaneGeometry(opening.w, opening.h), bare, list.length);
    art.userData.slotAt = index => list[index]?.userData.slot || null;
    stampInstances(THREE, art, list, FRAME.artLocalZ);
    root.add(art);
  }
  interactive.add(root);
  mountOrnateFrames({THREE, interactive, gold});
  mountBorderOrnaments(THREE, interactive, gold);
  return root;
}

function scrollGeometry(THREE) {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const angle = t * Math.PI * 1.35;
    const radius = 0.01 + t * 0.03;
    const sphere = new THREE.SphereGeometry(0.005 + t * 0.006, 6, 4);
    sphere.translate(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.03);
    parts.push(sphere);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach(part => part.dispose());
  return merged;
}

function mountBorderOrnaments(THREE, interactive, gold) {
  // The gilt frame is the CC0 moulding in sculptedFrameGeometry.
  // Homemade spikes and corner beads are not added.
  void THREE; void interactive; void gold;
  return;
  const nodes = [];
  for (const child of interactive.children) {
    if (!child.userData?.wallFrame || !child.userData.w) continue;
    nodes.push(child);
  }
  if (!nodes.length || !gold) return;
  const motifs = [];
  nodes.forEach(node => {
    const w = node.userData.w;
    const h = node.userData.h;
    const step = 0.09;
    const oy = h / 2 + 0.055;
    const ox = w / 2 + 0.055;
    const push = (x, y, along) => motifs.push([node, x, y, along]);
    for (let x = -w / 2 + 0.12; x <= w / 2 - 0.12; x += step) {
      push(x, oy, 0);
      push(x, -oy, Math.PI);
    }
    for (let y = -h / 2 + 0.12; y <= h / 2 - 0.12; y += step) {
      push(ox, y, -Math.PI / 2);
      push(-ox, y, Math.PI / 2);
    }
  });
  if (motifs.length) {
    const leaf = leafGeometry(THREE);
    const mesh = new THREE.InstancedMesh(leaf, gold, motifs.length);
    mesh.name = "origin-frame-relief";
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const local = new THREE.Object3D();
    motifs.forEach(([node, x, y, along], index) => {
      const kind = index % 3;
      const scale = kind === 0 ? 0.7 : kind === 1 ? 1.15 : 0.9;
      local.position.set(x, y, 0.05);
      local.rotation.set(0, 0, along + (kind === 2 ? 0.6 : 0));
      local.scale.set(scale, scale * (kind === 1 ? 1.35 : 1), 1);
      local.updateMatrix();
      node.updateWorldMatrix(true, false);
      mesh.setMatrixAt(index, new THREE.Matrix4().multiplyMatrices(node.matrixWorld, local.matrix));
    });
    mesh.instanceMatrix.needsUpdate = true;
    interactive.add(mesh);
  }
  const scroll = scrollGeometry(THREE);
  if (!scroll) return;
  const corners = new THREE.InstancedMesh(scroll, gold, nodes.length * 4);
  corners.name = "origin-frame-scrolls";
  corners.frustumCulled = false;
  corners.castShadow = false;
  corners.receiveShadow = true;
  const local = new THREE.Object3D();
  nodes.forEach((node, index) => {
    const w = node.userData.w;
    const h = node.userData.h;
    [[w / 2, h / 2, 0.4], [-w / 2, h / 2, 2.0], [w / 2, -h / 2, -0.8], [-w / 2, -h / 2, 2.6]].forEach(([x, y, rot], corner) => {
      local.position.set(x, y, 0.02);
      local.rotation.set(0, 0, rot);
      local.scale.set(3.5, 3.5, 1);
      local.updateMatrix();
      node.updateWorldMatrix(true, false);
      corners.setMatrixAt(index * 4 + corner, new THREE.Matrix4().multiplyMatrices(node.matrixWorld, local.matrix));
    });
  });
  corners.instanceMatrix.needsUpdate = true;
  interactive.add(corners);
}
