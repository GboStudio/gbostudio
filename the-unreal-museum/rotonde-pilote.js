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
  DOME,
  ART_Y,
  FREE_Y,
  FLOATING_BLOCKS,
  fitDistance,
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
} from "./rotonde-layout.mjs?v=20261223decor2";
import {
  CLIP_SECONDS,
  CLIP_SIZE,
  PHOTO_SIZE,
  HUNT_STORAGE_KEY,
  NEON_COLORS,
  NEON_ROTONDE_MAX,
  neonColorId,
  clipCamera,
  clipFileName,
  collectShard,
  freeFrameNumber,
  huntComplete,
  lowerQuality,
  resolveQuality,
  shouldLowerQuality,
  neonLink,
  neonUntilLabel,
  normalizeHunt,
  parseNeonLink,
  parseWorkParam,
  pickClipMime,
  resolvePhase,
  rotondeNeonText,
  shardInReach,
  shardSpots,
  tourStep,
  workLink
} from "./rotonde-viral.mjs?v=20261223decor2";
import {
  FRAME_BORDER,
  cofferTexture,
  columnParts,
  domeGeometry,
  dustPositions,
  gildingTexture,
  hewnBlockGeometry,
  friezeTexture,
  neonTubeParts,
  ornateFrameParts,
  rosaceTexture
} from "./rotonde-decor.js?v=20261223decor2";
import {CC0_FONT} from "./assets/fonts/dream-orphans.js?v=20261218cc0";

const overlay = document.getElementById("walkOverlay");
const canvas = document.getElementById("walkCanvas");
if (!overlay || !canvas) throw new Error("Rotonde canvas missing");

