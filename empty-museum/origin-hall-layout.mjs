/**
 * Entrance hall of three bays, then the remaining slots in the rooms behind.
 * Slot ids do not change. Only the world position of the origin-room look changes.
 */
import { commercialFrameZ, FRAME, ENFILADE, originPilasters } from "./origin-room-geometry.mjs";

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
const MOULD = FRAME.lip + FRAME.bevelSize;
const PACK_MARGIN = 0.12;
let fitCache = null;

function wallGaps(side) {
  const cuts = [];
  for (const z of ENFILADE.zs) cuts.push([z - ENFILADE.thickness / 2, z + ENFILADE.thickness / 2]);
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
    const minX = Math.min(...group.slots.map(slot => slot.xM));
    const maxX = Math.max(...group.slots.map(slot => slot.xM + slot.widthM));
    group.minX = minX;
    group.span = maxX - minX + 2 * MOULD;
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
        const margin = (gap[1] - gap[0] - span) / (trial.length + 1);
        if (margin < PACK_MARGIN) break;
        bucket.push(list[index]);
        index += 1;
      }
      if (!bucket.length) continue;
      const span = bucket.reduce((sum, group) => sum + group.span, 0);
      const margin = (gap[1] - gap[0] - span) / (bucket.length + 1);
      let cursor = gap[0] + margin;
      for (const group of bucket) {
        for (const slot of group.slots) {
          const z = cursor + MOULD + (slot.xM - group.minX) + slot.widthM / 2;
          const y = HANG_Y + (slot.yM + slot.heightM / 2) - 1.2;
          fitted.set(slot.id, {side, z, y, margin});
        }
        cursor += group.span + margin;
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

export function frameClearanceReport(slots) {
  const list = slots && slots.length ? slots : commercialSlots;
  if (slots && slots.length) bindOriginPoses(slots);
  const posts = originPilasters({length: 142});
  const overlaps = [];
  const margins = [];
  for (const slot of list) {
    if (!Number.isInteger(slot.parentBayId)) continue;
    const pose = originPose(slot);
    if (!pose) continue;
    const half = slot.widthM / 2 + MOULD;
    const z0 = pose.z - half;
    const z1 = pose.z + half;
    const saved = fitCache && fitCache.get(slot.id);
    if (saved) margins.push({id: slot.id, marginM: +saved.margin.toFixed(3), y: +pose.y.toFixed(3), z: +pose.z.toFixed(3), side: pose.side});
    for (const z of ENFILADE.zs) {
      const overlap = Math.min(z1, z + ENFILADE.thickness / 2) - Math.max(z0, z - ENFILADE.thickness / 2);
      if (overlap > 0.001) overlaps.push({id: slot.id, kind: "separation", at: z, overlapM: +overlap.toFixed(3)});
    }
    for (const post of posts) {
      if (post.side !== pose.side) continue;
      const overlap = Math.min(z1, post.z + post.along / 2) - Math.max(z0, post.z - post.along / 2);
      if (overlap > 0.001) overlaps.push({id: slot.id, kind: "pilaster", at: +post.z.toFixed(2), overlapM: +overlap.toFixed(3)});
    }
  }
  return {
    overlaps: overlaps.length,
    items: overlaps,
    minMarginM: margins.length ? Math.min(...margins.map(item => item.marginM)) : null,
    margins
  };
}

export function rearBayCount() {
  return rearMap().size;
}
