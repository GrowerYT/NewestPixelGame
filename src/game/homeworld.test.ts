import test from 'node:test';
import assert from 'node:assert/strict';
import { BEDROCK_ROWS } from './constants.ts';
import { ITEM_IDS } from './catalog.ts';
import {
  ATM_POWER_MILLI_UNITS,
  FERTILITY_LEVELS,
  HOMEWORLD_CORE_X,
  HOMEWORLD_CORE_Y,
  HOMEWORLD_LOOTBOX_X,
  HOMEWORLD_LOOTBOX_Y,
  HOMEWORLD_PORTAL_X,
  HOMEWORLD_PORTAL_Y,
  HOMEWORLD_SANCTUARY_MAX_X,
  HOMEWORLD_SANCTUARY_MIN_X,
  HOMEWORLD_SCHEMA_VERSION,
  HOMEWORLD_SURFACE_Y,
  HOMEWORLD_SYSTEM_STRIP_WIDTH,
  POWER_CAPACITY_LEVELS,
  WORLD_SIZE_TIERS,
  countActivePlowedPlots,
  expandHomeworldGrid,
  getEffectiveMatteragenCycleMs,
  getEffectiveMatteragenPowerMilliUnits,
  getFertilityLevelSpec,
  getHomeworldLayoutForWorld,
  getHomeworldPowerSummary,
  getMatteragenTrackUpgradeCost,
  getMatteragenYieldSpec,
  getPowerCapacitySpec,
  getWorldSizeTierSpec,
  isHomeworldV2,
  isInHomeworldBuildArea,
  rollMatteragenYieldV2,
  shiftHomeworldEntities,
} from './homeworld.ts';
import { generateWorld } from './worldGen.ts';
import {
  canBreakTile,
  canPlaceTile,
  canPlaceWorldCoreVaultbox,
  canPlowTile,
  tileIndexIn,
} from './rules.ts';

test('Homeworld v2 generation produces centered 28×26 layout with Gate atop WorldCore and natural geological strata', () => {
  const world = generateWorld('TESTHOME', false, { isPersonalWorld: true, includeStarterLootbox: true });
  assert.equal(isHomeworldV2(world), true);
  assert.equal(world.homeworldSchemaVersion, HOMEWORLD_SCHEMA_VERSION);
  assert.equal(world.sizeTier, 1);
  assert.equal(world.buildWidth, 21);
  assert.equal(world.buildHeight, 20);
  assert.equal(world.width, 28); // 21 buildable + 7 centered plaza
  assert.equal(world.height, 26); // 20 playable + 6 bedrock
  assert.equal(world.spawnX, HOMEWORLD_PORTAL_X);
  assert.equal(world.spawnY, HOMEWORLD_PORTAL_Y);

  const layout = getHomeworldLayoutForWorld(world);
  assert.equal(layout.leftWing, 10);
  assert.equal(layout.rightWing, 11);
  assert.equal(layout.systemMinX, HOMEWORLD_SANCTUARY_MIN_X);
  assert.equal(layout.systemMaxX, HOMEWORLD_SANCTUARY_MAX_X);

  // Portal stands directly above floor-mounted WORLD_CORE at (13, 9) and (13, 10)
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_PORTAL_X, HOMEWORLD_PORTAL_Y)], ITEM_IDS.ENTRANCE_PORTAL);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_CORE_X, HOMEWORLD_CORE_Y)], ITEM_IDS.WORLD_CORE);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_LOOTBOX_X, HOMEWORLD_LOOTBOX_Y)], ITEM_IDS.STARTER_LOOTBOX);

  // Centered 7-tile system foundation at y = 10 uses GP_ROCK flanking WORLD_CORE
  for (let x = layout.systemMinX; x <= layout.systemMaxX; x++) {
    const expected = x === layout.coreX ? ITEM_IDS.WORLD_CORE : ITEM_IDS.GP_ROCK;
    assert.equal(world.fg[tileIndexIn(world, x, HOMEWORLD_SURFACE_Y)], expected);
  }

  // Left & Right outer wings have grass topsoil at y=10, dirt layer below, lava at bottom playable row (y=19), bedrock y=20..25
  for (const wingX of [0, 5, layout.systemMinX - 1, layout.systemMaxX + 1, world.width - 1]) {
    assert.equal(world.fg[tileIndexIn(world, wingX, HOMEWORLD_SURFACE_Y)], ITEM_IDS.GP_GRASS);
    assert.equal(world.fg[tileIndexIn(world, wingX, HOMEWORLD_SURFACE_Y - 1)], ITEM_IDS.AIR);
    assert.equal(world.fg[tileIndexIn(world, wingX, HOMEWORLD_SURFACE_Y + 1)], ITEM_IDS.GP_DIRT);
    assert.equal(world.fg[tileIndexIn(world, wingX, 19)], ITEM_IDS.GP_LAVA);
    for (let by = 20; by < 26; by++) {
      assert.equal(world.fg[tileIndexIn(world, wingX, by)], ITEM_IDS.BEDROCK);
    }
  }
});

