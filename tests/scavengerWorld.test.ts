import assert from 'node:assert/strict';
import test from 'node:test';

import { ITEM_IDS } from '../src/game/catalog.ts';
import {
  SCAVENGER_BUFFER_MARGIN,
  SCAVENGER_GATEWAY_TTL_MS,
  SCAVENGER_MAX_GROUND_HEIGHT,
  SCAVENGER_MIN_GROUND_HEIGHT,
  SCAVENGER_SESSION_TTL_MS,
  SCAVENGER_WORLD_HEIGHT,
  SCAVENGER_WRONG_TOOL_MULTIPLIER,
  createScavengerWorld,
  ensureColumns,
  getScavengerGroundY,
  getScavengerMiningMultiplier,
  getScavengerTile,
  isGatewayActive,
  isSessionActive,
  rollScavengerDrop,
  setScavengerTile,
  type ScavengerGateway,
} from '../src/game/scavengerWorld.ts';

test('scavenger world constants match specification', () => {
  assert.equal(SCAVENGER_WORLD_HEIGHT, 30);
  assert.equal(SCAVENGER_MIN_GROUND_HEIGHT, 10);
  assert.equal(SCAVENGER_MAX_GROUND_HEIGHT, 17);
  assert.equal(SCAVENGER_BUFFER_MARGIN, 24);
  assert.equal(SCAVENGER_GATEWAY_TTL_MS, 60_000);
  assert.equal(SCAVENGER_SESSION_TTL_MS, 120_000);
  assert.equal(SCAVENGER_WRONG_TOOL_MULTIPLIER, 4.5);
});

test('determinism: two createScavengerWorld(42) instances generate identical columns for x in [-100, 100]', () => {
  const a = createScavengerWorld(42);
  const b = createScavengerWorld(42);

  ensureColumns(a, -100, 100);
  ensureColumns(b, -100, 100);

  for (let x = -100; x <= 100; x += 1) {
    assert.equal(getScavengerGroundY(a, x), getScavengerGroundY(b, x), `groundY mismatch at x=${x}`);
    const colA = a.columns.get(x);
    const colB = b.columns.get(x);
    assert.ok(colA && colB, `missing column at x=${x}`);
    assert.equal(colA.fg.length, SCAVENGER_WORLD_HEIGHT);
    assert.equal(colA.bg.length, SCAVENGER_WORLD_HEIGHT);
    assert.deepEqual(Array.from(colA.fg), Array.from(colB.fg), `fg mismatch at x=${x}`);
    assert.deepEqual(Array.from(colA.bg), Array.from(colB.bg), `bg mismatch at x=${x}`);
  }
});

test('order independence: generating columns in reverse or chunked order matches contiguous generation', () => {
  const contiguous = createScavengerWorld(1337);
  const chunked = createScavengerWorld(1337);

  ensureColumns(contiguous, -60, 60);
  ensureColumns(chunked, 20, 60);
  ensureColumns(chunked, -60, -20);
  ensureColumns(chunked, -19, 19);

  for (let x = -60; x <= 60; x += 1) {
    const colA = contiguous.columns.get(x);
    const colB = chunked.columns.get(x);
    assert.ok(colA && colB);
    assert.deepEqual(Array.from(colA.fg), Array.from(colB.fg), `fg order mismatch at x=${x}`);
    assert.deepEqual(Array.from(colA.bg), Array.from(colB.bg), `bg order mismatch at x=${x}`);
  }
});

