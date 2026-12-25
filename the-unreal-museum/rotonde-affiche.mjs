/**
 * Rotonde Pilote — l’affiche d’une œuvre essayée, composée en deux dimensions.
 *
 * L’image du visiteur, nette, dans un cadre doré sous une applique allumée, sur la tenture du musée — ou une
 * composition entière (un mur sur mesure) dont chaque toile montre sa part de l’image. Au-dessus, le nom ; en
 * dessous, la plaque, le musée et son adresse. C’est la même cimaise que l’affiche du tableau de prénom : une
 * capture de la salle, de nuit, donnait une affiche sombre où le nom se posait sur une lampe éteinte.
 *
 * Aucun DOM, aucun réseau, aucun stockage : tout se dessine sur le contexte donné, à partir d’une image qui
 * ne quitte pas l’appareil.
 */
import {drawBefore, drawBehind, drawCanvasLight, drawFrame, drawFrameShadow, drawLamp, drawPlate, drawPosterTexts, drawWall, hangLayout} from "./rotonde-cimaise.mjs?v=20261225reel17";

/** Taille d’une image, d’une toile ou d’une vidéo ; `null` si elle n’est pas lisible. */
export function imageSize(image) {
  const width = Number(image?.naturalWidth || image?.videoWidth || image?.width) || 0;
  const height = Number(image?.naturalHeight || image?.videoHeight || image?.height) || 0;
  return width > 0 && height > 0 ? {width, height} : null;
}

/**
 * Où pend le cadre sur l’affiche d’une œuvre : il prend la forme de l’image, quelle qu’elle soit. Une image en
 * largeur occupe presque toute la largeur ; une image très haute est réduite, pour laisser au-dessus la place
 * du nom et en dessous celle de la plaque, du musée et de son adresse (`tall` : part de la hauteur de l’affiche
 * que le cadre peut prendre).
 */
export function workPosterLayout(width, height, size, {tall = 0.5, bar = 0.058} = {}) {
  const ratio = size ? size.width / size.height : 3 / 4;
  // Hauteur d’un cadre large de 1 : son ouverture à la forme de l’image, plus deux moulures.
  const rise = (1 - bar * 2) / ratio + bar * 2;
  const frameW = Math.min(width * (ratio > 1 ? 0.86 : 0.8), (height * tall) / rise);
  // Le cadre est accroché dans la zone sûre de l’affiche (`POSTER_SAFE`) : le musée et son adresse tiennent sous
  // lui, au-dessus du bas de l’image. Un cadre en largeur laisse beaucoup de mur : il monte un peu.
  return hangLayout(width, height, {ratio, span: frameW / width, centre: ratio > 1.2 ? 0.43 : 0.46, bar});
}

/**
 * L’affiche d’une image essayée dans un cadre : le cadre prend la forme de l’image, qui est montrée entière.
 * `name` : le nom écrit en grand (l’artiste) ; `plate` : ce que porte la plaque (le titre de l’œuvre, sinon le
 * nom). Rend la mise en place, pour qui veut vérifier où tout est posé.
 */
export function drawWorkPoster(ctx, width, height, {image, name = "", plate = "", ...texts} = {}) {
  const size = imageSize(image);
  const layout = workPosterLayout(width, height, size);
  drawBehind(ctx, layout, {plate: plate || name});
  if (size) ctx.drawImage(image, layout.opening.x, layout.opening.y, layout.opening.w, layout.opening.h);
  drawBefore(ctx, layout);
  drawPosterTexts(ctx, width, height, layout, {name, ...texts});
  return layout;
}

/**
 * Où se pose une composition sur l’affiche. `composition` : sa boîte (`width`, `height`), la largeur de ses
 * moulures (`bar`) et ses toiles (`panels` : `x`, `y` du coin haut gauche du cadre dans la boîte, `w`, `h`),
 * le tout en mètres. `span` et `tall` : la part de la largeur et de la hauteur de l’affiche qu’elle peut prendre.
 * Rend la mise en place d’ensemble (celle que lisent la tenture, la plaque et les textes) et celle de chaque toile.
 */
