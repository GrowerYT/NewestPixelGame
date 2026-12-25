import assert from 'node:assert/strict';
import test from 'node:test';
import { CATALOG } from './catalog.ts';
import { ITEM_IDS } from './catalogIds.ts';
import {
  buildOverhangSwatchFromHex,
  computeWorldOverhang25DRects,
  extractOverhangSwatchFromBuffer,
  getCachedBlockOverhangSwatch,
  invalidateBlockOverhangSwatches,
  resolveOverhangBlockStyle,
  type WorldOverhangNeighbors,
} from './blockOverhang25D.ts';
import { hexToRgb } from './characterArtStyle.ts';
import { getBiomeLightingTint } from './lighting/lightCatalog.ts';

const EMPTY_NEIGHBORS: WorldOverhangNeighbors = {
  aboveFg: ITEM_IDS.AIR,
  belowFg: ITEM_IDS.AIR,
  leftFg: ITEM_IDS.AIR,
  rightFg: ITEM_IDS.AIR,
  nwFg: ITEM_IDS.AIR,
  neFg: ITEM_IDS.AIR,
  swFg: ITEM_IDS.AIR,
  seFg: ITEM_IDS.AIR,
};

function hexLum(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
}

function makeUniformBuffer(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const off = i * 4;
    buf[off] = r;
    buf[off + 1] = g;
    buf[off + 2] = b;
    buf[off + 3] = a;
  }
  return buf;
}

test('resolveOverhangBlockStyle classifies solid blocks, turf, platforms, Fuel Cells, and transparent/machine exclusions', () => {
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.GP_ROCK), 'solid');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.GP_WOOD_BLOCK), 'solid');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.GP_DIRT), 'solid');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.GP_GRASS), 'turf');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.GP_WOODEN_PLATFORM), 'platform');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.FUELCELL_T1_V1), 'capsule');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.FUELCELL_T5_V5), 'capsule');

  // Exclusions: air, glass, fluids, world core, machines, background walls
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.AIR), 'none');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.GP_GLASS_PANE), 'none');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.WATER_SOURCE), 'none');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.WORLD_CORE), 'none');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.VENDING_MACHINE), 'none');
  assert.equal(resolveOverhangBlockStyle(ITEM_IDS.GP_CAVE_BACKGROUND), 'none');
});

test('extractOverhangSwatchFromBuffer samples material colors, hue-shifts selective outlines, and rejects sparse shapes', () => {
  const woodBuf = makeUniformBuffer(30, 30, 180, 83, 9, 255);
  const sw = extractOverhangSwatchFromBuffer(woodBuf, 30, 30, ITEM_IDS.GP_WOOD_BLOCK, CATALOG[ITEM_IDS.GP_WOOD_BLOCK]);
  assert.ok(sw, 'Expected valid overhang swatch for solid wood block');
  assert.equal(sw.style, 'solid');
  assert.ok(hexLum(sw.topHighlight) > hexLum(sw.topCap), 'Top highlight should be brighter than top cap');
  assert.ok(hexLum(sw.sideFace) > hexLum(sw.skirtDeep), 'Right side face should be lighter than deep underside skirt');
  assert.ok(hexLum(sw.outlineLit) >= hexLum(sw.outlineDark), 'Lit selective outline should be >= dark selective outline');

  // Sparse non-full-width shape should be safely skipped so props never sprout square overhang ears
  const sparseBuf = new Uint8ClampedArray(30 * 30 * 4);
  for (let y = 10; y < 20; y++) {
    for (let x = 10; x < 20; x++) {
      const off = (y * 30 + x) * 4;
      sparseBuf[off] = 140;
      sparseBuf[off + 1] = 140;
      sparseBuf[off + 2] = 140;
      sparseBuf[off + 3] = 255;
    }
  }
  const skipped = extractOverhangSwatchFromBuffer(sparseBuf, 30, 30, ITEM_IDS.GP_ROCK, CATALOG[ITEM_IDS.GP_ROCK]);
  assert.equal(skipped, null, 'Sparse silhouette should not project full-width solid overhangs');
});

