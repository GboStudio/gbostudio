/**
 * Raised letters for the museum signs.
 * The outlines come from Dream Orphans Regular (Ray Larabie, Typodermic, CC0).
 * Cormorant Garamond and Inter in assets/fonts stay unused: they are SIL OFL.
 * Change the words in MUSEUM_MESSAGES inside museum-objects.js.
 * Credit: empty-museum/assets/fonts/CREDITS.md.
 */
import {CC0_FONT} from "./assets/fonts/dream-orphans.js?v=20261218cc0";

function contourPath(THREE, commands) {
  const path = new THREE.Path();
  for (const [op, data] of commands) {
    if (op === "M") path.moveTo(data[0] / 1000, data[1] / 1000);
    else if (op === "L") path.lineTo(data[0] / 1000, data[1] / 1000);
    else if (op === "Q") path.quadraticCurveTo(data[0] / 1000, data[1] / 1000, data[2] / 1000, data[3] / 1000);
    else if (op === "C") path.bezierCurveTo(data[0] / 1000, data[1] / 1000, data[2] / 1000, data[3] / 1000, data[4] / 1000, data[5] / 1000);
  }
  return path;
}

function contains(path, point) {
  const pts = path.getPoints(28);
  let crossings = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if ((a.y > point.y) === (b.y > point.y)) continue;
    const x = a.x + (b.x - a.x) * ((point.y - a.y) / (b.y - a.y));
    if (point.x < x) crossings++;
  }
  return crossings % 2 === 1;
}

function shapeFrom(THREE, outer, holes) {
  const shape = new THREE.Shape();
  shape.curves = outer.curves.slice();
  shape.currentPoint.copy(outer.currentPoint);
  for (const hole of holes) {
    const path = new THREE.Path();
    path.curves = hole.curves.slice();
    path.currentPoint.copy(hole.currentPoint);
    shape.holes.push(path);
  }
  return shape;
}

export function buildRaisedText(THREE, text, cap = 0.085, baseline = 0) {
  const parts = [];
  let cursor = 0;
  const glyphs = CC0_FONT.glyphs;
  for (const ch of [...text.normalize("NFC")]) {
    if (ch === " " || ch === "\n") {
      cursor += (ch === " " ? (glyphs[" "]?.a || 0.28) : 0) * cap;
      continue;
    }
    const glyph = glyphs[ch];
    if (!glyph) {
      cursor += 0.4 * cap;
      continue;
    }
    const paths = (glyph.c || []).map(commands => contourPath(THREE, commands)).filter(path => path.curves.length);
    const holes = new Map();
    const isHole = new Set();
    paths.forEach((path, index) => {
      const probe = path.getPoints(6)[0];
      if (!probe) return;
      let parent = -1;
      let parentArea = Infinity;
      paths.forEach((other, otherIndex) => {
        if (otherIndex === index) return;
        const box = other.getPoints(8);
        if (!box.length || !contains(other, probe)) return;
        let area = 0;
        for (let i = 0; i < box.length; i++) {
          const a = box[i];
          const b = box[(i + 1) % box.length];
          area += Math.abs(a.x * b.y - b.x * a.y);
        }
        if (area < parentArea) {
          parent = otherIndex;
          parentArea = area;
        }
      });
      if (parent >= 0) {
        isHole.add(index);
        if (!holes.has(parent)) holes.set(parent, []);
        holes.get(parent).push(path);
      }
    });
    paths.forEach((path, index) => {
      if (isHole.has(index)) return;
      const shape = shapeFrom(THREE, path, holes.get(index) || []);
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.008,
        bevelSegments: 1,
        curveSegments: 8,
        steps: 1
      });
      geom.scale(cap, cap, cap);
      geom.translate(cursor, baseline, 0);
      parts.push(geom);
    });
    cursor += glyph.a * cap;
  }
  return {parts, width: cursor};
}
