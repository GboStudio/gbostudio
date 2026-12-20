/* Run: node --test the-unreal-museum/tests/flush-frames.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import mix from '../gallery-mix.js';
import {originPose, galleryPose, hallPoses, bindOriginPoses, frameClearanceReport} from '../origin-hall-layout.mjs';
import {
  FRAME,
  enfiladeFrameLayout,
  frameAnchorX,
  frameWallGap,
  frameLocalToWorldX,
  commercialFrameZ,
  frameOuterHalfWidth,
  originPilasters,
  sameWallOverlap,
  LEGACY_FRAME_SIZE_M,
  wallInnerFaceX
} from '../origin-room-geometry.mjs';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');

function checkFlush(frame) {
  const gap = frameWallGap(frame.side, frame.anchorX);
  assert.ok(gap >= 0.01 - 1e-6 && gap <= 0.02 + 1e-6,
    frame.id + ' gap ' + gap.toFixed(4) + ' m is outside 1–2 cm');
  assert.equal(frame.anchorX, frameAnchorX(frame.side));
  const back = frameLocalToWorldX(frame.side, frame.anchorX, FRAME.backLocalZ);
  const art = frameLocalToWorldX(frame.side, frame.anchorX, FRAME.artLocalZ);
  assert.ok(Math.abs(art) < Math.abs(back) - 0.004, frame.id + ' does not face the room');
  const face = wallInnerFaceX(frame.side);
  const through = frame.side > 0 ? back - face : face - back;
  assert.ok(through < -0.009, frame.id + ' cuts the wall by ' + through);
}

test('every hanging frame sits 1–2 cm off its wall and faces the room', () => {
  const app = read('app.js');
  const sizes = app.match(/SLOT_SIZES=\[([^\]]+)\]/)[1]
    .split(',').map(s => s.replace(/['"\s]/g, ''));
  bindOriginPoses(mix.allWallSlots());
  const frames = [];
  for (const id of [0, 1, 2, 3]) {
    const [w, h] = LEGACY_FRAME_SIZE_M[sizes[id % sizes.length]];
    const pose = originPose({id});
    frames.push({
      id: 'partner-' + id,
      side: pose.side, w, h,
      z: pose.z,
      anchorX: frameAnchorX(pose.side),
      outerHalf: frameOuterHalfWidth(w, {plaque: true})
    });
  }
  for (const panel of mix.allWallSlots()) {
    const pose = originPose(panel);
    frames.push({
      id: panel.id,
      side: pose.side,
      w: panel.widthM,
      h: panel.heightM,
      z: pose.z,
      anchorX: frameAnchorX(pose.side),
      outerHalf: frameOuterHalfWidth(panel.widthM, {plaque: false})
    });
  }
  assert.equal(frames.length, 120);
  assert.equal(hallPoses().length, 12);
  const posts = originPilasters({length: 142});
  assert.ok(posts.length > 40);
  for (const frame of frames) {
    checkFlush(frame);
    for (const post of posts) {
      const overlap = sameWallOverlap(frame, post);
      assert.ok(overlap <= 0.001,
        frame.id + ' intersects a pilaster by ' + overlap.toFixed(3) + ' m at z ' + post.z.toFixed(2));
    }
  }
});

test('each enfilade back wall keeps one extra painting 1–2 cm off the wall', () => {
  const frames = enfiladeFrameLayout();
  assert.ok(frames.length >= 1);
  for (const frame of frames) {
    const gap = frame.wallFaceZ - frame.z;
    assert.ok(gap >= 0.01 - 1e-6 && gap <= 0.02 + 1e-6, frame.id + ' gap ' + gap);
    const clearOfDoor = frame.id === 'enfilade-0'
      ? frame.x + frame.w / 2 < 1.55
      : Math.abs(frame.x) - frame.w / 2 > 1.1;
    assert.ok(clearOfDoor, frame.id + ' blocks the doorway');
  }
  const look = read('origin-room-look.js');
  assert.match(look, /assets\/paintings\//);
  assert.match(look, /pd-01\.jpg/);
  for (let i = 1; i <= frames.length; i++) {
    const file = 'assets/paintings/pd-' + String(i).padStart(2, '0') + '.jpg';
    assert.ok(existsSync(new URL(file, root)), file);
  }
  assert.match(read('assets/paintings/CREDITS.md'), /domaine public|Public domain|Wikimedia/i);
});

test('the marble look is wired, and the progress bar no longer prints a length', () => {
  const engine = read('engine3d.js');
  const walk = read('walk.js');
  const look = read('origin-room-look.js');
  assert.match(look, /export const enabled = true/);
  assert.match(engine, /ORIGIN_ROOM_LOOK_ENABLED \? frameAnchorX\(side\) : side\*\(HALF-\.39\)/);
  assert.match(engine, /mouldedFrameGeometry/);
  assert.match(engine, /installOriginRoomLook/);
  assert.match(engine, /getPieces\(\)\.length\+" CRÉATIONS · "\+frees\+" PLACES LIBRES"/);
  assert.doesNotMatch(engine, /Math\.floor\(LENGTH\)\+" M/);
  assert.match(walk, /all\.length \+ " CRÉATIONS · " \+/);
  assert.doesNotMatch(walk, /Math\.floor\(length\) \+ " M/);
  assert.match(engine, /renderer\.toneMappingExposure = \.91/);
});

test('drawn frames after galleryPose never overlap another module', () => {
  const slots = mix.allWallSlots().map(slot => ({...slot}));
  const demo = {
    'M005-very_large-1': {title: 'After the Rain'},
    'M011-large-1': {title: 'Chair 04'},
    'M009-very_large-1': {title: 'Nocturne'},
    'M017-medium-1': {title: 'Ocean Interface'},
    'M015-normal-1': {title: 'Fold Lamp'},
    'M018-normal-1': {title: 'Wrong Fruit'}
  };
  for (const slot of slots) slot.piece = demo[slot.id] || null;
  bindOriginPoses(slots);
  const drawn = [];
  for (const slot of slots) {
    const pose = galleryPose(slot);
    if (!pose) {
      assert.ok(originPose(slot).z < 16.55, slot.id + ' vanished outside the closed hall');
      continue;
    }
    assert.ok(pose.z >= 16.55, slot.id + ' is drawn inside the closed hall');
    const half = slot.widthM / 2 + 0.03;
    drawn.push({
      id: slot.id,
      side: pose.side,
      z0: pose.z - half,
      z1: pose.z + half,
      y0: pose.y - slot.heightM / 2 - 0.03,
      y1: pose.y + slot.heightM / 2 + 0.03
    });
  }
  assert.equal(drawn.length, 104);
  let overlaps = 0;
  for (let i = 0; i < drawn.length; i++) {
    for (let j = i + 1; j < drawn.length; j++) {
      if (drawn[i].side !== drawn[j].side) continue;
      const along = Math.min(drawn[i].z1, drawn[j].z1) - Math.max(drawn[i].z0, drawn[j].z0);
      const rise = Math.min(drawn[i].y1, drawn[j].y1) - Math.max(drawn[i].y0, drawn[j].y0);
      if (along > 0.001 && rise > 0.001) {
        overlaps += 1;
        assert.fail(drawn[i].id + ' overlaps ' + drawn[j].id + ' by ' + along.toFixed(3) + ' m');
      }
    }
  }
  assert.equal(overlaps, 0);
  const report = frameClearanceReport(slots);
  const frameHits = (report.items || []).filter(item => item.kind === 'cadre' || item.kind === 'lumiere');
  assert.equal(frameHits.length, 0, JSON.stringify(frameHits));
  const engine = read('engine3d.js');
  const app = read('app.js');
  assert.match(engine, /galleryPose as drawnGalleryPose/);
  assert.doesNotMatch(engine, /pose\.side<0\?26\.4:28\.2/);
  assert.match(engine, /const pose=galleryPose\(slot\);/);
  assert.match(app, /slot:'M011-large-1'/);
  assert.match(app, /slot:'M017-medium-1'/);
  assert.doesNotMatch(app, /\[4,5,8,11,14,17\]/);
});
