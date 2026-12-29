/**
 * La planche de famille : jusqu’à six prénoms, six tableaux accrochés ensemble sur une seule image, et un lien qui
 * les repeint tous. Le peintre est déterministe : la planche d’un lien est la même partout. Rien n’est envoyé,
 * rien n’est gardé ; aucun HTML n’est construit à partir de ce qui est écrit. Ce module ne se charge qu’au toucher.
 */
import {POSTER_SIZE, drawCanvasLight, drawFrame, drawFrameShadow, drawLamp, drawPlate, drawPosterTexts, drawWall, hangLayout} from "./rotonde-cimaise.mjs?v=20261229reel25";
import {createPainting} from "./rotonde-peintre.mjs?v=20261229reel25";
import {museumHome, nameFileSlug, paintableName, printedAddress} from "./rotonde-tableau.mjs?v=20261229reel25";
import {stampPosterQr} from "./rotonde-qr.mjs?v=20261229reel25";

/** De deux à six prénoms sur une planche. */
export const FAMILY = {min: 2, max: 6};

/**
 * Les prénoms d’une planche, tels qu’écrits (« Léa, Tom, Jade ») : séparés par une virgule, un point-virgule ou
 * un retour à la ligne, chacun passé au filtre d’un prénom, sans doublon, six au plus. Un prénom refusé est omis.
 */
