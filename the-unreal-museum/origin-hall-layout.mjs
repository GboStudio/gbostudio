/**
 * Entrance hall of three bays, then the remaining slots in the rooms behind.
 * Slot ids do not change. Only the world position of the origin-room look changes.
 */
import { commercialFrameZ, ENFILADE, originPilasters, PILASTER, LEGACY_PLAQUE, LEGACY_FRAME_SIZE_M, MOULD_OVERHANG, GROUP_GAP, PILASTER_MARGIN_MIN } from "./origin-room-geometry.mjs?v=20261220fin3d1";

export const HALL_END_Z = 16.55;

export function canDecorateSlot(slot) {
  return Boolean(slot && slot.isCommercial && !slot.piece && !slot.reservedForAds);
}
export const HALL_DOOR = Object.freeze({ x0: 1.55, x1: 3.65 });

const BAY = [6.05, 10.0, 14.05];

let commercialSlots = [];

export function bindOriginPoses(slots) {
  commercialSlots = (slots || []).filter(slot => Number.isInteger(slot.parentBayId));
  hallCache = null;
  rearCache = null;
  fitCache = null;
}

function commercialByBay() {
  const byBay = new Map();
  for (const slot of commercialSlots) {
    if (!byBay.has(slot.parentBayId)) byBay.set(slot.parentBayId, []);
    byBay.get(slot.parentBayId).push(slot);
  }
  for (const list of byBay.values()) list.sort((a, b) => a.ordinal - b.ordinal);
  return byBay;
}

function pose(slot, side, z, y) {
  return {
    id: slot.id,
    side,
    z,
    y,
    widthM: slot.widthM,
    heightM: slot.heightM,
    parentBayId: slot.parentBayId
  };
}

let hallCache = null;

/** Twelve wall slots inside the entrance hall, two or three per bay per side. */
export function hallPoses() {
  if (hallCache) return hallCache;
  if (!commercialSlots.length) return [];
  const byBay = commercialByBay();
  const bay5 = byBay.get(5);
  const bay7 = byBay.get(7);
  const bay11 = byBay.get(11);
  const yLarge = 2.05;
  const ySmall = 1.72;
  hallCache = [
    { id: 0, partner: true, side: -1, z: BAY[0], y: 2.1, widthM: 2.36, heightM: 1.6 },
    { id: 1, partner: true, side: 1, z: BAY[0], y: 2.1, widthM: 1.42, heightM: 2.15 },
    pose(bay5[0], -1, BAY[1] - 0.78, yLarge),
    pose(bay5[1], -1, BAY[1] + 0.78, yLarge),
    pose(bay7[0], 1, BAY[1] - 0.78, yLarge),
    pose(bay7[1], 1, BAY[1] + 0.78, yLarge),
    pose(bay11[0], -1, BAY[2] - 0.9, ySmall),
    pose(bay11[1], -1, BAY[2], ySmall),
    pose(bay11[2], -1, BAY[2] + 0.9, ySmall),
    pose(bay11[3], 1, BAY[2] - 0.9, ySmall),
    pose(bay11[4], 1, BAY[2], ySmall),
    pose(bay11[5], 1, BAY[2] + 0.9, ySmall)
  ];
  return hallCache;
}

function hallIds() {
  return new Set(hallPoses().map(item => item.id));
}

function rearCenters() {
  const used = new Set([5, 7]);
  const bays = [];
  for (const slot of commercialSlots) {
    if (hallIds().has(slot.id) || used.has(slot.parentBayId)) continue;
    if (!bays.includes(slot.parentBayId)) bays.push(slot.parentBayId);
  }
  bays.sort((a, b) => a - b);
  const map = new Map();
  bays.forEach((bay, index) => map.set(bay, 24.6 + index * 3.5));
  return map;
}

let rearCache = null;
function rearMap() {
  if (!rearCache) rearCache = rearCenters();
  return rearCache;
}

const HANG_Y = 1.6;
const MOULD = MOULD_OVERHANG;
// A 4-column group with a 3 cm moulding and a 3 cm gap fills a 3,20 m bay
// with 12,25 cm left against each layout pilaster. The kit mesh sits 2 cm
// further in, so the visible margin stays about 10 cm, above the 6 cm floor.
const PACK_MARGIN = 0.1225;
const PARTITION_HALF = ENFILADE.thickness / 2;
const PILASTER_MESH_HALF = 0.17;
const PIER_HALF = 0.32;
const PLINTH_TOP = 0.18;
const CORNICE_BOTTOM = 5.86;
const PANEL_WIDE = 4.08;
const PANEL_NARROW = 0.92;
let fitCache = null;

