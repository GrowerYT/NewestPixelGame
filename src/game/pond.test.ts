import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  ITEM_IDS,
  RETIRED_ITEM_IDS,
} from './catalog.ts';
import {
  POND_BAIT_SPECS,
  POND_FISH_SPECS,
  POND_ITEM_IDS,
  POND_ROD_SPECS,
  TACKLE_BOX_MAX_INTERVAL_MS,
  TACKLE_BOX_MIN_INTERVAL_MS,
  TACKLE_BOX_POWER_MILLI_UNITS,
  WATERING_CAN_MAX_CHARGES,
  classifyPondTier,
  rollPondFishCatch,
  rollTackleBoxBaits,
  rollTackleBoxIntervalMs,
} from './pondCatalog.ts';
import { findLargestWorldPond, measurePondInfo } from './fluids.ts';
import {
  expandHomeworldGrid,
  getHomeworldPowerSummary,
  shiftHomeworldEntities,
} from './homeworld.ts';
import { generateWorld } from './worldGen.ts';
import { LocalVirtualServer } from './offline/localVirtualServer.ts';
import { MemoryOfflineKvStore } from './offline/indexedDbStore.ts';
import type { ServerMessage } from './network.ts';
import {
  buildTileRegistryContext,
  detectRegistrySmartContext,
  isRegistrySpecialBlock,
  shouldInspectOnBlockedBreak,
  shouldSmartInteractOnTap,
} from './tileRegistry.ts';

test('All 29 Pond & Fishing Core items (1300..1328) exist in CATALOG and are not retired', () => {
  const ids = Array.from(new Set(Object.values(POND_ITEM_IDS)));
  assert.equal(ids.length, 29);
  for (const id of ids) {
    assert.ok(id >= 1300 && id <= 1328, `Expected fresh ID 1300..1328, got ${id}`);
    assert.ok(CATALOG[id], `Missing CATALOG entry for ${id}`);
    assert.equal(RETIRED_ITEM_IDS.has(id), false, `Pond item ${id} must not be retired`);
  }
  const totalWeight = POND_BAIT_SPECS.reduce((s, b) => s + b.dropWeightPct, 0);
  assert.equal(totalWeight, 100);
  assert.equal(POND_BAIT_SPECS.length, 6);
  assert.equal(POND_FISH_SPECS.length, 10);
  assert.equal(POND_ROD_SPECS.length, 3);
});

test('Pond tier classification and flood-fill measurement distinguish Shallow, Deep, and Grotto', () => {
  assert.equal(classifyPondTier(1, 1), 'shallow');
  assert.equal(classifyPondTier(5, 2), 'shallow');
  assert.equal(classifyPondTier(6, 2), 'deep');
  assert.equal(classifyPondTier(14, 3), 'deep');
  assert.equal(classifyPondTier(15, 3), 'grotto');

  const world = generateWorld('POND_TEST', false, { isPersonalWorld: true });
  const put = (x: number, y: number) => {
    world.fg[y * world.width + x] = ITEM_IDS.POND_WATER;
  };
  // Shallow 3x1
  put(1, 10);
  put(2, 10);
  put(3, 10);
  assert.equal(measurePondInfo(world, 1, 10).tier, 'shallow');
  assert.equal(measurePondInfo(world, 1, 10).poolSize, 3);

  // Deep 3x2 (6 tiles, depth 2)
  put(1, 11);
  put(2, 11);
  put(3, 11);
  assert.equal(measurePondInfo(world, 1, 10).tier, 'deep');
  assert.equal(findLargestWorldPond(world).tier, 'deep');

  // Grotto 5x3 (15 tiles, depth 3)
  for (let x = 1; x <= 5; x++) {
    for (let y = 10; y <= 12; y++) {
      put(x, y);
    }
  }
  const largest = findLargestWorldPond(world);
  assert.equal(largest.isPond, true);
  assert.equal(largest.poolSize, 15);
  assert.equal(largest.depth, 3);
  assert.equal(largest.tier, 'grotto');
});