test('ground bounds: across x in [-200, 200], terrain height above y=29 is strictly 10..17 and y=29 is BEDROCK', () => {
  const world = createScavengerWorld(99);
  ensureColumns(world, -200, 200);

  for (let x = -200; x <= 200; x += 1) {
    const groundY = getScavengerGroundY(world, x);
    const heightAboveBedrock = SCAVENGER_WORLD_HEIGHT - 1 - groundY;
    assert.ok(
      heightAboveBedrock >= SCAVENGER_MIN_GROUND_HEIGHT &&
        heightAboveBedrock <= SCAVENGER_MAX_GROUND_HEIGHT,
      `heightAboveBedrock=${heightAboveBedrock} out of [10, 17] at x=${x} (groundY=${groundY})`,
    );

    const bedrock = getScavengerTile(world, x, 29);
    assert.equal(bedrock.fg, ITEM_IDS.BEDROCK, `expected BEDROCK at (${x}, 29)`);

    const surface = getScavengerTile(world, x, groundY);
    assert.notEqual(surface.fg, ITEM_IDS.AIR, `expected solid surface at (${x}, ${groundY})`);
    assert.notEqual(surface.fg, ITEM_IDS.RAW_TREE, `surface should not be RAW_TREE at (${x}, ${groundY})`);
    assert.notEqual(surface.fg, ITEM_IDS.FOLIAGE, `surface should not be FOLIAGE at (${x}, ${groundY})`);
  }
});

test('tree validity, clipping, and non-overlapping trunks across negative and positive x', () => {
  const world = createScavengerWorld(42);
  ensureColumns(world, -250, 250);

  const treeColumns: number[] = [];
  let foliageCount = 0;

  for (let x = -250; x <= 250; x += 1) {
    const groundY = getScavengerGroundY(world, x);
    let sawTrunkInColumn = false;

    for (let y = 0; y < SCAVENGER_WORLD_HEIGHT; y += 1) {
      const tile = getScavengerTile(world, x, y);
      if (tile.fg === ITEM_IDS.RAW_TREE) {
        sawTrunkInColumn = true;
        assert.ok(y >= 0 && y < 29, `RAW_TREE out of bounds at (${x}, ${y})`);
        const below = getScavengerTile(world, x, y + 1);
        const onGround = y === groundY - 1 && below.fg !== ITEM_IDS.AIR && below.fg !== ITEM_IDS.FOLIAGE;
        const onTrunk = below.fg === ITEM_IDS.RAW_TREE;
        assert.ok(onGround || onTrunk, `RAW_TREE at (${x}, ${y}) must sit on ground or RAW_TREE, got ${below.fg}`);
      }
      if (tile.fg === ITEM_IDS.FOLIAGE) {
        foliageCount += 1;
        assert.ok(y >= 0 && y < SCAVENGER_WORLD_HEIGHT, `FOLIAGE out of bounds at (${x}, ${y})`);
      }
    }

    if (sawTrunkInColumn) {
      treeColumns.push(x);
    }
  }

  assert.ok(treeColumns.length > 0, 'expected at least some trees across [-250, 250]');
  assert.ok(foliageCount > 0, 'expected foliage crowns for trees');

  for (let i = 1; i < treeColumns.length; i += 1) {
    const gap = treeColumns[i] - treeColumns[i - 1];
    assert.ok(gap >= 3, `trees at x=${treeColumns[i - 1]} and x=${treeColumns[i]} are too close (gap=${gap})`);
  }
});

test('persistent edits: setScavengerTile persists after ensureColumns covers a wide range', () => {
  const world = createScavengerWorld(7);
  setScavengerTile(world, 50, 15, ITEM_IDS.AIR);
  setScavengerTile(world, -30, 18, ITEM_IDS.COAL_ORE, ITEM_IDS.GP_CAVE_BACKGROUND);

  ensureColumns(world, -50, 100);

  assert.equal(getScavengerTile(world, 50, 15).fg, ITEM_IDS.AIR);
  assert.equal(getScavengerTile(world, -30, 18).fg, ITEM_IDS.COAL_ORE);
  assert.equal(getScavengerTile(world, -30, 18).bg, ITEM_IDS.GP_CAVE_BACKGROUND);
});

test('ensureColumns generates all columns in [minX, maxX] without gaps', () => {
  const world = createScavengerWorld(123);
  ensureColumns(world, -15, 25);

  for (let x = -15; x <= 25; x += 1) {
    assert.equal(world.columns.has(x), true, `missing column at x=${x}`);
  }
});

