import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBackgroundDepthShadowRects,
  computeForegroundDepthPolishRects,
  getBiomeVeilRgb,
  getDepthVeilAlpha,
  type SolidNeighborMask8,
} from './depthShadowPolish.ts';
import { getBiomeLightingTint } from './lighting/lightCatalog.ts';

const EMPTY_MASK: SolidNeighborMask8 = {
  n: false,
  ne: false,
  e: false,
  se: false,
  s: false,
  sw: false,
  w: false,
  nw: false,
};

test('getDepthVeilAlpha balances veil lighter when dynamic lighting is enabled', () => {
  assert.equal(getDepthVeilAlpha(true), 0.28);
  assert.equal(getDepthVeilAlpha(false), 0.42);
  assert.ok(getDepthVeilAlpha(true) < getDepthVeilAlpha(false));
});

test('getBiomeVeilRgb tints shadows differently per biome', () => {
  const temperate = getBiomeVeilRgb(getBiomeLightingTint('START', 'baseline', 'temperate'));
  const volcanic = getBiomeVeilRgb(getBiomeLightingTint('MAGMA', 'volcanic', 'desert'));
  const nexus = getBiomeVeilRgb(getBiomeLightingTint('NEXUS', 'baseline', 'tech'));

  assert.ok(volcanic[0] > volcanic[2], `Expected warmer volcanic veil, got ${volcanic}`);
  assert.ok(nexus[2] > nexus[0], `Expected cooler NEXUS veil, got ${nexus}`);
  assert.notDeepEqual(temperate, volcanic);
});

test('computeBackgroundDepthShadowRects casts multi-band angled shadows and corner AO', () => {
  const tint = getBiomeLightingTint('START', 'baseline', 'temperate');
  const bare = computeBackgroundDepthShadowRects(0, 0, 60, EMPTY_MASK, tint, false);
  assert.equal(bare.length, 1, 'Open background wall should only have depth veil');

  const corner = computeBackgroundDepthShadowRects(
    0,
    0,
    60,
    { ...EMPTY_MASK, n: true, w: true, se: true },
    tint,
    false
  );
  // Veil (1) + north 3 bands (3) + west 3 bands (3) + se diagonal AO (2) + nw inner crease (1) = 10
  assert.equal(corner.length, 10);
});

test('computeForegroundDepthPolishRects adds exposed top rim, underside shadow, and diagonal AO', () => {
  const tint = getBiomeLightingTint('NEXUS', 'baseline', 'tech');
  const topOpen = computeForegroundDepthPolishRects(
    0,
    0,
    60,
    { ...EMPTY_MASK, s: true, w: true, e: true, sw: true, se: true },
    tint
  );
  // Top rim highlight only (all other cardinal sides solid, no missing diagonal corners)
  assert.equal(topOpen.length, 1);
  assert.ok(topOpen[0].fillStyle.startsWith(`rgba(${tint.sunRgb[0]},${tint.sunRgb[1]},${tint.sunRgb[2]},`));

  const innerNotch = computeForegroundDepthPolishRects(
    0,
    0,
    60,
    { n: true, w: true, e: true, s: true, nw: false, ne: true, sw: true, se: true },
    tint
  );
  assert.equal(innerNotch.length, 1, 'Should emit single NW inner-corner AO notch');
  assert.equal(innerNotch[0].x, 0);
  assert.equal(innerNotch[0].y, 0);
});
