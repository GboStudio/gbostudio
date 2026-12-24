/**
 * Rotonde Pilote — l’entrée : un parvis de marbre dans le ciel et un portail monumental.
 * Les portes de bronze s’ouvrent sur la lumière ; on la traverse pour arriver dans la rotonde.
 * Tout est construit dans le navigateur, sans téléchargement, puis libéré une fois l’entrée passée.
 * Aucune lumière n’est ajoutée à la scène : les matériaux de la salle ne sont pas recompilés.
 */
import {ENTRANCE} from "./rotonde-layout.mjs?v=20261224galerie2";

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Vantail de bronze : dix caissons à rosette, clous dorés. Sert de couleur et de relief. */
function doorTexture(THREE) {
  const board = document.createElement("canvas");
  board.width = 512;
  board.height = 1024;
  const ctx = board.getContext("2d");
  const base = ctx.createLinearGradient(0, 0, 512, 0);
  base.addColorStop(0, "#6a4a22");
  base.addColorStop(0.5, "#7e5b2c");
  base.addColorStop(1, "#654520");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 1024);
  const gap = 46;
  const pw = (512 - gap * 3) / 2;
  const ph = (1024 - gap * 6) / 5;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 2; c++) {
      const x = gap + c * (pw + gap);
      const y = gap + r * (ph + gap);
      ctx.fillStyle = "#b68c46";
      ctx.fillRect(x - 9, y - 9, pw + 18, 6);
      ctx.fillRect(x - 9, y - 9, 6, ph + 18);
      ctx.fillStyle = "#463013";
      ctx.fillRect(x - 9, y + ph + 3, pw + 18, 6);
      ctx.fillRect(x + pw + 3, y - 9, 6, ph + 18);
      const inner = ctx.createLinearGradient(0, y, 0, y + ph);
      inner.addColorStop(0, "#4c3516");
      inner.addColorStop(1, "#63461f");
      ctx.fillStyle = inner;
      ctx.fillRect(x, y, pw, ph);
      const cx = x + pw / 2;
      const cy = y + ph / 2;
      const boss = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 30);
      boss.addColorStop(0, "#f2d07e");
      boss.addColorStop(0.7, "#b58a3a");
      boss.addColorStop(1, "#6a4a1e");
      ctx.fillStyle = boss;
      ctx.beginPath();
      ctx.arc(cx, cy, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#dfb962";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 44, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (let y = gap / 2; y < 1024; y += (ph + gap) / 2) {
    for (const x of [gap / 2, 256, 512 - gap / 2]) {
      const stud = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 8);
      stud.addColorStop(0, "#f4d98e");
      stud.addColorStop(1, "#8c6a2a");
      ctx.fillStyle = stud;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Rayons qui s’échappent des portes : des faisceaux fins en étoile, fondus vers le bord. */
function raysTexture(THREE) {
  const size = 512;
  const board = document.createElement("canvas");
  board.width = board.height = size;
  const ctx = board.getContext("2d");
  const random = seeded(41);
  ctx.translate(size / 2, size / 2);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 58; i++) {
    const a = random() * Math.PI * 2;
    const w = 0.012 + random() * 0.05;
    const len = 150 + random() * 106;
    const beam = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    beam.addColorStop(0, "rgba(255,255,255,0.5)");
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len);
    ctx.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len);
    ctx.closePath();
    ctx.fill();
  }
  return new THREE.CanvasTexture(board);
}

