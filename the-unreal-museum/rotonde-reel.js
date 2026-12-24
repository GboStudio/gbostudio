/**
 * Rotonde Pilote — le réel. Ce module n’ajoute rien à l’écran : il rapproche la salle d’une photo.
 * 1. Lumière précalculée (Blender Cycles, `blender/bake_rotonde.py`), deux cartes pour le sol, les murs et la voûte :
 *    celle du ciel donne les ombres douces (pied des volumes et des colonnes, tour des cadres, corniche),
 *    celle des lampes ajoute leur lumière chaude, rebonds compris, surtout la nuit.
 *    L’ambiance d’ensemble et le rayon du soleil restent ceux de la salle : ils suivent l’heure du visiteur.
 * 2. Matières scannées déjà présentes dans le dépôt (CC0) : plâtre des cimaises, noyer des socles.
 * `?lumiere=non` revient au rendu d’avant, pour comparer. Si une carte manque, rien ne change.
 */
import {BAKE, bakeLamps, domeUv, floorUv, wallIndex, wallUv} from "./rotonde-lumiere.mjs?v=20261224galerie3";

export function initReel(app) {
  const {THREE, scene, mobile} = app;
  const off = new URLSearchParams(location.search).get("lumiere") === "non";
  // `gain` : réglage fin (force des lampes, part des ombres calculées sur l’éclairage direct, profondeur des ombres).
  const state = {name: "reel", baked: false, tick: null, gain: {lamps: 1, direct: 0.85, depth: 1}};
  app.overlay.dataset.rotondeLumiere = off ? "non" : "attente";
  const loader = new THREE.TextureLoader();

  /* ---------- Matières scannées ---------- */
  const tiled = (url, repeat, colour) => {
    const map = loader.load(url);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeat, repeat);
    map.anisotropy = mobile ? 2 : 8;
    if (colour) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  };
  if (!off) {
    const {walnut, panelPlaster} = app.materials;
    if (walnut) {
      walnut.map = tiled("./assets/finishes/smoked-walnut-diff.webp", 1, true);
      walnut.normalMap = tiled("./assets/finishes/smoked-walnut-normal.webp", 1);
      walnut.roughnessMap = tiled("./assets/finishes/smoked-walnut-rough.webp", 1);
      // Teinte choisie pour garder la couleur moyenne des socles d’avant : le scan n’apporte que le veinage.
      walnut.color.set(0x74655c);
      walnut.roughness = 0.72;
      walnut.needsUpdate = true;
    }
    // Relief du plâtre : sur ordinateur seulement. Sur un téléphone il ne se voit pas et pèserait pour rien.
    if (panelPlaster && !mobile && app.quality !== "legere") {
      panelPlaster.normalMap = tiled("./assets/pbr/white-plaster-02-normal-512.webp", 2.4);
      panelPlaster.roughnessMap = tiled("./assets/pbr/white-plaster-02-rough-512.webp", 2.4);
      panelPlaster.normalScale = new THREE.Vector2(0.7, 0.7);
      panelPlaster.roughness = 1;
      panelPlaster.needsUpdate = true;
    }
  }

  /* ---------- Lumière précalculée ---------- */
  if (off) return state;
  const chunk = THREE.ShaderChunk.lights_fragment_maps;
  const line = "vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;";
  const sum = "irradiance += lightMapIrradiance;";
  const ibl = "iblIrradiance += getIBLIrradiance( geometryNormal );";
  if (!chunk.includes(line) || !chunk.includes(sum)) {
    // Le moteur 3D a changé de forme : on garde le rendu d’avant plutôt qu’une lumière fausse.
    console.warn("[Rotonde] lumière précalculée non branchée : moteur inattendu");
    app.overlay.dataset.rotondeLumiere = "absente";
    return state;
  }
  const patched = chunk
    .replace(line, [
      // Carte du ciel : part de lumière du jour reçue ici (1 = à découvert).
      "float bakeShade = mix( 1.0, clamp( dot( lightMapTexel.rgb, vec3( 0.3333 ) ) * bakeOpen, 0.0, bakeCeil ), bakeDepth );",
      // Carte des lampes : lumière ajoutée.
      "vec3 lightMapIrradiance = texture2D( lampMap, vLightMapUv ).rgb * bakeLamp * lightMapIntensity;",
      "reflectedLight.directDiffuse *= mix( 1.0, bakeShade, bakeDirect );"
    ].join("\n\t\t"))
    .replace(sum, "irradiance = irradiance * bakeShade + lightMapIrradiance;")
    .replace(ibl, "iblIrradiance += getIBLIrradiance( geometryNormal ) * bakeShade;");
  const header = "uniform sampler2D lampMap;\nuniform float bakeLamp;\nuniform float bakeDirect;\nuniform float bakeCeil;\nuniform float bakeOpen;\nuniform float bakeDepth;\n";
  const shared = {lampMap: {value: null}, bakeLamp: {value: 0}, bakeDirect: {value: state.gain.direct}, bakeCeil: {value: BAKE.ceiling}};
  const depth = {floor: {value: BAKE.depth.floor}, walls: {value: BAKE.depth.walls}, dome: {value: BAKE.depth.dome}};
  const suffix = mobile ? "1k" : "2k";
  const load = name => new Promise((resolve, reject) => {
    loader.load(`./assets/rotonde/lumiere-${name}-${suffix}.webp`, texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.channel = 1;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      resolve(texture);
    }, undefined, reject);
  });

  function uv1(mesh, fn) {
    const position = mesh.geometry.attributes.position;
    const out = new Float32Array(position.count * 2);
    const point = new THREE.Vector3();
    mesh.updateMatrixWorld(true);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const uv = fn(point, i, position.count);
      out[i * 2] = uv.u;
      out[i * 2 + 1] = uv.v;
    }
    mesh.geometry.setAttribute("uv1", new THREE.BufferAttribute(out, 2));
  }

  /** Pan de mur de chaque sommet, d’après le centre du triangle qui le porte : sans hésitation aux angles. */
  function wallOf(mesh) {
    const {index, attributes: {position}} = mesh.geometry;
    const out = new Int8Array(position.count).fill(-1);
    const corner = new THREE.Vector3();
    mesh.updateMatrixWorld(true);
    for (let t = 0, total = (index ? index.count : position.count) / 3; t < total; t++) {
      const ids = [0, 1, 2].map(k => index ? index.getX(t * 3 + k) : t * 3 + k);
      let x = 0;
      let z = 0;
      for (const id of ids) {
        corner.fromBufferAttribute(position, id).applyMatrix4(mesh.matrixWorld);
        x += corner.x / 3;
        z += corner.z / 3;
      }
      const wall = wallIndex(x, z);
      for (const id of ids) if (out[id] < 0) out[id] = wall;
    }
    return out;
  }

  function lit(mesh, sky, own, surface) {
    // Une matière partagée avec des pièces sans carte de lumière est dédoublée pour cette surface seule.
    const material = own ? mesh.material : mesh.material.clone();
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.lightMap = sky;
    material.lightMapIntensity = 1;
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared, {bakeOpen: {value: 1 / BAKE.open[surface]}, bakeDepth: depth[surface]});
      shader.fragmentShader = header + shader.fragmentShader.replace("#include <lights_fragment_maps>", patched);
    };
    material.customProgramCacheKey = () => key + "|rotonde-lumiere";
    material.needsUpdate = true;
    mesh.material = material;
    return material;
  }

  Promise.all([load("ciel"), load("lampes")]).then(([sky, lamps]) => {
    shared.lampMap.value = lamps;
    const byName = name => scene.children.filter(child => child.isMesh && child.name === name);
    const flat = point => floorUv(point.x, point.z);
    for (const mesh of byName("rotonde-floor")) {
      uv1(mesh, flat);
      lit(mesh, sky, false, "floor");
    }
    for (const mesh of [...byName("rotonde-rosace"), ...byName("rotonde-band").filter(item => item.material !== app.materials.brass)]) {
      uv1(mesh, flat);
      lit(mesh, sky, true, "floor");
    }
    for (const [name, own] of [["rotonde-walls", false], ["rotonde-niches", true], ["rotonde-trims", false], ["rotonde-frieze", true]]) {
      for (const mesh of byName(name)) {
        const walls = wallOf(mesh);
        uv1(mesh, (point, index) => wallUv(point.x, point.y, point.z, walls[index] < 0 ? wallIndex(point.x, point.z) : walls[index]));
        lit(mesh, sky, own, "walls");
      }
    }
    for (const mesh of byName("rotonde-dome")) {
      uv1(mesh, point => domeUv(point.x, point.z));
      lit(mesh, sky, true, "dome");
    }
    // Les ombres peintes sous les volumes s’effacent en partie : l’ombre calculée prend le relais.
    for (const mesh of byName("rotonde-contact")) mesh.material.opacity *= 0.6;
    state.baked = true;
    state.tick = () => {
      const {lamps: l, direct, depth: d} = state.gain;
      shared.bakeLamp.value = bakeLamps(app.phaseK) * l;
      shared.bakeDirect.value = direct;
      for (const surface of Object.keys(depth)) depth[surface].value = Math.min(1, BAKE.depth[surface] * d);
    };
    state.tick();
    app.overlay.dataset.rotondeLumiere = "ombres+lampes";
  }).catch(error => {
    console.warn("[Rotonde] lumière précalculée absente", error?.message || error);
    app.overlay.dataset.rotondeLumiere = "absente";
  });
  return state;
}
