import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWingFrameTexels,
  computeWingAnimState,
  drawArticulatedWings25D,
  isRedesignedWingItem,
  resolveWingKind,
  WING_FRAME_COUNT,
  WING_GRID_H,
  WING_GRID_W,
} from './wearableWings25D.ts';

const WING_IDS = [404, 410, 411, 412, 413] as const;

function createPixelMockCtx() {
  const ops: string[] = [];
  const noop = () => {};
  const ctx = {
    fillStyle: '#000000',
    globalAlpha: 1,
    imageSmoothingEnabled: false,
    save: () => ops.push('save'),
    restore: () => ops.push('restore'),
    fillRect: () => ops.push('fillRect'),
    drawImage: () => ops.push('drawImage'),
    clearRect: noop,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, ops };
}

test('isRedesignedWingItem and resolveWingKind map all 5 wing IDs accurately', () => {
  const expected: Record<number, string> = {
    404: 'aether',
    410: 'dragon_bone',
    411: 'angel',
    412: 'demonic',
    413: 'stellar',
  };
  for (const id of WING_IDS) {
    assert.equal(isRedesignedWingItem(id), true, `expected ${id} to be a redesigned wing`);
    assert.equal(resolveWingKind(id), expected[id]);
  }
  for (const nonWing of [undefined, 0, 1, 405, 414, 429, 439, 473]) {
    assert.equal(isRedesignedWingItem(nonWing), false, `expected ${nonWing} not to be a wing`);
    assert.equal(resolveWingKind(nonWing), null);
  }
});

test('computeWingAnimState returns distinct, finite physics-coupled pixel frames (0..5)', () => {
  for (const id of WING_IDS) {
    const stat = computeWingAnimState(id, 500, true, 0, 0, false, true);
    const idle = computeWingAnimState(id, 500, true, 0, 0, false, false);
    const land = computeWingAnimState(id, 500, true, 0, 0, true, false);
    const ascentA = computeWingAnimState(id, 100, false, -220, 40, false, false);
    const ascentB = computeWingAnimState(id, 300, false, -220, 40, false, false);
    const hover = computeWingAnimState(id, 500, false, 0, 0, false, false);
    const glide = computeWingAnimState(id, 500, false, 240, 60, false, false);

    for (const st of [stat, idle, land, ascentA, ascentB, hover, glide]) {
      assert.ok(
        Number.isInteger(st.frameIndex) && st.frameIndex >= 0 && st.frameIndex < WING_FRAME_COUNT,
        `invalid frameIndex ${st.frameIndex} for wing ${id}`
      );
      for (const val of Object.values(st)) {
        assert.equal(Number.isFinite(val), true, `non-finite state field for wing ${id}`);
      }
    }

    assert.equal(stat.frameIndex, 1);
    assert.equal(land.frameIndex, 0);
    assert.equal(ascentA.flightIntensity, 1);
    assert.ok(land.spreadX < glide.spreadX, `landing tuck should be narrower than glide for ${id}`);
    assert.ok(ascentA.frameIndex !== ascentB.frameIndex, `ascent should animate across pixel frames for ${id}`);
  }
});

test('buildWingFrameTexels generates crisp 22x22 multi-tone pixel-art frames across all 5 wings x 6 frames', () => {
  for (const id of WING_IDS) {
    const frameSignatures = new Set<string>();
    for (let f = 0; f < WING_FRAME_COUNT; f++) {
      const left = buildWingFrameTexels(id, f, 'left');
      const right = buildWingFrameTexels(id, f, 'right');
      assert.ok(left && right);
      assert.equal(left.width, WING_GRID_W);
      assert.equal(left.height, WING_GRID_H);
      assert.equal(right.width, WING_GRID_W);
      assert.equal(right.height, WING_GRID_H);

      const filled = left.cells.filter((c): c is string => c !== null);
      const uniqueColors = new Set(filled);
      assert.ok(filled.length >= 60, `wing ${id} frame ${f} has too few texels (${filled.length})`);
      assert.ok(uniqueColors.size >= 4, `wing ${id} frame ${f} should have rich multi-tone shading`);
      frameSignatures.add(left.cells.map((c) => (c ? '1' : '0')).join(''));
    }
    assert.ok(
      frameSignatures.size >= 5,
      `wing ${id} should have distinct pixel silhouettes across animation frames (got ${frameSignatures.size})`
    );
  }
});

test('drawArticulatedWings25D renders behind and front_fx passes cleanly using pure pixel-grid primitives', () => {
  for (const id of WING_IDS) {
    const behind = createPixelMockCtx();
    drawArticulatedWings25D(behind.ctx, {
      itemId: id,
      nowMs: 1250,
      grounded: false,
      vx: 80,
      vy: -160,
      landing: false,
      staticPose: false,
      pass: 'behind',
    });
    assert.ok(behind.ops.length > 40, `expected crisp pixel fillRect ops for wing ${id}`);

    const frontFx = createPixelMockCtx();
    drawArticulatedWings25D(frontFx.ctx, {
      itemId: id,
      nowMs: 1250,
      grounded: false,
      vx: 80,
      vy: -160,
      landing: false,
      staticPose: false,
      pass: 'front_fx',
    });
    assert.ok(frontFx.ops.length > 0, `expected ambient front_fx ops for wing ${id}`);
  }
});
