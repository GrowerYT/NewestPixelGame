import assert from 'node:assert/strict';
import test from 'node:test';
import { CATALOG, RETIRED_ITEM_IDS } from './catalog.ts';
import { ITEM_IDS } from './catalogIds.ts';
import {
  applyItem25DPolishToCanvas,
  applyItem25DTextureBuffer,
  resolveItem25DProfile,
} from './itemTexture25D.ts';

function lumAt(data: Uint8ClampedArray, width: number, x: number, y: number): number {
  const off = (y * width + x) * 4;
  return 0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2];
}

function makeSolidBuffer(width: number, height: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const off = i * 4;
    buf[off] = r;
    buf[off + 1] = g;
    buf[off + 2] = b;
    buf[off + 3] = a;
  }
  return buf;
}

test('resolveItem25DProfile covers every active non-retired catalog item and skips external HD wings', () => {
  const skippedIds = new Set<number>([
    ITEM_IDS.AIR,
    ITEM_IDS.BG_SKY,
    ITEM_IDS.WEAR_DRAGON_BONE_WINGS,
    ITEM_IDS.WEAR_ANGEL_WINGS,
    ITEM_IDS.WEAR_DEMONIC_WINGS,
    ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS,
  ]);

  let activeCovered = 0;
  for (const def of Object.values(CATALOG)) {
    if (RETIRED_ITEM_IDS.has(def.id)) continue;
    const profile = resolveItem25DProfile(def.id, def);
    if (skippedIds.has(def.id)) {
      assert.equal(profile.kind, 'skip', `Expected skip profile for item ${def.id} (${def.name})`);
    } else {
      assert.notEqual(profile.kind, 'skip', `Expected active 2.5D profile for item ${def.id} (${def.name})`);
      activeCovered++;
    }
  }

  assert.ok(activeCovered >= 270, `Expected >=270 active catalog items covered, got ${activeCovered}`);
});

test('resolveItem25DProfile classifies representative categories accurately', () => {
  assert.equal(resolveItem25DProfile(ITEM_IDS.GP_ROCK, CATALOG[ITEM_IDS.GP_ROCK]).kind, 'solid_block');
  assert.equal(resolveItem25DProfile(ITEM_IDS.GP_CAVE_BACKGROUND, CATALOG[ITEM_IDS.GP_CAVE_BACKGROUND]).kind, 'recessed_wall');
  assert.equal(resolveItem25DProfile(ITEM_IDS.POND_WATER, CATALOG[ITEM_IDS.POND_WATER]).kind, 'glass_fluid');
  assert.equal(resolveItem25DProfile(ITEM_IDS.GP_GLASS_PANE, CATALOG[ITEM_IDS.GP_GLASS_PANE]).kind, 'glass_fluid');
  assert.equal(resolveItem25DProfile(ITEM_IDS.GP_WOODEN_PLATFORM, CATALOG[ITEM_IDS.GP_WOODEN_PLATFORM]).kind, 'platform');
  assert.equal(resolveItem25DProfile(ITEM_IDS.FUELCELL_T1_V1, CATALOG[ITEM_IDS.FUELCELL_T1_V1]).kind, 'fuel_cell');
  assert.equal(resolveItem25DProfile(ITEM_IDS.POND_ROD_BAMBOO, CATALOG[ITEM_IDS.POND_ROD_BAMBOO]).kind, 'gear_25d');
  assert.equal(resolveItem25DProfile(ITEM_IDS.WEAR_GOLD_CROWN, CATALOG[ITEM_IDS.WEAR_GOLD_CROWN]).kind, 'gear_25d');
  assert.equal(resolveItem25DProfile(ITEM_IDS.TACKLE_BOX, CATALOG[ITEM_IDS.TACKLE_BOX]).kind, 'prop_25d');
  assert.equal(resolveItem25DProfile(ITEM_IDS.BIO_INFUSER, CATALOG[ITEM_IDS.BIO_INFUSER]).kind, 'prop_25d');
  assert.equal(resolveItem25DProfile(ITEM_IDS.CROP_TURNIP, CATALOG[ITEM_IDS.CROP_TURNIP]).kind, 'organic_25d');
  assert.equal(resolveItem25DProfile(ITEM_IDS.FISH_LANTERN_KOI, CATALOG[ITEM_IDS.FISH_LANTERN_KOI]).kind, 'organic_25d');
  assert.equal(resolveItem25DProfile(ITEM_IDS.BAIT_WORM_GRUB, CATALOG[ITEM_IDS.BAIT_WORM_GRUB]).kind, 'organic_25d');
});

