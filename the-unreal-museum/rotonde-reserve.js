/**
 * Rotonde Pilote — pré-réserver sans quitter la salle. La fiche reprend le formulaire de l’accueil :
 * un seul bouton ouvre la messagerie du visiteur avec la demande déjà écrite (et un texte à copier en secours),
 * avec la mention du cadre choisi ou de ce qui vient d’être essayé.
 * VERSION DÉMONSTRATION : aucun paiement, aucun stock, rien n’est transmis à un serveur.
 */
import {
  RESERVE_FORMATS,
  RESERVE_LIMITS,
  reservationError,
  reservationFormatFor,
  reservationMailto,
  reservationRequest,
  reservationSummary
} from "./rotonde-demande.mjs?v=20261224interne1";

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
  const foot = el("p", "rotonde-reserve-foot", t("reserve.foot"));
  form.append(demo, title, tried, field(t("reserve.email"), email), field(t("reserve.name"), name), field(t("reserve.format"), format), field(t("reserve.note"), note), status, actions, next, foot);
  hud.append(veil, form);

  let what = "";
  let place = false;
  let opener = null;
  /** Titre et aide de la note selon le format : une demande particulière invite à décrire son projet. */
  function describe() {
    const special = format.value === "special" || format.value === "brand";
    title.textContent = t(special ? "reserve.titleSpecial" : "reserve.title");
    note.placeholder = special ? t("reserve.specialHint") : "";
  }
  format.addEventListener("change", describe);

  function read() {
    return reservationRequest({email: email.value, name: name.value, format: format.value, note: note.value, tried: what, place});
  }

  function prepared() {
    const request = read();
    const error = reservationError(request);
    if (error) {
      status.textContent = t(error);
      mail.hidden = true;
      return null;
    }
    const text = reservationSummary(request);
    mail.href = reservationMailto(text);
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

  app.openReserve = ({what: subject = "", show = "", kind = ""} = {}) => {
    what = String(subject || "");
    // Un cadre de la galerie est un choix ; un cadre libre de la Rotonde, un essai. La fiche montre l’un ou
    // l’autre en clair, sans la référence interne (elle reste dans la demande envoyée).
    place = kind === "wall";
    tried.textContent = what ? t(place ? "reserve.place" : "reserve.tried", {what: String(show || what)}) : "";
    tried.hidden = !what;
    const wanted = reservationFormatFor(kind);
    // Une demande particulière s’annonce comme telle, même si un autre format avait été choisi avant.
    if (wanted && (kind === "special" || !format.value)) format.value = wanted;
    describe();
    status.textContent = "";
    mail.hidden = true;
    opener = document.activeElement;
    form.hidden = false;
    veil.hidden = false;
    hud.classList.add("has-sheet");
    app.overlay.dataset.rotondeReserve = "ouverte";
    app.overlay.dataset.rotondeDemande = "";
    email.focus({preventScroll: true});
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
