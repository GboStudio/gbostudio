/**
 * Rotonde Pilote — le ciel et la lumière du dehors.
 * Un ciel photographié (CC0) au-dessus d’une mer de brume, une planète aux anneaux, des roches scannées
 * (CC0) en apesanteur, des météores, le rayon de l’oculus qui suit l’heure du visiteur, et ce que la
 * saison fait tomber par l’oculus. La planète est une vraie sphère éclairée de côté : son terminateur,
 * l’ombre des anneaux sur le globe et celle du globe sur les anneaux sont calculés, pas peints.
 * Seuls des fichiers du musée sont chargés : aucun autre serveur n’est appelé.
 */
import {DOME, ENTRANCE} from "./rotonde-layout.mjs?v=20261224galerie4";
import {
  PLANET,
  beamLanding,
  clockSun,
  meteorPath,
  meteorWait,
  planetDirection,
  planetRadius,
  resolveClock,
  resolveSeason,
  sunVector
} from "./rotonde-astres.mjs?v=20261224galerie4";

const NOISE = `
float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

/** La photo de ciel, lue dans une direction du monde, et la part de nuage qu’elle y montre. */
const CLOUDS = `
uniform sampler2D clouds; uniform float turn; uniform float cloudMix;
vec3 skyPhoto(vec3 d){
  vec2 uv = vec2(atan(d.z, d.x) / 6.28318530718 + 0.5 + turn, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359 + 0.5);
  return texture2D(clouds, uv).rgb;
}
float cloudCover(vec3 d){
  vec3 photo = skyPhoto(d);
  return smoothstep(0.3, 0.72, dot(photo, vec3(0.299, 0.587, 0.114))) * smoothstep(0.03, 0.3, d.y) * cloudMix;
}`;

const RING = `
float ringDensity(float r){
  float x = (r - ${PLANET.ringInner.toFixed(3)}) / ${(PLANET.ringOuter - PLANET.ringInner).toFixed(3)};
  if (x < 0.0 || x > 1.0) return 0.0;
  float d = 0.6 + 0.4 * sin(x * 71.0) * sin(x * 23.0 + 1.3);
  d *= smoothstep(0.0, 0.05, x) * smoothstep(1.0, 0.95, x);
  d *= 1.0 - 0.94 * smoothstep(0.035, 0.0, abs(x - 0.6));
  d *= 0.3 + 0.7 * smoothstep(0.0, 0.28, x);
  return clamp(d, 0.0, 1.0);
}`;

/** Grain posé dans le rayon selon la saison : neige, pétales, pollen doré, feuilles. */
const SEASON_LOOK = {
  hiver: {count: 110, size: 0.075, fall: 0.5, sway: 0.22, tint: [255, 255, 255], shape: "dot", glow: false},
  printemps: {count: 70, size: 0.11, fall: 0.42, sway: 0.38, tint: [255, 196, 214], shape: "petal", glow: false},
  ete: {count: 90, size: 0.05, fall: -0.07, sway: 0.16, tint: [255, 214, 130], shape: "dot", glow: true},
  automne: {count: 60, size: 0.14, fall: 0.62, sway: 0.5, tint: [222, 132, 52], shape: "leaf", glow: false}
};

function grainTexture(THREE, look) {
  const board = document.createElement("canvas");
  board.width = board.height = 64;
  const ctx = board.getContext("2d");
  const [r, g, b] = look.tint;
  ctx.translate(32, 32);
  if (look.shape === "dot") {
    const soft = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    soft.addColorStop(0, `rgba(${r},${g},${b},1)`);
    soft.addColorStop(0.45, `rgba(${r},${g},${b},0.55)`);
    soft.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = soft;
    ctx.fillRect(-32, -32, 64, 64);
  } else {
    ctx.rotate(0.6);
    const fill = ctx.createLinearGradient(-26, 0, 26, 0);
    fill.addColorStop(0, `rgba(${r},${g},${b},0.95)`);
    fill.addColorStop(1, `rgba(${Math.round(r * 0.82)},${Math.round(g * 0.7)},${Math.round(b * 0.7)},0.95)`);
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (look.shape === "petal") ctx.ellipse(0, 0, 26, 14, 0, 0, Math.PI * 2);
    else {
      ctx.moveTo(-28, 0);
      ctx.quadraticCurveTo(0, -20, 28, 0);
      ctx.quadraticCurveTo(0, 20, -28, 0);
    }
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Traînée de météore : tête vive à droite, queue qui s’efface à gauche. */
function streakTexture(THREE) {
  const board = document.createElement("canvas");
  board.width = 256;
  board.height = 32;
  const ctx = board.getContext("2d");
  const image = ctx.createImageData(256, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 256; x++) {
      const along = x / 255;
      const across = Math.abs(y - 15.5) / 15.5;
      const width = 0.18 + 0.82 * along * along;
      const core = Math.max(0, 1 - across / width);
      const value = Math.pow(along, 2.2) * core * core + Math.pow(Math.max(0, 1 - Math.hypot((255 - x) / 22, (y - 15.5) / 11)), 1.5);
      const at = (y * 256 + x) * 4;
      image.data[at] = image.data[at + 1] = image.data[at + 2] = 255;
      image.data[at + 3] = Math.round(Math.min(1, value) * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(board);
}

export function initCiel(app) {
  const {THREE, scene, camera, world, mobile, reducedMotion} = app;
  const season = resolveSeason(location.search, new Date());
  app.overlay.dataset.rotondeSaison = season;
  const up = new THREE.Vector3(0, 1, 0);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpC = new THREE.Vector3();
  const tmpD = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();

  /* ---------- Voûte céleste : brume à l’horizon, photo de ciel au-dessus, étoiles et voie lactée la nuit ---------- */
  const blank = new THREE.DataTexture(new Uint8Array([128, 150, 180, 255]), 1, 1);
  blank.needsUpdate = true;
  const shared = {clouds: {value: blank}, turn: {value: 0}, cloudMix: {value: 0}};
  const old = world.sky;
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: {value: old.uniforms.top.value.clone()},
      mid: {value: old.uniforms.mid.value.clone()},
      bot: {value: old.uniforms.bot.value.clone()},
      night: {value: old.uniforms.night.value},
      ...shared
    },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec3 vP;
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform float night;
      ${NOISE}
      ${CLOUDS}
      void main(){
        vec3 d = normalize(vP);
        float h = d.y;
        vec3 c = mix(bot, mid, smoothstep(-0.15, 0.18, h));
        c = mix(c, top, smoothstep(0.12, 0.72, h));
        vec3 photo = skyPhoto(d);
        float luma = dot(photo, vec3(0.299, 0.587, 0.114));
        float above = smoothstep(0.03, 0.3, h) * cloudMix;
        float cover = smoothstep(0.3, 0.72, luma) * above;
        // Le jour : la photo elle-même. La nuit : il n’en reste que des nuages à peine éclairés par la lune.
        vec3 day = mix(c, photo, above);
        vec3 dark = c + vec3(0.5, 0.58, 0.78) * cover * 0.07;
        vec3 sky = mix(day, dark, night);
        float gap = 1.0 - 0.9 * cover;
        vec3 q = d * 210.0;
        vec3 g = floor(q);
        float pick = hash(g);
        float spark = 1.0 - smoothstep(0.05, 0.4, length(fract(q) - 0.5));
        vec3 warmth = mix(vec3(0.72, 0.8, 1.0), vec3(1.0, 0.9, 0.76), hash(g + 7.0));
        sky += warmth * step(0.9962, pick) * spark * (0.35 + 0.65 * hash(g + 3.0)) * smoothstep(0.02, 0.4, h) * night * gap;
        float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.5, -0.79))) * 3.2, 2.0));
        sky += vec3(0.12, 0.14, 0.21) * band * (0.45 + 0.55 * noise(d * 9.0)) * night * gap;
        gl_FragColor = vec4(sky, 1.0);
      }`
  });
  world.skyMesh.material = skyMaterial;
  world.sky = skyMaterial;
  old.dispose();
  app.refreshPhase();

  // Photo de ciel du musée (Poly Haven, CC0). Tant qu’elle n’est pas là, le dégradé seul est affiché.
  let cloudGoal = 0;
  new THREE.TextureLoader().load(`./assets/sky/kloofendal-38d-${mobile ? "1k" : "2k"}.jpg`, texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    // Pas de mipmaps : la couture de la carte ne dessine pas de ligne dans le ciel.
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    shared.clouds.value = texture;
    cloudGoal = 1;
  }, undefined, () => {
    cloudGoal = 0;
  });

  /* ---------- Ce qui est « à l’infini » suit le regard : planète, anneaux, météores ---------- */
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const FAR = 30;
  const blendOver = {transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false};
  const bodyUniforms = {light: {value: new THREE.Vector3(0, 0, 1)}, eye: {value: new THREE.Vector3(0, 0, 1)}, eyeAt: {value: new THREE.Vector3(0, 0, 9)}, haze: {value: skyMaterial.uniforms.top.value}, veil: {value: 0}, time: {value: 0}, ...shared};
  // Les astres sont dessinés à la profondeur du fond : toujours derrière la salle et le temple, quelle que soit leur taille.
  const bodyVertex = "varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vN = normalize(position); vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w * 0.9999; }";
  const planetMaterial = new THREE.ShaderMaterial({
    ...blendOver,
    depthWrite: false,
    uniforms: bodyUniforms,
    vertexShader: bodyVertex,
    fragmentShader: `
      varying vec3 vN; varying vec3 vW;
      uniform vec3 light; uniform vec3 eye; uniform vec3 haze; uniform float veil; uniform float time;
      ${NOISE}
      ${CLOUDS}
      ${RING}
      void main(){
        vec3 n = normalize(vN);
        float lat = n.y;
        // Ceintures d’une géante gazeuse : des bandes de latitude, froissées par un bruit lent.
        float warp = noise(vec3(n.x * 3.0, lat * 14.0, n.z * 3.0) + time * 0.012) - 0.5;
        float bands = sin((lat + warp * 0.05) * 33.0) * 0.5 + 0.5;
        float streaks = noise(vec3(n.x * 9.0 + time * 0.02, lat * 58.0, n.z * 9.0));
        vec3 albedo = mix(vec3(0.83, 0.68, 0.48), vec3(0.95, 0.89, 0.78), smoothstep(0.2, 0.8, bands));
        albedo = mix(albedo, vec3(0.6, 0.39, 0.29), smoothstep(0.6, 0.95, streaks) * 0.32);
        albedo *= 1.0 - 0.38 * pow(abs(lat), 3.0);
        float facing = dot(n, light);
        float lit = smoothstep(-0.1, 0.3, facing) * (0.3 + 0.7 * max(facing, 0.0));
        // Ombre des anneaux sur le globe : on remonte vers le soleil jusqu’au plan de l’équateur.
        if (abs(light.y) > 0.0001) {
          float reach = -n.y / light.y;
          if (reach > 0.0) lit *= 1.0 - 0.78 * ringDensity(length((n + light * reach).xz));
        }
        float edge = max(dot(n, eye), 0.0);
        float rim = pow(1.0 - edge, 2.5);
        vec3 col = albedo * lit + vec3(0.45, 0.6, 0.85) * rim * (0.2 + 0.8 * lit) * 0.3 + albedo * 0.012;
        float limb = smoothstep(0.0, 0.11, edge);
        float cover = cloudCover(normalize(vW - cameraPosition));
        // La nuit le disque masque les étoiles ; le jour sa lumière s’ajoute au ciel, comme la lune en plein
        // midi. Dans les deux cas l’air est devant lui : la face sombre prend la couleur du ciel, jamais du noir.
        float solid = (1.0 - veil) * (1.0 - 0.6 * cover) * limb;
        gl_FragColor = vec4(col * mix(1.0, 0.66, veil) * (1.0 - 0.5 * cover) * limb + haze * solid, solid);
      }`
  });
  const ringMaterial = new THREE.ShaderMaterial({
    ...blendOver,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: bodyUniforms,
    vertexShader: bodyVertex,
    fragmentShader: `
      varying vec3 vP; varying vec3 vW;
      uniform vec3 light; uniform vec3 eyeAt; uniform vec3 haze; uniform float veil;
      ${CLOUDS}
      ${RING}
      void main(){
        float r = length(vP.xz);
        float d = ringDensity(r);
        if (d < 0.01) discard;
        // La moitié des anneaux qui passe derrière le globe est cachée par lui : on le vérifie le long du regard.
        vec3 toEye = eyeAt - vP;
        float span = length(toEye);
        toEye /= span;
        float bv = dot(vP, toEye);
        float hv = bv * bv - dot(vP, vP) + 1.0;
        if (bv < 0.0 && hv > 0.0 && -bv - sqrt(hv) < span) discard;
        float x = (r - ${PLANET.ringInner.toFixed(3)}) / ${(PLANET.ringOuter - PLANET.ringInner).toFixed(3)};
        vec3 tint = mix(vec3(0.72, 0.63, 0.5), vec3(0.94, 0.89, 0.79), 0.5 + 0.5 * sin(x * 13.0));
        // Ombre du globe sur les anneaux.
        float b = dot(vP, light);
        float inShadow = (b < 0.0 && b * b - dot(vP, vP) + 1.0 > 0.0) ? 0.05 : 1.0;
        vec3 col = tint * (0.5 + 0.5 * abs(light.y)) * inShadow * d;
        float cover = cloudCover(normalize(vW - cameraPosition));
        float solid = (1.0 - veil) * d * 0.92 * (1.0 - 0.6 * cover);
        gl_FragColor = vec4(col * mix(1.0, 0.6, veil) * (1.0 - 0.5 * cover) + haze * solid, solid);
      }`
  });
  const planet = new THREE.Group();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 40 : 64, mobile ? 28 : 44), planetMaterial);
  globe.renderOrder = -8;
  const ringGeometry = new THREE.RingGeometry(PLANET.ringInner, PLANET.ringOuter, mobile ? 96 : 160, 1);
  ringGeometry.rotateX(-Math.PI / 2);
  const rings = new THREE.Mesh(ringGeometry, ringMaterial);
  rings.renderOrder = -7;
  planet.add(globe, rings);
  globe.frustumCulled = rings.frustumCulled = false;
  skyGroup.add(planet);
  const planetAt = new THREE.Vector3();
  const planetSide = new THREE.Vector3();
  const planetUp = new THREE.Vector3();

  let placed = "";
  let outside = false;
  function placePlanet(where) {
    placed = where;
    const dir = planetDirection(where, camera.aspect);
    planetAt.set(dir.x, dir.y, dir.z);
    planet.position.copy(planetAt).multiplyScalar(FAR);
    planet.scale.setScalar(FAR * Math.tan(planetRadius(where)));
    // L’axe de la planète penche vers le visiteur : les anneaux s’ouvrent en ellipse.
    planetSide.crossVectors(Math.abs(planetAt.y) > 0.96 ? tmpA.set(1, 0, 0) : up, planetAt).normalize();
    planetUp.crossVectors(planetAt, planetSide).normalize();
    tmpA.copy(planetUp).multiplyScalar(Math.cos(PLANET.tilt)).addScaledVector(planetAt, -Math.sin(PLANET.tilt)).normalize();
    tmpA.applyAxisAngle(planetAt, PLANET.roll);
    planet.quaternion.setFromUnitVectors(up, tmpA);
    app.overlay.dataset.rotondePlanete = where;
  }
  placePlanet("salle");
  app.on("entrance", active => {
    outside = active;
    placePlanet(active ? "parvis" : "salle");
  });

  /* ---------- Météores ---------- */
  const streakMap = streakTexture(THREE);
  const streakGeometry = new THREE.PlaneGeometry(1, 1);
  streakGeometry.translate(-0.5, 0, 0);
  const meteors = Array.from({length: 3}, () => {
    const mesh = new THREE.Mesh(streakGeometry, new THREE.MeshBasicMaterial({map: streakMap, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide}));
    mesh.material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n\tgl_Position.z = gl_Position.w * 0.9998;");
    };
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = -6;
    skyGroup.add(mesh);
    return {mesh, path: null, k: 0};
  });
  let meteorSeed = Math.floor(Date.now() / 1000) % 100000;
  let meteorIn = 2.5;
  let meteorCount = 0;
  const centre = new THREE.Vector3();
  const axisU = new THREE.Vector3();
  const axisV = new THREE.Vector3();

  function skyPoint(target, u, v) {
    return target.copy(centre).addScaledVector(axisU, Math.tan(u)).addScaledVector(axisV, Math.tan(v)).normalize().multiplyScalar(FAR - 1);
  }

  function launchMeteor() {
    const slot = meteors.find(item => !item.path);
    if (!slot) return;
    // Milieu du ciel visible : l’oculus dans la salle, le ciel au-dessus du fronton sur le parvis.
    if (app.entering) centre.set(0, 0.62, -0.78).normalize();
    // Dans la galerie, le ciel se voit par la verrière : les météores passent au zénith.
    else if (app.room === "galerie") centre.set(0, 0.995, -0.1).normalize();
    else centre.set(-camera.position.x, DOME.topY + 4 - camera.position.y, -camera.position.z).normalize();
    axisU.crossVectors(Math.abs(centre.y) > 0.96 ? tmpA.set(0, 0, 1) : up, centre).normalize();
    axisV.crossVectors(centre, axisU).normalize();
    slot.path = meteorPath(meteorSeed++);
    slot.from = skyPoint(new THREE.Vector3(), slot.path.from.u, slot.path.from.v);
    slot.to = skyPoint(new THREE.Vector3(), slot.path.to.u, slot.path.to.v);
    slot.k = 0;
    slot.mesh.material.color.set(slot.path.big ? 0xffc890 : 0xdfeaff);
    slot.mesh.visible = true;
    meteorCount++;
    app.overlay.dataset.rotondeMeteores = String(meteorCount);
  }

  function tickMeteors(dt, night) {
    if (!reducedMotion) {
      meteorIn -= dt;
      if (meteorIn <= 0) {
        launchMeteor();
        meteorIn = meteorWait(meteorSeed, night > 0.5);
      }
    }
    for (const item of meteors) {
      if (!item.path) continue;
      item.k += dt / item.path.seconds;
      if (item.k >= 1) {
        item.path = null;
        item.mesh.visible = false;
        continue;
      }
      const head = tmpA.lerpVectors(item.from, item.to, item.k).normalize().multiplyScalar(FAR - 1);
      const along = tmpB.subVectors(item.to, item.from).normalize();
      const across = tmpC.crossVectors(head, along).normalize();
      const length = (item.path.big ? 5.2 : 3.4) * Math.min(1, item.k * 5);
      const width = item.path.big ? 0.5 : 0.24;
      item.mesh.matrix.makeBasis(along.multiplyScalar(length), across.multiplyScalar(width), tmpD.copy(head).normalize());
      item.mesh.matrix.setPosition(head);
      // Pâle en plein jour, vif la nuit ; il s’allume et s’éteint en douceur.
      item.mesh.material.opacity = Math.pow(Math.sin(Math.PI * item.k), 0.6) * item.path.glow * (0.4 + 0.6 * night);
    }
  }

  /* ---------- Roches scannées en apesanteur : au-dessus de la voûte et autour du parvis ---------- */
  const rockSets = [];
  const dummy = new THREE.Object3D();
  function placeRocks(geometry, material, spots, origin) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const items = spots.map(([x, y, z, size], index) => ({x: origin.x + x, y: origin.y + y, z: origin.z + z, size, spin: 0.03 + (index % 4) * 0.014, drift: 0.25 + (index % 3) * 0.15, phase: index * 2.3}));
    scene.add(mesh);
    const set = {mesh, items};
    rockSets.push(set);
    tickRocks(set, 0);
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 6;
    return mesh;
  }
  function tickRocks(set, time) {
    for (let i = 0; i < set.items.length; i++) {
      const rock = set.items[i];
      dummy.position.set(rock.x, rock.y + Math.sin(time * 0.2 + rock.phase) * rock.drift, rock.z);
      dummy.rotation.set(rock.phase + time * rock.spin, rock.phase * 1.7 + time * rock.spin * 0.7, rock.phase * 0.4);
      dummy.scale.setScalar(rock.size);
      dummy.updateMatrix();
      set.mesh.setMatrixAt(i, dummy.matrix);
    }
    set.mesh.instanceMatrix.needsUpdate = true;
  }
  if (app.quality !== "legere") {
    app.loadModel("./assets/rocks/ph-b/rotonde.gltf").then(gltf => {
      let source = null;
      gltf.scene.traverse(node => {
        if (node.isMesh && !source) source = node;
      });
      if (!source) return;
      // Le scan est ramené à un mètre et centré : chaque roche choisit ensuite sa taille.
      const geometry = source.geometry.clone();
      geometry.computeBoundingBox();
      const size = new THREE.Vector3();
      const middle = new THREE.Vector3();
      geometry.boundingBox.getSize(size);
      geometry.boundingBox.getCenter(middle);
      geometry.translate(-middle.x, -middle.y, -middle.z);
      geometry.scale(1 / Math.max(size.x, size.y, size.z), 1 / Math.max(size.x, size.y, size.z), 1 / Math.max(size.x, size.y, size.z));
      const material = source.material;
      material.side = THREE.FrontSide;
      material.envMapIntensity = 0.7;
      const above = [[1.6, 15.2, -3.4, 1.5], [-3.4, 18.5, 1.2, 2.2], [3.8, 21, 2.6, 2.8], [-1.2, 24.5, -5.2, 3.4], [5.4, 16.4, -1.2, 1.1], [-5.2, 22, 4.4, 2.6], [0.4, 28, 6.2, 4]];
      const around = [[-12, 9, -4, 2.4], [14, 13, -10, 3.2], [-6, 17, -16, 2.8], [9.5, 5.5, 6, 1.3], [-17, 5, 2, 1.9], [21, 19, -24, 4.8], [-9, 2.6, 9, 0.9]];
      placeRocks(geometry, material, above.slice(0, mobile ? 4 : 7), {x: 0, y: 0, z: 0});
      placeRocks(geometry, material, around.slice(0, mobile ? 4 : 7), ENTRANCE);
      app.overlay.dataset.rotondeRoches = "1";
    }).catch(error => {
      console.warn("[Rotonde] roches", error);
    });
  }

  /* ---------- La saison tombe par l’oculus ---------- */
  const look = SEASON_LOOK[season];
  const grainCount = Math.round(look.count * (mobile ? 0.55 : 1));
  const grainSeeds = new Float32Array(grainCount * 4);
  const grainPositions = new Float32Array(grainCount * 3);
  for (let i = 0; i < grainCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random()) * (DOME.oculusRadius - 0.5);
    grainSeeds[i * 4] = Math.cos(angle) * radius;
    grainSeeds[i * 4 + 1] = Math.sin(angle) * radius;
    grainSeeds[i * 4 + 2] = Math.random();
    grainSeeds[i * 4 + 3] = 0.7 + Math.random() * 0.6;
  }
  const grainGeometry = new THREE.BufferGeometry();
  grainGeometry.setAttribute("position", new THREE.BufferAttribute(grainPositions, 3));
  const grainMaterial = new THREE.PointsMaterial({map: grainTexture(THREE, look), size: look.size, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: look.glow ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false});
  const grains = new THREE.Points(grainGeometry, grainMaterial);
  grains.frustumCulled = false;
  scene.add(grains);
  const travel = DOME.topY + 0.6;

  function tickGrains(time, night) {
    const position = grainGeometry.attributes.position;
    for (let i = 0; i < grainCount; i++) {
      const pace = grainSeeds[i * 4 + 3];
      const cycle = ((grainSeeds[i * 4 + 2] + time * Math.abs(look.fall) * pace / travel) % 1 + 1) % 1;
      // Ce qui tombe part de l’oculus ; le pollen de l’été, lui, monte du sol.
      const y = look.fall > 0 ? travel - cycle * travel : cycle * travel;
      const sway = Math.sin(time * 0.6 * pace + i) * look.sway * (1 - y / travel + 0.3);
      position.setXYZ(i, grainSeeds[i * 4] + sway, y, grainSeeds[i * 4 + 1] + Math.cos(time * 0.45 * pace + i * 1.7) * look.sway * 0.7);
    }
    position.needsUpdate = true;
    grainMaterial.opacity = (reducedMotion ? 0.5 : 0.85) * (1 - 0.35 * night);
  }
  if (reducedMotion) tickGrains(12, 0);

  /* ---------- Le rayon de l’oculus suit l’heure ---------- */
  const down = new THREE.Vector3(0, -1, 0);
  let aimedAt = -1;
  let aimedPhase = -1;
  function aim(now) {
    const night = app.phaseK > 0.5;
    const hours = resolveClock(location.search, new Date());
    const sun = clockSun(hours, night);
    const vector = sunVector(sun);
    const landing = beamLanding(vector);
    if (world.oculus) {
      world.oculus.position.set(vector.x * 1.6, DOME.topY + vector.y * 1.6, vector.z * 1.6);
      world.oculus.target.position.set(landing.x, landing.y, landing.z);
      world.oculus.target.updateMatrixWorld();
    }
    if (world.beam) world.beam.quaternion.setFromUnitVectors(down, tmpA.set(landing.x, landing.y - DOME.topY, landing.z).normalize());
    if (world.sunPoolMesh) {
      // Sur un mur, la flaque de lumière au sol s’efface : il n’en reste qu’un reflet au pied du mur.
      world.sunPoolMesh.position.set(landing.x * (landing.onFloor ? 1 : 0.86), 0.028, landing.z * (landing.onFloor ? 1 : 0.86));
      world.sunPoolScale = landing.onFloor ? 1 : 0.3;
    }
    // La photo du ciel tourne avec l’astre : son soleil voilé est là où le rayon prend sa source.
    shared.turn.value = 0.6 - (Math.atan2(vector.z, vector.x) / (Math.PI * 2) + 0.5);
    app.overlay.dataset.rotondeSoleil = `${Math.round(sun.azimuth * 180 / Math.PI)}/${Math.round(sun.elevation * 180 / Math.PI)}/${landing.onFloor ? "sol" : "mur"}`;
    app.refreshPhase();
    aimedAt = now;
    aimedPhase = night ? 1 : 0;
  }
  aim(0);

  function applyQuality(tier) {
    const light = tier === "legere";
    grains.visible = !light;
    for (const set of rockSets) set.mesh.visible = !light;
  }
  app.on("quality", applyQuality);
  applyQuality(app.quality);

  const sideLight = new THREE.Vector3();
  return {
    name: "ciel",
    aim,
    tick(dt, now) {
      const time = now / 1000;
      const night = app.phaseK;
      skyGroup.position.copy(camera.position);
      // Dans la galerie, la planète se lève dans l’axe de la nef, derrière la fenêtre ronde du fond.
      const here = outside ? "parvis" : app.room === "galerie" ? "galerie" : "salle";
      if (here !== placed) placePlanet(here);
      shared.cloudMix.value += (cloudGoal - shared.cloudMix.value) * Math.min(1, dt * 1.2);
      // Le rayon bouge peu : il est recalé chaque demi-minute, et dès que le jour ou la nuit bascule.
      if (now - aimedAt > 30000 || (night > 0.5 ? 1 : 0) !== aimedPhase) aim(now);
      // La planète est éclairée de côté et un peu de face : un large croissant gibbeux, de jour comme de nuit.
      // (Éclairée par le soleil de la salle, toujours proche d’elle dans le ciel, elle ne serait qu’un fil.)
      sideLight.copy(planetSide).multiplyScalar(0.82).addScaledVector(planetUp, 0.32).addScaledVector(planetAt, -0.47).normalize();
      tmpQ.copy(planet.quaternion).invert();
      bodyUniforms.light.value.copy(sideLight).applyQuaternion(tmpQ);
      bodyUniforms.eye.value.copy(planetAt).negate().applyQuaternion(tmpQ);
      // Œil dans le repère de la planète, en rayons de planète.
      bodyUniforms.eyeAt.value.copy(planetAt).multiplyScalar(-FAR / planet.scale.x).applyQuaternion(tmpQ);
      bodyUniforms.veil.value = 1 - night;
      bodyUniforms.time.value = time;
      tickMeteors(dt, night);
      if (!reducedMotion) {
        if (grains.visible) tickGrains(time, night);
        for (const set of rockSets) if (set.mesh.visible) tickRocks(set, time);
      }
    }
  };
}
