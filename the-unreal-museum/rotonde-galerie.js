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
import {GALLERY, RING, galleryFront} from "./rotonde-layout.mjs?v=20261224galerie2";
import {
  DISPLAY,
  GALLERY_FORMAT_IDS,
  GALLERY_PORTAL_ID,
  galleryExample,
  galleryModules,
  galleryOffer,
  gallerySlots,
  galleryWallOfFormat,
  skylightPatch
} from "./rotonde-galerie.mjs?v=20261224galerie2";
import {clockSun, resolveClock, sunVector} from "./rotonde-astres.mjs?v=20261224galerie2";
import {ringOpeningEnd} from "./rotonde-claveaux.mjs?v=20261224galerie2";
import {buildRing, ringMarble} from "./rotonde-anneau.js?v=20261224galerie2";
import {WALL} from "./rotonde-murs.js?v=20261224galerie2";
import {containSize} from "./rotonde-viral.mjs?v=20261224galerie2";

/** Largeur des moulures d’un cadre, selon son format. */
const BAR = {very_large: 0.1, large: 0.084, normal: 0.068, medium: 0.054, small: 0.044};
/**
 * Profil de la moulure, du bord extérieur (0) au bord de la toile (1) : un filet haut, une gorge qui descend,
 * une baguette, puis la feuillure. Seconde valeur : hauteur au-dessus du mur, en part de l’épaisseur.
 */
const PROFILE = [[0, 0], [0, 0.7], [0.14, 1], [0.3, 0.9], [0.66, 0.4], [0.78, 0.56], [0.9, 0.5], [1, 0.26]];
/** Où se trouve la face du panneau de plâtre, devant le mur. */
const PANEL = 0.03;
/** Hauteur de mur que couvre la texture des dalles (celle de la Rotonde). */
const SKIN_HEIGHT = 7.15;

