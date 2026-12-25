import test from 'node:test';
import assert from 'node:assert/strict';
import { LightingEngine } from './lightingEngine.ts';
import { ITEM_IDS } from '../catalogIds.ts';

function sampleRgb(
  res: ReturnType<LightingEngine['solve']>,
  worldX: number,
  worldY: number
): [number, number, number] {
  const lx = worldX - res.originTileX;
  const ly = worldY - res.originTileY;
  assert.ok(lx >= 0 && ly >= 0 && lx < res.cols && ly < res.rows, `(${worldX},${worldY}) out of bounds`);
  const o = (ly * res.cols + lx) * 4;
  return [res.rgba[o], res.rgba[o + 1], res.rgba[o + 2]];
}

test('LightingEngine illuminates open sky and keeps enclosed cave moody dark', () => {
  const engine = new LightingEngine();
  const w = 40;
  const h = 40;
  const tiles = new Uint16Array(w * h);
  // Roof at y = 10 across the whole world
  for (let x = 0; x < w; x++) {
    tiles[10 * w + x] = 1;
  }

  const res = engine.solve({
    originTileX: 0,
    originTileY: 0,
    visibleCols: 30,
    visibleRows: 30,
    worldWidth: w,
    worldHeight: h,
    surfaceTileY: 12,
    getFgTile: (tx, ty) => tiles[ty * w + tx],
    isSkyOccluder: (fg) => fg !== 0,
    playerTileX: 5,
    playerTileY: 5,
    nowMs: 0,
    worldName: 'START',
    sceneryTheme: 'baseline',
    worldFamily: 'temperate',
    playerAura: null,
  });

  const sky = sampleRgb(res, 15, 5);
  const cave = sampleRgb(res, 15, 22);
  assert.ok(sky[0] > 230 && sky[1] > 220, `Expected bright sky light, got ${sky}`);
  assert.ok(cave[0] < 90 && cave[1] < 90, `Expected dark enclosed cave, got ${cave}`);
  assert.ok(cave[0] >= 40, `Expected ambient floor >= 40, got ${cave}`);
});

test('LightingEngine player personal aura illuminates nearby cave tiles', () => {
  const engine = new LightingEngine();
  const w = 40;
  const h = 40;
  const tiles = new Uint16Array(w * h);
  for (let x = 0; x < w; x++) {
    tiles[8 * w + x] = 1;
  }

  const res = engine.solve({
    originTileX: 0,
    originTileY: 0,
    visibleCols: 30,
    visibleRows: 30,
    worldWidth: w,
    worldHeight: h,
    surfaceTileY: 10,
    getFgTile: (tx, ty) => tiles[ty * w + tx],
    isSkyOccluder: (fg) => fg !== 0,
    playerTileX: 15,
    playerTileY: 20,
    nowMs: 0,
    worldName: 'START',
    sceneryTheme: 'baseline',
    worldFamily: 'temperate',
  });

  const near = sampleRgb(res, 15, 20);
  const far = sampleRgb(res, 2, 25);
  assert.ok(near[0] > far[0] + 60, `Expected player aura (${near}) brighter than far cave (${far})`);
});

test('LightingEngine mixes colored point lights and attenuates with distance', () => {
  const engine = new LightingEngine();
  const w = 40;
  const h = 40;
  const tiles = new Uint16Array(w * h);
  for (let x = 0; x < w; x++) {
    tiles[5 * w + x] = 1;
  }
  // Warm koi lantern on left, cool ATM/cyan beacon on right
  tiles[20 * w + 10] = ITEM_IDS.KOI_LANTERN;
  tiles[20 * w + 16] = ITEM_IDS.SCIFI_BEACON_LAMP;

  const res = engine.solve({
    originTileX: 0,
    originTileY: 0,
    visibleCols: 30,
    visibleRows: 30,
    worldWidth: w,
    worldHeight: h,
    surfaceTileY: 8,
    getFgTile: (tx, ty) => tiles[ty * w + tx],
    isSkyOccluder: (fg) => fg !== 0 && fg !== ITEM_IDS.KOI_LANTERN && fg !== ITEM_IDS.SCIFI_BEACON_LAMP,
    playerTileX: 0,
    playerTileY: 0,
    nowMs: 0,
    worldName: 'START',
    sceneryTheme: 'baseline',
    worldFamily: 'temperate',
    playerAura: null,
  });

  const warmSide = sampleRgb(res, 10, 20);
  const coolSide = sampleRgb(res, 16, 20);
  const mid = sampleRgb(res, 13, 20);

  assert.ok(warmSide[0] > warmSide[2], `Expected warm lantern light, got ${warmSide}`);
  assert.ok(coolSide[2] > coolSide[0], `Expected cool beacon light, got ${coolSide}`);
  assert.ok(mid[0] > 100 && mid[2] > 100, `Expected mixed light in middle, got ${mid}`);
});

test('solid blocks attenuate dynamic light much more sharply than open/transparent tiles', async () => {
  const { getTileLightAttenuation, getTileLightEmission } = await import('./lightCatalog.ts');
  assert.equal(getTileLightAttenuation(ITEM_IDS.AIR), 18);
  assert.ok(
    getTileLightAttenuation(ITEM_IDS.GP_ROCK) >= 60,
    'Solid GP_ROCK must attenuate sharply (>= 60)'
  );
  assert.ok(
    getTileLightAttenuation(ITEM_IDS.GP_WOOD_BLOCK) > getTileLightAttenuation(ITEM_IDS.GP_GLASS_PANE),
    'Solid wood must block more light than transparent glass pane'
  );
  assert.ok(getTileLightEmission(ITEM_IDS.POND_LILY_PAD), 'Glowing Lily Pad should emit soft light');
  assert.ok(getTileLightEmission(ITEM_IDS.AQUARIUM_TANK), 'Aquarium Tank should emit soft glow');
  assert.ok(getTileLightEmission(ITEM_IDS.BIO_INFUSER), 'Bio-Infuser should emit soft glow');
});
