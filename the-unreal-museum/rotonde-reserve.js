/**
 * Rotonde Pilote — pré-réserver sans quitter la salle. La fiche reprend le formulaire de l’accueil :
 * un seul bouton ouvre la messagerie du visiteur avec la demande déjà écrite (et un texte à copier en secours),
 * avec la mention du cadre choisi ou de ce qui vient d’être essayé.
 * VERSION DÉMONSTRATION : aucun paiement, aucun stock, rien n’est transmis à un serveur.
 */
import {
  RESERVE_FORMATS,
  RESERVE_LIMITS,
  RESERVE_MAILTO,
  reservationError,
  reservationFormatFor,
  reservationMailto,
  reservationRequest,
  reservationSummary,
  SPECIAL_KINDS,
  SPECIAL_LIMITS,
  SPECIAL_SUBJECT,
  specialError,
  specialRequest,
  specialSummary
} from "./rotonde-demande.mjs?v=20261225reel19";

export function initReserve(app) {
  const {t, hud} = app;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const veil = el("div", "rotonde-sheet-veil");
  veil.hidden = true;
  const form = el("form", "rotonde-reserve");
  form.hidden = true;
  form.noValidate = true;
  form.setAttribute("aria-labelledby", "rotondeReserveTitle");
  const demo = el("small", "rotonde-reserve-demo", t("reserve.demo"));
  const title = el("h2", "", t("reserve.title"));
  title.id = "rotondeReserveTitle";
  const tried = el("p", "rotonde-reserve-tried");
  const field = (text, control) => {
    const label = el("label", "", text);
    label.append(control);
    return label;
  };
  const email = el("input");
  email.type = "email";
  email.autocomplete = "email";
  email.inputMode = "email";
  email.maxLength = RESERVE_LIMITS.email;
  const name = el("input");
  name.type = "text";
  name.autocomplete = "organization";
  name.maxLength = RESERVE_LIMITS.name;
  const format = el("select");
  format.append(new Option(t("reserve.formatChoose"), ""));
  for (const item of RESERVE_FORMATS) format.append(new Option(t(`reserve.format.${item.id}`), item.id));
  const note = el("textarea");
  note.rows = 3;
  note.maxLength = RESERVE_LIMITS.note;
  const status = el("p", "rotonde-reserve-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const actions = el("div", "rotonde-actions");
  const prepare = el("button", "is-primary", t("reserve.send"));
  prepare.type = "submit";
  const mail = el("a", "", t("reserve.mail"));
  mail.hidden = true;
  const copy = el("button", "", t("reserve.copy"));
  copy.type = "button";
  const close = el("button", "", t("reserve.close"));
  close.type = "button";
  actions.append(prepare, mail, copy, close);
  // Ce qui se passe après : trois lignes, sans promesse de délai.
  const next = el("div", "rotonde-reserve-next");
  const steps = el("ol");
  for (const key of ["reserve.next1", "reserve.next2", "reserve.next3"]) steps.append(el("li", "", t(key)));
  next.append(el("strong", "", t("reserve.next")), steps);
  const foot = el("p", "rotonde-reserve-foot", t("reserve.footTo", {address: RESERVE_MAILTO}));
  // Demande particulière : des exemples à toucher, une date souhaitée ; le projet s’écrit dans la note.
  const kinds = el("div", "rotonde-reserve-kinds");
  kinds.setAttribute("role", "group");
  kinds.setAttribute("aria-label", t("reserve.kinds"));
  kinds.hidden = true;
  const picked = new Set();
  const chips = new Map();
  /** Coche ou décoche un type de projet. */
  const pick = (id, on) => {
    if (on) picked.add(id);
    else picked.delete(id);
    chips.get(id)?.setAttribute("aria-pressed", on ? "true" : "false");
  };
  for (const item of SPECIAL_KINDS) {
    const chip = el("button", "", t(`reserve.kind.${item.id}`));
    chip.type = "button";
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", () => pick(item.id, !picked.has(item.id)));
    chips.set(item.id, chip);
    kinds.append(chip);
  }
  const when = el("input");
  when.type = "text";
  when.maxLength = SPECIAL_LIMITS.when;
  const emailField = field(t("reserve.emailOptional"), email);
  const formatField = field(t("reserve.format"), format);
  const noteField = field(t("reserve.note"), note);
  const whenField = field(t("reserve.when"), when);
  whenField.hidden = true;
  const link = el("input");
  link.type = "text";
  link.inputMode = "url";
  link.autocapitalize = "off";
  link.spellcheck = false;
  link.maxLength = SPECIAL_LIMITS.link;
  const linkField = field(t("reserve.link"), link);
  linkField.hidden = true;
  form.append(demo, title, tried, kinds, field(t("reserve.name"), name), emailField, formatField, noteField, whenField, linkField, status, actions, next, foot);
  hud.append(veil, form);

  let what = "";
  /** Le lien qui repeint le mur sur mesure d’où vient la demande (vide ailleurs). */
  let composed = "";
  let place = false;
  let opener = null;
  /** Vrai quand la fiche est celle d’une demande particulière : un projet à décrire, pas un format à choisir. */
  let special = false;
  /** La fiche change de visage selon ce qu’on demande : un cadre, ou un projet sur mesure. */
  function describe() {
    const asked = special || format.value === "special" || format.value === "brand";
    title.textContent = t(asked ? "reserve.titleSpecial" : "reserve.title");
    note.placeholder = asked ? t("reserve.specialHint") : "";
    kinds.hidden = !special;
    whenField.hidden = !special;
    linkField.hidden = !special;
    // Un cadre déjà choisi dans la galerie se lit en tête de la fiche : on ne redemande pas son format.
    formatField.hidden = special || place;
    tried.hidden = !what;
    emailField.firstChild.textContent = t("reserve.emailOptional");
    noteField.firstChild.textContent = t(special ? "reserve.project" : "reserve.note");
    // Une demande sur mesure n’affiche aucun prix : son bandeau dit « sur devis », pas « démonstration ».
    demo.textContent = t(special ? "reserve.quote" : "reserve.demo");
    const lines = steps.children;
    lines[0].textContent = t(special ? "reserve.nextSpecial1" : "reserve.next1");
    lines[1].textContent = t("reserve.next2");
    lines[2].textContent = t(special ? "reserve.nextSpecial3" : "reserve.next3");
    foot.textContent = t("reserve.footTo", {address: RESERVE_MAILTO});
    form.classList.toggle("is-special", special);
  }
  format.addEventListener("change", describe);
  // Une erreur signalée s’efface dès que le visiteur corrige.
  form.addEventListener("input", () => {
    if (mail.hidden) status.textContent = "";
  });

  function prepared() {
    const request = special
      ? specialRequest({name: name.value, email: email.value, kinds: [...picked], project: note.value, when: when.value, link: link.value, tried: what, wall: composed})
      : reservationRequest({email: email.value, name: name.value, format: format.value, note: note.value, tried: what, place});
    const error = special ? specialError(request) : reservationError(request);
    if (error) {
      status.textContent = t(error);
      mail.hidden = true;
      return null;
    }
    const text = special ? specialSummary(request) : reservationSummary(request);
    mail.href = special ? reservationMailto(text, SPECIAL_SUBJECT) : reservationMailto(text);
    mail.hidden = false;
    return text;
  }

  function shut() {
    if (form.hidden) return;
    form.hidden = true;
    veil.hidden = true;
    hud.classList.remove("has-sheet");
    app.overlay.dataset.rotondeReserve = "";
    opener?.focus?.();
    opener = null;
  }

  // Le projet d’une demande sur mesure et la note d’une pré-réservation ne se mélangent pas : chacun garde son texte.
  const written = {special: "", other: ""};
  /** L’usage coché d’avance par le dernier mur sur mesure d’où l’on est venu. */
  let offered = "";
  /** Le projet et la date écrits d’avance par ce mur : remplacés s’ils n’ont pas été retouchés, jamais autrement. */
  const drafted = {project: "", when: "", brand: ""};
  let opened = false;
  app.openReserve = ({what: subject = "", show = "", kind = "", use = "", project = "", when: wished = "", brand = "", wall = ""} = {}) => {
    what = String(subject || "");
    // Le lien du mur peint d’où l’on vient ; une demande ouverte ailleurs n’en porte pas.
    composed = String(wall || "");
    if (opened) written[special ? "special" : "other"] = note.value;
    opened = true;
    // Un cadre de la galerie est un choix ; un cadre libre de la Rotonde, un essai. La fiche montre l’un ou
    // l’autre en clair, sans la référence interne (elle reste dans la demande envoyée).
    place = kind === "wall";
    special = kind === "special";
    note.value = written[special ? "special" : "other"];
    // (Le visiteur sait ce qui part : quand le mur est peint à ses mots, son lien accompagne la demande.)
    tried.textContent = what ? t(place ? "reserve.place" : special ? "reserve.triedWall" : "reserve.tried", {what: String(show || what)}) + (special && composed ? " " + t("reserve.wallLink") : "") : "";
    // Venue d’un mur sur mesure, la demande arrive avec son usage coché (un mariage, une naissance…) :
    // le visiteur peut le décocher ou en cocher d’autres. L’usage coché pour un mur précédent ne reste pas.
    if (special && use && chips.has(use)) {
      if (offered && offered !== use) pick(offered, false);
      offered = use;
      pick(use, true);
    }
    // Le mur sait déjà de quoi il s’agit : la phrase du projet et la date arrivent écrites, à corriger au besoin.
    // Ce que le visiteur a écrit lui-même n’est jamais remplacé.
    if (special) {
      if (project && (!note.value.trim() || note.value === drafted.project)) note.value = drafted.project = String(project).slice(0, SPECIAL_LIMITS.project);
      if (!when.value.trim() || when.value === drafted.when) when.value = drafted.when = String(wished || "").slice(0, SPECIAL_LIMITS.when);
      if (!name.value.trim() || name.value === drafted.brand) name.value = drafted.brand = String(brand || "").slice(0, name.maxLength > 0 ? name.maxLength : 80);
    }
    const wanted = reservationFormatFor(kind);
    // Une demande particulière s’annonce comme telle ; revenir à un cadre ne garde pas ce format.
    if (special) format.value = wanted;
    else if (format.value === "special" || !format.value) format.value = wanted;
    describe();
    status.textContent = "";
    mail.hidden = true;
    opener = document.activeElement;
    form.hidden = false;
    veil.hidden = false;
    hud.classList.add("has-sheet");
    app.overlay.dataset.rotondeReserve = "ouverte";
    app.overlay.dataset.rotondeDemande = "";
    name.focus({preventScroll: true});
  };

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!prepared()) return;
    // Un seul geste : la messagerie s’ouvre avec la demande écrite. Le lien reste là pour la rouvrir.
    status.textContent = t("reserve.sent");
    app.overlay.dataset.rotondeDemande = "ouverte";
    if (app.openMail) app.openMail(mail.href);
    else location.href = mail.href;
  });
  copy.addEventListener("click", () => {
    const text = prepared();
    if (!text) return;
    const failed = () => {
      status.textContent = t("reserve.copyFailed");
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        status.textContent = t("reserve.copied");
      }).catch(failed);
    } else failed();
  });
  close.addEventListener("click", shut);
  veil.addEventListener("click", shut);
  form.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.stopPropagation();
      shut();
    }
  });

  return {name: "reserve", close: shut, tick: null};
}
