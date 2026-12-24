/**
 * Rotonde Pilote — le portail de pierre du centre de la salle et les tubes du néon qui y est suspendu.
 *
 * Le portail est un anneau de claveaux de marbre posés à joints vifs, tenus par des agrafes de laiton,
 * avec un filet de laiton sur la face intérieure. Il sort d’un emmarchement de deux marches : on le traverse.
 * Ses claveaux vivent (`rotonde-claveaux.mjs`) : ils descendent de l’oculus, se calent, puis se relaient.
 * Un voile de lumière occupe l’ouverture ; le néon du visiteur pend du claveau du sommet.
 */
import {NEON_SIGN, RING} from "./rotonde-layout.mjs?v=20261224interne1";
import {roundCorners} from "./rotonde-polices.mjs?v=20261224interne1";
import {ringAway, ringMovable} from "./rotonde-claveaux.mjs?v=20261224interne1";

/** Géométrie sans index, prête à être fusionnée (certaines le sont déjà). */
function flat(geometry) {
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Secteur d’anneau extrudé, centré sur le plan de l’anneau. */
function sector(THREE, from, to, inner, outer, depth, bevel = 0) {
  const shape = new THREE.Shape();
  shape.moveTo(Math.cos(from) * outer, Math.sin(from) * outer);
  shape.absarc(0, 0, outer, from, to, false);
  shape.lineTo(Math.cos(to) * inner, Math.sin(to) * inner);
  shape.absarc(0, 0, inner, to, from, true);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    steps: 1,
    curveSegments: 5,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2
  });
  geometry.translate(0, 0, -(depth - bevel * 2) / 2);
  return geometry;
}

const STEP = Math.PI * 2 / RING.blocks;
const MIDDLE = (RING.inner + RING.outer) / 2;
const HALF = STEP / 2 - 0.006 / (RING.inner + RING.outer);

/** Voile de lumière du portail : des reflets doux qui glissent, comme une eau tenue debout. */
function veilTexture(THREE) {
  const size = 256;
  const sheet = document.createElement("canvas");
  sheet.width = size;
  sheet.height = size;
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  const random = seeded(77);
  ctx.globalCompositeOperation = "lighter";
  // Taches reportées sur les bords : la texture se répète sans couture.
  for (let i = 0; i < 46; i++) {
    const x = random() * size;
    const y = random() * size;
    const r = 18 + random() * 46;
    const strength = 0.05 + random() * 0.1;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const glow = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        glow.addColorStop(0, `rgba(255, 244, 222, ${strength.toFixed(3)})`);
        glow.addColorStop(1, "rgba(255, 244, 222, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

/**
 * Matière du voile : une pellicule de lumière tenue par la pierre. Dense contre l’anneau, presque claire au
 * milieu pour qu’on lise le néon et qu’on voie de l’autre côté ; des reflets y glissent lentement.
 */
function veilMaterial(THREE, map) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tex: {value: map},
      time: {value: 0},
      strength: {value: 1},
      tint: {value: new THREE.Color(1, 0.955, 0.87)}
    },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "uniform sampler2D tex; uniform float time; uniform float strength; uniform vec3 tint; varying vec2 vUv;",
      "void main(){",
      "  float r = length(vUv - 0.5) * 2.0;",
      "  float a = texture2D(tex, vUv * 1.6 + vec2(time * 0.016, -time * 0.013)).r;",
      "  float b = texture2D(tex, vUv * 2.3 + vec2(-time * 0.011, time * 0.021)).r;",
      "  float shimmer = a * b * 5.0 + (a + b) * 0.3;",
      "  float rim = smoothstep(0.5, 1.0, r);",
      // Une pellicule de lumière, pas un verre dépoli : presque rien au milieu, un liseré contre la pierre.
      "  float alpha = strength * (0.008 + 0.2 * rim * rim * rim + shimmer * (0.035 + 0.3 * rim * rim));",
      "  gl_FragColor = vec4(tint, clamp(alpha, 0.0, 0.6));",
      "}"
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false
  });
}

/** Le marbre des claveaux : chaque pierre décale son veinage (attribut `aSlab`) et porte sa propre teinte. */
export function ringMarble(THREE, base) {
  const material = base.clone();
  material.color = new THREE.Color(0xf6f1e8);
  material.roughness = 0.5;
  material.onBeforeCompile = shader => {
    shader.vertexShader = "attribute vec2 aSlab;\n" + shader.vertexShader.replace(
      "#include <uv_vertex>",
      [
        "#include <uv_vertex>",
        "#ifdef USE_MAP",
        "vMapUv += aSlab;",
        "#endif",
        "#ifdef USE_NORMALMAP",
        "vNormalMapUv += aSlab;",
        "#endif",
        "#ifdef USE_ROUGHNESSMAP",
        "vRoughnessMapUv += aSlab;",
        "#endif"
      ].join("\n")
    );
  };
  material.customProgramCacheKey = () => "rotonde-claveau";
  return material;
}

