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
  HOMEWORLD_PROTECTED_ABOVE_ROWS,
  HOMEWORLD_PROTECTED_MAX_Y,
  HOMEWORLD_PROTECTED_MIN_Y,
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
  isHomeworldPlatformTile,
  isHomeworldProtectedSystemTile,
  isHomeworldReservedSystemArea,
  isHomeworldV2,
  isInHomeworldBuildArea,
  migrateHomeworldV2ToV3,
  rollMatteragenYieldV2,
  shiftHomeworldEntities,
} from './homeworld.ts';
import { generateWorld, type WorldState } from './worldGen.ts';
import {
  canBreakTile,
  canPlaceTile,
  canPlaceWorldCoreVaultbox,
  canPlowTile,
  tileIndexIn,
} from './rules.ts';
import {
  buildTileRegistryContext,
  detectRegistrySmartContext,
  isRegistrySpecialBlock,
  shouldInspectOnBlockedBreak,
  shouldSmartInteractOnTap,
} from './tileRegistry.ts';

test('Homeworld v3 generation produces centered 30×26 layout with 9-wide platform, 2-row protected system area, and normal terrain below', () => {
  const world = generateWorld('TESTHOME', false, { isPersonalWorld: true, includeStarterLootbox: true });
  assert.equal(isHomeworldV2(world), true);
  assert.equal(world.homeworldSchemaVersion, HOMEWORLD_SCHEMA_VERSION);
  assert.equal(HOMEWORLD_SCHEMA_VERSION, 3);
  assert.equal(HOMEWORLD_SYSTEM_STRIP_WIDTH, 9);
  assert.equal(HOMEWORLD_PROTECTED_ABOVE_ROWS, 2);
  assert.equal(HOMEWORLD_PROTECTED_MIN_Y, 8);
  assert.equal(HOMEWORLD_PROTECTED_MAX_Y, 10);
  assert.equal(world.sizeTier, 1);
  assert.equal(world.buildWidth, 21);
  assert.equal(world.buildHeight, 20);
  assert.equal(world.width, 30); // 21 buildable + 9 centered platform
  assert.equal(world.height, 26); // 20 playable + 6 bedrock
  assert.equal(world.spawnX, HOMEWORLD_PORTAL_X);
  assert.equal(world.spawnY, HOMEWORLD_PORTAL_Y);

  const layout = getHomeworldLayoutForWorld(world);
  assert.equal(layout.leftWing, 10);
  assert.equal(layout.rightWing, 11);
  assert.equal(layout.systemMinX, HOMEWORLD_SANCTUARY_MIN_X); // 10
  assert.equal(layout.systemMaxX, HOMEWORLD_SANCTUARY_MAX_X); // 18
  assert.equal(layout.coreX, HOMEWORLD_CORE_X); // 14 (4 left + core + 4 right)
  assert.equal(layout.coreX - layout.systemMinX, 4);
  assert.equal(layout.systemMaxX - layout.coreX, 4);
  assert.equal(layout.systemMaxX - layout.systemMinX + 1, 9);

  // Portal stands directly above floor-mounted WORLD_CORE at (14, 9) and (14, 10)
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_PORTAL_X, HOMEWORLD_PORTAL_Y)], ITEM_IDS.ENTRANCE_PORTAL);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_CORE_X, HOMEWORLD_CORE_Y)], ITEM_IDS.WORLD_CORE);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_LOOTBOX_X, HOMEWORLD_LOOTBOX_Y)], ITEM_IDS.STARTER_LOOTBOX);

  // Centered 9-tile solid platform at y = 10 uses GP_ROCK flanking WORLD_CORE (4 left + Core + 4 right)
  for (let x = layout.systemMinX; x <= layout.systemMaxX; x++) {
    const expected: number = x === layout.coreX ? ITEM_IDS.WORLD_CORE : ITEM_IDS.GP_ROCK;
    assert.equal(world.fg[tileIndexIn(world, x, HOMEWORLD_SURFACE_Y)], expected);
    assert.equal(isHomeworldPlatformTile(world, x, HOMEWORLD_SURFACE_Y), true);
    assert.equal(isHomeworldProtectedSystemTile(world, x, HOMEWORLD_SURFACE_Y), true);

    // Exact 2-row protected reserved system area above platform (y = 8..9)
    assert.equal(isHomeworldReservedSystemArea(world, x, 8), true);
    assert.equal(isHomeworldReservedSystemArea(world, x, 9), true);
    assert.equal(isHomeworldProtectedSystemTile(world, x, 8), true);
    assert.equal(isHomeworldProtectedSystemTile(world, x, 9), true);

    // Sky above (y <= 7) is NOT protected and IS buildable
    assert.equal(isHomeworldProtectedSystemTile(world, x, 7), false);
    assert.equal(isInHomeworldBuildArea(world, x, 7), true);

    // Terrain directly below platform (y > 10) resumes normal terrain generation (NOT solid system stone pillar!)
    assert.equal(isHomeworldProtectedSystemTile(world, x, 11), false);
    assert.equal(isInHomeworldBuildArea(world, x, 11), true);
    assert.equal(world.fg[tileIndexIn(world, x, 11)], ITEM_IDS.GP_DIRT);
    assert.equal(world.fg[tileIndexIn(world, x, 19)], ITEM_IDS.GP_LAVA);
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
  let trackedRightX = 24; // inside right wing (19..29)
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

    // Center 9-wide platform Entrance Gate & WORLD_CORE stayed centered at nextLayout.portalX / coreX
    assert.equal(
      resized.fg[nextLayout.portalY * resized.width + nextLayout.portalX],
      ITEM_IDS.ENTRANCE_PORTAL
    );
    assert.equal(
      resized.fg[nextLayout.coreY * resized.width + nextLayout.coreX],
      ITEM_IDS.WORLD_CORE
    );
    assert.equal(nextLayout.coreX - nextLayout.systemMinX, 4);
    assert.equal(nextLayout.systemMaxX - nextLayout.coreX, 4);

    // New bottom BEDROCK_ROWS are solid BEDROCK and bottom playable row carries lava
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
  assert.equal(current.width, 89); // 80 build + 9 centered platform
  assert.equal(current.height, 66);
});