export function initGalerie(app) {
  const {THREE, scene, mobile, t, mergeGeometries} = app;
  const state = {name: "galerie", tick: null, modules: 0, slots: 0, tried: 0, examples: 0};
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
  const LIGHT = {size: 64, bands: {floor: 0.125, wall: 0.375, vault: 0.625}, day: 1.62, night: 2.2};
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
      const foot = 1 - 0.42 * ramp(u, 0.8, 1);
      const under = 1 - ramp(u, 0.18, 0.72);
      // Murs : `u` est la hauteur. Voûte : `u` va de la corniche à la verrière.
      const rows = [
        {sun: (0.56 + 0.44 * under) * foot, lamp: 0.34 * ramp(u, 0.4, 0.95) * foot, sky: 0.2 * under},
        {sun: (0.52 + 0.48 * ramp(u, 0, 0.3)) * (1 - 0.08 * ramp(u, 0.86, 1)), lamp: (0.16 + 0.84 * ramp(u, 0.3, 0.97)) * (0.6 + 0.4 * ramp(u, 0, 0.2)), sky: 0.06},
        {sun: 0.62 + 0.3 * u, lamp: 1 - 0.74 * ramp(u, 0, 0.8), sky: 0.05 + 0.1 * u}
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
  const {marble, polished, travertine, panelPlaster} = app.materials;
  const wallStone = own(marble, {roughness: 0.84, env: 0.45});
  const stone = own(marble, {env: 0.45});
  // Le sol poli reflète la verrière : une longue clarté dans l’axe de la nef.
  const floorStone = own(polished, {roughness: 0.3, env: 0.4});
  const runnerStone = own(travertine, {color: new THREE.Color(0xd8c6a8), roughness: 0.34, env: 0.4});
  const trimStone = own(travertine, {env: 0.45});
  const panelStone = own(panelPlaster, {env: 0.45});
  const vaultPlaster = own(new THREE.MeshStandardMaterial({color: 0xebe4d7, roughness: 0.92, metalness: 0, side: THREE.DoubleSide}), {env: 0.4});
  // Les arcs restent en retrait : ils rythment la voûte sans briller.
  const ribStone = own(new THREE.MeshStandardMaterial({color: 0xd9d1c1, roughness: 0.8, metalness: 0, side: THREE.DoubleSide}), {env: 0.3});
  // Les métaux vivent de leurs reflets : ceux de la nef, sans soleil ni lumière peinte.
  const brass = own(app.materials.brass, {env: 1}, false);
  const gilt = own(app.materials.gilt, {env: 1, side: THREE.DoubleSide, color: new THREE.Color(0xb98a34), roughness: 0.42}, false);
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
  merged(trims, trimStone, "galerie-trims", {light: "wall"});
  merged(fillets, brass, "galerie-fillets");
  merged(pilasters, stone, "galerie-pilasters", {light: "wall"});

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
    for (const side of [-1, 1]) {
      for (let i = 0; i < profileA.length - 1; i++) {
        const a = profileA[i];
        const b = profileA[i + 1];
        const c = profileB[i + 1];
        const d = profileB[i];
        const quad = [[a.x, a.y, zA], [b.x, b.y, zA], [c.x, c.y, zB], [d.x, d.y, zB]];
        for (const index of [0, 1, 2, 0, 2, 3]) positions.push(side * quad[index][0], quad[index][1], quad[index][2]);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
    geometry.computeVertexNormals();
    return geometry;
  }
  const shell = arc(1);
  const vault = [band(shell, GALLERY.nearZ, shell, GALLERY.farZ)];
  // Les deux tympans, au-dessus des murs du bout.
  for (const z of [GALLERY.nearZ, GALLERY.farZ]) {
    const lunette = new THREE.Shape();
    lunette.moveTo(-half, top);
    lunette.lineTo(half, top);
    for (const point of shell.slice(1)) lunette.lineTo(point.x, point.y);
    for (const point of [...shell].reverse().slice(0, -1)) lunette.lineTo(-point.x, point.y);
    lunette.closePath();
    vault.push(flat(new THREE.ShapeGeometry(lunette)).translate(0, 0, z));
  }
  merged(vault, vaultPlaster, "galerie-vault", {light: "vault"});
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
  app.nightGlow.push({material: cove, max: 2.2});
  merged([-1, 1].map(side => box(0.05, 0.05, length - 0.4, side * (half - 0.2), top + 0.03, midZ)), cove, "galerie-cove", {receive: false});

  /* ---------- Les modules : un panneau de plâtre, ses cadres, sa plaque ---------- */
  const modules = galleryModules();
  const panels = [];
  const frames = [];
  const canvases = [];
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
  /** Plan vertical posé contre le mur d’un module, face à la nef ; `u` croît vers la droite de qui regarde. */
  const onWall = (module, w, h, along, y, out) => flat(new THREE.PlaneGeometry(w, h))
    .rotateY(module.nx * Math.PI / 2)
    .translate(module.x + module.nx * out, y, module.z + module.uz * along);
  const entries = new Map();
  /**
   * Ce que propose un mur, en lignes courtes : le prix d’abord, puis les cadres, puis l’exemple accroché
   * s’il y en a un. Les tarifs sont ceux du modèle commercial, toujours présentés comme une démonstration.
   */
  const offerText = (module, offer, slot) => {
    const lines = [t("gallery.price", {monthly: money.format(offer.monthly), annual: money.format(offer.annual)})];
    const vars = {count: offer.count, w: metres.format(slot.w), h: metres.format(slot.h)};
    lines.push(offer.count > 1 ? t("gallery.framesMany", vars) : t("gallery.framesOne", vars));
    const example = galleryExample(module.number);
    if (example) lines.push(t("gallery.example", {title: app.lang === "en" ? example.en : example.fr, artist: example.artist}));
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
  const shadows = [];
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
    panels.push(box(0.03, DISPLAY.height + 0.26, DISPLAY.width - 0.16, module.x + module.nx * 0.015, centreY, module.z));
    for (const slot of slots) {
      const bar = BAR[module.formatId];
      frames.push(moulding(module, slot, bar));
      // Ombre du cadre sur le plâtre : la lumière vient d’en haut, elle tombe sous le cadre.
      shadows.push(...frameShadow(module, slot));
      const w = slot.w - bar * 2 + 0.006;
      const h = slot.h - bar * 2 + 0.006;
      const linen = onWall(module, w, h, (slot.z - module.z) * module.uz, slot.y, canvasOut(bar));
      // Le motif garde ses proportions dans tous les formats : il occupe le carré du milieu.
      const uv = linen.attributes.uv;
      const square = Math.min(w, h);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * w / square, 0.5 + (uv.getY(i) - 0.5) * h / square);
      canvases.push(linen);
    }
    // Plaque de laiton sous le panneau : numéro du mur et format.
    const label = module.partner
      ? t("gallery.partnerPlate", {n: number})
      : t("gallery.plate", {n: number, format: t(`format.${module.formatId}`)});
    const col = index % PLATE.cols;
    const row = Math.floor(index / PLATE.cols);
    plateCtx.fillText(label, col * PLATE.cellW + PLATE.cellW / 2, row * PLATE.cellH + PLATE.cellH / 2 + 9, PLATE.cellW - 24);
    const plate = onWall(module, PLATE.w, PLATE.h, 0, DISPLAY.bottom - 0.2, 0.012);
    const plateUv = plate.attributes.uv;
    const rows = plateSheet.height / PLATE.cellH;
    for (let i = 0; i < plateUv.count; i++) {
      plateUv.setXY(i, (col + plateUv.getX(i)) / PLATE.cols, 1 - (row + 1 - plateUv.getY(i)) / rows);
    }
    plates.push(plate);

    /* L’arrêt devant ce mur. */
    const offer = module.partner ? null : galleryOffer(module.formatId);
    const first = slots[0];
    const exhibit = {
      id: module.id,
      kind: "wall",
      number,
      title: module.partner ? t("gallery.partnerTitle", {n: number}) : t("gallery.wall", {n: number, format: t(`format.${module.formatId}`)}),
      artist: module.partner ? t("gallery.partnerText") : offerText(module, offer, first),
      w: DISPLAY.width,
      h: DISPLAY.height,
      x: module.x,
      y: centreY,
      z: module.z,
      lookX: module.x + module.nx * 2.4,
      lookZ: module.z,
      filled: false,
      noClip: true,
      noReserve: module.partner
    };
    if (module.partner) {
      exhibit.kindLabel = t("kind.partner");
      exhibit.actions = () => [];
    } else {
      const choose = () => app.pickImage(texture => hang(module.id, texture));
      exhibit.pick = choose;
      exhibit.actions = () => [
        {label: exhibit.filled ? t("gallery.change") : t("gallery.try"), run: choose, icon: "image", primary: !exhibit.filled},
        ...(exhibit.filled ? [{label: t("action.share"), run: () => app.shareWork(exhibit), icon: "partager", primary: true}] : [])
      ];
    }
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(DISPLAY.width, DISPLAY.height + 0.5), new THREE.MeshBasicMaterial({visible: false}));
    hit.rotation.y = module.nx * Math.PI / 2;
    hit.position.set(module.x + module.nx * 0.07, centreY - 0.1, module.z);
    hit.userData.exhibit = exhibit;
    scene.add(hit);
    app.clickables.push(hit);
    app.exhibits.set(module.id, exhibit);
    entries.set(module.id, {module, exhibit, slots, slot: first, bar: BAR[module.formatId], art: null, fade: 1, example: null});
    state.slots += slots.length;
  });
  state.modules = modules.length;
  merged(panels, panelStone, "galerie-panels", {light: "wall"});
  merged(frames, gilt, "galerie-frames");
  // Ombres douces : sous les cadres, sous les bancs.
  const soft = gradient(64, 64, (ctx, w, h) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 9;
    ctx.fillStyle = "#fff";
    ctx.fillRect(12, 12, w - 24, h - 24);
  });
  const shade = new THREE.MeshBasicMaterial({color: 0x2a1c0e, alphaMap: soft, transparent: true, opacity: 0.5, depthWrite: false});
  merged(shadows, shade, "galerie-shadows");
  // Toile de lin des cadres vides : un « + » discret et « Votre image ici ».
  const linenMap = gradient(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#efe6d4";
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = "#5a4a30";
    for (let y = 3; y < h - 3; y += 3) ctx.fillRect(3, y, w - 6, 1);
    for (let x = 3; x < w - 3; x += 3) ctx.fillRect(x, 3, 1, h - 6);
    ctx.globalAlpha = 0.62;
    ctx.strokeStyle = "#a8884a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 16, 26, 0, Math.PI * 2);
    ctx.moveTo(w / 2 - 12, h / 2 - 16);
    ctx.lineTo(w / 2 + 12, h / 2 - 16);
    ctx.moveTo(w / 2, h / 2 - 28);
    ctx.lineTo(w / 2, h / 2 - 4);
    ctx.stroke();
    ctx.fillStyle = "#7a6238";
    ctx.textAlign = "center";
    ctx.font = "600 19px Georgia";
    ctx.fillText(t("gallery.canvas"), w / 2, h / 2 + 44, w - 40);
  });
  linenMap.colorSpace = THREE.SRGBColorSpace;
  linenMap.anisotropy = mobile ? 2 : 8;
  const linenMaterial = own(new THREE.MeshStandardMaterial({map: linenMap, roughness: 0.92, metalness: 0, emissive: 0xffffff, emissiveMap: linenMap, emissiveIntensity: 0}), {env: 0.4});
  app.nightGlow.push({material: linenMaterial, max: 0.22});
  merged(canvases, linenMaterial, "galerie-canvases", {light: "wall"});
  const plateMap = new THREE.CanvasTexture(plateSheet);
  plateMap.colorSpace = THREE.SRGBColorSpace;
  plateMap.anisotropy = mobile ? 2 : 8;
  const plateMaterial = reflect(indoor(new THREE.MeshStandardMaterial({map: plateMap, metalness: 0.7, roughness: 0.38, emissive: 0xffffff, emissiveMap: plateMap, emissiveIntensity: 0})), 1);
  app.nightGlow.push({material: plateMaterial, max: 0.42});
  merged(plates, plateMaterial, "galerie-plates", {receive: false});

  /* ---------- Essayer son image : elle se pose dans le premier cadre du mur, entière ---------- */
  function hang(id, texture) {
    const entry = entries.get(id);
    if (!entry?.slot) return;
    const {module, slot, bar, exhibit} = entry;
    const room = {w: slot.w - bar * 2 - 0.05, h: slot.h - bar * 2 - 0.05};
    const fit = containSize(texture.image?.width, texture.image?.height, room.w, room.h);
    // L’exemple accroché dans ce cadre laisse la place à l’image du visiteur.
    if (entry.example?.slot === slot) entry.example.mesh.visible = false;
    if (!entry.art) {
      entry.art = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(1.32, 1.3, 1.26), toneMapped: true, transparent: true, opacity: 0}));
      entry.art.name = "galerie-essai";
      entry.art.rotation.y = module.nx * Math.PI / 2;
      entry.art.position.set(module.x + module.nx * (canvasOut(bar) + 0.006), slot.y, slot.z);
      scene.add(entry.art);
    } else {
      entry.art.material.map?.dispose?.();
    }
    entry.art.material.map = texture;
    entry.art.material.opacity = 0;
    entry.art.material.needsUpdate = true;
    entry.art.scale.set(fit.w, fit.h, 1);
    entry.fade = 0;
    entry.since = performance.now();
    exhibit.filled = true;
    state.tried++;
    app.overlay.dataset.rotondeEssai = id;
    if (app.focused?.id === id) app.showCartel(exhibit);
    app.emit("essai", exhibit);
    app.say(t("gallery.tried"));
  }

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
        const fit = containSize(texture.image?.width, texture.image?.height, slot.w - bar * 2 - 0.07, slot.h - bar * 2 - 0.07);
        // Un peu plus de lumière qu’à l’écran : dans une nef claire, un tableau ne doit pas paraître éteint.
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: texture, color: new THREE.Color(1.32, 1.3, 1.26), toneMapped: true}));
        mesh.name = "galerie-exemple";
        mesh.rotation.y = module.nx * Math.PI / 2;
        mesh.position.set(module.x + module.nx * (canvasOut(bar) + 0.003), slot.y, slot.z);
        mesh.scale.set(fit.w, fit.h, 1);
        // Si le visiteur a déjà posé son image dans ce cadre, l’exemple reste caché.
        mesh.visible = !(entry.art && entry.slot === slot);
        scene.add(mesh);
        entry.example = {mesh, slot};
        state.examples++;
        app.overlay.dataset.rotondeExemples = String(state.examples);
      }, undefined, () => {
        // Une image manquante laisse simplement son cadre libre.
      });
    }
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
    const line = "gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );";
    if (mirror.material.fragmentShader.includes(line)) {
      mirror.material.uniforms.mirrorOpacity = {value: mobile ? 0.26 : 0.34};
      mirror.material.fragmentShader = "uniform float mirrorOpacity;\n" + mirror.material.fragmentShader.replace(line, "gl_FragColor = vec4( blendOverlay( base.rgb, color ), mirrorOpacity );");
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
  const seatShadows = [];
  const {length: benchLength, width: benchWidth, height: benchHeight} = GALLERY.bench;
  for (const z of GALLERY.benches) {
    seats.push(
      box(benchWidth, 0.09, benchLength, 0, benchHeight - 0.045, z),
      box(benchWidth - 0.12, benchHeight - 0.09, 0.16, 0, (benchHeight - 0.09) / 2, z - benchLength / 2 + 0.26),
      box(benchWidth - 0.12, benchHeight - 0.09, 0.16, 0, (benchHeight - 0.09) / 2, z + benchLength / 2 - 0.26)
    );
    seatShadows.push(flat(new THREE.PlaneGeometry(benchWidth + 0.7, benchLength + 0.6).rotateX(-Math.PI / 2).translate(0, 0.016, z)));
  }
  merged(seats, benchStone, "galerie-benches", {light: "floor"});
  merged(seatShadows, new THREE.MeshBasicMaterial({color: 0x1a130c, alphaMap: soft, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), "galerie-bench-shadows").renderOrder = 3;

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
  const sunMaterial = new THREE.MeshBasicMaterial({map: sunMap, color: 0xffe2b4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide});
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

  /* ---------- Choisir un format : cinq boutons, un prix chacun, et l’on est mené au mur ---------- */
  const formats = document.createElement("nav");
  formats.className = "rotonde-formats";
  formats.hidden = true;
  formats.setAttribute("aria-label", t("formats.title"));
  const formatsTitle = document.createElement("small");
  formatsTitle.textContent = t("formats.title");
  const formatsRow = document.createElement("div");
  for (const id of GALLERY_FORMAT_IDS) {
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
  const formatsNote = document.createElement("small");
  formatsNote.className = "rotonde-formats-note";
  formatsNote.textContent = t("formats.note");
  formats.append(formatsTitle, formatsRow, formatsNote);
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
  state.tick = (dt, now) => {
    // Le choix du format ne paraît que dans la galerie, quand on marche librement.
    const choosing = app.room === "galerie" && !app.focused && !app.busy && !app.zooming;
    if (choosing !== formatsShown) {
      formatsShown = choosing;
      formats.hidden = !choosing;
    }
    // Rien ne bouge dans la galerie tant qu’on n’y est pas.
    if (app.room !== "galerie") return;
    const night = app.phaseK;
    loadExamples();
    // Le portail jumeau vit lui aussi : ses claveaux se relaient, sans l’assemblage d’ouverture.
    seconds += dt;
    twin.tick(app.reducedMotion ? -1 : ringOpeningEnd() + 2 + seconds, app.reducedMotion ? 0 : now / 1000, night);
    aimSun(now);
    // Soleil chaud le jour, clair de lune la nuit.
    sunMaterial.opacity = 0.2 * (1 - night) + 0.06 * night;
    sunMaterial.color.setRGB(1 - 0.38 * night, 0.886 - 0.17 * night, 0.706 + 0.29 * night);
    if (Math.abs(night - paintedAt) > 0.01) {
      paintedAt = night;
      paintLight(night);
      for (const material of lit) material.lightMapIntensity = LIGHT.day + (LIGHT.night - LIGHT.day) * night;
      for (const material of glowing) material.emissiveIntensity = 0.2 - 0.1 * night;
      for (const item of mirrored) item.material.envMapIntensity = item.share * (1 - 0.7 * night);
    }
    for (const entry of entries.values()) {
      if (!entry.art || entry.fade >= 1) continue;
      entry.fade = Math.min(1, (now - entry.since) / 900);
      entry.art.material.opacity = entry.fade * entry.fade * (3 - 2 * entry.fade);
    }
  };
  state.hang = hang;
  return state;
}
