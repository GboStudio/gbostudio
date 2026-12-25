/**
 * Le film d’un tableau de prénom : huit secondes en hauteur, prêtes à poster.
 *
 * Il s’ouvre sur le tableau fini (c’est l’image que montre une vignette), la toile se vide, le tableau renaît
 * touche après touche pendant que l’objectif s’avance, ses étoiles s’allument et écrivent le prénom, puis
 * l’invitation s’affiche en grand au milieu de l’image — au-dessus du bas de l’écran, où les applications posent
 * leur légende. La page fabrique aussi sa musique : une nappe, la brosse, un carillon.
 *
 * Ce module n’est chargé que lorsque le visiteur touche « Filmer la peinture » : la page du tableau reste légère.
 * Tout se dessine dans la page et le navigateur enregistre sa propre toile : rien ne part sur le réseau, rien
 * n’est gardé. La page fournit le peintre (`createPainting`), ses toiles (`makeCanvas`) et ses éléments.
 */
import {drawBefore, drawBehind, drawPosterTexts, fitText, hangLayout} from "./rotonde-cimaise.mjs?v=20261225reel17";

/**
 * Le film, en secondes : le tableau fini (`cover`), la toile qui se vide (`wipe`), le tableau qui naît (`paint`),
 * ses étoiles qui s’allument (`hold`), l’invitation (`end`). `zoom` : de combien l’objectif s’avance.
 */
export const FILM = {width: 720, height: 1280, fps: 30, cover: 0.5, wipe: 0.4, paint: 4.1, hold: 1, end: 2, zoom: 0.1, bits: 5000000};

/** Durée du film, en secondes. */
export const filmSeconds = (film = FILM) => film.cover + film.wipe + film.paint + film.hold + film.end;

const clamp = value => Math.max(0, Math.min(1, value));
const ease = k => k * k * (3 - 2 * k);

/**
 * Ce que montre le film à l’instant `seconds` : `cover`, l’opacité du tableau fini posé sur la toile (entier,
 * puis il s’efface) ; `part`, où en est la peinture ; `stars`, où en est l’allumage des étoiles ; `end`,
 * l’opacité de l’invitation ; `zoom`, l’avancée de l’objectif (elle s’arrête quand l’invitation paraît).
 */
export function filmScene(seconds, film = FILM) {
  const t = Math.max(0, Number(seconds) || 0);
  const wipeAt = film.cover;
  const paintAt = wipeAt + film.wipe;
  const holdAt = paintAt + film.paint;
  const endAt = holdAt + film.hold;
  return {
    cover: 1 - clamp((t - wipeAt) / film.wipe),
    part: clamp((t - paintAt) / film.paint),
    stars: clamp((t - holdAt) / (film.hold * 0.8)),
    end: clamp((t - endAt) / 0.45),
    zoom: 1 + film.zoom * ease(clamp((t - wipeAt) / (endAt - wipeAt)))
  };
}

/**
 * Le format de film que ce navigateur sait enregistrer depuis une toile : le MP4 d’abord (il se poste partout),
 * sinon le WebM. Chaîne vide s’il n’en sait aucun.
 *
 * Avec le son (`sound`) : le MP4 en H.264 et AAC, le seul que lisent tous les téléphones et toutes les
 * applications. Un navigateur qui sait le MP4 mais pas l’AAC garde un film muet plutôt qu’un MP4 que
 * l’application refuserait ; celui qui ne sait que le WebM y met le son (Opus).
 */
export const FILM_TYPES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
export const FILM_SOUND_TYPES = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus"];
export function pickFilmType(Recorder, sound = false) {
  if (typeof Recorder !== "function" || typeof Recorder.isTypeSupported !== "function") return "";
  const known = type => Recorder.isTypeSupported(type);
  if (!sound) return FILM_TYPES.find(known) || "";
  if (known(FILM_SOUND_TYPES[0])) return FILM_SOUND_TYPES[0];
  return FILM_TYPES.slice(0, 2).some(known) ? "" : FILM_SOUND_TYPES.slice(1).find(known) || "";
}

