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