const mobile = matchMedia("(pointer:coarse)").matches || matchMedia("(max-width:800px)").matches;
const style = document.createElement("link");
style.rel = "stylesheet";
style.href = "./rotonde-pilote.css?v=20261223decor2";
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
const gildRelief = gildingTexture(THREE);
// Or des cadres : métal chaud, relief de perles, une pointe d’émission pour rester riche dans l’ombre.
const gilt = new THREE.MeshStandardMaterial({
  color: 0xd2a650,
  roughness: 0.36,
  metalness: 0.82,
  bumpMap: gildRelief,
  bumpScale: 2.4,
  emissive: 0x4a3410,
  emissiveIntensity: 0.55,
  envMapIntensity: 1.1
});
const panelPlaster = new THREE.MeshStandardMaterial({color: 0xdccfb9, roughness: 0.86, metalness: 0});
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
// Références gardées pour le passage du jour à la nuit.
const world = {mirror: null, bloom: null, spots: [], sky: null, rays: null, hemi: null, sun: null, oculus: null, neonGlow: null, neonHalo: null, neonMaterial: null, dome: null, dust: null, pools: null, neonFloor: null, neonSprite: null, ring: null, cove: null, coveStrip: null, sunPool: null, neonBase: 0.8, glowBase: 2, haloBase: 0.4, neonLit: 0};
const floaters = [];
const freeHalos = [];
// Matériaux qui s’éclairent d’eux-mêmes la nuit : plaques et toiles vides restent lisibles.
const nightGlow = [];
const shardMeshes = new Map();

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
  const filletGeoms = [];
  const friezeGeoms = [];
  const coveGeoms = [];
  const trimGeoms = [];
  for (let i = 0; i < 8; i++) {
    const pose = wallPose(i);
    const wall = new THREE.BoxGeometry(6.55, ROTONDE.wallHeight, 0.38);
    wall.rotateY(pose.angle);
    wall.translate(pose.x, ROTONDE.wallHeight / 2, pose.z);
    wallGeoms.push(wall);

    // Panneau de cimaise en saillie derrière chaque œuvre, ceint d’un filet de laiton.
    const hung = hangingOn(i);
    if (hung) {
      const pw = hung.w + 1.5;
      const ph = hung.h + 1.7;
      const place = (geometry, dx, dy, out) => {
        geometry.rotateY(pose.angle);
        geometry.translate(pose.x + pose.nx * out + Math.cos(pose.angle) * dx, hung.y + 0.12 + dy, pose.z + pose.nz * out - Math.sin(pose.angle) * dx);
        return geometry;
      };
      nicheGeoms.push(place(new THREE.BoxGeometry(pw, ph, 0.05), 0, 0, 0.205));
      const fillet = 0.03;
      filletGeoms.push(
        place(new THREE.BoxGeometry(pw + fillet * 2, fillet, 0.07), 0, ph / 2 + fillet / 2, 0.21),
        place(new THREE.BoxGeometry(pw + fillet * 2, fillet, 0.07), 0, -(ph / 2 + fillet / 2), 0.21),
        place(new THREE.BoxGeometry(fillet, ph, 0.07), -(pw / 2 + fillet / 2), 0, 0.21),
        place(new THREE.BoxGeometry(fillet, ph, 0.07), pw / 2 + fillet / 2, 0, 0.21)
      );
    }

    const cornice = new THREE.BoxGeometry(6.7, 0.22, 0.5);
    cornice.rotateY(pose.angle);
    cornice.translate(pose.x + pose.nx * 0.08, ROTONDE.wallHeight - 0.08, pose.z + pose.nz * 0.08);
    trimGeoms.push(cornice);
    // Frise gravée sous la corniche et rampe lumineuse cachée au-dessus.
    const frieze = new THREE.PlaneGeometry(6.4, 0.46);
    frieze.rotateY(pose.angle + Math.PI);
    frieze.translate(pose.x + pose.nx * 0.2, ROTONDE.wallHeight - 0.5, pose.z + pose.nz * 0.2);
    friezeGeoms.push(frieze);
    const strip = new THREE.BoxGeometry(6.5, 0.05, 0.12);
    strip.rotateY(pose.angle);
    strip.translate(pose.x + pose.nx * 0.3, ROTONDE.wallHeight + 0.06, pose.z + pose.nz * 0.3);
    coveGeoms.push(strip);

    const plinth = new THREE.BoxGeometry(6.7, 0.28, 0.48);
    plinth.rotateY(pose.angle);
    plinth.translate(pose.x + pose.nx * 0.06, 0.14, pose.z + pose.nz * 0.06);
    trimGeoms.push(plinth);
  }
  addMesh(mergeGeometries(wallGeoms, false), marble);
  addMesh(mergeGeometries(nicheGeoms, false), panelPlaster, {cast: false});
  addMesh(mergeGeometries(filletGeoms, false), brass, {cast: false});
  const friezeMap = friezeTexture(THREE);
  const friezeMaterial = new THREE.MeshStandardMaterial({map: friezeMap, roughness: 0.7, metalness: 0.05, emissive: 0xffffff, emissiveMap: friezeMap, emissiveIntensity: 0});
  nightGlow.push({material: friezeMaterial, max: 0.3});
  addMesh(mergeGeometries(friezeGeoms, false), friezeMaterial, {cast: false});
  const coveMaterial = new THREE.MeshBasicMaterial({color: 0xffd9a0, fog: false});
  addMesh(mergeGeometries(coveGeoms, false), coveMaterial, {cast: false, receive: false});
  world.coveStrip = coveMaterial;

  // Bandeau de marbre sombre au sol, entre les colonnes et les murs, souligné de deux filets de laiton.
  const band = (inner, outer, material, y) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 8, 1), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    mesh.userData.floor = true;
    scene.add(mesh);
  };
  band(6.72, 7.12, new THREE.MeshStandardMaterial({color: 0x26332d, roughness: 0.2, metalness: 0.12}), 0.015);
  band(6.66, 6.72, brass, 0.016);
  band(7.12, 7.18, brass, 0.016);
  addMesh(mergeGeometries(trimGeoms, false), travertine);

  // Colonnes cannelées, base et chapiteau.
  const shafts = [];
  for (const column of columnPositions()) shafts.push(...columnParts(THREE, column));
  addMesh(mergeGeometries(shafts, false), marble);

  // Centre de la salle : rosace incrustée, socle bas et grand anneau de marbre.
  const rosace = new THREE.Mesh(
    new THREE.CircleGeometry(3.5, 64),
    new THREE.MeshStandardMaterial({map: rosaceTexture(THREE), transparent: true, roughness: 0.22, metalness: 0.06, depthWrite: false})
  );
  rosace.rotation.x = -Math.PI / 2;
  rosace.position.y = 0.006;
  rosace.receiveShadow = true;
  rosace.userData.floor = true;
  scene.add(rosace);

  const stone = new THREE.MeshStandardMaterial({color: 0xe9dfcf, roughness: 0.34, metalness: 0.04});
  const base = addMesh(new THREE.CylinderGeometry(1.12, 1.22, 0.42, 56), stone, {position: [0, 0.21, 0]});
  base.name = "rotonde-bench";
  addMesh(new THREE.CylinderGeometry(1.16, 1.16, 0.035, 56), brass, {position: [0, 0.438, 0], cast: false});
  addMesh(new THREE.CylinderGeometry(0.5, 0.62, 0.3, 40), stone, {position: [0, 0.6, 0]});
  const ringMarble = polished.clone();
  ringMarble.color = new THREE.Color(0xf4efe6);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.15, 28, 112), ringMarble);
  ring.position.y = 0.75 + 1.02 + 0.13;
  ring.castShadow = true;
  ring.receiveShadow = true;
  scene.add(ring);
  const inlay = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.156, 8, 112, Math.PI * 2), gilt);
  inlay.scale.set(1, 1, 0.16);
  ring.add(inlay);
  world.ring = ring;

  // Ombres de contact : une tache douce sous chaque volume posé au sol.
  const contact = [];
  const blot = (x, z, size) => {
    const quad = new THREE.PlaneGeometry(size, size);
    quad.rotateX(-Math.PI / 2);
    quad.translate(x, 0.02, z);
    contact.push(quad);
  };
  for (const column of columnPositions()) blot(column.x, column.z, 1.9);
  for (const item of SCULPTURES) blot(item.x, item.z, 1.9);
  blot(NEON_PLINTH.x, NEON_PLINTH.z, 1.9);
  blot(0, 0, 4.2);
  const contactMesh = new THREE.Mesh(
    mergeGeometries(contact, false),
    new THREE.MeshBasicMaterial({map: softGlowMap(), color: 0x1e160c, transparent: true, opacity: 0.5, depthWrite: false, fog: false})
  );
  contactMesh.renderOrder = 3;
  scene.add(contactMesh);

  // Voûte à caissons et oculus : le ciel n’entre plus que par le sommet.
  const coffers = cofferTexture(THREE);
  const dome = new THREE.Mesh(
    domeGeometry(THREE),
    new THREE.MeshStandardMaterial({
      map: coffers,
      bumpMap: coffers,
      bumpScale: 5,
      roughness: 0.82,
      metalness: 0,
      side: THREE.DoubleSide,
      emissive: 0xffffff,
      emissiveMap: coffers,
      emissiveIntensity: 0.34
    })
  );
  dome.castShadow = false;
  dome.receiveShadow = false;
  scene.add(dome);
  world.dome = dome.material;
  // Lumière de corniche : un voile chaud qui monte de la base de la voûte et s’éteint vers l’oculus.
  const coveGeometry = domeGeometry(THREE);
  const coveUv = coveGeometry.attributes.uv;
  const coveColors = new Float32Array(coveUv.count * 3);
  for (let i = 0; i < coveUv.count; i++) {
    const k = Math.pow(Math.max(0, 1 - coveUv.getY(i) / 0.55), 1.8);
    coveColors[i * 3] = k;
    coveColors[i * 3 + 1] = k * 0.8;
    coveColors[i * 3 + 2] = k * 0.52;
  }
  coveGeometry.setAttribute("color", new THREE.BufferAttribute(coveColors, 3));
  coveGeometry.scale(0.997, 0.999, 0.997);
  const cove = new THREE.Mesh(coveGeometry, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false}));
  scene.add(cove);
  world.cove = cove.material;

  // Tache de lumière au sol, sous l’oculus.
  const sunPool = new THREE.Mesh(
    new THREE.CircleGeometry(3.6, 48),
    new THREE.MeshBasicMaterial({map: softGlowMap(), color: 0xffe9c0, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})
  );
  sunPool.rotation.x = -Math.PI / 2;
  sunPool.position.set(0.7, 0.028, 0.5);
  sunPool.renderOrder = 5;
  scene.add(sunPool);
  world.sunPool = sunPool.material;

  const oculusRim = addMesh(new THREE.TorusGeometry(DOME.oculusRadius - 0.1, 0.2, 12, 64), travertine, {
    rotation: [Math.PI / 2, 0, 0],
    position: [0, DOME.topY, 0]
  });
  oculusRim.castShadow = false;
  addMesh(new THREE.TorusGeometry(DOME.oculusRadius - 0.34, 0.05, 8, 64), brass, {
    rotation: [Math.PI / 2, 0, 0],
    position: [0, DOME.topY - 0.12, 0],
    cast: false
  });

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(36, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: {value: new THREE.Color(0x7eabc8)},
        mid: {value: new THREE.Color(0xd8c4a6)},
        bot: {value: new THREE.Color(0xe4d3ba)},
        night: {value: 0}
      },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform float night; void main(){ vec3 d=normalize(vP); float h=d.y; vec3 c=mix(bot, mid, smoothstep(-0.15,0.18,h)); c=mix(c, top, smoothstep(0.12,0.72,h)); vec3 q=d*170.0; vec3 g=floor(q); float r=fract(sin(dot(g,vec3(12.9898,78.233,37.719)))*43758.5453); float dotm=1.0-smoothstep(0.08,0.42,length(fract(q)-0.5)); c+=vec3(0.62,0.68,0.8)*step(0.9972,r)*dotm*smoothstep(0.08,0.5,h)*night; float md=distance(d, normalize(vec3(0.16,0.95,-0.22))); c+=vec3(0.9,0.92,0.86)*(smoothstep(0.052,0.046,md)*0.92+smoothstep(0.3,0.05,md)*0.14)*night; gl_FragColor=vec4(c,1.0); }"
    })
  );
  scene.add(sky);
  world.sky = sky.material;

  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      tint: {value: new THREE.Color(0xf3e0c0)},
      opacity: {value: 0.02}
    },
    vertexShader: "varying float vH; void main(){ vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying float vH; uniform vec3 tint; uniform float opacity; void main(){ float fade = smoothstep(0.0, 0.22, vH) * smoothstep(1.0, 0.72, vH); gl_FragColor = vec4(tint, opacity * fade); }"
  });
  const beamHeight = DOME.topY + 0.6;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(DOME.oculusRadius - 0.35, DOME.oculusRadius + 0.75, beamHeight, 32, 1, true), rayMat);
  beam.position.y = beamHeight / 2;
  scene.add(beam);
  for (let i = 0; i < 5; i++) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.2, beamHeight, 10, 1, true), rayMat);
    const a = i * Math.PI * 2 / 5 + 0.4;
    ray.position.set(Math.sin(a) * 1.15, beamHeight / 2, Math.cos(a) * 1.15);
    ray.rotation.z = Math.sin(a) * 0.05;
    ray.rotation.x = Math.cos(a) * 0.05;
    scene.add(ray);
  }

  // Marbre en apesanteur : des blocs taillés montent lentement dans la lumière.
  const blockMarble = marble.clone();
  blockMarble.flatShading = true;
  blockMarble.roughness = 0.5;
  FLOATING_BLOCKS.forEach((block, index) => {
    const mesh = new THREE.Mesh(hewnBlockGeometry(THREE, index + 1), blockMarble);
    mesh.scale.setScalar(block.s);
    mesh.position.set(block.x, block.y, block.z);
    mesh.rotation.set(index * 0.7, index * 1.3, index * 0.4);
    mesh.castShadow = !mobile && block.y < DOME.topY;
    mesh.receiveShadow = false;
    scene.add(mesh);
    floaters.push({mesh, block, spin: 0.05 + (index % 3) * 0.025, drift: 0.14 + (index % 4) * 0.05, phase: index * 1.9});
  });

  // Poussière dans le faisceau.
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions(mobile ? 140 : 260), 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
    map: softGlowMap(),
    color: 0xfff0d2,
    size: 0.07,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  }));
  scene.add(dust);
  world.dust = dust;
  world.rays = rayMat;
}

function makeReflector() {
  const size = mobile ? 384 : 1024;
  const mirror = new Reflector(new THREE.CircleGeometry(ROTONDE.radius - 0.08, 64), {
    clipBias: 0.003,
    textureWidth: size,
    textureHeight: size,
    color: 0xd9cfc0,
    multisample: 0
  });
  mirror.rotateX(-Math.PI / 2);
  mirror.position.y = 0.012;
  // Le shader du Reflector écrit une opacité de 1 : sans ce remplacement le sol est un miroir plein
  // et ni le marbre ni la rosace ne se voient. Si la ligne change dans Three.js, le miroir reste plein.
  const mirrorLine = "gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );";
  if (mirror.material.fragmentShader.includes(mirrorLine)) {
    mirror.material.uniforms.mirrorOpacity = {value: mobile ? 0.36 : 0.5};
    mirror.material.fragmentShader = "uniform float mirrorOpacity;\n" + mirror.material.fragmentShader.replace(mirrorLine, "gl_FragColor = vec4( blendOverlay( base.rgb, color ), mirrorOpacity );");
    overlay.dataset.rotondeMirror = "partial";
  } else {
    overlay.dataset.rotondeMirror = "full";
  }
  mirror.material.transparent = true;
  mirror.material.depthWrite = false;
  mirror.renderOrder = 2;
  mirror.userData.floor = true;
  scene.add(mirror);
  world.mirror = mirror;
  return mirror;
}

