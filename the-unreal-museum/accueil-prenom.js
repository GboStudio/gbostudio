/**
 * Accueil — le tableau de prénom, en deux dimensions.
 *
 * La page légère du musée : sans charger la visite, le visiteur voit un tableau accroché dans son cadre doré.
 * Un lien reçu (`#tableau=Léa`) montre celui d’un ami en une seconde ; un champ peint le sien. Le même prénom
 * donne le même tableau chez tout le monde : rien n’est enregistré, rien n’est envoyé, le mot voyage dans le
 * lien, après « # ». De là, un lien mène devant le tableau accroché dans la Rotonde.
 * Aucun appel réseau, aucun stockage, aucun HTML construit à partir du texte du visiteur.
 */
import {PAINTING_NAME_MAX, PAINTING_PORTRAIT, createPainting, paintingCard, paintingKey, paintingPair, paintingPlan, paintingStars} from "./rotonde-peintre.mjs?v=20261229reel25";
import {ofName} from "./rotonde-mots.mjs?v=20261229reel25";
import {giverFromHash, inAppBrowser, nameFileSlug, nameLink, nameVisitLink, ownBrowser, paintableName, parseNameLink, printedNameAddress} from "./rotonde-tableau.mjs?v=20261229reel25";
import {POSTER_SIZE, WALL_EDGE, drawBefore, drawBehind, drawNamePoster, hangLayout, posterLayout} from "./rotonde-cimaise.mjs?v=20261229reel25";

/** Le tableau montré tant qu’aucun prénom n’est écrit. */
export const EXAMPLE_NAME = "Aurore";
/** Durée de la peinture sous les yeux du visiteur (s) ; un lien reçu se peint plus vite. */
const PAINT_SECONDS = 2.8;
const GUEST_SECONDS = 1.1;
/** Revoir la peinture, en touchant le tableau : un peu plus lentement, pour qui veut la filmer. */
const REPLAY_SECONDS = 4.2;

const TEXT = {
  title: ["Quel tableau porte ", "votre prénom\u00a0?"],
  // « de Léa », « d’Inès » : l’apostrophe ne reste jamais seule en bout de ligne, elle passe avec le prénom.
  titleOf: name => (ofName(name).startsWith("d’") ? ["Voici le tableau ", ofName(name) + "."] : ["Voici le tableau de ", name + "."]),
  intro: "Écrivez un prénom\u00a0: le musée le peint sous vos yeux.",
  example: name => `Exemple accroché\u00a0: «\u00a0${name}\u00a0». Écrivez un prénom, le vôtre ou celui d’un proche.`,
  painting: name => `Le musée peint le tableau ${ofName(name)}…`,
  // Une ligne, pas trois : sur un petit écran, le tableau et ses boutons tiennent ensemble.
  mine: "Envoyez-le, ou peignez celui d’un proche.",
  // Un tableau offert : le lien dit de la part de qui.
  gift: from => `De la part de ${from}. Et le vôtre\u00a0?`,
  guest: "Chaque prénom a le sien\u00a0: écrivez le vôtre.",
  // Deux prénoms réunis : le même tableau pour les deux, dans un sens comme dans l’autre.
  duo: "Deux prénoms, deux astres\u00a0: envoyez-lui le lien.",
  duoGuest: "Deux prénoms, deux astres. Écrivez les vôtres.",
  refused: "Ce mot ne peut pas être peint ici.",
  empty: "Écrivez un prénom.",
  shareText: name => (isDuo(name)
    ? `Regarde notre tableau, ${name}, peint par The Unreal Museum : deux prénoms, deux astres${paintingStars(name) ? ", et nos prénoms écrits dans les étoiles" : ""}.`
    // Le message dit ce que le musée a peint : de quoi répondre « moi, j’ai une comète ».
    : `Regarde le tableau du prénom ${name}, peint par The Unreal Museum : ${paintingCard(paintingPlan(name)).scene}${paintingStars(name) ? ", et le prénom écrit dans les étoiles" : ""}. Et le tien ?`),
  // Ce que les étoiles écrivent : la fiche le dit, pour qu’on le cherche.
  stars: name => `Ses étoiles écrivent ${name}. `,
  copied: "Lien copié\u00a0: il montre ce tableau, et invite à peindre le sien.",
  copiedShort: "Lien copié",
  // Dans une application (TikTok, Instagram…), une vidéo ne se garde pas : où se fait le film.
  elsewhere: browser => `Pour le film de votre tableau, ouvrez cette page dans ${browser || "votre navigateur"}.`,
  copyFailed: "La copie a échoué. Le lien est dans la barre d’adresse.",
  posterKicker: "Tableau de prénom",
  posterKickerDuo: "Tableau à deux prénoms",
  posterFoot: "et le tien ?",
  posterFootDuo: "et le vôtre ?",
  // Le geste pour la garder est écrit sous l’affiche.
  posterReady: "Votre affiche est prête.",
  posterFailed: "L’affiche n’a pas pu être préparée.",
  // Le film : huit secondes en hauteur, le tableau qui naît, prêt à poster. Il finit sur l’invitation, en grand.
  filmFailed: "Le film n’a pas pu être préparé sur ce navigateur. L’affiche, elle, fonctionne partout.",
  workFailed: "L’essai de votre image n’a pas pu s’ouvrir. Dans le musée, « Mon image » fonctionne toujours.",
  // Dès la première image, deux lignes disent ce qu’on regarde : « LE MUSÉE PEINT » · « Guillaume ».
  filmKicker: "Le musée peint",
  filmFoot: "Et le tien\u00a0?",
  filmFootDuo: "Et le vôtre\u00a0?",
  filmLead: "Écris ton prénom sur",
  filmLeadDuo: "Écrivez vos prénoms sur",
  pageTitle: name => `Le tableau ${ofName(name)} — The Unreal Museum`,
  canvasLabel: name => `Le tableau du prénom ${name}, accroché dans son cadre doré`
};

