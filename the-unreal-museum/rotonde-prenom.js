/**
 * Rotonde Pilote — le tableau de votre prénom.
 *
 * Le visiteur écrit un prénom ; le musée peint sous ses yeux un « ciel irréel » né de ce mot et l’accroche
 * dans le premier cadre libre de la Rotonde. Le même prénom donne le même tableau chez tout le monde : le
 * lien `?tableau=Léa` le montre accroché ici à quiconque l’ouvre. Rien n’est enregistré ni envoyé : le mot
 * voyage dans le lien, et le tableau se repeint à l’arrivée.
 */
import {PAINTING_NAME_MAX, PAINTING_PORTRAIT, createPainting, paintingKey, paintingPair} from "./rotonde-peintre.mjs?v=20261229reel25";
import {nameLink, ownNameHash, paintableName, parseNameLink, printedNameAddress} from "./rotonde-tableau.mjs?v=20261229reel25";
import {POSTER_SIZE, drawNamePoster, posterLayout} from "./rotonde-cimaise.mjs?v=20261229reel25";
import {stampPosterQr} from "./rotonde-qr.mjs?v=20261229reel25";
import {FREE_FRAMES, ROTONDE} from "./rotonde-layout.mjs?v=20261229reel25";

/** Le cadre qui reçoit le tableau : le premier cadre libre, vertical. */
export const NAME_FRAME = FREE_FRAMES[0].id;
/** Durée de la peinture sous les yeux du visiteur (s). */
const PAINT_SECONDS = 2.6;

