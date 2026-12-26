/**
 * Rotonde Pilote — la luciole. Une lueur dorée vole quelques pas devant le visiteur, vers l’arrêt suivant.
 * Pendant la chasse, si rien n’a été trouvé depuis un moment, elle va tourner autour d’un éclat.
 * Elle s’efface devant une œuvre, pendant une vidéo et pendant l’entrée.
 */
import {ROTONDE} from "./rotonde-layout.mjs?v=20261226reel20";

/** Secondes sans éclat trouvé, chasse en cours, avant que la luciole ne montre le chemin. */
export const HINT_AFTER_S = 25;
const HINT_FOR_S = 9;

export function initLuciole(app) {
  const {THREE, scene, view, reducedMotion} = app;
  const glow = app.softGlowMap();
  const halo = new THREE.SpriteMaterial({map: glow, color: 0xffcf7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
  const heart = new THREE.SpriteMaterial({map: glow, color: 0xfff4d6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
  const group = new THREE.Group();
  const body = new THREE.Sprite(halo);
  body.scale.set(0.24, 0.24, 1);
  const core = new THREE.Sprite(heart);
  core.scale.set(0.075, 0.075, 1);
  group.add(body, core);
  // Sillage : quatre lueurs qui suivent, de plus en plus petites.
  const trail = Array.from({length: 4}, (_, index) => {
    const sprite = new THREE.Sprite(halo);
    sprite.scale.setScalar(0.13 - index * 0.025);
    scene.add(sprite);
    return {sprite, at: new THREE.Vector3()};
  });
  group.renderOrder = 6;
  scene.add(group);

  const at = new THREE.Vector3(view.x, 1.5, view.z - 1.5);
  const goal = new THREE.Vector3();
  let shown = 0;
  let idle = 0;
  let hintLeft = 0;
  let hintSpot = null;
  trail.forEach(item => item.at.copy(at));
  app.on("shard", () => {
    idle = 0;
    hintLeft = 0;
  });
  app.on("hunt-complete", () => {
    hintLeft = 0;
  });
  // On change de salle : elle suit, sans traverser le vide entre les deux.
  app.on("room", () => {
    hintLeft = 0;
    idle = 0;
    at.set(view.x, ROTONDE.eye - 0.12, view.z);
    for (const item of trail) item.at.copy(at);
  });

  function startHint() {
    const left = app.shardsLeft();
    if (!left.length) return false;
    hintSpot = left.reduce((best, spot) => (Math.hypot(spot.x - view.x, spot.z - view.z) < Math.hypot(best.x - view.x, best.z - view.z) ? spot : best));
    hintLeft = HINT_FOR_S;
    idle = 0;
    app.say(app.t("hunt.firefly"), 6500);
    return true;
  }

  return {
    name: "luciole",
    /** Pour les essais : montre un éclat sans attendre. */
    hintNow: startHint,
    at: () => ({x: at.x, y: at.y, z: at.z, shown, mode: app.overlay.dataset.rotondeLuciole}),
    tick(dt, now) {
      const time = now / 1000;
      // La luciole est la compagne de la Rotonde, où sont les éclats. Dans la nef, elle s’efface : les tableaux
      // s’y regardent sans une lueur dorée à leur pied (critiques n° 5 et n° 6).
      const hidden = app.busy || Boolean(app.focused) || app.room !== "rotonde";
      if (app.hunting && !hidden) {
        idle += dt;
        if (!hintLeft && idle > HINT_AFTER_S) startHint();
      } else if (!app.hunting) idle = 0;
      if (hintLeft > 0) hintLeft = Math.max(0, hintLeft - dt);
      const hinting = hintLeft > 0 && hintSpot;
      if (hinting) {
        // Elle tourne autour de l’éclat, un peu au-dessus.
        goal.set(hintSpot.x + Math.cos(time * 1.7) * 0.28, hintSpot.y + 0.22 + Math.sin(time * 2.3) * 0.06, hintSpot.z + Math.sin(time * 1.7) * 0.28);
      } else {
        // Quelques pas devant le visiteur, sur le chemin de l’arrêt suivant. Si cet arrêt est hors du
        // champ, elle se tient au bord de l’écran, du côté où il faut tourner la tête.
        const next = app.nextStop();
        const dx = next ? next.x - view.x : -Math.sin(view.yaw);
        const dz = next ? next.z - view.z : -Math.cos(view.yaw);
        const far = Math.hypot(dx, dz) || 1;
        let turn = Math.atan2(-dx, -dz) - view.yaw;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        const edge = Math.atan(Math.tan(app.camera.fov * Math.PI / 360) * app.camera.aspect) * 0.74;
        const inSight = Math.abs(turn) <= edge;
        const bearing = view.yaw + Math.max(-edge, Math.min(edge, turn));
        const ahead = inSight ? Math.max(0.9, Math.min(3, far - 1.4)) : 2.4;
        const bob = reducedMotion ? 0 : 1;
        goal.set(
          view.x - Math.sin(bearing) * ahead + Math.cos(time * 0.9) * 0.14 * bob,
          ROTONDE.eye - 0.12 + Math.sin(time * 1.6) * 0.09 * bob,
          view.z - Math.cos(bearing) * ahead + Math.sin(time * 1.1) * 0.14 * bob
        );
      }
      at.lerp(goal, Math.min(1, dt * (hinting ? 2.4 : 1.5)));
      group.position.copy(at);
      shown += ((hidden ? 0 : 1) - shown) * Math.min(1, dt * 3);
      const pulse = reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(time * 5.1);
      halo.opacity = shown * 0.55 * pulse;
      heart.opacity = shown * 0.95;
      let lead = at;
      for (const item of trail) {
        item.at.lerp(lead, Math.min(1, dt * 7));
        item.sprite.position.copy(item.at);
        lead = item.at;
      }
      app.overlay.dataset.rotondeLuciole = hidden ? "cachee" : hinting ? "indice" : "guide";
    }
  };
}