/**
 * Construit un portail. `materials.marble` vient de `ringMarble`.
 * Renvoie le groupe (tourné vers `facing`) et `tick(seconds)` : `seconds` se compte depuis l’arrivée du
 * visiteur ; une valeur négative ou absente laisse tous les claveaux à leur place.
 */
export function buildRing(THREE, mergeGeometries, materials, {facing = RING.facing, veil = null} = {}) {
  const group = new THREE.Group();
  group.name = "rotonde-ring";
  group.rotation.y = facing;
  const add = (parent, geometry, material, name, cast = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  /* Emmarchement : deux marches rondes, un filet de laiton, un seuil de laiton sous l’ouverture. */
  const {top, radius, stepRadius} = RING.platform;
  const steps = [
    new THREE.CylinderGeometry(stepRadius, stepRadius, top / 2, 80).translate(0, top / 4, 0),
    new THREE.CylinderGeometry(radius - 0.02, radius, top / 2, 80).translate(0, top * 0.75, 0)
  ];
  add(group, mergeGeometries(steps.map(flat), false), materials.stone, "rotonde-bench");
  steps.forEach(geometry => geometry.dispose());
  const sill = Math.sqrt(Math.max(0.01, RING.inner * RING.inner - (RING.y - top) * (RING.y - top)));
  const trims = [
    new THREE.TorusGeometry(radius + 0.004, 0.011, 8, 96).rotateX(Math.PI / 2).translate(0, top / 2 + 0.006, 0),
    new THREE.BoxGeometry(sill * 2 + 0.36, 0.008, 0.026).translate(0, top + 0.004, RING.depth / 2 + 0.05),
    new THREE.BoxGeometry(sill * 2 + 0.36, 0.008, 0.026).translate(0, top + 0.004, -RING.depth / 2 - 0.05)
  ];
  add(group, mergeGeometries(trims.map(flat), false), materials.brass, "rotonde-ring-trims", false);
  trims.forEach(geometry => geometry.dispose());

  const ringGroup = new THREE.Group();
  ringGroup.position.y = RING.y;
  group.add(ringGroup);

  /* Un claveau type, centré sur lui-même : la pierre, ses laitons, son cœur sombre. */
  const stone = sector(THREE, -HALF, HALF, RING.inner, RING.outer, RING.depth, 0.012).translate(-MIDDLE, 0, 0);
  stone.computeVertexNormals();
  const uv = stone.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.27, uv.getY(i) * 0.27);
  const clamps = [flat(sector(THREE, -HALF, HALF, RING.inner - 0.004, RING.inner + 0.003, 0.036).translate(-MIDDLE, 0, 0))];
  for (const side of [-1, 1]) {
    const clamp = new THREE.BoxGeometry(0.03, 0.14, 0.008);
    clamp.rotateZ(STEP / 2);
    clamp.translate(Math.cos(STEP / 2) * MIDDLE - MIDDLE, Math.sin(STEP / 2) * MIDDLE, side * (RING.depth / 2 - 0.002));
    clamps.push(flat(clamp));
  }
  const brassGeometry = mergeGeometries(clamps, false);
  clamps.forEach(geometry => geometry.dispose());
  // Entre deux claveaux calés, une lame d’ombre : le joint. Elle s’efface dès qu’un des deux voisins s’en va.
  const jointGeometry = new THREE.BoxGeometry(RING.outer - RING.inner - 0.028, 0.012, RING.depth - 0.03);

  const count = RING.blocks;
  const slabs = new Float32Array(count * 2);
  stone.setAttribute("aSlab", new THREE.InstancedBufferAttribute(slabs, 2));
  const stones = new THREE.InstancedMesh(stone, materials.marble, count);
  const brasses = new THREE.InstancedMesh(brassGeometry, materials.brass, count);
  const joints = new THREE.InstancedMesh(jointGeometry, materials.dark, count);
  stones.name = "rotonde-ring-stones";
  brasses.name = "rotonde-ring-brass";
  joints.name = "rotonde-ring-joints";
  stones.castShadow = true;
  stones.receiveShadow = true;
  // Un claveau en vol sort largement de l’anneau : pas de tri par boîte englobante.
  for (const mesh of [stones, brasses]) mesh.frustumCulled = false;
  ringGroup.add(stones, brasses, joints);

  const homes = [];
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const unit = new THREE.Vector3(1, 1, 1);
  for (let index = 0; index < count; index++) {
    const random = seeded(index + 3);
    const angle = index * STEP;
    const position = new THREE.Vector3(Math.cos(angle) * MIDDLE, Math.sin(angle) * MIDDLE, 0);
    const turn = new THREE.Quaternion().setFromAxisAngle(zAxis, angle);
    homes.push({
      position,
      turn,
      spin: 0.6 + random() * 1.1,
      lean: (random() - 0.5) * 1.6,
      // Il sort de l’anneau par devant ou par derrière, comme un tiroir.
      side: random() < 0.68 ? 1 : -1,
      away: 0
    });
    slabs[index * 2] = random() * 3;
    slabs[index * 2 + 1] = random() * 3;
    const shade = 0.92 + random() * 0.1;
    stones.setColorAt(index, tint.setRGB(shade, shade * 0.992, shade * 0.98));
    matrix.compose(position, turn, unit);
    for (const mesh of [stones, brasses]) mesh.setMatrixAt(index, matrix);
  }
  stones.instanceColor.needsUpdate = true;
  const none = new THREE.Vector3(0, 0, 0);
  const jointAt = new THREE.Vector3();
  const jointTurn = new THREE.Quaternion();
  /** Joint entre le claveau `index` et le suivant. */
  function setJoint(index) {
    const next = (index + 1) % count;
    const angle = (index + 0.5) * STEP;
    jointAt.set(Math.cos(angle) * MIDDLE, Math.sin(angle) * MIDDLE, 0);
    jointTurn.setFromAxisAngle(zAxis, angle);
    matrix.compose(jointAt, jointTurn, homes[index].away > 0 || homes[next].away > 0 ? none : unit);
    joints.setMatrixAt(index, matrix);
    joints.instanceMatrix.needsUpdate = true;
  }
  for (let index = 0; index < count; index++) setJoint(index);

  /* Ouverture : un verre sombre qui calme le fond derrière le néon, puis le voile de lumière qu’on traverse. */
  const glass = add(ringGroup, new THREE.CircleGeometry(RING.inner - 0.004, 72).translate(0, 0, -0.08), materials.glass, "rotonde-ring-glass", false);
  glass.receiveShadow = false;
  glass.renderOrder = 2;
  const veilMap = veil || veilTexture(THREE);
  const veilMesh = add(ringGroup, new THREE.CircleGeometry(RING.inner - 0.006, 72).translate(0, 0, -0.04), veilMaterial(THREE, veilMap), "rotonde-ring-veil", false);
  veilMesh.receiveShadow = false;
  veilMesh.renderOrder = 3;

  /*
   * Vol d’un claveau. Il sort d’abord de l’anneau dans l’axe, comme un tiroir, puis s’élève devant la pierre
   * en tournant sur lui-même et se resserre sur l’axe de l’oculus, par où il disparaît. L’arrivée rejoue
   * le même chemin à l’envers : il descend, se présente devant sa place, puis s’y enfonce.
   */
  const movable = ringMovable();
  const exitY = 9.9 - RING.y;
  const DRAWER = 0.24;
  const reach = RING.depth + 0.28;
  const flying = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const tumble = new THREE.Euler();
  function place(index, away) {
    const home = homes[index];
    if (away <= 0) {
      matrix.compose(home.position, home.turn, unit);
    } else if (away < DRAWER) {
      const k = away / DRAWER;
      flying.set(home.position.x, home.position.y, home.side * reach * k * k * (3 - 2 * k));
      matrix.compose(flying, home.turn, unit);
    } else {
      const k = (away - DRAWER) / (1 - DRAWER);
      const rise = k * k * (3 - 2 * k);
      flying.set(
        home.position.x * (1 - rise * 0.86),
        home.position.y + (exitY - home.position.y) * (rise * 0.55 + k * k * 0.45),
        home.side * reach * (1 - rise * 0.8)
      );
      const roll = k * k;
      tumble.set(roll * home.spin * 2.4, roll * home.lean * 2.1, roll * home.spin * 1.5);
      spin.setFromEuler(tumble).premultiply(home.turn);
      matrix.compose(flying, spin, unit);
    }
    for (const mesh of [stones, brasses]) {
      mesh.setMatrixAt(index, matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
    home.away = away;
    setJoint(index);
    setJoint((index + count - 1) % count);
  }

  return {
    group,
    ring: ringGroup,
    veilMap,
    /**
     * `seconds` depuis l’arrivée du visiteur ; `clock` fait glisser les reflets du voile et `night` (0 à 1) le
     * retient un peu la nuit. Renvoie les rangs des claveaux qui viennent de se caler.
     */
    tick(seconds, clock = 0, night = 0) {
      const landed = [];
      for (const index of movable) {
        const away = seconds >= 0 ? ringAway(seconds, index) : 0;
        if (away === homes[index].away) continue;
        if (away === 0 && homes[index].away > 0) landed.push(index);
        place(index, away);
      }
      veilMesh.material.uniforms.time.value = clock;
      veilMesh.material.uniforms.strength.value = 0.62 - 0.2 * night;
      return landed;
    }
  };
}

/** Courbe qui suit une polyligne à vitesse constante. */
function polyCurve(THREE, points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths.at(-1) || 1e-6;
  const curve = new THREE.Curve();
  curve.getPoint = (t, target = new THREE.Vector3()) => {
    const want = Math.max(0, Math.min(1, t)) * total;
    let hi = 1;
    while (hi < lengths.length - 1 && lengths[hi] < want) hi++;
    const lo = hi - 1;
    const seg = lengths[hi] - lengths[lo] || 1e-9;
    return target.copy(points[lo]).lerp(points[hi], (want - lengths[lo]) / seg);
  };
  curve.total = total;
  return curve;
}

/**
 * Tubes de verre d’un texte mis en place par `neonLayout` : un tube par trait, cintré aux angles,
 * refermé à chaque bout. Renvoie la géométrie, ou `null` si le texte est vide.
 */
export function neonTubes(THREE, mergeGeometries, layout, radius) {
  const tubes = [];
  for (const stroke of layout.strokes) {
    const smooth = roundCorners(stroke, radius * 2.4, 3);
    const first = smooth[0];
    const last = smooth.at(-1);
    const closed = smooth.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-6;
    const points = (closed ? smooth.slice(0, -1) : smooth).map(([x, y]) => new THREE.Vector3(x, y, 0));
    if (closed) points.push(points[0].clone());
    const curve = polyCurve(THREE, points);
    if (curve.total < radius * 3) continue;
    const segments = Math.max(4, Math.min(520, Math.round(curve.total / (radius * 1.5))));
    tubes.push(new THREE.TubeGeometry(curve, segments, radius, 8, closed).toNonIndexed());
    if (closed) continue;
    for (const end of [points[0], points.at(-1)]) tubes.push(new THREE.SphereGeometry(radius, 8, 5).translate(end.x, end.y, 0).toNonIndexed());
  }
  if (!tubes.length) return null;
  const merged = mergeGeometries(tubes, false);
  tubes.forEach(geometry => geometry.dispose());
  return merged;
}

/** Suspension du néon : une barre de laiton au-dessus du texte, pendue par une tige au claveau du sommet. */
export function neonMount(THREE, mergeGeometries, layout) {
  const parts = [];
  // Le néon pend dans le haut du portail : la clé de l’anneau est juste au-dessus de lui.
  const topY = RING.y + RING.inner - NEON_SIGN.y - 0.01;
  const barY = Math.min(topY - 0.12, layout.top + 0.07);
  // La barre s’arrête avant la pierre : à cette hauteur, l’ouverture se resserre.
  const reach = Math.sqrt(Math.max(0.05, RING.inner * RING.inner - (NEON_SIGN.y + barY - RING.y) ** 2)) - 0.14;
  const half = Math.max(0.2, Math.min(layout.width / 2 + 0.05, reach));
  const z = -0.02;
  parts.push(flat(new THREE.CylinderGeometry(0.006, 0.006, half * 2, 8).rotateZ(Math.PI / 2).translate(0, barY, z)));
  for (const side of [-1, 1]) parts.push(flat(new THREE.SphereGeometry(0.011, 8, 6).translate(side * half, barY, z)));
  parts.push(flat(new THREE.CylinderGeometry(0.004, 0.004, topY - barY, 6).translate(0, (topY + barY) / 2, z)));
  parts.push(flat(new THREE.SphereGeometry(0.014, 8, 6).translate(0, barY, z)));
  parts.push(flat(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16).translate(0, topY, z)));
  const merged = mergeGeometries(parts, false);
  parts.forEach(geometry => geometry.dispose());
  return merged;
}