/** Œuvre ou cadre libre accroché sur un mur donné, avec sa hauteur. */
function hangingOn(wall) {
  const art = ARTWORKS.find(item => item.wall === wall);
  if (art) return {w: art.w, h: art.h, y: ART_Y};
  const free = FREE_FRAMES.find(item => item.wall === wall);
  return free ? {w: free.w, h: free.h, y: FREE_Y} : null;
}

function frameGroup({w, h, artMap, free}) {
  const group = new THREE.Group();
  // Cadre doré mouluré, applique comprise : une seule géométrie par cadre.
  const outer = new THREE.Mesh(mergeGeometries(ornateFrameParts(THREE, w, h), false), gilt);
  outer.castShadow = true;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.02), linen);
  mat.position.z = 0.03;
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w - (free ? 0.3 : 0), h - (free ? 0.3 : 0)),
    artMap
      ? new THREE.MeshBasicMaterial({map: artMap, toneMapped: true})
      : new THREE.MeshStandardMaterial({color: 0xf7f1e6, roughness: 0.86, metalness: 0})
  );
  art.position.z = 0.036;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass);
  pane.position.z = 0.042;
  // Halo chaud sur le mur, derrière le cadre : la lumière de l’applique.
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(w + FRAME_BORDER * 2 + 2.6, h + FRAME_BORDER * 2 + 2.9),
    poolMaterial()
  );
  pool.position.set(0, 0.25, -0.012);
  pool.renderOrder = 1;
  group.add(pool, outer, mat, art, pane);
  group.userData.art = art;
  art.material.side = THREE.DoubleSide;
  return group;
}

let poolShared = null;
function poolMaterial() {
  if (!poolShared) {
    poolShared = new THREE.MeshBasicMaterial({map: softGlowMap(), color: 0xffd9a0, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
    world.pools = poolShared;
  }
  return poolShared;
}

function hangOnWall(wall, group, y = ART_Y) {
  const pose = wallPose(wall);
  group.position.set(pose.x + pose.nx * 0.245, y, pose.z + pose.nz * 0.245);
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
    roughness: 0.38,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0
  }));
  nightGlow.push({material: mesh.material, max: 0.42});
  return mesh;
}

function plinth(x, z, h = 0.92, cap = brass) {
  const mesh = addMesh(new THREE.BoxGeometry(0.72, h, 0.72), travertine, {position: [x, h / 2, z]});
  addMesh(new THREE.BoxGeometry(0.8, 0.06, 0.8), cap, {position: [x, h + 0.03, z], cast: false});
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
    const pose = hangOnWall(art.wall, group, ART_Y);
    group.userData.exhibit = {
      id: art.id,
      title: art.title,
      artist: art.artist,
      kind: "artwork",
      w: art.w + FRAME_BORDER * 2,
      x: group.position.x,
      y: ART_Y,
      z: group.position.z,
      lookX: pose.nx,
      lookZ: pose.nz
    };
    clickables.push(group);
    exhibits.set(art.id, group.userData.exhibit);
    const spot = new THREE.SpotLight(0xffe2b8, mobile ? 6.5 : 9.5, 10, 0.44, 0.6, 1.2);
    spot.position.set(pose.x + pose.nx * 1.7, 6.1, pose.z + pose.nz * 1.7);
    spot.target = group;
    spot.castShadow = !mobile;
    scene.add(spot, spot.target);
    world.spots.push(spot);
  }
}

let glowMap = null;
/** Dégradé radial partagé : la lueur des cadres libres s’éteint avant le bord du plan. */
function softGlowMap() {
  if (glowMap) return glowMap;
  const board = document.createElement("canvas");
  board.width = board.height = 128;
  const ctx = board.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.55, "rgba(255,255,255,0.42)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  glowMap = new THREE.CanvasTexture(board);
  return glowMap;
}

function hangFreeFrames() {
  for (const frame of FREE_FRAMES) {
    const group = frameGroup({w: frame.w, h: frame.h, artMap: null, free: true});
    const pose = hangOnWall(frame.wall, group, FREE_Y);
    const number = freeFrameNumber(frame.id);
    // Plaque numérotée et lueur douce : le cadre vide se lit comme une place à prendre.
    const plate = plaque(`N° ${number} · LIBRE`);
    plate.scale.setScalar(1.5);
    plate.position.set(0, -(frame.h / 2 + FRAME_BORDER + 0.2), 0.03);
    group.add(plate);
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(frame.w + 2.2, frame.h + 2.2),
      new THREE.MeshBasicMaterial({map: softGlowMap(), color: 0xf0c878, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})
    );
    halo.position.z = -0.045;
    group.add(halo);
    freeHalos.push({mesh: halo, id: frame.id, phase: freeHalos.length * 1.7});
    group.userData.art.material.emissive.set(0xf7f1e6);
    group.userData.art.material.emissiveIntensity = 0;
    nightGlow.push({material: group.userData.art.material, max: 0.3});
    group.userData.exhibit = {
      id: frame.id,
      number,
      title: `Cadre libre N° ${number}`,
      artist: "Essayez votre image ici. Elle reste sur cet appareil.",
      kind: "free",
      w: frame.w + FRAME_BORDER * 2,
      x: group.position.x,
      y: FREE_Y,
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
    spot.userData.shadow = false;
    scene.add(spot, spot.target);
    world.spots.push(spot);
  }
}

let neonGroup = new THREE.Group();
let neonColor = "rose";
const neonAcrylic = new THREE.MeshStandardMaterial({color: 0x0d0b0c, transparent: true, opacity: 0.66, roughness: 0.06, metalness: 0.25, depthWrite: false});
// L’enseigne regarde l’endroit où le visiteur s’arrête pour la lire.
const NEON_FACING = Math.atan2(NEON_PLINTH.x, NEON_PLINTH.z + 2.4);

