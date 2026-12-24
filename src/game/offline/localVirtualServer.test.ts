import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, ITEM_IDS, RETIRED_ITEM_IDS } from '../catalog.ts';
import { generateWorld } from '../worldGen.ts';
import { MemoryOfflineKvStore } from './indexedDbStore.ts';
import { LocalVirtualServer } from './localVirtualServer.ts';

test('createInitialProfileAndWorld creates single profile and unique Homeworld v2', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.initialize();

  assert.equal(await srv.hasSave(), false);
  const bad = await srv.createInitialProfileAndWorld('ab', 'NEXUS');
  assert.equal(bad.ok, false);

  const created = await srv.createInitialProfileAndWorld('Nova', 'sanctuary');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.profile.username, 'Nova');
  assert.equal(created.world.name, 'SANCTUARY');
  assert.equal(created.world.isPersonalRealm, true);
  assert.equal(await srv.hasSave(), true);

  const summaries = srv.listWorldSummaries();
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].name, 'SANCTUARY');
});

test('renameProfile and renameWorld update persisted names and reject reserved names', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Nova', 'MYHOME');

  const rp = await srv.renameProfile('Astra');
  assert.equal(rp.ok, true);
  if (rp.ok) assert.equal(rp.profile.username, 'Astra');

  const badWorld = await srv.renameWorld('NEXUS');
  assert.equal(badWorld.ok, false);

  const rw = await srv.renameWorld('STARBASE');
  assert.equal(rw.ok, true);
  if (rw.ok) assert.equal(rw.world.name, 'STARBASE');

  const reloaded = new LocalVirtualServer(kv);
  const snap = await reloaded.getSnapshot();
  assert.equal(snap.profile?.username, 'Astra');
  assert.equal(snap.world?.name, 'STARBASE');
  assert.equal(snap.profile?.ownedWorldName, 'STARBASE');
});

test('resetWorld preserves profile currencies and inventory while resetting layout', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Nova', 'GARDEN');

  // Seed some progress
  const snapBefore = await srv.getSnapshot();
  assert.ok(snapBefore.profile && snapBefore.world);
  snapBefore.profile.gems = 777;
  snapBefore.profile.inventory.push({ itemId: ITEM_IDS.GP_DIRT, qty: 25 });
  await kv.set('solo_profile_v1', snapBefore.profile);

  const reloaded = new LocalVirtualServer(kv);
  const res = await reloaded.resetWorld();
  assert.equal(res.ok, true);

  const after = await reloaded.getSnapshot();
  assert.equal(after.profile?.gems, 777);
  assert.equal(
    after.profile?.inventory.find((s) => s.itemId === ITEM_IDS.GP_DIRT)?.qty,
    25
  );
  assert.equal(after.world?.name, 'GARDEN');
});

test('resetEverything wipes local save completely', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Nova', 'SOLO');
  assert.equal(await srv.hasSave(), true);

  await srv.resetEverything();
  assert.equal(await srv.hasSave(), false);
  const snap = await srv.getSnapshot();
  assert.equal(snap.profile, null);
  assert.equal(snap.world, null);
});

test('legacy multi-account IndexedDB save auto-migrates, drops NEXUS, and sanitizes retired items', async () => {
  const kv = new MemoryOfflineKvStore();
  const retiredId = Array.from(RETIRED_ITEM_IDS)[0];
  assert.equal(typeof retiredId, 'number');

  const nexusWorld = generateWorld('NEXUS', false, { isPersonalWorld: false });
  const personalWorld = generateWorld('OLDFARM', false, { isPersonalWorld: true });
  personalWorld.fg[0] = retiredId;

  await kv.set('accounts_v1', [
    {
      id: 'legacy_1',
      username: 'LegacyHero',
      role: 'admin',
      gems: 500,
      ownedWorldName: 'OLDFARM',
      inventory: [
        { itemId: ITEM_IDS.FIST, qty: 1 },
        { itemId: retiredId, qty: 99 },
        { itemId: ITEM_IDS.GP_DIRT, qty: 12 },
      ],
    },
  ]);
  await kv.set('world_index_v1', ['NEXUS', 'OLDFARM']);
  await kv.set('world_NEXUS', nexusWorld);
  await kv.set('world_OLDFARM', personalWorld);

  const srv = new LocalVirtualServer(kv);
  const snap = await srv.getSnapshot();
  assert.ok(snap.profile && snap.world);
  assert.equal(snap.profile.username, 'LegacyHero');
  assert.equal(snap.profile.role, 'player');
  assert.equal(snap.profile.gems, 500);
  assert.equal(snap.world.name, 'OLDFARM');
  assert.equal(snap.world.fg[0], ITEM_IDS.AIR);
  assert.equal(
    snap.profile.inventory.some((s) => s.itemId === retiredId),
    false
  );
  assert.equal(
    snap.profile.inventory.find((s) => s.itemId === ITEM_IDS.GP_DIRT)?.qty,
    12
  );
  // Old multi-account keys cleaned
  assert.equal(await kv.get('accounts_v1'), null);
  assert.equal(await kv.get('world_NEXUS'), null);
});

