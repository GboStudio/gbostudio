/**
 * Rotonde Pilote — la galerie : une longue nef dans la même pierre, de l’autre côté du portail.
 *
 * Elle porte les emplacements de la grille du musée : 34 modules de mur de 3 m (116 cadres) et 4 modules
 * partenaires. On s’arrête devant un mur, on y essaie une image dans le premier cadre, on prépare une
 * pré-réservation. Rien ne quitte l’appareil, et les tarifs affichés restent une DÉMONSTRATION.
 *
 * Première version : l’architecture, la lumière peinte, les cadres. Pas de lumière précalculée ici.
 */
import {Reflector} from "three/addons/objects/Reflector.js";
import {GALLERY, RING, galleryFront} from "./rotonde-layout.mjs?v=20261229reel24";
import {
  DISPLAY,
  GALLERY_BAR as BAR,
  GALLERY_BESPOKE,
  GALLERY_BESPOKE_BAR,
  GALLERY_BESPOKE_HEIGHT,
  galleryBespokeComposition,
  galleryBespokeCover,
  galleryBespokeLayout,
  galleryBespokePanes,
  galleryBespokeShares,
  galleryBespokeSize,
  GALLERY_FORMAT_IDS,
  GALLERY_PORTAL_ID,
  cloudPassing,
  galleryExample,
  galleryFrameFit,
  galleryModules,
  galleryOffer,
  gallerySlotAt,
  gallerySlots,
  galleryWallOfFormat,
  skylightHeight,
  skylightPatch,
  GALLERY_COLLECTION,
  galleryFirstFree,
  galleryPaintingSize
} from "./rotonde-galerie.mjs?v=20261229reel24";
import {createPainting, paintingKey} from "./rotonde-peintre.mjs?v=20261229reel24";
import {looksLikeDate} from "./rotonde-demande.mjs?v=20261229reel24";
import {parseWallLink, wallLink} from "./rotonde-viral.mjs?v=20261229reel24";
import {clockSun, resolveClock, sunVector} from "./rotonde-astres.mjs?v=20261229reel24";
import {ringOpeningEnd} from "./rotonde-claveaux.mjs?v=20261229reel24";
import {buildRing, ringMarble} from "./rotonde-anneau.js?v=20261229reel24";
import {WALL} from "./rotonde-murs.js?v=20261229reel24";
import {DAMASK, FRAME_PROFILE as PROFILE, damaskTexture, gildedMouldingTexture} from "./rotonde-decor.js?v=20261229reel24";

/** Hauteur des yeux du visiteur (m), comme dans la Rotonde. */
const EYE = 1.62;
/** Où se trouve la face du panneau de plâtre, devant le mur. */
const PANEL = 0.03;
/** Caissons de la voûte : combien du mur à la verrière, et leur longueur le long de la nef (m). */
const COFFERS = {across: 3, length: 1.5};
/** Hauteur de mur que couvre la texture des dalles (celle de la Rotonde). */
const SKIN_HEIGHT = 7.15;

