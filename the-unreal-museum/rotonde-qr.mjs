/**
 * Un code à scanner (QR), dessiné dans la page : aucune bibliothèque, aucun service, rien d’envoyé. Il porte une
 * adresse — celle du tableau, du mur ou du musée — pour qu’une affiche imprimée ou vue sur un autre écran y
 * ramène. Mode octets, correction moyenne (M), versions 1 à 6 (jusqu’à 106 octets) : assez pour un lien du musée.
 */

/** Par version : octets de données par bloc, nombre de blocs, octets de correction par bloc (niveau M). */
const VERSIONS = [null, [16, 1, 10], [28, 1, 16], [44, 1, 26], [32, 2, 18], [43, 2, 24], [27, 4, 16]];

/** Le plus long texte (en octets UTF-8) qu’un code de ce module peut porter. */
export const QR_MAX_BYTES = 106;

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 256) x ^= 285;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

/** Octets de correction (Reed-Solomon) d’un bloc de données. */
function correction(data, count) {
  let poly = [1];
  for (let i = 0; i < count; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= poly[j] ? EXP[LOG[poly[j]] + i] : 0;
    }
    poly = next;
  }
  const rest = new Array(count).fill(0);
  for (const byte of data) {
    const lead = byte ^ rest.shift();
    rest.push(0);
    if (lead) for (let i = 0; i < count; i++) rest[i] ^= EXP[LOG[poly[i + 1]] + LOG[lead]];
  }
  return rest;
}

/** Les quinze bits de format (niveau M, masque `mask`). */
function formatBits(mask) {
  let rest = mask << 10;
  for (let i = 14; i >= 10; i--) if (rest >> i & 1) rest ^= 1335 << i - 10;
  return (mask << 10 | rest) ^ 21522;
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  x => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => x * y % 2 + x * y % 3 === 0,
  (x, y) => (x * y % 2 + x * y % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0
];

/** Ce qu’un masque coûte à la lecture : suites de cinq cases égales, carrés pleins, déséquilibre du noir. */
function penalty(grid, size) {
  let cost = 0;
  let dark = 0;
  for (let y = 0; y < size; y++) {
    for (const row of [true, false]) {
      let run = 1;
      for (let x = 1; x < size; x++) {
        const same = row ? grid[y][x] === grid[y][x - 1] : grid[x][y] === grid[x - 1][y];
        run = same ? run + 1 : 1;
        if (run === 5) cost += 3;
        else if (run > 5) cost++;
      }
    }
    for (let x = 0; x < size; x++) {
      if (grid[y][x]) dark++;
      if (x && y && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y - 1][x - 1]) cost += 3;
    }
  }
  return cost + Math.floor(Math.abs(dark * 20 / (size * size) - 10)) * 10;
}

/**
 * La grille d’un code : un tableau de lignes de booléens (vrai = case sombre), sans sa marge. Rend `null` si le
 * texte est vide ou trop long (`QR_MAX_BYTES`).
 */