test('Tackle Box interval & weighted bait rolls stay in bounds', () => {
  const minMs = rollTackleBoxIntervalMs(() => 0);
  const maxMs = rollTackleBoxIntervalMs(() => 0.999999);
  assert.equal(minMs, TACKLE_BOX_MIN_INTERVAL_MS);
  assert.ok(maxMs <= TACKLE_BOX_MAX_INTERVAL_MS && maxMs > TACKLE_BOX_MIN_INTERVAL_MS);

  const single = rollTackleBoxBaits(() => 0.1);
  const totalSingle = single.reduce((s, b) => s + b.count, 0);
  assert.equal(totalSingle, 1);
  assert.equal(single[0].itemId, POND_ITEM_IDS.BAIT_WORM_GRUB);

  const dbl = rollTackleBoxBaits(() => 0.95);
  const totalDouble = dbl.reduce((s, b) => s + b.count, 0);
  assert.equal(totalDouble, 2);
});

test('rollPondFishCatch applies Perfect catch weight and XP bonuses', () => {
  const normal = rollPondFishCatch({
    pondTier: 'shallow',
    rodItemId: POND_ITEM_IDS.POND_ROD_BAMBOO,
    qualityScore: 0.9,
    isPerfect: false,
    rng: () => 0.5,
  });
  const perfect = rollPondFishCatch({
    pondTier: 'shallow',
    rodItemId: POND_ITEM_IDS.POND_ROD_BAMBOO,
    qualityScore: 0.9,
    isPerfect: true,
    rng: () => 0.5,
  });
  assert.equal(normal.fish.itemId, perfect.fish.itemId);
  assert.equal(perfect.weightGrams, normal.weightGrams);
  assert.ok(perfect.anglerXp > normal.anglerXp);
});

test('Homeworld World Size expansion shifts Pond entities and hydratedSoil cleanly', () => {
  const world = generateWorld('EXPAND_POND', false, { isPersonalWorld: true });
  world.tackleBoxes = {
    '4,9': {
      x: 4,
      y: 9,
      ownerId: 'p1',
      placedAtMs: 1,
      lastHarvestMs: 1,
      intervalMs: 3600000,
      isReady: false,
    },
  };
  world.bioInfusers = { '5,9': { x: 5, y: 9, ownerId: 'p1' } };
  world.aquariumTanks = { '6,9': { x: 6, y: 9, ownerId: 'p1', fishItemId: POND_ITEM_IDS.FISH_SUNLEAF_MINNOW } };
  world.hydratedSoil = { '3,10': 12345 };

  const resized = expandHomeworldGrid(world, 6);
  assert.ok(resized.deltaX > 0);
  shiftHomeworldEntities(world, resized.deltaX);

  assert.ok(world.tackleBoxes[`${4 + resized.deltaX},9`]);
  assert.ok(world.bioInfusers[`${5 + resized.deltaX},9`]);
  assert.ok(world.aquariumTanks[`${6 + resized.deltaX},9`]);
  assert.equal(world.hydratedSoil[`${3 + resized.deltaX},10`], 12345);
});