test('exportSoloBackup roundtrips cleanly, migrates legacy backup JSON, and rejects corrupt JSON', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Nova', 'ARCHIVE');

  const json = await srv.exportSoloBackup();
  const preview = srv.previewBackupJson(json);
  assert.equal(preview.ok, true);
  if (preview.ok) {
    assert.equal(preview.summary.format, 'alteria-solo-backup-v1');
    assert.equal(preview.summary.explorerName, 'Nova');
    assert.equal(preview.summary.worldName, 'ARCHIVE');
  }

  // Corrupt JSON rejected
  assert.equal(srv.previewBackupJson('{broken').ok, false);
  assert.equal((await srv.importSoloBackup('{"format":"unknown"}')).ok, false);

  // Import into fresh server
  const kv2 = new MemoryOfflineKvStore();
  const srv2 = new LocalVirtualServer(kv2);
  const imported = await srv2.importSoloBackup(json);
  assert.equal(imported.ok, true);
  if (imported.ok) assert.equal(imported.migratedFromLegacy, false);

  // Legacy backup format migration
  const retiredId = Array.from(RETIRED_ITEM_IDS)[0];
  const legacyWorld = generateWorld('LEGACYHOME', false, { isPersonalWorld: true });
  const legacyJson = JSON.stringify({
    format: 'alteria-offline-backup-v1',
    accounts: [
      {
        id: 'acc_old',
        username: 'OldTimer',
        ownedWorldName: 'LEGACYHOME',
        inventory: [{ itemId: retiredId, qty: 5 }],
      },
    ],
    worlds: [legacyWorld],
  });
  const legacyImport = await srv2.importSoloBackup(legacyJson);
  assert.equal(legacyImport.ok, true);
  if (legacyImport.ok) {
    assert.equal(legacyImport.migratedFromLegacy, true);
    assert.equal(legacyImport.summary.worldName, 'LEGACYHOME');
  }
  const finalSnap = await srv2.getSnapshot();
  assert.equal(finalSnap.profile?.inventory.some((s) => s.itemId === retiredId), false);
});

test('CATALOG purge excludes every RETIRED_ITEM_IDS entry', () => {
  for (const id of RETIRED_ITEM_IDS) {
    assert.equal(CATALOG[id], undefined, `Retired item ${id} should not exist in CATALOG`);
  }
});

