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
import {createAmbientSound} from "./ambient-sound.js?v=20261220sound1";
import {
  ROTONDE,
  DOME,
  ART_Y,
  FREE_Y,
  FLOATING_BLOCKS,
  ENTRANCE,
  entranceCamera,
  fitDistance,
  insideWalkable,
  ARTWORKS,
  FREE_FRAMES,
  SCULPTURES,
  NEON_SIGN,
  RING,
  GALLERY,
  ringFront,
  galleryFront,
  roomAt,
  wallPose,
  columnPositions,
  startPose,
  slideMove,
  clampToWalkable,
  approachPose
} from "./rotonde-layout.mjs?v=20261229reel24";
import {
  CLIP_REVEAL_AT,
  CLIP_SECONDS,
  CLIP_SIZE,
  COACH_KEY,
  ENTRANCE_SEEN_KEY,
  HUNT_SIZE,
  HUNT_STATE_KEY,
  HUNT_STORAGE_KEY,
  NEON_COLORS,
  NEON_ROTONDE_MAX,
  PHOTO_SIZE,
  ZOOM_TAP,
  clampZoom,
  clipCamera,
  clipFileName,
  coachAdvance,
  coachCurrent,
  dayKey,
  devicePose,
  formatChrono,
  frameLens,
  freeFrameNumber,
  hangState,
  huntCollect,
  huntComplete,
  huntReset,
  lowerQuality,
  neonColorId,
  neonLink,
  inAppBrowser,
  neonUntilLabel,
  normalizeHuntState,
  parseNeonLink,
  neonAllowed,
  frameFit,
  captionOf,
  tourComplete,
  CAPTION_TITLE_MAX,
  CAPTION_TEXT_MAX,
  parseNameLink,
  parseWorkParam,
  pickClipMime,
  resolvePhase,
  resolveQuality,
  rotondeNeonText,
  shardInReach,
  shardSpots,
  shouldLowerQuality,
  shouldPlayEntrance,
  tourOrder,
  tourStep,
  roomOfStop,
  workLink,
  roomLink,
  zoomFov,
  zoomShiftLimit
} from "./rotonde-viral.mjs?v=20261229reel24";
import {
  FRAME_BORDER,
  cofferTexture,
  columnParts,
  domeGeometry,
  dustPositions,
  gildedMouldingTexture,
  gildingTexture,
  hewnBlockGeometry,
  friezeTexture,
  ornateFrameParts,
  damaskTexture,
  damaskUv,
  rosaceTexture
} from "./rotonde-decor.js?v=20261229reel24";
import {buildRing, neonMount, neonTubes, ringMarble} from "./rotonde-anneau.js?v=20261229reel24";
import {textVerdict} from "./rotonde-mots.mjs?v=20261229reel24";
import {NEON_DEFAULT_FONT, NEON_FONT_IDS, neonFontFile, neonFontId, neonLayout, outlineFont} from "./rotonde-polices.mjs?v=20261229reel24";
import signatureFont from "./assets/fonts/neon/signature.mjs?v=20261229reel24";
import {buildEntrance} from "./rotonde-entree.js?v=20261229reel24";
import {iconMarkup, iconNode} from "./rotonde-icons.mjs?v=20261229reel24";
import {LANG_STORAGE_KEY, langLink, makeT, resolveLang} from "./rotonde-i18n.mjs?v=20261229reel24";
import {initCiel} from "./rotonde-ciel.js?v=20261229reel24";
import {initLuciole} from "./rotonde-luciole.js?v=20261229reel24";
import {initSons} from "./rotonde-sons.js?v=20261229reel24";
import {initSocle} from "./rotonde-socle.js?v=20261229reel24";
import {initReserve} from "./rotonde-reserve.js?v=20261229reel24";
import {initReel} from "./rotonde-reel.js?v=20261229reel24";
import {initMurs} from "./rotonde-murs.js?v=20261229reel24";
import {initGalerie} from "./rotonde-galerie.js?v=20261229reel24";
import {galleryClipCamera} from "./rotonde-galerie.mjs?v=20261229reel24";
import {initPassage} from "./rotonde-passage.js?v=20261229reel24";
import {initPrenom} from "./rotonde-prenom.js?v=20261229reel24";
import {POSTER_SIZE} from "./rotonde-cimaise.mjs?v=20261229reel24";
import {stampPosterQr} from "./rotonde-qr.mjs?v=20261229reel24";
import {drawTrialPoster, imageSize} from "./rotonde-affiche.mjs?v=20261229reel24";
import {nameFileSlug, printedAddress} from "./rotonde-tableau.mjs?v=20261229reel24";

const overlay = document.getElementById("walkOverlay");
const canvas = document.getElementById("walkCanvas");
if (!overlay || !canvas) throw new Error("Rotonde canvas missing");

const mobile = matchMedia("(pointer:coarse)").matches || matchMedia("(max-width:800px)").matches;
function readStore(storage, key) {
  try {
    return storage.getItem(key) || "";
  } catch {
    return "";
  }
}
function writeStore(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch {
    /* Navigation privée ou stockage refusé : la visite continue sans mémoire. */
  }
}
const lang = resolveLang(location.search, readStore(localStorage, LANG_STORAGE_KEY), navigator.languages || [navigator.language]);
const t = makeT(lang);
const style = document.createElement("link");
style.rel = "stylesheet";
style.href = "./rotonde-pilote.css?v=20261229reel24";
document.head.appendChild(style);

overlay.classList.add("is-rotonde");
overlay.hidden = false;
document.body.classList.add("walk-is-open");
overlay.dataset.museumArchitecture = "rotonde-pilote";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc9bba6);
scene.fog = new THREE.FogExp2(0xcbbba6, 0.007);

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

// Reflets de la galerie : une nef claire, sa verrière au plafond. Sans elle, la pierre polie y refléterait
// les lampes d’une autre pièce.
let naveEnv = null;
try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  const nave = new THREE.Scene();
  const naveParts = [
    new THREE.Mesh(new THREE.BoxGeometry(10, 8, 70), new THREE.MeshBasicMaterial({color: new THREE.Color(0.46, 0.43, 0.38), side: THREE.BackSide})),
    new THREE.Mesh(new THREE.PlaneGeometry(2.6, 66).rotateX(Math.PI / 2).translate(0, 3.9, 0), new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 2.5, 2.3)})),
    // Le bas de la nef est plus sombre : les ors et la pierre polie y trouvent leur contraste.
    new THREE.Mesh(new THREE.PlaneGeometry(10, 70).rotateX(-Math.PI / 2).translate(0, -3.9, 0), new THREE.MeshBasicMaterial({color: new THREE.Color(0.2, 0.18, 0.16)}))
  ];
  nave.add(...naveParts);
  naveEnv = pmrem.fromScene(nave, 0.04).texture;
  for (const part of naveParts) {
    part.geometry.dispose();
    part.material.dispose();
  }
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

