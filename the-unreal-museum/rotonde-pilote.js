/**
 * Rotonde Pilote — salle vitrine circulaire, chargée seulement avec ?scene=rotonde.
 * La visite classique reste dans engine3d.js.
 */
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {buildRaisedText} from "./museum-glyphs.js?v=20261219studio";
import {sanitizeNeonText} from "./neon-share.mjs?v=20261219studio";
import {createAmbientSound} from "./ambient-sound.js?v=20261220sound1";
import {
  ROTONDE,
  ARTWORKS,
  FREE_FRAMES,
  SCULPTURES,
  NEON_PLINTH,
  wallPose,
  columnPositions,
  startPose,
  slideMove,
  clampToWalkable,
  approachPose
} from "./rotonde-layout.mjs?v=20261223rotonde2";

const overlay = document.getElementById("walkOverlay");
const canvas = document.getElementById("walkCanvas");
if (!overlay || !canvas) throw new Error("Rotonde canvas missing");

const mobile = matchMedia("(pointer:coarse)").matches || matchMedia("(max-width:800px)").matches;
const style = document.createElement("link");
style.rel = "stylesheet";
style.href = "./rotonde-pilote.css?v=20261223rotonde2";
document.head.appendChild(style);

overlay.classList.add("is-rotonde");
overlay.hidden = false;
document.body.classList.add("walk-is-open");
overlay.dataset.museumArchitecture = "rotonde-pilote";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc9bba6);
scene.fog = new THREE.FogExp2(0xcbbba6, 0.011);

const camera = new THREE.PerspectiveCamera(mobile ? 62 : 52, 1, 0.08, 80);
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !mobile,
  alpha: false,
  powerPreference: mobile ? "low-power" : "high-performance",
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.2 : 1.55));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = mobile ? 0.74 : 0.78;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0xc9bba6, 1);

try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environmentIntensity = mobile ? 0.34 : 0.46;
} catch (error) {
  console.warn("[Rotonde] environment unavailable", error);
}

const loaderTex = new THREE.TextureLoader();
function loadMap(url, colorSpace) {
  const tex = loaderTex.load(url);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = mobile ? 2 : 8;
  if (colorSpace) tex.colorSpace = colorSpace;
  return tex;
}

const marbleColor = loadMap(mobile ? "./assets/marble/marble005-color-1k.jpg" : "./assets/marble/marble005-color-2k.jpg", THREE.SRGBColorSpace);
const marbleNormal = loadMap(mobile ? "./assets/marble/marble005-normal-1k.jpg" : "./assets/marble/marble005-normal-2k.jpg");
const marbleRough = loadMap(mobile ? "./assets/marble/marble005-rough-1k.jpg" : "./assets/marble/marble005-rough-2k.jpg");
marbleColor.repeat.set(2.4, 2.4);
marbleNormal.repeat.set(2.4, 2.4);
marbleRough.repeat.set(2.4, 2.4);

const marble = new THREE.MeshStandardMaterial({
  map: marbleColor,
  normalMap: marbleNormal,
  roughnessMap: marbleRough,
  color: 0xf3eee6,
  roughness: 0.42,
  metalness: 0.04,
  envMapIntensity: 0.55
});
const polished = marble.clone();
polished.roughness = 0.18;
polished.metalness = 0.08;
polished.color = new THREE.Color(0xefe8dc);
const plaster = new THREE.MeshStandardMaterial({
  color: 0xe9e1d4,
  roughness: 0.78,
  metalness: 0.02
});
const travertine = new THREE.MeshStandardMaterial({
  map: marbleColor,
  normalMap: marbleNormal,
  color: 0xe4d3b8,
  roughness: 0.48,
  metalness: 0.03
});
const brass = new THREE.MeshStandardMaterial({
  color: 0xc6a15a,
  roughness: 0.34,
  metalness: 0.86,
  envMapIntensity: 0.7
});
const linen = new THREE.MeshStandardMaterial({
  color: 0xf3ead8,
  roughness: 0.9,
  metalness: 0
});
const glass = new THREE.MeshBasicMaterial({
  color: 0xf7f4ee,
  transparent: true,
  opacity: 0.08,
  depthWrite: false
});
const walnut = new THREE.MeshStandardMaterial({
  color: 0x4a3426,
  roughness: 0.46,
  metalness: 0.08
});