/** Néon en tubes de verre sur plaque d’acrylique fumé, tenue par deux entretoises de laiton. */
function buildNeon(text) {
  while (neonGroup.children.length) {
    const child = neonGroup.children.pop();
    child.traverse?.(obj => {
      obj.geometry?.dispose?.();
      if (obj.isSprite) obj.material.dispose();
    });
  }
  const clean = rotondeNeonText(text) || NEON_PLINTH.text;
  const tint = NEON_COLORS[neonColor] || NEON_COLORS.rose;
  world.neonMaterial?.dispose?.();
  const material = new THREE.MeshStandardMaterial({
    color: 0x140c0e,
    emissive: tint.tube,
    emissiveIntensity: world.neonBase,
    roughness: 0.3,
    metalness: 0
  });
  world.neonMaterial = material;
  // Cœur de tube très clair, sans jamais atteindre le blanc pur.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      "gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.9));\n#include <tonemapping_fragment>"
    );
  };
  const cap = 0.22;
  const built = neonTubeParts(THREE, CC0_FONT, clean, cap, 0.011);
  const total = Math.max(0.3, built.width);
  if (built.parts.length) {
    const merged = mergeGeometries(built.parts, false);
    built.parts.forEach(part => part.dispose());
    merged.translate(-built.width / 2, 0, 0);
    const tubes = new THREE.Mesh(merged, material);
    tubes.castShadow = false;
    neonGroup.add(tubes);
  }
  const plate = new THREE.Mesh(new THREE.BoxGeometry(total + 0.26, cap + 0.2, 0.01), neonAcrylic);
  plate.position.set(0, cap * 0.38, -0.034);
  plate.castShadow = false;
  neonGroup.add(plate);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.1, 8), brass);
    post.position.set(side * (total / 2 + 0.06), cap * 0.38 - (cap + 0.2) / 2 - 0.05, -0.034);
    post.castShadow = false;
    neonGroup.add(post);
  }
  // Halo du tube : un voile coloré qui suit la longueur du texte.
  const veil = new THREE.Sprite(new THREE.SpriteMaterial({map: softGlowMap(), color: tint.glow, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  veil.scale.set(total + 1.3, 1.15, 1);
  veil.position.set(0, cap * 0.4, 0.02);
  neonGroup.add(veil);
  world.neonSprite = veil.material;
  neonGroup.position.set(NEON_PLINTH.x, 1.25, NEON_PLINTH.z);
  // Allumage : le tube hésite une seconde avant de tenir.
  world.neonLit = 0;
  // Le nouveau matériau reprend l’intensité du jour ou de la nuit au prochain rendu.
  phaseApplied = -1;
}

function placeNeon() {
  // Dessus sombre et mat : le néon ne brûle plus son socle.
  plinth(NEON_PLINTH.x, NEON_PLINTH.z, 0.96, walnut);
  const spill = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 40),
    new THREE.MeshBasicMaterial({map: softGlowMap(), color: 0xf0589c, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(NEON_PLINTH.x, 0.024, NEON_PLINTH.z);
  spill.renderOrder = 4;
  scene.add(spill);
  world.neonFloor = spill.material;
  scene.add(neonGroup);
  buildNeon(NEON_PLINTH.text);
  const plate = plaque("Néon 3D");
  plate.position.set(NEON_PLINTH.x, 0.64, NEON_PLINTH.z + 0.365);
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
  glow.position.set(NEON_PLINTH.x, 1.6, NEON_PLINTH.z);
  scene.add(glow);
  const halo = new THREE.PointLight(0xffd0e4, 0.55, 3.4, 2);
  halo.position.set(NEON_PLINTH.x, 1.5, NEON_PLINTH.z + 0.7);
  scene.add(halo);
  world.neonGlow = glow;
  world.neonHalo = halo;
}

/** Cinq éclats d’or à trouver. Déjà ramassés sur cet appareil : ils ne reviennent pas. */
function placeShards(found) {
  const geometry = new THREE.OctahedronGeometry(0.075, 0);
  const material = new THREE.MeshStandardMaterial({color: 0x8a6418, emissive: 0xf0b84a, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.85});
  const hitGeometry = new THREE.SphereGeometry(0.3, 8, 6);
  const hitMaterial = new THREE.MeshBasicMaterial({visible: false});
  for (const spot of shardSpots()) {
    if (found.includes(spot.id)) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(spot.x, spot.y, spot.z);
    mesh.castShadow = false;
    scene.add(mesh);
    const hit = new THREE.Mesh(hitGeometry, hitMaterial);
    hit.position.copy(mesh.position);
    hit.userData.exhibit = {id: spot.id, kind: "shard", x: spot.x, y: spot.y, z: spot.z};
    scene.add(hit);
    clickables.push(hit);
    shardMeshes.set(spot.id, {mesh, hit, spot, leaving: 0});
  }
}

function addLights() {
  const hemi = new THREE.HemisphereLight(0xf3e6d2, 0x8a7a66, 0.48);
  scene.add(hemi);
  world.hemi = hemi;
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
  world.sun = sun;
  const oculus = new THREE.SpotLight(0xfff4e4, mobile ? 5.5 : 7.5, 22, 0.5, 0.7, 1);
  oculus.position.set(0, DOME.topY + 1.2, 0);
  oculus.target.position.set(0, 0, 0);
  oculus.castShadow = !mobile;
  scene.add(oculus, oculus.target);
  world.oculus = oculus;
}

// Passe finale : flou doux hors du centre quand on s’arrête devant une œuvre, vignettage, blanc plafonné.
const clampShader = {
  uniforms: {tDiffuse: {value: null}, vignette: {value: 0.2}, focus: {value: 0}, texel: {value: new THREE.Vector2(1 / 1280, 1 / 800)}},
  vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: "uniform sampler2D tDiffuse; uniform float vignette; uniform float focus; uniform vec2 texel; varying vec2 vUv; void main(){ vec2 d=vUv-0.5; float r=length(d); vec4 c=texture2D(tDiffuse,vUv); float blur=focus*smoothstep(0.24,0.6,r)*5.0; if(blur>0.05){ vec2 o=texel*blur; vec2 p=vec2(o.x,-o.y)*0.7; c=(c+texture2D(tDiffuse,vUv+vec2(o.x,0.0))+texture2D(tDiffuse,vUv-vec2(o.x,0.0))+texture2D(tDiffuse,vUv+vec2(0.0,o.y))+texture2D(tDiffuse,vUv-vec2(0.0,o.y))+texture2D(tDiffuse,vUv+o*0.7)+texture2D(tDiffuse,vUv-o*0.7)+texture2D(tDiffuse,vUv+p)+texture2D(tDiffuse,vUv-p))/9.0; } c.rgb*=1.0-vignette*smoothstep(0.34,0.86,r); c.rgb=min(c.rgb, vec3(250.0/255.0)); gl_FragColor=c; }"
};
let finalPass = null;
let focusK = 0;

let composer = null;
function setupComposer() {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), mobile ? 0.12 : 0.18, 0.42, 0.82);
  composer.addPass(bloom);
  world.bloom = bloom;
  composer.addPass(new OutputPass());
  finalPass = new ShaderPass(clampShader);
  composer.addPass(finalPass);
}

const hud = document.createElement("div");
hud.className = "rotonde-hud";
hud.innerHTML = `
  <div class="rotonde-hud-top">
    <div class="rotonde-title">Salle vitrine pilote<strong>Rotonde</strong></div>
    <div class="rotonde-tools">
      <button type="button" data-rotonde-hunt aria-label="Éclats d’or trouvés">◆ <span data-rotonde-hunt-count>0/5</span></button>
      <button type="button" data-rotonde-photo aria-label="Prendre une photo verticale à partager">Photo</button>
      <button type="button" data-rotonde-phase aria-pressed="false" aria-label="Passer à la nuit">☾</button>
      <button type="button" data-rotonde-map aria-label="Mini-plan">Plan</button>
      <button type="button" data-rotonde-help aria-label="Raccourcis">?</button>
    </div>
  </div>
  <canvas class="rotonde-map" width="132" height="132" hidden></canvas>
  <button type="button" class="rotonde-back" data-rotonde-classic>Visite classique</button>
  <nav class="rotonde-tour" aria-label="Aller d’œuvre en œuvre">
    <button type="button" data-rotonde-prev aria-label="Œuvre précédente">‹</button>
    <button type="button" data-rotonde-next>Œuvre suivante ›</button>
  </nav>
  <p class="rotonde-help">Touchez une œuvre ou le sol pour avancer · glissez pour regarder · Échap pour revenir</p>
  <p class="rotonde-status" role="status" aria-live="polite" hidden></p>
  <aside class="rotonde-cartel" hidden>
    <small>CARTEL</small>
    <h2></h2>
    <p></p>
    <div class="rotonde-actions"></div>
    <button type="button" data-rotonde-resume>Reprendre la visite</button>
  </aside>
  <form class="rotonde-neon-panel" hidden>
    <label for="rotondeNeonText">VOTRE NÉON 3D</label>
    <input id="rotondeNeonText" maxlength="${NEON_ROTONDE_MAX}" value="ROTONDE" autocomplete="off">
    <div class="rotonde-neon-actions">
      <button type="submit">Allumer</button>
      <button type="button" data-rotonde-neon-share>Partager · 24 h</button>
      <button type="button" data-rotonde-neon-clip>Vidéo ${CLIP_SECONDS} s</button>
    </div>
    <div class="rotonde-neon-colors" role="group" aria-label="Couleur du tube"></div>
    <p class="rotonde-neon-note">Le lien allume votre néon pendant 24 h pour les personnes qui l’ouvrent. Rien n’est publié dans la salle.</p>
  </form>
  <aside class="rotonde-share" hidden aria-label="Votre image à partager">
    <small>À PARTAGER</small>
    <div class="rotonde-share-media"></div>
    <p></p>
    <div class="rotonde-share-actions">
      <button type="button" data-rotonde-share-native hidden>Partager</button>
      <a data-rotonde-share-download>Télécharger</a>
      <button type="button" data-rotonde-share-close>Fermer</button>
    </div>
  </aside>
  <div class="rotonde-rec" hidden><i aria-hidden="true"></i><span>Enregistrement de la vidéo</span><button type="button" data-rotonde-rec-cancel>Annuler</button></div>
  <input class="rotonde-file" type="file" accept="image/jpeg,image/png,image/webp">
`;
overlay.appendChild(hud);

const mapCanvas = hud.querySelector(".rotonde-map");
const cartel = hud.querySelector(".rotonde-cartel");
const cartelActions = hud.querySelector(".rotonde-actions");
const neonPanel = hud.querySelector(".rotonde-neon-panel");
const neonInput = hud.querySelector("#rotondeNeonText");
const fileInput = hud.querySelector(".rotonde-file");
const statusLine = hud.querySelector(".rotonde-status");
const sharePanel = hud.querySelector(".rotonde-share");
const shareMedia = hud.querySelector(".rotonde-share-media");
const shareNative = hud.querySelector("[data-rotonde-share-native]");
const shareDownload = hud.querySelector("[data-rotonde-share-download]");
const recPill = hud.querySelector(".rotonde-rec");
const phaseButton = hud.querySelector("[data-rotonde-phase]");
const huntButton = hud.querySelector("[data-rotonde-hunt]");
const huntCount = hud.querySelector("[data-rotonde-hunt-count]");
const ambient = createAmbientSound({overlay, tools: hud.querySelector(".rotonde-tools")});
ambient.setVisitOpen(true);

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const neonArrival = parseNeonLink(location.search);
const deepWork = parseWorkParam(location.search);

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
let lastStop = null;
let intro = null;
let clip = null;
let shareItem = null;
let statusTimer = 0;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const floorRing = new THREE.Mesh(
  new THREE.RingGeometry(0.16, 0.22, 28),
  new THREE.MeshBasicMaterial({color: 0xf0d7a2, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false})
);
floorRing.rotation.x = -Math.PI / 2;
floorRing.visible = false;
scene.add(floorRing);

function say(text, ms = 5200) {
  statusLine.textContent = text;
  statusLine.hidden = !text;
  clearTimeout(statusTimer);
  if (text && ms > 0) statusTimer = setTimeout(() => { statusLine.hidden = true; }, ms);
}

/* ---------- Jour et nuit, à l’heure du visiteur ---------- */
const PHASES = {
  jour: {top: 0x7eabc8, mid: 0xd8c4a6, bot: 0xe4d3ba, fog: 0xc9bba6, hemiSky: 0xf3e6d2, hemiGround: 0x8a7a66, hemi: 0.33, sun: 0xffe7c4, sunPower: mobile ? 1.4 : 1.75, oculus: 0xfff0da, oculusPower: mobile ? 9 : 12, exposure: mobile ? 0.78 : 0.82, env: mobile ? 0.26 : 0.32, ray: 0xf3e0c0, rayOpacity: 0.02, neon: 1.5, glow: 1.5, halo: 0.3, stars: 0, dome: 0.34, pool: 0.3, dust: 0.5, spill: 0.1, cove: 0.1, sunPool: 0.17},
  nuit: {top: 0x0a1430, mid: 0x1b2748, bot: 0x262c44, fog: 0x171b28, hemiSky: 0x8ea2d2, hemiGround: 0x2c2f3a, hemi: 0.2, sun: 0xa9c1ff, sunPower: 0.2, oculus: 0xbcd0ff, oculusPower: mobile ? 2.1 : 2.8, exposure: mobile ? 0.8 : 0.84, env: mobile ? 0.17 : 0.16, ray: 0xa8c4ff, rayOpacity: 0.026, neon: 1.7, glow: 2.6, halo: 0.5, stars: 1, dome: 0.06, pool: 0.5, dust: 0.3, spill: 0.18, cove: 0.62, sunPool: 0.1}
};
const phaseColors = {};
for (const key of ["top", "mid", "bot", "fog", "hemiSky", "hemiGround", "sun", "oculus", "ray"]) {
  phaseColors[key] = {jour: new THREE.Color(PHASES.jour[key]), nuit: new THREE.Color(PHASES.nuit[key]), now: new THREE.Color()};
}
let phase = resolvePhase(location.search);
let phaseK = phase === "nuit" ? 1 : 0;
let phaseApplied = -1;

function applyPhase(k) {
  const mix = key => PHASES.jour[key] + (PHASES.nuit[key] - PHASES.jour[key]) * k;
  const tint = key => phaseColors[key].now.lerpColors(phaseColors[key].jour, phaseColors[key].nuit, k);
  if (world.sky) {
    world.sky.uniforms.top.value.copy(tint("top"));
    world.sky.uniforms.mid.value.copy(tint("mid"));
    world.sky.uniforms.bot.value.copy(tint("bot"));
    world.sky.uniforms.night.value = mix("stars");
  }
  scene.background.copy(tint("fog"));
  scene.fog.color.copy(phaseColors.fog.now);
  renderer.setClearColor(phaseColors.fog.now, 1);
  if (world.hemi) {
    world.hemi.color.copy(tint("hemiSky"));
    world.hemi.groundColor.copy(tint("hemiGround"));
    world.hemi.intensity = mix("hemi");
  }
  if (world.sun) {
    world.sun.color.copy(tint("sun"));
    world.sun.intensity = mix("sunPower");
  }
  if (world.oculus) {
    world.oculus.color.copy(tint("oculus"));
    world.oculus.intensity = mix("oculusPower");
  }
  if (world.rays) {
    world.rays.uniforms.tint.value.copy(tint("ray"));
    world.rays.uniforms.opacity.value = mix("rayOpacity");
  }
  renderer.toneMappingExposure = mix("exposure");
  scene.environmentIntensity = mix("env");
  const neonTint = NEON_COLORS[neonColor] || NEON_COLORS.rose;
  world.neonBase = mix("neon");
  world.glowBase = mix("glow");
  world.haloBase = mix("halo");
  if (world.neonGlow) world.neonGlow.color.set(neonTint.glow);
  if (world.neonHalo) world.neonHalo.color.set(neonTint.tube);
  if (world.cove) world.cove.opacity = mix("cove");
  if (world.coveStrip) world.coveStrip.color.setRGB(1, 0.85, 0.63).multiplyScalar(0.55 + 0.45 * k);
  if (world.sunPool) {
    world.sunPool.opacity = mix("sunPool");
    world.sunPool.color.copy(phaseColors.oculus.now);
  }
  for (const item of nightGlow) item.material.emissiveIntensity = item.max * k;
  if (world.dome) world.dome.emissiveIntensity = mix("dome");
  if (world.pools) world.pools.opacity = mix("pool");
  if (world.dust) world.dust.material.opacity = mix("dust");
  if (world.neonFloor) {
    world.neonFloor.opacity = mix("spill");
    world.neonFloor.color.set(neonTint.glow);
  }
  phaseApplied = k;
  overlay.dataset.rotondePhase = phase;
}

function setPhase(next, instant = false) {
  phase = next === "nuit" ? "nuit" : "jour";
  if (instant || reducedMotion) phaseK = phase === "nuit" ? 1 : 0;
  phaseButton.textContent = phase === "nuit" ? "☀" : "☾";
  phaseButton.setAttribute("aria-pressed", phase === "nuit" ? "true" : "false");
  phaseButton.setAttribute("aria-label", phase === "nuit" ? "Passer au jour" : "Passer à la nuit");
  overlay.dataset.rotondePhase = phase;
}

function tickPhase(dt) {
  const goal = phase === "nuit" ? 1 : 0;
  if (phaseK !== goal) phaseK = goal > phaseK ? Math.min(goal, phaseK + dt / 1.6) : Math.max(goal, phaseK - dt / 1.6);
  if (phaseK !== phaseApplied) applyPhase(phaseK);
}

/* ---------- Chasse aux éclats d’or ---------- */
function readHunt() {
  try {
    return normalizeHunt(localStorage.getItem(HUNT_STORAGE_KEY));
  } catch {
    return [];
  }
}
function writeHunt() {
  try {
    localStorage.setItem(HUNT_STORAGE_KEY, JSON.stringify(found));
  } catch {
    /* Navigation privée ou stockage refusé : la chasse reste jouable pendant la visite. */
  }
}
let found = readHunt();

function updateHunt() {
  const total = shardSpots().length;
  huntCount.textContent = `${found.length}/${total}`;
  huntButton.classList.toggle("is-complete", huntComplete(found));
  overlay.dataset.rotondeEclats = String(found.length);
}

function takeShard(id) {
  const entry = shardMeshes.get(id);
  if (!entry || entry.leaving) return false;
  found = collectShard(found, id);
  writeHunt();
  entry.leaving = 0.0001;
  const at = clickables.indexOf(entry.hit);
  if (at >= 0) clickables.splice(at, 1);
  scene.remove(entry.hit);
  updateHunt();
  if (huntComplete(found)) {
    setNeonColor("or");
    say("Les cinq éclats sont réunis. Le néon d’or est débloqué sur cet appareil.", 8000);
  } else {
    say(`Éclat d’or trouvé · ${found.length}/${shardSpots().length}`);
  }
  return true;
}

function tickDecor(dt, now) {
  const t = now / 1000;
  for (const item of floaters) {
    item.mesh.rotation.y += dt * item.spin;
    item.mesh.rotation.x += dt * item.spin * 0.4;
    item.mesh.position.y = item.block.y + Math.sin(t * 0.22 + item.phase) * item.drift;
  }
  if (world.dust) {
    world.dust.rotation.y += dt * 0.025;
    world.dust.position.y = Math.sin(t * 0.11) * 0.22;
  }
  if (world.ring) world.ring.rotation.y += dt * 0.09;
  // Néon : léger balancement face au visiteur, et hésitation à l’allumage.
  neonGroup.rotation.y = NEON_FACING + (reducedMotion ? 0 : Math.sin(t * 0.32) * 0.16);
  world.neonLit = Math.min(1.2, world.neonLit + dt);
  let lit = 1;
  if (!reducedMotion && world.neonLit < 1.05) {
    const beat = Math.floor(world.neonLit / 0.07);
    lit = [0.05, 1, 0.1, 0.1, 0.8, 0.15, 1, 1, 0.3, 1, 1, 0.55, 1, 1, 1][beat] ?? 1;
  }
  if (world.neonMaterial) world.neonMaterial.emissiveIntensity = world.neonBase * lit;
  if (world.neonGlow) world.neonGlow.intensity = world.glowBase * lit;
  if (world.neonHalo) world.neonHalo.intensity = world.haloBase * lit;
  if (world.neonSprite) world.neonSprite.opacity = 0.4 * lit;
  // Mise au point : le flou monte une fois arrêté devant une œuvre, jamais pendant une capture.
  const wanted = !clip && focused && travelling?.done && sharePanel.hidden ? 1 : 0;
  focusK += (wanted - focusK) * Math.min(1, dt * 2.2);
  if (finalPass) finalPass.uniforms.focus.value = clip || quality === "legere" ? 0 : focusK;
}

function tickShards(dt, now) {
  for (const [id, entry] of shardMeshes) {
    entry.mesh.rotation.y += dt * 1.4;
    entry.mesh.position.y = entry.spot.y + Math.sin(now / 900 + entry.spot.x) * 0.03;
    if (!entry.leaving) continue;
    entry.leaving += dt / 0.55;
    const k = Math.min(1, entry.leaving);
    entry.mesh.scale.setScalar(1 + k * 2.2);
    entry.mesh.position.y += k * 0.4;
    if (k >= 1) {
      scene.remove(entry.mesh);
      shardMeshes.delete(id);
    }
  }
  for (const halo of freeHalos) {
    halo.mesh.material.opacity = halo.mesh.visible ? 0.16 + 0.14 * (0.5 + 0.5 * Math.sin(now / 780 + halo.phase)) : 0;
  }
}

/* ---------- Pointeur ---------- */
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
  for (const hit of hits) {
    let obj = hit.object;
    while (obj && !obj.userData.exhibit) obj = obj.parent;
    const exhibit = obj?.userData.exhibit;
    if (!exhibit) continue;
    if (exhibit.kind === "shard") {
      // Un éclat ne se ramasse que de près : il faut explorer la salle.
      const entry = shardMeshes.get(exhibit.id);
      if (!entry || entry.leaving || !shardInReach(entry.spot, view.x, view.z)) continue;
    }
    return exhibit;
  }
  return null;
}

