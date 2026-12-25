/**
 * Rotonde Pilote — le passage : on traverse le portail de la Rotonde pour entrer dans la galerie,
 * et son jumeau pour en revenir.
 *
 * Le visiteur est mené devant le portail, monte ses deux marches, franchit le voile de lumière et ressort
 * par le portail de l’autre salle. Tout se passe dans la même scène : rien n’est chargé ni envoyé.
 */
import {GALLERY, RING, ROTONDE, galleryFront, ringFront, slideMove} from "./rotonde-layout.mjs?v=20261225reel17";

/** Distances (m), vitesse (m/s) et durées (s) du passage. */
export const PASSAGE = {gate: 3.4, speed: 4.4, approachMax: 6, enter: 1.9, leave: 1.7, veilAt: 1.15};

/**
 * Chemin à pied jusque devant un portail : en ligne droite si la voie est libre, sinon en faisant le tour de
 * l’emmarchement, dans le couloir qui reste entre lui et les socles. Renvoie les points de passage.
 */
export function approachPath(from, centre, front) {
  const gate = {x: centre.x + front.x * PASSAGE.gate, z: centre.z + front.z * PASSAGE.gate};
  const ring = ROTONDE.benchRadius + 0.18 + ROTONDE.visitorRadius + 0.13;
  const dx = gate.x - from.x;
  const dz = gate.z - from.z;
  const span = Math.hypot(dx, dz);
  if (span < 0.05) return [gate];
  const along = Math.max(0, Math.min(1, ((centre.x - from.x) * dx + (centre.z - from.z) * dz) / (span * span)));
  if (Math.hypot(from.x + dx * along - centre.x, from.z + dz * along - centre.z) >= ring - 0.04) return [gate];
  const start = Math.atan2(from.x - centre.x, from.z - centre.z);
  let sweep = Math.atan2(front.x, front.z) - start;
  while (sweep > Math.PI) sweep -= Math.PI * 2;
  while (sweep < -Math.PI) sweep += Math.PI * 2;
  const steps = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 10)));
  const path = [];
  for (let i = 0; i <= steps; i++) {
    const angle = start + sweep * i / steps;
    path.push({x: centre.x + Math.sin(angle) * ring, z: centre.z + Math.cos(angle) * ring});
  }
  path.push(gate);
  return path;
}

/**
 * Un pas vers une cible. Devant une colonne ou un socle, on le longe : le pas se tourne peu à peu du même côté
 * (`lean`) jusqu’à ce que la voie soit libre. Renvoie la nouvelle position et le côté pris.
 */
export function walkToward(x, z, target, stride, lean = 0) {
  const dx = target.x - x;
  const dz = target.z - z;
  const gap = Math.hypot(dx, dz);
  if (gap < 1e-4 || stride <= 0) return {x, z, lean: 0};
  const ux = dx / gap;
  const uz = dz / gap;
  const first = lean || 1;
  const turns = [0, first * 0.55, first * 1.1, first * 1.6, -first * 0.55, -first * 1.1, -first * 1.6, first * 2.2, -first * 2.2];
  for (const angle of turns) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const next = slideMove(x, z, (ux * cos - uz * sin) * stride, (ux * sin + uz * cos) * stride);
    if (Math.hypot(next.x - x, next.z - z) >= stride * 0.7) return {x: next.x, z: next.z, lean: angle === 0 ? 0 : Math.sign(angle)};
  }
  return {x, z, lean};
}