const clickables = [];
const exhibits = new Map();

function addMesh(geometry, material, extras = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = extras.cast !== false;
  mesh.receiveShadow = extras.receive !== false;
  if (extras.position) mesh.position.set(...extras.position);
  if (extras.rotation) mesh.rotation.set(...extras.rotation);
  scene.add(mesh);
  return mesh;
}

function buildArchitecture() {
  const floor = addMesh(new THREE.CircleGeometry(ROTONDE.radius + 0.15, 64), polished, {
    cast: false,
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, 0, 0]
  });
  floor.name = "rotonde-floor";
  floor.userData.floor = true;
  floor.receiveShadow = true;

  const wallGeoms = [];
  const nicheGeoms = [];
  const trimGeoms = [];
  for (let i = 0; i < 8; i++) {
    const pose = wallPose(i);
    const wall = new THREE.BoxGeometry(6.55, ROTONDE.wallHeight, 0.38);
    wall.rotateY(pose.angle);
    wall.translate(pose.x, ROTONDE.wallHeight / 2, pose.z);
    wallGeoms.push(wall);

    const niche = new THREE.BoxGeometry(2.45, 3.25, 0.16);
    niche.rotateY(pose.angle);
    niche.translate(pose.x - pose.nx * 0.08, 2.35, pose.z - pose.nz * 0.08);
    nicheGeoms.push(niche);

    const cornice = new THREE.BoxGeometry(6.7, 0.22, 0.5);
    cornice.rotateY(pose.angle);
    cornice.translate(pose.x + pose.nx * 0.08, ROTONDE.wallHeight - 0.08, pose.z + pose.nz * 0.08);
    trimGeoms.push(cornice);

    const plinth = new THREE.BoxGeometry(6.7, 0.28, 0.48);
    plinth.rotateY(pose.angle);
    plinth.translate(pose.x + pose.nx * 0.06, 0.14, pose.z + pose.nz * 0.06);
    trimGeoms.push(plinth);
  }
  addMesh(mergeGeometries(wallGeoms, false), marble);
  addMesh(mergeGeometries(nicheGeoms, false), plaster, {cast: false});
  addMesh(mergeGeometries(trimGeoms, false), travertine);

  const columnParts = [];
  for (const column of columnPositions()) {
    const shaft = new THREE.CylinderGeometry(0.22, 0.26, 5.55, 16);
    shaft.translate(column.x, 3.05, column.z);
    const base = new THREE.CylinderGeometry(0.38, 0.42, 0.32, 16);
    base.translate(column.x, 0.16, column.z);
    const capital = new THREE.CylinderGeometry(0.4, 0.24, 0.34, 16);
    capital.translate(column.x, 5.95, column.z);
    const ring = new THREE.TorusGeometry(0.27, 0.035, 8, 18);
    ring.rotateX(Math.PI / 2);
    ring.translate(column.x, 1.15, column.z);
    columnParts.push(shaft, base, capital, ring);
  }
  addMesh(mergeGeometries(columnParts, false), marble);

  const bench = addMesh(new THREE.CylinderGeometry(ROTONDE.benchRadius, ROTONDE.benchRadius + 0.06, 0.46, 40), travertine, {
    position: [0, 0.23, 0]
  });
  bench.name = "rotonde-bench";
  addMesh(new THREE.CylinderGeometry(ROTONDE.benchRadius - 0.18, ROTONDE.benchRadius - 0.18, 0.08, 40), polished, {
    position: [0, 0.48, 0],
    cast: false
  });

  const ringCeil = new THREE.RingGeometry(ROTONDE.oculusRadius, ROTONDE.radius + 0.05, 48);
  addMesh(ringCeil, plaster, {
    cast: false,
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, ROTONDE.wallHeight, 0]
  });

  const oculusRim = addMesh(new THREE.TorusGeometry(ROTONDE.oculusRadius + 0.08, 0.11, 10, 48), travertine, {
    rotation: [Math.PI / 2, 0, 0],
    position: [0, ROTONDE.wallHeight + 0.02, 0]
  });
  oculusRim.castShadow = false;

  const dome = addMesh(
    new THREE.SphereGeometry(ROTONDE.oculusRadius + 0.18, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshPhysicalMaterial({
      color: 0xdceaf6,
      roughness: 0.12,
      metalness: 0,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide
    }),
    {cast: false, position: [0, ROTONDE.wallHeight - 0.05, 0]}
  );
  dome.material.depthWrite = false;

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(36, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: {value: new THREE.Color(0x7eabc8)},
        mid: {value: new THREE.Color(0xd8c4a6)},
        bot: {value: new THREE.Color(0xe4d3ba)}
      },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; void main(){ float h=normalize(vP).y; vec3 c=mix(bot, mid, smoothstep(-0.15,0.18,h)); c=mix(c, top, smoothstep(0.12,0.72,h)); gl_FragColor=vec4(c,1.0); }"
    })
  );
  scene.add(sky);

  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      tint: {value: new THREE.Color(0xf3e0c0)},
      opacity: {value: 0.014}
    },
    vertexShader: "varying float vH; void main(){ vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying float vH; uniform vec3 tint; uniform float opacity; void main(){ float fade = smoothstep(0.0, 0.22, vH) * smoothstep(1.0, 0.72, vH); gl_FragColor = vec4(tint, opacity * fade); }"
  });
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 1.35, 6.4, 10, 1, true), rayMat);
    const a = i * Math.PI / 3;
    ray.position.set(Math.sin(a) * 0.55, 4.55, Math.cos(a) * 0.55);
    ray.rotation.z = Math.sin(a) * 0.08;
    ray.rotation.x = Math.cos(a) * 0.08;
    scene.add(ray);
  }
}

