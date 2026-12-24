/**
 * Rotonde Pilote — le socle libre. Le visiteur y pose son propre modèle 3D (.glb ou .stl) pour le voir
 * dans la salle, le filmer, puis pré-réserver une place. Le fichier est lu dans le navigateur :
 * il n’est envoyé nulle part, et un modèle ne peut rien aller chercher sur le réseau.
 */
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {STLLoader} from "three/addons/loaders/STLLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {FREE_PLINTH} from "./rotonde-layout.mjs?v=20261224portail1";
import {MODEL_MAX_TRIANGLES, modelKind, modelScale, modelUrl} from "./rotonde-demande.mjs?v=20261224portail1";

export function initSocle(app) {
  const {THREE, scene, t, reducedMotion} = app;
  const {x, z, height, number} = FREE_PLINTH;
  const top = height + 0.06;
  app.plinth(x, z, height);
  // La plaque regarde le centre de la salle, d’où l’on arrive.
  const toCentre = Math.atan2(-x, -z);
  let plate = null;
  function setPlate(text) {
    if (plate) {
      scene.remove(plate);
      const at = app.nightGlow.findIndex(item => item.material === plate.material);
      if (at >= 0) app.nightGlow.splice(at, 1);
      plate.material.map?.dispose();
      plate.material.dispose();
      plate.geometry.dispose();
    }
    plate = app.plaque(text);
    plate.position.set(x + Math.sin(toCentre) * 0.365, 0.64, z + Math.cos(toCentre) * 0.365);
    plate.rotation.y = toCentre;
    scene.add(plate);
    app.refreshPhase();
  }
  setPlate(t("plinth.plate", {n: number}));

  // Une marque au sommet du socle vide : on comprend qu’il attend quelque chose.
  const mark = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.26, 40),
    new THREE.MeshBasicMaterial({map: null, color: 0xf0d7a2, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false})
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(x, top + 0.004, z);
  scene.add(mark);

  const stand = new THREE.Group();
  stand.position.set(x, top, z);
  scene.add(stand);
  // La pluie d’or tombe autour du modèle, pas autour du socle.
  const shower = new THREE.Group();
  shower.position.y = 0.55;
  stand.add(shower);
  let model = null;
  let dust = null;
  let placedAt = 0;

  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.9), new THREE.MeshBasicMaterial({visible: false}));
  hit.position.set(x, 1, z);
  scene.add(hit);
  const exhibit = {
    id: FREE_PLINTH.id,
    kind: "plinth",
    number,
    title: t("plinth.title", {n: number}),
    artist: t("plinth.text"),
    x,
    y: 1.42,
    z,
    lookX: 0,
    lookZ: 0,
    filled: false,
    actions: () => [{label: exhibit.filled ? t("plinth.change") : t("plinth.choose"), icon: "modele", primary: !exhibit.filled, run: choose}],
    pick: choose
  };
  hit.userData.exhibit = exhibit;
  app.clickables.push(hit);
  app.exhibits.set(exhibit.id, exhibit);

  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".glb,.stl,model/gltf-binary,model/stl";
  input.className = "rotonde-file";
  input.dataset.rotondeModel = "";
  app.hud.append(input);
  function choose() {
    input.click();
  }

  function release(root) {
    root.traverse(node => {
      if (!node.isMesh) return;
      node.geometry?.dispose();
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        if (!material) continue;
        for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
        material.dispose();
      }
    });
  }

  function countTriangles(root) {
    let total = 0;
    root.traverse(node => {
      if (node.isMesh && node.geometry?.attributes.position) total += (node.geometry.index ? node.geometry.index.count : node.geometry.attributes.position.count) / 3;
    });
    return total;
  }

  function place(root) {
    // Lumières et caméras embarquées dans un fichier n’entrent pas dans la salle.
    const strays = [];
    root.traverse(node => {
      if (node.isLight || node.isCamera) strays.push(node);
    });
    strays.forEach(node => node.removeFromParent());
    if (countTriangles(root) > MODEL_MAX_TRIANGLES) {
      release(root);
      app.say(t("plinth.heavy"), 8000);
      return;
    }
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    if (!(size.y > 0) || !Number.isFinite(size.x + size.y + size.z)) {
      release(root);
      app.say(t("plinth.unreadable"), 8000);
      return;
    }
    const scale = modelScale(size);
    const middle = box.getCenter(new THREE.Vector3());
    root.scale.multiplyScalar(scale);
    root.position.set(-middle.x * scale, -box.min.y * scale, -middle.z * scale);
    root.traverse(node => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    if (model) {
      stand.remove(model);
      release(model);
    }
    model = root;
    stand.rotation.y = toCentre;
    stand.add(model);
    mark.visible = false;
    dust?.remove();
    dust = reducedMotion ? null : app.goldDust(shower, 0.9, 1.1, -0.45, 0.9);
    placedAt = performance.now();
    exhibit.filled = true;
    exhibit.title = t("plinth.filledTitle", {n: number});
    exhibit.artist = t("plinth.filledText");
    setPlate(t("plinth.plateTry", {n: number}));
    app.overlay.dataset.rotondeModele = "1";
    app.say(t("plinth.placed"));
    app.emit("hang", exhibit);
    if (app.focused?.id === exhibit.id) app.showCartel(exhibit);
  }

  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    const kind = modelKind(file.name, file.size);
    if (!kind) {
      app.say(t("plinth.refused"), 8000);
      return;
    }
    const unreadable = () => app.say(t("plinth.unreadable"), 9000);
    file.arrayBuffer().then(buffer => {
      if (kind === "stl") {
        const geometry = new STLLoader().parse(buffer);
        // Beaucoup de fichiers STL portent des normales nulles : on les recalcule toujours,
        // sinon la lumière n’a pas de sens et l’image entière en pâtit.
        geometry.computeVertexNormals();
        // Les fichiers d’impression 3D ont l’axe Z vers le haut.
        geometry.rotateX(-Math.PI / 2);
        const root = new THREE.Group();
        root.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color: 0xe9e4da, roughness: 0.46, metalness: 0.04})));
        place(root);
        return;
      }
      // Le modèle ne lit que ce qu’il contient : toute autre adresse est remplacée par une adresse vide.
      const manager = new THREE.LoadingManager();
      manager.setURLModifier(modelUrl);
      const loader = new GLTFLoader(manager);
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.parse(buffer, "", gltf => place(gltf.scene), unreadable);
    }).catch(unreadable);
  });

  return {
    name: "socle",
    exhibit,
    tick(dt, now) {
      // La sculpture tourne lentement sur son socle, comme sur une sellette.
      if (model && !reducedMotion && !(app.focused?.id === exhibit.id && app.zooming)) stand.rotation.y += dt * 0.14;
      if (dust) {
        const seconds = (now - placedAt) / 1000;
        dust.update(seconds);
        if (seconds > 2.8) {
          dust.remove();
          dust = null;
        }
      }
      if (mark.visible && !reducedMotion) mark.material.opacity = 0.35 + 0.25 * Math.sin(now / 700);
    }
  };
}
