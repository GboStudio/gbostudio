/**
 * Accueil — l’essai d’une œuvre, en deux dimensions.
 *
 * L’artiste choisit une image : elle paraît aussitôt dans un cadre doré à sa forme, sous son applique, sans
 * charger la visite. Il la signe, en tire l’affiche, puis peut la voir accrochée dans la Rotonde : l’image
 * passe à la visite par la mémoire de la page. Il peut aussi la filmer : huit secondes, en hauteur, la salle
 * éteinte puis l’applique qui se rallume sur son œuvre. Rien n’est envoyé, rien n’est gardé ; aucun HTML n’est
 * construit à partir de ce qu’il écrit. Ce module ne se charge qu’au premier toucher : la page reste légère.
 */
import {POSTER_SIZE, WALL_EDGE, drawBefore, drawBehind, hangLayout} from "./rotonde-cimaise.mjs?v=20261229reel24";
import {drawWorkPoster} from "./rotonde-affiche.mjs?v=20261229reel24";
import {isCleanText} from "./rotonde-mots.mjs?v=20261229reel24";

/** Ce qui peut s’accrocher : une image JPEG, PNG ou WebP de 15 Mo au plus (comme dans la visite). */
export const WORK_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const WORK_MAX_BYTES = 15 * 1024 * 1024;
export const WORK_LIMITS = {title: 60, name: 40};
/**
 * Une photo d’iPhone (HEIC ou HEIF) : la plupart des téléphones la convertissent en JPEG avant de la donner ;
 * quand elle arrive telle quelle, on tente de la lire (Safari le sait), et l’on dit pourquoi si le navigateur
 * ne le sait pas.
 */
export const workHeic = file => /^image\/hei[cf]/.test(file?.type || "") || (!file?.type && /\.hei[cf]$/i.test(file?.name || ""));
export const workAccepted = file => Boolean(file) && (WORK_TYPES.includes(file.type) || workHeic(file)) && file.size <= WORK_MAX_BYTES;

/** La forme du cadre : celle de l’image, entre un panorama (2 pour 1) et un format très haut (1 pour 2). */
export const workRatio = (width, height) => (width > 0 && height > 0 ? Math.max(0.5, Math.min(2, width / height)) : 1);

/**
 * La signature : le titre et le nom, nettoyés et bornés, passés au filtre de mots du musée. `error` vaut "nom"
 * (il manque : c’est lui qui signe l’affiche), "mots" (refusés) ou "".
 */
export function workWords(rawTitle, rawName) {
  const clean = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
  const title = clean(rawTitle, WORK_LIMITS.title);
  const name = clean(rawName, WORK_LIMITS.name);
  if (!name) return {title: "", name: "", error: "nom"};
  if (![title, name].every(value => !value || isCleanText(value))) return {title: "", name: "", error: "mots"};
  return {title, name, error: ""};
}

/**
 * Dessine l’œuvre accrochée sur une toile de `width` × `height` : le mur et la plaque, l’image qui couvre
 * l’ouverture du cadre sans se déformer, puis le cadre et la lumière de l’applique. Rend la mise en place.
 */
export function drawWork(ctx, width, height, image, size, {plate = ""} = {}) {
  const layout = hangLayout(width, height, {ratio: workRatio(size.width, size.height), span: 0.8, centre: 0.492});
  drawBehind(ctx, layout, {plate, edge: WALL_EDGE});
  const {x, y, w, h} = layout.opening;
  const scale = Math.max(w / size.width, h / size.height);
  ctx.drawImage(image, (size.width - w / scale) / 2, (size.height - h / scale) / 2, w / scale, h / scale, x, y, w, h);
  drawBefore(ctx, layout);
  return layout;
}

/**
 * Le « peintre » d’une œuvre, pour le film : il ne peint rien, il rallume l’applique. Même contrat que le peintre
 * des tableaux de prénom (`plan.seed`, `stars`, `step()`, `stepTo(part)`) : le film est le même. `part` va de 0
 * (la salle éteinte) à 1 (l’œuvre en pleine lumière) ; la lumière descend du haut du cadre, le bas vient ensuite.
 */