/** Flamme de brasero : trois gouttes de lumière emboîtées, du cœur blanc au bord orangé. */
function flameTexture(THREE) {
  const board = document.createElement("canvas");
  board.width = 128;
  board.height = 192;
  const ctx = board.getContext("2d");
  const drop = (scale, color) => {
    const tip = 186 - 176 * scale;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(64, 186);
    ctx.bezierCurveTo(64 - 60 * scale, 176, 64 - 34 * scale, 186 - 96 * scale, 64, tip);
    ctx.bezierCurveTo(64 + 34 * scale, 186 - 96 * scale, 64 + 60 * scale, 176, 64, 186);
    ctx.fill();
  };
  try {
    ctx.filter = "blur(5px)";
  } catch {
    /* Filtre absent : la flamme est seulement plus nette. */
  }
  drop(1, "rgba(255,112,26,0.5)");
  drop(0.74, "rgba(255,176,72,0.8)");
  drop(0.44, "rgba(255,240,204,0.95)");
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/**
 * Construit le parvis et le portail. `kit` apporte les matériaux et les outils de la salle :
 * ceux-là sont partagés et ne sont pas libérés ici.
 */
export function buildEntrance(THREE, kit) {
  const {mergeGeometries, marble, polished, travertine, brass, gilt, glowMap, friezeMap, mobile, columnParts, hewnBlockGeometry} = kit;
  const group = new THREE.Group();
  group.position.set(ENTRANCE.x, ENTRANCE.y, ENTRANCE.z);
  const owned = [];
  const own = thing => {
    owned.push(thing);
    return thing;
  };
  const P = ENTRANCE.podium;
  const halfDoor = ENTRANCE.doorWidth / 2;
  const doorTop = P + ENTRANCE.doorHeight;
  const flat = geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
  const box = (w, h, d, x, y, z) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    geometry.translate(x, y, z);
    return flat(geometry);
  };
  const put = (geometry, material, order = 0) => {
    const mesh = new THREE.Mesh(own(geometry), material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };

  // Façade : le marbre de la salle, relevé d’une lueur propre puisque le soleil tombe presque à pic.
  const facade = own(marble.clone());
  facade.color = new THREE.Color(0xd9d2c6);
  facade.emissive = new THREE.Color(0xffffff);
  facade.emissiveMap = marble.map;
  facade.emissiveIntensity = 0.1;
  // Le mur du fond est à l’ombre du portique : plus sombre, il détache les colonnes et le chambranle.
  const recess = own(marble.clone());
  recess.color = new THREE.Color(0xa7a096);
  const S = 1.22;
  const columnTop = P + 7.15 * S;
  const wall = [
    box(2.9, columnTop + 1 - P, 0.7, -3.05, (columnTop + 1 + P) / 2, -0.45),
    box(2.9, columnTop + 1 - P, 0.7, 3.05, (columnTop + 1 + P) / 2, -0.45),
    box(ENTRANCE.doorWidth, columnTop + 1 - doorTop, 0.7, 0, (columnTop + 1 + doorTop) / 2, -0.45)
  ];
  put(mergeGeometries(wall, false), recess);
  wall.forEach(part => part.dispose());
  const stone = [
    // Chambranle et linteau en saillie.
    box(0.42, ENTRANCE.doorHeight + 0.3, 0.3, -(halfDoor + 0.21), P + (ENTRANCE.doorHeight + 0.3) / 2, 0.04),
    box(0.42, ENTRANCE.doorHeight + 0.3, 0.3, halfDoor + 0.21, P + (ENTRANCE.doorHeight + 0.3) / 2, 0.04),
    box(ENTRANCE.doorWidth + 0.84, 0.5, 0.36, 0, doorTop + 0.25, 0.07),
    box(ENTRANCE.doorWidth + 1.2, 0.14, 0.48, 0, doorTop + 0.57, 0.1),
    // Entablement et corniche.
    box(9.7, 1, 1.9, 0, columnTop + 0.5, 0.15),
    box(10.1, 0.22, 2.2, 0, columnTop + 1.11, 0.15)
  ];
  for (const x of [-4.0, -2.7, 2.7, 4.0]) {
    for (const part of columnParts(THREE, {x: x / S, z: 0.8 / S})) {
      part.scale(S, S, S);
      part.translate(0, P, 0);
      stone.push(part);
    }
  }
  const pedimentY = columnTop + 1.22;
  const triangle = new THREE.Shape();
  triangle.moveTo(-5.1, 0);
  triangle.lineTo(5.1, 0);
  triangle.lineTo(0, 2.15);
  triangle.closePath();
  const pediment = new THREE.ExtrudeGeometry(triangle, {depth: 1.9, bevelEnabled: false});
  pediment.translate(0, pedimentY, -0.8);
  stone.push(flat(pediment));
  put(mergeGeometries(stone, false), facade);
  stone.forEach(part => part.dispose());

  // Tympan en retrait, emblème de l’oculus.
  const tympanum = new THREE.Shape();
  tympanum.moveTo(-4.2, 0.22);
  tympanum.lineTo(4.2, 0.22);
  tympanum.lineTo(0, 1.82);
  tympanum.closePath();
  const tympanumMesh = put(new THREE.ShapeGeometry(tympanum), travertine);
  tympanumMesh.position.set(0, pedimentY, 1.106);
  const emblem = put(new THREE.TorusGeometry(0.5, 0.07, 12, 48), gilt);
  emblem.position.set(0, pedimentY + 0.8, 1.15);
  const lapis = own(new THREE.MeshStandardMaterial({color: 0x1d2f52, roughness: 0.35, metalness: 0.2, emissive: 0x0c1830, emissiveIntensity: 0.6}));
  const eye = put(new THREE.CircleGeometry(0.44, 40), lapis);
  eye.position.set(0, pedimentY + 0.8, 1.13);

  // Frise gravée, la même que dans la salle.
  const friezeMaterial = own(new THREE.MeshStandardMaterial({map: friezeMap, roughness: 0.7, metalness: 0.05, emissive: 0xffffff, emissiveMap: friezeMap, emissiveIntensity: 0.3}));
  const frieze = put(new THREE.PlaneGeometry(7.6, 0.475), friezeMaterial);
  frieze.position.set(0, columnTop + 0.5, 1.106);

  // Parvis, perron de trois marches et podium.
  const terrace = new THREE.CylinderGeometry(11.5, 10.6, 1.6, 8);
  terrace.rotateY(Math.PI / 8);
  terrace.scale(1, 1, 1.3);
  terrace.translate(0, -0.8, 5.5);
  put(flat(terrace), polished);
  put(mergeGeometries([
    box(9.9, 0.17, 0.47, 0, 0.085, 2.635),
    box(9.9, 0.34, 0.47, 0, 0.17, 2.175),
    box(9.9, 0.51, 0.47, 0, 0.255, 1.725)
  ], false), facade);
  put(box(9.6, P, 5.9, 0, P / 2, -1.45), travertine);
  put(mergeGeometries([
    box(0.06, 0.012, 10.4, -1.85, 0.006, 8.15),
    box(0.06, 0.012, 10.4, 1.85, 0.006, 8.15),
    box(3.76, 0.012, 0.06, 0, 0.006, 13.35)
  ], false), brass);

  // Vantaux de bronze, chacun sur son pivot.
  const leafMap = own(doorTexture(THREE));
  const mirrored = own(leafMap.clone());
  mirrored.wrapS = THREE.RepeatWrapping;
  mirrored.repeat.x = -1;
  mirrored.offset.x = 1;
  mirrored.needsUpdate = true;
  const bronze = map => own(new THREE.MeshStandardMaterial({map, bumpMap: map, bumpScale: 6, color: 0xffffff, roughness: 0.46, metalness: 0.72, emissive: 0x3a2710, emissiveIntensity: 0.7, envMapIntensity: 1}));
  const leafGeometry = own(new THREE.BoxGeometry(halfDoor, ENTRANCE.doorHeight, 0.14));
  const leaves = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * halfDoor, P + ENTRANCE.doorHeight / 2, -0.16);
    const leaf = new THREE.Mesh(leafGeometry, bronze(side < 0 ? leafMap : mirrored));
    leaf.position.x = -side * halfDoor / 2;
    pivot.add(leaf);
    const ring = new THREE.Mesh(own(new THREE.TorusGeometry(0.17, 0.024, 10, 28)), gilt);
    ring.position.set(-side * (halfDoor - 0.3), -1.45, 0.1);
    pivot.add(ring);
    group.add(pivot);
    leaves.push({pivot, side});
  }

  // La lumière derrière les portes, le filet qui passe entre les vantaux, le halo et les rayons.
  const lightMaterial = own(new THREE.MeshBasicMaterial({color: 0xfff0d2, fog: false}));
  const light = put(new THREE.PlaneGeometry(ENTRANCE.doorWidth + 1.6, ENTRANCE.doorHeight + 1), lightMaterial);
  light.position.set(0, P + ENTRANCE.doorHeight / 2, -2.2);
  const seamMaterial = own(new THREE.MeshBasicMaterial({color: 0xfff0d2, transparent: true, opacity: 0.9, fog: false}));
  const seam = put(new THREE.PlaneGeometry(0.045, ENTRANCE.doorHeight - 0.1), seamMaterial, 2);
  seam.position.set(0, P + ENTRANCE.doorHeight / 2, -0.085);
  const additive = (color, opacity, map = glowMap) => own(new THREE.MeshBasicMaterial({map, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  const haloMaterial = additive(0xffd9a0, 0.1);
  const halo = put(new THREE.PlaneGeometry(10, 12), haloMaterial, 3);
  halo.position.set(0, P + 3.2, 0.32);
  const raysMap = own(raysTexture(THREE));
  const raysMaterial = [additive(0xffe6bc, 0, raysMap), additive(0xffd9a0, 0, raysMap)];
  const rays = raysMaterial.map((material, index) => {
    const mesh = put(new THREE.PlaneGeometry(17, 17), material, 4);
    mesh.position.set(0, P + 3.3, 0.36 + index * 0.02);
    return mesh;
  });
  // Lumière répandue au sol : sur le podium, puis en long sur le parvis.
  const spillMaterial = additive(0xffd9a0, 0);
  const spill = (z0, z1, w0, w1, y, v0) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-w0 / 2, y, z0, w0 / 2, y, z0, -w1 / 2, y, z1, w1 / 2, y, z1], 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, v0, 1, v0, 0, 1, 1, 1], 2));
    geometry.setIndex([0, 2, 1, 1, 2, 3]);
    return put(geometry, spillMaterial, 2);
  };
  spill(-0.1, 1.5, 3.1, 3.8, P + 0.006, 0.5);
  spill(2.9, 13.5, 4.4, 8, 0.01, 0.6);

  // Deux braseros encadrent le chemin.
  const emberMaterial = own(new THREE.MeshBasicMaterial({color: 0xff9a3c, fog: false}));
  const flameMap = own(flameTexture(THREE));
  const flameHalo = own(new THREE.SpriteMaterial({map: glowMap, color: 0xff9a40, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  const bowlMaterial = own(brass.clone());
  bowlMaterial.side = THREE.DoubleSide;
  const flames = [];
  for (const side of [-1, 1]) {
    put(box(0.46, 1, 0.46, side * 3.5, 0.5, 5.2), travertine);
    const bowl = put(new THREE.CylinderGeometry(0.3, 0.16, 0.22, 20, 1, true), bowlMaterial);
    bowl.position.set(side * 3.5, 1.11, 5.2);
    const ember = put(new THREE.CircleGeometry(0.25, 20), emberMaterial);
    ember.rotation.x = -Math.PI / 2;
    ember.position.set(side * 3.5, 1.17, 5.2);
    const flame = new THREE.Sprite(own(new THREE.SpriteMaterial({map: flameMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})));
    flame.center.set(0.5, 0.03);
    flame.position.set(side * 3.5, 1.16, 5.2);
    flame.userData.phase = side * 1.7;
    group.add(flame);
    const glow = new THREE.Sprite(flameHalo);
    glow.scale.set(1.7, 1.7, 1);
    glow.position.set(side * 3.5, 1.3, 5.2);
    group.add(glow);
    flames.push(flame);
  }

  // Marbre en apesanteur autour du portail.
  const blockMaterial = own(marble.clone());
  blockMaterial.flatShading = true;
  blockMaterial.roughness = 0.5;
  blockMaterial.emissive = new THREE.Color(0xffffff);
  blockMaterial.emissiveMap = marble.map;
  blockMaterial.emissiveIntensity = 0.16;
  const blocks = [
    [-9, 6, -6, 1.8], [8.5, 8, -3, 1.3], [-13, 3, 6, 2.2], [13, 1.5, -9, 2.8], [-7, 13, -14, 2.6], [6, 15, -18, 3.2],
    [-19, 9, -24, 4.2], [18, 11, -28, 4.8], [11, 4.5, 9, 1], [-4.6, 11.6, 2, 0.7], [4.2, 13, 4, 0.6]
  ].slice(0, mobile ? 8 : 11).map(([x, y, z, s], index) => {
    const mesh = put(hewnBlockGeometry(THREE, index + 21), blockMaterial);
    mesh.scale.setScalar(s);
    mesh.position.set(x, y, z);
    mesh.rotation.set(index * 0.9, index * 1.7, index * 0.5);
    return {mesh, y, spin: 0.04 + (index % 3) * 0.02, drift: 0.2 + (index % 4) * 0.08, phase: index * 2.1};
  });

  // Poussière dans la lumière des portes.
  const random = seeded(7);
  const count = mobile ? 50 : 90;
  const dustPositions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    dustPositions[i * 3] = (random() - 0.5) * 4.2;
    dustPositions[i * 3 + 1] = P + random() * 6;
    dustPositions[i * 3 + 2] = random() * 6;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = own(new THREE.PointsMaterial({map: glowMap, color: 0xffe2b0, size: 0.07, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  const dust = new THREE.Points(own(dustGeometry), dustMaterial);
  group.add(dust);

  return {
    group,
    /** `doors` de 0 à 1, `night` de 0 (jour) à 1 (nuit), `time` en secondes. */
    update(time, doors, night) {
      const open = Math.max(0, Math.min(1, doors));
      for (const leaf of leaves) leaf.pivot.rotation.y = -leaf.side * open * 1.78;
      seamMaterial.opacity = Math.max(0, 0.9 - open * 9);
      const boost = 1 + night * 0.35;
      haloMaterial.opacity = (0.035 + 0.5 * open) * boost;
      raysMaterial[0].opacity = (0.015 + 0.45 * open) * boost;
      raysMaterial[1].opacity = (0.01 + 0.32 * open) * boost;
      rays[0].rotation.z = time * 0.035;
      rays[1].rotation.z = -time * 0.028;
      spillMaterial.opacity = (0.03 + 0.43 * open) * boost;
      dustMaterial.opacity = 0.15 + 0.5 * open;
      dust.position.y = Math.sin(time * 0.3) * 0.2;
      facade.emissiveIntensity = 0.1 - 0.05 * night;
      blockMaterial.emissiveIntensity = 0.16 - 0.11 * night;
      friezeMaterial.emissiveIntensity = 0.3 + 0.2 * night;
      const flicker = 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3);
      flameHalo.opacity = (0.16 + 0.5 * night) * flicker;
      for (const flame of flames) {
        const lick = 0.5 + 0.5 * Math.sin(time * 9 + flame.userData.phase) * Math.sin(time * 5.3 + flame.userData.phase * 2);
        flame.scale.set(0.5 - 0.06 * lick, 0.72 + 0.2 * lick, 1);
        flame.material.opacity = 0.8 + 0.2 * flicker;
      }
      for (const block of blocks) {
        block.mesh.rotation.y = block.phase + time * block.spin;
        block.mesh.position.y = block.y + Math.sin(time * 0.25 + block.phase) * block.drift;
      }
    },
    dispose() {
      for (const thing of owned) thing.dispose?.();
      owned.length = 0;
    }
  };
}