/* ---------- Cartel et actions ---------- */
function actionButton(label, onClick, extraClass = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  if (extraClass) button.className = extraClass;
  button.addEventListener("click", onClick);
  return button;
}

function showCartel(exhibit) {
  cartel.hidden = false;
  cartel.querySelector("h2").textContent = exhibit.title;
  cartel.querySelector("p").textContent = exhibit.artist;
  cartelActions.replaceChildren();
  if (exhibit.kind === "free") {
    cartelActions.append(actionButton(exhibit.filled ? "Changer l’image" : "Choisir mon image", () => {
      pendingFree = exhibit.id;
      fileInput.click();
    }, "is-primary"));
    if (exhibit.filled) cartelActions.append(actionButton(`Vidéo ${CLIP_SECONDS} s`, () => startClip(exhibit)));
    const reserve = document.createElement("a");
    reserve.href = "./#prereservation";
    reserve.textContent = "Pré-réserver une place";
    cartelActions.append(reserve);
    return;
  }
  cartelActions.append(
    actionButton(`Vidéo ${CLIP_SECONDS} s`, () => startClip(exhibit), "is-primary"),
    actionButton("Copier le lien", () => shareLink(workLink(exhibit.id, location.href), exhibit.title, "Lien copié. Il ouvre la rotonde devant cette œuvre."))
  );
}