export function familyNames(raw) {
  const names = [];
  const seen = new Set();
  for (const part of String(raw ?? "").split(/[,;\n]+/)) {
    const name = paintableName(part);
    const key = name ? name.toLowerCase() : "";
    if (!name || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
    if (names.length === FAMILY.max) break;
  }
  return names;
}

/** Le lien d’une planche : les prénoms après « # », ils ne partent pas chez l’hébergeur. */
export function familyLink(names, href) {
  const url = museumHome(href);
  url.pathname += "tableau/";
  const clean = familyNames(names.join(","));
  url.hash = clean.length >= FAMILY.min ? "famille=" + clean.map(encodeURIComponent).join(",") : "";
  return url.toString();
}

/** Les prénoms portés par un lien de planche, filtrés ; une liste vide si ce n’en est pas un. */
export function parseFamilyHash(hash) {
  const match = String(hash || "").match(/^#?famille=(.*)$/i);
  if (!match) return [];
  try {
    const names = familyNames(match[1].split(",").map(decodeURIComponent).join(","));
    return names.length >= FAMILY.min ? names : [];
  } catch {
    return [];
  }
}

/**
 * Les rangées de la planche : toujours deux au plus, pour que chaque tableau reste grand — deux ou trois
 * tableaux par rangée, la seconde centrée quand elle en porte un de moins.
 */
export function familyRows(count) {
  const n = Math.min(FAMILY.max, Math.max(FAMILY.min, Math.round(count) || 0));
  return n === 2 ? [2] : [Math.ceil(n / 2), Math.floor(n / 2)];
}

/**
 * Dessine la planche : un seul mur, un tableau par prénom dans son cadre, sous son applique, sa plaque dessous ;
 * le titre en haut, le musée et l’adresse en bas, puis le code à scanner qui porte le lien.
 */
export function drawFamilyBoard(ctx, width, height, names, {makeCanvas, kicker = "", title = "", address = "", foot = "", link = "", paint = createPainting} = {}) {
  const top = height * 0.2;
  const bottom = height * 0.76;
  // Un seul mur pour toute la planche, éclairé en son milieu.
  drawWall(ctx, hangLayout(width, height, {ratio: 3 / 4, span: 0.8, centre: 0.46}), {pool: 0.6});
  const rows = familyRows(names.length);
  const rowH = (bottom - top) / rows.length;
  const colW = width * 0.94 / Math.max(...rows);
  let index = 0;
  rows.forEach((count, row) => {
    for (let col = 0; col < count; col++) {
      const name = names[index++];
      const layout = hangLayout(colW, rowH, {ratio: 3 / 4, span: 0.86, centre: 0.5});
      const paper = makeCanvas(Math.round(layout.opening.w), Math.round(layout.opening.h));
      paint(paper.getContext("2d"), name, {width: paper.width, height: paper.height, makeCanvas, signature: name}).step();
      ctx.save();
      ctx.translate(width / 2 + (col - count / 2) * colW, top + row * rowH);
      drawFrameShadow(ctx, layout);
      drawPlate(ctx, layout, name);
      drawLamp(ctx, layout, {light: 1});
      ctx.drawImage(paper, layout.opening.x, layout.opening.y, layout.opening.w, layout.opening.h);
      drawCanvasLight(ctx, layout, {light: 1});
      drawFrame(ctx, layout);
      ctx.restore();
    }
  });
  drawPosterTexts(ctx, width, height, {lamp: {y: top}, bar: 0, plate: {y: bottom, h: 0}}, {name: title, kicker, address, foot});
  if (link) stampPosterQr(ctx, width, height, link, String(museumHome(link)));
}

/** Ce que dit la page. */
export const FAMILY_TEXT = {
  placeholder: "Léa, Tom, Jade, Noé…",
  label: "Les prénoms de la famille, séparés par une virgule (six au plus)",
  go: "Faire la planche",
  need: "Écrivez au moins deux prénoms, séparés par une virgule.",
  painting: "Le musée peint la famille…",
  ready: "La planche est prête. Elle reste sur votre appareil tant que vous ne l’envoyez pas.",
  received: "Une famille, ses tableaux. Et la vôtre\u00a0?",
  failed: "La planche n’a pas pu être préparée.",
  kicker: "Le musée a peint",
  title: names => names.length <= 3 ? names.join(" · ") : "Notre famille",
  foot: "et la vôtre\u00a0?",
  share: "Notre famille en tableaux\u00a0:"
};

/**
 * L’atelier de la planche. `home` : la section du tableau ; `slot` : le paragraphe qui porte le bouton (le champ
 * y est créé au premier toucher) ; `say(text)` ; `makeCanvas(w, h)` ; `pause()` ferme ce que la page montrait.
 * Rend `{make(names)}` : une promesse, vraie si la planche est montrée ou partagée.
 */
export function familyStudio({home, slot, say, makeCanvas, pause = () => {}}) {
  const sheet = home.querySelector("div[data-prenom-affiche]");
  let url = "";
  async function make(names, {show = false} = {}) {
    if (names.length < FAMILY.min) {
      say(FAMILY_TEXT.need);
      return false;
    }
    say(FAMILY_TEXT.painting);
    // (La page affiche le message avant que la peinture n’occupe le navigateur.)
    await new Promise(resolve => setTimeout(resolve, 30));
    const board = makeCanvas(POSTER_SIZE.width, POSTER_SIZE.height);
    const link = familyLink(names, location.href);
    drawFamilyBoard(board.getContext("2d"), board.width, board.height, names, {makeCanvas, kicker: FAMILY_TEXT.kicker, title: FAMILY_TEXT.title(names), address: printedAddress(location.href), foot: FAMILY_TEXT.foot, link});
    const blob = await new Promise(resolve => board.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      say(FAMILY_TEXT.failed);
      return false;
    }
    const file = new File([blob], `famille-${nameFileSlug(names.join(" "))}.jpg`, {type: "image/jpeg"});
    // (Une planche reçue par un lien se montre ; on ne propose de l’envoyer qu’à qui vient de la faire.)
    if (!show && navigator.canShare?.({files: [file]})) {
      try {
        await navigator.share({files: [file], title: FAMILY_TEXT.title(names), text: FAMILY_TEXT.share + " " + link});
        say(FAMILY_TEXT.ready);
        return true;
      } catch (error) {
        if (error?.name === "AbortError") return false;
      }
    }
    if (!sheet) return false;
    pause();
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    const picture = sheet.querySelector("img");
    const save = sheet.querySelector("a");
    if (picture) picture.src = url;
    if (save) {
      save.href = url;
      save.download = file.name;
    }
    // Les boutons de l’affiche d’un prénom n’ont rien à faire sous une planche.
    for (const button of sheet.querySelectorAll("button")) button.hidden = true;
    sheet.hidden = false;
    home.dataset.prenomAffiche = "famille";
    home.dataset.prenomFamille = names.join(",");
    sheet.scrollIntoView?.({block: "nearest", behavior: "smooth"});
    return true;
  }
  // Le champ : créé au premier toucher, à la place du bouton.
  const form = document.createElement("form");
  form.className = "um-tableau-form um-tableau-signe";
  form.noValidate = true;
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 220;
  input.placeholder = FAMILY_TEXT.placeholder;
  input.setAttribute("aria-label", FAMILY_TEXT.label);
  input.autocomplete = "off";
  input.spellcheck = false;
  const go = document.createElement("button");
  go.type = "submit";
  go.className = "is-primary";
  go.textContent = FAMILY_TEXT.go;
  form.append(input, go);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    go.disabled = true;
    try {
      if (await make(familyNames(input.value))) say(FAMILY_TEXT.ready);
    } catch {
      say(FAMILY_TEXT.failed);
    }
    go.disabled = false;
  });
  return {
    make,
    /** Venu par le lien d’une planche : elle se repeint et se montre. Faux si le lien n’en est pas un. */
    arrive(hash) {
      const names = parseFamilyHash(hash);
      if (!names.length) return false;
      make(names, {show: true}).then(shown => shown && say(FAMILY_TEXT.received)).catch(() => say(FAMILY_TEXT.failed));
      return true;
    },
    open() {
      if (!form.isConnected) slot.replaceChildren(form);
      input.focus({preventScroll: true});
    }
  };
}