test('solid block 30x30 pass adds top-left sunlit cap, bottom-right raised isometric lip, preserves alpha, and protects midnight-ink outlines', () => {
  const w = 30;
  const h = 30;
  const baseLum = 128;
  const buf = makeSolidBuffer(w, h, baseLum, baseLum, baseLum, 255);

  // Stamp a #151b26 midnight-ink contour pixel on the sunlit top row to ensure it is never brightened
  const inkOff = (0 * w + 5) * 4;
  buf[inkOff] = 0x15;
  buf[inkOff + 1] = 0x1b;
  buf[inkOff + 2] = 0x26;
  const origInkLum = lumAt(buf, w, 5, 0);

  const applied = applyItem25DTextureBuffer(buf, w, h, ITEM_IDS.GP_ROCK, CATALOG[ITEM_IDS.GP_ROCK]);
  assert.equal(applied, true);

  // Top-left sunlit cap is brightened
  assert.ok(lumAt(buf, w, 1, 0) > baseLum + 15, 'Expected top-left corner cap to brighten');
  assert.ok(lumAt(buf, w, 14, 0) > baseLum + 12, 'Expected top edge to brighten');

  // Subtle 2px raised isometric thickness lip along bottom & right edges is darkened
  assert.ok(lumAt(buf, w, 14, 29) < baseLum - 15, 'Expected outer bottom lip to darken');
  assert.ok(lumAt(buf, w, 14, 28) < baseLum - 8, 'Expected inner bottom lip to darken');
  assert.ok(lumAt(buf, w, 29, 29) < lumAt(buf, w, 14, 28), 'Expected bottom-right corner miter to be deepest');
  assert.ok(lumAt(buf, w, 29, 14) < baseLum - 10, 'Expected right extruded lip to darken');

  // Strict alpha preservation across all 900 pixels
  for (let i = 0; i < w * h; i++) {
    assert.equal(buf[i * 4 + 3], 255, `Alpha altered at pixel ${i}`);
  }

  // Midnight-ink contour is never washed out / brightened
  assert.ok(lumAt(buf, w, 5, 0) <= origInkLum, 'Midnight-ink pixel must never be brightened');
});

test('recessed background wall darkens top-left inner border so foreground solids always pop ahead', () => {
  const w = 30;
  const h = 30;
  const baseLum = 120;
  const fgBuf = makeSolidBuffer(w, h, baseLum, baseLum, baseLum, 255);
  const bgBuf = makeSolidBuffer(w, h, baseLum, baseLum, baseLum, 255);

  applyItem25DTextureBuffer(fgBuf, w, h, ITEM_IDS.GP_ROCK, CATALOG[ITEM_IDS.GP_ROCK]);
  applyItem25DTextureBuffer(bgBuf, w, h, ITEM_IDS.GP_CAVE_BACKGROUND, CATALOG[ITEM_IDS.GP_CAVE_BACKGROUND]);

  assert.ok(lumAt(bgBuf, w, 10, 0) < baseLum, 'Recessed background top border should be inset-darkened');
  assert.ok(
    lumAt(fgBuf, w, 10, 0) > lumAt(bgBuf, w, 10, 0) + 20,
    'Foreground block sunlit cap must clearly separate from recessed background wall'
  );
});