export function initGalerie(app) {
  const {THREE, scene, mobile, t, mergeGeometries} = app;
  const state = {name: "galerie", tick: null, modules: 0, slots: 0, tried: 0, examples: 0, collection: 0, bespoke: 0};
  const half = GALLERY.halfWidth;
  const top = GALLERY.wallHeight;
  const length = GALLERY.nearZ - GALLERY.farZ;
  const midZ = (GALLERY.nearZ + GALLERY.farZ) / 2;
  const locale = app.lang === "en" ? "en-GB" : "fr-FR";
  const cents = new Intl.NumberFormat(locale, {style: "currency", currency: "EUR"});
  const euros = new Intl.NumberFormat(locale, {style: "currency", currency: "EUR", maximumFractionDigits: 0});
  // Un prix rond s’écrit sans centimes.
  const money = {format: value => Number.isInteger(value) ? euros.format(value) : cents.format(value)};
  const metres = new Intl.NumberFormat(locale, {maximumFractionDigits: 2});

  const flat = geometry => geometry.index ? geometry.toNonIndexed() : geometry;
  const box = (w, h, d, x, y, z) => flat(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  function add(geometry, material, name, {cast = false, receive = false} = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    scene.add(mesh);
    return mesh;
  }
  function merged(parts, material, name, options = {}) {
    const geometry = mergeGeometries(parts, false);
    parts.forEach(part => part.dispose());
    if (options.light) lightUv(geometry, options.light);
    return add(geometry, material, name, options);
  }
  /*
   * Lumière de la galerie. La nef est fermée : le soleil de la Rotonde n’y entre pas. Chaque matière de la
   * galerie ignore donc la lumière directe du soleil (`indoor`) et reçoit à la place une lumière peinte
   * (`lightMap`) : trois profils — sol, murs, voûte — qui passent du jour de la verrière à la gorge
   * lumineuse de la nuit.
   */
  const sunChunk = THREE.ShaderChunk.lights_fragment_begin;
  const sunMark = "getDirectionalLightInfo( directionalLight, directLight );";
  const sunless = sunChunk.includes(sunMark) ? sunChunk.replace(sunMark, sunMark + "\n\t\tdirectLight.color *= galerieSoleil;") : null;
  const sunShare = {value: 0};
  if (!sunless) console.warn("[Rotonde] galerie : soleil direct non coupé, moteur inattendu");
  function indoor(material) {
    if (!sunless) return material;
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.uniforms.galerieSoleil = sunShare;
      shader.fragmentShader = "uniform float galerieSoleil;\n" + shader.fragmentShader.replace("#include <lights_fragment_begin>", sunless);
    };
    material.customProgramCacheKey = () => key + "|galerie";
    return material;
  }
  const LIGHT = {size: 64, bands: {floor: 0.125, wall: 0.375, vault: 0.625}, day: 1.42, night: 1.7};
  const lightSheet = document.createElement("canvas");
  lightSheet.width = LIGHT.size;
  lightSheet.height = LIGHT.size;
  const lightCtx = lightSheet.getContext("2d");
  const lightMap = new THREE.CanvasTexture(lightSheet);
  lightMap.channel = 1;
  const ramp = (value, from, to) => {
    const k = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return k * k * (3 - 2 * k);
  };
  /** Peint les trois profils pour une heure donnée : `night` va de 0 (jour) à 1 (nuit). */
  function paintLight(night) {
    const day = [1, 0.955, 0.885];
    const amber = [1, 0.76, 0.5];
    const moon = [0.55, 0.66, 0.9];
    const band = lightSheet.height / 4;
    for (let px = 0; px < LIGHT.size; px++) {
      const u = px / (LIGHT.size - 1);
      // Sol : `u` est la distance à l’axe de la nef. Clair sous la verrière, sombre au pied des murs.
      const foot = 1 - 0.5 * ramp(u, 0.7, 1);
      const under = 1 - ramp(u, 0.18, 0.72);
      // Murs : `u` est la hauteur. Voûte : `u` va de la corniche à la verrière.
      // De nuit : une lumière douce sur la zone d’accrochage, un filet au-dessus de la corniche, la voûte dans l’ombre.
      const wash = Math.exp(-(((u - 0.36) / 0.26) ** 2));
      const rows = [
        {sun: (0.5 + 0.38 * under) * foot, lamp: 0.2 * ramp(u, 0.4, 0.95) * foot, sky: 0.2 * under},
        {sun: (0.52 + 0.48 * ramp(u, 0, 0.3)) * (1 - 0.08 * ramp(u, 0.86, 1)), lamp: 0.13 + 0.34 * wash + 0.22 * ramp(u, 0.82, 1), sky: 0.05},
        {sun: 0.62 + 0.3 * u, lamp: 0.07 + 0.62 * (1 - ramp(u, 0, 0.42)), sky: 0.04 + 0.1 * u}
      ];
      rows.forEach((row, index) => {
        const rgb = [0, 1, 2].map(c => Math.round(255 * Math.min(1, day[c] * row.sun * (1 - night) + (amber[c] * row.lamp + moon[c] * row.sky) * night)));
        lightCtx.fillStyle = `rgb(${rgb.join(",")})`;
        lightCtx.fillRect(px, index * band, 1, band);
      });
    }
    lightMap.needsUpdate = true;
  }
  let paintedAt = -1;
  let hungAt = -1;
  const scratch = new THREE.Color();
  /** Matières des tableaux accrochés (exemples, images essayées) : leur clarté suit celle de la salle. */
  const pictures = new Set();
  let levelAt = -1;
  /** Coordonnées de lumière d’une pièce, d’après la place de chacun de ses points dans la nef. */
  function lightUv(geometry, kind) {
    const position = geometry.attributes.position;
    const uv1 = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      const u = kind === "floor"
        ? Math.abs(position.getX(i)) / half
        : kind === "vault" ? (position.getY(i) - top) / GALLERY.vaultRise : position.getY(i) / top;
      uv1[i * 2] = Math.max(0.01, Math.min(0.99, u));
      uv1[i * 2 + 1] = 1 - LIGHT.bands[kind];
    }
    geometry.setAttribute("uv1", new THREE.Float32BufferAttribute(uv1, 2));
    return geometry;
  }
  const lit = [];
  const mirrored = [];
  /** Les reflets d’une matière sont ceux de la nef, et baissent avec la nuit. `share` : leur force de jour. */
  function reflect(material, share) {
    if (app.naveEnv) material.envMap = app.naveEnv;
    material.envMapIntensity = share;
    mirrored.push({material, share});
    return material;
  }
  /** Copie d’une matière de la Rotonde pour la galerie : sans soleil direct, avec la lumière peinte. */
  function own(material, changes = {}, withLight = true) {
    const copy = indoor(material.clone());
    copy.lightMap = withLight ? lightMap : null;
    copy.lightMapIntensity = LIGHT.day;
    if (withLight) lit.push(copy);
    const {env = 0.5, ...rest} = changes;
    Object.assign(copy, rest);
    return reflect(copy, env);
  }
  function gradient(width, height, paint) {
    const sheet = document.createElement("canvas");
    sheet.width = width;
    sheet.height = height;
    paint(sheet.getContext("2d"), width, height);
    return new THREE.CanvasTexture(sheet);
  }

  /* ---------- Matières ---------- */
  const {marble, polished, travertine} = app.materials;
  const wallStone = own(marble, {roughness: 0.84, env: 0.45});
  const stone = own(marble, {env: 0.45});
  // Le sol poli reflète la verrière : une longue clarté dans l’axe de la nef.
  const floorStone = own(polished, {roughness: 0.3, env: 0.3});
  const runnerStone = own(travertine, {color: new THREE.Color(0xd8c6a8), roughness: 0.34, env: 0.4});
  const trimStone = own(travertine, {env: 0.45});
  const vaultPlaster = own(new THREE.MeshStandardMaterial({color: 0xebe4d7, roughness: 0.92, metalness: 0, side: THREE.DoubleSide}), {env: 0.4});
  // Les arcs restent en retrait : ils rythment la voûte sans briller.
  const ribStone = own(new THREE.MeshStandardMaterial({color: 0xd9d1c1, roughness: 0.8, metalness: 0, side: THREE.DoubleSide}), {env: 0.3});
  // Les métaux vivent de leurs reflets : ceux de la nef, sans soleil ni lumière peinte.
  const brass = own(app.materials.brass, {env: 1}, false);
  // Dorure à l’eau des cadres : la même feuille d’or, sculptée de feuilles et de perles, que dans la Rotonde.
  const giltMap = gildedMouldingTexture(THREE);
  giltMap.colorSpace = THREE.SRGBColorSpace;
  giltMap.wrapS = THREE.RepeatWrapping;
  giltMap.anisotropy = mobile ? 4 : 8;
  const giltRelief = new THREE.CanvasTexture(giltMap.image);
  giltRelief.wrapS = THREE.RepeatWrapping;
  // L’or vit de la lumière qu’il reçoit : sans applique allumée, il reste dans la pénombre du mur.
  const gilt = own(app.materials.gilt, {env: 0.9, side: THREE.DoubleSide, color: new THREE.Color(0xffffff), map: giltMap, bumpMap: giltRelief, bumpScale: 1.5, roughness: 0.4, metalness: 0.6, emissiveIntensity: 0.05});
  /*
   * Tenture des panneaux d’accrochage : la soie damassée bleu nuit de la Rotonde. Sur elle, l’or des cadres
   * et les tableaux se détachent, et un cadre libre reste un cadre : on voit la tenture au travers.
   */
  const damaskMap = damaskTexture(THREE);
  damaskMap.anisotropy = mobile ? 4 : 8;
  const damask = own(new THREE.MeshStandardMaterial({map: damaskMap, roughness: 0.74, metalness: 0}), {env: 0.5});
  const benchStone = own(travertine, {color: new THREE.Color(0xe6d8bf), roughness: 0.34, env: 0.5});
  const bronze = own(app.materials.brass, {color: new THREE.Color(0x6e5a36), roughness: 0.5, env: 0.8}, false);
  const applySkin = skin => {
    if (!skin) return;
    wallStone.map = skin.map;
    wallStone.normalMap = skin.normalMap;
    wallStone.normalScale = new THREE.Vector2(0.9, 0.9);
    wallStone.roughnessMap = skin.roughnessMap;
    wallStone.needsUpdate = true;
  };
  applySkin(app.world.wallSkin);
  app.on("murs", applySkin);

  /* ---------- Sol : marbre poli, et une allée de travertin sous la verrière ---------- */
  const lane = GALLERY.skylight;
  const floorUv = geometry => {
    // Même échelle de veinage que le sol de la Rotonde.
    const {position, uv} = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 17.7, position.getZ(i) / 17.7);
    return geometry;
  };
  const floorPlane = (x0, x1) => floorUv(flat(new THREE.PlaneGeometry(x1 - x0, length).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, midZ)));
  const floor = merged([floorPlane(-half, -lane), floorPlane(lane, half)], floorStone, "galerie-floor", {light: "floor"});
  const runner = add(lightUv(floorPlane(-lane, lane), "floor"), runnerStone, "galerie-runner");
  floor.userData.floor = true;
  // Dallage à cabochons : aux angles des grandes dalles, un carreau de marbre sombre posé sur la pointe.
  // Une bande sombre court au pied des murs, un filet de laiton borde l’allée.
  const inlaid = {polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2};
  const darkStone = own(polished, {color: new THREE.Color(0x242c29), roughness: 0.22, env: 0.5, ...inlaid});
  const jointStone = own(polished, {color: new THREE.Color(0x9c9080), roughness: 0.6, env: 0.2, ...inlaid});
  const filletBrass = own(app.materials.brass, {env: 1, ...inlaid}, false);
  const tileX = (half - lane) / 3;
  const tileRows = Math.round(length / tileX);
  const tileZ = length / tileRows;
  const laid = (w, d, x, z, turn = 0) => floorUv(flat(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(turn).translate(x, 0.004, z)));
  const inlays = [];
  const joints = [];
  const floorFillets = [];
  for (const side of [-1, 1]) {
    for (let k = 1; k <= 2; k++) {
      const x = side * (lane + k * tileX);
      joints.push(laid(0.007, length, x, midZ));
      for (let row = 0; row <= tileRows; row++) inlays.push(laid(0.3, 0.3, x, GALLERY.farZ + row * tileZ, Math.PI / 4));
    }
    for (let row = 1; row < tileRows; row++) joints.push(laid(half - lane, 0.007, side * (lane + half) / 2, GALLERY.farZ + row * tileZ));
    inlays.push(laid(0.22, length, side * (half - 0.11), midZ));
    floorFillets.push(laid(0.024, length, side * (lane + 0.012), midZ));
  }
  merged(joints, jointStone, "galerie-joints", {light: "floor"});
  merged(inlays, darkStone, "galerie-inlays", {light: "floor"});
  merged(floorFillets, filletBrass, "galerie-floor-fillets");
  runner.userData.floor = true;
  merged([
    box(0.03, 0.006, length - 1, -lane, 0.003, midZ),
    box(0.03, 0.006, length - 1, lane, 0.003, midZ)
  ], brass, "galerie-floor-lines");

  /* ---------- Murs : les dalles de la Rotonde, un soubassement, des pilastres entre les modules ---------- */
  const skinned = (geometry, across, up) => {
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * across / WALL.width, uv.getY(i) * up / SKIN_HEIGHT);
    return geometry;
  };
  const sideWall = side => skinned(flat(new THREE.PlaneGeometry(length, top)), length, top)
    .rotateY(side * Math.PI / 2)
    .translate(-side * half, top / 2, midZ);
  // Mur du fond : une fenêtre ronde ouvre sur le ciel, comme l’oculus de la Rotonde.
  const endShape = new THREE.Shape();
  endShape.moveTo(-half, 0);
  endShape.lineTo(half, 0);
  endShape.lineTo(half, top);
  endShape.lineTo(-half, top);
  endShape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, GALLERY.window.y, GALLERY.window.radius, 0, Math.PI * 2, true);
  endShape.holes.push(hole);
  const endUv = geometry => {
    const {position, uv} = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) + half) / WALL.width, position.getY(i) / SKIN_HEIGHT);
    return geometry;
  };
  const farWall = endUv(flat(new THREE.ShapeGeometry(endShape, 48))).translate(0, 0, GALLERY.farZ);
  const nearWall = skinned(flat(new THREE.PlaneGeometry(half * 2, top)), half * 2, top).rotateY(Math.PI).translate(0, top / 2, GALLERY.nearZ);
  merged([sideWall(1), sideWall(-1), farWall, nearWall], wallStone, "galerie-walls", {light: "wall"});

  const trims = [];
  const fillets = [];
  const pilasters = [];
  for (const side of [-1, 1]) {
    const x = side * half;
    // Cimaise et filet au-dessus du soubassement, corniche en haut du mur.
    trims.push(box(0.06, WALL.railHeight, length, x - side * 0.03, WALL.dadoTop, midZ));
    fillets.push(box(0.066, 0.012, length, x - side * 0.033, WALL.dadoTop + WALL.railHeight / 2 + 0.006, midZ));
    trims.push(box(0.26, 0.2, length, x - side * 0.13, top - 0.1, midZ));
    trims.push(box(0.16, 0.1, length, x - side * 0.08, top - 0.25, midZ));
    fillets.push(box(0.17, 0.014, length, x - side * 0.085, top - 0.31, midZ));
    for (let k = 0; k <= GALLERY.perSide; k++) {
      const z = GALLERY.firstZ + GALLERY.module / 2 - k * GALLERY.module;
      pilasters.push(box(0.07, top - 0.3 - WALL.dadoTop - 0.04, 0.16, x - side * 0.035, (top - 0.3 + WALL.dadoTop + 0.04) / 2, z));
    }
  }
  // Encadrement de la fenêtre du fond.
  fillets.push(flat(new THREE.TorusGeometry(GALLERY.window.radius + 0.02, 0.035, 10, 72).translate(0, GALLERY.window.y, GALLERY.farZ + 0.03)));
  trims.push(flat(new THREE.TorusGeometry(GALLERY.window.radius + 0.16, 0.1, 10, 72).translate(0, GALLERY.window.y, GALLERY.farZ + 0.02)));
  // Derrière le portail, une niche en plein cintre : la même tenture que les murs de la nef, dans un bandeau
  // de pierre cerné de laiton. L’anneau ne se détache plus sur un mur nu (critiques n° 5 et n° 6).
  const NICHE = {half: 3.1, foot: WALL.dadoTop, spring: 2.6, band: 0.22};
  const arch = (reach, foot = NICHE.foot) => {
    const outline = new THREE.Shape();
    outline.moveTo(-reach, foot);
    outline.lineTo(reach, foot);
    outline.lineTo(reach, NICHE.spring);
    outline.absarc(0, NICHE.spring, reach, 0, Math.PI, false);
    outline.lineTo(-reach, foot);
    return outline;
  };
  const nicheBack = flat(new THREE.ShapeGeometry(arch(NICHE.half), 40));
  for (let i = 0, uv = nicheBack.attributes.uv, at = nicheBack.attributes.position; i < uv.count; i++) uv.setXY(i, at.getX(i) / DAMASK.w + 0.5, at.getY(i) / DAMASK.h);
  merged([nicheBack.rotateY(Math.PI).translate(0, 0, GALLERY.nearZ - 0.012)], damask, "galerie-niche", {light: "wall"});
  const surround = arch(NICHE.half + NICHE.band, NICHE.foot - 0.001);
  surround.holes.push(arch(NICHE.half));
  trims.push(flat(new THREE.ExtrudeGeometry(surround, {depth: 0.05, bevelEnabled: false, curveSegments: 40})).rotateY(Math.PI).translate(0, 0, GALLERY.nearZ));
  fillets.push(flat(new THREE.TorusGeometry(NICHE.half + 0.012, 0.018, 8, 64, Math.PI).translate(0, NICHE.spring, GALLERY.nearZ - 0.055)));
  for (const side of [-1, 1]) fillets.push(box(0.036, NICHE.spring - NICHE.foot, 0.036, side * (NICHE.half + 0.012), (NICHE.spring + NICHE.foot) / 2, GALLERY.nearZ - 0.055));
  // Une lueur chaude au fond de la niche, derrière l’anneau : le passage s’annonce de loin.
  const nicheGlow = new THREE.MeshBasicMaterial({
    map: gradient(64, 64, (ctx, w, h) => {
      const fall = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      fall.addColorStop(0, "#fff");
      fall.addColorStop(0.55, "#555");
      fall.addColorStop(1, "#000");
      ctx.fillStyle = fall;
      ctx.fillRect(0, 0, w, h);
    }),
    color: 0x000000,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(NICHE.half * 2, NICHE.half * 2), nicheGlow);
  halo.name = "galerie-niche-lueur";
  halo.rotation.y = Math.PI;
  halo.position.set(0, RING.y + RING.platform.top + 0.3, GALLERY.nearZ - 0.02);
  halo.renderOrder = 2;
  scene.add(halo);
  merged(trims, trimStone, "galerie-trims", {light: "wall"});
  merged(fillets, brass, "galerie-fillets");
  merged(pilasters, stone, "galerie-pilasters", {light: "wall"});
  // Vitre de la fenêtre ronde : un verre à peine bleuté, qui retient l’éclat du ciel bas et laisse la planète
  // se détacher en plein jour.
  const pane = new THREE.Mesh(
    new THREE.CircleGeometry(GALLERY.window.radius + 0.01, 64),
    new THREE.MeshBasicMaterial({color: new THREE.Color(0.7, 0.8, 0.93), transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, fog: false, toneMapped: false})
  );
  pane.name = "galerie-window-pane";
  pane.position.set(0, GALLERY.window.y, GALLERY.farZ - 0.03);
  pane.renderOrder = 1;
  scene.add(pane);

  /* ---------- Voûte surbaissée, ouverte au sommet par une longue verrière ---------- */
  const rise = GALLERY.vaultRise;
  const reach = Math.acos(lane / half);
  const arc = (scale, steps = 12) => Array.from({length: steps + 1}, (_, i) => {
    const angle = reach * i / steps;
    return {x: Math.cos(angle) * half * scale, y: top + Math.sin(angle) * rise * scale};
  });
  /** Bande de voûte entre deux profils, du mur à la verrière, de chaque côté. */
  function band(profileA, zA, profileB, zB) {
    const positions = [];
    const uvs = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < profileA.length - 1; i++) {
        const a = profileA[i];
        const b = profileA[i + 1];
        const c = profileB[i + 1];
        const d = profileB[i];
        const steps = profileA.length - 1;
        // `u` : du mur à la verrière ; `v` : le long de la nef, en mètres.
        const quad = [[a.x, a.y, zA, i / steps], [b.x, b.y, zA, (i + 1) / steps], [c.x, c.y, zB, (i + 1) / steps], [d.x, d.y, zB, i / steps]];
        for (const index of [0, 1, 2, 0, 2, 3]) {
          positions.push(side * quad[index][0], quad[index][1], quad[index][2]);
          // Les caissons se calent sur les arcs doubleaux.
          uvs.push(quad[index][3] * COFFERS.across, (quad[index][2] - GALLERY.firstZ - GALLERY.module / 2) / COFFERS.length);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
  }
  const shell = arc(1);
  // Voûte à caissons : un panneau en creux répété, avec sa rosette de laiton.
  const cofferMap = gradient(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#f3eee4";
    ctx.fillRect(0, 0, w, h);
    const inset = 30;
    const well = ctx.createLinearGradient(inset, inset, w - inset, h - inset);
    well.addColorStop(0, "#d6cdbd");
    well.addColorStop(0.5, "#e2dacb");
    well.addColorStop(1, "#ebe4d6");
    ctx.fillStyle = well;
    ctx.fillRect(inset, inset, w - inset * 2, h - inset * 2);
    // L’arête dans l’ombre, l’arête dans la lumière.
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(120, 104, 82, 0.55)";
    ctx.beginPath();
    ctx.moveTo(inset, h - inset);
    ctx.lineTo(inset, inset);
    ctx.lineTo(w - inset, inset);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 252, 244, 0.9)";
    ctx.beginPath();
    ctx.moveTo(w - inset, inset);
    ctx.lineTo(w - inset, h - inset);
    ctx.lineTo(inset, h - inset);
    ctx.stroke();
    const rose = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, 13);
    rose.addColorStop(0, "#d9b869");
    rose.addColorStop(0.7, "#b8934a");
    rose.addColorStop(1, "rgba(184, 147, 74, 0)");
    ctx.fillStyle = rose;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 13, 0, Math.PI * 2);
    ctx.fill();
  });
  cofferMap.colorSpace = THREE.SRGBColorSpace;
  cofferMap.wrapS = THREE.RepeatWrapping;
  cofferMap.wrapT = THREE.RepeatWrapping;
  cofferMap.anisotropy = mobile ? 2 : 8;
  vaultPlaster.map = cofferMap;
  vaultPlaster.color.set(0xf6f1e8);
  const vault = [band(shell, GALLERY.nearZ, shell, GALLERY.farZ)];
  const lunettes = [];
  // Les deux tympans, au-dessus des murs du bout.
  for (const z of [GALLERY.nearZ, GALLERY.farZ]) {
    const lunette = new THREE.Shape();
    lunette.moveTo(-half, top);
    lunette.lineTo(half, top);
    for (const point of shell.slice(1)) lunette.lineTo(point.x, point.y);
    for (const point of [...shell].reverse().slice(0, -1)) lunette.lineTo(-point.x, point.y);
    lunette.closePath();
    lunettes.push(flat(new THREE.ShapeGeometry(lunette)).translate(0, 0, z));
  }
  merged(vault, vaultPlaster, "galerie-vault", {light: "vault"});
  merged(lunettes, ribStone, "galerie-lunettes", {light: "vault"});
  // Arcs doubleaux, tous les deux modules.
  const ribs = [];
  const inner = arc(0.965);
  for (let z = GALLERY.firstZ + GALLERY.module / 2; z > GALLERY.farZ; z -= GALLERY.module * 2) {
    ribs.push(band(inner, z - 0.17, inner, z + 0.17), band(shell, z - 0.17, inner, z - 0.17), band(inner, z + 0.17, shell, z + 0.17));
  }
  merged(ribs, ribStone, "galerie-ribs", {light: "vault"});
  // Verrière : deux rives de pierre, des petits bois de bronze.
  const crown = shell[shell.length - 1].y;
  const curbs = [];
  const bars = [];
  for (const side of [-1, 1]) curbs.push(box(0.16, 0.22, length, side * (lane + 0.02), crown + 0.05, midZ));
  for (let z = GALLERY.nearZ - 0.75; z > GALLERY.farZ; z -= 1.5) bars.push(box(lane * 2, 0.045, 0.05, 0, crown + 0.1, z));
  bars.push(box(0.05, 0.05, length, 0, crown + 0.11, midZ));
  merged(curbs, ribStone, "galerie-curbs", {light: "vault"});
  merged(bars, bronze, "galerie-skylight");

  /* ---------- Ombre sous le portail, gorge lumineuse au-dessus de la corniche ---------- */
  const blot = add(
    new THREE.CircleGeometry(4.4, 48).rotateX(-Math.PI / 2).translate(GALLERY.portal.x, 0.007, GALLERY.portal.z),
    new THREE.MeshBasicMaterial({color: 0x1a130c, alphaMap: app.softGlowMap(), transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}),
    "galerie-blot",
    {receive: false}
  );
  blot.renderOrder = 1;
  const cove = new THREE.MeshStandardMaterial({color: 0xd8ccb6, emissive: 0xffc27a, emissiveIntensity: 0, roughness: 0.6});
  app.nightGlow.push({material: cove, max: 1.3});
  merged([-1, 1].map(side => box(0.05, 0.05, length - 0.4, side * (half - 0.2), top + 0.03, midZ)), cove, "galerie-cove", {receive: false});

  /* ---------- Les modules : un panneau de plâtre, ses cadres, sa plaque ---------- */
  const modules = galleryModules();
  const panels = [];
  const plates = [];
  const PLATE = {w: 0.6, h: 0.075, cols: 2, cellW: 512, cellH: 64};
  const plateSheet = document.createElement("canvas");
  plateSheet.width = PLATE.cols * PLATE.cellW;
  plateSheet.height = Math.ceil(modules.length / PLATE.cols) * PLATE.cellH;
  const plateCtx = plateSheet.getContext("2d");
  plateCtx.fillStyle = "#c6a15a";
  plateCtx.fillRect(0, 0, plateSheet.width, plateSheet.height);
  plateCtx.fillStyle = "#3a2a12";
  plateCtx.textAlign = "center";
  plateCtx.font = "600 27px Georgia";
  const centreY = DISPLAY.bottom + DISPLAY.height / 2;
  /** Case de chaque plaque sur la planche commune, et son texte d’origine : un mur peint pour un visiteur la regrave. */
  const plateCells = new Map();
  /** La texture des plaques, créée une fois tous les murs gravés. */
  let plateMap = null;
  /** Grave un texte sur une plaque de laiton (sa case de la planche). */
  function engrave(col, row, label) {
    plateCtx.fillStyle = "#c6a15a";
    plateCtx.fillRect(col * PLATE.cellW, row * PLATE.cellH, PLATE.cellW, PLATE.cellH);
    plateCtx.fillStyle = "#3a2a12";
    plateCtx.fillText(label, col * PLATE.cellW + PLATE.cellW / 2, row * PLATE.cellH + PLATE.cellH / 2 + 9, PLATE.cellW - 24);
  }
  /** Regrave la plaque d’un mur : les mots du visiteur, ou le texte d’origine quand `label` est vide. */
  function engravePlate(id, label = "") {
    const cell = plateCells.get(id);
    if (!cell) return;
    engrave(cell.col, cell.row, label || cell.label);
    if (plateMap) plateMap.needsUpdate = true;
  }
  /** Plan vertical posé contre le mur d’un module, face à la nef ; `u` croît vers la droite de qui regarde. */
  const onWall = (module, w, h, along, y, out) => flat(new THREE.PlaneGeometry(w, h))
    .rotateY(module.nx * Math.PI / 2)
    .translate(module.x + module.nx * out, y, module.z + module.uz * along);
  const entries = new Map();
  /** Le cadre d’un emplacement : celui de la grille tant qu’il est libre, à la forme de l’image une fois accroché. */
  const frameOf = (entry, slot) => {
    const size = entry.rects.get(slot.ordinal);
    return size ? {ordinal: slot.ordinal, y: slot.y, z: slot.z, w: size.w, h: size.h} : slot;
  };
  /**
   * Ce que propose un mur, en lignes courtes : le prix d’abord, puis les cadres, puis l’exemple accroché
   * s’il y en a un. Les tarifs sont ceux du modèle commercial, toujours présentés comme une démonstration.
   */
  const offerText = (module, offer, slot) => {
    const lines = [t("gallery.price", {monthly: money.format(offer.monthly), annual: money.format(offer.annual)})];
    // Une œuvre signée s’annonce d’abord : son titre et le nom de l’artiste, comme sur un vrai cartel.
    const held = entries.get(module.id);
    const caption = held?.arts.has(slot.ordinal) ? held.captions.get(slot.ordinal) : null;
    if (caption?.text) lines.unshift(caption.title ? t("gallery.signedBy", {title: caption.title, name: caption.text}) : t("gallery.signedName", {name: caption.text}));
    const vars = {count: offer.count, n: slot.ordinal, total: offer.count, w: metres.format(slot.w), h: metres.format(slot.h)};
    // Deuxième ligne, celle qui reste visible sur un cartel replié : le cadre choisi, et qu’il est libre —
    // ou que c’est l’image du visiteur qui s’y essaie.
    const yours = Boolean(held?.arts.has(slot.ordinal));
    if (offer.count > 1) lines.push(yours ? t("gallery.frameYours", vars) : t("gallery.frameChosen", vars));
    else lines.push(yours ? t("gallery.framesOneYours", vars) : t("gallery.framesOne", vars));
    const example = galleryExample(module.number);
    // L’exemple n’est annoncé que tant qu’il est au mur : l’image du visiteur peut avoir pris sa place.
    if (example && !entries.get(module.id)?.arts.has(example.slot)) lines.push(t("gallery.example", {title: app.lang === "en" ? example.en : example.fr, artist: example.artist}));
    // Le cadre choisi porte un tableau de la collection du musée : on le dit, et on dit que la place reste libre.
    const owned = held?.collection.get(slot.ordinal);
    if (owned?.mesh.visible) lines.push(t("gallery.collection", {word: owned.word}));
    return lines.join("\n");
  };
  /** La composition d’exemple d’un mur sur mesure, ses toiles placées sur le mur ; rien pour un mur à cadres. */
  const bespokeOf = module => {
    const item = module.partner ? GALLERY_BESPOKE.find(entry => entry.module === module.number) : null;
    const layout = item && galleryBespokeLayout(item.kind);
    if (!layout) return null;
    const slots = layout.panels.map((panel, index) => ({ordinal: index + 1, y: DISPLAY.bottom + panel.bottom + panel.h / 2, z: module.z + module.uz * panel.along, w: panel.w, h: panel.h}));
    // `word` reste le mot de l’exemple du musée (c’est lui que peint le musée) ; ce que le visiteur fait
    // peindre sur ce mur est gardé à part, dans `said`.
    return {...item, layout, slots, mesh: null, painted: null, tried: null, said: "", note: "", work: null};
  };
  /**
   * Ce que dit le cartel d’un mur sur mesure : l’invitation, puis ce qui y est accroché — l’exemple peint par le
   * musée et l’usage qu’il illustre, ou l’image du visiteur s’il l’a essayée — et enfin comment cela se demande.
   */
  const bespokeText = module => {
    const item = GALLERY_BESPOKE.find(entry => entry.module === module.number);
    const lines = [t("gallery.partnerText")];
    if (item) {
      // Deuxième ligne, visible sur un cartel replié : à quoi sert ce mur, et qu’il se demande sur devis.
      lines.push(t("gallery.bespokeFor", {use: t(`gallery.use.${item.use}`)}));
      const kind = t(`gallery.bespoke.${item.kind}`);
      const shown = entries.get(module.id)?.bespoke;
      if (shown?.said) lines.push(t("gallery.bespokePainted", {kind, word: shown.said}) + (shown.note ? " " + shown.note : ""));
      else lines.push(shown?.tried ? t("gallery.bespokeTried", {kind}) : t("gallery.bespokeExample", {kind, use: t(`gallery.use.${item.use}`), word: item.word}));
    }
    lines.push(t("gallery.bespokeQuote"));
    return lines.join("\n");
  };
  /** Moulure dorée d’un cadre : quatre côtés coupés d’onglet, au profil de `PROFILE`. */
  function moulding(module, slot, bar) {
    const depth = bar * 0.82;
    const positions = [];
    const uvs = [];
    const hw = slot.w / 2;
    const hh = slot.h / 2;
    for (let side = 0; side < 4; side++) {
      const flat = side % 2 === 0;
      const reach = flat ? hw : hh;
      const away = flat ? hh : hw;
      const sign = side < 2 ? 1 : -1;
      for (let i = 0; i < PROFILE.length - 1; i++) {
        const [u0, v0] = PROFILE[i];
        const [u1, v1] = PROFILE[i + 1];
        const corners = [
          [-(reach - u0 * bar), away - u0 * bar, v0 * depth, 0],
          [reach - u0 * bar, away - u0 * bar, v0 * depth, 0],
          [reach - u1 * bar, away - u1 * bar, v1 * depth, 1],
          [-(reach - u1 * bar), away - u1 * bar, v1 * depth, 1]
        ];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const [along, across, out, step] = corners[k];
          const right = flat ? along : sign * across;
          const up = flat ? sign * across : along;
          positions.push(module.x + module.nx * (PANEL + out), slot.y + up, slot.z + module.uz * right);
          uvs.push(along * 2.4, (i + step) / PROFILE.length);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
  }
  /**
   * Ombre portée d’un cadre : quatre bandes autour de lui, jamais derrière la toile. Elle déborde peu sur les
   * côtés et en haut, davantage en bas. Les bords extérieurs s’estompent (`v` = 0), le bord du cadre est plein.
   */
  function frameShadow(module, slot) {
    const side = 0.07;
    const above = 0.03;
    const below = 0.2;
    const hw = slot.w / 2;
    const hh = slot.h / 2;
    const along = (slot.z - module.z) * module.uz;
    const inset = 0.03;
    // Chaque bande : [droite0, haut0, droite1, haut1] du rectangle, et le côté qui s’estompe.
    const bands = [
      [-hw - side, -hh - below, hw + side, -hh + inset, "bottom"],
      [-hw - side, hh - inset, hw + side, hh + above, "top"],
      [-hw - side, -hh + inset, -hw + inset, hh - inset, "left"],
      [hw - inset, -hh + inset, hw + side, hh - inset, "right"]
    ];
    return bands.map(([r0, u0, r1, u1, fade]) => {
      const geometry = onWall(module, r1 - r0, u1 - u0, along + (r0 + r1) / 2, slot.y + (u0 + u1) / 2, PANEL + 0.003);
      const uv = geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const x = uv.getX(i);
        const y = uv.getY(i);
        // La texture est pleine au milieu (0,5) et nulle au bord (0) : on n’en prend qu’une moitié.
        const k = fade === "bottom" ? y : fade === "top" ? 1 - y : fade === "left" ? x : 1 - x;
        uv.setXY(i, 0.5, k * 0.5);
      }
      return geometry;
    });
  }
  /** Distance du mur à la toile d’un cadre : au fond de la feuillure de sa moulure. */
  const canvasOut = bar => PANEL + bar * 0.82 * 0.24;
  modules.forEach((module, index) => {
    const number = String(module.number).padStart(2, "0");
    const slots = gallerySlots(module);
    // La tenture garde l’échelle de son motif d’un panneau à l’autre : ses coordonnées sont en mètres.
    // Un mur sur mesure monte vers la corniche : sa tenture aussi.
    const reach = module.partner ? GALLERY_BESPOKE_HEIGHT : DISPLAY.height;
    const middle = DISPLAY.bottom + reach / 2;
    const panel = box(0.03, reach + 0.26, DISPLAY.width - 0.16, module.x + module.nx * 0.015, middle, module.z);
    for (let i = 0; i < panel.attributes.uv.count; i++) {
      panel.attributes.uv.setXY(i, (panel.attributes.position.getZ(i) - module.z) / DAMASK.w + 0.5, (panel.attributes.position.getY(i) - centreY) / DAMASK.h + 0.5);
    }
    panels.push(panel);
    // Plaque de laiton sous le panneau : numéro du mur et format.
    const bespokeUse = module.partner ? GALLERY_BESPOKE.find(entry => entry.module === module.number)?.use : "";
    const label = module.partner
      ? t("gallery.partnerPlate", {n: number, use: bespokeUse ? t(`gallery.useShort.${bespokeUse}`) : ""}).replace(/ · $/, "")
      : t("gallery.plate", {n: number, format: t(`format.${module.formatId}`)});
    const col = index % PLATE.cols;
    const row = Math.floor(index / PLATE.cols);
    engrave(col, row, label);
    plateCells.set(module.id, {col, row, label});
    // La plaque se pose sur la tenture, sous les cadres, comme un cartel de musée : plus bas, la cimaise du
    // soubassement la cachait à moitié. Celle d’un mur sur mesure est deux fois plus grande : elle dit l’usage
    // du mur, puis porte les mots du visiteur quand le musée peint le mur pour lui — elle se lit sur une photo.
    const plate = module.partner
      ? onWall(module, PLATE.w * 2, PLATE.h * 2, 0, DISPLAY.bottom + 0.04, PANEL + 0.008)
      : onWall(module, PLATE.w, PLATE.h, 0, DISPLAY.bottom - 0.02, PANEL + 0.008);
    const plateUv = plate.attributes.uv;
    const rows = plateSheet.height / PLATE.cellH;
    for (let i = 0; i < plateUv.count; i++) {
      plateUv.setXY(i, (col + plateUv.getX(i)) / PLATE.cols, 1 - (row + 1 - plateUv.getY(i)) / rows);
    }
    plates.push(plate);

    /* L’arrêt devant ce mur. */
    const offer = module.partner ? null : galleryOffer(module.formatId);
    // Le mur propose d’abord un cadre vraiment vide (la collection du musée peut occuper le premier).
    const first = slots[galleryFirstFree(module) - 1] || slots[0];
    const exhibit = {
      id: module.id,
      kind: "wall",
      number,
      title: module.partner ? t("gallery.partnerTitle", {n: number}) : t("gallery.wall", {n: number, format: t(`format.${module.formatId}`)}),
      artist: module.partner ? bespokeText(module) : offerText(module, offer, first),
      w: DISPLAY.width,
      h: reach,
      x: module.x,
      y: middle,
      z: module.z,
      lookX: module.x + module.nx * 2.4,
      lookZ: module.z,
      filled: false,
      noClip: true,
      noReserve: module.partner
    };
    if (module.partner) {
      exhibit.kindLabel = t("kind.partner");
      exhibit.noCount = true;
      // Haut de 3,70 m : on recule davantage pour le voir entier, surtout sur un téléphone tenu droit.
      exhibit.standMax = 8.2;
      // Un mur entier se demande : la fiche s’ouvre sur une demande sur mesure. Avant cela, le visiteur peut y
      // voir sa propre image, en grand, à la place de l’exemple : rien ne quitte son appareil.
      const tryOn = () => app.pickImage(texture => hangBespoke(module.id, texture));
      // L’usage que ce mur illustre (un lancement, un hommage, un mariage, une naissance) : il nomme ses boutons
      // et arrive coché dans la demande.
      const use = GALLERY_BESPOKE.find(entry => entry.module === module.number)?.use || "lancement";
      const ask = () => {
        const shown = entries.get(module.id)?.bespoke;
        // La demande dit ce que le visiteur a essayé : le mur, sa composition, et le mot qu’il y a fait peindre.
        let what = shown?.tried ? t("gallery.bespokeWhat", {wall: number, kind: t(`gallery.bespoke.${shown.kind}`)}) : "";
        if (what && shown.said) what += t("gallery.bespokeWhatWord", {word: shown.said}) + (shown.note ? " — " + shown.note : "");
        // La fiche reprend ce que le mur sait déjà : le projet est écrit d’avance (une phrase à corriger, pas une
        // page blanche), et la date vient de la dédicace quand elle se lit comme une date.
        const kind = t(`gallery.bespoke.${entries.get(module.id)?.bespoke?.kind || "toile"}`);
        const project = t(`gallery.bespokeProject.${use}`, {kind: kind[0].toUpperCase() + kind.slice(1)})
          + (shown?.said ? t("gallery.bespokeProjectWord", {word: shown.said}) : shown?.tried ? t("gallery.bespokeProjectImage") : "") + ".";
        const when = shown?.said && looksLikeDate(shown.note) ? shown.note : "";
        // Pour un lancement, le mot peint est un nom ou une marque : il arrive dans « Nom ou marque ».
        const brand = use === "lancement" && shown?.said ? shown.said : "";
        // Le mur peint se rouvre d’un lien : la demande le porte, pour que le musée voie ce que le visiteur a vu.
        const wall = shown?.said ? wallLink(module.id, shown.said, shown.note, location.href) : "";
        return app.openReserve ? app.openReserve({kind: "special", what, use, project, when, brand, wall}) : location.assign("./#prereservation");
      };
      // Troisième chemin, sans image : un prénom, deux prénoms ou un mot, et le musée peint tout le mur pour le
      // visiteur, sous ses yeux. La fiche du cartel sert à l’écrire (même filtre des mots que partout).
      const write = () => {
        const shown = entries.get(module.id)?.bespoke;
        app.openCaption(exhibit, {
          labels: {title: t(`gallery.bespokeWord.${use}`), text: t("gallery.bespokeNote"), save: t("gallery.bespokePaint"), hint: t("gallery.bespokeWordHint")},
          value: shown?.said ? {title: shown.said, text: shown.note} : null,
          save: asked => paintBespoke(module.id, asked.title, asked.text)
        });
      };
      // Signer l’image essayée sur ce mur (pour son affiche) : le titre de l’œuvre et le nom de l’artiste.
      exhibit.captionLabels = {title: t("caption.artworkTitle"), text: t("caption.artistName")};
      exhibit.onCaption = () => {};
      // L’affiche du mur : la composition entière, en deux dimensions, avec ce qui y est accroché — l’image du
      // visiteur (qu’il signe d’abord) ou le mur peint à ses mots (les mots suffisent : rien à signer).
      exhibit.posterImage = () => bespokePoster(entries.get(module.id));
      exhibit.poster = () => {
        const shown = entries.get(module.id)?.bespoke;
        if (!shown?.said) return null;
        return {
          name: shown.said,
          plate: shown.note && shown.note.length <= 30 ? t("gallery.bespokePlate", {word: shown.said, note: shown.note}) : shown.said,
          kicker: t("poster.wallKicker"),
          foot: t("poster.wallFoot"),
          note: t("poster.wallNote"),
          // Le code de l’affiche repeint ce mur, aux mêmes mots, chez qui le scanne.
          link: wallLink(module.id, shown.said, shown.note, location.href)
        };
      };
      const poster = {label: t("poster.make"), run: () => app.sharePoster(exhibit), icon: "cadre", primary: true};
      exhibit.pickAlways = true;
      exhibit.pick = tryOn;
      exhibit.actions = () => {
        const shown = entries.get(module.id)?.bespoke;
        if (!shown?.tried) {
          return [
            {label: t(`gallery.bespokeWrite.${use}`), short: t(`short.write.${use}`), run: write, icon: "plume", primary: true},
            // « Demander » est la raison d’être de ce mur : il reste sous le doigt sur téléphone, l’image passe
            // derrière « Plus ».
            {label: t("gallery.partnerAsk"), short: t("short.ask"), run: ask, icon: "place"},
            {label: t("gallery.try"), short: t("short.try"), run: tryOn, icon: "image"}
          ];
        }
        // Après l’essai : l’affiche du mur et la demande restent les deux gestes visibles sur téléphone.
        return [
          poster,
          {label: t("gallery.bespokeAsk"), short: t("short.ask"), run: ask, icon: "place"},
          // Un mur peint se partage par un lien qui le repeint, aux mêmes mots, chez qui l’ouvre.
          ...(shown.said ? [{label: t("gallery.bespokeShare"), short: t("action.share"), run: () => app.shareLink(wallLink(module.id, shown.said, shown.note, location.href), t("gallery.bespokeShareText", {word: shown.said}), t("gallery.bespokeShared")), icon: "partager"}] : []),
          {label: shown.said ? t("gallery.bespokeRewrite") : t(`gallery.bespokeWrite.${use}`), short: shown.said ? t("short.rewrite") : t(`short.write.${use}`), run: write, icon: "plume"},
          {label: shown.said ? t("gallery.try") : t("gallery.change"), short: shown.said ? t("short.try") : t("short.change"), run: tryOn, icon: "image"},
          {label: t("gallery.bespokeBack"), run: () => unhangBespoke(module.id), icon: "cadre"}
        ];
      };
    } else {
      const choose = () => app.pickImage(texture => hang(module.id, texture));
      // Toucher un cadre le choisit ; toucher le cadre déjà choisi ouvre le choix de l’image.
      const touched = point => point ? gallerySlotAt(module, point.y, point.z) : 0;
      exhibit.pickAlways = true;
      exhibit.pick = point => {
        const entry = entries.get(module.id);
        const ordinal = touched(point);
        if (ordinal && ordinal !== entry.chosen) select(module.id, ordinal);
        else if (ordinal || !point) choose();
      };
      exhibit.aim = point => {
        const ordinal = touched(point);
        if (ordinal) select(module.id, ordinal);
      };
      exhibit.noReserve = true;
      // Signer : le titre de l’œuvre et le nom de l’artiste, pour le cadre choisi. Ils restent sur l’appareil.
      exhibit.captionLabels = {title: t("caption.artworkTitle"), text: t("caption.artistName")};
      exhibit.onCaption = caption => {
        const entry = entries.get(module.id);
        entry.captions.set(entry.chosen, caption);
        exhibit.artist = offerText(module, offer, entry.slots[entry.chosen - 1]);
      };
      // L’affiche se compose en deux dimensions à partir de l’image essayée dans le cadre choisi.
      exhibit.posterImage = () => {
        const entry = entries.get(module.id);
        const image = entry.arts.get(entry.chosen)?.mesh.material.map?.image;
        return image ? {image} : null;
      };
      // Faute d’image lisible, l’affiche cadre l’œuvre de face, à la bonne distance pour un format vertical.
      exhibit.posterView = () => {
        const entry = entries.get(module.id);
        const slot = frameOf(entry, entry.slots[entry.chosen - 1]);
        const distance = Math.min(half * 2 - 1.6, Math.max(1.3, slot.w * 2.15, slot.h * 1.55));
        // À hauteur du cadre et bien de face : pas de perspective fuyante sur l’affiche.
        return {x: module.x + module.nx * distance, z: slot.z, yaw: module.nx * Math.PI / 2, pitch: 0, lift: slot.y - EYE};
      };
      exhibit.actions = () => {
        const entry = entries.get(module.id);
        const slot = entry.slots[entry.chosen - 1];
        // La pré-réservation porte le cadre précis : son mur, son rang, sa référence, son tarif de démonstration.
        const what = t("gallery.reserveWhat", {wall: number, n: slot.ordinal, id: slot.id, price: money.format(offer.monthly)});
        const show = t("gallery.reserveShow", {wall: number, n: slot.ordinal, price: money.format(offer.monthly)});
        const signed = Boolean(entry.captions.get(slot.ordinal)?.text);
        const reserve = {label: t("gallery.reserve"), short: t("short.reserve"), run: () => (app.openReserve ? app.openReserve({what, show, kind: "wall"}) : location.assign("./#prereservation")), icon: "place"};
        // Avant l’essai : essayer, puis réserver. Une fois l’image accrochée : l’affiche (elle fait signer l’œuvre)
        // et la réservation restent les deux gestes visibles sur téléphone ; le reste suit.
        if (!exhibit.filled) return [{label: t("gallery.try"), short: t("short.try"), run: choose, icon: "image", primary: true}, reserve];
        return [
          {label: t("poster.make"), run: () => app.sharePoster(exhibit), icon: "cadre", primary: true},
          reserve,
          {label: t("action.share"), run: () => app.shareWork(exhibit), icon: "partager"},
          ...(signed ? [{label: t("gallery.sign"), run: () => app.openCaption(exhibit), icon: "plume"}] : []),
          {label: t("gallery.change"), short: t("short.change"), run: choose, icon: "image"}
        ];
      };
    }
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(DISPLAY.width, reach + 0.5), new THREE.MeshBasicMaterial({visible: false}));
    hit.rotation.y = module.nx * Math.PI / 2;
    hit.position.set(module.x + module.nx * 0.07, middle - 0.1, module.z);
    hit.userData.exhibit = exhibit;
    scene.add(hit);
    app.clickables.push(hit);
    app.exhibits.set(module.id, exhibit);
    const entry = {module, exhibit, offer, slots, chosen: galleryFirstFree(module), bar: module.partner ? GALLERY_BESPOKE_BAR : BAR[module.formatId], arts: new Map(), captions: new Map(), rects: new Map(), example: null, collection: new Map(), bespoke: bespokeOf(module)};
    entries.set(module.id, entry);
    // Le texte du cartel se lit au moment où il s’affiche : il suit ce qui est accroché (un tableau du musée
    // peint entre-temps, l’image du visiteur) sans attendre qu’on touche un cadre.
    Object.defineProperty(exhibit, "artist", {
      configurable: true,
      enumerable: true,
      get: () => (module.partner ? bespokeText(module) : offerText(module, offer, entry.slots[entry.chosen - 1] || first)),
      set() {}
    });
    state.slots += slots.length;
  });
  state.modules = modules.length;
  merged(panels, damask, "galerie-panels", {light: "wall"});

  /* ---------- Cadres, ombres et appliques : tout ce qui suit la forme d’un cadre et ce qu’il porte ---------- */
  // La lumière d’une applique : forte sous la lampe, elle s’évase et s’éteint vers le bas et sur les côtés.
  const poolMap = gradient(64, 128, (ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const down = y / (h - 1);
      const fall = (1 / (1 + 7 * down * down)) * (1 - ramp(down, 0.8, 1)) * ramp(down, 0, 0.03);
      const spread = 0.17 + 0.3 * down;
      for (let x = 0; x < w; x++) {
        const side = Math.abs(x / (w - 1) - 0.5);
        const value = Math.round(255 * fall * Math.exp(-((side / spread) ** 2)) * (1 - ramp(side, 0.4, 0.5)));
        image.data.set([value, value, value, 255], (y * w + x) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
  });
  // Une lumière multiplie ce qu’elle éclaire : le noir d’un tableau reste noir, la toile et l’or s’illuminent.
  const lightBlend = {transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor};
  const poolMaterial = new THREE.MeshBasicMaterial({map: poolMap, color: 0x000000, ...lightBlend});
  const LAMP = {above: 0.13, out: PANEL + 0.21, radius: 0.017, below: 0.6, wide: 0.9};
  const lampGlow = new THREE.MeshBasicMaterial({color: 0x000000, fog: false});
  // Ombres douces : sous les cadres, sous les bancs.
  const soft = gradient(64, 64, (ctx, w, h) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 9;
    ctx.fillStyle = "#fff";
    ctx.fillRect(12, 12, w - 24, h - 24);
  });
  const shade = new THREE.MeshBasicMaterial({color: 0x05090c, alphaMap: soft, transparent: true, opacity: 0.6, depthWrite: false});
  /** Maillage dont la géométrie se refait quand un cadre change de forme ou qu’une applique s’allume. */
  function living(material, name, light) {
    const mesh = add(new THREE.BufferGeometry(), material, name);
    mesh.frustumCulled = false;
    mesh.visible = false;
    return parts => {
      mesh.geometry.dispose();
      mesh.visible = parts.length > 0;
      if (!parts.length) {
        mesh.geometry = new THREE.BufferGeometry();
        return mesh;
      }
      mesh.geometry = mergeGeometries(parts, false);
      parts.forEach(part => part.dispose());
      if (light) lightUv(mesh.geometry, light);
      return mesh;
    };
  }
  const setFrames = living(gilt, "galerie-frames", "wall");
  const setShadows = living(shade, "galerie-shadows");
  const setLamps = living(brass, "galerie-lamps");
  const setGlows = living(lampGlow, "galerie-lamp-glows");
  const setPools = living(poolMaterial, "galerie-pools");
  /** Ce qu’un emplacement porte en ce moment : l’image du visiteur, sinon le tableau d’exemple, sinon rien. */
  const hungIn = (entry, slot) => entry.arts.has(slot.ordinal) || Boolean(entry.example && entry.example.slot === slot && entry.example.mesh.visible) || Boolean(entry.collection.get(slot.ordinal)?.mesh.visible) || Boolean(entry.bespoke?.mesh?.material.map);
  /**
   * Refait les cadres, leurs ombres et leurs appliques. Une applique par colonne de cadres, au-dessus du plus
   * haut ; elle n’est allumée que si la colonne porte une œuvre : un cadre libre attend dans la pénombre.
   */
  function furnish() {
    const frames = [];
    const shadows = [];
    const lamps = [];
    const glows = [];
    const pools = [];
    let lit = 0;
    for (const entry of entries.values()) {
      const {module, bar} = entry;
      // Un mur sur mesure n’a pas de cadre à réserver : il montre les toiles de sa composition.
      const hung = entry.slots.length ? entry.slots : entry.bespoke?.slots || [];
      if (!hung.length) continue;
      const columns = new Map();
      for (const slot of hung) {
        const frame = frameOf(entry, slot);
        frames.push(moulding(module, frame, bar));
        shadows.push(...frameShadow(module, frame));
        const key = slot.z.toFixed(3);
        if (!columns.has(key)) columns.set(key, []);
        columns.get(key).push({slot, frame});
      }
      for (const column of columns.values()) {
        const head = column.reduce((best, item) => (item.slot.y > best.slot.y ? item : best)).frame;
        const top = head.y + head.h / 2 + LAMP.above;
        const bottom = Math.min(...column.map(item => item.frame.y - item.frame.h / 2)) - LAMP.below;
        const tube = Math.max(0.2, Math.min(1.2, head.w * 0.45));
        const x = module.x + module.nx * LAMP.out;
        lamps.push(flat(new THREE.CylinderGeometry(LAMP.radius, LAMP.radius, tube, 10).rotateX(Math.PI / 2).translate(x, top, head.z)));
        for (const side of [-1, 1]) lamps.push(box(LAMP.out - PANEL, 0.012, 0.012, module.x + module.nx * (PANEL + LAMP.out) / 2, top, head.z + side * tube * 0.3));
        if (!column.some(item => hungIn(entry, item.slot))) continue;
        lit++;
        // Le dessous de la lampe : la fente d’où sort la lumière. Puis la lumière qu’elle pose sur la colonne.
        glows.push(box(0.016, 0.004, tube * 0.9, x, top - LAMP.radius - 0.001, head.z));
        // Sur une composition à plusieurs toiles serrées, la nappe ne déborde pas sur la toile voisine :
        // deux nappes superposées brûlaient le haut des toiles de l’arche.
        const spill = entry.bespoke && columns.size > 1 ? Math.min(LAMP.wide, 0.05) : LAMP.wide;
        pools.push(onWall(module, head.w + spill, top - bottom, (head.z - module.z) * module.uz, (top + bottom) / 2, PANEL + 0.125));
      }
    }
    setFrames(frames);
    setShadows(shadows);
    setLamps(lamps);
    setGlows(glows);
    setPools(pools).renderOrder = 2;
    state.lit = lit;
    app.overlay.dataset.rotondeAppliques = String(lit);
  }
  furnish();

  /* ---------- Ombres de l’architecture : sous la corniche, sous la cimaise, au pied des murs, le long des pilastres ---------- */
  const occlusion = [];
  /** Bande d’ombre posée sur un mur : pleine du côté `full`, estompée de l’autre. */
  const wallShade = (nx, w, h, z, y, out, full) => {
    const geometry = onWall({x: -nx * half, nx, z, uz: -nx}, w, h, 0, y, out);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i);
      const v = uv.getY(i);
      const k = full === "top" ? v : full === "bottom" ? 1 - v : full === "left" ? 1 - x : x;
      uv.setXY(i, 0.5, k * 0.5);
    }
    return geometry;
  };
  const shaftBottom = WALL.dadoTop + 0.04;
  const shaftTop = top - 0.3;
  for (const nx of [1, -1]) {
    occlusion.push(
      wallShade(nx, length, 0.42, midZ, top - 0.31 - 0.21, 0.004, "top"),
      wallShade(nx, length, 0.11, midZ, WALL.dadoTop - WALL.railHeight / 2 - 0.055, 0.004, "top"),
      wallShade(nx, length, 0.3, midZ, 0.15, 0.004, "bottom")
    );
    for (let k = 0; k <= GALLERY.perSide; k++) {
      const z = GALLERY.firstZ + GALLERY.module / 2 - k * GALLERY.module;
      for (const sign of [-1, 1]) {
        occlusion.push(wallShade(nx, 0.14, shaftTop - shaftBottom, z + sign * 0.15, (shaftTop + shaftBottom) / 2, PANEL + 0.004, sign * nx > 0 ? "right" : "left"));
      }
    }
  }
  merged(occlusion, new THREE.MeshBasicMaterial({color: 0x2a1c0e, alphaMap: soft, transparent: true, opacity: 0.34, depthWrite: false}), "galerie-occlusion");
  plateMap = new THREE.CanvasTexture(plateSheet);
  plateMap.colorSpace = THREE.SRGBColorSpace;
  plateMap.anisotropy = mobile ? 2 : 8;
  const plateMaterial = reflect(indoor(new THREE.MeshStandardMaterial({map: plateMap, metalness: 0.7, roughness: 0.38, emissive: 0xffffff, emissiveMap: plateMap, emissiveIntensity: 0})), 1);
  app.nightGlow.push({material: plateMaterial, max: 0.42});
  merged(plates, plateMaterial, "galerie-plates", {receive: false});

  /* ---------- Choisir un cadre, y essayer son image ---------- */
  /** Images d’essai en train d’apparaître dans leur cadre. */
  const fading = new Set();
  const outline = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 1.3, 0.78), transparent: true, opacity: 0.9, toneMapped: true}));
  outline.name = "galerie-choix";
  outline.visible = false;
  outline.frustumCulled = false;
  scene.add(outline);
  let outlined = "";
  // Le temps d’une photo ou d’une affiche, les équerres s’effacent ; elles reviennent à l’image suivante.
  app.on("capture", () => {
    outline.visible = false;
    outlined = "";
  });
  /** Équerres de lumière aux angles du cadre choisi, quand on est devant son mur. */
  function showOutline(entry) {
    const size = entry?.rects.get(entry.chosen);
    const key = entry ? entry.module.id + ":" + entry.chosen + ":" + (size ? size.w.toFixed(3) : "") : "";
    if (key === outlined) return;
    outlined = key;
    outline.visible = Boolean(entry) && entry.slots.length > 1;
    if (!outline.visible) return;
    const {module, bar} = entry;
    const slot = frameOf(entry, entry.slots[entry.chosen - 1]);
    const out = PANEL + bar * 0.82 + 0.004;
    // Quatre équerres de lumière aux angles du cadre, plutôt qu’un rectangle fermé.
    const gap = 0.03;
    const thick = 0.016;
    const arm = Math.min(0.2, slot.w * 0.16, slot.h * 0.16);
    const hw = slot.w / 2 + gap;
    const hh = slot.h / 2 + gap;
    const x = module.x + module.nx * out;
    const parts = [];
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.push(
          box(0.006, thick, arm, x, slot.y + sy * hh, slot.z + sz * (hw - arm / 2 + thick / 2)),
          box(0.006, arm, thick, x, slot.y + sy * (hh - arm / 2 + thick / 2), slot.z + sz * hw)
        );
      }
    }
    outline.geometry.dispose();
    outline.geometry = mergeGeometries(parts, false);
    parts.forEach(part => part.dispose());
  }
  /** Ouverture d’un cadre (ce que l’on voit de la toile), d’après la forme qu’il a en ce moment. */
  const openingOf = (entry, slot) => {
    const frame = frameOf(entry, slot);
    return {w: frame.w - entry.bar * 2 + 0.008, h: frame.h - entry.bar * 2 + 0.008};
  };
  /**
   * Donne au cadre d’un emplacement la forme d’une image (`width` × `height`, en points), le plus grand
   * possible dans l’emplacement, et renvoie la taille de la toile qui le remplit.
   */
  function fitFrame(entry, slot, width, height) {
    entry.rects.set(slot.ordinal, galleryFrameFit(slot, entry.bar, width, height));
    return openingOf(entry, slot);
  }
  /** Choisit un cadre d’un mur : le cartel et le liseré suivent. */
  function select(id, ordinal) {
    const entry = entries.get(id);
    if (!entry || ordinal < 1 || ordinal > entry.slots.length) return;
    entry.chosen = ordinal;
    const {exhibit, module, offer} = entry;
    exhibit.filled = entry.arts.has(ordinal);
    exhibit.caption = entry.captions.get(ordinal) || null;
    exhibit.artist = offerText(module, offer, entry.slots[ordinal - 1]);
    app.overlay.dataset.rotondeCadre = entry.slots[ordinal - 1].id;
    if (app.focused?.id === id) app.showCartel(exhibit);
  }
  /** Pose l’image du visiteur, entière, dans le cadre choisi du mur. Elle reste sur l’appareil. */
  function hang(id, texture) {
    const entry = entries.get(id);
    const slot = entry?.slots[entry.chosen - 1];
    if (!slot) return;
    const {module, bar, exhibit} = entry;
    // Le cadre prend la forme de l’image, dans la place que lui laisse son emplacement : pas de marge perdue.
    const fit = fitFrame(entry, slot, texture.image?.width, texture.image?.height);
    // L’exemple accroché dans ce cadre laisse la place à l’image du visiteur.
    if (entry.example?.slot === slot) entry.example.mesh.visible = false;
    const owned = entry.collection.get(slot.ordinal);
    if (owned) owned.mesh.visible = false;
    let art = entry.arts.get(slot.ordinal);
    if (!art) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(1.32, 1.3, 1.26), toneMapped: true, transparent: true, opacity: 0}));
      mesh.name = "galerie-essai";
      pictures.add(mesh.material);
      if (hungAt > 0) mesh.material.color.setScalar(hungAt);
      mesh.rotation.y = module.nx * Math.PI / 2;
      mesh.position.set(module.x + module.nx * (canvasOut(bar) + 0.006), slot.y, slot.z);
      scene.add(mesh);
      art = {mesh, fade: 0, since: 0};
      entry.arts.set(slot.ordinal, art);
    } else {
      art.mesh.material.map?.dispose?.();
    }
    art.mesh.material.map = texture;
    art.mesh.material.opacity = 0;
    art.mesh.material.needsUpdate = true;
    art.mesh.scale.set(fit.w, fit.h, 1);
    art.fade = 0;
    art.since = performance.now();
    fading.add(art);
    exhibit.filled = true;
    furnish();
    state.tried++;
    app.overlay.dataset.rotondeEssai = id;
    app.overlay.dataset.rotondeEssaiCadre = slot.id;
    exhibit.artist = offerText(module, entry.offer, slot);
    if (app.focused?.id === id) app.showCartel(exhibit);
    app.emit("essai", exhibit);
    app.say(t("gallery.tried"));
  }
  // Venu par le lien d’un mur peint : arrivé devant ce mur, le musée le repeint aux mots du lien (une fois).
  let linked = parseWallLink(location.search, location.hash);
  app.on("arrive", exhibit => {
    if (!linked || exhibit?.id !== linked.id) return;
    const asked = linked;
    linked = null;
    if (entries.get(asked.id)?.bespoke) paintBespoke(asked.id, asked.word, asked.note);
  });
  // Première fois devant un mur à plusieurs cadres : on dit qu’on peut en choisir un.
  let hinted = false;
  app.on("arrive", exhibit => {
    if (hinted || exhibit?.kind !== "wall" || (entries.get(exhibit.id)?.slots.length || 0) < 2) return;
    hinted = true;
    app.say(t("gallery.pickHint"), 5200);
  });

  /* ---------- Œuvres d’exemple : quelques tableaux du domaine public, chargés à la première entrée ---------- */
  let examplesAsked = false;
  function loadExamples() {
    if (examplesAsked) return;
    examplesAsked = true;
    const loader = new THREE.TextureLoader();
    for (const module of modules) {
      const example = galleryExample(module.number);
      const entry = entries.get(module.id);
      const slot = example && entry?.slots[example.slot - 1];
      if (!slot) continue;
      loader.load("./assets/paintings/" + example.file, texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = mobile ? 2 : 8;
        const bar = entry.bar;
        // Le tableau remplit son cadre ; si le visiteur a déjà pris la place, le cadre garde la forme de son image.
        const taken = entry.arts.has(slot.ordinal);
        const fit = taken ? openingOf(entry, slot) : fitFrame(entry, slot, texture.image?.width, texture.image?.height);
        // Un peu plus de lumière qu’à l’écran : dans une nef claire, un tableau ne doit pas paraître éteint.
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: texture, color: new THREE.Color(1.32, 1.3, 1.26), toneMapped: true}));
        mesh.name = "galerie-exemple";
        pictures.add(mesh.material);
        if (hungAt > 0) mesh.material.color.setScalar(hungAt);
        mesh.rotation.y = module.nx * Math.PI / 2;
        mesh.position.set(module.x + module.nx * (canvasOut(bar) + 0.003), slot.y, slot.z);
        mesh.scale.set(fit.w, fit.h, 1);
        // Si le visiteur a déjà posé son image dans ce cadre, l’exemple reste caché.
        mesh.visible = !entry.arts.has(slot.ordinal);
        scene.add(mesh);
        entry.example = {mesh, slot};
        furnish();
        state.examples++;
        app.overlay.dataset.rotondeExemples = String(state.examples);
      }, undefined, () => {
        // Une image manquante laisse simplement son cadre libre.
      });
    }
  }

  /* ---------- Collection d’ouverture : le musée peint ses propres tableaux, un à un, sans gêner la visite ---------- */
  /**
   * Les toiles du musée sont peintes dans des tons clairs : elles reçoivent moins de lumière de salle qu’une
   * huile ancienne, sinon leur applique les brûle.
   */
  const PAINTED_GAIN = 0.66;
  const toPaint = [];
  let underBrush = null;
  let collectionAsked = false;
  let furnishDue = 0;
  const paintSheet = (w, h) => {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    return sheet;
  };
  function askCollection() {
    if (collectionAsked) return;
    collectionAsked = true;
    for (const item of GALLERY_COLLECTION) {
      const module = modules[item.module - 1];
      const entry = module && entries.get(module.id);
      const slot = entry?.slots[item.slot - 1];
      if (slot) toPaint.push({item, entry, slot, module});
    }
    // Les murs sur mesure : une seule grande toile par mur, répartie ensuite sur ses cadres.
    for (const entry of entries.values()) {
      const {bespoke, module} = entry;
      if (bespoke) toPaint.push({item: bespoke, entry, module, slot: {z: module.z, w: bespoke.layout.width, h: bespoke.layout.height}, whole: true});
    }
  }
  /**
   * `share` : part du temps de peinture accordée (1 dans la galerie, moins tant que le visiteur est encore
   * dans la Rotonde, pour que la nef soit prête quand il passe le portail sans rien lui coûter).
   */
  function tickCollection(now, dt, share = 1) {
    if (!underBrush) {
      if (!toPaint.length) return;
      // Le tableau le plus proche du visiteur d’abord.
      let best = 0;
      for (let i = 1; i < toPaint.length; i++) if (Math.abs(toPaint[i].slot.z - app.view.z) < Math.abs(toPaint[best].slot.z - app.view.z)) best = i;
      const next = toPaint.splice(best, 1)[0];
      // Une grande toile reçoit plus de points qu’une petite ; le téléphone peint plus petit.
      const reach = Math.max(next.slot.w, next.slot.h);
      // Une composition monumentale se regarde de loin et de près : elle reçoit davantage de points.
      const most = next.whole ? (mobile ? 512 : 900) : mobile ? 448 : 720;
      // Un mur entier se regarde de près comme de loin : même sur un appareil lent, il n’est jamais une mosaïque.
      const side = app.quality === "legere" ? (next.whole ? 384 : 192) : mobile ? Math.max(192, Math.min(most, reach * 170)) : Math.max(256, Math.min(most, reach * 260));
      const size = next.whole ? galleryBespokeSize(next.entry.bespoke.layout, side) : galleryPaintingSize(next.slot, side);
      const sheet = paintSheet(size.width, size.height);
      // Peint en coulisse : la toile n’est montrée qu’une fois finie.
      underBrush = {...next, sheet, side, work: createPainting(sheet.getContext("2d"), next.item.word, {width: size.width, height: size.height, makeCanvas: paintSheet, live: false, panes: next.whole ? galleryBespokePanes(next.entry.bespoke.layout) : undefined, share: galleryBespokeShares})};
      return;
    }
    // Quelques millisecondes de peinture par image, pas plus : la visite reste fluide pendant que le musée peint.
    // Un appareil lent, dont chaque image dure déjà longtemps, en donne un peu plus sans que cela se voie.
    const until = performance.now() + Math.min(24, Math.max(mobile ? 5 : 7, (Number(dt) || 0) * 120)) * share;
    do underBrush.work.step(120);
    while (!underBrush.work.finished && performance.now() < until);
    if (!underBrush.work.finished) return;
    const {entry, slot, module, sheet, item, whole} = underBrush;
    underBrush = null;
    const texture = new THREE.CanvasTexture(sheet);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = mobile ? 2 : 8;
    app.warmTexture?.(texture);
    if (whole) {
      // L’exemple du musée est prêt. Si le visiteur a déjà posé son image sur ce mur, l’exemple attend en réserve.
      const {bespoke} = entry;
      bespoke.painted = texture;
      if (!bespoke.tried) showBespoke(entry, texture, PAINTED_GAIN, now);
      state.bespoke++;
      app.overlay.dataset.rotondeSurMesure = String(state.bespoke);
      furnishDue = furnishDue || now + 500;
      return;
    }
    // Si le visiteur ou un exemple occupe déjà la place, le tableau reste en réserve.
    const taken = entry.arts.has(slot.ordinal) || entry.example?.slot === slot;
    const fit = taken ? openingOf(entry, slot) : fitFrame(entry, slot, sheet.width, sheet.height);
    // Le tableau n’apparaît pas d’un coup : il monte en une seconde, comme une lampe qu’on allume sur lui.
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: texture, color: new THREE.Color(1.32, 1.3, 1.26), toneMapped: true, transparent: !taken, opacity: taken ? 1 : 0}));
    mesh.name = "galerie-collection";
    mesh.material.userData.gain = PAINTED_GAIN;
    pictures.add(mesh.material);
    if (hungAt > 0) mesh.material.color.setScalar(hungAt * PAINTED_GAIN);
    if (!taken) fading.add({mesh, fade: 0, since: now, solid: true});
    mesh.rotation.y = module.nx * Math.PI / 2;
    mesh.position.set(module.x + module.nx * (canvasOut(entry.bar) + 0.003), slot.y, slot.z);
    mesh.scale.set(fit.w, fit.h, 1);
    mesh.visible = !taken;
    scene.add(mesh);
    entry.collection.set(slot.ordinal, {mesh, word: item.word});
    state.collection++;
    app.overlay.dataset.rotondeCollection = String(state.collection);
    // Cadres, ombres et appliques se refont par petits lots, pas à chaque tableau.
    furnishDue = furnishDue || now + 500;
  }

  /* ---------- Murs sur mesure : une seule image pour tout le mur ---------- */
  /**
   * Ce qu’il faut pour composer l’affiche d’un mur sur mesure : l’image accrochée (celle du visiteur, ou la toile
   * peinte à ses mots) et la composition — la boîte du mur, ses cadres, et la part de l’image que montre chacun.
   * Rien tant que le mur montre l’exemple du musée.
   */
  function bespokePoster(entry) {
    const bespoke = entry?.bespoke;
    const texture = bespoke?.tried;
    if (!texture?.image) return null;
    if (bespoke.said) {
      // Un mur peint se repeint à la taille de l’affiche : agrandie depuis la toile du mur (384 ou 512 points),
      // la peinture y était molle. Même mot, même mur : le tableau est le même, en plus net.
      const size = galleryBespokeSize(bespoke.layout, 1024);
      const sheet = paintSheet(size.width, size.height);
      createPainting(sheet.getContext("2d"), bespoke.said, {width: size.width, height: size.height, makeCanvas: paintSheet, live: false, panes: galleryBespokePanes(bespoke.layout), share: galleryBespokeShares}).step();
      return {image: sheet, composition: galleryBespokeComposition(bespoke.layout, {repeatX: 1, repeatY: 1, offsetX: 0, offsetY: 0})};
    }
    // L’image couvre la composition sans se déformer : la texture en garde le cadrage (`repeat`, `offset`).
    const {repeat, offset} = texture;
    return {image: texture.image, composition: galleryBespokeComposition(bespoke.layout, {repeatX: repeat.x, repeatY: repeat.y, offsetX: offset.x, offsetY: offset.y})};
  }
  /** Durée de la peinture d’un mur écrit par le visiteur (s) : assez pour la voir naître, pas pour attendre. */
  const BESPOKE_PAINT_SECONDS = 5.5;
  /** Les toiles d’un mur sur mesure : chacune montre sa part de l’image, qui continue derrière les écarts. */
  function bespokeCanvas(entry) {
    const {bespoke, bar, module} = entry;
    if (bespoke.mesh) return bespoke.mesh;
    const parts = bespoke.layout.panels.map((panel, index) => {
      const frame = bespoke.slots[index];
      const part = onWall(module, frame.w - bar * 2 + 0.008, frame.h - bar * 2 + 0.008, panel.along, frame.y, canvasOut(bar) + 0.003);
      const uv = part.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, panel.u0 + uv.getX(i) * (panel.u1 - panel.u0), panel.v0 + uv.getY(i) * (panel.v1 - panel.v0));
      return part;
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({color: new THREE.Color(1.32, 1.3, 1.26), toneMapped: true, transparent: true, opacity: 0}));
    for (const part of parts) part.dispose();
    mesh.name = "galerie-surmesure";
    pictures.add(mesh.material);
    scene.add(mesh);
    bespoke.mesh = mesh;
    return mesh;
  }
  /** Montre une image sur les toiles d’un mur sur mesure, en fondu. `gain` : part de la lumière de salle reçue. */
  function showBespoke(entry, texture, gain, now = performance.now()) {
    const mesh = bespokeCanvas(entry);
    const material = mesh.material;
    material.map = texture;
    material.userData.gain = gain;
    if (hungAt > 0) material.color.setScalar(hungAt * gain);
    material.transparent = true;
    material.opacity = 0;
    material.needsUpdate = true;
    for (const art of fading) if (art.mesh === mesh) fading.delete(art);
    fading.add({mesh, fade: 0, since: now, solid: true});
  }
  /**
   * L’image du visiteur sur un mur sur mesure : elle couvre toute la composition, chaque toile en montre sa part.
   * Comme partout dans la salle, elle reste sur son appareil ; l’exemple du musée revient d’un geste.
   */
  function hangBespoke(id, texture) {
    const entry = entries.get(id);
    const bespoke = entry?.bespoke;
    if (!bespoke) return;
    const cover = galleryBespokeCover(bespoke.layout, texture.image?.width, texture.image?.height);
    texture.repeat.set(cover.repeatX, cover.repeatY);
    texture.offset.set(cover.offsetX, cover.offsetY);
    bespoke.tried?.dispose?.();
    bespoke.tried = texture;
    bespoke.said = "";
    bespoke.note = "";
    bespoke.work = null;
    entry.exhibit.caption = null;
    engravePlate(id);
    showBespoke(entry, texture, 1);
    furnish();
    state.tried++;
    app.overlay.dataset.rotondeEssai = id;
    app.overlay.dataset.rotondeEssaiCadre = "";
    app.overlay.dataset.rotondeMurPeint = "";
    if (app.focused?.id === id) app.showCartel(entry.exhibit);
    app.emit("essai", entry.exhibit);
    app.say(t("gallery.bespokeHung"));
  }
  /**
   * Le mur peint pour le visiteur : son mot — un prénom, deux prénoms, un mot — devient toute la composition,
   * peinte sous ses yeux, toile après toile. Deux prénoms donnent deux astres : sur le diptyque, un par toile.
   * Rien n’est envoyé ni gardé ; « Revoir l’exemple » rend le mur au musée. Un champ vide rend aussi l’exemple.
   */
  function paintBespoke(id, word, note = "") {
    const entry = entries.get(id);
    const bespoke = entry?.bespoke;
    if (!bespoke) return;
    if (!paintingKey(word)) {
      unhangBespoke(id);
      return;
    }
    const size = galleryBespokeSize(bespoke.layout, app.quality === "legere" ? 384 : mobile ? 512 : 900);
    const sheet = paintSheet(size.width, size.height);
    const work = createPainting(sheet.getContext("2d"), word, {width: size.width, height: size.height, makeCanvas: paintSheet, live: true, panes: galleryBespokePanes(bespoke.layout), share: galleryBespokeShares});
    const texture = new THREE.CanvasTexture(sheet);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = mobile ? 2 : 8;
    bespoke.tried?.dispose?.();
    bespoke.tried = texture;
    bespoke.said = word;
    bespoke.note = note;
    // Une signature posée sur l’image d’avant ne concerne pas ce mur peint.
    entry.exhibit.caption = null;
    bespoke.work = {painting: work, texture, since: performance.now(), frame: 0};
    // La plaque du mur porte les mots du visiteur : « Léa & Tom · 14 juin 2027 ». Une dédicace longue reste au cartel.
    engravePlate(id, note && note.length <= 30 ? t("gallery.bespokePlate", {word, note}) : word);
    showBespoke(entry, texture, PAINTED_GAIN);
    furnish();
    state.tried++;
    app.overlay.dataset.rotondeEssai = id;
    app.overlay.dataset.rotondeEssaiCadre = "";
    app.overlay.dataset.rotondeMurPeint = "en cours";
    if (app.focused?.id === id) app.showCartel(entry.exhibit);
    app.emit("essai", entry.exhibit);
    app.say(t("gallery.bespokePainting", {word}), 6000);
  }
  /** Fait avancer la peinture des murs écrits par le visiteur : le tableau naît en quelques secondes. */
  function tickBespoke(now) {
    for (const entry of entries.values()) {
      const work = entry.bespoke?.work;
      if (!work) continue;
      work.painting.stepTo(app.reducedMotion ? 1 : Math.min(1, (now - work.since) / (BESPOKE_PAINT_SECONDS * 1000)));
      work.frame++;
      // Sur téléphone, la toile ne remonte à la carte graphique qu’une image sur deux.
      if (work.painting.finished || !mobile || work.frame % 2 === 0) work.texture.needsUpdate = true;
      if (!work.painting.finished) continue;
      entry.bespoke.work = null;
      app.overlay.dataset.rotondeMurPeint = entry.module.id;
      app.say(t("gallery.bespokeDone", {word: entry.bespoke.said}), 7000);
    }
  }
  /** Retire l’image du visiteur : l’exemple peint par le musée revient (s’il est déjà peint). */
  function unhangBespoke(id) {
    const entry = entries.get(id);
    const bespoke = entry?.bespoke;
    if (!bespoke?.tried) return;
    bespoke.tried.dispose?.();
    bespoke.tried = null;
    bespoke.said = "";
    bespoke.note = "";
    bespoke.work = null;
    entry.exhibit.caption = null;
    engravePlate(id);
    app.overlay.dataset.rotondeMurPeint = "";
    if (bespoke.painted) showBespoke(entry, bespoke.painted, PAINTED_GAIN);
    else if (bespoke.mesh) {
      // L’exemple n’est pas encore peint : les toiles redeviennent vides (on voit la tenture) en l’attendant.
      for (const art of fading) if (art.mesh === bespoke.mesh) fading.delete(art);
      bespoke.mesh.material.map = null;
      bespoke.mesh.material.transparent = true;
      bespoke.mesh.material.opacity = 0;
      bespoke.mesh.material.needsUpdate = true;
    }
    furnish();
    if (app.focused?.id === id) app.showCartel(entry.exhibit);
  }

  /* ---------- Sol poli : il reflète les murs, les cadres et la verrière ---------- */
  let mirror = null;
  try {
    const size = quality => quality === "haute" ? 1024 : 384;
    mirror = new Reflector(new THREE.PlaneGeometry(half * 2 - 0.1, length - 0.1), {
      clipBias: 0.003,
      textureWidth: size(app.quality),
      textureHeight: size(app.quality),
      color: 0xd9cfc0,
      multisample: 0
    });
    mirror.rotateX(-Math.PI / 2);
    mirror.position.set(0, 0.012, midZ);
    // Même réglage que le sol de la Rotonde : sans lui, le sol serait un miroir plein.
    if (app.polishFloor(mirror, mobile ? 0.07 : 0.09, mobile ? 0.5 : 0.62, 2.4)) {
      mirror.material.transparent = true;
      mirror.material.depthWrite = false;
      mirror.renderOrder = 2;
      mirror.name = "galerie-mirror";
      mirror.userData.floor = true;
      mirror.visible = app.quality !== "legere";
      scene.add(mirror);
      app.on("quality", tier => {
        mirror.visible = tier !== "legere";
        if (tier !== "legere") mirror.getRenderTarget().setSize(size(tier), size(tier));
      });
    } else {
      // Moteur inattendu : on garde le sol sans reflet plutôt qu’un miroir plein.
      mirror.dispose();
      mirror = null;
    }
  } catch (error) {
    console.warn("[Rotonde] galerie : sol sans reflet", error?.message || error);
    mirror = null;
  }
  app.overlay.dataset.rotondeGalerieSol = mirror ? "reflets" : "mat";

  /* ---------- Bancs de marbre dans l’axe de la nef ---------- */
  const seats = [];
  const cushions = [];
  const feet = [];
  const seatShadows = [];
  // Coussin de cuir : un profil aux angles adoucis, tiré sur la longueur du banc.
  const cushionThick = 0.075;
  const cushionShape = new THREE.Shape();
  {
    const w = GALLERY.bench.width / 2 - 0.025;
    const r = 0.034;
    cushionShape.moveTo(-w, 0);
    cushionShape.lineTo(w, 0);
    cushionShape.lineTo(w, cushionThick - r);
    cushionShape.absarc(w - r, cushionThick - r, r, 0, Math.PI / 2, false);
    cushionShape.lineTo(-w + r, cushionThick);
    cushionShape.absarc(-w + r, cushionThick - r, r, Math.PI / 2, Math.PI, false);
    cushionShape.lineTo(-w, 0);
  }
  const {length: benchLength, width: benchWidth, height: benchHeight} = GALLERY.bench;
  for (const z of GALLERY.benches) {
    seats.push(
      box(benchWidth, 0.09, benchLength, 0, benchHeight - 0.045, z),
      box(benchWidth - 0.12, benchHeight - 0.09, 0.16, 0, (benchHeight - 0.09) / 2, z - benchLength / 2 + 0.26),
      box(benchWidth - 0.12, benchHeight - 0.09, 0.16, 0, (benchHeight - 0.09) / 2, z + benchLength / 2 - 0.26)
    );
    const pad = benchLength - 0.07;
    cushions.push(new THREE.ExtrudeGeometry(cushionShape, {depth: pad, bevelEnabled: false, curveSegments: 5}).translate(0, benchHeight, z - pad / 2));
    for (const end of [-1, 1]) feet.push(box(benchWidth - 0.08, 0.022, 0.2, 0, 0.011, z + end * (benchLength / 2 - 0.26)));
    seatShadows.push(flat(new THREE.PlaneGeometry(benchWidth + 0.7, benchLength + 0.6).rotateX(-Math.PI / 2).translate(0, 0.016, z)));
  }
  merged(seats, benchStone, "galerie-benches", {light: "floor"});
  merged(cushions, own(new THREE.MeshStandardMaterial({color: 0x4f1f24, roughness: 0.5, metalness: 0}), {env: 0.55}), "galerie-bench-cushions", {light: "floor"});
  merged(feet, brass, "galerie-bench-feet");
  merged(seatShadows, new THREE.MeshBasicMaterial({color: 0x1a130c, alphaMap: soft, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), "galerie-bench-shadows").renderOrder = 3;

  /* ---------- Deux visiteurs, de dos : le témoin de la hauteur des murs ---------- */
  // Deux silhouettes dessinées, plates et sombres, tournées vers le mur qu’elles regardent : devant un mur de
  // 3,70 m, on lit enfin son échelle (critiques n° 7 et n° 8 : « aucune silhouette »). Elles se tournent autour
  // de leur axe pour rester de face à la caméra ; rien d’autre ne bouge.
  const figureMap = gradient(160, 400, (ctx, w, h) => {
    // Un visiteur de dos, le poids sur une jambe, un sac à l’épaule : une silhouette, pas un pictogramme. Le
    // bord est flou, le bas plus sombre que le haut ; aucun trou (les jambes se touchent sous le manteau).
    const tone = ctx.createLinearGradient(0, 0, 0, h);
    tone.addColorStop(0, "#2a231d");
    tone.addColorStop(0.5, "#1c1713");
    tone.addColorStop(1, "#0f0c0a");
    ctx.fillStyle = tone;
    ctx.filter = "blur(1.6px)";
    ctx.beginPath();
    ctx.ellipse(w * 0.49, h * 0.083, w * 0.098, h * 0.056, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.125);
    ctx.bezierCurveTo(w * 0.46, h * 0.15, w * 0.3, h * 0.15, w * 0.22, h * 0.19);
    ctx.bezierCurveTo(w * 0.15, h * 0.23, w * 0.16, h * 0.34, w * 0.15, h * 0.46);
    ctx.bezierCurveTo(w * 0.15, h * 0.52, w * 0.2, h * 0.53, w * 0.23, h * 0.5);
    ctx.bezierCurveTo(w * 0.22, h * 0.58, w * 0.24, h * 0.64, w * 0.27, h * 0.66);
    ctx.bezierCurveTo(w * 0.29, h * 0.78, w * 0.3, h * 0.9, w * 0.31, h * 0.965);
    ctx.bezierCurveTo(w * 0.3, h * 0.99, w * 0.47, h * 0.99, w * 0.47, h * 0.965);
    ctx.bezierCurveTo(w * 0.47, h * 0.86, w * 0.49, h * 0.76, w * 0.5, h * 0.7);
    ctx.bezierCurveTo(w * 0.53, h * 0.78, w * 0.56, h * 0.88, w * 0.57, h * 0.97);
    ctx.bezierCurveTo(w * 0.57, h * 0.995, w * 0.74, h * 0.99, w * 0.72, h * 0.965);
    ctx.bezierCurveTo(w * 0.72, h * 0.86, w * 0.73, h * 0.75, w * 0.74, h * 0.65);
    ctx.bezierCurveTo(w * 0.78, h * 0.62, w * 0.79, h * 0.55, w * 0.78, h * 0.49);
    ctx.bezierCurveTo(w * 0.83, h * 0.52, w * 0.87, h * 0.49, w * 0.86, h * 0.43);
    ctx.bezierCurveTo(w * 0.85, h * 0.33, w * 0.85, h * 0.24, w * 0.79, h * 0.2);
    ctx.bezierCurveTo(w * 0.71, h * 0.15, w * 0.53, h * 0.15, w * 0.55, h * 0.125);
    ctx.closePath();
    ctx.fill();
    // Le sac, en bandoulière sur la hanche.
    ctx.beginPath();
    ctx.ellipse(w * 0.8, h * 0.5, w * 0.1, h * 0.05, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.filter = "none";
  });
  figureMap.colorSpace = THREE.SRGBColorSpace;
  const figureInk = new THREE.MeshBasicMaterial({map: figureMap, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: true});
  const figures = [];
  // (Chacune se tient devant un trumeau, entre deux murs : elle ne cache aucune œuvre à qui s’arrête devant.)
  // (29 décembre 2026 : la première se tient entre les murs 01 et 03, à gauche — elle ne cache plus l’arche.)
  for (const [x, z, tall] of [[-3.5, GALLERY.firstZ - 1.5, 1.74], [3.5, GALLERY.firstZ - 13.5, 1.66]]) {
    const figure = new THREE.Mesh(new THREE.PlaneGeometry(tall * 0.4, tall).translate(0, tall / 2, 0), figureInk);
    figure.position.set(x, 0, z);
    figure.name = "galerie-silhouette";
    figure.renderOrder = 2;
    scene.add(figure);
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7).rotateX(-Math.PI / 2).translate(x, 0.017, z), new THREE.MeshBasicMaterial({color: 0x1a130c, alphaMap: soft, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4})));
    figures.push(figure);
  }

  /* ---------- Le jour par la verrière : une bande de soleil qui suit l’heure, rayée par les petits bois ---------- */
  const sunMap = gradient(64, 32, (ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      // Bords adoucis : la pénombre de la verrière.
      const edge = Math.min(1, Math.min(y, h - 1 - y) / 6);
      for (let x = 0; x < w; x++) {
        // Un petit bois tous les 1,5 m : une ombre fine au bord de la période.
        const bar = 1 - 0.7 * Math.exp(-((Math.min(x, w - x) / 2.4) ** 2));
        const value = Math.round(255 * edge * edge * (3 - 2 * edge) * bar);
        image.data.set([value, value, value, 255], (y * w + x) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
  });
  sunMap.wrapS = THREE.RepeatWrapping;
  const sunMaterial = new THREE.MeshBasicMaterial({map: sunMap, color: 0x000000, ...lightBlend, side: THREE.DoubleSide});
  const sunGeometry = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(12), 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(8), 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    return geometry;
  };
  const sunFloor = add(sunGeometry(), sunMaterial, "galerie-sun-floor");
  const sunWall = add(sunGeometry(), sunMaterial, "galerie-sun-wall");
  sunFloor.renderOrder = 4;
  sunWall.renderOrder = 4;
  sunFloor.frustumCulled = false;
  sunWall.frustumCulled = false;
  sunFloor.visible = false;
  sunWall.visible = false;
  const BARS = 1.5;
  /** Écrit les quatre coins d’une bande : position, puis place entre deux petits bois (u) et dans la largeur (v). */
  function setQuad(mesh, corners) {
    const {position, uv} = mesh.geometry.attributes;
    corners.forEach((corner, index) => {
      position.setXYZ(index, corner[0], corner[1], corner[2]);
      uv.setXY(index, corner[3], corner[4]);
    });
    position.needsUpdate = true;
    uv.needsUpdate = true;
    mesh.visible = true;
  }
  /* ---------- Rayons visibles : l’air de la nef, éclairé par le soleil qui tombe de la verrière ---------- */
  // Des voiles de lumière en travers de la nef, de la verrière à la tache de soleil : vus dans l’axe, ils
  // s’additionnent avec la distance, comme l’air éclairé d’une vraie nef.
  const SHAFTS = {count: mobile ? 16 : 28, top: skylightHeight()};
  const shaftGeometry = new THREE.BufferGeometry();
  shaftGeometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(SHAFTS.count * 12), 3));
  const shaftUv = new Float32Array(SHAFTS.count * 8);
  const shaftIndex = [];
  for (let k = 0; k < SHAFTS.count; k++) {
    shaftUv.set([0, 1, 1, 1, 1, 0, 0, 0], k * 8);
    shaftIndex.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  }
  shaftGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(shaftUv, 2));
  shaftGeometry.setIndex(shaftIndex);
  const shaftMaterial = new THREE.ShaderMaterial({
    uniforms: {tint: {value: new THREE.Color(1, 0.9, 0.72)}, strength: {value: 0}},
    vertexShader: "varying vec2 vUv; varying float vNear; void main(){ vUv = uv; vec4 world = modelMatrix * vec4(position, 1.0); vNear = distance(world.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * world; }",
    // Bords fondus, plus dense en haut ; un voile s’efface quand on s’en approche, pour qu’on le traverse sans à-coup.
    fragmentShader: "uniform vec3 tint; uniform float strength; varying vec2 vUv; varying float vNear; void main(){ float edge = smoothstep(0.0, 0.32, vUv.x) * smoothstep(1.0, 0.68, vUv.x); float body = smoothstep(0.0, 0.12, vUv.y) * (0.4 + 0.6 * vUv.y); gl_FragColor = vec4(tint, strength * edge * body * smoothstep(1.5, 6.0, vNear)); }",
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false
  });
  const shafts = new THREE.Mesh(shaftGeometry, shaftMaterial);
  shafts.name = "galerie-shafts";
  shafts.frustumCulled = false;
  shafts.visible = false;
  shafts.renderOrder = 5;
  scene.add(shafts);
  let shaftsLit = false;
  /** Tend les voiles entre la verrière et l’endroit où le soleil se pose (sol, mur, ou les deux). */
  function setShafts(patch) {
    const {floor: onFloor, wall: onWall_} = patch;
    shaftsLit = Boolean(onFloor || onWall_);
    if (!shaftsLit) return;
    const left = onWall_ && onWall_.side < 0 ? [-half, onWall_.y1] : onFloor ? [onFloor.x0, 0] : [half, onWall_.y0];
    const right = onWall_ && onWall_.side > 0 ? [half, onWall_.y1] : onFloor ? [onFloor.x1, 0] : [-half, onWall_.y0];
    const position = shaftGeometry.attributes.position;
    for (let k = 0; k < SHAFTS.count; k++) {
      const z = GALLERY.farZ + (k + 0.5) * length / SHAFTS.count;
      position.setXYZ(k * 4, -lane, SHAFTS.top, z);
      position.setXYZ(k * 4 + 1, lane, SHAFTS.top, z);
      position.setXYZ(k * 4 + 2, right[0], right[1], z);
      position.setXYZ(k * 4 + 3, left[0], left[1], z);
    }
    position.needsUpdate = true;
  }
  let sunAt = -Infinity;
  let sunNight = null;
  function aimSun(now) {
    const night = app.phaseK > 0.5;
    if (now - sunAt < 20000 && night === sunNight) return;
    sunAt = now;
    sunNight = night;
    const patch = skylightPatch(sunVector(clockSun(resolveClock(location.search, new Date()), night)));
    sunFloor.visible = false;
    sunWall.visible = false;
    setShafts(patch);
    const along = (z, shift) => (GALLERY.nearZ - 0.75 - (z - shift)) / BARS;
    const span = shift => [Math.max(GALLERY.farZ + 0.05, GALLERY.farZ + shift), Math.min(GALLERY.nearZ - 0.05, GALLERY.nearZ + shift)];
    if (patch.floor) {
      const {x0, x1, shift} = patch.floor;
      const [zA, zB] = span(shift);
      // Un bord coupé par le mur ne s’estompe pas : la lumière continue sur le mur.
      const v0 = x0 <= -half + 1e-6 ? 0.5 : 0;
      const v1 = x1 >= half - 1e-6 ? 0.5 : 1;
      setQuad(sunFloor, [
        [x0, 0.02, zA, along(zA, shift), v0],
        [x0, 0.02, zB, along(zB, shift), v0],
        [x1, 0.02, zB, along(zB, shift), v1],
        [x1, 0.02, zA, along(zA, shift), v1]
      ]);
    }
    if (patch.wall) {
      const {side, y0, y1, shift0, shift1} = patch.wall;
      const x = side * (half - 0.14);
      const [zA0, zB0] = span(shift0);
      const [zA1, zB1] = span(shift1);
      const vLow = y0 <= 1e-6 ? 0.5 : 0;
      setQuad(sunWall, [
        [x, y0, zA0, along(zA0, shift0), vLow],
        [x, y0, zB0, along(zB0, shift0), vLow],
        [x, y1, zB1, along(zB1, shift1), 1],
        [x, y1, zA1, along(zA1, shift1), 1]
      ]);
    }
    app.overlay.dataset.rotondeGalerieSoleil = (patch.floor ? "sol" : "") + (patch.wall ? (patch.floor ? "+" : "") + "mur" : "") || "aucun";
  }

  /* ---------- Poussière dans la lumière : quelques grains lents autour du visiteur ---------- */
  const DUST = {count: mobile ? 70 : 140, span: 16, width: half * 2 - 1.2, height: top - 0.6};
  const dustSeeds = new Float32Array(DUST.count * 4);
  let dustSeed = 91;
  const dustRandom = () => (dustSeed = (dustSeed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < DUST.count; i++) dustSeeds.set([(dustRandom() - 0.5) * DUST.width, 0.4 + dustRandom() * DUST.height, dustRandom() * DUST.span, dustRandom() * Math.PI * 2], i * 4);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(DUST.count * 3), 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({map: app.softGlowMap(), color: 0xfff1d2, size: 0.05, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  dust.name = "galerie-dust";
  dust.frustumCulled = false;
  dust.visible = app.quality !== "legere";
  scene.add(dust);
  app.on("quality", tier => {
    dust.visible = tier !== "legere";
  });
  function tickDust(time, night) {
    if (!dust.visible) return;
    const position = dustGeometry.attributes.position;
    const still = app.reducedMotion ? 0 : 1;
    for (let i = 0; i < DUST.count; i++) {
      const phase = dustSeeds[i * 4 + 3];
      // Chaque grain garde sa place dans la nef ; la bande de grains suit le visiteur le long de l’axe.
      const along = ((dustSeeds[i * 4 + 2] - app.view.z) % DUST.span + DUST.span) % DUST.span - DUST.span / 2;
      position.setXYZ(
        i,
        dustSeeds[i * 4] + Math.sin(time * 0.11 + phase) * 0.35 * still,
        dustSeeds[i * 4 + 1] + Math.sin(time * 0.07 + phase * 1.7) * 0.3 * still,
        Math.max(GALLERY.farZ + 0.3, Math.min(GALLERY.nearZ - 0.3, app.view.z + along))
      );
    }
    position.needsUpdate = true;
    dust.material.opacity = 0.5 * (1 - night) + 0.16 * night;
  }

  /* ---------- Choisir un format : cinq boutons, un prix chacun, et l’on est mené au mur ---------- */
  const formats = document.createElement("nav");
  formats.className = "rotonde-formats";
  formats.hidden = true;
  formats.setAttribute("aria-label", t("formats.title"));
  const formatsTitle = document.createElement("small");
  // Le prix d’entrée d’abord : on expose dès le plus petit format, et la barre va du moins cher au plus cher.
  const byPrice = [...GALLERY_FORMAT_IDS].sort((a, b) => galleryOffer(a).monthly - galleryOffer(b).monthly);
  formatsTitle.textContent = t("formats.title", {price: money.format(galleryOffer(byPrice[0]).monthly)});
  const formatsRow = document.createElement("div");
  formatsRow.className = "rotonde-formats-row";
  for (const id of byPrice) {
    const offer = galleryOffer(id);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.format = id;
    const name = document.createElement("strong");
    name.textContent = t(`formatShort.${id}`);
    const price = document.createElement("span");
    price.textContent = t("formats.price", {price: money.format(offer.monthly)});
    button.append(name, price);
    button.addEventListener("click", () => {
      const wall = galleryWallOfFormat(id, app.view.z);
      const exhibit = wall && app.exhibits.get(wall.id);
      if (exhibit) app.travelTo(exhibit);
    });
    formatsRow.append(button);
  }
  // La demande particulière (grand format, salle privée, événement, marque) : une pastille dans l’en-tête
  // de la barre, toujours visible, même quand les formats débordent de l’écran.
  const bespoke = document.createElement("button");
  bespoke.type = "button";
  bespoke.dataset.format = "special";
  const bespokeName = document.createElement("strong");
  bespokeName.textContent = t("formats.bespoke");
  bespoke.append(bespokeName);
  bespoke.addEventListener("click", () => (app.openReserve ? app.openReserve({kind: "special"}) : location.assign("./#prereservation")));
  // Le titre replie ou déplie la barre. Sur téléphone elle s’ouvre repliée, en deux lignes : la nef garde la
  // place. Repliée, elle dit toujours que ces tarifs sont une démonstration.
  const formatsToggle = document.createElement("button");
  formatsToggle.type = "button";
  formatsToggle.className = "rotonde-formats-toggle";
  const formatsFold = document.createElement("small");
  formatsFold.textContent = t("formats.fold");
  formatsToggle.append(formatsTitle, formatsFold);
  const foldFormats = folded => {
    formats.classList.toggle("is-folded", folded);
    formatsToggle.setAttribute("aria-expanded", folded ? "false" : "true");
  };
  formatsToggle.addEventListener("click", () => foldFormats(!formats.classList.contains("is-folded")));
  // Un bloc ordinaire, pas un « header » : la feuille de style de l’accueil habille cette balise.
  const formatsHead = document.createElement("div");
  formatsHead.className = "rotonde-formats-head";
  formatsHead.append(formatsToggle, bespoke);
  const formatsNote = document.createElement("small");
  formatsNote.className = "rotonde-formats-note";
  formatsNote.textContent = t("formats.note");
  formats.append(formatsHead, formatsRow, formatsNote);
  foldFormats(mobile);
  app.hud.append(formats);

  /* ---------- Le portail jumeau : il ramène à la Rotonde ---------- */
  const front = galleryFront();
  // Mêmes matières que le portail de la Rotonde, sans le soleil ; un peu de leur propre clarté remplace la lumière peinte.
  const source = app.world.ringMaterials;
  const glowing = [];
  const lifted = material => {
    material.lightMap = null;
    material.emissive = material.color.clone();
    material.emissiveIntensity = 0;
    glowing.push(material);
    return material;
  };
  const twin = buildRing(THREE, mergeGeometries, {
    stone: lifted(own(source.stone, {env: 0.5}, false)),
    brass,
    // Le marbre des claveaux est refait à neuf : il garde son veinage décalé pierre à pierre.
    marble: lifted(reflect(indoor(ringMarble(THREE, marble)), 0.5)),
    dark: source.dark,
    glass: own(source.glass, {env: 0.6}, false)
  }, {facing: GALLERY.facing, veil: app.world.ringSet?.veilMap});
  twin.group.name = "galerie-portal";
  twin.group.position.set(GALLERY.portal.x, 0, GALLERY.portal.z);
  scene.add(twin.group);
  // La plaque dit où mène le portail.
  const plate = app.plaque(t("title.name"));
  plate.position.set(0, RING.platform.top * 0.75, RING.platform.radius + 0.002);
  twin.group.add(plate);
  const gate = new THREE.Mesh(new THREE.BoxGeometry(RING.outer * 2, RING.outer * 2, RING.depth), new THREE.MeshBasicMaterial({visible: false}));
  gate.position.set(GALLERY.portal.x, RING.y, GALLERY.portal.z);
  gate.rotation.y = GALLERY.facing;
  const portal = {
    id: GALLERY_PORTAL_ID,
    kind: "portal",
    title: t("portal.title"),
    artist: t("portal.text"),
    w: RING.outer * 2 + 0.1,
    h: RING.outer * 2 - 0.2,
    x: GALLERY.portal.x,
    y: RING.y + 0.3,
    z: GALLERY.portal.z,
    lookX: GALLERY.portal.x + front.x * 2.4,
    lookZ: GALLERY.portal.z + front.z * 2.4,
    noClip: true,
    noReserve: true,
    pick: () => app.cross?.(),
    actions: () => [{label: t("portal.back"), run: () => app.cross?.(), icon: "porte", primary: true}]
  };
  gate.userData.exhibit = portal;
  scene.add(gate);
  app.clickables.push(gate);
  app.exhibits.set(GALLERY_PORTAL_ID, portal);

  paintLight(app.phaseK);
  app.overlay.dataset.rotondeGalerie = `${state.modules} modules, ${state.slots} cadres`;
  let seconds = 0;
  let formatsShown = false;
  // Le prix ne vient pas avant les œuvres : le choix du format (« Exposez dès… ») ne paraît qu’une fois un
  // premier mur regardé. (Jusqu’à la passe « réel 14 », c’était le premier bandeau de la nef — critique n° 7.)
  let wallSeen = false;
  app.on("travel", exhibit => {
    if (exhibit?.kind === "wall") wallSeen = true;
  });
  state.tick = (dt, now) => {
    for (const figure of figures) figure.rotation.y = Math.atan2(app.camera.position.x - figure.position.x, app.camera.position.z - figure.position.z);
    // Le choix du format ne paraît que dans la galerie, quand on marche librement.
    const choosing = wallSeen && app.room === "galerie" && !app.focused && !app.busy && !app.zooming;
    if (choosing !== formatsShown) {
      formatsShown = choosing;
      formats.hidden = !choosing;
    }
    // Rien ne bouge dans la galerie tant qu’on n’y est pas — sauf le peintre du musée : dès que le visiteur
    // est arrivé dans la Rotonde, il prépare la collection à petites touches, les murs voisins du portail d’abord.
    if (app.room !== "galerie") {
      if (!app.busy) {
        askCollection();
        tickCollection(now, dt, 0.5);
        if (furnishDue && now >= furnishDue) {
          furnishDue = 0;
          furnish();
        }
      }
      return;
    }
    const night = app.phaseK;
    loadExamples();
    askCollection();
    tickCollection(now, dt);
    tickBespoke(now);
    if (furnishDue && now >= furnishDue) {
      furnishDue = 0;
      furnish();
      // Le cartel ouvert devant un mur suit ce qui vient d’y être accroché.
      const shown = app.focused && entries.get(app.focused.id);
      // Seul le texte suit (il se lit au moment de l’affichage) : les boutons et « Plus » ne bougent pas sous
      // le doigt pendant que le musée peint. Un mur sur mesure n’a ni offre ni cadre choisi : rien à suivre.
      if (shown?.offer && shown.slots.length) app.refreshCartel(shown.exhibit);
    }
    // Le portail jumeau vit lui aussi : ses claveaux se relaient, sans l’assemblage d’ouverture.
    seconds += dt;
    twin.tick(app.reducedMotion ? -1 : ringOpeningEnd() + 2 + seconds, app.reducedMotion ? 0 : now / 1000, night);
    aimSun(now);
    tickDust(now / 1000, night);
    // Soleil chaud le jour, clair de lune la nuit. De jour, les nuages passent : la bande de soleil pâlit puis
    // revient, et toute la nef respire un peu avec elle.
    const cloud = app.reducedMotion ? 0 : cloudPassing(now / 1000) * (1 - night);
    sunMaterial.color.setRGB(1, 0.886, 0.706).multiplyScalar((1 - 0.62 * cloud) * (1 - night));
    lampGlow.color.setRGB(1, 0.84, 0.6).multiplyScalar(1.3 + 1.9 * night);
    nicheGlow.color.setRGB(1, 0.76, 0.48).multiplyScalar(0.06 + 0.22 * night);
    // Rayons : chauds et francs le jour, un souffle bleuté sous la lune ; ils pâlissent quand un nuage passe.
    shafts.visible = shaftsLit && app.quality !== "legere";
    shaftMaterial.uniforms.strength.value = 0.038 * (1 - 0.62 * cloud) * (1 - night) + 0.012 * night;
    shaftMaterial.uniforms.tint.value.setRGB(1, 0.9, 0.72).lerp(scratch.setRGB(0.6, 0.72, 1), night);
    // Les appliques : discrètes le jour, elles font la salle la nuit.
    poolMaterial.color.setRGB(1, 0.8, 0.54).multiplyScalar(0.4 + 2.7 * night);
    // Tableaux et images essayées reçoivent la lumière de la salle, puis celle de leur applique.
    const hung = 1.22 - 0.62 * night;
    if (Math.abs(hung - hungAt) > 0.004) {
      hungAt = hung;
      for (const material of pictures) material.color.setScalar(hung * (material.userData.gain || 1));
    }
    const level = (LIGHT.day + (LIGHT.night - LIGHT.day) * night) * (1 - 0.07 * cloud);
    if (Math.abs(level - levelAt) > 0.002) {
      levelAt = level;
      for (const material of lit) material.lightMapIntensity = level;
    }
    if (Math.abs(night - paintedAt) > 0.01) {
      paintedAt = night;
      paintLight(night);
      for (const material of glowing) material.emissiveIntensity = 0.2 - 0.1 * night;
      for (const item of mirrored) item.material.envMapIntensity = item.share * (1 - 0.7 * night);
    }
    for (const art of fading) {
      art.fade = app.reducedMotion ? 1 : Math.min(1, (now - art.since) / 900);
      art.mesh.material.opacity = art.fade * art.fade * (3 - 2 * art.fade);
      if (art.fade < 1) continue;
      fading.delete(art);
      // Une toile peinte redevient opaque une fois apparue : elle n’a plus à être triée avec les voiles de lumière.
      if (art.solid) {
        art.mesh.material.transparent = false;
        art.mesh.material.needsUpdate = true;
      }
    }
    // Le liseré du cadre choisi : seulement devant son mur, et il respire.
    const facing = app.focused?.kind === "wall" ? entries.get(app.focused.id) : null;
    showOutline(facing || null);
    if (outline.visible) outline.material.opacity = app.reducedMotion ? 0.85 : 0.62 + 0.3 * Math.sin(now / 420);
  };
  state.hang = hang;
  state.select = select;
  return state;
}
