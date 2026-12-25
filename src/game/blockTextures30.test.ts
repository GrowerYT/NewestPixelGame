import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CATALOG } from './catalog.ts';
import { drawCatalogItemRaw30 } from './catalogArt30.ts';
import {
  getBlockVariantCount,
  pickDeterministicTileVariant,
} from './blockTextures30.ts';
import { drawFarmableBlock32 } from './farmableArt.ts';

function createPixelRecorder(size: number) {
  const grid = new Array<string>(size * size).fill('');
  const colors = new Set<string>();
  let fillOps = 0;
  let outOfBounds = 0;
  let currentFill = '#000000';

  const ctx = {
    canvas: { width: size, height: size },
    imageSmoothingEnabled: false,
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(val: string) {
      currentFill = String(val);
    },
    clearRect(x: number, y: number, w: number, h: number) {
      const x0 = Math.max(0, Math.floor(x));
      const y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(size, Math.floor(x + w));
      const y1 = Math.min(size, Math.floor(y + h));
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          grid[py * size + px] = '';
        }
      }
    },
    fillRect(x: number, y: number, w: number, h: number) {
      fillOps++;
      if (x < 0 || y < 0 || x + w > size || y + h > size) {
        outOfBounds++;
      }
      colors.add(currentFill);
      const x0 = Math.max(0, Math.floor(x));
      const y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(size, Math.floor(x + w));
      const y1 = Math.min(size, Math.floor(y + h));
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          grid[py * size + px] = currentFill;
        }
      }
    },
  };

  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    getFillOps: () => fillOps,
    getOutOfBounds: () => outOfBounds,
    getColorCount: () => colors.size,
    getSignature: () => grid.join('|'),
    getOpaqueMask: () => grid.map((c) => (c ? '#' : '.')).join(''),
    getRow: (y: number) => grid.slice(y * size, (y + 1) * size),
    getCol: (x: number) => {
      const col: string[] = [];
      for (let y = 0; y < size; y++) col.push(grid[y * size + x]);
      return col;
    },
  };
}