function resumeWalk() {
  travelling = null;
  focused = null;
  cartel.hidden = true;
  neonPanel.hidden = true;
}

function standPose(exhibit, fov = camera.fov, aspect = camera.aspect) {
  // Le recul s’adapte au format : une grande œuvre tient entière, même sur un téléphone tenu droit.
  const stand = exhibit.kind === "neon" ? 3.05 : exhibit.kind === "sculpture" ? 2.35 : Math.min(6.2, fitDistance(exhibit.w || 1.6, fov, aspect));
  const pose = approachPose({
    x: exhibit.x,
    z: exhibit.z,
    y: exhibit.y,
    lookX: exhibit.lookX,
    lookZ: exhibit.lookZ,
    stand,
    pitch: 0.02
  });
  const dist = Math.hypot(pose.x - exhibit.x, pose.z - exhibit.z) || 1;
  pose.pitch = Math.atan2((exhibit.y ?? 1.7) - ROTONDE.eye, dist);
  return pose;
}

function travelTo(exhibit) {
  if (!exhibit || clip) return;
  intro = null;
  focused = exhibit;
  lastStop = exhibit.id;
  const pose = standPose(exhibit);
  // Le plus court chemin angulaire : jamais plus d’un demi-tour.
  let yaw = pose.yaw;
  while (yaw - view.yaw > Math.PI) yaw -= Math.PI * 2;
  while (yaw - view.yaw < -Math.PI) yaw += Math.PI * 2;
  pose.yaw = yaw;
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
  } else {
    neonPanel.hidden = true;
  }
}

function tourGo(direction) {
  const id = tourStep(focused?.id ?? lastStop, direction);
  const exhibit = exhibits.get(id);
  if (exhibit) travelTo(exhibit);
}

function applyCamera() {
  camera.position.set(view.x, ROTONDE.eye, view.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = view.yaw;
  camera.rotation.x = view.pitch;
  camera.rotation.z = 0;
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

/* ---------- Partage : lien, photo verticale, vidéo verticale ---------- */
function shareLink(url, title, copied) {
  const done = () => say(copied);
  const manual = () => say(`Copiez ce lien : ${url}`, 12000);
  if (mobile && typeof navigator.share === "function") {
    navigator.share({title: "THE UNREAL MUSEUM", text: title, url}).catch(() => {});
    return;
  }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done).catch(manual);
  else manual();
}

let baseRatio = renderer.getPixelRatio();

/* ---------- Qualité : trois niveaux, descente automatique si l’appareil peine ---------- */
const qualityChoice = resolveQuality(location.search, mobile);
let quality = qualityChoice.tier;
const qualityWindows = [];
let qualityWindow = null;

function applyQuality(tier) {
  quality = tier;
  const light = tier === "legere";
  const high = tier === "haute";
  baseRatio = Math.min(devicePixelRatio || 1, high ? 1.55 : light ? 1 : 1.2);
  if (world.mirror) {
    world.mirror.visible = !light;
    if (!light) {
      const size = high ? 1024 : 384;
      world.mirror.getRenderTarget().setSize(size, size);
    }
  }
  if (world.bloom) world.bloom.enabled = !light;
  if (world.dust) world.dust.visible = !light;
  // Les projecteurs coûtent cher par pixel : en « légère », les halos peints prennent le relais.
  for (const spot of world.spots) {
    spot.visible = !light;
    spot.castShadow = high && spot.userData.shadow !== false;
  }
  if (world.sun) world.sun.castShadow = !light;
  if (world.oculus) world.oculus.castShadow = high;
  overlay.dataset.rotondeQualite = tier;
  if (!clip) resize();
}

function tickQuality(now, gapMs) {
  if (!qualityChoice.auto || clip || document.hidden) {
    qualityWindow = null;
    return;
  }
  if (!qualityWindow) qualityWindow = {start: now, frames: 0, longestGapMs: 0};
  qualityWindow.frames++;
  qualityWindow.longestGapMs = Math.max(qualityWindow.longestGapMs, gapMs);
  if (now - qualityWindow.start < 2000) return;
  qualityWindows.push({frames: qualityWindow.frames, spanMs: now - qualityWindow.start, longestGapMs: qualityWindow.longestGapMs});
  qualityWindow = null;
  if (qualityWindows.length > 4) qualityWindows.shift();
  if (!shouldLowerQuality(qualityWindows)) return;
  const next = lowerQuality(quality);
  qualityWindows.length = 0;
  if (next) applyQuality(next);
}
function setRenderSize(width, height, ratio) {
  renderer.setPixelRatio(ratio);
  composer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  composer.setSize(width, height);
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  finalPass?.uniforms.texel.value.set(1 / Math.max(1, width * ratio), 1 / Math.max(1, height * ratio));
}

function resize() {
  if (clip) return;
  const w = overlay.clientWidth || innerWidth;
  const h = overlay.clientHeight || innerHeight;
  setRenderSize(w, h, baseRatio);
}

function signatureText(ctx, width, height, title) {
  const band = ctx.createLinearGradient(0, height * 0.74, 0, height);
  band.addColorStop(0, "rgba(14,12,10,0)");
  band.addColorStop(1, "rgba(14,12,10,0.78)");
  ctx.fillStyle = band;
  ctx.fillRect(0, height * 0.74, width, height * 0.26);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f4efe6";
  ctx.font = `500 ${Math.round(width * 0.052)}px "Cormorant Garamond", Georgia, serif`;
  try {
    ctx.letterSpacing = `${Math.round(width * 0.008)}px`;
  } catch {
    /* Propriété absente : le texte reste lisible sans interlettrage. */
  }
  ctx.fillText("THE UNREAL MUSEUM", width / 2, height * 0.925);
  try {
    ctx.letterSpacing = "0px";
  } catch {
    /* idem */
  }
  ctx.fillStyle = "rgba(244,239,230,0.82)";
  ctx.font = `400 ${Math.round(width * 0.03)}px Inter, "Helvetica Neue", sans-serif`;
  const line = title ? `${String(title).slice(0, 44)} · gbostudio.fr` : "gbostudio.fr/the-unreal-museum";
  ctx.fillText(line, width / 2, height * 0.958);
}

/** Signature incrustée dans la vidéo : un plan attaché à la caméra, visible seulement à l’enregistrement. */
scene.add(camera);
const signature = (() => {
  const board = document.createElement("canvas");
  board.width = 1024;
  board.height = 256;
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.145), material);
  mesh.position.set(0, -0.44, -1);
  mesh.renderOrder = 999;
  mesh.frustumCulled = false;
  mesh.visible = false;
  camera.add(mesh);
  return {
    mesh,
    material,
    write(title) {
      const ctx = board.getContext("2d");
      ctx.clearRect(0, 0, board.width, board.height);
      ctx.textAlign = "center";
      ctx.fillStyle = "#efe7d8";
      ctx.font = '500 84px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("THE UNREAL MUSEUM", 512, 110);
      ctx.fillStyle = "rgba(239,231,216,0.86)";
      ctx.font = '400 46px Inter, "Helvetica Neue", sans-serif';
      ctx.fillText(`${String(title || "Rotonde").slice(0, 34)} · gbostudio.fr`, 512, 196);
      map.needsUpdate = true;
    }
  };
})();