test('LocalVirtualServer end-to-end Pond, Tackle Box, Watering Can, Fishing, Bio-Infuser & Aquarium flow', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.initialize();
  const created = await srv.createInitialProfileAndWorld('Angler', 'PONDHOME');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // Prep flat soil & open air at left wing (x = 1..5, y = 9..10) before joining
  const initSnap = await srv.getSnapshot();
  assert.ok(initSnap.world);
  const w0 = initSnap.world!;
  w0.fg[10 * w0.width + 1] = ITEM_IDS.PLOWED_DIRT_SOIL;
  w0.fg[10 * w0.width + 2] = ITEM_IDS.GP_DIRT;
  w0.fg[10 * w0.width + 3] = ITEM_IDS.GP_DIRT;
  w0.fg[10 * w0.width + 4] = ITEM_IDS.GP_DIRT;
  w0.fg[10 * w0.width + 5] = ITEM_IDS.GP_DIRT;
  w0.fg[9 * w0.width + 2] = ITEM_IDS.AIR;
  w0.fg[9 * w0.width + 3] = ITEM_IDS.AIR;
  w0.fg[9 * w0.width + 4] = ITEM_IDS.AIR;
  w0.fg[9 * w0.width + 5] = ITEM_IDS.AIR;
  await kv.set('solo_world_v1', w0);

  const events: ServerMessage[] = [];
  const srv2 = new LocalVirtualServer(kv);
  srv2.connectSocket((m) => events.push(m));
  await srv2.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });
  await srv2.handleClientMessage({ type: 'join_world', worldName: 'PONDHOME' });
  await srv2.handleClientMessage({
    type: 'move',
    x: 2 * 60,
    y: 9 * 60,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    punching: false,
  });

  // 1. Claim Starter Pond Kit (idempotent)
  await srv2.handleClientMessage({ type: 'tile_action', tx: 14, ty: 10, kind: 'claim_pond_starter_kit', payload: {} });
  await srv2.handleClientMessage({ type: 'tile_action', tx: 14, ty: 10, kind: 'claim_pond_starter_kit', payload: {} });
  let snap = await srv2.getSnapshot();
  assert.equal(snap.world?.pondStarterKitClaimed, true);
  assert.equal(snap.profile?.inventory.find((s) => s.itemId === POND_ITEM_IDS.POND_WATER)?.qty, 6);
  assert.equal(snap.profile?.inventory.find((s) => s.itemId === POND_ITEM_IDS.TACKLE_BOX)?.qty, 1);

  // 2. Place Pond Water, Tackle Box, Bio-Infuser in left wing (x = 2..4, y = 9)
  await srv2.handleClientMessage({ type: 'place_tile', tx: 2, ty: 9, itemId: POND_ITEM_IDS.POND_WATER });
  await srv2.handleClientMessage({ type: 'place_tile', tx: 3, ty: 9, itemId: POND_ITEM_IDS.TACKLE_BOX });
  await srv2.handleClientMessage({ type: 'place_tile', tx: 4, ty: 9, itemId: POND_ITEM_IDS.BIO_INFUSER });

  snap = await srv2.getSnapshot();
  assert.equal(snap.world!.fg[9 * snap.world!.width + 2], ITEM_IDS.POND_WATER);
  assert.equal(snap.world!.fluidType?.[9 * snap.world!.width + 2], 1);
  assert.ok(snap.world!.tackleBoxes?.['3,9']);
  assert.ok(snap.world!.bioInfusers?.['4,9']);

  // 3. Fill Watering Can and hydrate plowed soil
  await srv2.handleClientMessage({ type: 'tile_action', tx: 2, ty: 9, kind: 'fill_watering_can', payload: {} });
  assert.equal(srv2.toAuthUserProfile()!.wateringCanCharges, WATERING_CAN_MAX_CHARGES);
  await srv2.handleClientMessage({ type: 'tile_action', tx: 1, ty: 10, kind: 'water_plowed_soil', payload: {} });
  assert.equal(srv2.toAuthUserProfile()!.wateringCanCharges, WATERING_CAN_MAX_CHARGES - 1);
  snap = await srv2.getSnapshot();
  assert.ok(snap.world!.hydratedSoil?.['1,10']);

  // 4. Catch fish, update Pond Codex + Angler Mastery
  events.length = 0;
  await srv2.handleClientMessage({
    type: 'tile_action',
    tx: 2,
    ty: 9,
    kind: 'pond_fish_catch',
    payload: { rodItemId: POND_ITEM_IDS.POND_ROD_BAMBOO, qualityScore: 0.92, isPerfect: true },
  });
  const catchMsg = events.find((e) => e.type === 'pond_catch_result');
  assert.ok(catchMsg && catchMsg.type === 'pond_catch_result');
  snap = await srv2.getSnapshot();
  assert.equal(Object.keys(snap.world!.pondCodex ?? {}).length, 1);

  // 5. Refine caught fish into Bio-Catalyst
  await srv2.handleClientMessage({
    type: 'tile_action',
    tx: 4,
    ty: 9,
    kind: 'bio_infuser_refine',
    payload: { mode: 'catalyst', fishItemId: catchMsg.fishItemId },
  });
  snap = await srv2.getSnapshot();
  assert.ok((snap.profile!.inventory.find((s) => s.itemId === POND_ITEM_IDS.BIO_CATALYST)?.qty ?? 0) >= 1);

  // 6. Placed Tackle Box auto-starts immediately with 0 power draw, can be overclocked, ticks to ready, and drops physical baits on punch
  snap = await srv2.getSnapshot();
  assert.equal(TACKLE_BOX_POWER_MILLI_UNITS, 0);
  assert.equal(snap.world!.tackleBoxes!['3,9'].status, 'active');
  assert.equal(getHomeworldPowerSummary(snap.world!).allocatedMilliUnits, 0);
  const startBefore = snap.world!.tackleBoxes!['3,9'].cycleStartedAtMs!;
  await srv2.handleClientMessage({ type: 'tile_action', tx: 3, ty: 9, kind: 'overclock_provider', payload: {} });
  snap = await srv2.getSnapshot();
  assert.ok(snap.world!.tackleBoxes!['3,9'].cycleStartedAtMs! < startBefore);

  // Advance clock past interval -> transitions to ready
  await srv2.tickActiveWorld(Date.now() + TACKLE_BOX_MAX_INTERVAL_MS + 1000);
  snap = await srv2.getSnapshot();
  assert.equal(snap.world!.tackleBoxes!['3,9'].status, 'ready');
  assert.equal(getHomeworldPowerSummary(snap.world!).allocatedMilliUnits, 0);

  // Clear prior events and verify punching a ready Tackle Box emits physical WorldDrop(s) & restarts cycle immediately
  events.length = 0;
  await srv2.handleClientMessage({ type: 'punch_tile', tx: 3, ty: 9 });
  const tbDrops = events.filter((e) => e.type === 'drop_spawned');
  assert.ok(tbDrops.length >= 1, 'Expected Tackle Box harvest to spawn physical bait drop(s)');
  snap = await srv2.getSnapshot();
  assert.equal(snap.world!.tackleBoxes!['3,9'].status, 'active', 'Expected next cycle to auto-start immediately');

  // Verify ATM Machine & Matteragen also spawn physical drops/gems on punch/harvest
  await srv2.setDeveloperMode(true);
  await srv2.handleClientMessage({
    type: 'admin_action',
    action: 'grant_item',
    itemId: ITEM_IDS.ATM_MACHINE,
    qty: 1,
  });
  await srv2.handleClientMessage({ type: 'place_tile', tx: 5, ty: 9, itemId: ITEM_IDS.ATM_MACHINE });
  await srv2.handleClientMessage({ type: 'admin_action', action: 'charge_all_providers' });
  events.length = 0;
  await srv2.handleClientMessage({ type: 'punch_tile', tx: 5, ty: 9 });
  const atmDrop = events.find((e) => e.type === 'drop_spawned');
  assert.ok(atmDrop && atmDrop.type === 'drop_spawned' && atmDrop.drop.isGem === true, 'Expected ATM harvest to spawn physical gem drop');
});