function panelStiles(side) {
  const zs = originPilasters({length: 142}).filter(post => post.side === side).map(post => post.z).sort((a, b) => a - b);
  const stiles = [];
  for (let i = 0; i < zs.length - 1; i++) {
    const start = zs[i] + PILASTER.along / 2;
    const end = zs[i + 1] - PILASTER.along / 2;
    const width = end - start;
    if (width < 0.4) continue;
    const wide = Math.abs(width - PANEL_WIDE) <= Math.abs(width - PANEL_NARROW);
    const nominal = wide ? PANEL_WIDE : PANEL_NARROW;
    const border = wide ? 0.08 : 0.055;
    const inset = (border / 2 + border * 0.62) * (width / nominal);
    const half = width / 2;
    const center = (start + end) / 2;
    stiles.push([center - half, center - half + inset]);
    stiles.push([center + half - inset, center + half]);
  }
  return stiles;
}

const PARTNER_SIZE = ["landscape", "portrait", "mini", "wide"];

function partnerIntervals(side) {
  const blocks = [];
  for (let id = 0; id < 4; id++) {
    const pose = legacyPose({id});
    if (!pose || pose.side !== side) continue;
    const width = LEGACY_FRAME_SIZE_M[PARTNER_SIZE[id]][0];
    const half = width / 2 + LEGACY_PLAQUE.gap + LEGACY_PLAQUE.width;
    blocks.push({id, a: pose.z - half, b: pose.z + half});
  }
  return blocks;
}

function wallGaps(side) {
  const cuts = [];
  for (const z of ENFILADE.zs) cuts.push([z - PARTITION_HALF, z + PARTITION_HALF]);
  for (const block of partnerIntervals(side)) cuts.push([block.a, block.b]);
  for (const post of originPilasters({length: 142})) {
    if (post.side === side) cuts.push([post.z - post.along / 2, post.z + post.along / 2]);
  }
  cuts.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const cut of cuts) {
    if (!merged.length || cut[0] > merged[merged.length - 1][1] + 1e-4) merged.push([cut[0], cut[1]]);
    else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], cut[1]);
  }
  const free = [];
  let cursor = 1.2;
  for (const [start, end] of merged) {
    if (start > cursor + 1e-3) free.push([cursor, start]);
    cursor = Math.max(cursor, end);
  }
  if (cursor < 139.2) free.push([cursor, 139.2]);
  return free;
}

function legacyPose(slot) {
  if (slot == null) return null;
  if (Number.isInteger(slot.id) && slot.id < 4 && !slot.isCommercial) {
    const hall = hallPoses().find(item => item.partner && item.id === slot.id);
    if (hall) return { side: hall.side, z: hall.z, y: hall.y };
    const side = slot.id % 2 ? 1 : -1;
    return { side, z: slot.id === 2 ? 20.4 : 20.4, y: 2.1 };
  }
  const hall = hallPoses().find(item => !item.partner && item.id === slot.id);
  if (hall) return { side: hall.side, z: hall.z, y: hall.y };
  if (!Number.isInteger(slot.parentBayId)) return null;
  const center = rearMap().get(slot.parentBayId);
  if (center == null) return null;
  const side = slot.parentBayId % 2 ? 1 : -1;
  return {
    side,
    z: commercialFrameZ({ ...slot, side, z: center }),
    y: 0.9 + slot.yM + slot.heightM / 2
  };
}

function trackLayout(slots, key) {
  const tracks = [];
  for (const slot of slots) {
    const at = slot[key];
    if (tracks.some(track => Math.abs(track.at - at) < 1e-4)) continue;
    tracks.push({at, size: key === "xM" ? slot.widthM : slot.heightM});
  }
  tracks.sort((a, b) => a.at - b.at);
  let cursor = 0;
  for (const track of tracks) {
    track.center = cursor + MOULD + track.size / 2;
    cursor += track.size + MOULD * 2 + GROUP_GAP;
  }
  return {tracks, span: cursor - GROUP_GAP};
}