function closeShare() {
  if (shareItem) URL.revokeObjectURL(shareItem.objectUrl);
  shareItem = null;
  shareMedia.replaceChildren();
  sharePanel.hidden = true;
  overlay.dataset.rotondeShare = "";
}

function openShare({blob, kind, name, title, url}) {
  closeShare();
  const objectUrl = URL.createObjectURL(blob);
  let file = null;
  try {
    file = new File([blob], name, {type: blob.type});
  } catch {
    file = null;
  }
  shareItem = {objectUrl, file, title, url, kind, name, size: blob.size, type: blob.type};
  if (kind === "video") {
    const video = document.createElement("video");
    video.src = objectUrl;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.controls = true;
    video.autoplay = true;
    shareMedia.append(video);
  } else {
    const image = new Image();
    image.alt = `Photo verticale de la rotonde : ${title}`;
    image.src = objectUrl;
    shareMedia.append(image);
  }
  sharePanel.querySelector("p").textContent = kind === "video"
    ? "Votre vidéo verticale est prête. Elle reste sur cet appareil tant que vous ne la partagez pas."
    : "Votre photo verticale est prête. Elle reste sur cet appareil tant que vous ne la partagez pas.";
  shareDownload.href = objectUrl;
  shareDownload.download = name;
  let canNative = false;
  try {
    canNative = Boolean(file && navigator.canShare?.({files: [file]}));
  } catch {
    canNative = false;
  }
  shareNative.hidden = !canNative;
  cartel.hidden = true;
  neonPanel.hidden = true;
  sharePanel.hidden = false;
  overlay.dataset.rotondeShare = kind;
}

async function capturePhoto() {
  if (clip) return null;
  const subject = focused;
  const fov = camera.fov;
  setRenderSize(PHOTO_SIZE.width, PHOTO_SIZE.height, 1);
  camera.fov = 62;
  camera.updateProjectionMatrix();
  applyCamera();
  finalPass.uniforms.focus.value = 0;
  composer.render();
  const out = document.createElement("canvas");
  out.width = PHOTO_SIZE.width;
  out.height = PHOTO_SIZE.height;
  const ctx = out.getContext("2d");
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  signatureText(ctx, out.width, out.height, subject?.title || "");
  camera.fov = fov;
  resize();
  composer.render();
  const blob = await new Promise(resolve => out.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) {
    say("La photo n’a pas pu être créée sur ce navigateur.");
    return null;
  }
  const id = subject?.id || "rotonde";
  openShare({blob, kind: "image", name: `the-unreal-museum-${id}.jpg`, title: subject?.title || "Rotonde", url: workLink(id, location.href)});
  return {width: out.width, height: out.height, size: blob.size};
}

function stopClipCapture(item) {
  item.stream?.getTracks?.().forEach(track => track.stop());
  canvas.style.objectFit = "";
  overlay.classList.remove("is-recording");
  recPill.hidden = true;
  signature.mesh.visible = false;
  signature.material.opacity = 0;
  camera.fov = item.fov;
}

function finishClip() {
  const item = clip;
  if (!item) return;
  stopClipCapture(item);
  clip = null;
  resize();
  if (item.cancelled) {
    Object.assign(view, item.back);
    applyCamera();
    say("Vidéo annulée.");
    return;
  }
  // La visite reprend devant l’œuvre filmée.
  view.x = item.end.x;
  view.z = item.end.z;
  view.yaw = item.end.yaw;
  view.pitch = item.end.pitch;
  travelling = {done: true, to: item.end};
  focused = item.exhibit;
  applyCamera();
  const type = item.mime.split(";")[0];
  const blob = new Blob(item.chunks, {type});
  if (!blob.size) {
    showCartel(item.exhibit);
    say("La vidéo n’a pas pu être enregistrée sur ce navigateur. Essayez Photo.");
    return;
  }
  openShare({blob, kind: "video", name: clipFileName(item.exhibit.id, type), title: item.exhibit.title, url: workLink(item.exhibit.id, location.href)});
}

function startClip(exhibit) {
  if (clip || !exhibit) return false;
  if (typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    say("La vidéo n’est pas disponible sur ce navigateur. Utilisez Photo.");
    return false;
  }
  const mime = pickClipMime(type => MediaRecorder.isTypeSupported(type));
  if (!mime) {
    say("La vidéo n’est pas disponible sur ce navigateur. Utilisez Photo.");
    return false;
  }
  closeShare();
  const end = standPose(exhibit, 58, CLIP_SIZE.width / CLIP_SIZE.height);
  const back = {...view};
  const fov = camera.fov;
  // La taille de rendu change avant la capture : le flux prend le format vertical.
  setRenderSize(CLIP_SIZE.width, CLIP_SIZE.height, 1);
  camera.fov = 58;
  camera.updateProjectionMatrix();
  let stream = null;
  let recorder = null;
  try {
    stream = canvas.captureStream(30);
    recorder = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: 6000000});
  } catch (error) {
    console.warn("[Rotonde] recorder unavailable", error);
    stream?.getTracks?.().forEach(track => track.stop());
    camera.fov = fov;
    resize();
    say("La vidéo n’est pas disponible sur ce navigateur. Utilisez Photo.");
    return false;
  }
  clip = {exhibit, end, back, fov, mime, stream, recorder, chunks: [], started: performance.now(), stopping: false, cancelled: false};
  recorder.addEventListener("dataavailable", event => {
    if (event.data && event.data.size) clip?.chunks.push(event.data);
  });
  recorder.addEventListener("stop", finishClip);
  recorder.addEventListener("error", () => {
    if (clip) clip.cancelled = true;
    finishClip();
  });
  intro = null;
  travelling = null;
  walkTarget = null;
  cartel.hidden = true;
  neonPanel.hidden = true;
  canvas.style.objectFit = "contain";
  overlay.classList.add("is-recording");
  recPill.hidden = false;
  signature.write(exhibit.title);
  signature.mesh.visible = true;
  recorder.start();
  return true;
}

function cancelClip() {
  if (!clip || clip.stopping) return;
  clip.cancelled = true;
  clip.stopping = true;
  try {
    clip.recorder.stop();
  } catch {
    finishClip();
  }
}

function tickClip(now) {
  const t = Math.min(1, (now - clip.started) / (CLIP_SECONDS * 1000));
  const cam = clipCamera(t, clip.end, clip.exhibit);
  camera.position.set(cam.x, cam.y, cam.z);
  camera.rotation.order = "YXZ";
  camera.lookAt(cam.lookX, cam.lookY, cam.lookZ);
  signature.material.opacity = cam.signature * 0.94;
  if (t >= 1 && !clip.stopping) {
    clip.stopping = true;
    try {
      clip.recorder.stop();
    } catch {
      finishClip();
    }
  }
}