describe('Redesigned 2.5D Block Textures & Tile Variants', () => {
  it('picks deterministic, coordinate-stable variants across all 4 slots for repeatable blocks', () => {
    const sampleIds = [500, 501, 507, 510, 529, 700, 720, 790, 1100, 1140, 1161];
    for (const id of sampleIds) {
      assert.equal(getBlockVariantCount(id), 4, `Expected 4 variants for item ${id}`);
      const seen = new Set<number>();
      for (let ty = 0; ty < 12; ty++) {
        for (let tx = 0; tx < 12; tx++) {
          const v1 = pickDeterministicTileVariant(id, tx, ty);
          const v2 = pickDeterministicTileVariant(id, tx, ty);
          assert.equal(v1, v2, 'Spatial variant hash must be deterministic');
          assert.ok(v1 >= 0 && v1 < 4, `Variant out of range: ${v1}`);
          seen.add(v1);
        }
      }
      assert.equal(seen.size, 4, `Expected all 4 variants to appear across terrain for item ${id}`);
    }
    // Single-variant standalone item stays 0
    assert.equal(getBlockVariantCount(505), 1);
    assert.equal(pickDeterministicTileVariant(505, 17, 23), 0);
  });

  it('renders all redesigned terrain, masonry, biome, ore, sci-fi, and modern blocks cleanly across variants 0..3', () => {
    const redesignedMultiVariantIds = [
      10, 500, 501, 502, 503, 504, 507, 508,
      510, 511, 517, 518, 521, 522, 529, 532, 533, 537, 538, 558,
      700, 701, 702, 703, 707,
      720, 721, 722, 723, 724, 725, 726,
      740, 741, 742, 743, 747, 748,
      789, 790, 791, 792, 794, 795, 796, 797, 798,
      1100, 1101, 1105, 1110, 1115, 1121, 1131,
      1140, 1141, 1142, 1143, 1144, 1145, 1146, 1147, 1148, 1149,
      1151, 1153, 1155, 1156, 1157,
      1160, 1161, 1162, 1163, 1164, 1165, 1166, 1167, 1168, 1169,
    ];

    for (const itemId of redesignedMultiVariantIds) {
      const def = CATALOG[itemId];
      const sigs = new Set<string>();
      for (let v = 0; v < 4; v++) {
        const rec = createPixelRecorder(30);
        const ok = drawCatalogItemRaw30(rec.ctx, itemId, def, v);
        assert.equal(ok, true, `Expected item ${itemId} v${v} to render`);
        assert.equal(rec.getOutOfBounds(), 0, `Item ${itemId} v${v} drew outside 30x30 bounds`);
        assert.ok(rec.getFillOps() >= 10, `Item ${itemId} v${v} had too few ops (${rec.getFillOps()})`);
        assert.ok(rec.getColorCount() >= 3, `Item ${itemId} v${v} had too few colors (${rec.getColorCount()})`);
        sigs.add(rec.getSignature());
      }
      assert.ok(
        sigs.size >= 2,
        `Expected repeatable block ${itemId} to exhibit visual variation across variants 0..3`
      );
    }
  });

  it('renders all 25 Fuel Cell blocks (1200..1224) with 5 distinct sculpted tier silhouettes strictly inside 32x32', () => {
    const tierMasks = new Set<string>();
    for (let id = 1200; id <= 1224; id++) {
      const def = CATALOG[id];
      const rec = createPixelRecorder(32);
      const ok = drawFarmableBlock32(rec.ctx, id, def, 32, 32);
      assert.equal(ok, true, `Expected Fuel Cell ${id} to render`);
      assert.equal(rec.getOutOfBounds(), 0, `Fuel Cell ${id} drew outside 32x32 bounds`);
      assert.ok(rec.getFillOps() >= 25, `Fuel Cell ${id} had too few ops`);
      assert.ok(rec.getColorCount() >= 8, `Fuel Cell ${id} had too few colors`);
      if ((id - 1200) % 5 === 0) {
        tierMasks.add(rec.getOpaqueMask());
      }
    }
    assert.equal(
      tierMasks.size,
      5,
      'Expected all 5 Matteragen Fuel Cell tiers to have genuinely distinct sculpted silhouettes'
    );
  });

  it('renders borderless seamless interiors that differ from framed blocks and match across merged edges and variants', () => {
    const seamlessIds = [
      500, // Dirt
      501, // Rock
      503, // Cave BG
      504, // Sand
      507, // Grass
      510, // Wood
      511, // Stone Bricks
      518, // Painted block
      529, // Red Bricks
      700, // Desert Sand
      720, // Powder Snow
      1100, // Sci-Fi Hull
      1140, // Modern Concrete
      1141, // Modern Red Brick
      1150, // Modern Steel Girder
      1154, // Modern Rebar Concrete
      1161, // Loft Brick BG
    ];

    for (const itemId of seamlessIds) {
      const def = CATALOG[itemId];
      for (let v = 0; v < 4; v++) {
        const framed = createPixelRecorder(30);
        const seamless = createPixelRecorder(30);
        assert.equal(drawCatalogItemRaw30(framed.ctx, itemId, def, v, false), true);
        assert.equal(drawCatalogItemRaw30(seamless.ctx, itemId, def, v, true), true);
        assert.equal(seamless.getOutOfBounds(), 0, `Seamless item ${itemId} v${v} drew outside 30x30`);
        assert.notEqual(
          seamless.getSignature(),
          framed.getSignature(),
          `Seamless item ${itemId} v${v} must strip outer border/bevel compared to framed tile`
        );
      }
    }

    // Terrain & biome blocks with continuous periodic interiors must produce identical
    // boundary rows/cols across all 4 tile variants so adjacent variants merge invisibly.
    const variantLockedEdgeIds = [500, 501, 504, 700, 720];
    for (const itemId of variantLockedEdgeIds) {
      const def = CATALOG[itemId];
      const baseRec = createPixelRecorder(30);
      drawCatalogItemRaw30(baseRec.ctx, itemId, def, 0, true);
      const top0 = baseRec.getRow(0);
      const bot0 = baseRec.getRow(29);
      const left0 = baseRec.getCol(0);
      const right0 = baseRec.getCol(29);

      for (let v = 1; v < 4; v++) {
        const rec = createPixelRecorder(30);
        drawCatalogItemRaw30(rec.ctx, itemId, def, v, true);
        assert.deepEqual(rec.getRow(0), top0, `Item ${itemId} v${v} top edge differs from v0`);
        assert.deepEqual(rec.getRow(29), bot0, `Item ${itemId} v${v} bottom edge differs from v0`);
        assert.deepEqual(rec.getCol(0), left0, `Item ${itemId} v${v} left edge differs from v0`);
        assert.deepEqual(rec.getCol(29), right0, `Item ${itemId} v${v} right edge differs from v0`);
      }
    }

    // Grass (507) merges cleanly horizontally across all variants
    const grass0 = createPixelRecorder(30);
    drawCatalogItemRaw30(grass0.ctx, 507, CATALOG[507], 0, true);
    for (let v = 1; v < 4; v++) {
      const rec = createPixelRecorder(30);
      drawCatalogItemRaw30(rec.ctx, 507, CATALOG[507], v, true);
      assert.deepEqual(rec.getCol(0), grass0.getCol(0), `Grass v${v} left edge differs from v0`);
      assert.deepEqual(rec.getCol(29), grass0.getCol(29), `Grass v${v} right edge differs from v0`);
    }
  });

  it('renders World Gate / Entrance Portal (100) as a backgroundless 2.5D astral-basalt & brass silhouette', () => {
    const rec = createPixelRecorder(30);
    const ok = drawCatalogItemRaw30(rec.ctx, 100, CATALOG[100], 0);
    assert.equal(ok, true, 'Expected Entrance Portal (100) to render');
    assert.equal(rec.getOutOfBounds(), 0, 'Entrance Portal drew outside 30x30 bounds');
    assert.ok(rec.getColorCount() >= 8, `Expected multi-tone portal palette, got ${rec.getColorCount()}`);

    // Top outer corners stay transparent so silhouette matches the tapered 1x2 world archway
    const topRow = rec.getRow(0);
    assert.equal(topRow[0], '', 'Top-left corner should be transparent (backgroundless arch)');
    assert.equal(topRow[29], '', 'Top-right corner should be transparent (backgroundless arch)');

    // Grounded threshold plinth spans full 30px base
    const bottomRow = rec.getRow(29);
    assert.ok(bottomRow[0] !== '' && bottomRow[29] !== '', 'Threshold plinth should anchor full base width');
  });
});
