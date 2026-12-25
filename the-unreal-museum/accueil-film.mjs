/**
 * Le film d’un tableau de prénom : sept secondes en hauteur, le tableau qui naît sous l’objectif, prêt à poster.
 *
 * Ce module n’est chargé que lorsque le visiteur touche « Filmer la peinture » : la page du tableau reste légère.
 * Tout se dessine dans la page et le navigateur enregistre sa propre toile : rien ne part sur le réseau, rien
 * n’est gardé. La page fournit le peintre (`createPainting`), ses toiles (`makeCanvas`) et ses éléments.
 */
import {drawBefore, drawBehind, drawPosterTexts, posterLayout} from "./rotonde-cimaise.mjs?v=20261225reel8b";

/** Le film : la toile apprêtée (`lead`), le tableau qui naît (`paint`), puis le tableau fini qu’on laisse voir (`hold`). */
export const FILM = {width: 720, height: 1280, fps: 30, lead: 0.6, paint: 4.4, hold: 2.2, bits: 5000000};

/** Durée du film, en secondes. */
export const filmSeconds = (film = FILM) => film.lead + film.paint + film.hold;

/** Où en est la peinture (de 0 à 1) à l’instant `seconds` du film : rien, puis le geste, puis le tableau fini. */
export function filmPart(seconds, film = FILM) {
  const t = Number(seconds) || 0;
  if (t <= film.lead) return 0;
  return Math.min(1, (t - film.lead) / film.paint);
}

/**
 * Le format de film que ce navigateur sait enregistrer depuis une toile : le MP4 d’abord (il se poste partout),
 * sinon le WebM. Chaîne vide s’il n’en sait aucun.
 */
export const FILM_TYPES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
export function pickFilmType(Recorder) {
  if (typeof Recorder !== "function" || typeof Recorder.isTypeSupported !== "function") return "";
  return FILM_TYPES.find(type => Recorder.isTypeSupported(type)) || "";
}

/**
 * Les deux calques fixes du film, dessinés une fois : derrière la toile (le mur, la plaque, les textes de
 * l’affiche) et devant elle (la lumière de l’applique, le cadre). Rend aussi la place de la toile
 * (`layout.opening`), pour peindre le tableau à sa taille.
 */
export function filmLayers(width, height, makeCanvas, {ratio = 3 / 4, name = "", ...texts} = {}) {
  const layout = posterLayout(width, height, {width: ratio, height: 1});
  const behind = makeCanvas(width, height);
  const back = behind.getContext("2d");
  drawBehind(back, layout, {plate: name});
  drawPosterTexts(back, width, height, layout, {name, ...texts});
  const before = makeCanvas(width, height);
  drawBefore(before.getContext("2d"), layout);
  return {layout, behind, before};
}

/** Une image du film : le calque de fond, la toile où elle en est, puis le calque de devant. */
export function drawFilmFrame(ctx, layers, painting) {
  const {layout, behind, before} = layers;
  ctx.drawImage(behind, 0, 0);
  if (painting) ctx.drawImage(painting, layout.opening.x, layout.opening.y, layout.opening.w, layout.opening.h);
  ctx.drawImage(before, 0, 0);
}

/**
 * Filme la naissance d’un tableau. `onStage(canvas)` reçoit la toile filmée, pour la montrer pendant la prise.
 * Rend `{blob, type, extension}` ; lève une erreur si le navigateur ne sait pas enregistrer.
 */