test('Symmetric outward & downward World Size Expansion grows T1 -> T25 preserving entities across deltaX shifts', () => {
  assert.equal(WORLD_SIZE_TIERS.length, 25);
  assert.deepEqual(
    [getWorldSizeTierSpec(1).buildWidth, getWorldSizeTierSpec(1).buildHeight],
    [21, 20]
  );
  assert.deepEqual(
    [getWorldSizeTierSpec(25).buildWidth, getWorldSizeTierSpec(25).buildHeight],
    [80, 60]
  );

  let current = generateWorld('GROW_TEST', false, { isPersonalWorld: true });
  let trackedLeftX = 4; // inside left wing (0..9)
  let trackedRightX = 22; // inside right wing (17..27)
  current.fg[tileIndexIn(current, trackedLeftX, 9)] = ITEM_IDS.GP_WOOD_BLOCK;
  current.fg[tileIndexIn(current, trackedRightX, 9)] = ITEM_IDS.GP_BRICKS;
  current.matteragenEngines = {
    [`${trackedLeftX},8`]: {
      x: trackedLeftX,
      y: 8,
      typeId: ITEM_IDS.MATTERAGEN_BOTANICAL,
      instanceId: 'MG-SYM',
      level: 1,
      placedAtMs: 1,
      lastHarvestMs: 1,
      isReady: false,
    },
  };

  for (let tier = 2; tier <= 25; tier++) {
    const resized = expandHomeworldGrid(current, tier);
    const spec = getWorldSizeTierSpec(tier);
    const nextLayout = getHomeworldLayoutForWorld({
      width: resized.width,
      height: resized.height,
      buildWidth: resized.buildWidth,
      buildHeight: resized.buildHeight,
      sizeTier: tier,
    });

    assert.equal(resized.width, HOMEWORLD_SYSTEM_STRIP_WIDTH + spec.buildWidth);
    assert.equal(resized.height, spec.buildHeight + BEDROCK_ROWS);
    assert.equal(resized.buildWidth, spec.buildWidth);
    assert.equal(resized.buildHeight, spec.buildHeight);

    trackedLeftX += resized.deltaX;
    trackedRightX += resized.deltaX;

    // Preserved sentinel blocks moved strictly with deltaX
    assert.equal(resized.fg[9 * resized.width + trackedLeftX], ITEM_IDS.GP_WOOD_BLOCK);
    assert.equal(resized.fg[9 * resized.width + trackedRightX], ITEM_IDS.GP_BRICKS);

    // Center plaza Entrance Gate & WORLD_CORE stayed centered at nextLayout.portalX / coreX
    assert.equal(
      resized.fg[nextLayout.portalY * resized.width + nextLayout.portalX],
      ITEM_IDS.ENTRANCE_PORTAL
    );
    assert.equal(
      resized.fg[nextLayout.coreY * resized.width + nextLayout.coreX],
      ITEM_IDS.WORLD_CORE
    );

    // New bottom BEDROCK_ROWS are solid BEDROCK and bottom playable row in outer wings carries lava
    assert.equal(resized.fg[(spec.buildHeight - 1) * resized.width + 0], ITEM_IDS.GP_LAVA);
    for (let y = spec.buildHeight; y < resized.height; y++) {
      assert.equal(resized.fg[y * resized.width + (resized.width - 1)], ITEM_IDS.BEDROCK);
    }

    current = {
      ...current,
      ...resized,
      sizeTier: tier,
    };
    shiftHomeworldEntities(current, resized.deltaX);
    assert.ok(current.matteragenEngines?.[`${trackedLeftX},8`]);
  }
  assert.equal(current.width, 87); // 80 build + 7 center plaza
  assert.equal(current.height, 66);
});