test('Tackle Box has no interactive inspect modal while Bio-Infuser, Fishing Station, and Aquarium Tank remain registered', () => {
  const world = generateWorld('TEST_REGISTRY', false, { isPersonalWorld: true });

  // Place Tackle Box at 10,10 (active)
  world.fg[10 * world.width + 10] = ITEM_IDS.TACKLE_BOX;
  world.tackleBoxes = {
    '10,10': {
      x: 10,
      y: 10,
      ownerId: 'player_1',
      placedAtMs: Date.now(),
      lastHarvestMs: Date.now(),
      intervalMs: 3600000,
      status: 'active',
      isReady: false,
    },
  };
  const tbCtx = buildTileRegistryContext(world, 10, 10, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(tbCtx), false);
  assert.equal(shouldSmartInteractOnTap(tbCtx), false);
  assert.equal(shouldInspectOnBlockedBreak(tbCtx), false);
  assert.equal(detectRegistrySmartContext(tbCtx), null);

  // Ready status exposes Harvest action without opening an interactive modal
  world.tackleBoxes['10,10'].status = 'ready';
  world.tackleBoxes['10,10'].isReady = true;
  const tbReadyAction = detectRegistrySmartContext(tbCtx);
  assert.ok(tbReadyAction);
  assert.equal(tbReadyAction.verb, 'Harvest');
  assert.equal(tbReadyAction.actionKind, 'harvest');
  assert.equal(tbReadyAction.tone, 'emerald');

  // Place Bio-Infuser at 11,10
  world.fg[10 * world.width + 11] = ITEM_IDS.BIO_INFUSER;
  const biCtx = buildTileRegistryContext(world, 11, 10, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(biCtx), true);
  assert.equal(shouldSmartInteractOnTap(biCtx), true);
  const biAction = detectRegistrySmartContext(biCtx);
  assert.ok(biAction);
  assert.equal(biAction.label, 'Bio-Infuser');
  assert.equal(biAction.verb, 'Infuse');

  // Place Fishing Station at 12,10
  world.fg[10 * world.width + 12] = ITEM_IDS.FISHING_STATION;
  const fsCtx = buildTileRegistryContext(world, 12, 10, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(fsCtx), true);
  assert.equal(shouldSmartInteractOnTap(fsCtx), true);

  // Place Aquarium Tank at 13,10
  world.fg[10 * world.width + 13] = ITEM_IDS.AQUARIUM_TANK;
  const atCtx = buildTileRegistryContext(world, 13, 10, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(atCtx), true);
  assert.equal(shouldSmartInteractOnTap(atCtx), true);
});