/**
 * Les deux calques fixes du film, dessinés une fois : derrière la toile (le mur, la plaque, le prénom) et devant
 * elle (la lumière de l’applique, le cadre). Le cadre prend les quatre cinquièmes de la largeur — moins pour
 * une œuvre plus haute qu’un tableau de prénom, qui garde la hauteur de celui-ci. Le prénom commence sous les
 * 13 % du haut de l’image, là où une application pose ses onglets ; le haut du tableau — son ciel, où le prénom
 * s’écrit en étoiles — reste au-dessus de la légende. `plate` : ce que dit la plaque (le prénom, ou le titre
 * d’une œuvre). Rend aussi la place de la toile (`layout.opening`).
 */
export function filmLayers(width, height, makeCanvas, {ratio = 3 / 4, name = "", kicker = "", plate = name} = {}) {
  const layout = hangLayout(width, height, {ratio, span: Math.min(0.8, ratio * 16 / 15), centre: 0.56});
  const behind = makeCanvas(width, height);
  const back = behind.getContext("2d");
  drawBehind(back, layout, {plate});
  drawPosterTexts(back, width, height, layout, {name, kicker});
  const before = makeCanvas(width, height);
  drawBefore(before.getContext("2d"), layout);
  return {layout, behind, before};
}

/** Les étoiles du mot qui s’allument, de gauche à droite, comme on écrit : un éclat, puis l’étoile peinte reste. */
function drawSparks(ctx, sparks, progress, ox, oy, scale) {
  if (!sparks.length || progress <= 0 || progress >= 1) return;
  let left = Infinity;
  let right = -Infinity;
  for (const [x] of sparks) {
    left = Math.min(left, x);
    right = Math.max(right, x);
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, size] of sparks) {
    const phase = (progress * 1.35 - (x - left) / Math.max(1, right - left)) / 0.35;
    if (phase <= 0 || phase >= 1) continue;
    const flash = Math.sin(Math.PI * phase);
    const cx = ox + x * scale;
    const cy = oy + y * scale;
    const reach = Math.max(1.2, size * scale) * (2 + 5 * flash);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
    glow.addColorStop(0, `rgba(255,250,235,${0.9 * flash})`);
    glow.addColorStop(1, "rgba(255,250,235,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, reach, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,250,235,${0.7 * flash})`;
    ctx.lineWidth = Math.max(0.8, size * scale * 0.5);
    ctx.beginPath();
    ctx.moveTo(cx - reach * 1.5, cy);
    ctx.lineTo(cx + reach * 1.5, cy);
    ctx.moveTo(cx, cy - reach * 1.5);
    ctx.lineTo(cx, cy + reach * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Une image du film, avant l’avancée de l’objectif : le calque de fond, la toile où elle en est, le tableau fini
 * par-dessus tant qu’il n’est pas effacé (`cover`), les étoiles qui s’allument (`stars`), puis le calque de devant.
 */
export function drawFilmFrame(ctx, layers, painting, {done = null, cover = 0, sparks = [], stars = 0} = {}) {
  const {layout, behind, before} = layers;
  const {x, y, w, h} = layout.opening;
  ctx.drawImage(behind, 0, 0);
  if (painting) ctx.drawImage(painting, x, y, w, h);
  if (done && cover > 0) {
    ctx.globalAlpha = cover;
    ctx.drawImage(done, x, y, w, h);
    ctx.globalAlpha = 1;
  }
  if (painting) drawSparks(ctx, sparks, stars, x, y, w / painting.width);
  ctx.drawImage(before, 0, 0);
}

/**
 * L’invitation, en grand, au milieu de l’image : la question, puis où aller — le nom du musée, qu’on retient et
 * qu’on cherche, et l’adresse de la page, plus petite. Tout tient entre 38 et 60 % de la hauteur et dans les
 * trois quarts de la largeur : ni la légende d’une application (en bas), ni ses boutons (à droite) ne la couvrent.
 */
export function drawFilmEnd(ctx, width, height, {foot = "", lead = "", brand = "THE UNREAL MUSEUM", address = "", veil = 0.7, serif = '"Cormorant Garamond", Georgia, serif', sans = 'Inter, "Helvetica Neue", Arial, sans-serif'} = {}, alpha = 1) {
  if (!(alpha > 0)) return;
  const spaced = value => {
    try {
      ctx.letterSpacing = value;
    } catch {
      /* Interlettrage absent : l’invitation reste lisible. */
    }
  };
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = `rgba(7,9,14,${veil})`;
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  if (foot) {
    ctx.fillStyle = "#fbf6ec";
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = width * 0.03;
    fitText(ctx, foot, {weight: "italic 600", family: serif, size: width * 0.14, max: width * 0.72});
    ctx.fillText(foot, width / 2, height * 0.44);
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = "#e3c27a";
  ctx.fillRect(width / 2 - width * 0.07, height * 0.472, width * 0.14, Math.max(1, Math.round(width * 0.003)));
  if (lead) {
    ctx.fillStyle = "rgba(251,246,236,0.88)";
    fitText(ctx, lead, {weight: "500", family: sans, size: width * 0.036, max: width * 0.72});
    ctx.fillText(lead, width / 2, height * 0.512);
  }
  if (brand) {
    ctx.fillStyle = "#e3c27a";
    spaced(`${Math.round(width * 0.012)}px`);
    fitText(ctx, brand, {weight: "600", family: serif, size: width * 0.066, max: width * 0.72});
    ctx.fillText(brand, width / 2, height * 0.558);
    spaced("0px");
  }
  if (address) {
    ctx.fillStyle = "rgba(251,246,236,0.82)";
    fitText(ctx, address, {weight: "500", family: sans, size: width * 0.034, max: width * 0.72});
    ctx.fillText(address, width / 2, height * 0.594);
  }
  ctx.restore();
}

/**
 * Prépare le film d’un prénom : sa scène (`stage`), et `draw(seconds)` qui y dessine l’image de cet instant.
 * `calm` : l’appareil demande moins de mouvement — ni avancée, ni éclats, l’invitation paraît d’un coup.
 */
export function filmShow({name, texts = {}, ratio = 3 / 4, makeCanvas, createPainting, film = FILM, calm = false}) {
  const stage = makeCanvas(film.width, film.height);
  const pen = stage.getContext("2d");
  const layers = filmLayers(film.width, film.height, makeCanvas, {ratio, name, kicker: texts.kicker, plate: texts.plate});
  const {w, h} = layers.layout.opening;
  const size = {width: Math.round(w), height: Math.round(h)};
  // Le tableau fini, pour la couverture ; puis la toile où il renaît sous l’objectif.
  const done = makeCanvas(size.width, size.height);
  const whole = createPainting(done.getContext("2d"), name, {...size, makeCanvas, signature: name, live: false});
  whole.step();
  const paper = makeCanvas(size.width, size.height);
  const painting = createPainting(paper.getContext("2d"), name, {...size, makeCanvas, signature: name, live: true});
  // L’image se compose à plat, puis l’objectif s’avance : le haut de l’image bouge à peine (le prénom y reste
  // entier), le cadre grandit vers le bas.
  const flat = makeCanvas(film.width, film.height);
  const ink = flat.getContext("2d");
  const focus = 0.14;
  function draw(seconds) {
    const scene = filmScene(seconds, film);
    painting.stepTo(scene.part);
    drawFilmFrame(ink, layers, paper, {done, cover: scene.cover, sparks: calm ? [] : whole.stars || [], stars: scene.stars});
    const zoom = calm ? 1 : scene.zoom;
    const sw = film.width / zoom;
    const sh = film.height / zoom;
    pen.drawImage(flat, (film.width - sw) / 2, (film.height - sh) * focus, sw, sh, 0, 0, film.width, film.height);
    drawFilmEnd(pen, film.width, film.height, texts, calm ? Math.round(scene.end) : scene.end);
  }
  draw(0);
  return {stage, draw, seed: painting.plan.seed};
}

/** Joue le film sur sa scène, en temps réel, jusqu’à sa dernière image — ou jusqu’à ce que `quit()` dise d’arrêter. */
function runFilm(show, {film = FILM, frame = globalThis.requestAnimationFrame, clock = () => performance.now(), delay = 0, quit = null} = {}) {
  const total = filmSeconds(film);
  const from = clock() + delay * 1000;
  return new Promise(resolve => {
    const tick = () => {
      if (quit?.()) {
        resolve();
        return;
      }
      const seconds = Math.max(0, (clock() - from) / 1000);
      show.draw(seconds);
      if (seconds >= total) resolve();
      else frame(tick);
    };
    frame(tick);
  });
}

/* ---------- La musique du film, fabriquée dans la page ---------- */

/** La note d’un tableau : chaque prénom a la sienne (ré, mi, fa, sol ou la). */
export const filmNote = seed => [146.83, 164.81, 174.61, 196, 220][(Number(seed) >>> 0) % 5];

/**
 * Programme la musique du film à partir de l’instant `at` : une note seule sur le tableau fini, une nappe douce
 * et le frottement de la brosse pendant la peinture, cinq notes qui montent quand les étoiles s’allument, puis
 * la note et sa quinte sur l’invitation. Rend le nœud de sortie, à brancher où l’on veut.
 */
export function filmSound(audio, {note = 146.83, film = FILM, at = audio.currentTime + 0.05, random = Math.random} = {}) {
  const out = audio.createGain();
  out.gain.value = 1.5;
  const paintAt = at + film.cover + film.wipe;
  const holdAt = paintAt + film.paint;
  const endAt = holdAt + film.hold;
  const stop = at + filmSeconds(film);
  // La nappe : la note à l’octave (un téléphone ne rend pas les graves), sa quinte et son octave, adoucies, sur
  // un fond plus grave pour qui écoute au casque ; elle monte avec la peinture et se retire à la fin.
  const soft = audio.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 1400;
  const pad = audio.createGain();
  pad.gain.setValueAtTime(0, at);
  pad.gain.setValueAtTime(0, at + film.cover);
  pad.gain.linearRampToValueAtTime(1, paintAt + 1.2);
  pad.gain.setValueAtTime(1, endAt);
  pad.gain.linearRampToValueAtTime(0.55, endAt + 0.5);
  pad.gain.linearRampToValueAtTime(0, stop);
  for (const [ratio, level] of [[1, 0.06], [1.5, 0.03], [2, 0.08], [2.006, 0.045], [3, 0.045], [4, 0.03]]) {
    const voice = audio.createOscillator();
    voice.type = "sine";
    voice.frequency.value = note * ratio;
    const gain = audio.createGain();
    gain.gain.value = level;
    voice.connect(gain);
    gain.connect(soft);
    voice.start(at);
    voice.stop(stop + 0.1);
  }
  soft.connect(pad);
  pad.connect(out);
  // La brosse : un souffle filtré, par gestes, qui s’allègent à mesure que le tableau se finit.
  const length = Math.floor(audio.sampleRate * 1.5);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const noise = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) noise[i] = random() * 2 - 1;
  const hiss = audio.createBufferSource();
  hiss.buffer = buffer;
  hiss.loop = true;
  const band = audio.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1700;
  band.Q.value = 0.7;
  const brush = audio.createGain();
  brush.gain.setValueAtTime(0, at);
  // Des gestes inégaux, comme une main : jamais un métronome.
  for (let when = paintAt + random() * 0.15; when < holdAt - 0.3;) {
    const long = 0.16 + random() * 0.34;
    const done = (when - paintAt) / film.paint;
    brush.gain.setValueAtTime(0, when);
    brush.gain.linearRampToValueAtTime(0.05 * (0.55 + random() * 0.7) * (1 - 0.6 * done), when + long * 0.25);
    brush.gain.linearRampToValueAtTime(0, when + long);
    band.frequency.setValueAtTime(1300 + random() * 1000, when);
    when += long + 0.04 + random() * 0.3;
  }
  hiss.connect(band);
  band.connect(brush);
  brush.connect(out);
  hiss.start(at);
  hiss.stop(stop + 0.1);
  // Les cloches : une note pure et deux partiels, qui s’éteignent.
  const bell = (when, frequency, level, decay) => {
    for (const [ratio, share] of [[1, 1], [2.01, 0.35], [3.02, 0.12]]) {
      const voice = audio.createOscillator();
      voice.type = "sine";
      voice.frequency.value = frequency * ratio;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(level * share, when + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);
      voice.connect(gain);
      gain.connect(out);
      voice.start(when);
      voice.stop(when + decay + 0.05);
    }
  };
  // Une note seule sur le tableau fini ; cinq notes qui montent quand les étoiles s’allument, de plus en plus
  // légères (jamais au-dessus de 2 700 Hz : un téléphone y siffle) ; la note et sa quinte sur l’invitation.
  // L’ouverture s’entend dès la première image.
  bell(at + 0.02, note * 8, 0.12, 1.5);
  bell(at + 0.02, note * 4, 0.09, 1.7);
  [6, 8, 9, 10, 12].forEach((ratio, index) => bell(holdAt + index * film.hold * 0.13, note * ratio, 0.075 - index * 0.006, 0.9));
  const last = Math.max(0.4, film.end - 0.1);
  bell(endAt + 0.05, note * 4, 0.11, last);
  bell(endAt + 0.05, note * 6, 0.07, last);
  return out;
}

/**
 * Filme la naissance d’un tableau. `onStage(canvas)` reçoit la toile filmée, pour la montrer pendant la prise.
 * `audio` : le contexte sonore de la page (ouvert au toucher) ; sans lui, ou si le navigateur refuse le son, le
 * film est muet. Rend `{blob, type, extension, sound}` ; lève une erreur si le navigateur ne sait pas enregistrer.
 */
export async function recordFilm({name, texts = {}, ratio = 3 / 4, makeCanvas, createPainting, onStage, film = FILM, calm = false, audio = null, Recorder = globalThis.MediaRecorder, frame = globalThis.requestAnimationFrame, clock = () => performance.now()}) {
  if (!pickFilmType(Recorder)) throw new Error("film");
  const show = filmShow({name, texts, ratio, makeCanvas, createPainting, film, calm});
  if (typeof show.stage.captureStream !== "function") throw new Error("film");
  onStage?.(show.stage);
  const picture = show.stage.captureStream(film.fps);
  // Le son part dans le film et, doucement, dans le haut-parleur : on entend ce qu’on filme.
  let music = null;
  let line = null;
  let mime = "";
  // (Un contexte sonore encore endormi décalerait la musique par rapport à l’image : le film reste alors muet.)
  if (audio?.state === "running" && typeof audio.createMediaStreamDestination === "function" && pickFilmType(Recorder, true)) {
    try {
      line = audio.createMediaStreamDestination();
      music = filmSound(audio, {note: filmNote(show.seed), film, at: audio.currentTime + 0.08});
      music.connect(line);
      music.connect(audio.destination);
      mime = pickFilmType(Recorder, true);
    } catch {
      music = null;
      line = null;
    }
  }
  const tracks = [...picture.getVideoTracks(), ...(line ? line.stream.getAudioTracks() : [])];
  let recorder = null;
  if (line) {
    try {
      recorder = new Recorder(new MediaStream(tracks), {mimeType: mime, videoBitsPerSecond: film.bits});
    } catch {
      recorder = null;
    }
  }
  if (!recorder) {
    // Pas de son, ou le navigateur le refuse dans ce format : le film se fait sans lui.
    music?.disconnect();
    music = null;
    mime = pickFilmType(Recorder);
    recorder = new Recorder(picture, {mimeType: mime, videoBitsPerSecond: film.bits});
  }
  const chunks = [];
  recorder.addEventListener("dataavailable", event => {
    if (event.data?.size) chunks.push(event.data);
  });
  const stopped = new Promise((resolve, reject) => {
    recorder.addEventListener("stop", resolve, {once: true});
    recorder.addEventListener("error", () => reject(new Error("film")), {once: true});
  });
  recorder.start();
  try {
    await runFilm(show, {film, frame, clock, delay: music ? 0.08 : 0});
    recorder.stop();
    await stopped;
  } finally {
    for (const track of tracks) track.stop();
    music?.disconnect();
  }
  const type = mime.split(";")[0];
  const blob = new Blob(chunks, {type});
  if (!blob.size) throw new Error("film");
  return {blob, type, extension: type === "video/mp4" ? "mp4" : "webm", sound: Boolean(music)};
}

/**
 * Rejoue le film en plein écran, sans l’enregistrer : pour qui filme son écran, là où le navigateur ne sait pas
 * garder une vidéo (le navigateur interne d’une application). `mount(stage)` pose la scène à l’écran.
 * Rend une promesse tenue à la dernière image.
 */
export function playFilm({name, texts = {}, ratio = 3 / 4, makeCanvas, createPainting, mount, quit = null, film = FILM, calm = false, audio = null, frame = globalThis.requestAnimationFrame, clock = () => performance.now()}) {
  const show = filmShow({name, texts, ratio, makeCanvas, createPainting, film, calm});
  mount?.(show.stage);
  let music = null;
  if (audio?.state === "running") {
    try {
      music = filmSound(audio, {note: filmNote(show.seed), film, at: audio.currentTime + 0.08});
      music.connect(audio.destination);
    } catch {
      music = null;
    }
  }
  return runFilm(show, {film, frame, clock, delay: music ? 0.08 : 0, quit}).finally(() => music?.disconnect());
}

/**
 * L’habit du plein écran : la scène sur fond noir, la consigne au milieu avant la peinture, le mot de fermeture
 * en bas après. Il voyage avec ce module, chargé au toucher : la page du tableau ne le porte pas à l’ouverture.
 */
export const FILM_SCREEN_STYLE = [
  ".um-film-plein{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:#05070b;cursor:pointer}",
  ".um-film-plein canvas{display:block;width:100%;height:100%;object-fit:contain}",
  ".um-film-plein p{position:absolute;left:12px;right:12px;bottom:max(14px,env(safe-area-inset-bottom));margin:0;text-align:center;font:500 13px/1.35 Inter,system-ui,-apple-system,\"Segoe UI\",Roboto,\"Helvetica Neue\",sans-serif;color:rgba(244,239,230,.72);pointer-events:none}",
  ".um-film-plein p[hidden]{display:none}",
  ".um-film-plein p.is-avant{left:28px;right:28px;top:50%;bottom:auto;transform:translateY(-50%);font-size:18px;line-height:1.4;color:#f4efe6}"
].join("");

/** Ce que dit la page pendant et après la prise. */
export const FILM_TEXT = {
  filming: "Le musée filme votre tableau\u00a0: huit secondes, ne quittez pas la page.",
  ready: "Votre film est prêt\u00a0: huit secondes, en hauteur, à poster tel quel. Rien n’a quitté votre appareil.",
  label: "Le film de votre tableau qui se peint",
  // La consigne passe seule, avant la peinture : rien n’est écrit sur l’image pendant qu’on filme son écran.
  countdown: left => `Lancez l’enregistrement de votre écran. La peinture commence dans ${left}…`,
  close: "Touchez l’écran pour fermer"
};

/**
 * L’atelier du film d’une page : il filme le tableau affiché, montre la prise pendant qu’elle se fait, puis la
 * vidéo, avec de quoi l’enregistrer ou la partager. `current()` rend le prénom affiché ; `describe(name)` ce qui
 * en dépend (`ratio`, `texts`, `file`, `title`, `message`). Rend `{record, watch, hide}` : `watch()` rejoue le
 * film en plein écran, sans l’enregistrer.
 */
export function filmStudio({home, button, sheet, screen, share, save, say, failed, onFail = null, calm = false, audio = () => null, makeCanvas, createPainting, current, describe, record = recordFilm, play = playFilm, wait = ms => new Promise(resolve => setTimeout(resolve, ms))}) {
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
      const take = sound => record({
        name,
        ratio: about.ratio,
        texts: about.texts,
        calm,
        audio: sound,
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
      let film;
      try {
        film = await take(audio());
      } catch (error) {
        // Une prise avec le son qui échoue se refait une fois sans lui : mieux vaut un film muet que pas de film.
        if (!audio()) throw error;
        film = await take(null);
      }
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
      home.dataset.prenomFilmSon = film.sound ? "oui" : "non";
      say(FILM_TEXT.ready);
      // Les boutons du film restent à l’écran, sous la vidéo.
      sheet.scrollIntoView({block: "end", behavior: calm ? "auto" : "smooth"});
    } catch (error) {
      hide();
      if (error?.message !== "autre prénom") {
        say(failed);
        // La page rend alors l’affiche et la peinture en plein écran, qui marchent partout.
        onFail?.();
      }
    }
    busy = false;
    button.disabled = false;
  }
  /**
   * Plein écran : la peinture rejouée sur fond noir, à filmer avec l’écran ; un toucher la referme. La consigne
   * passe d’abord, seule, trois secondes ; puis huit secondes sans un mot sur l’image ; le mot de fermeture ne
   * vient qu’après (critique n° 7 : la consigne était écrite sur le bas du film, donc dans la vidéo).
   */
  async function watch() {
    const name = current();
    if (!name || busy) return;
    busy = true;
    const page = home.ownerDocument;
    const veil = page.createElement("div");
    veil.className = "um-film-plein";
    veil.setAttribute("role", "dialog");
    veil.setAttribute("aria-label", FILM_TEXT.label);
    const note = page.createElement("p");
    note.className = "is-avant";
    veil.append(note);
    if (!page.getElementById("um-film-plein-style")) {
      const style = page.createElement("style");
      style.id = "um-film-plein-style";
      style.textContent = FILM_SCREEN_STYLE;
      page.head.append(style);
    }
    page.body.append(veil);
    // Le vrai plein écran là où le navigateur l’accorde : la barre de l’application sort de l’image.
    try {
      veil.requestFullscreen?.()?.catch?.(() => {});
    } catch {
      /* Refusé : la peinture occupe quand même toute la page. */
    }
    let closed = false;
    const onKey = event => {
      if (event.key === "Escape") shut();
    };
    function shut() {
      if (closed) return;
      closed = true;
      veil.remove();
      page.removeEventListener("keydown", onKey);
      try {
        if (page.fullscreenElement === veil) page.exitFullscreen?.()?.catch?.(() => {});
      } catch {
        /* Le plein écran se referme de lui-même avec l’élément. */
      }
      busy = false;
    }
    page.addEventListener("keydown", onKey);
    veil.addEventListener("click", shut);
    try {
      const about = describe(name);
      for (let left = 3; left > 0 && !closed; left--) {
        note.textContent = FILM_TEXT.countdown(left);
        await wait(1000);
      }
      if (closed) return;
      note.hidden = true;
      await play({name, ratio: about.ratio, texts: about.texts, calm, audio: audio(), makeCanvas, createPainting, mount: stage => veil.prepend(stage), quit: () => closed});
      if (!closed) {
        home.dataset.prenomFilmVu = name;
        note.className = "";
        note.textContent = FILM_TEXT.close;
        note.hidden = false;
      }
    } catch {
      shut();
      say(failed);
    }
  }
  return {record: run, watch, hide};
}
