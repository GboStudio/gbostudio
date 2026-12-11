import {MUSEUM_OBJECTS} from "./objects-catalog.mjs?v=20261211objets";
import {benchLayout} from "./origin-room-geometry.mjs?v=20261211murs";

const END_ALONG = 0.46;

function seatTop(mobile) {
  // Desktop walnut seat tops out at 0.595. The phone keeps the kit bench,
  // whose mesh stops at 0.45, so the same object sits on that surface.
  return mobile ? 0.45 : 0.595;
}

function placeOf(item, benches, mobile) {
  const bench = benches.find(entry => entry.side === item.side && entry.z === item.benchZ);
  if (!bench) return null;
  const y = seatTop(mobile) + (item.kind === "sphere" ? item.dimensionsCm.hauteur / 200 : 0);
  return {
    x: bench.x,
    y,
    z: bench.z + item.end * END_ALONG
  };
}

function lathe(THREE, points, segments) {
  return new THREE.LatheGeometry(points.map(pair => new THREE.Vector2(pair[0], pair[1])), segments);
}

function material(THREE, color, roughness, metalness, env) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: env,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
}

function stamp(THREE, geometry, mat, items, mobile) {
  const mesh = new THREE.InstancedMesh(geometry, mat, items.length);
  mesh.castShadow = false;
  mesh.receiveShadow = !mobile;
  mesh.frustumCulled = false;
  mesh.userData.catalogIds = items.map(item => item.id);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  items.forEach((item, index) => {
    dummy.position.set(item.position.x, item.position.y, item.position.z);
    dummy.rotation.set(0, item.spin || 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    tint.set(item.tint);
    mesh.setColorAt(index, tint);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

export function mountMuseumObjects({THREE, scene, mobile}) {
  const benches = benchLayout();
  const placed = [];
  for (const item of MUSEUM_OBJECTS) {
    const at = placeOf(item, benches, mobile);
    if (!at) continue;
    placed.push({...item, position: at});
  }
  const group = new THREE.Group();
  group.name = "museum-objects";
  scene.add(group);

  const byKind = kind => placed.filter(item => item.kind === kind);
  const vases = byKind("vase").map((item, index) => ({
    ...item,
    tint: ["#cbb8a4", "#b7a492", "#d4c4b0"][index % 3],
    spin: index * 0.4
  }));
  const bowls = byKind("bowl").map((item, index) => ({
    ...item,
    tint: ["#8a7362", "#6f5c4e", "#9a8472"][index % 3],
    spin: index * 0.6
  }));
  const spheres = byKind("sphere").map((item, index) => ({
    ...item,
    tint: ["#6a5344", "#58483c"][index % 2]
  }));

  const vaseGeo = lathe(THREE, [
    [0.018, 0], [0.04, 0.012], [0.07, 0.07], [0.066, 0.13], [0.038, 0.19], [0.026, 0.22]
  ], 18);
  const bowlGeo = lathe(THREE, [
    [0.018, 0], [0.055, 0.015], [0.082, 0.045], [0.05, 0.078]
  ], 18);
  const sphereGeo = new THREE.SphereGeometry(0.055, 18, 12);

  const ceramic = material(THREE, 0xffffff, 0.94, 0, 0.05);
  const stoneware = material(THREE, 0xffffff, 0.82, 0.04, 0.06);
  const bronze = material(THREE, 0xffffff, 0.58, 0.55, 0.16);

  const vaseMesh = stamp(THREE, vaseGeo, ceramic, vases, mobile);
  const bowlMesh = stamp(THREE, bowlGeo, stoneware, bowls, mobile);
  const sphereMesh = stamp(THREE, sphereGeo, bronze, spheres, mobile);
  vaseMesh.name = "museum-objects-ceramic";
  bowlMesh.name = "museum-objects-stoneware";
  sphereMesh.name = "museum-objects-bronze";
  group.add(vaseMesh, bowlMesh, sphereMesh);
  for (const item of placed) {
    const marker = new THREE.Object3D();
    marker.position.set(item.position.x, item.position.y, item.position.z);
    marker.userData.catalogId = item.id;
    group.add(marker);
  }

  const obstacles = placed.map(item => {
    const radius = item.kind === "bowl" ? 0.09 : item.kind === "sphere" ? 0.07 : 0.08;
    return {
      minX: item.position.x - radius,
      maxX: item.position.x + radius,
      minZ: item.position.z - radius,
      maxZ: item.position.z + radius
    };
  });
  return {group, obstacles, placed};
}