/* ---------- Boutons ---------- */
hud.querySelector("[data-rotonde-map]").addEventListener("click", () => {
  mapCanvas.hidden = !mapCanvas.hidden;
});
hud.querySelector("[data-rotonde-help]").addEventListener("click", () => {
  say("Touchez une œuvre ou le sol pour avancer. Glissez pour regarder. « Œuvre suivante » fait le tour de la salle.", 9000);
});
hud.querySelector("[data-rotonde-classic]").addEventListener("click", () => {
  location.href = "./?visit=immersive";
});
hud.querySelector("[data-rotonde-resume]").addEventListener("click", resumeWalk);
hud.querySelector("[data-rotonde-next]").addEventListener("click", () => tourGo(1));
hud.querySelector("[data-rotonde-prev]").addEventListener("click", () => tourGo(-1));
hud.querySelector("[data-rotonde-photo]").addEventListener("click", () => {
  capturePhoto();
});
phaseButton.addEventListener("click", () => setPhase(phase === "nuit" ? "jour" : "nuit"));
huntButton.addEventListener("click", () => {
  say(huntComplete(found)
    ? "Les cinq éclats sont réunis. Le néon d’or est débloqué sur cet appareil."
    : "Cinq éclats d’or sont cachés dans la rotonde. Approchez-vous et touchez-les : les cinq débloquent le néon d’or.", 9000);
});
hud.querySelector("[data-rotonde-share-close]").addEventListener("click", () => {
  const back = focused;
  closeShare();
  if (back) {
    if (back.kind === "neon") neonPanel.hidden = false;
    else showCartel(back);
  }
});
shareNative.addEventListener("click", () => {
  if (!shareItem?.file) return;
  navigator.share({files: [shareItem.file], title: "THE UNREAL MUSEUM", text: `${shareItem.title} · ${shareItem.url}`}).catch(() => {});
});
hud.querySelector("[data-rotonde-rec-cancel]").addEventListener("click", cancelClip);
neonPanel.addEventListener("submit", event => {
  event.preventDefault();
  buildNeon(neonInput.value);
});
neonInput.addEventListener("input", () => buildNeon(neonInput.value));

const neonSwatches = hud.querySelector(".rotonde-neon-colors");
function setNeonColor(id) {
  neonColor = neonColorId(id, huntComplete(found) || (neonArrival.state === "allume" && neonArrival.color === "or"));
  markNeonSwatch();
  buildNeon(neonInput.value);
}
function markNeonSwatch() {
  for (const swatch of neonSwatches.children) swatch.setAttribute("aria-pressed", swatch.dataset.color === neonColor ? "true" : "false");
}
for (const [id, tint] of Object.entries(NEON_COLORS)) {
  const swatch = document.createElement("button");
  swatch.type = "button";
  swatch.dataset.color = id;
  swatch.style.setProperty("--tube", "#" + tint.tube.toString(16).padStart(6, "0"));
  swatch.setAttribute("aria-label", tint.locked ? `${tint.label}, à débloquer avec les cinq éclats` : tint.label);
  swatch.setAttribute("aria-pressed", "false");
  swatch.addEventListener("click", () => {
    if (tint.locked && neonColorId(id, huntComplete(found)) !== id) {
      say("Le néon d’or se débloque en réunissant les cinq éclats cachés dans la rotonde.", 7000);
      return;
    }
    setNeonColor(id);
  });
  neonSwatches.append(swatch);
}
hud.querySelector("[data-rotonde-neon-share]").addEventListener("click", () => {
  const text = rotondeNeonText(neonInput.value) || NEON_PLINTH.text;
  shareLink(neonLink(text, {color: neonColor}, location.href), `Mon néon : ${text}`, "Lien copié. Votre néon reste allumé 24 h pour les personnes qui l’ouvrent.");
});
hud.querySelector("[data-rotonde-neon-clip]").addEventListener("click", () => {
  const neon = exhibits.get("neon");
  if (neon) startClip({...neon, title: rotondeNeonText(neonInput.value) || neon.title});
});
fileInput.addEventListener("change", () => {
  const file = fileInput.files && fileInput.files[0];
  const target = pendingFree;
  fileInput.value = "";
  if (!file || !target) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
    say("Image refusée : JPG, PNG ou WebP, 15 Mo au plus.");
    return;
  }
  const url = URL.createObjectURL(file);
  new THREE.TextureLoader().load(url, texture => {
    clampArtTexture(texture);
    const group = clickables.find(item => item.userData.exhibit?.id === target);
    if (group?.userData.art) {
      // Même matériau non éclairé que les œuvres : l’image reste lisible de jour comme de nuit.
      const previous = group.userData.art.material;
      const kept = nightGlow.findIndex(item => item.material === previous);
      if (kept >= 0) nightGlow.splice(kept, 1);
      previous.map?.dispose?.();
      previous.dispose();
      group.userData.art.material = new THREE.MeshBasicMaterial({map: texture, toneMapped: true, side: THREE.DoubleSide});
      const exhibit = group.userData.exhibit;
      exhibit.filled = true;
      exhibit.title = `Votre création · N° ${exhibit.number}`;
      exhibit.artist = "Visible sur cet appareil seulement. Filmez-la, puis pré-réservez la place.";
      const halo = freeHalos.find(item => item.id === target);
      if (halo) halo.mesh.visible = false;
      if (focused?.id === target) showCartel(exhibit);
      overlay.dataset.rotondeFilled = target;
    }
    URL.revokeObjectURL(url);
  }, undefined, () => {
    URL.revokeObjectURL(url);
    say("Cette image n’a pas pu être lue.");
  });
});

canvas.addEventListener("pointerdown", event => {
  if (event.target !== canvas || clip) return;
  intro = null;
  looking = true;
  lastPointer = {x: event.clientX, y: event.clientY, t: performance.now(), moved: false};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  if (clip) return;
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
  if (clip) return;
  const wasLook = lastPointer?.moved;
  looking = false;
  if (wasLook) {
    lastPointer = null;
    return;
  }
  lastPointer = null;
  const exhibit = hitExhibit(event);
  if (exhibit?.kind === "shard") {
    takeShard(exhibit.id);
    return;
  }
  if (focused) {
    resumeWalk();
    return;
  }
  if (exhibit) {
    if (exhibit.kind === "free" && !exhibit.filled) {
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
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
    if (event.key === "Escape") event.target.blur();
    return;
  }
  if (event.key === "Escape") {
    if (clip) cancelClip();
    else if (!sharePanel.hidden) closeShare();
    else resumeWalk();
  }
  intro = null;
  keys.add(event.code);
});
addEventListener("keyup", event => keys.delete(event.code));
addEventListener("resize", resize);

function tickMove(dt) {
  if (intro) {
    // Entrée : le regard descend du ciel de l’oculus vers les œuvres.
    intro.t = Math.min(1, intro.t + dt / 2.8);
    const k = intro.t * intro.t * (3 - 2 * intro.t);
    view.pitch = intro.from + (intro.to - intro.from) * k;
    if (intro.t >= 1) intro = null;
    return;
  }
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
let readyAt = last;
let frames = 0;
let fpsStamp = last;
function tick(now) {
  const gapMs = now - last;
  const dt = Math.min(0.05, gapMs / 1000);
  last = now;
  if (now - readyAt > 4000) tickQuality(now, gapMs);
  if (clip) tickClip(now);
  else {
    tickMove(dt);
    applyCamera();
  }
  tickPhase(dt);
  tickShards(dt, now);
  tickDecor(dt, now);
  movingHud = Math.max(0, movingHud - dt * 0.7);
  hud.classList.toggle("is-faded", movingHud > 0.05 && !focused && sharePanel.hidden);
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

neonColor = neonArrival.state === "allume" ? neonArrival.color : huntComplete(found) ? "or" : "rose";
markNeonSwatch();
if (neonArrival.state === "allume") neonInput.value = neonArrival.text;

buildArchitecture();
makeReflector();
addLights();
hangFreeFrames();
placeNeon();
placeShards(found);
setupComposer();
setPhase(phase, true);
applyPhase(phaseK);
applyQuality(quality);
updateHunt();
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
      intro = null;
    },
    next: () => tourGo(1),
    previous: () => tourGo(-1),
    setPhase,
    phase: () => phase,
    quality: () => quality,
    setQuality: applyQuality,
    setNeonColor,
    neonColor: () => neonColor,
    capturePhoto,
    startClip(id) {
      return startClip(exhibits.get(id));
    },
    cancelClip,
    takeShard,
    found: () => [...found],
    focused: () => focused?.id || null,
    shareItem: () => shareItem && {kind: shareItem.kind, name: shareItem.name, size: shareItem.size, type: shareItem.type}
  };
  if (neonArrival.state === "allume") {
    buildNeon(neonArrival.text);
    travelTo(exhibits.get("neon"));
    say(`Ce néon reste allumé jusqu’à ${neonUntilLabel(neonArrival.until)}. Écrivez le vôtre pour prendre le relais.`, 10000);
  } else if (neonArrival.state === "eteint") {
    travelTo(exhibits.get("neon"));
    say("Ce néon s’est éteint. Allumez le vôtre.", 10000);
  } else if (deepWork) {
    travelTo(exhibits.get(deepWork));
  } else if (!reducedMotion) {
    intro = {t: 0, from: 0.5, to: start.pitch};
    view.pitch = 0.5;
  }
  readyAt = performance.now();
  last = readyAt;
  requestAnimationFrame(tick);
}).catch(error => {
  console.error("[Rotonde] scene failed", error);
});
