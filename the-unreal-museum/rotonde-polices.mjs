/**
 * Rotonde Pilote — polices du néon.
 * Module pur : registre des styles, nettoyage du texte, mise en lignes et tracé des tubes.
 *
 * Un vrai néon est un tube cintré : chaque style est donc une police « à trait unique », où une lettre
 * est faite de quelques traits et non d’un contour à remplir. Les tracés sont dans
 * `assets/fonts/neon/<style>.mjs` (origine et licences : `assets/fonts/neon/CREDITS.md`) et ne sont
 * chargés que lorsqu’un style est choisi.
 */

/** Styles proposés, dans l’ordre du sélecteur. « contour » réutilise la police CC0 d’origine du musée. */
export const NEON_FONT_IDS = ["signature", "cursive", "plume", "fantaisie", "machine", "futur", "simple", "croquis", "gothique", "romain", "contour"];
export const NEON_DEFAULT_FONT = "signature";

/** Style demandé s’il existe, sinon le style par défaut. */
export function neonFontId(raw) {
  const id = String(raw || "").trim().toLowerCase();
  return NEON_FONT_IDS.includes(id) ? id : NEON_DEFAULT_FONT;
}

/** Fichier des tracés d’un style. « contour » n’en a pas : il se déduit de la police CC0 du musée. */
export function neonFontFile(id) {
  const font = neonFontId(id);
  return font === "contour" ? "" : `./assets/fonts/neon/${font}.mjs`;
}

/* ---------- Texte ---------- */

const SWAPS = [
  [/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'"],
  [/[\u201C\u201D\u00AB\u00BB]/g, "\""],
  [/[\u2013\u2014\u2212]/g, "-"],
  [/\u2026/g, "..."],
  [/\u0153/g, "oe"],
  [/\u0152/g, "OE"],
  [/\u00E6/g, "ae"],
  [/\u00C6/g, "AE"],
  [/[\u2764\u2661\u2665\u2763]\uFE0F?/g, "\u2665"],
  [/[\u2B50\u2606\u2605]\uFE0F?/g, "\u2605"]
];
const ALLOWED = /[A-Za-z0-9 \u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF!?&'.,:;+\-/#@()"*=%\u2665\u2605]/u;

/**
 * Texte de néon : une ligne, des lettres (accents compris), des chiffres, une ponctuation simple,
 * un cœur ou une étoile. Tout le reste est retiré ; rien n’est interprété.
 */
export function neonChars(raw, max = 24) {
  let text = String(raw ?? "").normalize("NFC").replace(/[\r\n\t\u00A0\u202F]+/g, " ");
  for (const [from, to] of SWAPS) text = text.replace(from, to);
  let out = "";
  for (const ch of text) if (ALLOWED.test(ch)) out += ch;
  return [...out.replace(/ {2,}/g, " ").trim()].slice(0, Math.max(0, max)).join("").trim();
}

/** Une ou deux lignes : un texte long se coupe à l’espace le plus proche du milieu. */
export function neonLines(text, perLine = 13) {
  const clean = String(text || "").trim();
  const chars = [...clean];
  if (chars.length <= perLine || !clean.includes(" ")) return clean ? [clean] : [];
  const middle = chars.length / 2;
  let best = -1;
  chars.forEach((ch, index) => {
    if (ch === " " && (best < 0 || Math.abs(index - middle) < Math.abs(best - middle))) best = index;
  });
  return [chars.slice(0, best).join("").trim(), chars.slice(best + 1).join("").trim()].filter(Boolean);
}

/* ---------- Tracés ---------- */

// Deux signes dessinés pour tous les styles, sur une hauteur de 1000 : un cœur et une étoile.
const HEART = [[500, 150, 380, 270, 180, 470, 110, 620, 120, 760, 200, 860, 320, 890, 430, 840, 500, 730, 570, 840, 680, 890, 800, 860, 880, 760, 890, 620, 820, 470, 620, 270, 500, 150]];
const STAR = [[500, 900, 612, 560, 970, 560, 680, 350, 790, 10, 500, 220, 210, 10, 320, 350, 30, 560, 388, 560, 500, 900]];

function scaled(strokes, cap) {
  return strokes.map(stroke => stroke.map(value => Math.round(value * cap / 1000)));
}

/** Tracés d’une lettre : `[avance, trait, trait…]`, ou `null` si le style ne la dessine pas. */
export function neonGlyph(font, ch) {
  if (ch === "\u2665") return [Math.round(font.cap * 1.12), ...scaled(HEART, font.cap).map(stroke => stroke.map((value, index) => index % 2 ? value : value + Math.round(font.cap * 0.06)))];
  if (ch === "\u2605") return [Math.round(font.cap * 1.12), ...scaled(STAR, font.cap).map(stroke => stroke.map((value, index) => index % 2 ? value : value + Math.round(font.cap * 0.06)))];
  const glyph = font.glyphs[ch];
  if (glyph) return glyph;
  // Lettre accentuée absente : la lettre nue vaut mieux qu’un trou.
  const bare = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return bare !== ch && bare.length === 1 && font.glyphs[bare] ? font.glyphs[bare] : null;
}

function lineWidth(font, line) {
  let width = 0;
  for (const ch of line) {
    const glyph = neonGlyph(font, ch);
    width += glyph ? glyph[0] : font.cap * 0.45;
  }
  return width;
}

/**
 * Met un texte en place dans la largeur donnée.
 * Renvoie la hauteur de capitale retenue (en mètres), les traits (polylignes en mètres, y vers le haut,
 * texte centré sur l’origine) et l’encombrement. La taille grandit pour un mot court, jusqu’à `maxCap`.
 */
export function neonLayout(font, text, {maxWidth = 2, maxCap = 0.4, minCap = 0.09, lineGap = 1.75} = {}) {
  const lines = neonLines(text);
  if (!lines.length || !font?.glyphs) return {cap: 0, width: 0, height: 0, strokes: [], lines: 0, top: 0, bottom: 0};
  const widest = Math.max(...lines.map(line => lineWidth(font, line))) / font.cap;
  const roomy = lines.length > 1 ? maxCap * 0.72 : maxCap;
  const cap = Math.max(minCap, Math.min(roomy, maxWidth / Math.max(0.5, widest)));
  const unit = cap / font.cap;
  const total = (lines.length - 1) * lineGap * cap + cap;
  const strokes = [];
  let width = 0;
  lines.forEach((line, row) => {
    const lineW = lineWidth(font, line) * unit;
    width = Math.max(width, lineW);
    // La ligne du haut d’abord ; chaque ligne est centrée, l’ensemble aussi.
    const base = total / 2 - cap - row * lineGap * cap;
    let cursor = -lineW / 2;
    for (const ch of line) {
      const glyph = neonGlyph(font, ch);
      if (!glyph) {
        cursor += font.cap * 0.45 * unit;
        continue;
      }
      for (let s = 1; s < glyph.length; s++) {
        const stroke = glyph[s];
        const points = [];
        for (let i = 0; i < stroke.length; i += 2) points.push([cursor + stroke[i] * unit, base + stroke[i + 1] * unit]);
        if (points.length > 1) strokes.push(points);
      }
      cursor += glyph[0] * unit;
    }
  });
  // Encombrement réel des tubes : les jambages et les boucles dépassent la hauteur de capitale.
  let top = -Infinity;
  let bottom = Infinity;
  for (const stroke of strokes) {
    for (const point of stroke) {
      top = Math.max(top, point[1]);
      bottom = Math.min(bottom, point[1]);
    }
  }
  if (!strokes.length) {
    top = total / 2;
    bottom = -total / 2;
  }
  return {cap, width, height: total, strokes, lines: lines.length, top, bottom};
}

/**
 * Arrondit les angles d’un trait : un tube de verre ne plie pas à angle vif.
 * Chaque sommet intérieur devient un petit arc de rayon `radius` (réduit si les segments sont courts).
 */
export function roundCorners(points, radius, steps = 4) {
  if (points.length < 3 || radius <= 0) return points.map(point => [...point]);
  const closed = points.length > 3 && Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < 1e-9;
  const out = [];
  const ring = closed ? points.slice(0, -1) : points;
  const count = ring.length;
  for (let i = 0; i < count; i++) {
    const here = ring[i];
    if (!closed && (i === 0 || i === count - 1)) {
      out.push([...here]);
      continue;
    }
    const prev = ring[(i - 1 + count) % count];
    const next = ring[(i + 1) % count];
    const inLen = Math.hypot(here[0] - prev[0], here[1] - prev[1]);
    const outLen = Math.hypot(next[0] - here[0], next[1] - here[1]);
    const cut = Math.min(radius, inLen / 2, outLen / 2);
    if (cut < 1e-6) {
      out.push([...here]);
      continue;
    }
    const a = [here[0] + (prev[0] - here[0]) / inLen * cut, here[1] + (prev[1] - here[1]) / inLen * cut];
    const b = [here[0] + (next[0] - here[0]) / outLen * cut, here[1] + (next[1] - here[1]) / outLen * cut];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * here[0] + t * t * b[0], u * u * a[1] + 2 * u * t * here[1] + t * t * b[1]]);
    }
  }
  if (closed) out.push([...out[0]]);
  return out;
}