test('Safe v2 -> v3 Homeworld migration widens 7-wide strip to 9-wide platform without losing any player blocks, entities, or door links', () => {
  const oldW = 28; // Tier 1 legacy v2: 21 build + 7 center strip (10..16, core at 13)
  const oldH = 26;
  const fg = new Array<number>(oldW * oldH).fill(ITEM_IDS.AIR);
  const bg = new Array<number>(oldW * oldH).fill(ITEM_IDS.BG_SKY);
  for (let x = 10; x <= 16; x++) {
    fg[10 * oldW + x] = x === 13 ? ITEM_IDS.WORLD_CORE : ITEM_IDS.GP_ROCK;
  }
  fg[9 * oldW + 13] = ITEM_IDS.ENTRANCE_PORTAL;

  // Player-built structures on both wings
  fg[9 * oldW + 3] = ITEM_IDS.GP_WOOD_BLOCK; // left wing -> stays at x=3
  fg[9 * oldW + 21] = ITEM_IDS.GP_BRICKS; // right wing -> shifts +2 to x=23

  const legacyWorld: WorldState = {
    name: 'LEGACYV2',
    seed: 1337,
    width: oldW,
    height: oldH,
    buildWidth: 21,
    buildHeight: 20,
    sizeTier: 1,
    fertilityLevel: 2,
    powerCapacityLevel: 3,
    homeworldSchemaVersion: 2,
    isPersonalRealm: true,
    spawnX: 13,
    spawnY: 9,
    fg,
    bg,
    plants: {
      '4,9': {
        x: 4,
        y: 9,
        seedId: ITEM_IDS.CROP_SEED_TURNIP,
        plantedAt: 1000,
        maturityAt: 2000,
        ownerId: 'owner1',
      },
      '22,9': {
        x: 22,
        y: 9,
        seedId: ITEM_IDS.CROP_SEED_TURNIP,
        plantedAt: 1000,
        maturityAt: 2000,
        ownerId: 'owner1',
      },
    },
    signs: {
      '20,9': 'East Wing Sign',
    },
    doorLinks: {
      '5,9': { x: 5, y: 9, targetX: 21, targetY: 9, label: 'East Portal' },
    },
    worldLock: {
      x: 13,
      y: 10,
      lockItemId: ITEM_IDS.WORLD_CORE,
      ownerId: 'owner1',
      ownerName: 'Builder',
      editors: [],
      guests: [],
      publicAccess: false,
    },
    areaLocks: {},
    shareLocks: {},
    matteragenEngines: {
      '19,9': {
        x: 19,
        y: 9,
        typeId: ITEM_IDS.MATTERAGEN_BOTANICAL,
        instanceId: 'MG-LEGACY',
        level: 4,
        placedAtMs: 1,
        lastHarvestMs: 1,
        isReady: false,
      },
    },
    atmMachines: {},
    vaultboxes: {},
    displayBlocks: {},
    mannequinBlocks: {},
    revision: 12,
    worldLevel: 5,
    worldXp: 420,
    coreTokens: 9,
  };

  const migrated = migrateHomeworldV2ToV3(legacyWorld);
  assert.equal(migrated, true);
  assert.equal(legacyWorld.homeworldSchemaVersion, HOMEWORLD_SCHEMA_VERSION);
  assert.equal(legacyWorld.width, 30);
  assert.equal(legacyWorld.height, 26);

  // 9-wide centered platform intact with Core at x=14
  for (let x = 10; x <= 18; x++) {
    assert.equal(
      legacyWorld.fg[10 * 30 + x],
      x === 14 ? ITEM_IDS.WORLD_CORE : ITEM_IDS.GP_ROCK
    );
  }
  assert.equal(legacyWorld.fg[9 * 30 + 14], ITEM_IDS.ENTRANCE_PORTAL);

  // Left-wing blocks & entities stayed at original X; right-wing shifted +2
  assert.equal(legacyWorld.fg[9 * 30 + 3], ITEM_IDS.GP_WOOD_BLOCK);
  assert.equal(legacyWorld.fg[9 * 30 + 23], ITEM_IDS.GP_BRICKS);
  assert.ok(legacyWorld.plants['4,9']);
  assert.ok(legacyWorld.plants['24,9']);
  assert.equal(legacyWorld.plants['24,9'].x, 24);
  assert.equal(legacyWorld.signs?.['22,9'], 'East Wing Sign');
  assert.equal(legacyWorld.matteragenEngines?.['21,9']?.instanceId, 'MG-LEGACY');
  assert.equal(legacyWorld.matteragenEngines?.['21,9']?.x, 21);
  assert.equal(legacyWorld.doorLinks?.['5,9']?.targetX, 23);
  assert.equal(legacyWorld.worldLock?.x, 14);
  assert.equal(legacyWorld.spawnX, 14);

  // Running migration a second time is a safe idempotent no-op
  assert.equal(migrateHomeworldV2ToV3(legacyWorld), false);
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
    '22,9': {
      x: 22,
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
    '23,9': {
      x: 23,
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

test('Ground Fertility cap enforcement & 9x3 protected system area vs editable subterranean/sky terrain', () => {
  assert.equal(FERTILITY_LEVELS.length, 25);
  assert.equal(getFertilityLevelSpec(1).maxPlowedPlots, 10);
  assert.equal(getFertilityLevelSpec(25).maxPlowedPlots, 130);
  assert.equal(getFertilityLevelSpec(25).bonusHarvestYieldPct, 48);

  const world = generateWorld('FARM_TEST', false, { isPersonalWorld: true, includeStarterLootbox: true });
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

  // Every cell in the 9x3 protected rectangle (x=10..18, y=8..10) rejects placing, plowing, background edits, and breaking (except owner claiming Starter Lootbox)
  for (let x = layout.systemMinX; x <= layout.systemMaxX; x++) {
    const pNear = { id: 'owner1', x: x * 60, y: 9 * 60 };
    assert.equal(canBreakTile(world, pNear, x, 10).ok, false);
    assert.equal(canPlowTile(world, pNear, x, 10).ok, false);
    assert.equal(canPlaceTile(world, pNear, ITEM_IDS.GP_DIRT, x, 9).ok, false);
    assert.equal(canPlaceTile(world, pNear, ITEM_IDS.GP_DIRT, x, 8).ok, false);
    assert.equal(canPlaceTile(world, pNear, ITEM_IDS.GP_ROCK_BACKGROUND, x, 9).ok, false);
    assert.equal(canPlaceWorldCoreVaultbox(world, x, 9).ok, false);
  }

  // Starter Lootbox inside the reserved area remains claimable by the World Owner
  assert.equal(
    canBreakTile(
      world,
      { id: 'owner1', x: layout.lootboxX * 60, y: layout.lootboxY * 60 },
      layout.lootboxX,
      layout.lootboxY
    ).ok,
    true
  );

  // Terrain directly underneath the 9-wide platform (y=11) IS breakable and buildable!
  assert.equal(
    canBreakTile(world, { id: 'owner1', x: layout.coreX * 60, y: 11 * 60 }, layout.coreX, 11).ok,
    true
  );
  assert.equal(isInHomeworldBuildArea(world, layout.coreX, 11), true);
  assert.equal(isInHomeworldBuildArea(world, layout.coreX, 7), true);

  // Outer wing tiles are buildable and Vaultbox-eligible (right wing starts at x=19 in Tier 1)
  assert.equal(isInHomeworldBuildArea(world, 4, 9), true);
  assert.equal(isInHomeworldBuildArea(world, 22, 9), true);
  assert.equal(isInHomeworldBuildArea(world, layout.coreX, 9), false);
  assert.equal(canPlaceWorldCoreVaultbox(world, 19, 9).ok, true);
  assert.equal(canPlaceWorldCoreVaultbox(world, 18, 9).ok, false);

  // Plow 10 tiles across left wing (0..9) at Fertility Lv.1 -> succeeds, 11th on right wing (x=19) is blocked
  for (let i = 0; i < 10; i++) {
    const tx = i;
    const p = { id: 'owner1', x: tx * 60, y: 9 * 60 };
    assert.equal(canPlowTile(world, p, tx, 10).ok, true);
    world.fg[tileIndexIn(world, tx, 10)] = ITEM_IDS.PLOWED_DIRT_SOIL;
  }
  assert.equal(countActivePlowedPlots(world), 10);
  const blocked = canPlowTile(world, { id: 'owner1', x: 19 * 60, y: 9 * 60 }, 19, 10);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /Ground Fertility Lv\.1 limit reached/);

  // Upgrading Fertility to Lv.2 unlocks 15 plots
  world.fertilityLevel = 2;
  assert.equal(canPlowTile(world, { id: 'owner1', x: 19 * 60, y: 9 * 60 }, 19, 10).ok, true);
});

test('WorldCore tileRegistry removes proximity smart-context banner and enforces wrench-only interaction', () => {
  const world = generateWorld('WRENCH_TEST', false, { isPersonalWorld: true });
  const layout = getHomeworldLayoutForWorld(world);

  for (const toolId of [ITEM_IDS.FIST, ITEM_IDS.FARMING_HOE, ITEM_IDS.GP_DIRT, ITEM_IDS.WRENCH]) {
    const ctx = buildTileRegistryContext(world, layout.coreX, layout.coreY, toolId);
    assert.equal(detectRegistrySmartContext(ctx), null);
    assert.equal(shouldSmartInteractOnTap(ctx), false);
    assert.equal(shouldInspectOnBlockedBreak(ctx), false);
    assert.equal(isRegistrySpecialBlock(ctx), true);
  }
});