export function compositionLayout(width, height, composition, {span = 0.84, tall = 0.5, centre = 0.455} = {}) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const boxW = Math.max(0.01, Number(composition?.width) || 1);
  const boxH = Math.max(0.01, Number(composition?.height) || 1);
  const scale = Math.min((w * span) / boxW, (h * tall) / boxH);
  const bar = Math.max(1, (Number(composition?.bar) || 0.05) * scale);
  const x0 = (w - boxW * scale) / 2;
  const y0 = h * centre - (boxH * scale) / 2;
  const panels = (composition?.panels || []).map(panel => {
    const frame = {x: x0 + panel.x * scale, y: y0 + panel.y * scale, w: panel.w * scale, h: panel.h * scale};
    return {
      width: w,
      height: h,
      bar,
      frame,
      opening: {x: frame.x + bar, y: frame.y + bar, w: frame.w - bar * 2, h: frame.h - bar * 2},
      lamp: {x: frame.x + frame.w / 2, y: frame.y - bar * 1.3, w: Math.max(bar * 2.4, frame.w * 0.46), r: bar * 0.2},
      // La part de l’image que montre cette toile (0 à 1, depuis le haut à gauche).
      source: {x: panel.sx, y: panel.sy, w: panel.sw, h: panel.sh}
    };
  });
  const frame = {x: x0, y: y0, w: boxW * scale, h: boxH * scale};
  // La plaque d’un mur se lit de loin : elle est plus haute que celle d’un cadre seul.
  const plateH = w * 0.05;
  return {
    width: w,
    height: h,
    bar,
    frame,
    opening: {x: frame.x + bar, y: frame.y + bar, w: frame.w - bar * 2, h: frame.h - bar * 2},
    // L’applique d’ensemble ne se dessine pas : elle place la lumière de la tenture et le nom au-dessus des toiles.
    lamp: {x: w / 2, y: frame.y - bar * 1.3, w: frame.w * 0.46, r: bar * 0.2},
    plate: {x: w / 2, y: frame.y + frame.h + plateH * 1.25, w: Math.min(w * 0.7, Math.max(w * 0.4, frame.w * 0.7)), h: plateH},
    panels
  };
}

/**
 * L’affiche d’un mur entier : chaque toile de la composition, dans son cadre et sous son applique, montre sa
 * part de l’image — comme un paysage vu par plusieurs fenêtres. Une seule plaque, sous l’ensemble.
 */
export function drawWallPoster(ctx, width, height, {image, composition, name = "", plate = "", ...texts} = {}) {
  const layout = compositionLayout(width, height, composition);
  const size = imageSize(image);
  drawWall(ctx, layout, {pool: 0.8});
  for (const panel of layout.panels) {
    drawFrameShadow(ctx, panel);
    // Le fond de la feuillure, si l’image manque.
    ctx.fillStyle = "#0b1118";
    ctx.fillRect(panel.opening.x, panel.opening.y, panel.opening.w, panel.opening.h);
  }
  drawPlate(ctx, layout, plate || name);
  for (const panel of layout.panels) drawLamp(ctx, panel);
  for (const panel of layout.panels) {
    if (size) {
      const {source, opening} = panel;
      ctx.drawImage(image, source.x * size.width, source.y * size.height, source.w * size.width, source.h * size.height, opening.x, opening.y, opening.w, opening.h);
    }
    drawCanvasLight(ctx, panel);
    drawFrame(ctx, panel);
  }
  drawPosterTexts(ctx, width, height, layout, {name, ...texts});
  return layout;
}

/** Compose l’affiche qui convient : celle d’un mur si une composition est donnée, sinon celle d’un cadre. */
export function drawTrialPoster(ctx, width, height, options = {}) {
  return options.composition ? drawWallPoster(ctx, width, height, options) : drawWorkPoster(ctx, width, height, options);
}