function makeReflector() {
  const size = mobile ? 256 : 512;
  const mirror = new Reflector(new THREE.CircleGeometry(ROTONDE.radius - 0.08, 64), {
    clipBias: 0.003,
    textureWidth: size,
    textureHeight: size,
    color: 0xd9cfc0,
    multisample: 0
  });
  mirror.rotateX(-Math.PI / 2);
  mirror.position.y = 0.012;
  mirror.material.transparent = true;
  mirror.material.opacity = mobile ? 0.22 : 0.34;
  mirror.material.depthWrite = false;
  mirror.renderOrder = 2;
  mirror.userData.floor = true;
  scene.add(mirror);
  return mirror;
}

function frameGroup({w, h, artMap, free}) {
  const group = new THREE.Group();
  const depth = 0.11;
  const outer = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, depth), free ? walnut : brass);
  outer.castShadow = true;
  const bevel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.02), free ? brass : walnut);
  bevel.position.z = 0.046;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), linen);
  mat.position.z = 0.062;
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w - (free ? 0.22 : 0.08), h - (free ? 0.22 : 0.08)),
    artMap
      ? new THREE.MeshBasicMaterial({map: artMap, toneMapped: true})
      : new THREE.MeshStandardMaterial({color: 0xf7f1e6, roughness: 0.86, metalness: 0})
  );
  art.position.z = 0.07;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), glass);
  pane.position.z = 0.078;
  group.add(outer, bevel, mat, art, pane);
  group.userData.art = art;
  art.material.side = THREE.DoubleSide;
  return group;
}

function hangOnWall(wall, group, y = 2.28) {
  const pose = wallPose(wall);
  group.position.set(pose.x + pose.nx * 0.34, y, pose.z + pose.nz * 0.34);
  group.rotation.y = pose.angle + Math.PI;
  scene.add(group);
  return pose;
}

function plaque(text) {
  const canvasPlaque = document.createElement("canvas");
  canvasPlaque.width = 256;
  canvasPlaque.height = 64;
  const ctx = canvasPlaque.getContext("2d");
  ctx.fillStyle = "#c6a15a";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#3a2a12";
  ctx.font = "600 22px Georgia";
  ctx.textAlign = "center";
  ctx.fillText(text.slice(0, 22), 128, 40);
  const map = new THREE.CanvasTexture(canvasPlaque);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.1), new THREE.MeshStandardMaterial({
    map,
    metalness: 0.7,
    roughness: 0.38
  }));
  return mesh;
}