test('silhouette-aware 2.5D pass preserves exact transparency with zero bleed on non-square items', () => {
  const w = 30;
  const h = 30;
  const buf = new Uint8ClampedArray(w * h * 4);
  const base = 136;

  // Draw a centered 16x16 opaque silhouette (x: 7..22, y: 7..22)
  for (let y = 7; y <= 22; y++) {
    for (let x = 7; x <= 22; x++) {
      const off = (y * w + x) * 4;
      buf[off] = base;
      buf[off + 1] = base;
      buf[off + 2] = base;
      buf[off + 3] = 255;
    }
  }

  const applied = applyItem25DTextureBuffer(
    buf,
    w,
    h,
    ITEM_IDS.FISH_SUNLEAF_MINNOW,
    CATALOG[ITEM_IDS.FISH_SUNLEAF_MINNOW]
  );
  assert.equal(applied, true);

  // Every outside pixel must stay strictly alpha === 0 (zero bleed for crack masks)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inside = x >= 7 && x <= 22 && y >= 7 && y <= 22;
      const alpha = buf[(y * w + x) * 4 + 3];
      assert.equal(alpha, inside ? 255 : 0, `Alpha mismatch at (${x},${y})`);
    }
  }

  // Top-left silhouette rim brightens, bottom-right silhouette underside darkens
  assert.ok(lumAt(buf, w, 7, 7) > base + 12, 'Top-left silhouette corner should brighten');
  assert.ok(lumAt(buf, w, 14, 7) > base + 10, 'Top silhouette rim should brighten');
  assert.ok(lumAt(buf, w, 14, 22) < base - 10, 'Bottom silhouette edge should darken');
  assert.ok(lumAt(buf, w, 22, 22) < base - 14, 'Bottom-right silhouette corner should darken');
});

test('32x32 Fuel Cell pass adds metallic top-left rim & bottom-right thickness lip deterministically', () => {
  const w = 32;
  const h = 32;
  const base = 110;
  const bufA = makeSolidBuffer(w, h, base, base, base, 255);
  const bufB = makeSolidBuffer(w, h, base, base, base, 255);

  const okA = applyItem25DTextureBuffer(bufA, w, h, ITEM_IDS.FUELCELL_T1_V1, CATALOG[ITEM_IDS.FUELCELL_T1_V1]);
  const okB = applyItem25DTextureBuffer(bufB, w, h, ITEM_IDS.FUELCELL_T1_V1, CATALOG[ITEM_IDS.FUELCELL_T1_V1]);
  assert.equal(okA, true);
  assert.equal(okB, true);
  assert.deepEqual(bufA, bufB, '2.5D texturing must be 100% deterministic');

  assert.ok(lumAt(bufA, w, 2, 0) > base + 15, 'Fuel Cell top-left bevel should brighten');
  assert.ok(lumAt(bufA, w, 16, 31) < base - 12, 'Fuel Cell bottom extruded lip should darken');
});

test('applyItem25DPolishToCanvas safely no-ops on mock contexts without getImageData', () => {
  const mockCtx = {} as CanvasRenderingContext2D;
  assert.equal(applyItem25DPolishToCanvas(mockCtx, 30, 30, ITEM_IDS.GP_ROCK, CATALOG[ITEM_IDS.GP_ROCK]), false);
});