export function initPrenom(app) {
  const {THREE, t, hud, mobile} = app;
  const state = {name: "prenom", tick: null, painted: "", guest: false, ask: null, paint: null};
  const exhibit = app.exhibits.get(NAME_FRAME);
  if (!exhibit) return state;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const makeCanvas = (w, h) => {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    return sheet;
  };

  /* ---------- La carte : un champ, un bouton ---------- */
  const card = el("form", "rotonde-prenom");
  card.hidden = true;
  card.noValidate = true;
  card.setAttribute("aria-labelledby", "rotondePrenomTitle");
  const heading = el("strong", "", t("name.title"));
  heading.id = "rotondePrenomTitle";
  const row = el("div");
  const input = el("input");
  input.type = "text";
  input.maxLength = PAINTING_NAME_MAX;
  input.placeholder = t("name.placeholder");
  input.setAttribute("aria-label", t("name.placeholder"));
  input.autocomplete = "given-name";
  input.autocapitalize = "words";
  input.spellcheck = false;
  input.enterKeyHint = "go";
  const go = el("button", "is-primary", t("name.paint"));
  go.type = "submit";
  row.append(input, go);
  const note = el("small", "", t("name.note"));
  const later = el("button", "rotonde-prenom-close", "×");
  later.type = "button";
  later.setAttribute("aria-label", t("name.later"));
  // Une œuvre essayée sur la page d’accueil arrive avec son auteur, par la mémoire de la page (rien n’est envoyé
  // ni gardé) : elle s’accroche dans ce cadre dès que la salle est prête, et la carte du prénom ne s’offre pas.
  let brought = globalThis.__TUM_OEUVRE?.url ? globalThis.__TUM_OEUVRE : null;
  globalThis.__TUM_OEUVRE = null;
  /**
   * La carte ne s’offre plus d’elle-même à l’arrivée (demande du propriétaire, 26 décembre 2026 : « pas super
   * d’arriver sur le prénom quand on entre dans le musée »). On entre dans la salle, libre ; la carte vient sur
   * demande — « Mon prénom » au menu, ou le cadre libre.
   */
  let offered = false;
  let forced = false;
  let shown = false;
  const show = on => {
    if (on === shown) return;
    shown = on;
    card.hidden = !on;
    hud.classList.toggle("has-prenom", on);
    app.overlay.dataset.rotondePrenomCarte = on ? "ouverte" : "";
  };
  // Deux portes discrètes : le musée est d’abord fait pour qui veut accrocher son image, ou a un projet à part.
  const doors = el("p", "rotonde-prenom-doors");
  const door = (label, run) => {
    const button = el("button", "", label);
    button.type = "button";
    button.addEventListener("click", () => {
      offered = false;
      forced = false;
      show(false);
      run();
    });
    return button;
  };
  doors.append(
    door(t("name.doorImage"), () => app.chooseFor(NAME_FRAME)),
    door(t("name.doorSpecial"), () => app.openReserve?.({kind: "special"}))
  );
  card.append(later, heading, row, note, doors);
  hud.append(card);

  state.ask = () => {
    forced = true;
    // Depuis la galerie, la carte paraît à l’arrivée dans la Rotonde.
    if (app.room !== "rotonde") return;
    show(true);
    if (!mobile) input.focus({preventScroll: true});
  };
  // Le menu garde une entrée « Mon prénom » : la carte ne revient plus d’elle-même.
  app.askName = state.ask;
  later.addEventListener("click", () => {
    offered = false;
    forced = false;
    show(false);
  });
  card.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    later.click();
  });
  card.addEventListener("submit", event => {
    event.preventDefault();
    const name = paintableName(input.value);
    if (!name) {
      app.say(t(input.value.trim() ? "name.refused" : "name.empty"), 6000);
      return;
    }
    input.blur();
    state.paint(name, false);
  });

  /* ---------- Le tableau ---------- */
  let work = null;
  /** Deux prénoms réunis (« Léa & Tom ») : leur tableau porte deux astres, et les textes se disent au pluriel. */
  const duo = name => paintingPair(paintingKey(name));
  const share = () => app.shareLink(nameLink(state.painted, location.href), t(duo(state.painted) ? "name.shareTextDuo" : "name.shareText", {name: state.painted}), t("name.copied"));
  const actions = () => {
    if (!state.painted) {
      return [
        {label: t("name.mine"), short: t("short.name"), run: state.ask, icon: "plume", primary: true},
        {label: t("action.choose"), short: t("short.try"), run: () => app.chooseFor(NAME_FRAME), icon: "image"}
      ];
    }
    return [
      // Celui qui arrive par le lien d’un ami est d’abord invité à peindre le sien.
      ...(state.guest ? [{label: t("name.mine"), short: t("short.name"), run: state.ask, icon: "plume", primary: true}] : []),
      {label: t("poster.make"), run: () => app.sharePoster(exhibit), icon: "cadre", primary: !state.guest},
      {label: t("name.share"), short: t("short.send"), run: share, icon: "partager"},
      ...(state.guest ? [] : [{label: t("name.other"), run: state.ask, icon: "plume"}]),
      {label: t("action.choose"), run: () => app.chooseFor(NAME_FRAME), icon: "image"}
    ];
  };
  exhibit.actions = actions;
  /** L’affiche et la photo cadrent le tableau de face, à la bonne distance pour un format vertical. */
  const posterView = () => {
    // `lookX`, `lookZ` : le point vers lequel le cadre regarde ; on recule dans cette direction.
    const dx = exhibit.lookX - exhibit.x;
    const dz = exhibit.lookZ - exhibit.z;
    const length = Math.hypot(dx, dz) || 1;
    const distance = Math.max(1.6, exhibit.w * 2.05, exhibit.h * 1.5);
    return {x: exhibit.x + dx / length * distance, z: exhibit.z + dz / length * distance, yaw: Math.atan2(dx, dz), pitch: 0, lift: exhibit.y - ROTONDE.eye};
  };

  /**
   * L’affiche d’un tableau de prénom se dessine en deux dimensions : le tableau repeint à sa taille, accroché
   * sous son applique allumée. Plus claire et plus nette qu’une vue de la salle, et la même que sur l’accueil.
   */
  const composePoster = name => {
    const poster = makeCanvas(POSTER_SIZE.width, POSTER_SIZE.height);
    const pose = posterLayout(poster.width, poster.height, {width: PAINTING_PORTRAIT.w, height: PAINTING_PORTRAIT.h});
    const paper = makeCanvas(Math.round(pose.opening.w), Math.round(pose.opening.h));
    createPainting(paper.getContext("2d"), name, {width: paper.width, height: paper.height, makeCanvas, signature: name}).step();
    drawNamePoster(poster.getContext("2d"), poster.width, poster.height, {painting: paper, name, kicker: t("poster.nameKicker"), address: printedNameAddress(location.href), foot: t("poster.nameFoot")});
    // Le code à scanner ramène à ce tableau : qui le lit le voit se peindre.
    stampPosterQr(poster.getContext("2d"), poster.width, poster.height, nameLink(name, location.href));
    return poster;
  };
  /** L’adresse et le titre de la page suivent le tableau : ce qu’on partage depuis le navigateur porte le bon prénom. */
  const follow = name => {
    try {
      history.replaceState(history.state, "", new URL(nameLink(name, location.href)).hash);
      document.title = t("name.pageTitle", {name});
    } catch {
      /* Adresse non modifiable : le lien de partage reste juste. */
    }
  };

  state.paint = (raw, guest) => {
    const name = paintableName(raw);
    if (!name) return false;
    offered = false;
    forced = false;
    show(false);
    const width = mobile ? 600 : 768;
    const height = Math.round(width * PAINTING_PORTRAIT.h / PAINTING_PORTRAIT.w);
    const sheet = makeCanvas(width, height);
    const painting = createPainting(sheet.getContext("2d"), name, {width, height, makeCanvas, signature: name});
    const texture = new THREE.CanvasTexture(sheet);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = mobile ? 2 : 8;
    state.painted = name;
    state.guest = Boolean(guest);
    follow(name);
    work = {painting, texture, started: 0, since: performance.now(), frame: 0, announced: false};
    exhibit.kindLabel = t("name.kind");
    // Un tableau de prénom n’est pas un arrêt numéroté de la visite.
    exhibit.noCount = true;
    exhibit.poster = {kicker: t("poster.nameKicker"), name, title: "", foot: t("poster.nameFoot"), url: nameLink(name, location.href), note: t("poster.nameNote"), compose: () => composePoster(name)};
    exhibit.posterView = posterView;
    exhibit.actions = actions;
    // Un tableau remplit son cadre : pas de lin autour, et il est là tout de suite, à l’état d’ébauche.
    app.hangInFree(NAME_FRAME, texture, {margin: 0, opaque: true, title: t("name.cartelTitle", {name}), text: t(duo(name) ? (guest ? "name.cartelGuestDuo" : "name.cartelTextDuo") : guest ? "name.cartelGuest" : "name.cartelText", {name}), plate: t("name.plate", {name})});
    app.overlay.dataset.rotondeTableau = "en cours";
    if (app.focused?.id === NAME_FRAME) work.started = performance.now();
    else app.travelTo(exhibit);
    if (app.reducedMotion) {
      painting.step();
      texture.needsUpdate = true;
    }
    app.say(t("name.painting", {name}), 4200);
    return true;
  };
  // Le visiteur accroche sa propre image dans ce cadre : le tableau de prénom s’efface, le cadre redevient un cadre libre.
  app.on("fill", event => {
    if (event?.id !== NAME_FRAME || !event.own) return;
    state.painted = "";
    state.guest = false;
    work = null;
    // (La mention du cartel : le moteur vient d’y écrire « Votre œuvre, à l’essai ».)
    delete exhibit.noCount;
    delete exhibit.poster;
    delete exhibit.posterView;
    delete exhibit.actions;
    app.overlay.dataset.rotondeTableau = "";
  });
  app.on("arrive", arrived => {
    if (work && !work.started && arrived?.id === NAME_FRAME) work.started = performance.now();
  });

  const guest = parseNameLink(location.search, location.hash);
  // Venu de l’accueil ou de la page du tableau après y avoir peint son propre prénom : ce tableau est le sien,
  // pas celui d’un ami. Le signe « c’est le mien » est lu une fois, puis retiré de l’adresse : recopiée, elle
  // redevient le lien ordinaire du tableau.
  const mine = ownNameHash(location.hash);
  const own = Boolean(guest) && (mine || guest === window.__TUM_PRENOM_AUTEUR);
  if (mine) history.replaceState(history.state, "", location.pathname + location.search + "#tableau=" + encodeURIComponent(guest));
  let welcomed = false;
  state.tick = (dt, now) => {
    if (brought && !app.busy) {
      app.hangOwn(NAME_FRAME, brought);
      brought = null;
    }
    // Lien reçu : dès que la salle est prête, on mène au cadre et le tableau se peint.
    if (guest && !welcomed && !app.busy) {
      welcomed = true;
      state.paint(guest, !own);
    }
    const free = app.room === "rotonde" && !app.busy && !app.zooming;
    // La carte s’offre une fois : dès que le visiteur s’arrête devant une œuvre, elle ne revient que sur demande.
    if (shown && !forced && app.focused) offered = false;
    show(free && (forced || (offered && !guest && !app.focused)));
    if (!work || work.announced) return;
    if (!work.painting.finished) {
      // Sans arrivée constatée (visiteur reparti ailleurs), la peinture commence quand même au bout d’un moment.
      if (!work.started && now - work.since > 4200) work.started = now;
      if (!work.started) return;
      work.painting.stepTo(Math.min(1, (now - work.started) / (PAINT_SECONDS * 1000)));
      work.frame++;
      // Sur téléphone, la toile ne remonte à la carte graphique qu’une image sur deux.
      if (work.painting.finished || !mobile || work.frame % 2 === 0) work.texture.needsUpdate = true;
    }
    if (work.painting.finished) {
      work.announced = true;
      work.texture.needsUpdate = true;
      app.overlay.dataset.rotondeTableau = "peint";
      app.say(t(state.guest ? "name.doneGuest" : "name.done", {name: state.painted}), 7000);
      app.emit("tableau", {guest: state.guest});
    }
  };
  return state;
}