function plinth(x, z, h = 0.92) {
  const mesh = addMesh(new THREE.BoxGeometry(0.72, h, 0.72), travertine, {position: [x, h / 2, z]});
  addMesh(new THREE.BoxGeometry(0.8, 0.06, 0.8), brass, {position: [x, h + 0.03, z], cast: false});
  return mesh;
}

function clampArtTexture(texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = mobile ? 2 : 8;
  return texture;
}

async function hangArtworks() {
  const texLoader = new THREE.TextureLoader();
  for (const art of ARTWORKS) {
    const map = clampArtTexture(await texLoader.loadAsync(art.file));
    const group = frameGroup({w: art.w, h: art.h, artMap: map, free: false});
    const pose = hangOnWall(art.wall, group, 2.32);
    group.userData.exhibit = {
      id: art.id,
      title: art.title,
      artist: art.artist,
      kind: "artwork",
      x: group.position.x,
      y: 2.32,
      z: group.position.z,
      lookX: pose.nx,
      lookZ: pose.nz
    };
    clickables.push(group);
    exhibits.set(art.id, group.userData.exhibit);
    const spot = new THREE.SpotLight(0xffe2b8, mobile ? 4.2 : 6.4, 9, 0.42, 0.55, 1.2);
    spot.position.set(pose.x + pose.nx * 1.4, 5.4, pose.z + pose.nz * 1.4);
    spot.target = group;
    spot.castShadow = !mobile;
    scene.add(spot, spot.target);
  }
}

function hangFreeFrames() {
  for (const frame of FREE_FRAMES) {
    const group = frameGroup({w: frame.w, h: frame.h, artMap: null, free: true});
    const pose = hangOnWall(frame.wall, group, 2.2);
    group.userData.exhibit = {
      id: frame.id,
      title: "Cadre libre",
      artist: "Votre image reste sur cet appareil",
      kind: "free",
      x: group.position.x,
      y: 2.2,
      z: group.position.z,
      lookX: pose.nx,
      lookZ: pose.nz
    };
    clickables.push(group);
    exhibits.set(frame.id, group.userData.exhibit);
  }
}

async function placeSculptures() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  for (const item of SCULPTURES) {
    plinth(item.x, item.z, 0.88);
    const gltf = await loader.loadAsync(item.file);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = item.height / Math.max(size.y, 0.001);
    root.scale.setScalar(scale);
    root.rotation.y = item.yaw;
    root.updateMatrixWorld(true);
    const seated = new THREE.Box3().setFromObject(root);
    root.position.set(item.x, 0.94 - seated.min.y, item.z);
    root.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    scene.add(root);
    const plate = plaque(item.title);
    plate.position.set(item.x, 0.62, item.z + 0.38);
    scene.add(plate);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.7, 0.8), new THREE.MeshBasicMaterial({visible: false}));
    hit.position.set(item.x, 0.9, item.z);
    scene.add(hit);
    hit.userData.exhibit = {
      id: item.id,
      title: item.title,
      artist: item.artist,
      kind: "sculpture",
      x: item.x,
      y: 1.35,
      z: item.z,
      lookX: 0,
      lookZ: 0
    };
    clickables.push(hit);
    exhibits.set(item.id, hit.userData.exhibit);
    const spot = new THREE.SpotLight(0xffe6c4, mobile ? 3.6 : 5.2, 7, 0.38, 0.5, 1.1);
    spot.position.set(item.x, 4.6, item.z);
    spot.target.position.set(item.x, 1.1, item.z);
    scene.add(spot, spot.target);
  }
}