test('Farmer Market vendor actions, fertilizer consumables, and mature crop harvest work end-to-end', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Botanist', 'MEADOW');

  const events: Array<{ type: string; [key: string]: unknown }> = [];
  srv.connectSocket((msg) => events.push(msg as { type: string; [key: string]: unknown }));
  await srv.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });

  // Seed starting Digibits so player can buy seeds & fertilizers from Hub Marketplace before joining world
  const snapInit = await srv.getSnapshot();
  assert.ok(snapInit.profile && snapInit.world);
  snapInit.profile.alterbits = 1000;
  await kv.set('solo_profile_v1', snapInit.profile);
  const liveSrv = new LocalVirtualServer(kv);
  const liveEvents: Array<{ type: string; [key: string]: unknown }> = [];
  liveSrv.connectSocket((msg) => liveEvents.push(msg as { type: string; [key: string]: unknown }));
  await liveSrv.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });

  // Buy 5x Turnip Seeds (cost 5 * 20 = 100 DB) and 2x Fertilizers (45 + 95 = 140 DB)
  await liveSrv.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_seed',
    itemId: ITEM_IDS.CROP_SEED_TURNIP,
    qty: 5,
  });
  await liveSrv.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_fertilizer',
    itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM,
    qty: 1,
  });
  await liveSrv.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_fertilizer',
    itemId: ITEM_IDS.FERTILIZER_BOUNTIFUL,
    qty: 1,
  });

  // Locked T20 Saffron seed rejected at Crop Mastery Lv.1
  await liveSrv.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_seed',
    itemId: ITEM_IDS.CROP_SEED_SAFFRON,
    qty: 1,
  });
  assert.ok(liveEvents.some((e) => e.type === 'world_error' && String(e.message).includes('Crop Mastery Lv.45')));

  // Join world, plow soil at (2, 10), plant Turnip seed at (2, 9), apply Rapid-Bloom Fertilizer
  await liveSrv.handleClientMessage({ type: 'join_world', worldName: 'MEADOW' });
  await liveSrv.handleClientMessage({ type: 'move', x: 2 * 60, y: 9 * 60, vx: 0, vy: 0, facing: 1, grounded: true, punching: false });
  await liveSrv.handleClientMessage({ type: 'plow_tile', tx: 2, ty: 10 });
  await liveSrv.handleClientMessage({ type: 'place_tile', tx: 2, ty: 9, itemId: ITEM_IDS.CROP_SEED_TURNIP });

  const midSnap = await liveSrv.getSnapshot();
  const planted = midSnap.world?.plants['2,9'];
  assert.ok(planted);
  const initialRemaining = planted.maturityAt - Date.now();
  assert.ok(initialRemaining > 20_000);

  await liveSrv.handleClientMessage({
    type: 'use_consumable',
    itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM,
    tx: 2,
    ty: 9,
  });
  const afterFertSnap = await liveSrv.getSnapshot();
  const fertPlant = afterFertSnap.world?.plants['2,9'];
  assert.equal(fertPlant?.fertilizerKind, 'speed');
  assert.ok((fertPlant!.maturityAt - Date.now()) < initialRemaining * 0.65);

  // Fast-forward maturity and apply Bountiful Harvest test by setting maturityAt slightly ahead then harvesting
  fertPlant!.maturityAt = Date.now() - 1000;
  fertPlant!.fertilizerKind = 'yield';
  await kv.set('solo_world_v1', afterFertSnap.world);
  const harvestSrv = new LocalVirtualServer(kv);
  await harvestSrv.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });
  await harvestSrv.handleClientMessage({ type: 'join_world', worldName: 'MEADOW' });
  await harvestSrv.handleClientMessage({ type: 'move', x: 2 * 60, y: 9 * 60, vx: 0, vy: 0, facing: 1, grounded: true, punching: false });

  // Punch 3 hits (Turnip crop hardness = 3)
  await harvestSrv.handleClientMessage({ type: 'punch_tile', tx: 2, ty: 9 });
  await harvestSrv.handleClientMessage({ type: 'punch_tile', tx: 2, ty: 9 });
  await harvestSrv.handleClientMessage({ type: 'punch_tile', tx: 2, ty: 9 });

  const postHarvest = await harvestSrv.getSnapshot();
  const turnipStack = postHarvest.profile?.inventory.find((s) => s.itemId === ITEM_IDS.CROP_TURNIP);
  assert.ok(turnipStack && turnipStack.qty >= 3); // base minYield 2 + 50% yield fertilizer bonus >= 3
  assert.ok((postHarvest.profile?.cropMasteryXp ?? 0) > 0);

  // Sell All Crops back at Farmer's Market
  const dbBeforeSell = postHarvest.profile!.alterbits;
  await harvestSrv.handleClientMessage({ type: 'vendor_action', action: 'sell_all_crops' });
  const afterSell = await harvestSrv.getSnapshot();
  assert.ok(afterSell.profile!.alterbits > dbBeforeSell);
  assert.equal(afterSell.profile!.inventory.some((s) => s.itemId === ITEM_IDS.CROP_TURNIP), false);
});

test('Homeworld World Size upgrade emits symmetric resizeDeltaX and shifts entities outward', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Architect', 'CITADEL');
  const snap = await srv.getSnapshot();
  assert.ok(snap.profile && snap.world);
  snap.profile.alterbits = 10_000;
  snap.world.coreTokens = 10;
  snap.world.matteragenEngines = {
    '5,9': {
      x: 5,
      y: 9,
      typeId: ITEM_IDS.MATTERAGEN_BOTANICAL,
      instanceId: 'MG-RESIZE',
      level: 1,
      placedAtMs: 1,
      lastHarvestMs: 1,
      isReady: false,
    },
  };
  await kv.set('solo_profile_v1', snap.profile);
  await kv.set('solo_world_v1', snap.world);

  const srv2 = new LocalVirtualServer(kv);
  const events: Array<{ type: string; [key: string]: unknown }> = [];
  srv2.connectSocket((msg) => events.push(msg as { type: string; [key: string]: unknown }));
  await srv2.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });
  await srv2.handleClientMessage({ type: 'join_world', worldName: 'CITADEL' });

  // Upgrade T1 (buildWidth=21, leftWing=10) -> T2 (buildWidth=22, leftWing=11) -> T3 (buildWidth=23, leftWing=11)
  await srv2.handleClientMessage({ type: 'homeworld_upgrade', track: 'world_size' });
  const resizeEvt = events.find((e) => e.type === 'world_resized');
  assert.ok(resizeEvt);
  assert.equal(resizeEvt.resizeDeltaX, 1);

  const resizedSnap = await srv2.getSnapshot();
  assert.equal(resizedSnap.world?.sizeTier, 2);
  assert.ok(resizedSnap.world?.matteragenEngines?.['6,9']);
  assert.equal(resizedSnap.world?.worldLock?.x, 14);
});

