import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, GEM_STORE_LISTINGS, getCropSpec, ITEM_IDS, RETIRED_ITEM_IDS } from '../catalog.ts';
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
  assert.equal(resizedSnap.world?.worldLock?.x, 15);
});

test('Server-side handlers enforce 9x3 Homeworld system protection while allowing terrain edits directly beneath platform', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Warden', 'SANCTUM');

  const snap = await srv.getSnapshot();
  assert.ok(snap.profile && snap.world);
  snap.profile.inventory.push(
    { itemId: ITEM_IDS.GP_DIRT, qty: 10 },
    { itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM, qty: 2 }
  );
  await kv.set('solo_profile_v1', snap.profile);

  const live = new LocalVirtualServer(kv);
  const acks: Array<{ ackId?: string; ok?: boolean }> = [];
  live.connectSocket((msg) => {
    if (msg.type === 'action_ack') acks.push({ ackId: msg.ackId, ok: msg.ok });
  });
  await live.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });
  await live.handleClientMessage({ type: 'join_world', worldName: 'SANCTUM' });

  // Place player directly above WorldCore platform (14, 9) so reach covers 10..18, y=8..11
  await live.handleClientMessage({
    type: 'move',
    x: 14 * 60,
    y: 9 * 60,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    punching: false,
  });

  // Protected platform & 2-row reserved system area must reject break, place, plow, consumable, sign, and door config
  await live.handleClientMessage({ type: 'punch_tile', tx: 10, ty: 10, ackId: 'prot_break_plat' });
  await live.handleClientMessage({
    type: 'place_tile',
    tx: 11,
    ty: 8,
    itemId: ITEM_IDS.GP_DIRT,
    ackId: 'prot_place_toprow',
  });
  await live.handleClientMessage({ type: 'plow_tile', tx: 18, ty: 10, ackId: 'prot_plow_plat' });
  await live.handleClientMessage({
    type: 'use_consumable',
    itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM,
    tx: 12,
    ty: 9,
    ackId: 'prot_fert',
  });
  await live.handleClientMessage({
    type: 'tile_action',
    kind: 'sign',
    tx: 12,
    ty: 9,
    payload: { text: 'Blocked' },
    ackId: 'prot_sign',
  });
  await live.handleClientMessage({
    type: 'tile_action',
    kind: 'configure_door',
    tx: 14,
    ty: 9,
    payload: { targetX: 5, targetY: 9 },
    ackId: 'prot_door',
  });

  assert.equal(acks.find((a) => a.ackId === 'prot_break_plat')?.ok, false);
  assert.equal(acks.find((a) => a.ackId === 'prot_place_toprow')?.ok, false);
  assert.equal(acks.find((a) => a.ackId === 'prot_plow_plat')?.ok, false);
  assert.equal(acks.find((a) => a.ackId === 'prot_fert')?.ok, false);
  assert.equal(acks.find((a) => a.ackId === 'prot_sign')?.ok, false);
  assert.equal(acks.find((a) => a.ackId === 'prot_door')?.ok, false);

  // Terrain directly underneath the platform (14, 11) is normal editable dirt (not protected!)
  await live.handleClientMessage({ type: 'punch_tile', tx: 14, ty: 11, ackId: 'below_break_1' });
  assert.equal(acks.find((a) => a.ackId === 'below_break_1')?.ok, true);
});