let neonGroup = new THREE.Group();
function buildNeon(text) {
  while (neonGroup.children.length) {
    const child = neonGroup.children.pop();
    child.traverse?.(obj => {
      obj.geometry?.dispose?.();
    });
  }
  const clean = sanitizeNeonText(text) || NEON_PLINTH.text;
  const material = new THREE.MeshStandardMaterial({
    color: 0x3a1024,
    emissive: 0xe85696,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    metalness: 0.12
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      "gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.78));\n#include <tonemapping_fragment>"
    );
  };
  const chars = [...clean.replace(/\n/g, " ")];
  const cap = 0.11;
  const widths = chars.map(ch => buildRaisedText(THREE, ch, cap, 0).width || cap * 0.4);
  const total = widths.reduce((sum, w) => sum + w, 0);
  let cursor = -total / 2;
  const parts = [];
  chars.forEach((ch, index) => {
    const built = buildRaisedText(THREE, ch, cap, 0);
    built.parts.forEach(geom => {
      geom.translate(cursor, 0, 0);
      parts.push(geom);
    });
    cursor += widths[index];
  });
  if (parts.length) {
    const merged = mergeGeometries(parts, false);
    parts.forEach(part => part.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = false;
    neonGroup.add(mesh);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.42, total + 0.08), 0.018, 0.028),
      brass
    );
    rail.position.set(0, -0.035, 0.01);
    rail.castShadow = false;
    neonGroup.add(rail);
  }
  neonGroup.position.set(NEON_PLINTH.x, 1.09, NEON_PLINTH.z);
}

function placeNeon() {
  plinth(NEON_PLINTH.x, NEON_PLINTH.z, 0.96);
  scene.add(neonGroup);
  buildNeon(NEON_PLINTH.text);
  const plate = plaque("Néon 3D");
  plate.position.set(NEON_PLINTH.x, 0.64, NEON_PLINTH.z + 0.38);
  scene.add(plate);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.7), new THREE.MeshBasicMaterial({visible: false}));
  hit.position.set(NEON_PLINTH.x, 1.12, NEON_PLINTH.z);
  scene.add(hit);
  hit.userData.exhibit = {
    id: "neon",
    title: "Néon 3D",
    artist: "Prévisualisation locale",
    kind: "neon",
    x: NEON_PLINTH.x,
    y: 1.12,
    z: NEON_PLINTH.z,
    lookX: NEON_PLINTH.x,
    lookZ: NEON_PLINTH.z + 2.4
  };
  clickables.push(hit);
  exhibits.set("neon", hit.userData.exhibit);
  const glow = new THREE.PointLight(0xf06aa8, 2.15, 6.2, 1.7);
  glow.position.set(NEON_PLINTH.x, 1.22, NEON_PLINTH.z);
  scene.add(glow);
  const halo = new THREE.PointLight(0xffd0e4, 0.55, 3.4, 2);
  halo.position.set(NEON_PLINTH.x, 1.12, NEON_PLINTH.z + 0.12);
  scene.add(halo);
}

function addLights() {
  scene.add(new THREE.HemisphereLight(0xf3e6d2, 0x8a7a66, 0.48));
  const sun = new THREE.DirectionalLight(0xfff1dc, mobile ? 1.05 : 1.28);
  sun.position.set(1.4, 11.5, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 28;
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12;
  sun.shadow.camera.bottom = -12;
  sun.shadow.bias = -0.00025;
  sun.shadow.radius = 3;
  scene.add(sun);
  const oculus = new THREE.SpotLight(0xfff4e4, mobile ? 5.5 : 7.5, 18, 0.55, 0.7, 1);
  oculus.position.set(0, 10.4, 0);
  oculus.target.position.set(0, 0, 0);
  oculus.castShadow = !mobile;
  scene.add(oculus, oculus.target);
}

const clampShader = {
  uniforms: {tDiffuse: {value: null}},
  vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); c.rgb=min(c.rgb, vec3(250.0/255.0)); gl_FragColor=c; }"
};

let composer = null;
function setupComposer() {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), mobile ? 0.12 : 0.18, 0.42, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(clampShader));
}

function resize() {
  const w = overlay.clientWidth || innerWidth;
  const h = overlay.clientHeight || innerHeight;
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer?.setSize(w, h);
}