// Marbre en WebP, pour une ouverture plus légère : la couleur en 2K sur ordinateur, le relief et la rugosité en 1K partout.
const marbleColor = loadMap(mobile ? "./assets/marble/marble005-color-1k.webp" : "./assets/marble/marble005-color-2k.webp", THREE.SRGBColorSpace);
const marbleNormal = loadMap("./assets/marble/marble005-normal-1k.webp");
const marbleRough = loadMap("./assets/marble/marble005-rough-1k.webp");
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
// Moulures des cadres : la même feuille d’or sculptée que dans la galerie (feuilles, perles, assiette rouge).
const mouldingMap = gildedMouldingTexture(THREE);
mouldingMap.colorSpace = THREE.SRGBColorSpace;
mouldingMap.wrapS = THREE.RepeatWrapping;
mouldingMap.anisotropy = mobile ? 4 : 8;
const mouldingRelief = new THREE.CanvasTexture(mouldingMap.image);
mouldingRelief.wrapS = THREE.RepeatWrapping;
const giltMoulding = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  map: mouldingMap,
  bumpMap: mouldingRelief,
  bumpScale: 1.5,
  roughness: 0.4,
  metalness: 0.6,
  // Une pointe d’émission, qui suit le relief de la dorure : l’or reste de l’or dans l’ombre et la nuit (ses
  // reflets brillent, ses creux restent sombres), même autour d’un cadre libre sans lampe. (Jusqu’à la passe
  // « réel 10 », une teinte ambrée uniforme : de nuit, le cadre du visiteur se lisait brun.)
  emissive: 0xffffff,
  emissiveMap: mouldingMap,
  emissiveIntensity: 0.16,
  envMapIntensity: 1,
  side: THREE.DoubleSide
});
// Panneaux d’accrochage : la tenture damassée bleu nuit, la même que dans la nef.
const panelPlaster = new THREE.MeshStandardMaterial({map: damaskTexture(THREE), roughness: 0.74, metalness: 0});
panelPlaster.map.anisotropy = mobile ? 4 : 8;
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
const world = {mirror: null, bloom: null, spots: [], sky: null, rays: null, hemi: null, sun: null, oculus: null, neonGlow: null, neonHalo: null, neonMaterial: null, dome: null, dust: null, pools: null, neonFloor: null, neonSprite: null, ring: null, cove: null, coveStrip: null, sunPool: null, sunPoolMesh: null, skyMesh: null, beam: null, friezeMap: null, neonBase: 0.8, glowBase: 2, haloBase: 0.4, neonLit: 0};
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
      nicheGeoms.push(place(damaskUv(new THREE.BoxGeometry(pw, ph, 0.05)), 0, 0, 0.205));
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
  addMesh(mergeGeometries(wallGeoms, false), marble).name = "rotonde-walls";
  addMesh(mergeGeometries(nicheGeoms, false), panelPlaster, {cast: false}).name = "rotonde-niches";
  addMesh(mergeGeometries(filletGeoms, false), brass, {cast: false});
  const friezeMap = friezeTexture(THREE);
  world.friezeMap = friezeMap;
  const friezeMaterial = new THREE.MeshStandardMaterial({map: friezeMap, roughness: 0.7, metalness: 0.05, emissive: 0xffffff, emissiveMap: friezeMap, emissiveIntensity: 0});
  nightGlow.push({material: friezeMaterial, max: 0.3});
  addMesh(mergeGeometries(friezeGeoms, false), friezeMaterial, {cast: false}).name = "rotonde-frieze";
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
    mesh.name = "rotonde-band";
    scene.add(mesh);
  };
  band(6.72, 7.12, new THREE.MeshStandardMaterial({color: 0x26332d, roughness: 0.2, metalness: 0.12}), 0.015);
  band(6.66, 6.72, brass, 0.016);
  band(7.12, 7.18, brass, 0.016);
  addMesh(mergeGeometries(trimGeoms, false), travertine).name = "rotonde-trims";

  // Colonnes cannelées, base, chapiteau, et l’entablement en ressaut qui les relie aux murs.
  // Leur marbre est à elles : une teinte par sommet, et la nuit un reste de clarté chaude (la lumière de la
  // voûte et des appliques qui rebondit), pour qu’elles ne deviennent pas des silhouettes noires.
  const shafts = [];
  for (const column of columnPositions()) shafts.push(...columnParts(THREE, column, {ressaut: true}));
  const columnMarble = marble.clone();
  columnMarble.vertexColors = true;
  columnMarble.emissive = new THREE.Color(0x8a7458);
  columnMarble.emissiveIntensity = 0;
  nightGlow.push({material: columnMarble, max: 0.16});
  addMesh(mergeGeometries(shafts.filter(part => !part.userData.ressaut), false), columnMarble).name = "rotonde-colonnes";
  // L’entablement de chaque colonne est tout près de la frise éclairée et de la rampe de la corniche : la nuit,
  // il en garde la clarté. Sans elle, on lisait un bloc sombre posé sur la colonne (critique n° 6).
  const ressautMarble = columnMarble.clone();
  nightGlow.push({material: ressautMarble, max: 0.23});
  addMesh(mergeGeometries(shafts.filter(part => part.userData.ressaut), false), ressautMarble).name = "rotonde-ressauts";

  // Centre de la salle : rosace incrustée, socle bas et grand anneau de marbre.
  const rosace = new THREE.Mesh(
    new THREE.CircleGeometry(3.5, 64),
    new THREE.MeshStandardMaterial({map: rosaceTexture(THREE), transparent: true, roughness: 0.22, metalness: 0.06, depthWrite: false})
  );
  rosace.name = "rotonde-rosace";
  rosace.rotation.x = -Math.PI / 2;
  rosace.position.y = 0.006;
  rosace.receiveShadow = true;
  rosace.userData.floor = true;
  scene.add(rosace);

  // Le portail : un anneau de claveaux sur son emmarchement, même marbre que la salle.
  const baseStone = marble.clone();
  baseStone.color = new THREE.Color(0xddd2bf);
  baseStone.roughness = 0.56;
  // Les mêmes matières servent au portail jumeau de la galerie.
  world.ringMaterials = {
    stone: baseStone,
    brass,
    marble: ringMarble(THREE, marble),
    dark: new THREE.MeshStandardMaterial({color: 0x15110d, roughness: 0.95, metalness: 0}),
    glass: new THREE.MeshStandardMaterial({color: 0x17120e, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.9})
  };
  const ringSet = buildRing(THREE, mergeGeometries, world.ringMaterials);
  scene.add(ringSet.group);
  world.ringSet = ringSet;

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
  blot(0, 0, 6.8);
  const contactMesh = new THREE.Mesh(
    mergeGeometries(contact, false),
    new THREE.MeshBasicMaterial({map: softGlowMap(), color: 0x1e160c, transparent: true, opacity: 0.5, depthWrite: false, fog: false})
  );
  contactMesh.renderOrder = 3;
  contactMesh.name = "rotonde-contact";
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
  dome.name = "rotonde-dome";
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
  world.sunPoolMesh = sunPool;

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
  world.skyMesh = sky;

  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      tint: {value: new THREE.Color(0xf3e0c0)},
      opacity: {value: 0.02}
    },
    // Un faisceau est plus dense en son milieu que sur ses bords : vu de côté, il se fond au lieu de trancher.
    vertexShader: "varying float vH; varying vec3 vN; varying vec3 vV; void main(){ vH = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }",
    fragmentShader: "varying float vH; varying vec3 vN; varying vec3 vV; uniform vec3 tint; uniform float opacity; void main(){ float fade = smoothstep(0.0, 0.22, vH) * smoothstep(1.0, 0.72, vH); float body = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(tint, opacity * fade * body * body * 1.6); }"
  });
  // Le faisceau pend sous l’oculus : son groupe pivote avec le soleil.
  const beamHeight = DOME.topY + 0.6;
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, DOME.topY, 0);
  scene.add(beamGroup);
  world.beam = beamGroup;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(DOME.oculusRadius - 0.35, DOME.oculusRadius + 0.75, beamHeight, 32, 1, true), rayMat);
  beam.position.y = beamHeight / 2 - DOME.topY;
  beamGroup.add(beam);
  for (let i = 0; i < 5; i++) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.2, beamHeight, 10, 1, true), rayMat);
    const a = i * Math.PI * 2 / 5 + 0.4;
    ray.position.set(Math.sin(a) * 1.15, beamHeight / 2 - DOME.topY, Math.cos(a) * 1.15);
    ray.rotation.z = Math.sin(a) * 0.05;
    ray.rotation.x = Math.cos(a) * 0.05;
    beamGroup.add(ray);
  }

  // Marbre en apesanteur : des blocs taillés montent lentement dans la lumière.
  const blockMarble = marble.clone();
  blockMarble.flatShading = true;
  blockMarble.roughness = 0.5;
  // La nuit, ils gardent la clarté chaude de la salle, comme les entablements : sans elle, on lisait des cubes
  // noirs flottant devant la voûte (critiques n° 7 et n° 8).
  blockMarble.emissive = new THREE.Color(0x8a7458);
  blockMarble.emissiveIntensity = 0;
  nightGlow.push({material: blockMarble, max: 0.26});
  FLOATING_BLOCKS.forEach((block, index) => {
    const mesh = new THREE.Mesh(hewnBlockGeometry(THREE, index + 1), blockMarble);
    mesh.scale.setScalar(block.s);
    mesh.position.set(block.x, block.y, block.z);
    mesh.rotation.set(index * 0.7, index * 1.3, index * 0.4);
    mesh.castShadow = !mobile && block.y < DOME.topY;
    mesh.receiveShadow = false;
    mesh.userData.moving = true;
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
  dust.position.y = -DOME.topY;
  beamGroup.add(dust);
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
  overlay.dataset.rotondeMirror = polishFloor(mirror, mobile ? 0.1 : 0.13, mobile ? 0.56 : 0.68, 2.2) ? "partial" : "full";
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
  const outer = new THREE.Mesh(mergeGeometries(ornateFrameParts(THREE, w, h), false), giltMoulding);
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
  // La fente allumée sous la rampe de l’applique : la lampe éclaire ce qui est accroché. Un cadre libre ne
  // l’allume que lorsqu’une image y est posée ; vide, il attend dans la pénombre.
  const slit = new THREE.Mesh(lampSlitGeometry(w, h), lampSlitMaterial());
  slit.visible = !free;
  group.add(pool, outer, mat, art, pane, slit);
  group.userData.art = art;
  group.userData.parts = {outer, mat, art, pane, pool, slit};
  art.material.side = THREE.DoubleSide;
  return group;
}

/** La fente de lumière sous la rampe d’une applique (mêmes cotes que la rampe de `ornateFrameParts`). */
function lampSlitGeometry(w, h) {
  const rail = Math.min(1.1, w * 0.5);
  return new THREE.BoxGeometry(rail * 0.88, 0.008, 0.026).translate(0, h / 2 + FRAME_BORDER + 0.2 - 0.03, 0.27);
}
let slitShared = null;
function lampSlitMaterial() {
  if (!slitShared) {
    // Sa clarté suit l’heure : discrète le jour, franche la nuit (voir `applyPhase`).
    slitShared = new THREE.MeshBasicMaterial({color: 0x000000, fog: false});
    world.slits = slitShared;
  }
  return slitShared;
}

/** Marge de lin entre le cadre et l’image d’un visiteur. */
const FREE_MAT = 0.16;

/** Refait un cadre libre à une nouvelle taille de toile : moulure, applique, lin, vitre, halo et plaque suivent. */
function resizeFrame(group, w, h, margin) {
  const parts = group.userData.parts;
  const swap = (mesh, geometry) => {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  };
  swap(parts.outer, mergeGeometries(ornateFrameParts(THREE, w, h), false));
  swap(parts.mat, new THREE.PlaneGeometry(w + 0.02, h + 0.02));
  swap(parts.art, new THREE.PlaneGeometry(w - margin, h - margin));
  swap(parts.pane, new THREE.PlaneGeometry(w, h));
  swap(parts.pool, new THREE.PlaneGeometry(w + FRAME_BORDER * 2 + 2.6, h + FRAME_BORDER * 2 + 2.9));
  swap(parts.slit, lampSlitGeometry(w, h));
  const frame = {...group.userData.frame, w, h};
  group.userData.frame = frame;
  if (group.userData.plate) group.userData.plate.position.y = -(h / 2 + FRAME_BORDER + 0.2);
  const halo = freeHalos.find(item => item.id === frame.id);
  if (halo) swap(halo.mesh, new THREE.PlaneGeometry(w + 2.2, h + 2.2));
  const exhibit = group.userData.exhibit;
  exhibit.w = w + FRAME_BORDER * 2;
  exhibit.h = h + FRAME_BORDER * 2;
  overlay.dataset.rotondeFrame = `${frame.id}:${w.toFixed(3)}x${h.toFixed(3)}`;
}


let poolShared = null;
function poolMaterial() {
  if (!poolShared) {
    // La lumière de l’applique multiplie ce qu’elle éclaire : la tenture garde sa couleur, elle ne jaunit pas.
    poolShared = new THREE.MeshBasicMaterial({map: softGlowMap(), color: new THREE.Color(3.4, 2.7, 1.8), transparent: true, premultipliedAlpha: true, opacity: 0.3, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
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
  ctx.textAlign = "center";
  // Un titre long se réduit pour tenir sur la plaque, puis se coupe proprement.
  let size = 22;
  let shown = String(text);
  ctx.font = `600 ${size}px Georgia`;
  while (size > 13 && ctx.measureText(shown).width > 236) {
    size -= 1;
    ctx.font = `600 ${size}px Georgia`;
  }
  while (shown.length > 4 && ctx.measureText(shown).width > 236) shown = shown.slice(0, -2).trimEnd() + "…";
  ctx.fillText(shown, 128, 34 + size * 0.3);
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
  // La plaque prend la lumière de l’applique, comme le cadre : elle reste lisible le jour (sous le cadre, elle est
  // dans l’ombre) comme la nuit.
  nightGlow.push({material: mesh.material, min: 0.2, max: 0.46});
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

/** Grand côté, en points, d’une image de visiteur une fois accrochée. */
const VISITOR_ART_SIDE = mobile ? 1600 : 2048;

/**
 * L’image d’un visiteur, prête pour le mur. Une photo de téléphone (12 à 48 millions de points) est ramenée à
 * `VISITOR_ART_SIDE` de grand côté : le même rendu dans son cadre, et de quoi ne pas saturer la mémoire d’un
 * téléphone. Le passage par un canevas respecte aussi le sens de la photo (son orientation EXIF).
 */
function visitorArtTexture(texture) {
  const image = texture.image;
  const width = image?.naturalWidth || image?.width || 0;
  const height = image?.naturalHeight || image?.height || 0;
  const side = Math.max(width, height);
  if (side <= VISITOR_ART_SIDE) return clampArtTexture(texture);
  const sheet = document.createElement("canvas");
  sheet.width = Math.max(1, Math.round(width * VISITOR_ART_SIDE / side));
  sheet.height = Math.max(1, Math.round(height * VISITOR_ART_SIDE / side));
  const ctx = sheet.getContext("2d");
  if (!ctx) return clampArtTexture(texture);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, sheet.width, sheet.height);
  texture.dispose();
  return clampArtTexture(new THREE.CanvasTexture(sheet));
}

async function hangArtworks() {
  const texLoader = new THREE.TextureLoader();
  // Les œuvres se chargent ensemble (et non l’une après l’autre) : la salle est prête plus tôt sur un réseau lent.
  const maps = await Promise.all(ARTWORKS.map(art => texLoader.loadAsync(art.file)));
  for (const [index, art] of ARTWORKS.entries()) {
    const map = clampArtTexture(maps[index]);
    const group = frameGroup({w: art.w, h: art.h, artMap: map, free: false});
    const pose = hangOnWall(art.wall, group, ART_Y);
    group.userData.exhibit = {
      id: art.id,
      title: art.title,
      artist: art.artist,
      kind: "artwork",
      w: art.w + FRAME_BORDER * 2,
      h: art.h + FRAME_BORDER * 2,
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
    const plate = plaque(t("free.plate", {n: number}));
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
    group.userData.plate = plate;
    group.userData.frame = frame;
    // Ce cadre change de taille avec l’image du visiteur : il reste hors du calcul de lumière.
    group.userData.moving = true;
    // Un cadre libre est un cadre vide : on voit la tenture au travers. La toile et sa vitre n’arrivent qu’avec l’image.
    for (const part of ["mat", "art", "pane"]) group.userData.parts[part].visible = false;
    group.userData.exhibit = {
      id: frame.id,
      number,
      title: t("free.title", {n: number}),
      artist: t("free.text"),
      kind: "free",
      w: frame.w + FRAME_BORDER * 2,
      h: frame.h + FRAME_BORDER * 2,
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
  const models = await Promise.all(SCULPTURES.map(item => loader.loadAsync(item.file)));
  for (const [index, item] of SCULPTURES.entries()) {
    plinth(item.x, item.z, 0.88);
    const gltf = models[index];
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
        // La nuit, la pierre garde un reste de clarté (le rebond de son projecteur) : pas de silhouette noire.
        const material = obj.material;
        if (material?.isMeshStandardMaterial && !material.userData.nightFill) {
          material.userData.nightFill = true;
          material.emissive = new THREE.Color(0xfff1dc);
          material.emissiveMap = material.map || null;
          material.emissiveIntensity = 0;
          nightGlow.push({material, max: 0.2});
        }
      }
    });
    scene.add(root);
    const title = t(`sculpture.${item.id}`);
    const plate = plaque(title);
    plate.position.set(item.x, 0.62, item.z + 0.38);
    scene.add(plate);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.7, 0.8), new THREE.MeshBasicMaterial({visible: false}));
    hit.position.set(item.x, 0.9, item.z);
    scene.add(hit);
    hit.userData.exhibit = {
      id: item.id,
      title,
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
    // Le projecteur vient du haut et un peu de face (du côté où l’on se tient) : il modèle la sculpture au lieu
    // de n’en éclairer que le dessus.
    const spot = new THREE.SpotLight(0xffe6c4, mobile ? 3.6 : 5.2, 7, 0.38, 0.5, 1.1);
    const toCentre = Math.hypot(item.x, item.z) || 1;
    spot.position.set(item.x - item.x / toCentre * 1.2, 4.5, item.z - item.z / toCentre * 1.2);
    spot.target.position.set(item.x, 1.1, item.z);
    spot.userData.shadow = false;
    scene.add(spot, spot.target);
    world.spots.push(spot);
  }
}

let neonGroup = new THREE.Group();
neonGroup.userData.moving = true;
let neonColor = "rose";
let neonFont = NEON_DEFAULT_FONT;
// Tracés des styles déjà chargés : celui par défaut arrive avec la page, les autres au premier choix.
const neonFonts = new Map([[signatureFont.id, signatureFont]]);
let neonAsked = 0;

/** Charge une seule fois les tracés d’un style de néon. */
function loadNeonFont(id) {
  const font = neonFontId(id);
  if (neonFonts.has(font)) return Promise.resolve(neonFonts.get(font));
  const pending = font === "contour"
    ? import("./assets/fonts/dream-orphans.js?v=20261218cc0").then(module => outlineFont(module.CC0_FONT))
    : import(`${neonFontFile(font)}?v=20261229reel24`).then(module => module.default);
  return pending.then(data => {
    neonFonts.set(font, data);
    return data;
  });
}

/** Néon en tubes de verre, suspendu au milieu de l’anneau par une barre et deux tiges de laiton. */
function buildNeon(text) {
  const font = neonFonts.get(neonFont);
  const asked = ++neonAsked;
  if (!font) {
    // Les tracés de ce style arrivent : on redessine dès qu’ils sont là, si rien n’a changé entre-temps.
    loadNeonFont(neonFont).then(() => {
      if (asked === neonAsked) buildNeon(text);
    }).catch(() => {
      if (asked !== neonAsked) return;
      neonFont = NEON_DEFAULT_FONT;
      markNeonFont();
      buildNeon(text);
    });
    return;
  }
  while (neonGroup.children.length) {
    const child = neonGroup.children.pop();
    child.geometry?.dispose?.();
    if (child.isSprite) child.material.dispose();
  }
  const typed = rotondeNeonText(text);
  // Un texte refusé par le filtre ne s’allume pas : la salle garde son néon d’origine.
  const clean = typed && neonAllowed(typed) ? typed : NEON_SIGN.text;
  const tint = NEON_COLORS[neonColor] || NEON_COLORS.rose;
  world.neonMaterial?.dispose?.();
  // Gaz un peu plus saturé que la teinte de base : le tube reste lisible devant un mur clair.
  const gas = new THREE.Color(tint.tube).offsetHSL(0, 0.12, -0.07);
  const material = new THREE.MeshStandardMaterial({
    color: 0x140c0e,
    emissive: gas,
    emissiveIntensity: world.neonBase,
    roughness: 0.3,
    metalness: 0
  });
  world.neonMaterial = material;
  // Tube de verre : cœur clair qui garde la teinte du gaz, bord plus sombre où le verre se voit en épaisseur.
  // La couleur est ramenée sous le plafond sans jamais atteindre le blanc pur.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      [
        "float neonRim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));",
        "gl_FragColor.rgb *= mix(1.0, 0.34, smoothstep(0.45, 1.0, neonRim));",
        "float neonPeak = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));",
        "if (neonPeak > 0.9) gl_FragColor.rgb = mix(gl_FragColor.rgb * (0.9 / neonPeak), vec3(0.9), 0.16 * (1.0 - neonRim));",
        "#include <tonemapping_fragment>"
      ].join("\n")
    );
  };
  const layout = neonLayout(font, clean, {maxWidth: NEON_SIGN.width, maxCap: NEON_SIGN.cap, minCap: NEON_SIGN.minCap});
  const radius = Math.max(0.007, Math.min(0.016, layout.cap * 0.042));
  const tubes = neonTubes(THREE, mergeGeometries, layout, radius);
  if (tubes) neonGroup.add(new THREE.Mesh(tubes, material));
  neonGroup.add(new THREE.Mesh(neonMount(THREE, mergeGeometries, layout), brass));
  // Halo du tube : un voile coloré qui suit la taille du texte.
  const veil = new THREE.Sprite(new THREE.SpriteMaterial({map: softGlowMap(), color: tint.glow, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  veil.scale.set(layout.width + 1.5, layout.height + 1.1, 1);
  veil.position.set(0, (layout.top + layout.bottom) / 2, 0.04);
  neonGroup.add(veil);
  world.neonSprite = veil.material;
  overlay.dataset.rotondeNeonFont = neonFont;
  overlay.dataset.rotondeNeonText = clean;
  // Allumage : le tube hésite une seconde avant de tenir.
  world.neonLit = 0;
  // Le nouveau matériau reprend l’intensité du jour ou de la nuit au prochain rendu.
  phaseApplied = -1;
}

function placeNeon() {
  const front = ringFront();
  neonGroup.position.set(NEON_SIGN.x, NEON_SIGN.y, NEON_SIGN.z);
  neonGroup.rotation.y = RING.facing;
  const spill = new THREE.Mesh(
    new THREE.CircleGeometry(3.3, 48),
    new THREE.MeshBasicMaterial({map: softGlowMap(), color: 0xf0589c, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(NEON_SIGN.x + front.x * 0.9, 0.024, NEON_SIGN.z + front.z * 0.9);
  spill.renderOrder = 4;
  scene.add(spill);
  world.neonFloor = spill.material;
  scene.add(neonGroup);
  buildNeon(NEON_SIGN.text);
  // Plaque sur la contremarche, face à l’entrée.
  // La plaque dit où mène le portail.
  const plate = plaque(t("title.gallery"));
  plate.position.set(0, RING.platform.top * 0.75, RING.platform.radius + 0.002);
  world.ringSet.group.add(plate);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(RING.outer * 2, RING.outer * 2, RING.depth), new THREE.MeshBasicMaterial({visible: false}));
  hit.position.set(NEON_SIGN.x, RING.y, NEON_SIGN.z);
  hit.rotation.y = RING.facing;
  scene.add(hit);
  hit.userData.exhibit = {
    id: "neon",
    title: t("neon.title"),
    artist: t("neon.local"),
    kind: "neon",
    // L’anneau entier sert de cadre au néon : on recule assez pour le voir en entier.
    w: RING.outer * 2 + 0.1,
    h: RING.outer * 2 - 0.2,
    x: NEON_SIGN.x,
    // Le cadrage vise entre le néon et le centre du portail : on voit l’un et l’autre.
    y: RING.y + 0.45,
    z: NEON_SIGN.z,
    lookX: NEON_SIGN.x + front.x * 2.4,
    lookZ: NEON_SIGN.z + front.z * 2.4
  };
  clickables.push(hit);
  exhibits.set("neon", hit.userData.exhibit);
  // La couleur du tube éclaire le marbre de l’anneau.
  // Le néon pend près de la clé : sa lampe est tenue un peu plus bas et en avant, pour teinter sans peindre.
  const glow = new THREE.PointLight(0xf06aa8, 2.15, 5.2, 2);
  glow.position.set(NEON_SIGN.x + front.x * 0.55, NEON_SIGN.y - 0.3, NEON_SIGN.z + front.z * 0.55);
  scene.add(glow);
  const halo = new THREE.PointLight(0xffd0e4, 0.55, 3.6, 2);
  halo.position.set(NEON_SIGN.x + front.x * 1.0, NEON_SIGN.y - 0.2, NEON_SIGN.z + front.z * 1.0);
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
    mesh.userData.moving = true;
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

/**
 * Sol poli : le reflet suit l’angle du regard, comme sur une vraie pierre — à peine visible à ses pieds,
 * presque un miroir au loin. `low` et `high` sont les parts de reflet à la verticale et en rasant.
 * Renvoie `false` si le Reflector de Three.js a changé de forme : le sol reste alors un miroir plein
 * et ni le marbre ni le dallage ne se voient.
 */
function polishFloor(mirror, low, high, blur = 2.2) {
  const material = mirror.material;
  const line = "gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );";
  const sample = "vec4 base = texture2DProj( tDiffuse, vUv );";
  const vertexLine = "gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );";
  if (!material.fragmentShader.includes(line) || !material.fragmentShader.includes(sample) || !material.vertexShader.includes(vertexLine)) return false;
  material.uniforms.mirrorLow = {value: low};
  material.uniforms.mirrorHigh = {value: high};
  material.uniforms.mirrorBlur = {value: blur};
  // Un marbre poli n’est pas une glace : le reflet est pris dans une image réduite, puis étiré vers le
  // visiteur, comme sur un sol ciré. Les contours des cadres et des lampes s’y fondent.
  const target = mirror.getRenderTarget();
  target.texture.generateMipmaps = true;
  target.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const soft = [
    "vec2 mirrorUv = vUv.xy / vUv.w;",
    "vec2 mirrorStep = exp2( mirrorBlur ) * 0.85 / vec2( textureSize( tDiffuse, 0 ) );",
    "vec4 base = texture( tDiffuse, mirrorUv, mirrorBlur ) * 0.24",
    "+ ( texture( tDiffuse, mirrorUv + vec2( mirrorStep.x, 0.0 ), mirrorBlur ) + texture( tDiffuse, mirrorUv - vec2( mirrorStep.x, 0.0 ), mirrorBlur ) ) * 0.12",
    "+ ( texture( tDiffuse, mirrorUv + vec2( 0.0, mirrorStep.y * 1.4 ), mirrorBlur ) + texture( tDiffuse, mirrorUv - vec2( 0.0, mirrorStep.y * 1.4 ), mirrorBlur ) ) * 0.16",
    "+ ( texture( tDiffuse, mirrorUv + vec2( 0.0, mirrorStep.y * 3.2 ), mirrorBlur ) + texture( tDiffuse, mirrorUv - vec2( 0.0, mirrorStep.y * 3.2 ), mirrorBlur ) ) * 0.1;"
  ].join("\n\t");
  material.vertexShader = "varying vec3 vFloorWorld;\n" + material.vertexShader.replace(vertexLine, "vFloorWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;\n\t" + vertexLine);
  material.fragmentShader = "uniform float mirrorLow;\nuniform float mirrorHigh;\nuniform float mirrorBlur;\nvarying vec3 vFloorWorld;\n" + material.fragmentShader
    .replace(sample, soft)
    .replace(line, "float grazing = 1.0 - clamp( normalize( cameraPosition - vFloorWorld ).y, 0.0, 1.0 );\n\tgl_FragColor = vec4( blendOverlay( base.rgb, color ), mix( mirrorLow, mirrorHigh, grazing * grazing * grazing ) );");
  return true;
}

// Passe finale : flou doux hors du centre devant une œuvre, voile de lumière à l’entrée, vignettage, blanc plafonné.
const clampShader = {
  uniforms: {tDiffuse: {value: null}, vignette: {value: 0.2}, focus: {value: 0}, flash: {value: 0}, texel: {value: new THREE.Vector2(1 / 1280, 1 / 800)}, grade: {value: 0.42}, grain: {value: 0.028}, seed: {value: 0}},
  vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: "uniform sampler2D tDiffuse; uniform float vignette; uniform float focus; uniform float flash; uniform vec2 texel; uniform float grade; uniform float grain; uniform float seed; varying vec2 vUv; void main(){ vec2 d=vUv-0.5; float r=length(d); vec4 c=texture2D(tDiffuse,vUv); float blur=focus*smoothstep(0.24,0.6,r)*5.0; if(blur>0.05){ vec2 o=texel*blur; vec2 p=vec2(o.x,-o.y)*0.7; c=(c+texture2D(tDiffuse,vUv+vec2(o.x,0.0))+texture2D(tDiffuse,vUv-vec2(o.x,0.0))+texture2D(tDiffuse,vUv+vec2(0.0,o.y))+texture2D(tDiffuse,vUv-vec2(0.0,o.y))+texture2D(tDiffuse,vUv+o*0.7)+texture2D(tDiffuse,vUv-o*0.7)+texture2D(tDiffuse,vUv+p)+texture2D(tDiffuse,vUv-p))/9.0; } vec3 g=clamp(c.rgb,0.0,1.0); g=mix(g, g*g*(3.0-2.0*g), grade); float l=dot(g,vec3(0.2126,0.7152,0.0722)); g*=mix(vec3(0.965,0.99,1.045), vec3(1.03,1.0,0.955), smoothstep(0.12,0.85,l)); g=mix(vec3(dot(g,vec3(0.2126,0.7152,0.0722))), g, 1.08); float n=fract(sin(dot(vUv/texel+vec2(seed*37.0,seed*91.0), vec2(12.9898,78.233)))*43758.5453); g+=(n-0.5)*grain*(1.0-0.55*l); c.rgb=g; c.rgb=mix(c.rgb, vec3(0.975,0.945,0.875), flash); c.rgb*=1.0-vignette*smoothstep(0.34,0.86,r); c.rgb=min(c.rgb, vec3(250.0/255.0)); gl_FragColor=c; }"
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

/* ======================================================================
 * Interface : gabarit fixe, traduit, sans aucun texte de visiteur.
 * ====================================================================== */
const hud = document.createElement("div");
hud.className = "rotonde-hud";
hud.lang = lang;
// Tant que la feuille de style n’est pas arrivée, l’interface reste cachée : pas d’éclair de boutons bruts.
if (!style.sheet) {
  hud.hidden = true;
  const reveal = () => {
    hud.hidden = false;
  };
  style.addEventListener("load", reveal, {once: true});
  style.addEventListener("error", reveal, {once: true});
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const neonArrival = parseNeonLink(location.search);
const deepWork = parseWorkParam(location.search);
const firstArrival = shouldPlayEntrance({
  search: location.search,
  reducedMotion,
  seen: readStore(sessionStorage, ENTRANCE_SEEN_KEY) === "1",
  // Un lien de tableau mène droit à lui : l’ami ne repasse pas par les portes.
  hasTarget: Boolean(deepWork) || neonArrival.state !== null || Boolean(parseNameLink(location.search, location.hash))
});
// Passe « réel 19 » : la première image de la visite n’est plus le portail (un rectangle crème à rayons — « la
// pire seconde du site », critique n° 8). Le visiteur est déjà dans la salle, dans la pénombre, et la lumière
// monte. Le portail ne se joue plus que sur demande (`?entree=oui`).
const playEntrance = firstArrival && new URLSearchParams(location.search).get("entree") === "oui";
if (playEntrance) overlay.classList.add("is-entering");

const html = text => String(text).replace(/[&<>"]/g, ch => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;"}[ch]));
const tx = (key, vars) => html(t(key, vars));
hud.innerHTML = `
  <div class="rotonde-veil" data-rotonde-veil role="status"><strong>THE UNREAL MUSEUM</strong><span>${tx(playEntrance ? "veil.doors" : "veil.room")}</span><i aria-hidden="true"></i></div>
  <div class="rotonde-hud-top">
    <div class="rotonde-title">${tx("title.kicker")}<strong>${tx("title.name")}</strong></div>
    <div class="rotonde-tools">
      <button type="button" class="rotonde-chip" data-rotonde-hunt aria-expanded="false" aria-label="${tx("hunt.aria")}" title="${tx("hunt.aria")}">${iconMarkup("eclat")}<span data-rotonde-hunt-count>0/${HUNT_SIZE}</span></button>
      <button type="button" data-rotonde-photo aria-label="${tx("photo.aria")}" title="${tx("photo.aria")}">${iconMarkup("photo")}</button>
      <button type="button" data-rotonde-menu aria-expanded="false" aria-label="${tx("menu.aria")}" title="${tx("menu.aria")}">${iconMarkup("menu")}</button>
    </div>
  </div>
  <aside class="rotonde-menu-card" hidden aria-label="${tx("menu.aria")}">
    <div class="rotonde-tile"><button type="button" data-rotonde-name aria-label="${tx("menu.name")}">${iconMarkup("cadre")}</button><span>${tx("menu.name")}</span></div>
    <div class="rotonde-tile"><button type="button" data-rotonde-mine aria-label="${tx("menu.image")}">${iconMarkup("image")}</button><span>${tx("menu.image")}</span></div>
    <div class="rotonde-tile"><button type="button" data-rotonde-bespoke aria-label="${tx("menu.bespoke")}">${iconMarkup("plume")}</button><span>${tx("menu.bespoke")}</span></div>
    <div class="rotonde-tile"><button type="button" data-rotonde-share-room aria-label="${tx("finale.share")}">${iconMarkup("partager")}</button><span>${tx("menu.share")}</span></div>
    <div class="rotonde-tile"><button type="button" data-rotonde-map aria-expanded="false" aria-label="${tx("map.aria")}">${iconMarkup("plan")}</button><span>${tx("menu.map")}</span></div>
    <div class="rotonde-tile is-plus"><button type="button" data-rotonde-all aria-label="${tx("action.more")}">${iconMarkup("menu")}</button><span>${tx("action.more")}</span></div>
    <div class="rotonde-tile is-extra"><button type="button" data-rotonde-phase aria-pressed="false" aria-label="${tx("phase.toNight")}">${iconMarkup("lune")}${iconMarkup("soleil")}</button><span>${tx("menu.light")}</span></div>
    <div class="rotonde-tile is-extra" data-rotonde-sound><span>${tx("menu.sound")}</span></div>
    <div class="rotonde-tile is-extra"><button type="button" data-rotonde-auto aria-pressed="false" aria-label="${tx("tour.auto")}">${iconMarkup("lecture")}${iconMarkup("pause")}</button><span>${tx("menu.tour")}</span></div>
    <div class="rotonde-tile is-extra"><button type="button" data-rotonde-help aria-expanded="false" aria-label="${tx("help.aria")}">${iconMarkup("aide")}</button><span>${tx("menu.help")}</span></div>
    <div class="rotonde-tile is-extra" data-rotonde-gyro-tile hidden><button type="button" data-rotonde-gyro aria-pressed="false" aria-label="${tx("gyro.aria")}">${iconMarkup("telephone")}</button><span>${tx("menu.gyro")}</span></div>
    <div class="rotonde-tile is-extra"><button type="button" class="rotonde-lang" data-rotonde-lang lang="${lang === "en" ? "fr" : "en"}">${tx("menu.langCode")}</button><span>${tx("lang.label")}</span></div>
  </aside>
  <canvas class="rotonde-map" width="296" height="296" hidden role="img" aria-label="${tx("map.aria")}"></canvas>
  <aside class="rotonde-help-card" hidden aria-label="${tx("help.title")}">
    <small>${tx("help.title")}</small>
    <ul>
      <li>${iconMarkup("regard")}<span>${tx("help.look")}</span></li>
      <li>${iconMarkup("pas")}<span>${tx("help.walk")}</span></li>
      <li>${iconMarkup("cadre")}<span>${tx("help.work")}</span></li>
      <li>${iconMarkup("loupe")}<span>${tx("help.zoom")}</span></li>
      <li>${iconMarkup("eclat")}<span>${tx("help.shards")}</span></li>
      <li>${iconMarkup("soleil")}<span>${tx("help.sun")}</span></li>
    </ul>
    <p class="rotonde-help-keys">${tx("help.keys")}</p>
    <div class="rotonde-actions">
      <button type="button" class="is-primary" data-rotonde-help-close>${tx("help.close")}</button>
      <button type="button" data-rotonde-classic>${tx("classic")}</button>
    </div>
  </aside>
  <aside class="rotonde-hunt-card" hidden aria-label="${tx("hunt.title")}">
    <small>${tx("hunt.title")}</small>
    <div class="rotonde-hunt-slots" data-rotonde-hunt-slots>${iconMarkup("eclat").repeat(HUNT_SIZE)}</div>
    <dl>
      <div><dt>${tx("hunt.chrono")}</dt><dd data-rotonde-hunt-time>${tx("hunt.none")}</dd></div>
      <div><dt>${tx("hunt.best")}</dt><dd data-rotonde-hunt-best>${tx("hunt.none")}</dd></div>
    </dl>
    <p>${tx("hunt.rule")}</p>
    <p class="rotonde-hunt-gold" data-rotonde-hunt-gold></p>
    <div class="rotonde-actions">
      <button type="button" class="is-primary" data-rotonde-hunt-share hidden>${iconMarkup("partager")}<span>${tx("hunt.shareScore")}</span></button>
      <button type="button" data-rotonde-hunt-replay>${iconMarkup("rejouer")}<span>${tx("hunt.replay")}</span></button>
      <button type="button" data-rotonde-hunt-close>${tx("hunt.close")}</button>
    </div>
  </aside>
  <nav class="rotonde-tour" aria-label="${tx("tour.aria")}">
    <button type="button" data-rotonde-prev aria-label="${tx("tour.prev")}">${iconMarkup("gauche")}</button>
    <button type="button" class="is-primary" data-rotonde-next><span>${tx("tour.next")}</span>${iconMarkup("droite")}</button>
  </nav>
  <p class="rotonde-help">${tx("hint.desktop")}</p>
  <p class="rotonde-status" role="status" aria-live="polite" hidden></p>
  <div class="rotonde-coach" hidden><span class="rotonde-coach-step"></span><p></p><button type="button" data-rotonde-coach-skip>${tx("coach.skip")}</button></div>
  <aside class="rotonde-cartel" hidden>
    <small data-rotonde-cartel-kind></small>
    <h2></h2>
    <p></p>
    <div class="rotonde-actions"></div>
    <form class="rotonde-caption" hidden>
      <label for="rotondeCaptionTitle">${tx("caption.title")}</label>
      <input id="rotondeCaptionTitle" maxlength="${CAPTION_TITLE_MAX}" autocomplete="off">
      <label for="rotondeCaptionText">${tx("caption.text")}</label>
      <input id="rotondeCaptionText" maxlength="${CAPTION_TEXT_MAX}" autocomplete="off">
      <div class="rotonde-caption-actions"><button type="submit" class="is-primary">${tx("caption.save")}</button><small>${tx("caption.hint")}</small></div>
    </form>
    <button type="button" class="rotonde-resume" data-rotonde-resume>${iconMarkup("gauche")}<span>${tx("resume")}</span></button>
  </aside>
  <aside class="rotonde-sharing" hidden aria-label="${tx("sharing.choose")}">
    <small>${tx("sharing.choose")}</small>
    <div class="rotonde-sharing-actions">
      <button type="button" data-rotonde-sharing="lien">${iconMarkup("lien")}<span>${tx("sharing.link")}</span></button>
      <button type="button" data-rotonde-sharing="photo">${iconMarkup("photo")}<span>${tx("sharing.photo")}</span></button>
      <button type="button" data-rotonde-sharing="video">${iconMarkup("video")}<span>${tx("sharing.clip", {s: CLIP_SECONDS})}</span></button>
    </div>
    <button type="button" class="rotonde-resume" data-rotonde-sharing-close>${tx("sharing.close")}</button>
  </aside>
  <aside class="rotonde-finale" hidden aria-label="${tx("finale.title")}">
    <small>${tx("finale.kicker")}</small>
    <h2>${tx("finale.title")}</h2>
    <p>${tx("finale.text", {n: tourOrder().length})}</p>
    <div class="rotonde-actions">
      <button type="button" class="is-primary" data-rotonde-finale-gallery>${iconMarkup("porte")}<span>${tx("finale.gallery")}</span></button>
      <button type="button" data-rotonde-finale-share>${iconMarkup("partager")}<span>${tx("finale.share")}</span></button>
      <a href="./#prereservation" data-rotonde-finale-reserve>${iconMarkup("place")}<span>${tx("finale.reserve")}</span></a>
    </div>
    <button type="button" class="rotonde-resume" data-rotonde-finale-again>${iconMarkup("gauche")}<span>${tx("finale.again")}</span></button>
  </aside>
  <form class="rotonde-neon-panel" hidden>
    <label for="rotondeNeonText">${tx("neon.label")}</label>
    <input id="rotondeNeonText" maxlength="${NEON_ROTONDE_MAX}" value="Rotonde" autocomplete="off" spellcheck="false">
    <div class="rotonde-neon-colors" role="group" aria-label="${tx("neon.colors")}"></div>
    <div class="rotonde-neon-fonts" role="group" aria-label="${tx("neon.fonts")}"></div>
    <div class="rotonde-neon-actions">
      <button type="submit" class="is-primary">${tx("neon.light")}</button>
      <button type="button" data-rotonde-neon-share>${iconMarkup("lien")}<span>${tx("neon.share")}</span></button>
      <button type="button" data-rotonde-neon-clip>${iconMarkup("video")}<span>${tx("action.clip", {s: CLIP_SECONDS})}</span></button>
    </div>
    <p class="rotonde-neon-note">${tx("neon.note")}</p>
    <button type="button" class="rotonde-resume" data-rotonde-resume>${iconMarkup("gauche")}<span>${tx("resume")}</span></button>
  </form>
  <aside class="rotonde-share" hidden aria-label="${tx("share.aria")}">
    <small>${tx("share.title")}</small>
    <div class="rotonde-share-media"></div>
    <p></p>
    <div class="rotonde-share-actions">
      <button type="button" class="is-primary" data-rotonde-share-native hidden>${iconMarkup("partager")}<span>${tx("share.native")}</span></button>
      <a data-rotonde-share-download>${iconMarkup("telecharger")}<span>${tx("share.download")}</span></a>
      <button type="button" data-rotonde-share-copy hidden>${iconMarkup("lien")}<span>${tx("share.copyLink")}</span></button>
      <button type="button" data-rotonde-share-close>${tx("share.close")}</button>
    </div>
  </aside>
  <div class="rotonde-rec" hidden><i aria-hidden="true"></i><span>${tx("rec.label")}</span><button type="button" data-rotonde-rec-cancel>${tx("rec.cancel")}</button></div>
  <button type="button" class="rotonde-zoom-exit" data-rotonde-zoom-exit hidden>${iconMarkup("fermer")}<span>${tx("zoom.exit")}</span></button>
  <button type="button" class="rotonde-skip" data-rotonde-skip hidden>${tx("entry.skip")}</button>
  <input class="rotonde-file" type="file" accept="image/jpeg,image/png,image/webp">
`;
overlay.appendChild(hud);

const $ = selector => hud.querySelector(selector);
const veil = $("[data-rotonde-veil]");
const mapCanvas = $(".rotonde-map");
const helpCard = $(".rotonde-help-card");
const huntCard = $(".rotonde-hunt-card");
const cartel = $(".rotonde-cartel");
const cartelKind = $("[data-rotonde-cartel-kind]");
const cartelActions = cartel.querySelector(".rotonde-actions");
const neonPanel = $(".rotonde-neon-panel");
const neonInput = $("#rotondeNeonText");
const fileInput = $(".rotonde-file");
const roomName = $(".rotonde-title strong");
const tourNext = $("[data-rotonde-next]");
const tourPrev = $("[data-rotonde-prev]");
const statusLine = $(".rotonde-status");
const sharePanel = $(".rotonde-share");
const sharing = $(".rotonde-sharing");
const finale = $(".rotonde-finale");
const captionForm = $(".rotonde-caption");
const captionTitle = $("#rotondeCaptionTitle");
const captionText = $("#rotondeCaptionText");
const shareMedia = $(".rotonde-share-media");
const shareNative = $("[data-rotonde-share-native]");
const shareDownload = $("[data-rotonde-share-download]");
const shareCopy = $("[data-rotonde-share-copy]");
const recPill = $(".rotonde-rec");
const phaseButton = $("[data-rotonde-phase]");
const huntButton = $("[data-rotonde-hunt]");
const huntCount = $("[data-rotonde-hunt-count]");
const autoButton = $("[data-rotonde-auto]");
const gyroButton = $("[data-rotonde-gyro]");
const coachBox = $(".rotonde-coach");
const zoomExit = $("[data-rotonde-zoom-exit]");
const skipButton = $("[data-rotonde-skip]");
const menuCard = $(".rotonde-menu-card");
const menuButton = $("[data-rotonde-menu]");
// Le bouton du son du musée vient se ranger dans le menu, au-dessus de son libellé.
const soundTile = $("[data-rotonde-sound]");
const ambient = createAmbientSound({overlay, tools: soundTile});
soundTile.append(soundTile.querySelector("span"));
ambient.setVisitOpen(true);
function syncSoundLabel() {
  const label = t(ambient.isEnabled() ? "sound.off" : "sound.on");
  ambient.button.setAttribute("aria-label", label);
  ambient.button.title = label;
}
ambient.button.addEventListener("click", () => {
  syncSoundLabel();
  emit("sound", ambient.isEnabled());
});
syncSoundLabel();

/* ---------- État de la visite ---------- */
const BASE_FOV = mobile ? 62 : 52;
const FULL_AREA = {cx: 0.5, cy: 0.5, w: 1, h: 1};
const start = startPose();
// `lift` : hauteur gagnée sur les marches d’un portail, le temps d’une traversée.
const view = {x: start.x, z: start.z, yaw: start.yaw, pitch: start.pitch, lift: 0};
const keys = new Set();
let walkTarget = null;
let travelling = null;
let looking = false;
let lastPointer = null;
let movingHud = 0;
let pendingFree = null;
let pendingPick = null;
let focused = null;
let lastStop = null;
let intro = null;
let clip = null;
let entrance = null;
// Mise en scène en cours : un module tient la caméra (traversée d’un portail).
let director = null;
let flashOut = null;
let hang = null;
let shareItem = null;
let statusTimer = 0;
let fovOverride = null;
let zoom = 1;
let zoomShown = 1;
// Décentrement de l’objectif, en tangentes : devant une œuvre la caméra reste de face et à
// l’horizontale, c’est le cadre de l’image qui se déplace. Un tableau reste un rectangle.
const lens = {x: 0, y: 0};
const lensApplied = {fov: 0, x: 0, y: 0, aspect: 0};
let settle = null;
const zoomDrag = {x: 0, y: 0};
const zoomShift = {x: 0, y: 0};
const shiftShown = {x: 0, y: 0};
const pointers = new Map();
let pinch = null;
const auto = {on: false, next: 0};
const gyro = {on: false, pose: null, yaw0: 0, pitch0: 0, sync: true};
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const floorRing = new THREE.Mesh(
  new THREE.RingGeometry(0.16, 0.22, 28),
  new THREE.MeshBasicMaterial({color: 0xf0d7a2, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false})
);
floorRing.rotation.x = -Math.PI / 2;
floorRing.visible = false;
scene.add(floorRing);

/* ---------- Petit bus d’événements pour les modules annexes (sons, luciole, ciel…) ---------- */
const listeners = new Map();
function on(name, fn) {
  if (!listeners.has(name)) listeners.set(name, []);
  listeners.get(name).push(fn);
}
function emit(name, data) {
  for (const fn of listeners.get(name) || []) {
    try {
      fn(data);
    } catch (error) {
      console.warn("[Rotonde] module", name, error);
    }
  }
}
const features = [];

function say(text, ms = 5200) {
  statusLine.textContent = text;
  statusLine.hidden = !text;
  // Sur téléphone, le message prend la place du titre de la salle, en haut à gauche : il ne couvre pas l’œuvre.
  hud.classList.toggle("has-status", Boolean(text));
  clearTimeout(statusTimer);
  if (text && ms > 0) statusTimer = setTimeout(() => {
    statusLine.hidden = true;
    hud.classList.remove("has-status");
  }, ms);
}

/* ---------- Volets du haut : plan, aide, chasse. Un seul ouvert à la fois. ---------- */
const popovers = [
  {panel: menuCard, button: menuButton},
  {panel: mapCanvas, button: $("[data-rotonde-map]")},
  {panel: helpCard, button: $("[data-rotonde-help]")},
  {panel: huntCard, button: huntButton}
];
function togglePopover(panel, force) {
  for (const item of popovers) {
    const open = item.panel === panel ? (force ?? item.panel.hidden) : false;
    item.panel.hidden = !open;
    item.button.setAttribute("aria-expanded", open ? "true" : "false");
  }
  hud.classList.toggle("has-popover", popovers.some(item => !item.panel.hidden));
  // Le menu se rouvre toujours sur ses six premières tuiles.
  if (menuCard.hidden) menuCard.classList.remove("is-all");
  if (!huntCard.hidden) renderHunt();
}

/* ---------- Jour et nuit, à l’heure du visiteur ---------- */
// La nuit est une vraie nuit : les murs tombent dans la pénombre, et ce sont les appliques, la rampe de la corniche,
// le néon et le rayon de lune qui font la salle. (Jusqu’à la passe « réel 5 », elle restait presque aussi claire que le jour.)
const PHASES = {
  jour: {top: 0x7eabc8, mid: 0xd8c4a6, bot: 0xe4d3ba, fog: 0xc9bba6, hemiSky: 0xf3e6d2, hemiGround: 0x8a7a66, hemi: 0.2, sun: 0xffe7c4, sunPower: mobile ? 0.5 : 0.6, oculus: 0xffe9c8, oculusPower: mobile ? 17 : 22, exposure: mobile ? 0.9 : 0.94, env: mobile ? 0.24 : 0.3, ray: 0xffe6bf, rayOpacity: 0.028, neon: 1.5, glow: 0.42, halo: 0.3, stars: 0, dome: 0.34, vault: 1, bloom: mobile ? 0.06 : 0.08, bloomAt: 0.92, pool: 0.3, dust: 0.5, spill: 0.06, cove: 0.1, sunPool: 0.17},
  nuit: {top: 0x0a1430, mid: 0x1b2748, bot: 0x262c44, fog: 0x171b28, hemiSky: 0x8ea2d2, hemiGround: 0x2c2f3a, hemi: 0.055, sun: 0xa9c1ff, sunPower: 0.1, oculus: 0xbcd0ff, oculusPower: mobile ? 2.6 : 3.2, exposure: mobile ? 0.78 : 0.8, env: mobile ? 0.095 : 0.09, ray: 0xa8c4ff, rayOpacity: 0.06, neon: 1.7, glow: 0.85, halo: 0.5, stars: 1, dome: 0.015, vault: 0.4, bloom: mobile ? 0.12 : 0.18, bloomAt: 0.82, pool: 0.6, dust: 0.3, spill: 0.1, cove: 0.17, sunPool: 0.1}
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
    world.oculus.intensity = mix("oculusPower") * (world.oculusScale ?? 1);
  }
  if (world.rays) {
    world.rays.uniforms.tint.value.copy(tint("ray"));
    world.rays.uniforms.opacity.value = mix("rayOpacity");
  }
  world.exposure = mix("exposure");
  // (Pendant l’arrivée, la lumière monte : `tickMove` règle alors l’exposition.)
  if (!intro?.rise) renderer.toneMappingExposure = world.exposure;
  // Le halo des lumières vives est celui du néon et des lampes dans la nuit. Le jour, un mur clair le dépassait :
  // tout un côté de la salle se voilait de blanc (critique n° 6 : « son côté gauche est brûlé »). Il se fait discret.
  if (world.bloom) {
    world.bloom.strength = mix("bloom");
    world.bloom.threshold = mix("bloomAt");
  }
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
    world.sunPool.opacity = mix("sunPool") * (world.sunPoolScale ?? 1);
    world.sunPool.color.copy(phaseColors.oculus.now);
  }
  for (const item of nightGlow) item.material.emissiveIntensity = (item.min || 0) + (item.max - (item.min || 0)) * k;
  if (world.dome) {
    world.dome.emissiveIntensity = mix("dome");
    // La nuit, la voûte s’assombrit avec les murs : seule la rampe de la corniche y laisse un liseré.
    world.dome.color.setScalar(mix("vault"));
  }
  if (world.pools) world.pools.opacity = mix("pool");
  // Les appliques : une fente claire le jour, la lumière de la salle la nuit.
  if (world.slits) world.slits.color.setRGB(1, 0.84, 0.6).multiplyScalar(1.1 + 2.3 * k);
  // La nuit, l’or des cadres prend la lumière de leur applique : il ne s’éteint pas avec la salle.
  giltMoulding.emissiveIntensity = 0.16 + 0.42 * k;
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
  phaseButton.setAttribute("aria-pressed", phase === "nuit" ? "true" : "false");
  const label = t(phase === "nuit" ? "phase.toDay" : "phase.toNight");
  phaseButton.setAttribute("aria-label", label);
  phaseButton.title = label;
  overlay.dataset.rotondePhase = phase;
  mapInk = null;
}

function tickPhase(dt) {
  const goal = phase === "nuit" ? 1 : 0;
  if (phaseK !== goal) phaseK = goal > phaseK ? Math.min(goal, phaseK + dt / 1.6) : Math.max(goal, phaseK - dt / 1.6);
  if (phaseK !== phaseApplied) applyPhase(phaseK);
}

/* ---------- Chasse du jour : cinq éclats, un chrono, des cachettes qui changent ---------- */
let hunt = normalizeHuntState(readStore(localStorage, HUNT_STATE_KEY), dayKey(), readStore(localStorage, HUNT_STORAGE_KEY));
const huntSlots = [...$("[data-rotonde-hunt-slots]").children];
const huntTime = $("[data-rotonde-hunt-time]");
const huntBest = $("[data-rotonde-hunt-best]");
const huntGold = $("[data-rotonde-hunt-gold]");
const huntShare = $("[data-rotonde-hunt-share]");

function huntElapsed() {
  if (hunt.finishedMs) return hunt.finishedMs;
  return hunt.startedAt ? Math.max(0, Date.now() - hunt.startedAt) : 0;
}

function renderHunt() {
  const running = hunt.startedAt && !hunt.finishedMs;
  huntCount.textContent = `${hunt.found.length}/${HUNT_SIZE}${running ? " · " + formatChrono(huntElapsed()) : ""}`;
  huntButton.classList.toggle("is-complete", huntComplete(hunt));
  // Tant qu’aucun éclat n’a été trouvé, le compteur ne s’affiche pas : « 0/5 » ne dit rien à qui arrive.
  // Le premier éclat touché le fait paraître ; l’aide et le menu disent que la chasse existe.
  const idle = !hunt.found.length && !hunt.bestMs && huntCard.hidden;
  huntButton.classList.toggle("is-idle", idle);
  hud.classList.toggle("has-chip", !idle);
  overlay.dataset.rotondeEclats = String(hunt.found.length);
  if (huntCard.hidden) return;
  huntSlots.forEach((slot, index) => slot.classList.toggle("is-found", index < hunt.found.length));
  huntTime.textContent = hunt.startedAt ? formatChrono(huntElapsed()) : t("hunt.none");
  huntBest.textContent = hunt.bestMs ? formatChrono(hunt.bestMs) : t("hunt.none");
  huntGold.textContent = t(hunt.gold ? "hunt.goldOn" : "hunt.gold");
  huntShare.hidden = !hunt.finishedMs;
}

function saveHunt() {
  writeStore(localStorage, HUNT_STATE_KEY, JSON.stringify(hunt));
}

function takeShard(id) {
  const entry = shardMeshes.get(id);
  if (!entry || entry.leaving) return false;
  const hadGold = hunt.gold;
  hunt = huntCollect(hunt, id);
  saveHunt();
  entry.leaving = 0.0001;
  const at = clickables.indexOf(entry.hit);
  if (at >= 0) clickables.splice(at, 1);
  scene.remove(entry.hit);
  renderHunt();
  if (huntComplete(hunt)) {
    if (!hadGold) setNeonColor("or");
    else markNeonSwatch();
    say(t("hunt.complete", {time: formatChrono(hunt.finishedMs)}), 9000);
    togglePopover(huntCard, true);
    emit("hunt-complete", hunt);
  } else {
    say(t("hunt.found", {n: hunt.found.length, total: HUNT_SIZE}));
    emit("shard", hunt);
  }
  return true;
}

function replayHunt() {
  for (const entry of shardMeshes.values()) {
    scene.remove(entry.mesh, entry.hit);
    const at = clickables.indexOf(entry.hit);
    if (at >= 0) clickables.splice(at, 1);
  }
  shardMeshes.clear();
  hunt = huntReset(hunt);
  saveHunt();
  placeShards(hunt.found);
  renderHunt();
}

let ringSeconds = 0;
function tickDecor(dt, now) {
  const time = now / 1000;
  for (const item of floaters) {
    item.mesh.rotation.y += dt * item.spin;
    item.mesh.rotation.x += dt * item.spin * 0.4;
    item.mesh.position.y = item.block.y + Math.sin(time * 0.22 + item.phase) * item.drift;
  }
  if (world.dust) {
    world.dust.rotation.y += dt * 0.025;
    world.dust.position.y = -DOME.topY + Math.sin(time * 0.11) * 0.22;
  }
  // Les claveaux du portail : le temps se compte depuis l’arrivée dans la salle.
  if (!entrance) ringSeconds += dt;
  for (const index of world.ringSet?.tick(reducedMotion ? -1 : ringSeconds, reducedMotion ? 0 : time, phaseK) || []) emit("claveau", index);
  // Néon suspendu : il bouge à peine au bout de ses tiges, et hésite à l’allumage.
  neonGroup.rotation.y = RING.facing + (reducedMotion ? 0 : Math.sin(time * 0.32) * 0.03);
  world.neonLit = Math.min(1.2, world.neonLit + dt);
  let lit = 1;
  if (!reducedMotion && world.neonLit < 1.05) {
    const beat = Math.floor(world.neonLit / 0.07);
    lit = [0.05, 1, 0.1, 0.1, 0.8, 0.15, 1, 1, 0.3, 1, 1, 0.55, 1, 1, 1][beat] ?? 1;
  }
  if (world.neonMaterial) world.neonMaterial.emissiveIntensity = world.neonBase * lit;
  if (world.neonGlow) world.neonGlow.intensity = world.glowBase * lit;
  if (world.neonHalo) world.neonHalo.intensity = world.haloBase * lit;
  if (world.neonSprite) world.neonSprite.opacity = (0.07 + 0.17 * phaseK) * lit;
  // Mise au point : le flou monte une fois arrêté devant une œuvre, jamais pendant une capture ni en zoom.
  const wanted = !clip && focused && travelling?.done && sharePanel.hidden && zoom <= 1.01 ? 1 : 0;
  focusK += (wanted - focusK) * Math.min(1, dt * 2.2);
  if (finalPass) finalPass.uniforms.focus.value = clip || entrance || quality === "legere" ? 0 : focusK;
  // Le grain bouge douze fois par seconde, comme une pellicule ; immobile si l’appareil demande moins de mouvement.
  if (finalPass) finalPass.uniforms.seed.value = reducedMotion ? 0 : Math.floor(now / 83) % 64;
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
    // On ne touche que ce qui est dans la salle où l’on est : l’autre salle est derrière les murs.
    if (Number.isFinite(exhibit.x) && Number.isFinite(exhibit.z) && roomAt(exhibit.x, exhibit.z) !== roomAt(view.x, view.z)) continue;
    if (exhibit.kind === "shard") {
      // Un éclat ne se ramasse que de près : il faut explorer la salle.
      const entry = shardMeshes.get(exhibit.id);
      if (!entry || entry.leaving || !shardInReach(entry.spot, view.x, view.z)) continue;
    }
    // Le point touché sert aux modules qui ont plusieurs places sur une même œuvre (les cadres d’un mur).
    lastHit = hit.point.clone();
    return exhibit;
  }
  return null;
}
let lastHit = null;

/* ---------- Cartel et actions ---------- */
function actionButton(label, onClick, icon = "", extraClass = "", short = "") {
  const button = document.createElement("button");
  button.type = "button";
  if (icon) button.append(iconNode(icon));
  const text = document.createElement("span");
  text.textContent = label;
  button.append(text);
  if (extraClass) button.className = extraClass;
  // Sur le cartel replié d’un téléphone, un libellé d’un ou deux mots tient sur une ligne ; le nom complet
  // reste celui que lit un lecteur d’écran.
  if (short && short !== label) {
    button.dataset.full = label;
    button.dataset.short = short;
    button.setAttribute("aria-label", label);
  }
  button.addEventListener("click", onClick);
  return button;
}

/** Libellés des actions du cartel : courts quand il est replié, entiers quand il est déplié. */
function labelActions(folded) {
  for (const node of cartelActions.children) {
    if (!node.dataset?.short) continue;
    node.lastChild.textContent = folded ? node.dataset.short : node.dataset.full;
  }
}

function reserveLink(what, kind = "") {
  const link = document.createElement("a");
  link.href = "./#prereservation";
  link.append(iconNode("place"));
  const text = document.createElement("span");
  text.textContent = t("action.reserve");
  link.append(text);
  link.addEventListener("click", event => {
    // Le volet dans la salle remplace le retour à l’accueil quand il est chargé.
    if (!app.openReserve) return;
    event.preventDefault();
    app.openReserve({what, kind});
  });
  return link;
}

/**
 * Le texte du cartel tel qu’il se montre : replié (téléphone), ses deux premières lignes seulement — des lignes
 * entières, que « Plus » complète. Des points de suspension ne paraissent plus que si une ligne est vraiment
 * coupée. (Passe « réel 16 » ; la critique n° 7 lisait « … » au bout d’une ligne pourtant entière.)
 */
function cartelText(exhibit) {
  const full = String(exhibit.artist || "");
  return cartel.classList.contains("is-folded") && !cartel.classList.contains("is-open") ? full.split("\n").slice(0, 2).join("\n") : full;
}

/** Sur téléphone, le cartel laisse voir l’œuvre : deux actions, puis « Plus » pour les autres. */
const moreActions = actionButton(t("action.more"), () => {
  const open = cartel.classList.toggle("is-open");
  moreActions.lastChild.textContent = t(open ? "action.less" : "action.more");
  moreActions.setAttribute("aria-expanded", open ? "true" : "false");
  if (focused) cartel.querySelector("p").textContent = cartelText(focused);
  labelActions(!open);
  reframe();
}, "menu", "rotonde-more");
function showCartel(exhibit) {
  fillCartel(exhibit);
  cartel.classList.remove("is-open");
  moreActions.lastChild.textContent = t("action.more");
  moreActions.setAttribute("aria-expanded", "false");
  const items = [...cartelActions.children].filter(node => node !== moreActions);
  // Sur téléphone, un cartel bavard se replie aussi : l’œuvre garde la place, « Plus » le déplie.
  const wordy = String(exhibit.artist || "").split("\n").length > 2;
  // (Dès trois actions depuis la passe « réel 15 » : devant le portail, « Traverser », une action, et « Plus ».)
  const fold = mobile && (items.length > 2 || wordy);
  items.forEach((node, index) => node.classList.toggle("is-more", fold && index >= 2));
  cartel.classList.toggle("is-folded", fold);
  labelActions(fold);
  cartel.querySelector("p").textContent = cartelText(exhibit);
  if (fold) cartelActions.append(moreActions);
  else moreActions.remove();
  // Un cartel refait (une image posée, un mur peint) n’a plus la même hauteur : la vue se recadre.
  if (focused?.id === exhibit.id) reframe();
}

/** Met à jour le seul texte du cartel ouvert : ni les boutons ni « Plus » ne sont refaits. */
function refreshCartel(exhibit) {
  if (cartel.hidden || focused?.id !== exhibit.id) return;
  const text = cartel.querySelector("p");
  const next = cartelText(exhibit);
  if (text.textContent !== next) text.textContent = next;
}

function fillCartel(exhibit) {
  cartel.hidden = false;
  if (captionFor && captionFor !== exhibit) closeCaption();
  const order = tourOrder(roomOfStop(exhibit.id));
  const index = order.indexOf(exhibit.id);
  const kind = exhibit.kindLabel || t(`kind.${exhibit.kind}`);
  // Un arrêt hors série (un mur sur mesure, voisin du portail mais dernier de la visite) ne porte pas de rang.
  // Sur téléphone, le rang (« 8 / 38 ») ne dit rien d’utile et charge la première ligne : on ne garde que le genre.
  cartelKind.textContent = index >= 0 && !exhibit.noCount && !mobile ? t("kind.count", {kind, n: index + 1, total: order.length}) : kind;
  cartel.dataset.kind = exhibit.kind;
  cartel.querySelector("h2").textContent = exhibit.title;
  cartel.querySelector("p").textContent = exhibit.artist;
  cartelActions.replaceChildren();
  const clipButton = primary => actionButton(t("action.clip", {s: CLIP_SECONDS}), () => startClip(exhibit), "video", primary ? "is-primary" : "");
  if (typeof exhibit.actions === "function") {
    // Un module annexe (socle libre…) fournit ses propres actions.
    for (const item of exhibit.actions()) {
      cartelActions.append(item.node || actionButton(item.label, item.run, item.icon, item.primary ? "is-primary" : "", item.short));
    }
    if (exhibit.filled && !exhibit.noClip) cartelActions.append(clipButton(false));
    if (!exhibit.noReserve) cartelActions.append(reserveLink(exhibit.title, exhibit.kind));
    return;
  }
  if (exhibit.kind === "free") {
    const choose = () => {
      pendingFree = exhibit.id;
      fileInput.click();
    };
    if (exhibit.filled) {
      // La même affiche que dans la nef, premier geste après l’essai : elle fait signer l’œuvre, puis se compose.
      cartelActions.append(
        actionButton(t("poster.make"), () => capturePoster(exhibit), "cadre", "is-primary"),
        actionButton(t("action.share"), () => openSharing(exhibit), "partager"),
        actionButton(t("caption.open"), () => openCaption(exhibit), "plume", "", t("short.caption")),
        actionButton(t("action.replay"), () => startHang(exhibit.id), "rejouer"),
        actionButton(t("action.change"), choose, "image", "", t("short.change"))
      );
    } else {
      cartelActions.append(actionButton(t("action.choose"), choose, "image", "is-primary", t("short.try")));
    }
    cartelActions.append(reserveLink(exhibit.title, exhibit.kind));
    return;
  }
  cartelActions.append(
    shareButton(exhibit),
    actionButton(t("action.zoom"), () => setZoom(ZOOM_TAP), "loupe")
  );
}

/* ---------- Partager : un seul bouton, trois choix (le lien, une photo, une vidéo) ---------- */
let sharingFor = null;
function shareButton(exhibit) {
  return actionButton(t("action.share"), () => openSharing(exhibit), "partager", "is-primary");
}
function openSharing(exhibit) {
  sharingFor = exhibit;
  sharing.hidden = false;
  hud.classList.add("has-sharing");
}
function closeSharing() {
  sharingFor = null;
  sharing.hidden = true;
  hud.classList.remove("has-sharing");
}
function shareRoom() {
  shareLink(roomLink(location.href), t("sharing.room"), t("sharing.roomCopied"));
}

/* ---------- Titre et description d’une image accrochée ---------- */
let captionFor = null;
/** Œuvre dont l’affiche attend une signature. */
let posterAfterCaption = null;
/** La question posée dans la fiche quand ce n’est pas une signature (voir `openCaption`). */
let captionAsk = null;
/**
 * Ouvre la fiche du cartel. Sans `ask`, elle sert à signer l’œuvre accrochée (titre, nom ou description).
 * Avec `ask`, elle pose une autre question dans les deux mêmes champs — un mur sur mesure y demande le mot à
 * peindre : `ask.labels` (`title`, `text`, `save`, `hint`), `ask.value` (ce qui est déjà écrit) et `ask.save`,
 * qui reçoit le texte passé par le filtre commun. Une question posée ainsi ne signe rien.
 */
function openCaption(exhibit, ask = null) {
  captionFor = exhibit;
  captionAsk = ask;
  posterAfterCaption = null;
  // Un mur de la galerie demande le titre de l’œuvre et le nom de l’artiste ; un cadre libre, titre et description.
  const labels = ask?.labels || exhibit.captionLabels;
  captionForm.querySelector('label[for="rotondeCaptionTitle"]').textContent = labels?.title || t("caption.title");
  captionForm.querySelector('label[for="rotondeCaptionText"]').textContent = labels?.text || t("caption.text");
  captionForm.querySelector('button[type="submit"]').textContent = labels?.save || t("caption.save");
  captionForm.querySelector(".rotonde-caption-actions small").textContent = labels?.hint || t("caption.hint");
  const written = ask ? ask.value || null : exhibit.caption;
  captionTitle.value = written?.title || "";
  captionText.value = written?.text || "";
  captionForm.hidden = false;
  cartel.classList.add("is-captioning");
  if (!mobile) captionTitle.focus();
  // La fiche change la hauteur du cartel : ce qu’on signe ou ce qu’on va peindre se recadre au-dessus.
  reframe();
}
function closeCaption() {
  captionFor = null;
  captionAsk = null;
  captionForm.hidden = true;
  cartel.classList.remove("is-captioning");
}
function saveCaption() {
  const exhibit = captionFor;
  if (!exhibit) return;
  const result = captionOf(captionTitle.value, captionText.value);
  if (result.error) {
    say(result.error === "lien" ? t("filter.link") : t("filter.words"), 7000);
    return;
  }
  // Une autre question que la signature (le mot à peindre sur un mur sur mesure) : la réponse va à qui l’a posée.
  if (captionAsk) {
    const {save} = captionAsk;
    closeCaption();
    save({title: result.title, text: result.text});
    if (focused?.id === exhibit.id) showCartel(exhibit);
    return;
  }
  const wantsPoster = posterAfterCaption === exhibit;
  exhibit.caption = {title: result.title, text: result.text};
  if (typeof exhibit.onCaption === "function") {
    exhibit.onCaption(exhibit.caption);
  } else {
    exhibit.title = result.title || t("free.filledTitle", {n: exhibit.number});
    // Comme sur un cartel de musée : le titre, puis l’artiste — et que l’œuvre ne se voit que sur cet appareil.
    exhibit.artist = (result.text ? t("gallery.signedName", {name: result.text}) + "\n" : "") + t("free.filledText");
    const group = frameGroupOf(exhibit.id);
    if (group) setFreePlate(group, result.title || t("free.plateTry", {n: exhibit.number}));
  }
  overlay.dataset.rotondeCaption = exhibit.id;
  closeCaption();
  if (focused?.id === exhibit.id) showCartel(exhibit);
  say(t(exhibit.onCaption ? "caption.signed" : "caption.saved"));
  if (wantsPoster && exhibit.caption.text) capturePoster(exhibit);
}

/* ---------- Fin de visite : tous les arrêts vus, on propose de partager ou de prendre une place ---------- */
const seenStops = new Set();
let finaleAt = 0;
let finaleDone = false;
on("arrive", exhibit => {
  if (!exhibit?.id) return;
  seenStops.add(exhibit.id);
  if (!finaleDone && tourComplete(seenStops)) {
    finaleDone = true;
    finaleAt = performance.now() + 2600;
  }
});
function tickFinale(now) {
  if (!finaleAt || now < finaleAt || clip || entrance || director || zoom > 1.01) return;
  finaleAt = 0;
  closeSharing();
  finale.hidden = false;
  hud.classList.add("has-finale");
  overlay.dataset.rotondeFinale = "1";
}
function closeFinale() {
  finale.hidden = true;
  hud.classList.remove("has-finale");
}

/** On quitte une œuvre : l’objectif se recentre peu à peu et le regard garde sa direction. */
function releaseLens() {
  settle = Math.abs(lens.x) + Math.abs(lens.y) > 1e-4 ? {k: 0, x: lens.x, y: lens.y} : null;
}

function tickSettle(dt) {
  if (!settle) return;
  const before = settle.k * settle.k * (3 - 2 * settle.k);
  settle.k = Math.min(1, settle.k + dt / 0.5);
  const after = settle.k * settle.k * (3 - 2 * settle.k);
  // La rotation remplace le décentrement pas à pas : la vue ne saute pas.
  view.yaw -= Math.atan(settle.x) * (after - before);
  view.pitch = Math.max(-0.7, Math.min(0.55, view.pitch + Math.atan(settle.y) * (after - before)));
  lens.x = settle.x * (1 - after);
  lens.y = settle.y * (1 - after);
  if (settle.k >= 1) settle = null;
}

/** Retire tout décentrement : pour la vidéo et l’entrée, filmées avec un objectif ordinaire. */
function clearLens() {
  if (camera.view?.enabled) camera.clearViewOffset();
  lensApplied.fov = 0;
}

/** L’atelier du néon : on y écrit, on choisit couleur et style. Il prend la place du cartel du portail. */
let neonOpen = false;
function openNeon() {
  const neon = exhibits.get("neon");
  if (!neon || clip || director) return;
  if (focused?.id !== "neon") travelTo(neon);
  neonOpen = true;
  cartel.hidden = true;
  neonPanel.hidden = false;
  reframe();
}

function resumeWalk() {
  setZoom(1);
  if (travelling) releaseLens();
  travelling = null;
  focused = null;
  neonOpen = false;
  cartel.hidden = true;
  neonPanel.hidden = true;
  gyro.sync = true;
}

/** Part de l’écran que le cartel ou le volet du néon laisse libre, en fractions de l’écran. */
function freeArea() {
  const box = overlay.getBoundingClientRect();
  const W = box.width || innerWidth;
  const H = box.height || innerHeight;
  let left = 0;
  let right = W;
  const top = mobile ? 72 : 64;
  let bottom = H - (mobile ? 74 : 64);
  const panel = [cartel, neonPanel].find(item => !item.hidden);
  const rect = panel?.getBoundingClientRect();
  if (rect && rect.width > 10 && rect.height > 10) {
    if (rect.width > W * 0.7) bottom = Math.min(bottom, rect.top - box.top - 12);
    else if (rect.left - box.left > W / 2) right = rect.left - box.left - 18;
    else left = rect.right - box.left + 18;
  }
  const w = Math.max(0.3 * W, right - left);
  const h = Math.max(0.3 * H, bottom - top);
  return {cx: (left + right) / 2 / W, cy: (top + bottom) / 2 / H, w: w / W, h: h / H};
}

function standPose(exhibit, fov = BASE_FOV, aspect = camera.aspect, area = FULL_AREA) {
  const halfV = fov * Math.PI / 360;
  const halfH = Math.atan(Math.tan(halfV) * Math.max(0.2, aspect));
  let stand = 2.35;
  if (exhibit.kind !== "sculpture" && exhibit.kind !== "plinth") {
    // Le recul s’adapte au format et à la place laissée par le cartel : l’œuvre tient entière,
    // même sur un téléphone tenu droit.
    const byWidth = ((exhibit.w || 1.6) / 2 + 0.42) / (Math.tan(halfH) * area.w);
    const byHeight = ((exhibit.h || 1.4) / 2 + 0.3) / (Math.tan(halfV) * area.h);
    // Une pièce monumentale (un mur sur mesure) se regarde de plus loin : `standMax` le permet.
    stand = Math.min(exhibit.standMax || 6.2, Math.max(fitDistance(exhibit.w || 1.6, fov, aspect), byWidth, byHeight));
    // On reste dans l’axe de l’œuvre : si un socle occupe la place, on s’arrête juste devant
    // plutôt que de se décaler de côté.
    const ux = exhibit.lookX - exhibit.x;
    const uz = exhibit.lookZ - exhibit.z;
    const ul = Math.hypot(ux, uz) || 1;
    while (stand > 2.3 && !insideWalkable(exhibit.x + ux / ul * stand, exhibit.z + uz / ul * stand)) stand -= 0.08;
  }
  const pose = approachPose({
    x: exhibit.x,
    z: exhibit.z,
    y: exhibit.y,
    lookX: exhibit.lookX,
    lookZ: exhibit.lookZ,
    stand,
    pitch: 0.02
  });
  // La caméra reste à l’horizontale, face à l’œuvre. C’est l’objectif qui se décentre, comme en photo
  // d’architecture : l’œuvre vient au milieu de la zone libre, à côté du cartel, sans se déformer.
  const dist = Math.hypot(pose.x - exhibit.x, pose.z - exhibit.z) || 1;
  const rise = ((exhibit.y ?? 1.7) - ROTONDE.eye) / dist;
  pose.pitch = 0;
  pose.centre = {x: 0, y: rise};
  pose.lens = frameLens(rise, Math.tan(halfH), Math.tan(halfV), area);
  return pose;
}

/** Glisse jusqu’à une pose par le plus court chemin angulaire : jamais plus d’un demi-tour. */
function glideTo(pose) {
  let yaw = pose.yaw;
  while (yaw - view.yaw > Math.PI) yaw -= Math.PI * 2;
  while (yaw - view.yaw < -Math.PI) yaw += Math.PI * 2;
  pose.yaw = yaw;
  settle = null;
  travelling = {t: 0, from: {...view, lens: {...lens}}, to: pose, detour: portalDetour(view, pose)};
  walkTarget = null;
}

/**
 * Un trajet en ligne droite qui couperait l’emmarchement d’un portail le contourne : on ne traverse pas la pierre.
 * Renvoie l’écart à ajouter au milieu du trajet (nul aux deux bouts), ou rien si la voie est libre.
 */
function portalDetour(from, to) {
  const room = roomAt(from.x, from.z);
  if (room !== roomAt(to.x, to.z)) return null;
  const centre = room === "galerie" ? GALLERY.portal : {x: 0, z: 0};
  const keep = ROTONDE.benchRadius + 0.62;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.5) return null;
  // Point du trajet le plus proche du centre du portail.
  const along = ((centre.x - from.x) * dx + (centre.z - from.z) * dz) / (length * length);
  if (along <= 0.02 || along >= 0.98) return null;
  const px = from.x + dx * along - centre.x;
  const pz = from.z + dz * along - centre.z;
  const gap = Math.hypot(px, pz);
  if (gap >= keep) return null;
  // On s’écarte du côté où l’on passait déjà ; pile dans l’axe, on prend à droite.
  let nx = dz / length;
  let nz = -dx / length;
  if (gap > 1e-4 && px * nx + pz * nz < 0) {
    nx = -nx;
    nz = -nz;
  }
  const amount = (keep - gap) / Math.max(0.4, Math.sin(Math.PI * along));
  return {x: nx * amount, z: nz * amount};
}

/**
 * Le cartel a changé de taille : l’œuvre devant soi se recadre dans la place qui reste. Un recadrage peut en
 * interrompre un autre (on déplie puis on replie aussitôt) : sans cela, la vue restait reculée. Il n’interrompt
 * jamais le trajet vers une œuvre.
 */
function reframe() {
  if (!focused || clip || zoom > 1.01 || !travelling || (!travelling.done && !travelling.reframe)) return;
  const pose = standPose(focused, BASE_FOV, camera.aspect, freeArea());
  // Déjà au bon endroit (ou en route vers lui) : on ne repart pas.
  const to = travelling.to;
  if (to && Math.hypot(pose.x - to.x, pose.z - to.z) < 0.02 && Math.abs(pose.pitch - to.pitch) < 0.004 && Math.abs((pose.lens?.y || 0) - (to.lens?.y || 0)) < 0.004) return;
  glideTo(pose);
  travelling.reframe = true;
}

function travelTo(exhibit) {
  if (!exhibit || clip) return;
  if (entrance) finishEntrance();
  intro = null;
  setZoom(1);
  focused = exhibit;
  lastStop = exhibit.id;
  showCartel(exhibit);
  // Devant le portail, le cartel d’abord : l’atelier du néon s’ouvre à la demande.
  neonOpen = false;
  neonPanel.hidden = true;
  togglePopover(null);
  // L’œuvre est dans l’autre salle (lien direct, plan) : on y arrive d’abord, dans un voile de lumière.
  const there = roomAt(exhibit.x, exhibit.z);
  if (there !== roomAt(view.x, view.z)) enterRoom(there);
  glideTo(standPose(exhibit, BASE_FOV, camera.aspect, freeArea()));
  coachEvent("work");
  emit("travel", exhibit);
}

/**
 * Pose d’arrivée dans une salle : devant son portail, dos à lui. Dans la galerie, le regard se lève vers les
 * murs monumentaux ; sur un téléphone tenu droit, dont le champ est étroit, on arrive de trois quarts, face au
 * premier grand mur — dans l’axe, la nef n’y serait qu’une bande étroite entre le sol et la voûte.
 */
function arrivalPose(room) {
  const front = room === "galerie" ? galleryFront() : ringFront();
  const centre = room === "galerie" ? GALLERY.portal : {x: 0, z: 0};
  const yaw = Math.atan2(-front.x, -front.z);
  if (room !== "galerie") return {x: centre.x + front.x * 3.4, z: centre.z + front.z * 3.4, yaw, pitch: 0.02};
  if (!mobile || camera.aspect > 0.9) return {x: centre.x + front.x * 3.4, z: centre.z + front.z * 3.4, yaw, pitch: 0.08};
  // À droite de l’axe (pour qui entre), tourné vers le mur de gauche.
  const side = {x: -front.z, z: front.x};
  return {x: centre.x + front.x * 3 + side.x * 2.2, z: centre.z + front.z * 3 + side.z * 2.2, yaw: yaw + 0.7, pitch: 0.14};
}

/** Passe d’une salle à l’autre sans trajet : la vue se pose devant le portail de la salle d’arrivée. */
function enterRoom(room, veil = true) {
  const pose = arrivalPose(room);
  Object.assign(view, pose, {lift: 0});
  lens.x = 0;
  lens.y = 0;
  settle = null;
  travelling = null;
  walkTarget = null;
  gyro.sync = true;
  if (veil) {
    finalPass.uniforms.flash.value = 1;
    flashOut = {from: 0};
  }
  noteRoom();
}

let roomNow = "rotonde";
function noteRoom() {
  const room = roomAt(view.x, view.z);
  if (room === roomNow) return;
  roomNow = room;
  // La première image d’une salle prépare ses matières : cette pause ne doit pas faire baisser la qualité.
  readyAt = performance.now();
  qualityWindows.length = 0;
  qualityWindow = null;
  overlay.dataset.rotondeSalle = room;
  // Le titre en haut de l’écran dit où l’on est.
  roomName.textContent = room === "galerie" ? t("title.gallery") : t("title.name");
  // Les flèches du bas mènent d’œuvre en œuvre dans la Rotonde, de mur en mur dans la galerie.
  tourNext.querySelector("span").textContent = room === "galerie" ? t("tour.nextWall") : t("tour.next");
  tourPrev.setAttribute("aria-label", room === "galerie" ? t("tour.prevWall") : t("tour.prev"));
  emit("room", room);
}

function tourGo(direction) {
  const id = tourStep(focused?.id ?? lastStop, direction, roomAt(view.x, view.z));
  const exhibit = exhibits.get(id);
  if (exhibit) travelTo(exhibit);
}

/* ---------- Visite guidée automatique ---------- */
function setAuto(next, quiet = false) {
  if (auto.on === next) return;
  auto.on = next;
  auto.next = 0;
  autoButton.setAttribute("aria-pressed", next ? "true" : "false");
  overlay.classList.toggle("is-auto", next);
  if (!quiet) say(t(next ? "tour.autoOn" : "tour.autoOff"), next ? 6000 : 2600);
  if (next) coachEvent("work");
}

function tickAuto(now) {
  if (!auto.on || clip || entrance || intro) return;
  if (travelling && !travelling.done) {
    auto.next = 0;
    return;
  }
  if (!auto.next) auto.next = now + (focused ? (focused.kind === "neon" ? 6400 : 5200) : 500);
  else if (now >= auto.next) {
    auto.next = 0;
    tourGo(1);
  }
}

/* ---------- Zoom sur une œuvre : interface masquée, on explore l’image ---------- */
function setZoom(next) {
  const allowed = focused && travelling?.done && !clip && !auto.on;
  zoom = allowed ? clampZoom(next) : 1;
  if (zoom <= 1.01) {
    zoom = 1;
    zoomDrag.x = 0;
    zoomDrag.y = 0;
  }
  aimZoom();
  const active = zoom > 1.01;
  if (active && overlay.dataset.rotondeZoomHint !== "1") {
    overlay.dataset.rotondeZoomHint = "1";
    say(t(mobile ? "zoom.hint" : "zoom.hintDesk"), 4200);
  }
  overlay.classList.toggle("is-contemplating", active);
  zoomExit.hidden = !active;
}

/**
 * Cadre en zoom : on part du centre de l’œuvre, on y ajoute le glissement du doigt,
 * et l’on reste dans l’image de départ. Tout se fait en décentrant l’objectif : l’image glisse, sans se déformer.
 */
function aimZoom() {
  if (zoom <= 1.01 || !travelling?.done) {
    zoomShift.x = 0;
    zoomShift.y = 0;
    return;
  }
  const limit = zoomShiftLimit(BASE_FOV, camera.aspect, zoom);
  const centre = travelling.to.centre || lens;
  const x = Math.max(lens.x - limit.x, Math.min(lens.x + limit.x, centre.x + zoomDrag.x));
  const y = Math.max(lens.y - limit.y, Math.min(lens.y + limit.y, centre.y + zoomDrag.y));
  // Un glissement arrêté par le bord ne s’accumule pas.
  zoomDrag.x = x - centre.x;
  zoomDrag.y = y - centre.y;
  zoomShift.x = x - lens.x;
  zoomShift.y = y - lens.y;
}

function panZoom(dx, dy) {
  // L’image suit le doigt : un pixel vaut la même part du champ dans les deux sens.
  const perPixel = Math.tan(BASE_FOV * Math.PI / 360) / zoom / ((canvas.clientHeight || innerHeight) / 2);
  zoomDrag.x -= dx * perPixel;
  zoomDrag.y += dy * perPixel;
  aimZoom();
}

function applyCamera() {
  camera.position.set(view.x, ROTONDE.eye + view.lift, view.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = view.yaw;
  camera.rotation.x = view.pitch;
  camera.rotation.z = 0;
  const fov = fovOverride ?? zoomFov(BASE_FOV, zoomShown);
  const sx = lens.x + shiftShown.x;
  const sy = lens.y + shiftShown.y;
  if (Math.abs(lensApplied.fov - fov) < 0.005 && Math.abs(lensApplied.x - sx) < 1e-5 && Math.abs(lensApplied.y - sy) < 1e-5 && lensApplied.aspect === camera.aspect) return;
  Object.assign(lensApplied, {fov, x: sx, y: sy, aspect: camera.aspect});
  camera.fov = fov;
  if (Math.abs(sx) > 1e-5 || Math.abs(sy) > 1e-5) {
    // Fenêtre décalée dans l’image : même champ, autre centre.
    const span = 2 * Math.tan(fov * Math.PI / 360);
    camera.setViewOffset(camera.aspect, 1, sx / span, -sy / span, camera.aspect, 1);
  } else if (camera.view?.enabled) camera.clearViewOffset();
  else camera.updateProjectionMatrix();
}

/* ---------- Regard au gyroscope ---------- */
function onOrientation(event) {
  if (event.alpha === null || event.beta === null || event.gamma === null) return;
  const rad = Math.PI / 180;
  const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * rad;
  gyro.pose = devicePose(event.alpha * rad, event.beta * rad, event.gamma * rad, angle);
}

async function setGyro(next) {
  if (next === gyro.on) return;
  if (!next) {
    gyro.on = false;
    removeEventListener("deviceorientation", onOrientation);
    gyroButton.setAttribute("aria-pressed", "false");
    say(t("gyro.off"), 2600);
    return;
  }
  if (typeof DeviceOrientationEvent === "undefined") {
    say(t("gyro.missing"));
    return;
  }
  try {
    // iPhone : l’autorisation se demande sur un geste du visiteur.
    if (typeof DeviceOrientationEvent.requestPermission === "function" && (await DeviceOrientationEvent.requestPermission()) !== "granted") {
      say(t("gyro.refused"));
      return;
    }
  } catch {
    say(t("gyro.refused"));
    return;
  }
  gyro.on = true;
  gyro.pose = null;
  gyro.sync = true;
  addEventListener("deviceorientation", onOrientation);
  gyroButton.setAttribute("aria-pressed", "true");
  say(t("gyro.on"));
}

function tickGyro() {
  if (!gyro.on || !gyro.pose) return;
  if (gyro.sync) {
    gyro.yaw0 = view.yaw - gyro.pose.yaw;
    gyro.pitch0 = view.pitch - gyro.pose.pitch;
    gyro.sync = false;
    return;
  }
  let diff = gyro.pose.yaw + gyro.yaw0 - view.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  view.yaw += diff * 0.35;
  const pitch = gyro.pose.pitch + gyro.pitch0;
  view.pitch = Math.max(-0.7, Math.min(0.55, view.pitch + (pitch - view.pitch) * 0.35));
}

/* ---------- Apprentissage en trois gestes ---------- */
const coach = {active: false, done: [], shown: "", endAt: 0};
function renderCoach() {
  const step = coachCurrent(coach.done);
  const key = step ? `coach.${step}${mobile ? "" : "Desk"}` : "coach.done";
  if (coach.shown === key) return;
  coach.shown = key;
  coachBox.dataset.step = step || "done";
  coachBox.querySelector("p").textContent = t(key);
  coachBox.querySelector(".rotonde-coach-step").textContent = step ? t("coach.step", {n: coach.done.length + 1}) : "";
}
function endCoach() {
  coach.active = false;
  coachBox.hidden = true;
  writeStore(localStorage, COACH_KEY, "1");
}
function coachEvent(gesture) {
  if (!coach.active || coach.endAt) return;
  coach.done = coachAdvance(coach.done, gesture);
  renderCoach();
  if (!coachCurrent(coach.done)) coach.endAt = performance.now() + 2600;
}
function tickCoach(now) {
  if (!coach.active) return;
  if (coach.endAt && now >= coach.endAt) {
    endCoach();
    return;
  }
  // Le guide s’efface pendant l’entrée, une vidéo, un zoom ou un arrêt devant une œuvre.
  const free = !entrance && !intro && !clip && sharePanel.hidden && zoom <= 1.01 && (!focused || coach.endAt);
  coachBox.hidden = !free;
}

/* ---------- Plan de la salle : on y lit sa position, on y touche une œuvre pour y aller ---------- */
const MAP_RANGE = 10.2;
let mapInk = null;
/** Cadrage du plan selon la salle : centre du plan dans la salle, et pixels par mètre dans chaque sens. */
function mapFrame(size) {
  const c = size / 2;
  if (roomAt(view.x, view.z) !== "galerie") return {room: "rotonde", c, cx: 0, cz: 0, ux: c / MAP_RANGE, uz: c / MAP_RANGE};
  // La galerie est une longue nef : elle tient debout dans le plan, élargie pour rester lisible.
  const half = (GALLERY.nearZ - GALLERY.farZ) / 2;
  const uz = c / (half + 2.5);
  return {room: "galerie", c, cx: 0, cz: (GALLERY.nearZ + GALLERY.farZ) / 2, ux: uz * 2.4, uz};
}
function drawMap() {
  if (mapCanvas.hidden) return;
  if (!mapInk) {
    const css = getComputedStyle(hud);
    mapInk = {ink: css.getPropertyValue("--rh-ink").trim() || "#2a2118", brass: css.getPropertyValue("--rh-brass").trim() || "#9a7630"};
  }
  const ctx = mapCanvas.getContext("2d");
  const s = mapCanvas.width;
  const frame = mapFrame(s);
  const {c, room} = frame;
  const u = frame.uz;
  const sx = x => c + (x - frame.cx) * frame.ux;
  const sy = z => c + (z - frame.cz) * frame.uz;
  ctx.clearRect(0, 0, s, s);
  ctx.lineJoin = "round";
  ctx.strokeStyle = mapInk.brass;
  ctx.lineWidth = 3;
  if (room === "galerie") {
    ctx.strokeRect(sx(-GALLERY.halfWidth), sy(GALLERY.farZ), sx(GALLERY.halfWidth) - sx(-GALLERY.halfWidth), sy(GALLERY.nearZ) - sy(GALLERY.farZ));
  } else {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = i * Math.PI / 4;
      ctx.lineTo(c + Math.sin(a) * ROTONDE.radius * u, c + Math.cos(a) * ROTONDE.radius * u);
    }
    ctx.stroke();
  }
  // Le portail, au centre de la Rotonde ou au seuil de la galerie.
  const portal = room === "galerie" ? GALLERY.portal : {x: 0, z: 0};
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx(portal.x), sy(portal.z), RING.outer * u, 0, Math.PI * 2);
  ctx.stroke();
  if (room !== "galerie") {
    ctx.fillStyle = mapInk.brass;
    for (const column of columnPositions()) {
      ctx.beginPath();
      ctx.arc(c + column.x * u, c + column.z * u, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const exhibit of exhibits.values()) {
    if (roomAt(exhibit.x, exhibit.z) !== room) continue;
    const x = sx(exhibit.x);
    const y = sy(exhibit.z);
    const here = focused?.id === exhibit.id;
    ctx.beginPath();
    ctx.arc(x, y, here ? 9 : (room === "galerie" ? 4.6 : 6.5), 0, Math.PI * 2);
    if (exhibit.kind === "free" || exhibit.kind === "plinth" || exhibit.kind === "wall") {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = mapInk.brass;
      ctx.stroke();
      if (exhibit.filled) {
        ctx.fillStyle = mapInk.brass;
        ctx.fill();
      }
    } else {
      ctx.fillStyle = exhibit.kind === "neon" || exhibit.kind === "portal" ? "#e8589c" : mapInk.brass;
      ctx.fill();
    }
    if (here) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = mapInk.ink;
      ctx.stroke();
    }
  }
  // Le visiteur : une pointe tournée vers son regard.
  const vx = sx(view.x);
  const vy = sy(view.z);
  const fx = -Math.sin(view.yaw);
  const fy = -Math.cos(view.yaw);
  ctx.fillStyle = mapInk.ink;
  ctx.beginPath();
  ctx.moveTo(vx + fx * 13, vy + fy * 13);
  ctx.lineTo(vx - fx * 7 - fy * 7, vy - fy * 7 + fx * 7);
  ctx.lineTo(vx - fx * 7 + fy * 7, vy - fy * 7 - fx * 7);
  ctx.closePath();
  ctx.fill();
}

mapCanvas.addEventListener("click", event => {
  const rect = mapCanvas.getBoundingClientRect();
  const frame = mapFrame(mapCanvas.width);
  const x = frame.cx + ((event.clientX - rect.left) / rect.width * 2 - 1) * frame.c / frame.ux;
  const z = frame.cz + ((event.clientY - rect.top) / rect.height * 2 - 1) * frame.c / frame.uz;
  let best = null;
  let bestDist = frame.room === "galerie" ? 2.6 : 1.35;
  for (const exhibit of exhibits.values()) {
    if (roomAt(exhibit.x, exhibit.z) !== frame.room) continue;
    // Dans la galerie le plan est élargi : la distance se mesure telle qu’on la voit.
    const dist = Math.hypot((exhibit.x - x) * frame.ux / frame.uz, exhibit.z - z);
    if (dist < bestDist) {
      best = exhibit;
      bestDist = dist;
    }
  }
  setAuto(false, true);
  if (best) {
    travelTo(best);
    return;
  }
  const spot = clampToWalkable(x, z);
  if (Math.hypot(spot.x - x, spot.z - z) > 1.2 || !insideWalkable(spot.x, spot.z)) return;
  if (entrance) finishEntrance();
  resumeWalk();
  walkTarget = spot;
});

/* ---------- Partage : lien, photo verticale, vidéo verticale, carte de score ---------- */
function shareLink(url, title, copied) {
  const done = () => say(copied);
  const manual = () => say(t("link.manual", {url}), 12000);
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
    world.mirror.visible = !light && !entrance;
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
  emit("quality", tier);
  if (!clip) resize();
}

function tickQuality(now, gapMs) {
  if (!qualityChoice.auto || clip || entrance || document.hidden) {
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
      ctx.fillText(`${String(title || t("title.name")).slice(0, 34)} · gbostudio.fr`, 512, 196);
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

function openShare({blob, kind, name, title, url, note}) {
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
    image.alt = t("share.alt", {title});
    image.src = objectUrl;
    shareMedia.append(image);
  }
  sharePanel.querySelector("p").textContent = note || t(kind === "video" ? "share.video" : "share.photo");
  shareDownload.href = objectUrl;
  shareDownload.download = name;
  let canNative = false;
  try {
    canNative = Boolean(file && navigator.canShare?.({files: [file]}));
  } catch {
    canNative = false;
  }
  shareNative.hidden = !canNative;
  // Dans le navigateur interne d’une appli (TikTok, Instagram…), « Télécharger » peut échouer sans rien dire :
  // on le remplace par une consigne claire et par le lien du musée, à rouvrir dans le vrai navigateur.
  const host = canNative ? "" : inAppBrowser(navigator.userAgent);
  shareDownload.hidden = Boolean(host);
  shareCopy.hidden = !host;
  if (host) sharePanel.querySelector("p").textContent = t(kind === "video" ? "share.inAppVideo" : "share.inAppPhoto", {app: host === "appli" ? t("share.thisApp") : host});
  overlay.dataset.rotondeSecours = host;
  cartel.hidden = true;
  neonPanel.hidden = true;
  togglePopover(null);
  sharePanel.hidden = false;
  overlay.dataset.rotondeShare = kind;
}

/**
 * Rend une image au format vertical et renvoie le canevas, sans signature : un point de vue
 * imposé s’il est donné, sinon l’œuvre devant soi, sinon la vue courante.
 */
function renderPortrait(hero = null) {
  // Les repères de l’interface dessinés dans la scène (cadre choisi…) s’effacent le temps de la prise.
  emit("capture");
  setZoom(1);
  zoomShown = 1;
  shiftShown.x = 0;
  shiftShown.y = 0;
  fovOverride = 62;
  // Devant une œuvre, la photo la recadre pour le format vertical ; la vue revient ensuite.
  const keep = {...view};
  const keepLens = {...lens};
  if (hero) {
    Object.assign(view, hero);
    lens.x = 0;
    lens.y = 0;
  } else if (focused && travelling?.done) {
    const pose = standPose(focused, 62, PHOTO_SIZE.width / PHOTO_SIZE.height);
    Object.assign(view, {x: pose.x, z: pose.z, yaw: pose.yaw, pitch: pose.pitch});
    Object.assign(lens, pose.lens);
  }
  setRenderSize(PHOTO_SIZE.width, PHOTO_SIZE.height, 1);
  applyCamera();
  finalPass.uniforms.focus.value = 0;
  const flash = finalPass.uniforms.flash.value;
  finalPass.uniforms.flash.value = 0;
  composer.render();
  const out = document.createElement("canvas");
  out.width = PHOTO_SIZE.width;
  out.height = PHOTO_SIZE.height;
  out.getContext("2d").drawImage(canvas, 0, 0, out.width, out.height);
  finalPass.uniforms.flash.value = flash;
  Object.assign(view, keep);
  Object.assign(lens, keepLens);
  fovOverride = null;
  resize();
  applyCamera();
  composer.render();
  return out;
}

/** Texte de l’affiche : bandeau du haut (« à l’essai au musée », nom), bandeau du bas (titre, musée, adresse). */
function posterText(ctx, w, h, {name, title, kicker = t("poster.preview"), foot = t("poster.free")}) {
  const spaced = value => {
    try {
      ctx.letterSpacing = value;
    } catch {
      /* Interlettrage absent : l’affiche reste lisible. */
    }
  };
  const fit = (text, weight, family, size, max) => {
    let px = size;
    do {
      ctx.font = `${weight} ${Math.round(px)}px ${family}`;
      px *= 0.94;
    } while (ctx.measureText(text).width > max && px > size * 0.4);
  };
  const serif = '"Cormorant Garamond", Georgia, serif';
  const sans = 'Inter, "Helvetica Neue", sans-serif';
  const top = ctx.createLinearGradient(0, 0, 0, h * 0.3);
  top.addColorStop(0, "rgba(12,10,8,0.9)");
  top.addColorStop(0.62, "rgba(12,10,8,0.55)");
  top.addColorStop(1, "rgba(12,10,8,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * 0.3);
  const bottom = ctx.createLinearGradient(0, h * 0.7, 0, h);
  bottom.addColorStop(0, "rgba(12,10,8,0)");
  bottom.addColorStop(0.45, "rgba(12,10,8,0.6)");
  bottom.addColorStop(1, "rgba(12,10,8,0.92)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, h * 0.7, w, h * 0.3);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e3c27a";
  spaced(`${Math.round(w * 0.014)}px`);
  ctx.font = `500 ${Math.round(w * 0.034)}px ${sans}`;
  ctx.fillText(kicker.toUpperCase(), w / 2, h * 0.075);
  spaced("0px");
  ctx.fillStyle = "#fbf6ec";
  fit(name, 600, serif, w * 0.12, w * 0.86);
  ctx.fillText(name, w / 2, h * 0.145);
  if (title) {
    ctx.fillStyle = "#f4efe6";
    fit(`« ${title} »`, "italic 500", serif, w * 0.058, w * 0.86);
    ctx.fillText(`« ${title} »`, w / 2, h * 0.868);
  }
  ctx.fillStyle = "#e3c27a";
  spaced(`${Math.round(w * 0.01)}px`);
  ctx.font = `500 ${Math.round(w * 0.044)}px ${serif}`;
  ctx.fillText("THE UNREAL MUSEUM", w / 2, h * 0.922);
  spaced("0px");
  ctx.fillStyle = "rgba(244,239,230,0.86)";
  ctx.font = `400 ${Math.round(w * 0.027)}px ${sans}`;
  ctx.fillText(`gbostudio.fr/the-unreal-museum · ${foot}`, w / 2, h * 0.957);
}

/**
 * Affiche d’avant-première : la photo de l’œuvre dans son cadre, le nom de l’artiste et le titre.
 * Faite pour être publiée. Elle ne prétend pas que l’œuvre est déjà visible de tous : c’est un avant-goût.
 */
/**
 * L’image que le visiteur essaie sur un arrêt — et, pour un mur entier, la composition qui la porte.
 * Un module annexe la fournit par `exhibit.posterImage()` ; un cadre libre de la Rotonde la tient dans son cadre.
 */
function posterSource(exhibit) {
  if (typeof exhibit.posterImage === "function") return exhibit.posterImage();
  if (exhibit.kind !== "free" || !exhibit.filled) return null;
  const image = frameGroupOf(exhibit.id)?.userData.art?.material.map?.image;
  return image ? {image} : null;
}

/**
 * L’affiche d’une œuvre essayée, composée en deux dimensions sur la cimaise du musée : l’image nette, son cadre
 * doré, l’applique allumée, la plaque. Rien si l’image n’est pas lisible (on photographie alors la salle).
 */
function composePoster(exhibit, words) {
  const source = posterSource(exhibit);
  if (!source || !imageSize(source.image)) return null;
  const out = document.createElement("canvas");
  out.width = POSTER_SIZE.width;
  out.height = POSTER_SIZE.height;
  drawTrialPoster(out.getContext("2d"), out.width, out.height, {
    image: source.image,
    composition: source.composition,
    name: words?.name || exhibit.caption?.text || "",
    plate: words?.plate ?? (exhibit.caption?.title || ""),
    kicker: words?.kicker || t("poster.preview"),
    address: printedAddress(location.href),
    foot: words?.foot || t("poster.free")
  });
  // Le code à scanner : le lien du mur peint s’il tient dans un code, sinon celui de cette place du musée.
  stampPosterQr(out.getContext("2d"), out.width, out.height, words?.link, workLink(exhibit.id, location.href));
  return out;
}

async function capturePoster(exhibit) {
  if (clip || !exhibit) return null;
  // Une œuvre qui apporte ses propres mots (un tableau de prénom, un mur peint à des mots) n’a pas à être signée.
  const words = (typeof exhibit.poster === "function" ? exhibit.poster() : exhibit.poster) || null;
  if (!words && !exhibit.caption?.text) {
    // Pas encore signée : on demande le nom, puis l’affiche se fait toute seule.
    say(t("poster.sign"), 6000);
    openCaption(exhibit);
    posterAfterCaption = exhibit;
    return null;
  }
  // Une œuvre peut composer elle-même son affiche (le tableau de prénom la dessine en deux dimensions).
  // L’image du visiteur aussi se compose en deux dimensions ; faute d’image lisible, on photographie la salle.
  const composed = typeof words?.compose === "function" ? words.compose() : composePoster(exhibit, words);
  const hero = typeof exhibit.posterView === "function" ? exhibit.posterView() : null;
  const out = composed || renderPortrait(hero);
  if (!composed) posterText(out.getContext("2d"), out.width, out.height, words || {name: exhibit.caption.text, title: exhibit.caption.title || ""});
  const blob = await new Promise(resolve => out.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) {
    say(t("photo.failed"));
    return null;
  }
  overlay.dataset.rotondeAffiche = exhibit.id;
  // Le fichier porte le nom de ce qu’il montre (« affiche-tom-lea.jpg »), comme celui d’un tableau de prénom.
  const shownName = words?.name || exhibit.caption.title || "";
  openShare({blob, kind: "image", name: shownName ? `affiche-${nameFileSlug(shownName).slice(0, 40)}.jpg` : "affiche-the-unreal-museum.jpg", title: shownName || t("title.name"), url: words?.url || workLink(exhibit.id, location.href), note: words?.note || t("poster.note")});
  return {width: out.width, height: out.height, size: blob.size};
}

async function capturePhoto() {
  if (clip) return null;
  if (entrance) finishEntrance();
  const subject = focused;
  const out = renderPortrait();
  signatureText(out.getContext("2d"), out.width, out.height, subject?.title || "");
  const blob = await new Promise(resolve => out.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) {
    say(t("photo.failed"));
    return null;
  }
  const id = subject?.id || "rotonde";
  openShare({blob, kind: "image", name: `the-unreal-museum-${id}.jpg`, title: subject?.title || t("title.name"), url: workLink(id, location.href)});
  return {width: out.width, height: out.height, size: blob.size};
}

/** Carte de score de la chasse : la salle en fond, le temps en grand. */
async function shareScore() {
  if (clip || !hunt.finishedMs) return null;
  // Toujours la même vue de la salle, depuis l’entrée, le regard levé vers la voûte.
  const out = renderPortrait({x: start.x, z: start.z, yaw: start.yaw, pitch: 0.2});
  const ctx = out.getContext("2d");
  const w = out.width;
  const h = out.height;
  const veilTop = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  veilTop.addColorStop(0, "rgba(14,12,10,0.74)");
  veilTop.addColorStop(1, "rgba(14,12,10,0)");
  ctx.fillStyle = veilTop;
  ctx.fillRect(0, 0, w, h * 0.62);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e3c27a";
  ctx.font = `500 ${Math.round(w * 0.036)}px Inter, "Helvetica Neue", sans-serif`;
  try {
    ctx.letterSpacing = `${Math.round(w * 0.012)}px`;
  } catch {
    /* Interlettrage absent : la carte reste lisible. */
  }
  ctx.fillText(t("hunt.card").toUpperCase(), w / 2, h * 0.115);
  try {
    ctx.letterSpacing = "0px";
  } catch {
    /* idem */
  }
  ctx.fillStyle = "#fbf6ec";
  ctx.font = `500 ${Math.round(w * 0.24)}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(formatChrono(hunt.finishedMs), w / 2, h * 0.265);
  ctx.fillStyle = "rgba(251,246,236,0.86)";
  ctx.font = `400 ${Math.round(w * 0.034)}px Inter, "Helvetica Neue", sans-serif`;
  const when = new Date().toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", {day: "numeric", month: "long", year: "numeric"});
  ctx.fillText(`${t("hunt.cardLine", {time: formatChrono(hunt.finishedMs)})} · ${when}`, w / 2, h * 0.312);
  signatureText(ctx, w, h, "");
  const blob = await new Promise(resolve => out.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) {
    say(t("photo.failed"));
    return null;
  }
  const url = new URL(workLink("", location.href));
  openShare({blob, kind: "image", name: `the-unreal-museum-defi-${hunt.day}.jpg`, title: t("hunt.cardLine", {time: formatChrono(hunt.finishedMs)}), url: url.toString(), note: t("share.score")});
  return {size: blob.size};
}

/* ---------- Accrochage : l’image se pose dans le cadre, sous une pluie d’or ---------- */
function frameGroupOf(id) {
  return clickables.find(item => item.userData.exhibit?.id === id) || null;
}

/** Poussière d’or qui tombe devant un cadre ou un socle. Renvoie de quoi l’animer et la retirer. */
function goldDust(parent, width, height, depth = 0.16, spread = 0.14) {
  const count = mobile ? 90 : 150;
  const origin = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const fromTop = i % 5 !== 0;
    origin[i * 3] = (Math.random() - 0.5) * (width + 0.2);
    origin[i * 3 + 1] = fromTop ? height / 2 + Math.random() * 0.3 : (Math.random() - 0.5) * height;
    origin[i * 3 + 2] = depth + Math.random() * spread;
    seeds[i * 4] = (Math.random() - 0.5) * 0.3;
    seeds[i * 4 + 1] = -(0.25 + Math.random() * 0.7);
    seeds[i * 4 + 2] = Math.random() * 0.7;
    seeds[i * 4 + 3] = 1.1 + Math.random() * 1.2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(origin.slice(), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({map: softGlowMap(), size: 0.06, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  points.frustumCulled = false;
  parent.add(points);
  return {
    update(seconds) {
      const pos = geometry.attributes.position;
      const col = geometry.attributes.color;
      for (let i = 0; i < count; i++) {
        const age = seconds - seeds[i * 4 + 2];
        const life = seeds[i * 4 + 3];
        if (age <= 0 || age >= life) {
          col.setXYZ(i, 0, 0, 0);
          continue;
        }
        const glow = Math.pow(Math.sin(Math.PI * age / life), 0.7);
        pos.setXYZ(i, origin[i * 3] + seeds[i * 4] * age + Math.sin(age * 5 + i) * 0.015, origin[i * 3 + 1] + seeds[i * 4 + 1] * age - 0.3 * age * age, origin[i * 3 + 2]);
        col.setXYZ(i, glow, glow * 0.78, glow * 0.36);
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
    },
    remove() {
      parent.remove(points);
      geometry.dispose();
      points.material.dispose();
    }
  };
}

function settleHang() {
  if (!hang) return;
  const item = hang;
  hang = null;
  item.dust?.remove();
  item.art.material.opacity = 1;
  item.art.scale.set(item.base.x, item.base.y, 1);
  if (item.halo) item.halo.mesh.visible = false;
}

/**
 * Pose une image dans un cadre libre de la Rotonde : le cadre prend ses proportions (portrait, paysage ou
 * carré). `margin` : lin laissé autour de l’image — aucun pour un tableau, qui remplit son cadre.
 * `title`, `text`, `plate` : ce que disent le cartel et la plaque. Renvoie l’arrêt du cadre, ou rien.
 */
function hangInFree(target, texture, {margin = FREE_MAT, title, text, plate, opaque = false} = {}) {
  const group = frameGroupOf(target);
  const origin = FREE_FRAMES.find(item => item.id === target);
  if (!group?.userData.art || !origin) return null;
  settleHang();
  const art = group.userData.art;
  const previous = art.material;
  const kept = nightGlow.findIndex(item => item.material === previous);
  if (kept >= 0) nightGlow.splice(kept, 1);
  previous.map?.dispose?.();
  previous.dispose();
  // Même matériau non éclairé que les œuvres : l’image reste lisible de jour comme de nuit.
  art.material = new THREE.MeshBasicMaterial({map: texture, toneMapped: true, side: THREE.DoubleSide, transparent: true, opacity: opaque ? 1 : 0});
  // L’image accrochée, son applique s’allume.
  for (const part of ["mat", "art", "pane", "slit"]) group.userData.parts[part].visible = true;
  const fit = frameFit(texture.image?.width, texture.image?.height, {w: origin.w - margin, h: origin.h - margin});
  resizeFrame(group, fit.w + margin, fit.h + margin, margin);
  group.userData.artScale = {x: 1, y: 1};
  const exhibit = group.userData.exhibit;
  exhibit.filled = true;
  // Nouvelle image : le titre et la description précédents ne la concernent plus.
  exhibit.caption = null;
  exhibit.title = title || t("free.filledTitle", {n: exhibit.number});
  exhibit.artist = text || t("free.filledText");
  // Sa propre image : la place n’est plus « libre », le cartel dit que son œuvre y est à l’essai.
  if (!title) exhibit.kindLabel = t("kind.own");
  setFreePlate(group, plate || t("free.plateTry", {n: exhibit.number}));
  if (focused?.id === target) {
    showCartel(exhibit);
    reframe();
  }
  overlay.dataset.rotondeFilled = target;
  emit("fill", {id: target, own: !title});
  return exhibit;
}

function startHang(id) {
  const group = frameGroupOf(id);
  const exhibit = group?.userData.exhibit;
  if (!group || !exhibit?.filled) return false;
  settleHang();
  const art = group.userData.art;
  const base = group.userData.artScale || {x: 1, y: 1};
  const halo = freeHalos.find(item => item.id === id) || null;
  hang = {id, art, base, halo, dust: null, started: performance.now()};
  if (reducedMotion) {
    settleHang();
    return true;
  }
  const frame = group.userData.frame;
  hang.dust = goldDust(group, frame.w, frame.h);
  if (halo) halo.mesh.visible = true;
  art.material.opacity = 0;
  emit("hang", exhibit);
  return true;
}

/**
 * L’image vient d’être choisie pour un cadre que le visiteur n’a pas sous les yeux (la porte de la carte
 * d’arrivée, le menu) : on le mène au cadre, son cartel s’ouvre, et l’accrochage se joue à l’arrivée.
 */
let pendingHang = "";
let pendingHangUntil = 0;
function hangWhenThere(target) {
  const exhibit = exhibits.get(target);
  if (focused?.id === target || !exhibit || clip) return startHang(target);
  pendingHang = target;
  // Garde-fou : si le trajet est interrompu (le visiteur se met à marcher), l’image apparaît quand même.
  pendingHangUntil = performance.now() + 5000;
  travelTo(exhibit);
  return true;
}
on("arrive", exhibit => {
  if (!pendingHang || exhibit?.id !== pendingHang) return;
  const target = pendingHang;
  pendingHang = "";
  startHang(target);
});
// Parti ailleurs avant d’arriver : l’image ne reste pas invisible dans son cadre.
on("travel", exhibit => {
  if (!pendingHang || exhibit?.id === pendingHang) return;
  const target = pendingHang;
  pendingHang = "";
  startHang(target);
});

function tickHang(now) {
  if (pendingHang && now > pendingHangUntil) {
    const target = pendingHang;
    pendingHang = "";
    startHang(target);
  }
  if (!hang) return;
  const seconds = hang.hold ?? (now - hang.started) / 1000;
  const state = hangState(seconds);
  hang.art.material.opacity = state.opacity;
  hang.art.scale.set(hang.base.x * state.scale, hang.base.y * state.scale, 1);
  if (hang.halo) hang.halo.mesh.material.opacity = 0.12 + 0.72 * state.flare;
  hang.dust?.update(seconds);
  if (state.done) settleHang();
}

/** Remplace la plaque d’un cadre libre : « LIBRE » devient « ESSAI ». */
function setFreePlate(group, text) {
  const old = group.userData.plate;
  if (!old) return;
  const next = plaque(text);
  next.scale.copy(old.scale);
  next.position.copy(old.position);
  group.remove(old);
  const at = nightGlow.findIndex(item => item.material === old.material);
  if (at >= 0) nightGlow.splice(at, 1);
  old.material.map?.dispose();
  old.material.dispose();
  old.geometry.dispose();
  group.add(next);
  group.userData.plate = next;
  phaseApplied = -1;
}

/* ---------- Vidéo verticale ---------- */
function stopClipCapture(item) {
  item.stream?.getTracks?.().forEach(track => track.stop());
  canvas.style.objectFit = "";
  overlay.classList.remove("is-recording");
  recPill.hidden = true;
  signature.mesh.visible = false;
  signature.material.opacity = 0;
}

function finishClip() {
  const item = clip;
  if (!item) return;
  stopClipCapture(item);
  clip = null;
  if (item.reveal && !item.revealed) {
    const art = frameGroupOf(item.exhibit.id)?.userData.art;
    if (art) art.material.opacity = 1;
  }
  resize();
  // Filmée ou annulée, la visite reprend devant l’œuvre, cadrée à côté de son cartel.
  const shown = exhibits.get(item.exhibit.id) || item.exhibit;
  focused = shown;
  showCartel(shown);
  neonPanel.hidden = !(shown.kind === "neon" && neonOpen);
  if (!neonPanel.hidden) cartel.hidden = true;
  const pose = standPose(shown, BASE_FOV, camera.aspect, freeArea());
  Object.assign(view, {x: pose.x, z: pose.z, yaw: pose.yaw, pitch: pose.pitch});
  Object.assign(lens, pose.lens);
  settle = null;
  travelling = {done: true, to: pose};
  applyCamera();
  if (item.cancelled) {
    say(t("rec.cancelled"));
    return;
  }
  const type = item.mime.split(";")[0];
  const blob = new Blob(item.chunks, {type});
  if (!blob.size) {
    say(t("rec.failed"));
    return;
  }
  openShare({blob, kind: "video", name: clipFileName(item.exhibit.id, type), title: item.exhibit.title, url: workLink(item.exhibit.id, location.href)});
}

function startClip(exhibit) {
  if (clip || !exhibit) return false;
  if (entrance) finishEntrance();
  if (typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    say(t("rec.unavailable"));
    return false;
  }
  const mime = pickClipMime(type => MediaRecorder.isTypeSupported(type));
  if (!mime) {
    say(t("rec.unavailable"));
    return false;
  }
  closeShare();
  setAuto(false, true);
  setZoom(1);
  zoomShown = 1;
  shiftShown.x = 0;
  shiftShown.y = 0;
  const end = standPose(exhibit, 58, CLIP_SIZE.width / CLIP_SIZE.height);
  // La taille de rendu change avant la capture : le flux prend le format vertical.
  setRenderSize(CLIP_SIZE.width, CLIP_SIZE.height, 1);
  clearLens();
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
    resize();
    applyCamera();
    say(t("rec.unavailable"));
    return false;
  }
  // Un cadre libre rempli se filme vide, puis l’image y apparaît sous la pluie d’or.
  const reveal = (exhibit.kind === "free") && Boolean(exhibit.filled) && !reducedMotion;
  if (reveal) {
    settleHang();
    const art = frameGroupOf(exhibit.id)?.userData.art;
    if (art) art.material.opacity = 0;
  }
  clip = {exhibit, end, mime, stream, recorder, chunks: [], started: performance.now(), stopping: false, cancelled: false, reveal, revealed: false};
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
  togglePopover(null);
  canvas.style.objectFit = "contain";
  overlay.classList.add("is-recording");
  recPill.hidden = false;
  signature.write(exhibit.title);
  signature.mesh.visible = true;
  recorder.start();
  emit("clip", exhibit);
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
  const k = Math.min(1, (now - clip.started) / (CLIP_SECONDS * 1000));
  // Dans la Rotonde la caméra tourne autour du centre ; dans la galerie elle longe la nef.
  const cam = roomOfStop(clip.exhibit.id) === "galerie" ? galleryClipCamera(k, clip.end, clip.exhibit) : clipCamera(k, clip.end, clip.exhibit);
  camera.position.set(cam.x, cam.y, cam.z);
  camera.rotation.order = "YXZ";
  camera.lookAt(cam.lookX, cam.lookY, cam.lookZ);
  signature.material.opacity = cam.signature * 0.94;
  if (clip.reveal && !clip.revealed && k >= CLIP_REVEAL_AT) {
    clip.revealed = true;
    startHang(clip.exhibit.id);
  }
  if (k >= 1 && !clip.stopping) {
    clip.stopping = true;
    try {
      clip.recorder.stop();
    } catch {
      finishClip();
    }
  }
}

/* ---------- Entrée : parvis, portail, traversée de la lumière ---------- */
function startEntrance() {
  const stage = buildEntrance(THREE, {
    mergeGeometries,
    marble,
    polished,
    travertine,
    brass,
    gilt,
    glowMap: softGlowMap(),
    friezeMap: world.friezeMap,
    mobile,
    columnParts,
    hewnBlockGeometry
  });
  scene.add(stage.group);
  entrance = {stage, started: performance.now(), hold: null};
  clearLens();
  overlay.classList.add("is-entering");
  overlay.dataset.rotondeEntree = "portail";
  skipButton.hidden = false;
  if (world.mirror) world.mirror.visible = false;
  emit("entrance", true);
}

function finishEntrance() {
  if (!entrance) return;
  const item = entrance;
  entrance = null;
  scene.remove(item.stage.group);
  item.stage.dispose();
  writeStore(sessionStorage, ENTRANCE_SEEN_KEY, "1");
  overlay.classList.remove("is-entering");
  overlay.dataset.rotondeEntree = "dedans";
  skipButton.hidden = true;
  applyQuality(quality);
  view.x = start.x;
  view.z = start.z;
  view.yaw = start.yaw;
  view.pitch = start.pitch;
  travelling = null;
  settle = null;
  lens.x = 0;
  lens.y = 0;
  walkTarget = null;
  gyro.sync = true;
  if (!reducedMotion) {
    intro = {t: 0, from: 0.5, to: start.pitch};
    view.pitch = 0.5;
  }
  applyCamera();
  // La première image de la salle reste voilée de lumière, puis le voile se lève.
  finalPass.uniforms.flash.value = 1;
  flashOut = {from: 0};
  readyAt = performance.now();
  qualityWindows.length = 0;
  qualityWindow = null;
  emit("entrance", false);
}

function tickEntrance(now) {
  const p = entrance.hold ?? Math.min(1, (now - entrance.started) / (ENTRANCE.seconds * 1000));
  const cam = entranceCamera(p, camera.aspect);
  camera.position.set(ENTRANCE.x + cam.x, ENTRANCE.y + cam.y, ENTRANCE.z + cam.z);
  camera.rotation.order = "YXZ";
  camera.lookAt(ENTRANCE.x + cam.lookX, ENTRANCE.y + cam.lookY, ENTRANCE.z + cam.lookZ);
  if (Math.abs(camera.fov - BASE_FOV) > 0.01) {
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();
  }
  entrance.stage.update(now / 1000, cam.doors, phaseK);
  finalPass.uniforms.flash.value = cam.flash;
  if (p >= 1 && entrance.hold === null) finishEntrance();
}

/* ---------- Mise en scène : un module prend la caméra le temps d’un passage ---------- */
function direct(scenePlay) {
  if (director || clip || entrance || typeof scenePlay?.tick !== "function") return false;
  setAuto(false, true);
  setZoom(1);
  closeSharing();
  closeFinale();
  if (!sharePanel.hidden) closeShare();
  togglePopover(null);
  // Le décentrement de l’objectif devient une rotation : la vue ne saute pas.
  if (Math.abs(lens.x) + Math.abs(lens.y) > 1e-4) {
    view.yaw -= Math.atan(lens.x);
    view.pitch = Math.max(-0.7, Math.min(0.55, view.pitch + Math.atan(lens.y)));
  }
  lens.x = 0;
  lens.y = 0;
  settle = null;
  travelling = null;
  focused = null;
  walkTarget = null;
  intro = null;
  cartel.hidden = true;
  neonPanel.hidden = true;
  keys.clear();
  pointers.clear();
  looking = false;
  director = scenePlay;
  overlay.classList.add("is-directed");
  return true;
}
function tickDirector(dt, now) {
  if (director.tick(dt, now) === false) {
    director = null;
    view.lift = 0;
    gyro.sync = true;
    overlay.classList.remove("is-directed");
  }
  noteRoom();
}

function tickFlash(now) {
  if (!flashOut) return;
  if (!flashOut.from) {
    flashOut.from = now;
    return;
  }
  const k = Math.min(1, (now - flashOut.from) / (ENTRANCE.flashOutSeconds * 1000));
  finalPass.uniforms.flash.value = 1 - k * k * (3 - 2 * k);
  if (k >= 1) flashOut = null;
}

/* ---------- Boutons ---------- */
menuButton.addEventListener("click", () => togglePopover(menuCard));
$("[data-rotonde-map]").addEventListener("click", () => togglePopover(mapCanvas));
$("[data-rotonde-help]").addEventListener("click", () => togglePopover(helpCard));
$("[data-rotonde-help-close]").addEventListener("click", () => togglePopover(null));
huntButton.addEventListener("click", () => togglePopover(huntCard));
$("[data-rotonde-hunt-close]").addEventListener("click", () => togglePopover(null));
$("[data-rotonde-hunt-replay]").addEventListener("click", replayHunt);
huntShare.addEventListener("click", () => {
  shareScore();
});
// Sur téléphone, le menu montre six tuiles ; « Plus » déplie les réglages (jour et nuit, son, visite guidée, aide…).
$("[data-rotonde-all]").addEventListener("click", () => menuCard.classList.add("is-all"));
// « Mon image » : le choix d’une image s’ouvre aussitôt ; elle s’accroche dans le premier cadre libre de la Rotonde.
$("[data-rotonde-mine]").addEventListener("click", () => {
  togglePopover(null);
  pendingFree = FREE_FRAMES[0].id;
  fileInput.click();
});
// Une demande particulière se fait d’où que l’on soit : la tuile du menu ouvre sa fiche.
$("[data-rotonde-bespoke]").addEventListener("click", () => {
  togglePopover(null);
  app.openReserve?.({kind: "special"});
});
// « Mon prénom » : ramène dans la Rotonde si besoin, puis rouvre la carte du tableau de prénom.
$("[data-rotonde-name]").addEventListener("click", () => {
  togglePopover(null);
  if (app.room !== "rotonde") app.cross?.();
  app.askName?.();
});
// L’ancienne visite reste joignable, discrètement, depuis l’aide.
$("[data-rotonde-classic]").addEventListener("click", () => {
  location.href = "./?visit=immersive";
});
for (const button of hud.querySelectorAll("[data-rotonde-resume]")) {
  button.addEventListener("click", () => {
    setAuto(false, true);
    closeCaption();
    closeSharing();
    resumeWalk();
  });
}
for (const button of sharing.querySelectorAll("[data-rotonde-sharing]")) {
  button.addEventListener("click", () => {
    const exhibit = sharingFor;
    closeSharing();
    if (!exhibit) return;
    if (button.dataset.rotondeSharing === "lien") {
      shareLink(workLink(exhibit.id, location.href), exhibit.title, roomOfStop(exhibit.id) === "galerie" ? t("link.copiedPlace") : t("link.copied"));
    }
    else if (button.dataset.rotondeSharing === "photo") capturePhoto();
    else startClip(exhibit);
  });
}
$("[data-rotonde-sharing-close]").addEventListener("click", closeSharing);
captionForm.addEventListener("submit", event => {
  event.preventDefault();
  saveCaption();
});
$("[data-rotonde-share-room]").addEventListener("click", () => {
  togglePopover(null);
  shareRoom();
});
$("[data-rotonde-finale-share]").addEventListener("click", shareRoom);
$("[data-rotonde-finale-reserve]").addEventListener("click", event => {
  closeFinale();
  if (!app.openReserve) return;
  event.preventDefault();
  app.openReserve({what: t("sharing.room"), kind: ""});
});
$("[data-rotonde-finale-again]").addEventListener("click", closeFinale);
$("[data-rotonde-next]").addEventListener("click", () => {
  setAuto(false, true);
  tourGo(1);
});
$("[data-rotonde-prev]").addEventListener("click", () => {
  setAuto(false, true);
  tourGo(-1);
});
autoButton.addEventListener("click", () => {
  setAuto(!auto.on);
  togglePopover(null);
});
$("[data-rotonde-photo]").addEventListener("click", () => {
  capturePhoto();
});
phaseButton.addEventListener("click", () => setPhase(phase === "nuit" ? "jour" : "nuit"));
gyroButton.addEventListener("click", () => {
  setGyro(!gyro.on);
});
$("[data-rotonde-lang]").addEventListener("click", () => {
  const next = lang === "en" ? "fr" : "en";
  writeStore(localStorage, LANG_STORAGE_KEY, next);
  // La page se recharge dans l’autre langue, sans rejouer l’entrée.
  writeStore(sessionStorage, ENTRANCE_SEEN_KEY, "1");
  location.replace(langLink(next, location.href));
});
zoomExit.addEventListener("click", () => setZoom(1));
skipButton.addEventListener("click", finishEntrance);
$("[data-rotonde-coach-skip]").addEventListener("click", endCoach);
$("[data-rotonde-share-close]").addEventListener("click", () => {
  const back = focused;
  closeShare();
  if (back) {
    if (back.kind === "neon" && neonOpen) neonPanel.hidden = false;
    else showCartel(back);
  }
});
shareNative.addEventListener("click", () => {
  if (!shareItem?.file) return;
  navigator.share({files: [shareItem.file], title: "THE UNREAL MUSEUM", text: `${shareItem.title} · ${shareItem.url}`}).catch(() => {});
});
shareCopy.addEventListener("click", () => {
  if (shareItem) shareLink(shareItem.url, shareItem.title, t("link.copied"));
});
$("[data-rotonde-rec-cancel]").addEventListener("click", cancelClip);
/** Texte tapé : s’il est refusé (injure, adresse), on le dit une fois et la salle garde son néon d’origine. */
let neonRefused = false;
function neonTyped(announce = false) {
  const typed = rotondeNeonText(neonInput.value);
  const verdict = textVerdict(typed);
  if (!verdict.ok && (announce || !neonRefused)) say(verdict.reason === "lien" ? t("filter.link") : t("filter.words"), 7000);
  neonRefused = !verdict.ok;
  neonPanel.classList.toggle("is-refused", neonRefused);
  buildNeon(neonInput.value);
}
neonPanel.addEventListener("submit", event => {
  event.preventDefault();
  neonTyped(true);
  emit("neon", neonColor);
});
neonInput.addEventListener("input", () => neonTyped(false));

/* Styles de néon : une dizaine de polices à trait unique, chargées au premier choix. */
const neonFontList = $(".rotonde-neon-fonts");
function markNeonFont() {
  for (const chip of neonFontList.children) chip.setAttribute("aria-pressed", chip.dataset.font === neonFont ? "true" : "false");
}
function setNeonFont(id) {
  neonFont = neonFontId(id);
  markNeonFont();
  buildNeon(neonInput.value);
  emit("neon", neonColor);
}
for (const id of NEON_FONT_IDS) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.dataset.font = id;
  chip.textContent = t(`neon.font.${id}`);
  chip.addEventListener("click", () => setNeonFont(id));
  neonFontList.append(chip);
}

const neonSwatches = $(".rotonde-neon-colors");
function goldUnlocked() {
  return hunt.gold || (neonArrival.state === "allume" && neonArrival.color === "or");
}
function setNeonColor(id) {
  neonColor = neonColorId(id, goldUnlocked());
  markNeonSwatch();
  buildNeon(neonInput.value);
  emit("neon", neonColor);
}
function markNeonSwatch() {
  for (const swatch of neonSwatches.children) {
    swatch.setAttribute("aria-pressed", swatch.dataset.color === neonColor ? "true" : "false");
    const tint = NEON_COLORS[swatch.dataset.color];
    const label = t(`neon.color.${swatch.dataset.color}`);
    const locked = tint.locked && !goldUnlocked();
    swatch.classList.toggle("is-locked", Boolean(locked));
    swatch.setAttribute("aria-label", locked ? t("neon.lockedAria", {label}) : label);
    swatch.title = label;
  }
}
for (const [id, tint] of Object.entries(NEON_COLORS)) {
  const swatch = document.createElement("button");
  swatch.type = "button";
  swatch.dataset.color = id;
  swatch.style.setProperty("--tube", "#" + tint.tube.toString(16).padStart(6, "0"));
  swatch.addEventListener("click", () => {
    if (tint.locked && !goldUnlocked()) {
      say(t("neon.locked"), 7000);
      return;
    }
    setNeonColor(id);
  });
  neonSwatches.append(swatch);
}
$("[data-rotonde-neon-share]").addEventListener("click", () => {
  const typed = rotondeNeonText(neonInput.value);
  const text = typed && neonAllowed(typed) ? typed : NEON_SIGN.text;
  shareLink(neonLink(text, {color: neonColor, font: neonFont}, location.href), t("neon.shareText", {text}), t("neon.copied"));
});
$("[data-rotonde-neon-clip]").addEventListener("click", () => {
  const neon = exhibits.get("neon");
  if (neon) startClip({...neon, title: rotondeNeonText(neonInput.value) || neon.title});
});
fileInput.addEventListener("change", () => {
  const file = fileInput.files && fileInput.files[0];
  const target = pendingFree;
  const pick = pendingPick;
  pendingPick = null;
  fileInput.value = "";
  if (!file || (!target && !pick)) return;
  // Une photo d’iPhone restée en HEIC : on tente de la lire (Safari le sait) ; sinon, on dit pourquoi.
  const heic = /^image\/hei[cf]/.test(file.type) || (!file.type && /\.hei[cf]$/i.test(file.name));
  if (!(["image/jpeg", "image/png", "image/webp"].includes(file.type) || heic) || file.size > 15 * 1024 * 1024) {
    say(t("free.refused"));
    return;
  }
  const url = URL.createObjectURL(file);
  new THREE.TextureLoader().load(url, loaded => {
    const texture = visitorArtTexture(loaded);
    if (pick) {
      // Un module annexe (la galerie) pose lui-même l’image.
      pick(texture);
      URL.revokeObjectURL(url);
      return;
    }
    if (hangInFree(target, texture)) {
      hangWhenThere(target);
      say(t("free.hung"));
    }
    URL.revokeObjectURL(url);
  }, undefined, () => {
    URL.revokeObjectURL(url);
    say(heic ? t("free.heic") : t("free.unreadable"));
  });
});

/* ---------- Souris, doigts, molette ---------- */
function pointerSpread() {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
}

canvas.addEventListener("pointerdown", event => {
  if (event.target !== canvas || clip || director) return;
  if (entrance) {
    finishEntrance();
    return;
  }
  intro = null;
  setAuto(false);
  if (popovers.some(item => !item.panel.hidden)) togglePopover(null);
  pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
  canvas.setPointerCapture(event.pointerId);
  if (pointers.size === 2) {
    // Deux doigts : on pince pour zoomer, le regard ne bouge plus.
    pinch = {spread: pointerSpread(), zoom};
    looking = false;
    lastPointer = null;
    return;
  }
  looking = true;
  lastPointer = {x: event.clientX, y: event.clientY, t: performance.now(), moved: false};
});
canvas.addEventListener("pointermove", event => {
  if (clip || entrance) return;
  if (pointers.has(event.pointerId)) pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
  if (pinch && pointers.size >= 2) {
    setZoom(pinch.zoom * pointerSpread() / pinch.spread);
    return;
  }
  if (!mobile && !focused) {
    const floor = hitFloor(event);
    if (floor) {
      const clamped = clampToWalkable(floor.point.x, floor.point.z);
      floorRing.position.set(clamped.x, 0.02, clamped.z);
      floorRing.visible = true;
    }
  }
  if (!looking || !lastPointer) return;
  const dx = event.clientX - lastPointer.x;
  const dy = event.clientY - lastPointer.y;
  if (Math.hypot(dx, dy) > 4) lastPointer.moved = true;
  if (!lastPointer.moved) return;
  if (zoom > 1.01) panZoom(dx, dy);
  else if (!travelling) {
    view.yaw -= dx * 0.005;
    view.pitch = Math.max(-0.7, Math.min(0.55, view.pitch - dy * 0.004));
    gyro.sync = true;
    movingHud = 1;
    coachEvent("look");
  }
  lastPointer.x = event.clientX;
  lastPointer.y = event.clientY;
});
function releasePointer(event) {
  const wasPinch = Boolean(pinch);
  pointers.delete(event.pointerId);
  if (pointers.size < 2) pinch = null;
  return wasPinch;
}
canvas.addEventListener("pointercancel", event => {
  releasePointer(event);
  looking = false;
  lastPointer = null;
});
canvas.addEventListener("pointerup", event => {
  if (clip || entrance) return;
  if (releasePointer(event)) {
    looking = false;
    lastPointer = null;
    return;
  }
  const wasLook = lastPointer?.moved;
  looking = false;
  if (!lastPointer || wasLook) {
    lastPointer = null;
    return;
  }
  lastPointer = null;
  const exhibit = hitExhibit(event);
  if (exhibit?.kind === "shard") {
    takeShard(exhibit.id);
    return;
  }
  if (zoom > 1.01) {
    setZoom(1);
    return;
  }
  if (focused) {
    if (exhibit && exhibit.id === focused.id && travelling?.done) {
      // Seconde touche sur l’œuvre devant soi : on zoome, ou on choisit ce qu’on y pose.
      if (exhibit.kind === "free" && !exhibit.filled) {
        pendingFree = exhibit.id;
        fileInput.click();
      } else if (typeof exhibit.pick === "function" && (exhibit.pickAlways || !exhibit.filled)) exhibit.pick(lastHit);
      else setZoom(ZOOM_TAP);
      return;
    }
    resumeWalk();
    return;
  }
  if (exhibit) {
    if (exhibit.kind === "free" && !exhibit.filled) {
      pendingFree = exhibit.id;
      fileInput.click();
    }
    // Un mur de la galerie retient le cadre que l’on a touché.
    if (typeof exhibit.aim === "function") exhibit.aim(lastHit);
    travelTo(exhibit);
    return;
  }
  const floor = hitFloor(event);
  if (floor) {
    walkTarget = clampToWalkable(floor.point.x, floor.point.z);
    coachEvent("walk");
  }
});
canvas.addEventListener("wheel", event => {
  if (clip || entrance || director || !focused || !travelling?.done) return;
  event.preventDefault();
  setZoom(zoom * Math.exp(-event.deltaY * 0.0016));
}, {passive: false});

addEventListener("keydown", event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) {
    if (event.key === "Escape") event.target.blur();
    return;
  }
  if (entrance) {
    finishEntrance();
    return;
  }
  if (director) return;
  if (event.key === "Escape") {
    if (clip) cancelClip();
    else if (zoom > 1.01) setZoom(1);
    else if (!sharePanel.hidden) closeShare();
    else if (popovers.some(item => !item.panel.hidden)) togglePopover(null);
    else resumeWalk();
  }
  if (event.key !== "Tab" && event.key !== "Enter" && event.key !== " ") setAuto(false);
  intro = null;
  keys.add(event.code);
});
addEventListener("keyup", event => keys.delete(event.code));
addEventListener("resize", resize);

function tickMove(dt) {
  if (intro) {
    // Arrivée : le regard descend du ciel de l’oculus vers les œuvres.
    intro.t = Math.min(1, intro.t + dt / (intro.rise ? 3.4 : 2.8));
    const k = intro.t * intro.t * (3 - 2 * intro.t);
    view.pitch = intro.from + (intro.to - intro.from) * k;
    // Première arrivée : la salle sort de la pénombre pendant que le regard descend.
    if (intro.rise) renderer.toneMappingExposure = world.exposure * (0.05 + 0.95 * Math.min(1, intro.t * 1.25) ** 1.6);
    if (intro.t >= 1) intro = null;
    return;
  }
  if (travelling && !travelling.done) {
    travelling.t = Math.min(1, travelling.t + dt / 1.35);
    const k = travelling.t * travelling.t * (3 - 2 * travelling.t);
    const bow = travelling.detour ? Math.sin(Math.PI * k) : 0;
    view.x = travelling.from.x + (travelling.to.x - travelling.from.x) * k + (travelling.detour ? travelling.detour.x * bow : 0);
    view.z = travelling.from.z + (travelling.to.z - travelling.from.z) * k + (travelling.detour ? travelling.detour.z * bow : 0);
    view.yaw = travelling.from.yaw + (travelling.to.yaw - travelling.from.yaw) * k;
    view.pitch = travelling.from.pitch + (travelling.to.pitch - travelling.from.pitch) * k;
    lens.x = travelling.from.lens.x + (travelling.to.lens.x - travelling.from.lens.x) * k;
    lens.y = travelling.from.lens.y + (travelling.to.lens.y - travelling.from.lens.y) * k;
    if (travelling.t >= 1) {
      travelling = {done: true, to: travelling.to};
      emit("arrive", focused);
    }
    movingHud = 1;
    return;
  }
  if (travelling?.done) return;
  tickGyro();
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
  if (dx || dz) coachEvent("walk");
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
      gyro.sync = true;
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
let chronoStamp = 0;
function tick(now) {
  // L’horodatage d’une image peut précéder l’instant du démarrage : jamais de durée négative.
  const gapMs = Math.max(0, now - last);
  const dt = Math.min(0.05, gapMs / 1000);
  last = now;
  if (now - readyAt > 4000) tickQuality(now, gapMs);
  if (entrance) tickEntrance(now);
  else if (clip) tickClip(now);
  else if (director) {
    tickDirector(dt, now);
    applyCamera();
  } else {
    tickAuto(now);
    tickSettle(dt);
    tickMove(dt);
    const ease = Math.min(1, dt * 12);
    zoomShown += (zoom - zoomShown) * ease;
    shiftShown.x += (zoomShift.x - shiftShown.x) * ease;
    shiftShown.y += (zoomShift.y - shiftShown.y) * ease;
    applyCamera();
  }
  tickFlash(now);
  if (world.skyMesh) world.skyMesh.position.copy(camera.position);
  tickPhase(dt);
  tickShards(dt, now);
  tickHang(now);
  tickFinale(now);
  tickDecor(dt, now);
  tickCoach(now);
  for (const feature of features) feature.tick?.(dt, now);
  if (now - chronoStamp > 500) {
    chronoStamp = now;
    if (hunt.startedAt && !hunt.finishedMs) renderHunt();
  }
  movingHud = Math.max(0, movingHud - dt * 0.7);
  hud.classList.toggle("is-faded", movingHud > 0.05 && !focused && sharePanel.hidden && popovers.every(item => item.panel.hidden));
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

/* ---------- Ce que les modules annexes peuvent voir et faire ---------- */
const app = {
  polishFloor,
  /** Envoie tout de suite une texture à la carte graphique, pour ne pas le faire d’un coup à sa première apparition. */
  warmTexture(texture) {
    try {
      renderer.initTexture(texture);
    } catch {
      // Sans importance : la texture sera envoyée à son premier affichage.
    }
  },
  openCaption,
  sharePoster: capturePoster,
  hangInFree,
  shareLink,
  /**
   * Accroche dans un cadre libre une image déjà choisie sur la page d’accueil (une adresse `blob:` de cette
   * page, rien d’autre), puis la signe par la fiche du cartel : même filtre de mots que partout.
   */
  hangOwn(id, {url, title = "", name = ""} = {}) {
    if (!/^blob:/.test(String(url)) || !exhibits.get(id)) return;
    new THREE.TextureLoader().load(url, loaded => {
      URL.revokeObjectURL(url);
      const texture = visitorArtTexture(loaded);
      if (!hangInFree(id, texture)) return;
      if (title || name) {
        captionFor = exhibits.get(id);
        captionAsk = null;
        captionTitle.value = String(title).slice(0, 80);
        captionText.value = String(name).slice(0, 80);
        saveCaption();
      }
      hangWhenThere(id);
      say(t("free.hung"));
    }, undefined, () => {
      URL.revokeObjectURL(url);
      say(t("free.unreadable"));
    });
  },
  /** Ouvre le choix d’une image pour un cadre libre de la Rotonde. */
  chooseFor(id) {
    pendingFree = id;
    fileInput.click();
  },
  THREE,
  scene,
  camera,
  overlay,
  hud,
  canvas,
  mobile,
  reducedMotion,
  lang,
  t,
  world,
  view,
  exhibits,
  clickables,
  nightGlow,
  materials: {marble, polished, travertine, brass, gilt, walnut, panelPlaster},
  on,
  emit,
  say,
  travelTo,
  showCartel,
  refreshCartel,
  plaque,
  plinth,
  goldDust,
  softGlowMap,
  mergeGeometries,
  iconNode,
  ambient,
  openReserve: null,
  get focused() {
    return focused;
  },
  get phaseK() {
    return phaseK;
  },
  get phase() {
    return phase;
  },
  get quality() {
    return quality;
  },
  get busy() {
    return Boolean(clip || entrance || director);
  },
  /** Reflets d’ambiance de la galerie (nuls si l’appareil n’a pas pu les préparer). */
  naveEnv,
  /** Salle où se trouve le visiteur : "rotonde" ou "galerie". */
  get room() {
    return roomAt(view.x, view.z);
  },
  /** Un module prend la caméra : `scene.tick(dt, now)` est appelé à chaque image, et rend `false` pour finir. */
  direct,
  /** Voile de lumière plein écran (0 à 1), puis `flashOut()` pour le lever en douceur. */
  flash(value) {
    flashOut = null;
    finalPass.uniforms.flash.value = Math.max(0, Math.min(1, Number(value) || 0));
  },
  flashOut() {
    flashOut = {from: 0};
  },
  enterRoom,
  arrivalPose,
  resumeWalk,
  openNeon,
  get neonOpen() {
    return neonOpen;
  },
  /** Ouvre le choix d’une image et remet sa texture à `onTexture` : mêmes contrôles que pour un cadre libre. */
  pickImage(onTexture) {
    pendingPick = typeof onTexture === "function" ? onTexture : null;
    pendingFree = null;
    if (pendingPick) fileInput.click();
  },
  actionButton,
  shareWork(exhibit) {
    openSharing(exhibit);
  },
  get arrived() {
    return Boolean(travelling?.done);
  },
  get moving() {
    return Boolean(walkTarget || (travelling && !travelling.done));
  },
  get entering() {
    return Boolean(entrance);
  },
  get zooming() {
    return zoom > 1.01;
  },
  /** Chasse en cours : un premier éclat est trouvé, pas encore le dernier. */
  get hunting() {
    return Boolean(hunt.startedAt && !hunt.finishedMs);
  },
  /** Charge un modèle du musée (glTF ou GLB, compression meshopt comprise). */
  loadModel(url) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    return loader.loadAsync(url);
  },
  nextStop() {
    return exhibits.get(tourStep(focused?.id ?? lastStop, 1, roomAt(view.x, view.z))) || null;
  },
  shardsLeft() {
    return [...shardMeshes.values()].filter(entry => !entry.leaving).map(entry => entry.spot);
  },
  refreshPhase() {
    phaseApplied = -1;
  }
};

neonColor = neonArrival.state === "allume" ? neonArrival.color : hunt.gold ? "or" : "rose";
neonFont = neonArrival.state === "allume" ? neonArrival.font : NEON_DEFAULT_FONT;
markNeonFont();
if (neonArrival.state === "allume") neonInput.value = neonArrival.text;

buildArchitecture();
makeReflector();
addLights();
// Modules annexes : chacun reçoit ce que la salle veut bien lui montrer, et rend de quoi s’animer.
features.push(initCiel(app), initLuciole(app), initSons(app), initSocle(app), initReserve(app), initReel(app), initMurs(app), initGalerie(app), initPassage(app));
hangFreeFrames();
// Le tableau de prénom s’accroche dans un cadre libre : il lui faut les cadres.
features.push(initPrenom(app));
placeNeon();
placeShards(hunt.found);
setupComposer();
markNeonSwatch();
setPhase(phase, true);
applyPhase(phaseK);
applyQuality(quality);
renderHunt();
resize();
applyCamera();
$("[data-rotonde-gyro-tile]").hidden = !(mobile && typeof DeviceOrientationEvent !== "undefined");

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
      openNeon();
    },
    openNeon,
    setNeonFont,
    showFinale() {
      for (const id of tourOrder()) seenStops.add(id);
      finaleDone = true;
      finaleAt = performance.now();
    },
    resume: resumeWalk,
    cross: () => app.cross?.(),
    room: () => roomAt(view.x, view.z),
    directed: () => Boolean(director),
    /** Avance ou recule l’horloge des claveaux du portail (secondes depuis l’arrivée). */
    ringClock(seconds) {
      if (Number.isFinite(seconds)) ringSeconds = seconds;
      return ringSeconds;
    },
    measureWhitePixels,
    view,
    setView(next) {
      if (entrance) finishEntrance();
      flashOut = null;
      finalPass.uniforms.flash.value = 0;
      if (Number.isFinite(next.x)) view.x = next.x;
      if (Number.isFinite(next.z)) view.z = next.z;
      if (Number.isFinite(next.yaw)) view.yaw = next.yaw;
      if (Number.isFinite(next.pitch)) view.pitch = next.pitch;
      travelling = null;
      settle = null;
      lens.x = 0;
      lens.y = 0;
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
    shareScore,
    startClip(id) {
      return startClip(exhibits.get(id));
    },
    cancelClip,
    takeShard,
    replayHunt,
    hunt: () => ({...hunt, found: [...hunt.found]}),
    found: () => [...hunt.found],
    focused: () => focused?.id || null,
    arrived: () => Boolean(travelling?.done),
    setZoom,
    zoom: () => zoom,
    setAuto,
    setGyro,
    startHang,
    holdHang(seconds) {
      if (hang) hang.hold = Math.max(0, Number(seconds) || 0);
    },
    lang: () => lang,
    entering: () => Boolean(entrance),
    holdEntrance(progress) {
      if (entrance) entrance.hold = Math.max(0, Math.min(1, Number(progress) || 0));
    },
    releaseEntrance() {
      if (!entrance) return;
      entrance.started = performance.now() - (entrance.hold ?? 0) * ENTRANCE.seconds * 1000;
      entrance.hold = null;
    },
    skipEntrance: finishEntrance,
    feature: name => features.find(item => item.name === name) || null,
    /** Pour l’atelier de précalcul de la lumière : la scène telle qu’elle est construite. */
    studio: () => ({THREE, scene, camera, renderer, world}),
    shareItem: () => shareItem && {kind: shareItem.kind, name: shareItem.name, size: shareItem.size, type: shareItem.type}
  };
  // Une image de la salle est rendue sous le voile de chargement : programmes et textures sont prêts
  // avant l’entrée, et l’arrivée dans la lumière ne se fige pas.
  try {
    composer.render();
  } catch (error) {
    console.warn("[Rotonde] warm-up", error);
  }
  if (neonArrival.state === "allume") {
    buildNeon(neonArrival.text);
    travelTo(exhibits.get("neon"));
    say(t("neon.arrival", {time: neonUntilLabel(neonArrival.until, Date.now(), t("neon.tomorrow"))}), 10000);
  } else if (neonArrival.state === "eteint") {
    travelTo(exhibits.get("neon"));
    say(t("neon.expired"), 10000);
  } else if (deepWork) {
    travelTo(exhibits.get(deepWork));
  } else if (playEntrance) {
    startEntrance();
  } else if (!reducedMotion) {
    intro = {t: 0, from: 0.5, to: start.pitch, rise: firstArrival};
    view.pitch = 0.5;
    if (firstArrival) {
      renderer.toneMappingExposure = world.exposure * 0.05;
      writeStore(sessionStorage, ENTRANCE_SEEN_KEY, "1");
    }
  }
  if (!playEntrance) overlay.dataset.rotondeEntree = "dedans";
  coach.active = readStore(localStorage, COACH_KEY) !== "1";
  if (coach.active) renderCoach();
  veil.classList.add("is-gone");
  setTimeout(() => {
    veil.hidden = true;
  }, 900);
  readyAt = performance.now();
  last = readyAt;
  requestAnimationFrame(tick);
}).catch(error => {
  console.error("[Rotonde] scene failed", error);
  veil.hidden = true;
});