/** Vrai si ce qui est écrit réunit deux prénoms (« Léa & Tom ») : leur tableau porte deux astres. */
function isDuo(name) {
  return paintingPair(paintingKey(name));
}

const root = document.querySelector("[data-prenom]");
if (root) start(root);

function start(home) {
  const $ = name => home.querySelector(`[data-prenom-${name}]`);
  const canvas = $("canvas");
  const form = $("form");
  const input = $("input");
  const status = $("status");
  const title = $("title");
  const actions = $("actions");
  const visit = $("visit");
  const sheetOf = $("fiche");
  const sheet = $("affiche");
  const duoHint = $("duo");
  /** « De la part de… » : celui qui envoie peut signer son cadeau ; le lien le porte, rien n’est gardé. */
  const giver = $("de");
  const linkOf = name => nameLink(name, location.href, giver?.value || "");
  let gift = "";
  const elsewhere = $("ailleurs");
  const hostApp = inAppBrowser(navigator.userAgent);
  if (!canvas || !form || !input) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const makeCanvas = (w, h) => {
    const layer = document.createElement("canvas");
    layer.width = w;
    layer.height = h;
    return layer;
  };
  input.maxLength = PAINTING_NAME_MAX;

  /* ---------- La toile : mur, cadre, applique, plaque ---------- */
  let layout = null;
  let behind = null;
  let before = null;
  let work = null;
  let shown = "";
  /** La toile prend la taille de son bloc, à la finesse de l’écran (deux points par point au plus). */
  function fitCanvas() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(240, Math.round((box.width || 320) * ratio));
    const height = Math.round(width * 1.24);
    if (canvas.width === width && canvas.height === height && layout) return false;
    canvas.width = width;
    canvas.height = height;
    layout = hangLayout(width, height, {ratio: PAINTING_PORTRAIT.w / PAINTING_PORTRAIT.h, span: 0.76, centre: 0.492});
    behind = makeCanvas(width, height);
    before = makeCanvas(width, height);
    drawBefore(before.getContext("2d"), layout);
    return true;
  }
  function dress(plate) {
    drawBehind(behind.getContext("2d"), layout, {plate, edge: WALL_EDGE});
  }
  function compose() {
    ctx.drawImage(behind, 0, 0);
    if (work) ctx.drawImage(work.sheet, layout.opening.x, layout.opening.y, layout.opening.w, layout.opening.h);
    ctx.drawImage(before, 0, 0);
  }

  /* ---------- Peindre ---------- */
  let frame = 0;
  /** Peint le tableau de `name`. `seconds` : durée de la peinture sous les yeux (0 : tout de suite). */
  function paint(name, seconds, then) {
    cancelAnimationFrame(frame);
    fitCanvas();
    const width = Math.round(layout.opening.w);
    const height = Math.round(layout.opening.h);
    const paper = makeCanvas(width, height);
    const painting = createPainting(paper.getContext("2d"), name, {width, height, makeCanvas, signature: name});
    work = {sheet: paper, painting, name};
    shown = name;
    dress(name);
    canvas.setAttribute("aria-label", TEXT.canvasLabel(name));
    if (!(seconds > 0) || reducedMotion) {
      painting.step();
      compose();
      then?.();
      return;
    }
    const started = performance.now();
    const turn = now => {
      painting.stepTo(Math.min(1, (now - started) / (seconds * 1000)));
      compose();
      if (painting.finished) then?.();
      else frame = requestAnimationFrame(turn);
    };
    frame = requestAnimationFrame(turn);
  }

  /* ---------- Les mots autour du tableau ---------- */
  const heading = ([lead, strong]) => {
    if (!title) return;
    const em = document.createElement("em");
    em.textContent = strong;
    title.replaceChildren(document.createTextNode(lead), em);
  };
  const say = text => {
    if (status) status.textContent = text;
  };
  /** Le prénom entre dans l’adresse de la page, son titre et les liens : ce qu’on partage suit le tableau. */
  function settle(name, guest) {
    // L’adresse de cette page suit le tableau (même page, autre prénom après « # »).
    const hash = new URL(nameLink(name, location.href)).hash;
    try {
      history.replaceState(history.state, "", hash || location.pathname + location.search);
    } catch {
      /* Adresse non modifiable (aperçu local) : le lien de partage reste juste. */
    }
    document.title = TEXT.pageTitle(name);
    heading(TEXT.titleOf(name));
    say(guest && gift ? TEXT.gift(gift) : isDuo(name) ? (guest ? TEXT.duoGuest : TEXT.duo) : guest ? TEXT.guest : TEXT.mine);
    // La fiche du tableau : ce que le musée a peint, sa palette, sa main, et sa rareté.
    if (sheetOf) {
      const card = paintingCard(paintingPlan(name));
      const rarity = document.createElement("small");
      rarity.textContent = (paintingStars(name) ? TEXT.stars(name) : "") + card.rarity;
      sheetOf.replaceChildren(card.scene[0].toUpperCase() + card.scene.slice(1) + " · " + card.manner, rarity);
      sheetOf.hidden = false;
    }
    // « Envoyer ce tableau » et « Faire l’affiche » viennent après avoir peint ; l’invité a d’abord le champ.
    if (actions) actions.hidden = guest;
    if (giver) giver.hidden = guest;
    if (elsewhere) elsewhere.hidden = guest || !hostApp;
    if (duoHint) duoHint.hidden = guest || isDuo(name);
    if (visit) visit.setAttribute("href", nameVisitLink(name, location.href, !guest));
    // La visite saura que ce tableau est celui du visiteur, pas celui d’un ami (tant que la page n’est pas rechargée).
    window.__TUM_PRENOM_AUTEUR = guest ? "" : name;
    home.dataset.prenom = name;
    home.dataset.prenomEtat = "peint";
    hideSheet();
    hideFilm();
  }
  /** Le dernier tableau montré : l’essai d’une œuvre le rend en partant. */
  let last = null;
  function show(name, {guest = false, seconds = PAINT_SECONDS} = {}) {
    last = {name, guest};
    home.dataset.prenomEtat = "en cours";
    // La fiche du tableau d’avant s’efface : celle-ci vient avec le tableau fini.
    if (sheetOf) sheetOf.hidden = true;
    say(TEXT.painting(name));
    paint(name, seconds, () => settle(name, guest));
  }

  /** L’atelier de l’artiste (l’essai d’une œuvre), une fois chargé. */
  let workshop = null;
  // Toucher le tableau le fait repeindre sous les yeux : rien d’autre ne change.
  let busy = false;
  canvas.addEventListener("click", () => {
    if (busy || !shown || home.dataset.prenomEtat === "en cours" || workshop?.busy || reducedMotion) return;
    busy = true;
    home.dataset.prenomRevoir = "en cours";
    paint(shown, REPLAY_SECONDS, () => {
      busy = false;
      home.dataset.prenomRevoir = "fait";
    });
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = paintableName(input.value);
    if (!name) {
      say(input.value.trim() ? TEXT.refused : TEXT.empty);
      return;
    }
    input.blur();
    show(name);
    canvas.scrollIntoView({block: "center", behavior: reducedMotion ? "auto" : "smooth"});
  });

  /* ---------- Envoyer, afficher ---------- */
  /** Copie le lien ; le bouton touché le confirme lui-même. */
  async function copyLink(link, button = null) {
    try {
      await navigator.clipboard.writeText(link);
      say(TEXT.copied);
      if (button && !button.dataset.mot) {
        button.dataset.mot = button.textContent;
        button.textContent = TEXT.copiedShort;
        setTimeout(() => {
          button.textContent = button.dataset.mot;
          delete button.dataset.mot;
        }, 2200);
      }
    } catch {
      say(TEXT.copyFailed);
    }
  }
  $("share")?.addEventListener("click", async () => {
    if (!shown) return;
    const link = linkOf(shown);
    if (navigator.share) {
      try {
        await navigator.share({title: TEXT.pageTitle(shown), text: TEXT.shareText(shown), url: link});
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    copyLink(link);
  });
  let posterUrl = "";
  function hideSheet() {
    if (!sheet) return;
    sheet.hidden = true;
    if (posterUrl) URL.revokeObjectURL(posterUrl);
    posterUrl = "";
  }
  $("poster")?.addEventListener("click", async () => {
    if (!shown || !sheet) return;
    const name = shown;
    // L’affiche se peint à sa propre taille : un tableau net, pas une image agrandie.
    const poster = makeCanvas(POSTER_SIZE.width, POSTER_SIZE.height);
    const pose = posterLayout(poster.width, poster.height, {width: PAINTING_PORTRAIT.w, height: PAINTING_PORTRAIT.h});
    const paper = makeCanvas(Math.round(pose.opening.w), Math.round(pose.opening.h));
    createPainting(paper.getContext("2d"), name, {width: paper.width, height: paper.height, makeCanvas, signature: name}).step();
    drawNamePoster(poster.getContext("2d"), poster.width, poster.height, {painting: paper, name, kicker: isDuo(name) ? TEXT.posterKickerDuo : TEXT.posterKicker, address: printedNameAddress(location.href), foot: isDuo(name) ? TEXT.posterFootDuo : TEXT.posterFoot});
    // Le code à scanner ramène à ce tableau (chargé au toucher : la page reste légère).
    try {
      (await qr()).stampPosterQr(poster.getContext("2d"), poster.width, poster.height, linkOf(name), nameLink(name, location.href));
    } catch {
      /* Sans le code, l’affiche reste entière. */
    }
    const blob = await new Promise(resolve => poster.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      say(TEXT.posterFailed);
      return;
    }
    const file = new File([blob], "tableau-" + nameFileSlug(name) + ".jpg", {type: "image/jpeg"});
    if (navigator.canShare?.({files: [file]})) {
      try {
        await navigator.share({files: [file], title: TEXT.pageTitle(name), text: TEXT.shareText(name) + " " + linkOf(name)});
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    // Sans partage de fichier : l’image s’affiche, avec un lien pour la garder.
    hideSheet();
    posterUrl = URL.createObjectURL(blob);
    const image = sheet.querySelector("img");
    const save = sheet.querySelector("a");
    if (image) image.src = posterUrl;
    if (save) {
      save.href = posterUrl;
      save.download = file.name;
    }
    sheet.hidden = false;
    say(TEXT.posterReady);
    home.dataset.prenomAffiche = name;
    sheet.scrollIntoView({block: "nearest", behavior: reducedMotion ? "auto" : "smooth"});
  });
  for (const button of [$("copy"), $("ailleurs-copy")]) {
    button?.addEventListener("click", () => {
      if (shown) copyLink(linkOf(shown), button);
    });
  }
  if (elsewhere && hostApp) {
    const word = $("ailleurs-mot");
    if (word) word.textContent = TEXT.elsewhere(ownBrowser(navigator.userAgent));
  }

  /* ---------- Filmer : le tableau se peint sous l’objectif ---------- */
  // La page dessine le film image par image et le navigateur l’enregistre : rien ne part sur le réseau.
  // Le bouton n’apparaît que là où le navigateur sait enregistrer une toile et garder le fichier : dans le
  // navigateur interne d’une application (TikTok, Instagram…), une vidéo ne se garde pas — l’affiche y reste le
  // second geste, et la peinture se rejoue en plein écran pour qui filme son écran. Tout l’atelier du film (la
  // prise, l’écran, le son, le partage) vit dans un module chargé au premier toucher : la page reste légère.
  const filmButton = $("film");
  const posterButton = $("poster");
  const replayButton = $("film-replay");
  const canFilm = !hostApp && typeof window.MediaRecorder === "function" && typeof HTMLCanvasElement.prototype.captureStream === "function";
  const qr = () => import("./rotonde-qr.mjs?v=20261229reel25");
  const filmModule = () => import("./accueil-film.mjs?v=20261229reel25");
  let studio = null;
  let sound = null;
  /** Le son de la page s’ouvre au toucher : un navigateur ne le permet pas avant. */
  function openSound() {
    try {
      sound ||= new (window.AudioContext || window.webkitAudioContext)();
      sound.resume?.()?.catch?.(() => {});
    } catch {
      sound = null;
    }
    return sound;
  }
  async function filmStudioOf() {
    if (studio) return studio;
    const {filmStudio} = await filmModule();
    studio = filmStudio({
      home,
      button: filmButton,
      sheet: $("film-sheet"),
      screen: $("film-screen"),
      share: $("film-share"),
      save: $("film-save"),
      say,
      failed: TEXT.filmFailed,
      onFail: withoutFilm,
      calm: reducedMotion,
      audio: () => sound,
      makeCanvas,
      createPainting,
      current: () => shown,
      // Ce qui dépend du prénom : les textes du film, le nom du fichier, le message du partage.
      describe: name => ({
        ratio: PAINTING_PORTRAIT.w / PAINTING_PORTRAIT.h,
        texts: {
          kicker: TEXT.filmKicker,
          foot: isDuo(name) ? TEXT.filmFootDuo : TEXT.filmFoot,
          lead: isDuo(name) ? TEXT.filmLeadDuo : TEXT.filmLead,
          address: printedNameAddress(location.href)
        },
        file: "tableau-" + nameFileSlug(name),
        title: TEXT.pageTitle(name),
        message: TEXT.shareText(name) + " " + linkOf(name)
      })
    });
    return studio;
  }
  function hideFilm() {
    studio?.hide();
  }
  /** Sans film : l’affiche revient sous le tableau, et la peinture se rejoue en plein écran depuis son volet. */
  function withoutFilm() {
    if (filmButton) filmButton.hidden = true;
    if (posterButton && actions) actions.append(posterButton);
    if (replayButton) replayButton.hidden = false;
  }
  if (filmButton && $("film-sheet") && $("film-screen") && canFilm) {
    filmButton.hidden = false;
    // Deux gestes sous le tableau : l’envoyer, le filmer. L’affiche attend dans le volet du film.
    if (posterButton) $("film-row")?.append(posterButton);
    filmButton.addEventListener("click", async () => {
      if (!shown) return;
      openSound();
      hideSheet();
      try {
        (await filmStudioOf()).record();
      } catch {
        say(TEXT.filmFailed);
        withoutFilm();
      }
    });
  } else withoutFilm();
  replayButton?.addEventListener("click", async () => {
    if (!shown) return;
    openSound();
    try {
      (await filmStudioOf()).watch();
    } catch {
      say(TEXT.filmFailed);
    }
  });

  /* ---------- L’artiste : essayer son image, sans charger la visite ---------- */
  // Tout l’atelier (le cadre à la forme de l’image, la signature, l’affiche, le passage à la visite) vit dans un
  // module chargé au premier toucher. L’image reste dans la mémoire de la page : rien n’est envoyé ni gardé.
  const workFile = $("oeuvre-file");
  $("oeuvre")?.addEventListener("click", () => workFile?.click());
  workFile?.addEventListener("change", async () => {
    const file = workFile.files?.[0];
    workFile.value = "";
    if (!file) return;
    try {
      workshop ||= (await import("./accueil-oeuvre.mjs?v=20261229reel25")).workStudio({
        home,
        canvas,
        say,
        heading,
        makeCanvas,
        address: () => printedNameAddress(location.href).replace(/\/tableau$/, ""),
        qr,
        link: () => location.origin + location.pathname.replace(/index\.html$/, ""),
        film: canFilm ? filmModule : null,
        sound: openSound,
        calm: reducedMotion,
        pause() {
          cancelAnimationFrame(frame);
          hideSheet();
          hideFilm();
        },
        // Le tableau de prénom revient tel qu’il était, d’un coup.
        resume: () => (last ? show(last.name, {guest: last.guest, seconds: 0}) : open())
      });
      await workshop.open(file);
    } catch {
      say(TEXT.workFailed);
    }
  });

  /* ---------- La planche de famille : six prénoms, une image, un lien (chargée au toucher) ---------- */
  let family = null;
  const familyOf = async () => (family ||= (await import("./accueil-famille.mjs?v=20261229reel25")).familyStudio({home, slot: $("famille"), say, makeCanvas, pause() {
    hideSheet();
    hideFilm();
  }}));
  $("famille-open")?.addEventListener("click", async () => (await familyOf()).open());

  /* ---------- Départ : le tableau d’un ami, ou un exemple ---------- */
  const fromLink = () => parseNameLink(location.search, location.hash);
  function open() {
    const guest = fromLink();
    if (guest) {
      gift = giverFromHash(location.hash);
      show(guest, {guest: true, seconds: GUEST_SECONDS});
      return;
    }
    heading(TEXT.title);
    if (actions) actions.hidden = true;
    home.dataset.prenomEtat = "exemple";
    paint(EXAMPLE_NAME, PAINT_SECONDS, () => say(TEXT.example(EXAMPLE_NAME)));
    say(TEXT.intro);
  }
  // Venu par le lien d’une planche : elle se repeint sous l’exemple.
  if (/^#famille=/i.test(location.hash)) familyOf().then(studio => studio.arrive(location.hash)).catch(() => {});
  window.addEventListener("hashchange", () => {
    const next = fromLink();
    if (next && next !== shown) {
      gift = giverFromHash(location.hash);
      show(next, {guest: true, seconds: GUEST_SECONDS});
    }
  });
  let resizing = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      // La toile change de taille (rotation du téléphone) : on la refait, le tableau revient d’un coup.
      const name = shown;
      if (workshop?.busy) workshop.redraw();
      else if (fitCanvas() && name) paint(name, 0);
    }, 220);
  });
  // Les caractères du musée d’abord, pour la plaque gravée ; sans eux, la page s’affiche quand même.
  const fonts = document.fonts?.load ? Promise.race([document.fonts.load('600 20px "Cormorant Garamond"'), new Promise(resolve => setTimeout(resolve, 600))]) : Promise.resolve();
  fonts.then(open, open);
}