export function workPainter(image, size) {
  return (ctx, name, {width, height}) => {
    const scale = Math.max(width / size.width, height / size.height);
    const whole = () => ctx.drawImage(image, (size.width - width / scale) / 2, (size.height - height / scale) / 2, width / scale, height / scale, 0, 0, width, height);
    const rise = (from, to, value) => {
      const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
      return k * k * (3 - 2 * k);
    };
    let seed = 0;
    for (const letter of String(name)) seed = (seed * 31 + letter.codePointAt(0)) >>> 0;
    return {
      plan: {seed},
      stars: [],
      step: whole,
      stepTo(part) {
        whole();
        if (part >= 1) return;
        const reach = Math.hypot(width, height);
        const shade = ctx.createRadialGradient(width / 2, 0, reach * 0.08, width / 2, 0, reach);
        shade.addColorStop(0, `rgba(5,7,12,${0.93 * (1 - rise(0, 0.55, part))})`);
        shade.addColorStop(1, `rgba(5,7,12,${0.93 * (1 - rise(0.3, 1, part))})`);
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, width, height);
      }
    };
  };
}

/** Le nom d’un fichier, tiré du nom de l’artiste. */
export const workSlug = name => String(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "oeuvre";

/** Ce que dit la page pendant l’essai. */
export const WORK_TEXT = {
  title: ["Votre œuvre, ", "au mur du musée."],
  shown: "Vous seul la voyez\u00a0: rien n’est envoyé, rien n’est gardé.",
  refused: "Image refusée\u00a0: JPG, PNG ou WebP, 15 Mo au plus.",
  unreadable: "Cette image n’a pas pu être lue.",
  heic: "Ce navigateur ne lit pas les photos au format HEIC. Choisissez-la depuis la photothèque du téléphone, ou envoyez-la en JPEG.",
  needName: "Écrivez votre nom d’artiste\u00a0: il signe l’affiche et le film.",
  words: "Ce mot ne peut pas être écrit ici.",
  kicker: "À l’essai au musée",
  foot: "essayez votre image",
  posterReady: "Votre affiche est prête. Elle reste sur votre appareil tant que vous ne la publiez pas.",
  posterFailed: "L’affiche n’a pas pu être préparée.",
  label: "Votre œuvre, accrochée dans son cadre doré",
  // Le film : la page le dit pendant la prise, puis quand il est prêt ; l’invitation de sa dernière image.
  filming: "Le musée filme votre œuvre\u00a0: huit secondes, ne quittez pas la page.",
  filmReady: "Votre film est prêt\u00a0: huit secondes, en hauteur, à poster tel quel. Rien n’a quitté votre appareil.",
  filmFailed: "Le film n’a pas pu se faire ici. L’affiche, elle, marche partout.",
  filmFoot: "Et la vôtre\u00a0?",
  filmLead: "Essayez votre image sur"
};

/**
 * L’atelier de l’artiste sur une page. `home` : le bloc de la page ; `canvas` : sa toile ; `pause()` arrête ce
 * que la page y peignait, `resume()` le remet ; `address()` rend l’adresse imprimée sur l’affiche. `film()`
 * charge le module du film (absent là où le navigateur ne sait pas enregistrer : le bouton reste caché),
 * `sound()` ouvre le son de la page au toucher, `calm` dit que l’appareil demande moins de mouvement. Rend
 * `{open(file), redraw(), close()}`. `open` rend une promesse : vrai si l’image est au mur.
 */
export function workStudio({home, canvas, say, heading, makeCanvas, pause, resume, address, film = null, sound = () => null, calm = false, qr = null, link = () => "", loadImage = defaultLoad}) {
  const $ = name => home.querySelector(`[data-prenom-${name}]`);
  const sheet = $("oeuvre-sheet");
  const form = $("oeuvre-form");
  const titleField = $("oeuvre-title");
  const nameField = $("oeuvre-name");
  const visit = $("oeuvre-visit");
  const posterSheet = $("affiche");
  // Ce que la page montre pour un tableau de prénom, et qui s’efface pendant l’essai.
  const aside = ["form", "actions", "ailleurs", "fiche", "duo", "visit", "film-sheet", "artiste", "poster"].map($).filter(Boolean);
  const filmButton = $("oeuvre-film");
  let work = null;
  let hidden = [];
  let posterUrl = "";
  let studio = null;
  function dropPoster() {
    if (posterUrl) URL.revokeObjectURL(posterUrl);
    posterUrl = "";
    if (posterSheet) posterSheet.hidden = true;
  }
  /** Redessine l’œuvre à la taille de la toile (deux points par point au plus). */
  function redraw() {
    if (!work) return;
    const box = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.round((box.width || 320) * Math.min(2, globalThis.devicePixelRatio || 1)));
    canvas.width = width;
    canvas.height = Math.round(width * 1.24);
    drawWork(canvas.getContext("2d"), canvas.width, canvas.height, work.image, work.size, {plate: work.words?.title || work.words?.name || ""});
  }
  async function open(file) {
    if (!workAccepted(file)) {
      say(WORK_TEXT.refused);
      return false;
    }
    const url = URL.createObjectURL(file);
    let image;
    try {
      image = await loadImage(url);
    } catch {
      URL.revokeObjectURL(url);
      say(workHeic(file) ? WORK_TEXT.heic : WORK_TEXT.unreadable);
      return false;
    }
    const size = {width: image.naturalWidth || image.width, height: image.naturalHeight || image.height};
    if (!(size.width > 0 && size.height > 0)) {
      URL.revokeObjectURL(url);
      say(WORK_TEXT.unreadable);
      return false;
    }
    pause();
    dropPoster();
    studio?.hide();
    if (work) URL.revokeObjectURL(work.url);
    else {
      hidden = aside.filter(node => !node.hidden);
      for (const node of hidden) node.hidden = true;
    }
    work = {url, image, size, words: null};
    home.dataset.prenomEtat = "oeuvre";
    heading(WORK_TEXT.title);
    say(WORK_TEXT.shown);
    canvas.setAttribute("aria-label", WORK_TEXT.label);
    if (sheet) sheet.hidden = false;
    redraw();
    canvas.scrollIntoView?.({block: "center", behavior: "smooth"});
    return true;
  }
  /** Rend la page à son tableau de prénom ; l’image quitte la mémoire. */
  function close() {
    if (!work) return;
    URL.revokeObjectURL(work.url);
    work = null;
    dropPoster();
    studio?.hide();
    delete home.dataset.prenomFilm;
    if (sheet) sheet.hidden = true;
    for (const node of hidden) node.hidden = false;
    hidden = [];
    resume();
  }
  /** Lit la signature ; dit ce qui manque. */
  function signed() {
    const words = workWords(titleField?.value, nameField?.value);
    if (words.error) {
      say(words.error === "nom" ? WORK_TEXT.needName : WORK_TEXT.words);
      if (words.error === "nom") nameField?.focus?.();
      return null;
    }
    work.words = words;
    redraw();
    return words;
  }
  form?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!work) return;
    const words = signed();
    if (!words) return;
    // L’affiche : la même que celle de la visite, composée en deux dimensions à sa propre taille.
    const poster = makeCanvas(POSTER_SIZE.width, POSTER_SIZE.height);
    drawWorkPoster(poster.getContext("2d"), POSTER_SIZE.width, POSTER_SIZE.height, {image: work.image, name: words.name, plate: words.title, kicker: WORK_TEXT.kicker, address: address(), foot: WORK_TEXT.foot});
    // Le code à scanner ramène au musée, là où chacun essaie son image.
    try {
      if (qr) (await qr()).stampPosterQr(poster.getContext("2d"), POSTER_SIZE.width, POSTER_SIZE.height, link());
    } catch {
      /* Sans le code, l’affiche reste entière. */
    }
    const blob = await new Promise(resolve => poster.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      say(WORK_TEXT.posterFailed);
      return;
    }
    const file = new File([blob], `affiche-${workSlug(words.name)}.jpg`, {type: "image/jpeg"});
    if (navigator.canShare?.({files: [file]})) {
      try {
        await navigator.share({files: [file], title: words.title || words.name});
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    if (!posterSheet) return;
    dropPoster();
    studio?.hide();
    posterUrl = URL.createObjectURL(blob);
    const picture = posterSheet.querySelector("img");
    const save = posterSheet.querySelector("a");
    if (picture) picture.src = posterUrl;
    if (save) {
      save.href = posterUrl;
      save.download = file.name;
    }
    // Le lien d’un tableau de prénom n’a rien à faire sous l’affiche d’une œuvre.
    for (const button of posterSheet.querySelectorAll("button")) button.hidden = true;
    posterSheet.hidden = false;
    say(WORK_TEXT.posterReady);
    home.dataset.prenomAffiche = "oeuvre";
    posterSheet.scrollIntoView?.({block: "nearest", behavior: "smooth"});
  });
  // Le film de l’œuvre : le même que celui d’un tableau de prénom (son cadre, sa plaque, sa musique, son
  // invitation), mais rien ne s’y peint — la salle s’éteint, puis l’applique se rallume sur l’œuvre.
  if (filmButton && film) {
    filmButton.hidden = false;
    filmButton.addEventListener("click", async () => {
      if (!work) return;
      // Le son s’ouvre dans le geste du toucher, avant toute attente.
      sound();
      if (!signed()) return;
      dropPoster();
      try {
        const {filmStudio, FILM_TEXT} = await film();
        const told = {[FILM_TEXT.filming]: WORK_TEXT.filming, [FILM_TEXT.ready]: WORK_TEXT.filmReady};
        studio ||= filmStudio({
          home,
          button: filmButton,
          sheet: $("film-sheet"),
          screen: $("film-screen"),
          share: $("film-share"),
          save: $("film-save"),
          say: text => say(told[text] || text),
          failed: WORK_TEXT.filmFailed,
          calm,
          audio: sound,
          makeCanvas,
          createPainting: (ctx, name, options) => workPainter(work.image, work.size)(ctx, name, options),
          current: () => work?.words?.name || "",
          describe: name => ({
            ratio: workRatio(work.size.width, work.size.height),
            // (Le voile de la dernière image est plus dense : sous un cadre en largeur, le nom de l’artiste
            // se trouve juste au-dessus de l’invitation.)
            texts: {kicker: WORK_TEXT.kicker, plate: work.words.title || name, foot: WORK_TEXT.filmFoot, lead: WORK_TEXT.filmLead, address: address(), veil: 0.9},
            file: "film-" + workSlug(name),
            title: work.words.title || name,
            message: WORK_TEXT.kicker + "\u00a0: " + address()
          })
        });
        await studio.record();
      } catch {
        say(WORK_TEXT.filmFailed);
      }
    });
  }
  // « La voir dans le musée » : l’image passe à la visite par la mémoire de la page, avec sa signature si elle
  // est écrite. La visite l’accroche dans le premier cadre libre de la Rotonde.
  visit?.addEventListener("click", () => {
    if (!work) return;
    const words = workWords(titleField?.value, nameField?.value);
    globalThis.__TUM_OEUVRE = {url: work.url, title: words.error ? "" : words.title, name: words.error ? "" : words.name};
    // L’adresse de l’image appartient désormais à la visite, qui la libère une fois l’image lue.
    work = null;
  }, true);
  $("oeuvre-back")?.addEventListener("click", close);
  return {open, redraw, close, get busy() { return Boolean(work); }};
}

function defaultLoad(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}