export async function recordFilm({name, texts = {}, ratio = 3 / 4, makeCanvas, createPainting, onStage, film = FILM, Recorder = globalThis.MediaRecorder, frame = globalThis.requestAnimationFrame, clock = () => performance.now()}) {
  const mime = pickFilmType(Recorder);
  if (!mime) throw new Error("film");
  const stage = makeCanvas(film.width, film.height);
  if (typeof stage.captureStream !== "function") throw new Error("film");
  const pen = stage.getContext("2d");
  const layers = filmLayers(film.width, film.height, makeCanvas, {ratio, name, ...texts});
  const paper = makeCanvas(Math.round(layers.layout.opening.w), Math.round(layers.layout.opening.h));
  const painting = createPainting(paper.getContext("2d"), name, {width: paper.width, height: paper.height, makeCanvas, signature: name, live: true});
  drawFilmFrame(pen, layers, paper);
  onStage?.(stage);
  const stream = stage.captureStream(film.fps);
  const recorder = new Recorder(stream, {mimeType: mime, videoBitsPerSecond: film.bits});
  const chunks = [];
  recorder.addEventListener("dataavailable", event => {
    if (event.data?.size) chunks.push(event.data);
  });
  const stopped = new Promise((resolve, reject) => {
    recorder.addEventListener("stop", resolve, {once: true});
    recorder.addEventListener("error", () => reject(new Error("film")), {once: true});
  });
  recorder.start();
  const total = filmSeconds(film);
  const from = clock();
  try {
    await new Promise(resolve => {
      const tick = () => {
        const seconds = (clock() - from) / 1000;
        painting.stepTo(filmPart(seconds, film));
        drawFilmFrame(pen, layers, paper);
        if (seconds >= total) resolve();
        else frame(tick);
      };
      frame(tick);
    });
    recorder.stop();
    await stopped;
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
  const type = mime.split(";")[0];
  const blob = new Blob(chunks, {type});
  if (!blob.size) throw new Error("film");
  return {blob, type, extension: type === "video/mp4" ? "mp4" : "webm"};
}

/** Ce que dit la page pendant et après la prise. */
export const FILM_TEXT = {
  filming: "Le musée filme votre tableau\u00a0: sept secondes, ne quittez pas la page.",
  ready: "Votre film est prêt\u00a0: sept secondes, en hauteur, à poster tel quel. Rien n’a quitté votre appareil.",
  label: "Le film de votre tableau qui se peint"
};

/**
 * L’atelier du film d’une page : il filme le tableau affiché, montre la prise pendant qu’elle se fait, puis la
 * vidéo, avec de quoi l’enregistrer ou la partager. `current()` rend le prénom affiché ; `describe(name)` ce qui
 * en dépend (`ratio`, `texts`, `file`, `title`, `message`). Rend `{record, hide}`.
 */
export function filmStudio({home, button, sheet, screen, share, save, say, failed, calm = false, makeCanvas, createPainting, current, describe, record = recordFilm}) {
  let url = "";
  let file = null;
  let busy = false;
  let told = null;
  function hide() {
    sheet.hidden = true;
    screen.replaceChildren();
    if (url) URL.revokeObjectURL(url);
    url = "";
    file = null;
  }
  share?.addEventListener("click", async () => {
    if (!file || !told) return;
    try {
      await navigator.share({files: [file], title: told.title, text: told.message});
    } catch {
      /* Partage refermé ou refusé : la vidéo reste à l’écran, avec son lien pour l’enregistrer. */
    }
  });
  async function run() {
    const name = current();
    if (!name || busy) return;
    busy = true;
    button.disabled = true;
    hide();
    try {
      const about = describe(name);
      const film = await record({
        name,
        ratio: about.ratio,
        texts: about.texts,
        makeCanvas,
        createPainting,
        // On regarde le film se faire : la toile filmée est à l’écran.
        onStage: stage => {
          screen.replaceChildren(stage);
          if (share) share.hidden = true;
          if (save) save.hidden = true;
          sheet.hidden = false;
          sheet.scrollIntoView({block: "nearest", behavior: calm ? "auto" : "smooth"});
          say(FILM_TEXT.filming);
        }
      });
      // Un autre prénom a été peint entre-temps : ce film n’est plus celui du tableau affiché.
      if (current() !== name) throw new Error("autre prénom");
      file = new File([film.blob], about.file + "." + film.extension, {type: film.type});
      url = URL.createObjectURL(film.blob);
      told = about;
      const video = screen.ownerDocument.createElement("video");
      video.src = url;
      video.muted = true;
      video.loop = true;
      video.controls = true;
      video.playsInline = true;
      video.setAttribute("aria-label", FILM_TEXT.label);
      screen.replaceChildren(video);
      video.play().catch(() => {});
      if (save) {
        save.href = url;
        save.download = file.name;
        save.hidden = false;
      }
      if (share) share.hidden = !navigator.canShare?.({files: [file]});
      home.dataset.prenomFilm = name;
      say(FILM_TEXT.ready);
    } catch (error) {
      hide();
      if (error?.message !== "autre prénom") say(failed);
    }
    busy = false;
    button.disabled = false;
  }
  return {record: run, hide};
}