export function initPassage(app) {
  const {view, t} = app;
  const state = {name: "passage", tick: null, crossings: 0};
  const smooth = k => {
    const x = Math.max(0, Math.min(1, k));
    return x * x * (3 - 2 * x);
  };
  const portalOf = room => room === "galerie"
    ? {centre: GALLERY.portal, front: galleryFront()}
    : {centre: {x: 0, z: 0}, front: ringFront()};
  /** Hauteur gagnée sur les deux marches, selon la distance au centre du portail. */
  const liftAt = distance => RING.platform.top * smooth((RING.platform.stepRadius + 0.25 - distance) / (RING.platform.stepRadius + 0.25 - RING.platform.radius + 0.3));
  const turn = (from, to) => {
    let yaw = to;
    while (yaw - from > Math.PI) yaw -= Math.PI * 2;
    while (yaw - from < -Math.PI) yaw += Math.PI * 2;
    return yaw;
  };

  /**
   * Traverse le portail de la salle où l’on est. Renvoie `false` si un autre mouvement tient déjà la caméra.
   */
  function cross() {
    if (app.busy) return false;
    const from = app.room;
    const to = from === "galerie" ? "rotonde" : "galerie";
    if (app.reducedMotion) {
      // Sans animation : on change de salle dans un simple voile.
      app.resumeWalk();
      app.enterRoom(to);
      arrived(to);
      return true;
    }
    const here = portalOf(from);
    const there = portalOf(to);
    const facing = Math.atan2(here.front.x, here.front.z);
    let phase = "approach";
    let clock = 0;
    let path = null;
    let step = 0;
    let lean = 0;
    const scene = {
      tick(dt) {
        // Le chemin se lit après que le moteur a rendu la main : la vue ne saute pas.
        if (!path) path = approachPath(view, here.centre, here.front);
        clock += dt;
        if (phase === "approach") {
          const target = path[step];
          const dx = target.x - view.x;
          const dz = target.z - view.z;
          const gap = Math.hypot(dx, dz);
          const last = step === path.length - 1;
          // On part doucement, et l’on ralentit en arrivant devant le portail.
          const pace = Math.min(PASSAGE.speed, 1.1 + clock * 7, last ? 0.5 + gap * 3.2 : PASSAGE.speed);
          const next = walkToward(view.x, view.z, target, Math.min(gap, pace * dt), lean);
          view.x = next.x;
          view.z = next.z;
          lean = next.lean;
          // Le regard se tourne vers le portail pendant qu’on en fait le tour.
          const want = turn(view.yaw, Math.atan2(view.x - here.centre.x, view.z - here.centre.z));
          view.yaw += (want - view.yaw) * Math.min(1, dt * 4.5);
          view.pitch += (0.03 - view.pitch) * Math.min(1, dt * 4);
          const reached = Math.hypot(target.x - view.x, target.z - view.z) < (last ? 0.03 : 0.3);
          if (reached && !last) step++;
          const settled = Math.abs(turn(view.yaw, facing) - view.yaw) < 0.03;
          if ((reached && last && settled) || clock > PASSAGE.approachMax) {
            phase = "enter";
            clock = 0;
            view.yaw = turn(view.yaw, facing);
            app.emit("passage", to);
          }
          return true;
        }
        if (phase === "enter") {
          // On avance vers le voile : d’abord au pas, puis happé par la lumière.
          const k = Math.min(1, clock / PASSAGE.enter);
          const distance = PASSAGE.gate * (1 - (k * k * (3 - 2 * k) * 0.55 + k * k * 0.45));
          view.x = here.centre.x + here.front.x * distance;
          view.z = here.centre.z + here.front.z * distance;
          view.yaw += (facing - view.yaw) * Math.min(1, dt * 6);
          view.pitch = 0.03;
          view.lift = liftAt(distance);
          app.flash(smooth((PASSAGE.veilAt - distance) / (PASSAGE.veilAt - 0.12)));
          if (k >= 1) {
            // De l’autre côté : même pas, dans l’autre salle.
            phase = "leave";
            clock = 0;
            view.x = there.centre.x;
            view.z = there.centre.z;
            view.yaw = Math.atan2(-there.front.x, -there.front.z);
            view.pitch = 0.03;
            view.lift = RING.platform.top;
            app.flash(1);
          }
          return true;
        }
        const k = Math.min(1, clock / PASSAGE.leave);
        const distance = PASSAGE.gate * smooth(k) ** 0.9;
        // On sort dans l’axe du portail ; sur la fin, le pas et le regard glissent vers la pose d’arrivée de la
        // salle (dans la galerie, tournée vers les murs monumentaux sur téléphone).
        const out = app.arrivalPose(to);
        const axis = Math.atan2(-there.front.x, -there.front.z);
        const ease = smooth((k - 0.3) / 0.7);
        view.x = there.centre.x + there.front.x * distance + (out.x - there.centre.x - there.front.x * PASSAGE.gate) * ease;
        view.z = there.centre.z + there.front.z * distance + (out.z - there.centre.z - there.front.z * PASSAGE.gate) * ease;
        view.yaw = axis + (turn(axis, out.yaw) - axis) * ease;
        view.pitch = 0.03 + (out.pitch - 0.03) * ease;
        view.lift = liftAt(distance);
        app.flash(1 - smooth(clock / 1.15));
        if (k < 1) return true;
        view.lift = 0;
        app.flash(0);
        arrived(to);
        return false;
      }
    };
    return app.direct(scene);
  }

  function arrived(room) {
    state.crossings++;
    app.overlay.dataset.rotondePassages = String(state.crossings);
    // Dans la galerie, le choix du format accueille le visiteur : pas de message de plus.
    if (room !== "galerie") app.say(t("gallery.back"), 5200);
  }

  app.cross = cross;
  // Devant le portail de la Rotonde : on le traverse, ou l’on écrit le néon qui y pend.
  // Une seconde touche sur le portail le traverse aussi.
  // Le portail est posé dans la salle après le chargement des modules : on l’équipe dès qu’il est là.
  let wired = false;
  function wire() {
    const neon = app.exhibits.get("neon");
    if (!neon) return;
    wired = true;
    neon.pick = cross;
    neon.title = t("portal.title");
    neon.artist = t("portal.lead");
    neon.kindLabel = t("kind.portal");
    neon.actions = () => [
      {label: t("portal.cross"), short: t("short.cross"), run: () => cross(), icon: "porte", primary: true},
      {label: t("neon.write"), short: t("short.neon"), run: () => app.openNeon(), icon: "plume"}
    ];
    // Déjà devant lui (lien de néon reçu) : le cartel prend ses boutons.
    if (app.focused?.id === "neon" && !app.neonOpen) app.showCartel(neon);
  }
  wire();
  for (const button of app.hud.querySelectorAll("[data-rotonde-finale-gallery]")) {
    button.addEventListener("click", () => cross());
  }

  /* ---------- Bouton qui paraît quand on arrive devant un portail en marchant ---------- */
  const chip = app.actionButton(t("portal.cross"), () => cross(), "porte", "rotonde-passage is-primary");
  chip.hidden = true;
  app.hud.append(chip);
  const label = chip.querySelector("span");
  let shown = "";
  state.tick = () => {
    if (!wired) wire();
    let want = "";
    if (!app.busy && !app.focused && !app.zooming) {
      const room = app.room;
      const {centre, front} = portalOf(room);
      const dx = view.x - centre.x;
      const dz = view.z - centre.z;
      const distance = Math.hypot(dx, dz);
      const ahead = dx * front.x + dz * front.z;
      // Devant le portail, tourné vers lui.
      const facing = distance > 0.01 ? (Math.sin(view.yaw) * dx + Math.cos(view.yaw) * dz) / distance : 0;
      if (distance < 4.7 && ahead > 1.4 && facing > 0.72) want = room === "galerie" ? "back" : "cross";
    }
    if (want === shown) return;
    shown = want;
    chip.hidden = !want;
    if (want) label.textContent = want === "back" ? t("portal.back") : t("portal.cross");
    app.overlay.dataset.rotondePortail = want || "loin";
  };
  return state;
}