/**
 * Convertit la police CC0 du musée (lettres en contours fermés) au format des tracés de néon :
 * chaque contour devient un tube refermé sur lui-même. C’est le style « contour ».
 */
export function outlineFont(source) {
  const glyphs = {};
  const upem = source?.upem || 1000;
  let cap = 0;
  for (const [ch, glyph] of Object.entries(source?.glyphs || {})) {
    const out = [Math.round((glyph.a || 0) * upem)];
    for (const commands of glyph.c || []) {
      const stroke = [];
      let at = null;
      for (const [op, values] of commands) {
        if (op === "M" || op === "L") {
          at = [values[0], values[1]];
          stroke.push(at[0], at[1]);
        } else if (op === "C" && at) {
          const [x1, y1, x2, y2, x3, y3] = values;
          const span = Math.hypot(x1 - at[0], y1 - at[1]) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
          const steps = Math.max(3, Math.min(12, Math.round(span / 40)));
          for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            const u = 1 - t;
            stroke.push(
              Math.round(u * u * u * at[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3),
              Math.round(u * u * u * at[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3)
            );
          }
          at = [x3, y3];
        }
      }
      if (stroke.length >= 6) {
        stroke.push(stroke[0], stroke[1]);
        out.push(stroke);
      }
    }
    glyphs[ch] = out;
    if (ch === "H") for (const stroke of out.slice(1)) for (let i = 1; i < stroke.length; i += 2) cap = Math.max(cap, stroke[i]);
  }
  return {id: "contour", cap: cap || 800, x: Math.round((cap || 800) * 0.8), low: -Math.round((cap || 800) * 0.22), glyphs};
}
