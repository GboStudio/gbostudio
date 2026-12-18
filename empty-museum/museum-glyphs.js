/**
 * Homemade roman for the raised museum signs.
 * Cormorant and Inter in assets/fonts are SIL Open Font License, which is
 * outside the museum rule of CC0 or homemade work, so they are not used.
 * Outlines are drawn here. Credit: empty-museum/assets/fonts/CREDITS.md.
 */

const CAP = 1;
const STEM = 0.11;
const SERIF = 0.2;

function box(x, y, w, h) {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}

function ribbon(points, width) {
  if (points.length < 2) return [];
  const half = width / 2;
  const left = [];
  const right = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    left.push([points[i][0] - dy * half, points[i][1] + dx * half]);
    right.push([points[i][0] + dy * half, points[i][1] - dx * half]);
  }
  const cap = (center, dir, start, end) => {
    const out = [];
    const nx = -dir[1];
    const ny = dir[0];
    for (let i = 0; i <= 7; i++) {
      const t = start + (end - start) * (i / 7);
      out.push([
        center[0] + (nx * Math.cos(t) + dir[0] * Math.sin(t)) * half,
        center[1] + (ny * Math.cos(t) + dir[1] * Math.sin(t)) * half
      ]);
    }
    return out;
  };
  const startDir = (() => {
    const dx = points[1][0] - points[0][0];
    const dy = points[1][1] - points[0][1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  })();
  const endDir = (() => {
    const n = points.length;
    const dx = points[n - 1][0] - points[n - 2][0];
    const dy = points[n - 1][1] - points[n - 2][1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  })();
  return [
    ...cap(points[0], startDir, Math.PI, 0),
    ...right,
    ...cap(points[points.length - 1], endDir, 0, -Math.PI),
    ...left.reverse()
  ];
}

function ellipse(cx, cy, rx, ry, steps = 20) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function stem(x, y0, y1) {
  return box(x - STEM / 2, y0, STEM, y1 - y0);
}

function foot(x, y) {
  return box(x - SERIF / 2, y, SERIF, 0.045);
}

function arc(cx, cy, rx, ry, a0, a1, steps = 12) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * (i / steps);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

const STROKES = {
  A: [[[0.06, 0.04], [0.36, 0.98], [0.66, 0.04]], [[0.2, 0.36], [0.52, 0.36]]],
  B: null,
  C: [arc(0.42, 0.5, 0.34, 0.46, 0.5, -0.5 + Math.PI * 2)],
  D: null,
  E: [[[0.12, 0], [0.12, 1]], [[0.12, 1], [0.58, 1]], [[0.12, 0.5], [0.48, 0.5]], [[0.12, 0], [0.58, 0]]],
  F: [[[0.14, 0], [0.14, 1]], [[0.14, 1], [0.58, 1]], [[0.14, 0.5], [0.48, 0.5]]],
  G: null,
  H: [[[0.12, 0], [0.12, 1]], [[0.56, 0], [0.56, 1]], [[0.12, 0.5], [0.56, 0.5]]],
  I: [[[0.28, 0], [0.28, 1]], [[0.12, 0], [0.44, 0]], [[0.12, 1], [0.44, 1]]],
  J: [[[0.46, 1], [0.46, 0.22]], arc(0.3, 0.22, 0.16, 0.2, 0, -Math.PI)],
  K: [[[0.12, 0], [0.12, 1]], [[0.54, 1], [0.16, 0.48], [0.58, 0]]],
  L: [[[0.14, 1], [0.14, 0], [0.56, 0]]],
  M: [[[0.06, 0], [0.06, 1], [0.36, 0.42], [0.66, 1], [0.66, 0]]],
  N: [[[0.1, 0], [0.1, 1], [0.58, 0], [0.58, 1]]],
  O: null,
  P: null,
  Q: null,
  R: null,
  S: [arc(0.34, 0.72, 0.24, 0.26, Math.PI * 0.15, Math.PI * 1.15), arc(0.36, 0.28, 0.24, 0.26, Math.PI * 1.15, Math.PI * 2.15)],
  T: [[[0.34, 0], [0.34, 1]], [[0.08, 1], [0.6, 1]]],
  U: [[[0.12, 1], [0.12, 0.28]], arc(0.36, 0.28, 0.24, 0.26, Math.PI, 0), [[0.6, 0.28], [0.6, 1]]],
  V: [[[0.06, 1], [0.36, 0.02], [0.66, 1]]],
  W: [[[0.04, 1], [0.2, 0.02], [0.36, 0.62], [0.52, 0.02], [0.68, 1]]],
  X: [[[0.08, 1], [0.6, 0]], [[0.6, 1], [0.08, 0]]],
  Y: [[[0.08, 1], [0.34, 0.48]], [[0.6, 1], [0.34, 0.48], [0.34, 0]]],
  Z: [[[0.1, 1], [0.6, 1], [0.1, 0], [0.6, 0]]]
};

function bowl(cx, cy, rx, ry) {
  return {outer: ellipse(cx, cy, rx, ry), hole: ellipse(cx, cy, rx * 0.62, ry * 0.62)};
}

function specials(ch) {
  if (ch === "O" || ch === "0") return {advance: 0.78, bowls: [bowl(0.36, 0.5, 0.34, 0.48)]};
  if (ch === "D") return {advance: 0.78, polys: [stem(0.14, 0, 1), foot(0.14, 0), foot(0.14, 0.955)], bowls: [{outer: arc(0.2, 0.5, 0.42, 0.48, -Math.PI / 2, Math.PI / 2).concat(arc(0.2, 0.5, 0.42, 0.48, Math.PI / 2, -Math.PI / 2 + Math.PI * 2)), hole: ellipse(0.34, 0.5, 0.2, 0.3)}]};
  if (ch === "B" || ch === "8") {
    return {advance: 0.74, polys: [stem(0.14, 0, 1)], bowls: [bowl(0.36, 0.74, 0.24, 0.24), bowl(0.36, 0.26, 0.26, 0.24)]};
  }
  if (ch === "P") return {advance: 0.7, polys: [stem(0.14, 0, 1), foot(0.14, 0)], bowls: [bowl(0.36, 0.74, 0.26, 0.24)]};
  if (ch === "R") return {advance: 0.74, polys: [stem(0.14, 0, 1), foot(0.14, 0), ribbon([[0.34, 0.48], [0.62, 0]], 0.1)], bowls: [bowl(0.36, 0.74, 0.26, 0.24)]};
  if (ch === "Q") return {advance: 0.8, polys: [ribbon([[0.46, 0.28], [0.7, 0]], 0.1)], bowls: [bowl(0.36, 0.5, 0.34, 0.48)]};
  if (ch === "G") return {advance: 0.78, polys: [ribbon(arc(0.4, 0.5, 0.34, 0.46, 0.4, Math.PI * 1.85), 0.11), box(0.4, 0.42, 0.28, STEM)]};
  if (ch === "4") return {advance: 0.7, polys: [ribbon([[0.48, 0], [0.48, 1], [0.1, 0.32], [0.58, 0.32]], STEM)]};
  if (ch === "6" || ch === "9") {
    const up = ch === "9";
    return {advance: 0.7, polys: [ribbon(arc(0.36, up ? 0.28 : 0.72, 0.22, 0.22, 0, Math.PI * 1.7), 0.1)], bowls: [bowl(0.36, up ? 0.72 : 0.28, 0.24, 0.24)]};
  }
  if (ch === "A") return {advance: 0.72, polys: STROKES.A.map(line => ribbon(line, line.length === 2 && line[0][1] === line[1][1] ? 0.09 : 0.11)), bowls: []};
  return null;
}

const LOWER = {
  a: {advance: 0.58, polys: [ribbon(arc(0.32, 0.28, 0.2, 0.22, 0.4, Math.PI * 2.2), 0.09)], bowls: [bowl(0.3, 0.26, 0.18, 0.2)]},
  b: {advance: 0.6, polys: [stem(0.14, 0, 1)], bowls: [bowl(0.34, 0.26, 0.2, 0.24)]},
  c: {advance: 0.54, polys: [ribbon(arc(0.32, 0.26, 0.2, 0.22, 0.5, Math.PI * 1.8), 0.09)]},
  d: {advance: 0.6, polys: [stem(0.48, 0, 1)], bowls: [bowl(0.28, 0.26, 0.2, 0.24)]},
  e: {advance: 0.56, polys: [ribbon(arc(0.3, 0.26, 0.2, 0.22, 0.2, Math.PI * 1.9), 0.09), box(0.12, 0.24, 0.34, 0.08)]},
  f: {advance: 0.42, polys: [ribbon([[0.28, 0], [0.28, 0.72]], 0.09), ribbon(arc(0.28, 0.72, 0.16, 0.18, Math.PI / 2, Math.PI), 0.09), box(0.12, 0.48, 0.28, 0.08)]},
  g: {advance: 0.6, polys: [ribbon([[0.46, 0.46], [0.46, -0.08]], 0.09), ribbon(arc(0.32, -0.08, 0.16, 0.14, 0, -Math.PI), 0.09)], bowls: [bowl(0.28, 0.26, 0.2, 0.22)]},
  h: {advance: 0.6, polys: [stem(0.12, 0, 1), ribbon([[0.12, 0.4], [0.22, 0.5], [0.46, 0.46], [0.46, 0]], 0.09)]},
  i: {advance: 0.28, polys: [stem(0.14, 0, 0.5), ellipse(0.14, 0.72, 0.045, 0.045)]},
  j: {advance: 0.34, polys: [ribbon([[0.24, 0.5], [0.24, -0.02]], 0.09), ribbon(arc(0.12, -0.02, 0.12, 0.12, 0, -Math.PI), 0.09), ellipse(0.24, 0.72, 0.045, 0.045)]},
  k: {advance: 0.56, polys: [stem(0.12, 0, 1), ribbon([[0.44, 0.5], [0.16, 0.26], [0.46, 0]], 0.09)]},
  l: {advance: 0.28, polys: [stem(0.14, 0, 1)]},
  m: {advance: 0.86, polys: [stem(0.1, 0, 0.5), ribbon([[0.1, 0.4], [0.24, 0.5], [0.4, 0.4], [0.4, 0]], 0.08), ribbon([[0.4, 0.4], [0.54, 0.5], [0.72, 0.4], [0.72, 0]], 0.08)]},
  n: {advance: 0.6, polys: [stem(0.12, 0, 0.5), ribbon([[0.12, 0.4], [0.24, 0.5], [0.46, 0.42], [0.46, 0]], 0.09)]},
  o: {advance: 0.58, bowls: [bowl(0.28, 0.26, 0.22, 0.24)]},
  p: {advance: 0.6, polys: [stem(0.14, -0.22, 0.5)], bowls: [bowl(0.34, 0.26, 0.2, 0.22)]},
  q: {advance: 0.6, polys: [stem(0.46, -0.22, 0.5)], bowls: [bowl(0.26, 0.26, 0.2, 0.22)]},
  r: {advance: 0.42, polys: [stem(0.12, 0, 0.5), ribbon(arc(0.16, 0.34, 0.18, 0.16, Math.PI / 2, 0), 0.09)]},
  s: {advance: 0.5, polys: [ribbon(arc(0.26, 0.36, 0.16, 0.14, 0.2, Math.PI * 1.3), 0.08), ribbon(arc(0.26, 0.16, 0.16, 0.14, Math.PI * 1.2, Math.PI * 2.3), 0.08)]},
  t: {advance: 0.4, polys: [stem(0.22, 0.04, 0.7), box(0.08, 0.46, 0.3, 0.08), foot(0.22, 0)]},
  u: {advance: 0.6, polys: [ribbon([[0.12, 0.5], [0.12, 0.16]], 0.09), ribbon(arc(0.3, 0.16, 0.18, 0.16, Math.PI, 0), 0.09), ribbon([[0.48, 0.16], [0.48, 0.5]], 0.09)]},
  v: {advance: 0.56, polys: [ribbon([[0.08, 0.5], [0.28, 0], [0.48, 0.5]], 0.09)]},
  w: {advance: 0.78, polys: [ribbon([[0.04, 0.5], [0.16, 0], [0.3, 0.32], [0.44, 0], [0.56, 0.5]], 0.08)]},
  x: {advance: 0.56, polys: [ribbon([[0.08, 0.5], [0.46, 0]], 0.09), ribbon([[0.46, 0.5], [0.08, 0]], 0.09)]},
  y: {advance: 0.56, polys: [ribbon([[0.08, 0.5], [0.28, 0.12]], 0.09), ribbon([[0.48, 0.5], [0.16, -0.2]], 0.09)]},
  z: {advance: 0.52, polys: [ribbon([[0.08, 0.48], [0.44, 0.48], [0.08, 0], [0.44, 0]], 0.09)]}
};

const DIGITS = {
  "1": {advance: 0.46, polys: [ribbon([[0.16, 0.78], [0.3, 1], [0.3, 0]], STEM), foot(0.3, 0)]},
  "2": {advance: 0.66, polys: [ribbon(arc(0.34, 0.74, 0.24, 0.24, Math.PI * 0.15, Math.PI), 0.1), ribbon([[0.1, 0.5], [0.56, 0], [0.1, 0]], 0.1)]},
  "3": {advance: 0.66, polys: [ribbon(arc(0.3, 0.74, 0.24, 0.22, Math.PI * 0.2, -Math.PI * 0.9), 0.1), ribbon(arc(0.3, 0.26, 0.24, 0.24, Math.PI * 0.7, -Math.PI * 0.8), 0.1)]},
  "5": {advance: 0.66, polys: [ribbon([[0.54, 1], [0.16, 1], [0.16, 0.52], [0.36, 0.58]], 0.1), ribbon(arc(0.32, 0.28, 0.24, 0.26, Math.PI * 0.4, -Math.PI * 0.85), 0.1)]},
  "7": {advance: 0.64, polys: [ribbon([[0.1, 1], [0.56, 1], [0.24, 0]], STEM)]}
};

const MARKS = {
  " ": {advance: 0.34, polys: []},
  ".": {advance: 0.28, polys: [ellipse(0.1, 0.06, 0.05, 0.05)]},
  ",": {advance: 0.28, polys: [ribbon([[0.12, 0.1], [0.08, -0.08]], 0.08)]},
  "'": {advance: 0.24, polys: [ribbon([[0.1, 0.84], [0.08, 0.68]], 0.07)]},
  "\u2019": {advance: 0.24, polys: [ribbon([[0.12, 0.86], [0.08, 0.66]], 0.07)]},
  "-": {advance: 0.42, polys: [box(0.04, 0.46, 0.32, 0.08)]},
  "\u2013": {advance: 0.5, polys: [box(0.04, 0.46, 0.4, 0.08)]},
  "!": {advance: 0.32, polys: [stem(0.14, 0.28, 1), ellipse(0.14, 0.06, 0.05, 0.05)]},
  "?": {advance: 0.58, polys: [ribbon(arc(0.28, 0.74, 0.22, 0.24, 0.2, Math.PI * 1.15), 0.1), ribbon([[0.28, 0.5], [0.28, 0.28]], 0.1), ellipse(0.28, 0.06, 0.05, 0.05)]},
  ":": {advance: 0.3, polys: [ellipse(0.12, 0.62, 0.05, 0.05), ellipse(0.12, 0.2, 0.05, 0.05)]},
  ";": {advance: 0.3, polys: [ellipse(0.12, 0.62, 0.05, 0.05), ribbon([[0.12, 0.22], [0.08, 0.02]], 0.08)]},
  "(": {advance: 0.36, polys: [ribbon(arc(0.28, 0.5, 0.16, 0.5, Math.PI * 0.55, Math.PI * 1.45), 0.08)]},
  ")": {advance: 0.36, polys: [ribbon(arc(0.06, 0.5, 0.16, 0.5, -Math.PI * 0.45, Math.PI * 0.45), 0.08)]},
  "\u00ab": {advance: 0.5, polys: [ribbon([[0.28, 0.7], [0.1, 0.5], [0.28, 0.3]], 0.07), ribbon([[0.44, 0.7], [0.26, 0.5], [0.44, 0.3]], 0.07)]},
  "\u00bb": {advance: 0.5, polys: [ribbon([[0.08, 0.7], [0.26, 0.5], [0.08, 0.3]], 0.07), ribbon([[0.24, 0.7], [0.42, 0.5], [0.24, 0.3]], 0.07)]},
  "\"": {advance: 0.4, polys: [ribbon([[0.1, 0.86], [0.08, 0.66]], 0.06), ribbon([[0.24, 0.86], [0.22, 0.66]], 0.06)]},
  "&": {advance: 0.72, polys: [ribbon(arc(0.28, 0.28, 0.18, 0.2, 0.2, Math.PI * 2.1), 0.09), ribbon([[0.16, 0.4], [0.48, 1], [0.36, 0.55], [0.58, 0]], 0.09)]},
  "/": {advance: 0.46, polys: [ribbon([[0.08, 0], [0.36, 1]], 0.08)]},
  "+": {advance: 0.58, polys: [box(0.24, 0.16, 0.1, 0.68), box(0.04, 0.44, 0.5, 0.1)]}
};

function accentPolys(kind, advance) {
  const x = Math.max(0.12, advance * 0.45);
  if (kind === "\u0301") return [ribbon([[x - 0.06, 1.08], [x + 0.08, 1.22]], 0.06)];
  if (kind === "\u0300") return [ribbon([[x + 0.08, 1.08], [x - 0.06, 1.22]], 0.06)];
  if (kind === "\u0302") return [ribbon([[x - 0.12, 1.08], [x, 1.24], [x + 0.12, 1.08]], 0.055)];
  if (kind === "\u0308") return [ellipse(x - 0.08, 1.16, 0.04, 0.04), ellipse(x + 0.08, 1.16, 0.04, 0.04)];
  if (kind === "\u0303") return [ribbon([[x - 0.12, 1.12], [x - 0.02, 1.2], [x + 0.08, 1.1], [x + 0.14, 1.16]], 0.05)];
  if (kind === "\u0327") return [ribbon([[x, -0.02], [x + 0.02, -0.12], [x + 0.1, -0.08]], 0.055)];
  return [];
}

function fromStrokes(lines, advance) {
  return {
    advance,
    polys: lines.map(line => (line.length === 4 && typeof line[0] === "number" ? line : ribbon(line, STEM)))
  };
}

function lookup(ch) {
  if (MARKS[ch]) return MARKS[ch];
  if (DIGITS[ch]) return DIGITS[ch];
  if (ch === "4" || ch === "6" || ch === "9" || ch === "0" || ch === "8") return specials(ch);
  const special = specials(ch);
  if (special) return special;
  if (STROKES[ch]) return fromStrokes(STROKES[ch], 0.72);
  if (LOWER[ch]) return LOWER[ch];
  return null;
}

function glyphOf(ch) {
  const decomposed = ch.normalize("NFD");
  const base = decomposed[0];
  const mark = decomposed.slice(1);
  const found = lookup(base);
  if (!found) return {advance: 0.4, polys: [box(0.08, 0, 0.24, 0.7)]};
  const polys = [...(found.polys || [])];
  const bowls = [...(found.bowls || [])];
  for (const item of mark) polys.push(...accentPolys(item, found.advance));
  return {advance: found.advance, polys, bowls};
}

function shapeFrom(THREE, points, hole) {
  const shape = new THREE.Shape();
  points.forEach((pt, index) => {
    if (index === 0) shape.moveTo(pt[0], pt[1]);
    else shape.lineTo(pt[0], pt[1]);
  });
  shape.closePath();
  if (hole && hole.length) {
    const path = new THREE.Path();
    hole.forEach((pt, index) => {
      if (index === 0) path.moveTo(pt[0], pt[1]);
      else path.lineTo(pt[0], pt[1]);
    });
    path.closePath();
    shape.holes.push(path);
  }
  return shape;
}

export function buildRaisedText(THREE, text, cap = 0.085, baseline = 0) {
  const parts = [];
  let cursor = 0;
  for (const ch of [...text.normalize("NFC")]) {
    const glyph = glyphOf(ch);
    const place = (shape) => {
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 2,
        curveSegments: 6,
        steps: 1
      });
      geom.scale(cap, cap, cap);
      geom.translate(cursor, baseline, 0);
      parts.push(geom);
    };
    for (const poly of glyph.polys || []) {
      if (!poly || poly.length < 3) continue;
      place(shapeFrom(THREE, poly));
    }
    for (const item of glyph.bowls || []) {
      if (!item.outer) continue;
      place(shapeFrom(THREE, item.outer, item.hole));
    }
    cursor += glyph.advance * cap;
  }
  return {parts, width: cursor};
}