test('computeWorldOverhang25DRects stays strictly inside tile bounds for all overhang styles', () => {
  invalidateBlockOverhangSwatches();
  const tint = getBiomeLightingTint('START', 'baseline', 'temperate');
  const getSwatch = (id: number) => getCachedBlockOverhangSwatch(id);
  const px = 120;
  const py = 180;
  const tileSize = 60;

  const scenarios: WorldOverhangNeighbors[] = [
    { ...EMPTY_NEIGHBORS, aboveFg: ITEM_IDS.GP_ROCK, leftFg: ITEM_IDS.GP_WOOD_BLOCK, belowFg: ITEM_IDS.GP_GRASS },
    { ...EMPTY_NEIGHBORS, nwFg: ITEM_IDS.GP_ROCK, belowFg: ITEM_IDS.GP_ROCK },
    { ...EMPTY_NEIGHBORS, aboveFg: ITEM_IDS.GP_WOODEN_PLATFORM },
    { ...EMPTY_NEIGHBORS, aboveFg: ITEM_IDS.FUELCELL_T3_V3 },
  ];

  for (const neighbors of scenarios) {
    const rects = computeWorldOverhang25DRects(px, py, tileSize, 4, 5, neighbors, tint, getSwatch, true);
    assert.ok(rects.length > 0, 'Expected overhang rects to be generated');
    for (const r of rects) {
      assert.ok(r.x >= px, `Rect x (${r.x}) spilled left of tile (${px})`);
      assert.ok(r.y >= py, `Rect y (${r.y}) spilled above tile (${py})`);
      assert.ok(r.x + r.w <= px + tileSize, `Rect right (${r.x + r.w}) spilled past tile (${px + tileSize})`);
      assert.ok(r.y + r.h <= py + tileSize, `Rect bottom (${r.y + r.h}) spilled past tile (${py + tileSize})`);
      assert.ok(r.w > 0 && r.h > 0, 'Overhang rect dimensions must be positive');
    }
  }
});

test('Fuel Cell capsule overhang stays centered inside capsule footprint without square tile ears', () => {
  const tint = getBiomeLightingTint('NEXUS', 'baseline', 'tech');
  const getSwatch = (id: number) => getCachedBlockOverhangSwatch(id);
  const rects = computeWorldOverhang25DRects(
    0,
    0,
    60,
    2,
    2,
    { ...EMPTY_NEIGHBORS, aboveFg: ITEM_IDS.FUELCELL_T4_V4 },
    tint,
    getSwatch,
    false
  );
  assert.ok(rects.length >= 2);
  for (const r of rects) {
    assert.ok(r.x >= 10, `Capsule overhang should be inset on left, got x=${r.x}`);
    assert.ok(r.x + r.w <= 50, `Capsule overhang should be inset on right, got right=${r.x + r.w}`);
  }
});

test('NW diagonal corner miter and deterministic turf overhangs behave consistently', () => {
  const tint = getBiomeLightingTint('START', 'baseline', 'temperate');
  const rockSwatch = buildOverhangSwatchFromHex('#64748b', '#64748b', '#64748b', 'solid');
  const grassSwatch = buildOverhangSwatchFromHex('#4ade80', '#8b5a2b', '#8b5a2b', 'turf');
  const mapSwatch = (id: number) =>
    id === ITEM_IDS.GP_ROCK ? rockSwatch : id === ITEM_IDS.GP_GRASS ? grassSwatch : null;

  const miterRects = computeWorldOverhang25DRects(
    0,
    0,
    60,
    3,
    3,
    { ...EMPTY_NEIGHBORS, nwFg: ITEM_IDS.GP_ROCK },
    tint,
    mapSwatch,
    false
  );
  assert.equal(miterRects.length, 4, 'NW solid corner should emit 4-part bottom-right miter cap');

  const turfA = computeWorldOverhang25DRects(
    0,
    0,
    60,
    8,
    4,
    { ...EMPTY_NEIGHBORS, belowFg: ITEM_IDS.GP_GRASS },
    tint,
    mapSwatch,
    false
  );
  const turfB = computeWorldOverhang25DRects(
    0,
    0,
    60,
    8,
    4,
    { ...EMPTY_NEIGHBORS, belowFg: ITEM_IDS.GP_GRASS },
    tint,
    mapSwatch,
    false
  );
  assert.deepEqual(turfA, turfB, 'Grass overhang tufts must be 100% deterministic');
  assert.ok(turfA.length >= 10, 'Grass overhang should emit multi-tuft pixel blades');
});