const hud = document.createElement("div");
hud.className = "rotonde-hud";
hud.innerHTML = `
  <div class="rotonde-hud-top">
    <div class="rotonde-title">Salle vitrine pilote<strong>Rotonde</strong></div>
    <div class="rotonde-tools">
      <button type="button" data-rotonde-map aria-label="Mini-plan">Plan</button>
      <button type="button" data-rotonde-help aria-label="Raccourcis">?</button>
    </div>
  </div>
  <canvas class="rotonde-map" width="132" height="132" hidden></canvas>
  <button type="button" class="rotonde-back" data-rotonde-classic>Visite classique</button>
  <p class="rotonde-help">Clic au sol pour marcher · glisser pour regarder · Échap pour revenir</p>
  <aside class="rotonde-cartel" hidden>
    <small>CARTEL</small>
    <h2></h2>
    <p></p>
    <button type="button" data-rotonde-resume>Reprendre la visite</button>
  </aside>
  <form class="rotonde-neon-panel" hidden>
    <label for="rotondeNeonText">VOTRE NÉON 3D</label>
    <input id="rotondeNeonText" maxlength="24" value="ROTONDE" autocomplete="off">
    <button type="submit">Allumer</button>
  </form>
  <input class="rotonde-file" type="file" accept="image/jpeg,image/png,image/webp">
`;
overlay.appendChild(hud);

const mapCanvas = hud.querySelector(".rotonde-map");
const cartel = hud.querySelector(".rotonde-cartel");
const neonPanel = hud.querySelector(".rotonde-neon-panel");
const neonInput = hud.querySelector("#rotondeNeonText");
const fileInput = hud.querySelector(".rotonde-file");
const ambient = createAmbientSound({overlay, tools: hud.querySelector(".rotonde-tools")});
ambient.setVisitOpen(true);

const start = startPose();
const view = {x: start.x, z: start.z, yaw: start.yaw, pitch: start.pitch};
const keys = new Set();
let walkTarget = null;
let travelling = null;
let looking = false;
let lastPointer = null;
let movingHud = 0;
let pendingFree = null;
let focused = null;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const floorRing = new THREE.Mesh(
  new THREE.RingGeometry(0.16, 0.22, 28),
  new THREE.MeshBasicMaterial({color: 0xf0d7a2, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false})
);
floorRing.rotation.x = -Math.PI / 2;
floorRing.visible = false;
scene.add(floorRing);

function setPointerFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function hitFloor(event) {
  setPointerFromEvent(event);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(scene.children, true);
  return hits.find(hit => hit.object.userData.floor || hit.point.y < 0.08);
}

function hitExhibit(event) {
  setPointerFromEvent(event);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickables, true);
  if (!hits.length) return null;
  let obj = hits[0].object;
  while (obj && !obj.userData.exhibit) obj = obj.parent;
  return obj?.userData.exhibit || null;
}

function showCartel(exhibit) {
  cartel.hidden = false;
  cartel.querySelector("h2").textContent = exhibit.title;
  cartel.querySelector("p").textContent = exhibit.artist;
}

function resumeWalk() {
  travelling = null;
  focused = null;
  cartel.hidden = true;
  neonPanel.hidden = true;
}

function travelTo(exhibit) {
  focused = exhibit;
  const pose = approachPose({
    x: exhibit.x,
    z: exhibit.z,
    y: exhibit.y,
    lookX: exhibit.lookX,
    lookZ: exhibit.lookZ,
    stand: exhibit.kind === "neon" ? 3.05 : exhibit.kind === "sculpture" ? 2.35 : 2.85,
    pitch: 0.02
  });
  const dist = Math.hypot(pose.x - exhibit.x, pose.z - exhibit.z) || 1;
  pose.pitch = Math.atan2((exhibit.y ?? 1.7) - ROTONDE.eye, dist);
  travelling = {
    t: 0,
    from: {...view},
    to: pose
  };
  walkTarget = null;
  showCartel(exhibit);
  if (exhibit.kind === "neon") {
    neonPanel.hidden = false;
    cartel.hidden = true;
  }
}