function buildFit() {
  const groups = new Map();
  for (const slot of commercialSlots) {
    const pose = legacyPose(slot);
    if (!pose || !Number.isInteger(slot.parentBayId)) continue;
    const key = slot.parentBayId + ":" + pose.side;
    if (!groups.has(key)) groups.set(key, {side: pose.side, slots: [], zs: []});
    const group = groups.get(key);
    group.slots.push(slot);
    group.zs.push(pose.z);
  }
  for (const group of groups.values()) {
    group.along = trackLayout(group.slots, "xM");
    group.rise = trackLayout(group.slots, "yM");
    group.span = group.along.span;
    const zs = group.zs.slice().sort((a, b) => a - b);
    group.median = zs[Math.floor((zs.length - 1) / 2)];
  }
  const fitted = new Map();
  for (const side of [-1, 1]) {
    const list = [...groups.values()].filter(group => group.side === side).sort((a, b) => a.median - b.median);
    let index = 0;
    for (const gap of wallGaps(side)) {
      const bucket = [];
      while (index < list.length) {
        const trial = bucket.concat([list[index]]);
        const span = trial.reduce((sum, group) => sum + group.span, 0);
        if (span + (trial.length + 1) * PACK_MARGIN > gap[1] - gap[0] + 1e-4) break;
        bucket.push(list[index]);
        index += 1;
      }
      if (!bucket.length) continue;
      let cursor = gap[0] + PACK_MARGIN;
      for (const group of bucket) {
        for (const slot of group.slots) {
          const column = group.along.tracks.find(track => Math.abs(track.at - slot.xM) < 1e-4);
          const row = group.rise.tracks.find(track => Math.abs(track.at - slot.yM) < 1e-4);
          const z = cursor + column.center;
          const y = HANG_Y + row.center - group.rise.span / 2;
          fitted.set(slot.id, {side, z, y, margin: PACK_MARGIN, groupY: HANG_Y});
        }
        cursor += group.span + PACK_MARGIN;
      }
    }
  }
  return fitted;
}

function fittedPose(slot) {
  if (!fitCache) fitCache = buildFit();
  const pose = slot && fitCache.get(slot.id);
  return pose ? {side: pose.side, z: pose.z, y: pose.y} : null;
}

export function originPose(slot) {
  const fitted = fittedPose(slot);
  if (fitted) return fitted;
  return legacyPose(slot);
}

/** Drawn pose in the large gallery. Closed-hall frames stay in the inventory
 *  but are never relocated onto another module. */
export function galleryPose(slot) {
  const pose = originPose(slot);
  if (!pose) return null;
  if (pose.z < HALL_END_Z) return null;
  return pose;
}

function overlapSpan(z0, z1, a, b) {
  return Math.min(z1, b) - Math.max(z0, a);
}

function separation(z0, z1, a, b) {
  if (z1 <= a) return a - z1;
  if (z0 >= b) return z0 - b;
  return -overlapSpan(z0, z1, a, b);
}

function boxGap(a, b) {
  const along = Math.max(a.z0, b.z0) - Math.min(a.z1, b.z1);
  const rise = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
  if (along < 0 && rise < 0) return Math.max(along, rise);
  if (along < 0) return rise;
  if (rise < 0) return along;
  return Math.hypot(along, rise);
}