test('getScavengerMiningMultiplier enforces proper-tool penalties', () => {
  // Axe targets
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.RAW_TREE, ITEM_IDS.CRAPPY_AXE), 1);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.RAW_TREE, ITEM_IDS.FIST), 4.5);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.RAW_TREE, ITEM_IDS.CRAPPY_PICKAXE), 4.5);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.FOLIAGE, ITEM_IDS.CRAPPY_AXE), 1);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.FOLIAGE, ITEM_IDS.FIST), 4.5);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.FOLIAGE, ITEM_IDS.CRAPPY_PICKAXE), 4.5);

  // Pickaxe targets
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.GP_ROCK, ITEM_IDS.CRAPPY_PICKAXE), 1);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.GP_ROCK, ITEM_IDS.FIST), 4.5);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.GP_ROCK, ITEM_IDS.CRAPPY_AXE), 4.5);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.COAL_ORE, ITEM_IDS.CRAPPY_PICKAXE), 1);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.COAL_ORE, ITEM_IDS.FIST), 4.5);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.COAL_ORE, ITEM_IDS.CRAPPY_AXE), 4.5);

  // Decorative / non-restricted blocks
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.GP_DIRT, ITEM_IDS.FIST), 1);
  assert.equal(getScavengerMiningMultiplier(ITEM_IDS.GP_GRASS, ITEM_IDS.FIST), 1);
});

test('rollScavengerDrop follows Basic Scavenger World 50% resource-only override', () => {
  assert.deepEqual(rollScavengerDrop(ITEM_IDS.GP_ROCK, () => 0.49), {
    itemId: ITEM_IDS.STONE_PEBBLE,
    qty: 1,
  });
  assert.equal(rollScavengerDrop(ITEM_IDS.GP_ROCK, () => 0.5), null);

  assert.deepEqual(rollScavengerDrop(ITEM_IDS.RAW_TREE, () => 0.0), {
    itemId: ITEM_IDS.TREE_LOGS,
    qty: 1,
  });
  assert.equal(rollScavengerDrop(ITEM_IDS.RAW_TREE, () => 0.75), null);

  assert.deepEqual(rollScavengerDrop(ITEM_IDS.COAL_ORE, () => 0.1), {
    itemId: ITEM_IDS.COAL,
    qty: 1,
  });
  assert.equal(rollScavengerDrop(ITEM_IDS.COAL_ORE, () => 0.99), null);

  assert.equal(rollScavengerDrop(ITEM_IDS.GP_DIRT, () => 0), null);
  assert.equal(rollScavengerDrop(ITEM_IDS.GP_GRASS, () => 0), null);
  assert.equal(rollScavengerDrop(ITEM_IDS.FOLIAGE, () => 0), null);
  assert.equal(rollScavengerDrop(ITEM_IDS.BEDROCK, () => 0), null);
});

test('gateway and session timer helpers flip false at expiry thresholds', () => {
  const createdAt = 1_000_000;
  const gateway: ScavengerGateway = {
    sessionId: 'scav-1',
    seed: 42,
    tileX: 10,
    tileY: 20,
    createdAt,
    gatewayExpiresAt: createdAt + SCAVENGER_GATEWAY_TTL_MS,
    sessionExpiresAt: null,
    originX: 10,
    originY: 20,
  };

  assert.equal(isGatewayActive(gateway, createdAt), true);
  assert.equal(isGatewayActive(gateway, createdAt + 59_999), true);
  assert.equal(isGatewayActive(gateway, createdAt + 60_000), false);
  assert.equal(isGatewayActive(gateway, createdAt + 75_000), false);

  assert.equal(isSessionActive(gateway, createdAt + 500_000), true);

  const joined: ScavengerGateway = {
    ...gateway,
    sessionExpiresAt: createdAt + 5_000 + SCAVENGER_SESSION_TTL_MS,
  };
  assert.equal(isSessionActive(joined, createdAt + 5_000), true);
  assert.equal(isSessionActive(joined, createdAt + 5_000 + 119_999), true);
  assert.equal(isSessionActive(joined, createdAt + 5_000 + 120_000), false);
});