test('colored solid blocks adopt hue-shifted selective outlines warmer on top-left and deeper on bottom-right', () => {
  const w = 30;
  const h = 30;
  // Warm oak interior (#b45309 -> 180, 83, 9) framed by a 1px flat #151b26 midnight-ink border
  const buf = makeSolidBuffer(w, h, 180, 83, 9, 255);
  for (let i = 0; i < w; i++) {
    for (const [bx, by] of [
      [i, 0],
      [i, h - 1],
      [0, i],
      [w - 1, i],
    ]) {
      const off = (by * w + bx) * 4;
      buf[off] = 0x15;
      buf[off + 1] = 0x1b;
      buf[off + 2] = 0x26;
    }
  }

  const applied = applyItem25DTextureBuffer(buf, w, h, ITEM_IDS.GP_WOOD_BLOCK, CATALOG[ITEM_IDS.GP_WOOD_BLOCK]);
  assert.equal(applied, true);

  // Top selective outline pixel should shift warmly toward the oak hue (R > B) while staying dark & crisp
  const topOff = (0 * w + 15) * 4;
  const botOff = ((h - 1) * w + 15) * 4;
  assert.ok(buf[topOff] > buf[topOff + 2], 'Top selective outline on oak should shift warm (R > B)');
  assert.ok(lumAt(buf, w, 15, 0) <= 64, 'Top selective outline must remain crisp and dark');
  assert.ok(lumAt(buf, w, 15, h - 1) <= 36, 'Bottom selective outline must stay deep for silhouette pop');
  assert.ok(
    lumAt(buf, w, 15, 0) > lumAt(buf, w, 15, h - 1),
    'Top-left lit selective outline should read lighter than bottom-right shadow outline'
  );
});

test('seamlessMode skips outer bevels, extruded lips, recessed shadows, and midnight-ink shifts', () => {
  const w = 30;
  const h = 30;
  const baseLum = 128;
  const rockBuf = makeSolidBuffer(w, h, baseLum, baseLum, baseLum, 255);
  const bgBuf = makeSolidBuffer(w, h, baseLum, baseLum, baseLum, 255);

  // Place midnight-ink pixel on top edge to ensure seamlessMode never alters it into a bevel
  const inkOff = (0 * w + 5) * 4;
  rockBuf[inkOff] = 0x15;
  rockBuf[inkOff + 1] = 0x1b;
  rockBuf[inkOff + 2] = 0x26;

  assert.equal(applyItem25DTextureBuffer(rockBuf, w, h, ITEM_IDS.GP_ROCK, CATALOG[ITEM_IDS.GP_ROCK], true), true);
  assert.equal(
    applyItem25DTextureBuffer(bgBuf, w, h, ITEM_IDS.GP_CAVE_BACKGROUND, CATALOG[ITEM_IDS.GP_CAVE_BACKGROUND], true),
    true
  );

  // Top edge must NOT be brightened like a chamfer, bottom/right edges must NOT be darkened like lips
  const topEdgeLum = lumAt(rockBuf, w, 14, 0);
  const botEdgeLum = lumAt(rockBuf, w, 14, 29);
  const rightEdgeLum = lumAt(rockBuf, w, 29, 14);
  const midLum = lumAt(rockBuf, w, 14, 14);
  assert.ok(Math.abs(topEdgeLum - baseLum) <= 8, `Expected flat top edge in seamlessMode, got lum ${topEdgeLum}`);
  assert.ok(Math.abs(botEdgeLum - baseLum) <= 8, `Expected flat bottom edge in seamlessMode, got lum ${botEdgeLum}`);
  assert.ok(Math.abs(rightEdgeLum - baseLum) <= 8, `Expected flat right edge in seamlessMode, got lum ${rightEdgeLum}`);
  assert.ok(Math.abs(topEdgeLum - midLum) <= 12, 'Top edge must match interior luminance in seamlessMode');

  // Midnight-ink pixel remains untouched in seamlessMode
  assert.equal(rockBuf[inkOff], 0x15);
  assert.equal(rockBuf[inkOff + 1], 0x1b);
  assert.equal(rockBuf[inkOff + 2], 0x26);

  // Recessed background wall also skips edge shadows in seamlessMode
  const bgTopLum = lumAt(bgBuf, w, 10, 0);
  const bgMidLum = lumAt(bgBuf, w, 10, 14);
  assert.ok(Math.abs(bgTopLum - baseLum) <= 8, `Expected flat BG top edge in seamlessMode, got lum ${bgTopLum}`);
  assert.ok(Math.abs(bgTopLum - bgMidLum) <= 12, 'BG top edge must match interior in seamlessMode');
});
