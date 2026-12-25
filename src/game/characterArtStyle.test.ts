import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySelectiveOuterOutline,
  applySelectiveOutline,
  buildMaterialRamp,
  CHAR_OUTLINE_FALLBACK,
  hexToRgb,
  hueShiftHex,
  mixHex,
  selectOutlineColor,
  upscaleTexelsToHiRes1px,
} from './characterArtStyle.ts';

test('hexToRgb and hueShiftHex produce valid 6-digit hex colors with luminance shifts', () => {
  const base = '#f3b784';
  const darker = hueShiftHex(base, -18, 0.1, -0.2);
  const lighter = hueShiftHex(base, -4, -0.04, 0.14);
  assert.match(darker, /^#[0-9a-f]{6}$/);
  assert.match(lighter, /^#[0-9a-f]{6}$/);
  const db = hexToRgb(darker)!;
  const lb = hexToRgb(lighter)!;
  const bb = hexToRgb(base)!;
  assert.ok(db.r + db.g + db.b < bb.r + bb.g + bb.b, 'darker shade must reduce total luminance');
  assert.ok(lb.r + lb.g + lb.b > bb.r + bb.g + bb.b, 'lighter tone must increase total luminance');
});

test('buildMaterialRamp generates ordered 9-stop ramps for all material kinds', () => {
  const kinds = ['skin', 'cloth', 'metal', 'gold', 'leather', 'hair', 'crystal'] as const;
  for (const kind of kinds) {
    const ramp = buildMaterialRamp('#60a5fa', kind);
    for (const val of Object.values(ramp)) {
      assert.match(val, /^#[0-9a-f]{6}$/, `${kind} ramp stop must be hex`);
    }
    const specRgb = hexToRgb(ramp.spec)!;
    const deepRgb = hexToRgb(ramp.deep)!;
    assert.ok(
      specRgb.r + specRgb.g + specRgb.b > deepRgb.r + deepRgb.g + deepRgb.b,
      `${kind} spec must be brighter than deep`
    );
  }
});

test('applySelectiveOutline converts ink borders into hue-shifted sel-out colors', () => {
  const ink = '#101420';
  const fill = '#f0a060';
  // 4x4 grid with ink border around 2x2 fill
  const cells: (string | null)[] = [
    ink, ink, ink, ink,
    ink, fill, fill, ink,
    ink, fill, fill, ink,
    ink, ink, ink, ink,
  ];
  applySelectiveOutline(cells, 4, 4, ink);
  // Top-left lit edge vs bottom-right shadow edge should differ and neither equals raw ink
  const topEdge = cells[1]!;
  const bottomEdge = cells[14]!;
  assert.notEqual(topEdge, ink);
  assert.notEqual(bottomEdge, ink);
  assert.notEqual(topEdge, bottomEdge);
  const topRgb = hexToRgb(topEdge)!;
  const botRgb = hexToRgb(bottomEdge)!;
  assert.ok(
    topRgb.r + topRgb.g + topRgb.b > botRgb.r + botRgb.g + botRgb.b,
    'lit top edge should be slightly lighter than shadow bottom edge'
  );
  // Interior fill pixels remain untouched
  assert.equal(cells[5], fill);
  assert.equal(cells[10], fill);
});

test('selectOutlineColor safely falls back on non-hex rgba visor pixels', () => {
  assert.equal(selectOutlineColor('rgba(18, 34, 68, 0.44)', true), CHAR_OUTLINE_FALLBACK);
  assert.equal(selectOutlineColor('rgba(255, 255, 255, 0.8)', false), CHAR_OUTLINE_FALLBACK);
});

test('applySelectiveOuterOutline outlines empty neighbors with lit top-left vs shaded bottom-right contrast', () => {
  const fill = '#94a3b8';
  const cells: (string | null)[] = [
    null, null, null, null,
    null, fill, fill, null,
    null, fill, fill, null,
    null, null, null, null,
  ];
  applySelectiveOuterOutline(cells, 4, 4);
  assert.equal(cells[0], null); // diagonal corner stays open (4-connected)
  const topOutline = cells[1]!;
  const bottomOutline = cells[14]!;
  assert.match(topOutline, /^#[0-9a-f]{6}$/);
  assert.match(bottomOutline, /^#[0-9a-f]{6}$/);
  const topRgb = hexToRgb(topOutline)!;
  const botRgb = hexToRgb(bottomOutline)!;
  assert.ok(topRgb.r + topRgb.g + topRgb.b > botRgb.r + botRgb.g + botRgb.b);
});

test('selectOutlineColor and mixHex handle edge blending cleanly', () => {
  assert.equal(mixHex('#000000', '#ffffff', 0), '#000000');
  assert.equal(mixHex('#000000', '#ffffff', 1), '#ffffff');
  const lit = selectOutlineColor('#38bdf8', true);
  const dark = selectOutlineColor('#38bdf8', false);
  assert.match(lit, /^#[0-9a-f]{6}$/);
  assert.match(dark, /^#[0-9a-f]{6}$/);
  assert.notEqual(lit, dark);
});

test('upscaleTexelsToHiRes1px converts TEX=2 grid into 1px HD grid with 1px sel-out borders', () => {
  const ink = '#151b26';
  const fill = '#e0a373';
  const cells: (string | null)[] = [
    ink, ink, ink, ink,
    ink, fill, fill, ink,
    ink, fill, fill, ink,
    ink, ink, ink, ink,
  ];
  const hi = upscaleTexelsToHiRes1px(cells, 4, 4, ink);
  assert.equal(hi.width, 8);
  assert.equal(hi.height, 8);
  // Outer corners beveled by 1px for curved anti-aliased silhouette
  assert.equal(hi.cells[0], null);
  // Row 0 middle has 1px sel-out border, while row 1 underneath is reclaimed smooth skin fill (not chunky 2px ink!)
  const row0Outline = hi.cells[3]!;
  const row1Inner = hi.cells[8 + 3]!;
  assert.match(row0Outline, /^#[0-9a-f]{6}$/);
  assert.match(row1Inner, /^#[0-9a-f]{6}$/);
  const oRgb = hexToRgb(row0Outline)!;
  const iRgb = hexToRgb(row1Inner)!;
  assert.ok(iRgb.r + iRgb.g + iRgb.b > oRgb.r + oRgb.g + oRgb.b + 120, '2nd pixel inward must be bright skin fill, proving 1px outline thickness');
});