function applyCamera() {
  camera.position.set(view.x, ROTONDE.eye, view.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = view.yaw;
  camera.rotation.x = view.pitch;
}

function drawMap() {
  if (mapCanvas.hidden) return;
  const ctx = mapCanvas.getContext("2d");
  const s = mapCanvas.width;
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = "rgba(232,214,176,.7)";
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#d4b87a";
  ctx.beginPath();
  ctx.arc(s / 2 + view.x * 5.4, s / 2 + view.z * 5.4, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

hud.querySelector("[data-rotonde-map]").addEventListener("click", () => {
  mapCanvas.hidden = !mapCanvas.hidden;
});
hud.querySelector("[data-rotonde-help]").addEventListener("click", () => {
  hud.querySelector(".rotonde-help").style.display = "block";
});
hud.querySelector("[data-rotonde-classic]").addEventListener("click", () => {
  location.href = "./?visit=immersive";
});
hud.querySelector("[data-rotonde-resume]").addEventListener("click", resumeWalk);
neonPanel.addEventListener("submit", event => {
  event.preventDefault();
  buildNeon(neonInput.value);
});
neonInput.addEventListener("input", () => buildNeon(neonInput.value));
fileInput.addEventListener("change", () => {
  const file = fileInput.files && fileInput.files[0];
  if (!file || !pendingFree) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) return;
  const url = URL.createObjectURL(file);
  new THREE.TextureLoader().load(url, texture => {
    clampArtTexture(texture);
    const group = clickables.find(item => item.userData.exhibit?.id === pendingFree);
    if (group?.userData.art) {
      group.userData.art.material.map = texture;
      group.userData.art.material.color.set(0xffffff);
      group.userData.art.material.needsUpdate = true;
    }
    URL.revokeObjectURL(url);
  });
});

canvas.addEventListener("pointerdown", event => {
  if (event.target !== canvas) return;
  looking = true;
  lastPointer = {x: event.clientX, y: event.clientY, t: performance.now(), moved: false};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  const floor = hitFloor(event);
  if (floor && !focused) {
    const clamped = clampToWalkable(floor.point.x, floor.point.z);
    floorRing.position.set(clamped.x, 0.02, clamped.z);
    floorRing.visible = true;
  }
  if (!looking || !lastPointer) return;
  const dx = event.clientX - lastPointer.x;
  const dy = event.clientY - lastPointer.y;
  if (Math.hypot(dx, dy) > 4) lastPointer.moved = true;
  if (lastPointer.moved && !travelling) {
    view.yaw -= dx * 0.005;
    view.pitch = Math.max(-0.7, Math.min(0.55, view.pitch - dy * 0.004));
    lastPointer.x = event.clientX;
    lastPointer.y = event.clientY;
    movingHud = 1;
  }
});
canvas.addEventListener("pointerup", event => {
  const wasLook = lastPointer?.moved;
  looking = false;
  if (wasLook) {
    lastPointer = null;
    return;
  }
  lastPointer = null;
  if (focused) {
    resumeWalk();
    return;
  }
  const exhibit = hitExhibit(event);
  if (exhibit) {
    if (exhibit.kind === "free") {
      pendingFree = exhibit.id;
      fileInput.click();
    }
    travelTo(exhibit);
    return;
  }
  const floor = hitFloor(event);
  if (floor) {
    walkTarget = clampToWalkable(floor.point.x, floor.point.z);
  }
});

addEventListener("keydown", event => {
  if (event.key === "Escape") resumeWalk();
  keys.add(event.code);
});
addEventListener("keyup", event => keys.delete(event.code));
addEventListener("resize", resize);

function tickMove(dt) {
  if (travelling && !travelling.done) {
    travelling.t = Math.min(1, travelling.t + dt / 1.35);
    const k = travelling.t * travelling.t * (3 - 2 * travelling.t);
    view.x = travelling.from.x + (travelling.to.x - travelling.from.x) * k;
    view.z = travelling.from.z + (travelling.to.z - travelling.from.z) * k;
    view.yaw = travelling.from.yaw + (travelling.to.yaw - travelling.from.yaw) * k;
    view.pitch = travelling.from.pitch + (travelling.to.pitch - travelling.from.pitch) * k;
    if (travelling.t >= 1) travelling = {done: true, to: travelling.to};
    movingHud = 1;
    return;
  }
  if (travelling?.done) return;
  let dx = 0;
  let dz = 0;
  const speed = 2.35 * dt;
  if (keys.has("KeyW") || keys.has("KeyZ") || keys.has("ArrowUp")) {
    dx -= Math.sin(view.yaw) * speed;
    dz -= Math.cos(view.yaw) * speed;
  }
  if (keys.has("KeyS") || keys.has("ArrowDown")) {
    dx += Math.sin(view.yaw) * speed;
    dz += Math.cos(view.yaw) * speed;
  }
  if (keys.has("KeyA") || keys.has("KeyQ") || keys.has("ArrowLeft")) {
    dx -= Math.cos(view.yaw) * speed;
    dz += Math.sin(view.yaw) * speed;
  }
  if (keys.has("KeyD") || keys.has("ArrowRight")) {
    dx += Math.cos(view.yaw) * speed;
    dz -= Math.sin(view.yaw) * speed;
  }
  if (walkTarget) {
    const tx = walkTarget.x - view.x;
    const tz = walkTarget.z - view.z;
    const dist = Math.hypot(tx, tz);
    if (dist < 0.08) walkTarget = null;
    else {
      const step = Math.min(dist, 2.1 * dt);
      dx += tx / dist * step;
      dz += tz / dist * step;
      const wantYaw = Math.atan2(-tx, -tz);
      let diff = wantYaw - view.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      view.yaw += diff * Math.min(1, dt * 2.4);
    }
  }
  if (dx || dz) {
    const next = slideMove(view.x, view.z, dx, dz);
    view.x = next.x;
    view.z = next.z;
    movingHud = 1;
  }
}

let last = performance.now();
let frames = 0;
let fpsStamp = last;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tickMove(dt);
  applyCamera();
  movingHud = Math.max(0, movingHud - dt * 0.7);
  hud.classList.toggle("is-faded", movingHud > 0.05 && !focused);
  neonGroup.rotation.y += dt * 0.18;
  drawMap();
  renderer.info.autoReset = false;
  renderer.info.reset();
  composer.render();
  frames++;
  if (now - fpsStamp > 500) {
    overlay.dataset.museumDrawCalls = String(renderer.info.render.calls);
    overlay.dataset.museumFrameMs = String(((now - fpsStamp) / frames).toFixed(2));
    overlay.dataset.rotondeFps = String(Math.round(frames * 1000 / (now - fpsStamp)));
    frames = 0;
    fpsStamp = now;
  }
  requestAnimationFrame(tick);
}

function measureWhitePixels() {
  const gl = renderer.getContext();
  const w = renderer.domElement.width;
  const h = renderer.domElement.height;
  const pixels = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let white = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] === 255 && pixels[i + 1] === 255 && pixels[i + 2] === 255) white++;
  }
  overlay.dataset.rotondeWhitePixels = String(white);
  return white;
}

buildArchitecture();
makeReflector();
addLights();
hangFreeFrames();
placeNeon();
setupComposer();
resize();
applyCamera();

Promise.all([hangArtworks(), placeSculptures()]).then(() => {
  overlay.dataset.rotondeReady = "1";
  window.__TUM_ROTONDE_READY = true;
  window.__TUM_PREMIUM_READY = true;
  window.__ROTONDE_PILOTE = {
    approach(id) {
      const exhibit = exhibits.get(id);
      if (exhibit) travelTo(exhibit);
    },
    previewNeon(text) {
      neonInput.value = text;
      neonPanel.hidden = false;
      buildNeon(text);
      travelTo(exhibits.get("neon"));
    },
    resume: resumeWalk,
    measureWhitePixels,
    view,
    setView(next) {
      if (Number.isFinite(next.x)) view.x = next.x;
      if (Number.isFinite(next.z)) view.z = next.z;
      if (Number.isFinite(next.yaw)) view.yaw = next.yaw;
      if (Number.isFinite(next.pitch)) view.pitch = next.pitch;
      travelling = null;
      walkTarget = null;
    }
  };
  requestAnimationFrame(tick);
}).catch(error => {
  console.error("[Rotonde] scene failed", error);
});