export function frameClearanceReport(slots) {
  const list = slots && slots.length ? slots : commercialSlots;
  if (slots && slots.length) bindOriginPoses(slots);
  const posts = originPilasters({length: 142});
  const overlaps = [];
  const margins = [];
  const tested = [
    "cloison réelle (±0,25 m)",
    "pilastre du kit (±0,17 m)",
    "piédroit profond (±0,32 m)",
    "montant de panneau",
    "plinthe",
    "corniche",
    "bande lumineuse (largeur du cadre)",
    "cartel partenaire",
    "écart de 3 cm entre moulures d'un même groupe",
    "marge de 6 cm contre le pilastre"
  ];
  const frames = [];
  const pilasterMargins = [];
  for (const slot of list) {
    if (!Number.isInteger(slot.parentBayId)) continue;
    const pose = galleryPose(slot);
    if (!pose) continue;
    const half = slot.widthM / 2 + MOULD;
    const art = slot.widthM / 2;
    const z0 = pose.z - half;
    const z1 = pose.z + half;
    const y0 = pose.y - slot.heightM / 2 - MOULD;
    const y1 = pose.y + slot.heightM / 2 + MOULD;
    const saved = fitCache && fitCache.get(slot.id);
    if (saved) margins.push({
      id: slot.id, marginM: saved.margin, y: +pose.y.toFixed(3), groupY: saved.groupY,
      z: +pose.z.toFixed(3), side: pose.side, bottomM: +y0.toFixed(3), topM: +y1.toFixed(3)
    });
    let nearestPilaster = Infinity;
    for (const post of posts) {
      if (post.side !== pose.side) continue;
      nearestPilaster = Math.min(nearestPilaster, separation(z0, z1, post.z - PILASTER_MESH_HALF, post.z + PILASTER_MESH_HALF));
    }
    if (Number.isFinite(nearestPilaster)) {
      pilasterMargins.push(nearestPilaster);
      if (nearestPilaster < PILASTER_MARGIN_MIN - 1e-4) {
        overlaps.push({id: slot.id, kind: "marge-pilastre", overlapM: +(PILASTER_MARGIN_MIN - nearestPilaster).toFixed(3), marginM: +nearestPilaster.toFixed(3)});
      }
    }
    frames.push({
      id: slot.id, side: pose.side, bay: slot.parentBayId,
      z0, z1, art0: pose.z - art, art1: pose.z + art, y0, y1
    });
    for (const z of ENFILADE.zs) {
      const overlap = overlapSpan(z0, z1, z - PARTITION_HALF, z + PARTITION_HALF);
      if (overlap > 0.001) overlaps.push({id: slot.id, kind: "cloison", at: z, overlapM: +overlap.toFixed(3)});
    }
    for (const post of posts) {
      if (post.side !== pose.side) continue;
      const mesh = overlapSpan(z0, z1, post.z - PILASTER_MESH_HALF, post.z + PILASTER_MESH_HALF);
      if (mesh > 0.001) overlaps.push({id: slot.id, kind: "pilastre", at: +post.z.toFixed(2), overlapM: +mesh.toFixed(3)});
      if (post.z < 24) {
        const pier = overlapSpan(z0, z1, post.z - PIER_HALF, post.z + PIER_HALF);
        if (pier > 0.001) overlaps.push({id: slot.id, kind: "piedroit", at: +post.z.toFixed(2), overlapM: +pier.toFixed(3)});
      }
    }
    for (const [a, b] of panelStiles(pose.side)) {
      const stile = overlapSpan(z0, z1, a, b);
      if (stile > 0.001) overlaps.push({id: slot.id, kind: "montant", overlapM: +stile.toFixed(3)});
    }
    if (y0 < PLINTH_TOP + 0.001) overlaps.push({id: slot.id, kind: "plinthe", overlapM: +(PLINTH_TOP - y0).toFixed(3)});
    if (y1 > CORNICE_BOTTOM - 0.001) overlaps.push({id: slot.id, kind: "corniche", overlapM: +(y1 - CORNICE_BOTTOM).toFixed(3)});
  }
  const groupGaps = [];
  for (let i = 0; i < frames.length; i++) {
    for (let j = i + 1; j < frames.length; j++) {
      if (frames[i].side !== frames[j].side) continue;
      if (frames[i].bay === frames[j].bay) {
        const gap = boxGap(frames[i], frames[j]);
        groupGaps.push(gap);
        if (gap < GROUP_GAP - 1e-4) {
          overlaps.push({id: frames[i].id, kind: "ecart", other: frames[j].id, gapM: +gap.toFixed(3), overlapM: +(GROUP_GAP - gap).toFixed(3)});
        }
      }
      const along = overlapSpan(frames[i].z0, frames[i].z1, frames[j].z0, frames[j].z1);
      const rise = overlapSpan(frames[i].y0, frames[i].y1, frames[j].y0, frames[j].y1);
      if (along > 0.001 && rise > 0.001) {
        overlaps.push({id: frames[i].id, kind: "cadre", other: frames[j].id, overlapM: +Math.min(along, rise).toFixed(3)});
      }
      const sameRow = rise > 0.05;
      if (!sameRow) continue;
      const light = overlapSpan(frames[i].art0, frames[i].art1, frames[j].art0, frames[j].art1);
      if (light > 0.001) overlaps.push({id: frames[i].id, kind: "lumiere", other: frames[j].id, overlapM: +light.toFixed(3)});
    }
  }
  for (const side of [-1, 1]) {
    for (const block of partnerIntervals(side)) {
      for (const frame of frames) {
        if (frame.side !== side) continue;
        const hit = overlapSpan(frame.z0, frame.z1, block.a, block.b);
        if (hit > 0.001) overlaps.push({id: frame.id, kind: "cartel", at: block.id, overlapM: +hit.toFixed(3)});
      }
    }
  }
  const marginValues = margins.map(item => item.marginM);
  return {
    overlaps: overlaps.length,
    items: overlaps,
    tested,
    regularMarginM: PACK_MARGIN,
    minMarginM: marginValues.length ? Math.min(...marginValues) : null,
    maxMarginM: marginValues.length ? Math.max(...marginValues) : null,
    mouldOverhangM: MOULD,
    groupGapFloorM: GROUP_GAP,
    pilasterMarginFloorM: PILASTER_MARGIN_MIN,
    minGroupGapM: groupGaps.length ? Math.min(...groupGaps) : null,
    minPilasterMarginM: pilasterMargins.length ? Math.min(...pilasterMargins) : null,
    frames: margins.length,
    margins
  };
}

export function rearBayCount() {
  return rearMap().size;
}