test('Marketplace atomic checkout across all 3 storefronts validates currency, qty, capacity, duplicate txId, and persists across reload', async () => {
  const kv = new MemoryOfflineKvStore();
  const srv = new LocalVirtualServer(kv);
  await srv.createInitialProfileAndWorld('Merchant', 'BAZAAR');

  // Seed starting Gems & Digibits
  const initSnap = await srv.getSnapshot();
  assert.ok(initSnap.profile);
  initSnap.profile.gems = 12_000;
  initSnap.profile.alterbits = 1_500;
  await kv.set('solo_profile_v1', initSnap.profile);

  const live = new LocalVirtualServer(kv);
  const acks: Array<{ ackId?: string; ok?: boolean; errorMessage?: string }> = [];
  live.connectSocket((msg) => {
    if (msg.type === 'action_ack') {
      acks.push({ ackId: msg.ackId, ok: msg.ok, errorMessage: msg.errorMessage });
    }
  });
  await live.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });

  // 1. Farmer's Market (Digibits): custom qty buy + duplicate txId prevention
  await live.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_seed',
    itemId: ITEM_IDS.CROP_SEED_TURNIP,
    qty: 10,
    txId: 'tx_farm_seed_1',
    ackId: 'ack_1',
  });
  // Replay exact same txId -> rejected with zero double-spend
  await live.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_seed',
    itemId: ITEM_IDS.CROP_SEED_TURNIP,
    qty: 10,
    txId: 'tx_farm_seed_1',
    ackId: 'ack_dup_1',
  });
  // Invalid quantities rejected cleanly (zero mutation)
  await live.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_seed',
    itemId: ITEM_IDS.CROP_SEED_TURNIP,
    qty: 0,
    txId: 'tx_bad_qty_0',
    ackId: 'ack_bad_0',
  });
  await live.handleClientMessage({
    type: 'vendor_action',
    action: 'buy_seed',
    itemId: ITEM_IDS.CROP_SEED_TURNIP,
    qty: -3,
    txId: 'tx_bad_qty_neg',
    ackId: 'ack_bad_neg',
  });

  assert.equal(acks.find((a) => a.ackId === 'ack_1')?.ok, true);
  assert.equal(acks.find((a) => a.ackId === 'ack_dup_1')?.ok, false);
  assert.equal(acks.find((a) => a.ackId === 'ack_bad_0')?.ok, false);
  assert.equal(acks.find((a) => a.ackId === 'ack_bad_neg')?.ok, false);

  let snap = await live.getSnapshot();
  const turnipUnitPrice = getCropSpec(ITEM_IDS.CROP_SEED_TURNIP)!.seedAlterbitPrice;
  assert.equal(snap.profile?.alterbits, 1_500 - 10 * turnipUnitPrice);
  assert.equal(
    snap.profile?.inventory.find((s) => s.itemId === ITEM_IDS.CROP_SEED_TURNIP)?.qty,
    10
  );

  // 2. Farmer's Market (Gems): Seed Pot multi-qty purchase (2x 500 Gems = 1,000 Gems)
  await live.handleClientMessage({
    type: 'buy_gem_store',
    listingId: 'store_seed_pot',
    qty: 2,
    txId: 'tx_seed_pot_2',
    ackId: 'ack_seed_pot',
  });
  assert.equal(acks.find((a) => a.ackId === 'ack_seed_pot')?.ok, true);
  snap = await live.getSnapshot();
  assert.equal(snap.profile?.gems, 11_000);
  assert.equal(snap.profile?.inventory.find((s) => s.itemId === ITEM_IDS.SEED_POT)?.qty, 2);

  // 3. World & Construction (Gems): Matteragen Botanical qty 2
  const mgListing = GEM_STORE_LISTINGS.find((l) => l.id === 'store_matteragen_botanical')!;
  await live.handleClientMessage({
    type: 'buy_gem_store',
    listingId: 'store_matteragen_botanical',
    qty: 2,
    txId: 'tx_mg_t1',
    ackId: 'ack_mg_t1',
  });
  assert.equal(acks.find((a) => a.ackId === 'ack_mg_t1')?.ok, true);
  snap = await live.getSnapshot();
  assert.equal(snap.profile?.gems, 11_000 - mgListing.gemPrice * 2);
  assert.equal(
    snap.profile?.inventory.find((s) => s.itemId === ITEM_IDS.MATTERAGEN_BOTANICAL)?.qty,
    2
  );

  // 4. Equipment & Adventure (Gems): Explorer Set + Orbital Pioneer Supply (randomPool) + Backpack Upgrade
  await live.handleClientMessage({
    type: 'buy_gem_store',
    listingId: 'store_explorer_set',
    qty: 1,
    txId: 'tx_explorer_1',
    ackId: 'ack_explorer',
  });
  await live.handleClientMessage({
    type: 'buy_gem_store',
    listingId: 'store_orbital_pioneer_supply',
    qty: 1,
    txId: 'tx_orbital_1',
    ackId: 'ack_orbital',
  });
  await live.handleClientMessage({
    type: 'upgrade_inventory_slots',
    txId: 'tx_bag_1',
    ackId: 'ack_bag_1',
  });
  // Duplicate backpack upgrade txId rejected
  await live.handleClientMessage({
    type: 'upgrade_inventory_slots',
    txId: 'tx_bag_1',
    ackId: 'ack_bag_dup',
  });

  assert.equal(acks.find((a) => a.ackId === 'ack_explorer')?.ok, true);
  assert.equal(acks.find((a) => a.ackId === 'ack_orbital')?.ok, true);
  assert.equal(acks.find((a) => a.ackId === 'ack_bag_1')?.ok, true);
  assert.equal(acks.find((a) => a.ackId === 'ack_bag_dup')?.ok, false);

  // 5. Atomic capacity rejection: fill Backpack slots to exact cap and verify multi-item pack fails with 0 Gem loss
  snap = await live.getSnapshot();
  assert.ok(snap.profile);
  const maxSlots = snap.profile.maxInventorySlots; // 24 + 4 = 28
  assert.equal(maxSlots, 28);
  const existingIds = new Set(snap.profile.inventory.map((s) => s.itemId));
  const buildersGrantIds = new Set(
    GEM_STORE_LISTINGS.find((l) => l.id === 'store_builders_mix')!.grants.map((g) => g.itemId)
  );
  // Fill remaining standard backpack slots with valid retained blocks not in store_builders_mix
  const fillerIds = Object.values(CATALOG)
    .filter(
      (d) =>
        d.category === 'foreground' &&
        d.id !== ITEM_IDS.AIR &&
        !existingIds.has(d.id) &&
        !buildersGrantIds.has(d.id)
    )
    .map((d) => d.id);
  let filled = 0;
  for (const id of fillerIds) {
    const standardUsed = snap.profile.inventory.filter(
      (s) => s.qty > 0 && s.itemId !== ITEM_IDS.FIST && s.itemId !== ITEM_IDS.WRENCH && CATALOG[s.itemId]?.category !== 'wearable' && CATALOG[s.itemId]?.category !== 'tool'
    ).length;
    if (standardUsed >= maxSlots) break;
    snap.profile.inventory.push({ itemId: id, qty: 1 });
    filled += 1;
  }
  assert.ok(filled > 0);
  const gemsBeforeFull = snap.profile.gems;
  const invLenBeforeFull = snap.profile.inventory.length;
  await kv.set('solo_profile_v1', snap.profile);

  const fullSrv = new LocalVirtualServer(kv);
  const fullAcks: Array<{ ackId?: string; ok?: boolean; errorMessage?: string }> = [];
  fullSrv.connectSocket((msg) => {
    if (msg.type === 'action_ack') fullAcks.push({ ackId: msg.ackId, ok: msg.ok, errorMessage: msg.errorMessage });
  });
  await fullSrv.handleClientMessage({ type: 'hello', token: 'solo_local_profile' });

  // Attempt buying Builder's Mix (needs new backpack slots) -> MUST fail atomically with 0 gem deduction and 0 partial grants
  await fullSrv.handleClientMessage({
    type: 'buy_gem_store',
    listingId: 'store_builders_mix',
    qty: 1,
    txId: 'tx_full_bag',
    ackId: 'ack_full_bag',
  });
  assert.equal(fullAcks.find((a) => a.ackId === 'ack_full_bag')?.ok, false);
  const afterFull = await fullSrv.getSnapshot();
  assert.equal(afterFull.profile?.gems, gemsBeforeFull);
  assert.equal(afterFull.profile?.inventory.length, invLenBeforeFull);

  // 6. Reload persistence verification
  const reloaded = new LocalVirtualServer(kv);
  const reloadedSnap = await reloaded.getSnapshot();
  assert.equal(reloadedSnap.profile?.gems, gemsBeforeFull);
  assert.equal(reloadedSnap.profile?.maxInventorySlots, 28);
  assert.equal(reloadedSnap.profile?.inventory.find((s) => s.itemId === ITEM_IDS.SEED_POT)?.qty, 2);
  assert.equal(
    reloadedSnap.profile?.inventory.find((s) => s.itemId === ITEM_IDS.MATTERAGEN_BOTANICAL)?.qty,
    2
  );
});