test('Power Capacity (20 U -> 350 U), ATM 1.25 U allocation, and Matteragen 3-track formulas', () => {
  assert.equal(POWER_CAPACITY_LEVELS.length, 25);
  assert.equal(getPowerCapacitySpec(1).maxPowerUnits, 20);
  assert.equal(getPowerCapacitySpec(25).maxPowerUnits, 350);
  assert.equal(ATM_POWER_MILLI_UNITS, 125);

  assert.equal(getEffectiveMatteragenCycleMs(ITEM_IDS.MATTERAGEN_BOTANICAL, 1), 10 * 60_000);
  assert.equal(getEffectiveMatteragenCycleMs(ITEM_IDS.MATTERAGEN_BOTANICAL, 10), Math.round(10 * 60_000 * 0.55));
  assert.equal(getEffectiveMatteragenPowerMilliUnits(ITEM_IDS.MATTERAGEN_BOTANICAL, 1), 1000);
  assert.equal(getEffectiveMatteragenPowerMilliUnits(ITEM_IDS.MATTERAGEN_BOTANICAL, 6), 750);
  assert.equal(getEffectiveMatteragenPowerMilliUnits(ITEM_IDS.MATTERAGEN_COSMIC, 6), 2250);

  const yield10 = getMatteragenYieldSpec(10);
  assert.deepEqual(yield10, { level: 10, minUnits: 4, maxUnits: 8, bonusCellChancePct: 75 });
  assert.equal(getMatteragenTrackUpgradeCost('cycle', 10), null);
  assert.equal(getMatteragenTrackUpgradeCost('energetic', 6), null);
  assert.equal(getMatteragenTrackUpgradeCost('yield', 10), null);
  assert.deepEqual(getMatteragenTrackUpgradeCost('energetic', 1), { coreTokens: 4, digibits: 500 });

  const drops = rollMatteragenYieldV2(ITEM_IDS.MATTERAGEN_BOTANICAL, 10, undefined, () => 0.0);
  const totalCount = drops.reduce((s, d) => s + d.count, 0);
  assert.equal(totalCount, 5);

  const world = generateWorld('PWR_TEST', false, { isPersonalWorld: true });
  world.matteragenEngines = {
    '5,9': {
      x: 5,
      y: 9,
      typeId: ITEM_IDS.MATTERAGEN_BOTANICAL,
      instanceId: 'MG-1',
      level: 1,
      cycleEfficiencyLevel: 1,
      energeticEfficiencyLevel: 6,
      resourcefulYieldLevel: 1,
      placedAtMs: 1,
      lastHarvestMs: 1,
      status: 'active',
      isReady: false,
      active: true,
      reservedPowerMilliUnits: 750,
    },
  };
  world.atmMachines = {
    '20,9': {
      x: 20,
      y: 9,
      ownerId: 'p1',
      placedAtMs: 1,
      lastHarvestMs: 1,
      intervalMs: 1800_000,
      status: 'active',
      isReady: false,
      active: true,
      reservedPowerMilliUnits: 125,
      storedGems: 0,
    },
    '21,9': {
      x: 21,
      y: 9,
      ownerId: 'p1',
      placedAtMs: 1,
      lastHarvestMs: 1,
      intervalMs: 1800_000,
      status: 'ready',
      isReady: true,
      active: false,
      reservedPowerMilliUnits: 0,
      storedGems: 40,
    },
  };
  const summary = getHomeworldPowerSummary(world);
  assert.equal(summary.maxMilliUnits, 2000);
  assert.equal(summary.allocatedMilliUnits, 875);
  assert.equal(summary.availableMilliUnits, 1125);
  assert.equal(summary.activeCount, 2);
});

test('Ground Fertility cap enforcement & centered Sanctuary spatial protection rules', () => {
  assert.equal(FERTILITY_LEVELS.length, 25);
  assert.equal(getFertilityLevelSpec(1).maxPlowedPlots, 10);
  assert.equal(getFertilityLevelSpec(25).maxPlowedPlots, 130);
  assert.equal(getFertilityLevelSpec(25).bonusHarvestYieldPct, 48);

  const world = generateWorld('FARM_TEST', false, { isPersonalWorld: true });
  const layout = getHomeworldLayoutForWorld(world);
  world.worldLock = {
    x: layout.coreX,
    y: layout.coreY,
    lockItemId: ITEM_IDS.WORLD_CORE,
    ownerId: 'owner1',
    ownerName: 'Owner',
    editors: [],
    guests: [],
    publicAccess: false,
  };

  // Cannot break or place inside centered 7-tile System Plaza (10..16 in T1)
  assert.equal(canBreakTile(world, { id: 'owner1', x: layout.coreX * 60, y: 9 * 60 }, layout.coreX, layout.coreY).ok, false);
  assert.equal(canBreakTile(world, { id: 'owner1', x: 11 * 60, y: 9 * 60 }, 11, 10).ok, false);
  assert.equal(canPlaceTile(world, { id: 'owner1', x: 11 * 60, y: 9 * 60 }, ITEM_IDS.GP_DIRT, 11, 9).ok, false);

  // Outer wing tiles are buildable and Vaultbox-eligible; center strip is protected
  assert.equal(isInHomeworldBuildArea(world, 4, 9), true);
  assert.equal(isInHomeworldBuildArea(world, 22, 9), true);
  assert.equal(isInHomeworldBuildArea(world, layout.coreX, 9), false);
  assert.equal(canPlaceWorldCoreVaultbox(world, 17, 9).ok, true);
  assert.equal(canPlaceWorldCoreVaultbox(world, 12, 9).ok, false);

  // Plow 10 tiles across left wing (0..9) at Fertility Lv.1 -> succeeds, 11th on right wing is blocked
  for (let i = 0; i < 10; i++) {
    const tx = i;
    const p = { id: 'owner1', x: tx * 60, y: 9 * 60 };
    assert.equal(canPlowTile(world, p, tx, 10).ok, true);
    world.fg[tileIndexIn(world, tx, 10)] = ITEM_IDS.PLOWED_DIRT_SOIL;
  }
  assert.equal(countActivePlowedPlots(world), 10);
  const blocked = canPlowTile(world, { id: 'owner1', x: 18 * 60, y: 9 * 60 }, 18, 10);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /Ground Fertility Lv\.1 limit reached/);

  // Upgrading Fertility to Lv.2 unlocks 15 plots
  world.fertilityLevel = 2;
  assert.equal(canPlowTile(world, { id: 'owner1', x: 18 * 60, y: 9 * 60 }, 18, 10).ok, true);
});