export function qrGrid(text) {
  const bytes = [...new TextEncoder().encode(String(text ?? ""))];
  const version = VERSIONS.findIndex(spec => spec && spec[0] * spec[1] - 2 >= bytes.length);
  if (!bytes.length || version < 1) return null;
  const [perBlock, blocks, extra] = VERSIONS[version];
  const size = 17 + 4 * version;

  // Les données : mode octets, longueur, octets, fin, puis remplissage.
  const bits = [];
  const put = (value, length) => {
    for (let i = length - 1; i >= 0; i--) bits.push(value >> i & 1);
  };
  put(4, 4);
  put(bytes.length, 8);
  for (const byte of bytes) put(byte, 8);
  const room = perBlock * blocks * 8;
  put(0, Math.min(4, room - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 236; bits.length < room; pad ^= 253) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((sum, bit) => sum << 1 | bit, 0));

  // Les blocs, leur correction, puis l’entrelacement.
  const parts = [];
  for (let b = 0; b < blocks; b++) {
    const block = data.slice(b * perBlock, (b + 1) * perBlock);
    parts.push([block, correction(block, extra)]);
  }
  const stream = [];
  for (let i = 0; i < perBlock; i++) for (const part of parts) stream.push(part[0][i]);
  for (let i = 0; i < extra; i++) for (const part of parts) stream.push(part[1][i]);

  // Les motifs fixes : trois repères, la synchronisation, l’alignement, la case sombre.
  const grid = Array.from({length: size}, () => new Array(size).fill(false));
  const taken = Array.from({length: size}, () => new Array(size).fill(false));
  const set = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    grid[y][x] = dark;
    taken[y][x] = true;
  };
  for (const [fx, fy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        set(fx + dx, fy + dy, ring <= 1 || ring === 3);
      }
    }
  }
  for (let i = 8; i < size - 8; i++) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  if (version > 1) {
    const centre = size - 7;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(centre + dx, centre + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  set(8, size - 8, true);
  // La place des bits de format, réservée avant de poser les données.
  const formatCells = [];
  for (let i = 0; i < 15; i++) {
    const first = i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8];
    const second = i < 8 ? [size - 1 - i, 8] : [8, size - 15 + i];
    formatCells.push([first, second]);
    taken[first[1]][first[0]] = true;
    taken[second[1]][second[0]] = true;
  }

  // Les données, en zigzag depuis le coin du bas à droite.
  const cells = [];
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let step = 0; step < size; step++) {
      const y = up ? size - 1 - step : step;
      for (const x of [right, right - 1]) if (!taken[y][x]) cells.push([x, y]);
    }
  }
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const trial = grid.map(row => row.slice());
    cells.forEach(([x, y], index) => {
      const bit = index < stream.length * 8 ? stream[index >> 3] >> 7 - (index & 7) & 1 : 0;
      trial[y][x] = Boolean(bit) !== MASKS[mask](x, y);
    });
    const format = formatBits(mask);
    formatCells.forEach(([first, second], i) => {
      const dark = Boolean(format >> i & 1);
      trial[first[1]][first[0]] = dark;
      trial[second[1]][second[0]] = dark;
    });
    const cost = penalty(trial, size);
    if (!best || cost < best.cost) best = {cost, grid: trial};
  }
  return best.grid;
}

/**
 * Dessine le code dans un carré de côté `side`, coin haut gauche en (x, y), sur un fond clair avec sa marge de
 * quatre cases. Rend faux (et ne dessine rien) si le texte ne tient pas dans un code.
 */
export function drawQr(ctx, text, x, y, side, {dark = "#14110d", light = "#f7f1e3"} = {}) {
  const grid = qrGrid(text);
  if (!grid) return false;
  const cell = side / (grid.length + 8);
  ctx.fillStyle = light;
  ctx.fillRect(x, y, side, side);
  ctx.fillStyle = dark;
  grid.forEach((row, gy) => row.forEach((on, gx) => {
    if (on) ctx.fillRect(Math.floor(x + (gx + 4) * cell), Math.floor(y + (gy + 4) * cell), Math.ceil(cell), Math.ceil(cell));
  }));
  return true;
}

/**
 * Pose le code sur une affiche (sous ses textes, au milieu, dans la marge du bas) : le premier des liens qui tient dans un code. Une
 * affiche imprimée, ou vue sur l’écran d’un autre, ramène ainsi au tableau, au mur ou au musée. Rend le lien posé.
 */
export function stampPosterQr(ctx, width, height, ...links) {
  const side = Math.round(width * 0.158);
  const x = Math.round((width - side) / 2);
  const y = Math.round(height * 0.868);
  for (const link of links) {
    if (link && drawQr(ctx, link, x, y, side)) {
      ctx.strokeStyle = "rgba(227,194,122,0.85)";
      ctx.lineWidth = Math.max(2, width * 0.003);
      ctx.strokeRect(x, y, side, side);
      return link;
    }
  }
  return "";
}
