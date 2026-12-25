import assert from 'node:assert/strict';
import test from 'node:test';

import { CATALOG, ITEM_IDS } from '../src/game/catalog.ts';
import type { InventorySlot } from '../src/game/network.ts';
import { MemoryOfflineKvStore } from '../src/game/offline/indexedDbStore.ts';
import {
  LocalVirtualServer,
  type SoloProfileRecord,
} from '../src/game/offline/localVirtualServer.ts';
import {
  SCAVENGER_GATEWAY_TTL_MS,
  SCAVENGER_SESSION_TTL_MS,
  getScavengerTile,
  setScavengerTile,
} from '../src/game/scavengerWorld.ts';

async function createServerWithItems(items: InventorySlot[]): Promise<LocalVirtualServer> {
  const store = new MemoryOfflineKvStore();
  const server = new LocalVirtualServer(store);
  const created = await server.createInitialProfileAndWorld('Tester', 'TESTWORLD');
  assert.equal(created.ok, true);

  // Seed inventory through persisted profile and reload into a fresh server instance
  // so no test-only backdoor methods are needed on LocalVirtualServer.
  const profile = (await store.get<SoloProfileRecord>('solo_profile_v1'))!;
  for (const item of items) {
    const existing = profile.inventory.find((s) => s.itemId === item.itemId);
    if (existing) {
      existing.qty += item.qty;
    } else {
      profile.inventory.push({ ...item });
    }
  }
  await store.set('solo_profile_v1', profile);

  const reloaded = new LocalVirtualServer(store);
  await reloaded.initialize();
  return reloaded;
}

async function getQty(server: LocalVirtualServer, itemId: number): Promise<number> {
  const snap = await server.getSnapshot();
  const slot = snap.profile?.inventory.find((s) => s.itemId === itemId);
  return slot?.qty ?? 0;
}

test('craftRecipe processed_wood consumes 1 TREE_LOGS and grants 1 PROCESSED_WOOD', async () => {
  const server = await createServerWithItems([{ itemId: ITEM_IDS.TREE_LOGS, qty: 2 }]);

  const res = await server.craftRecipe('processed_wood');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.outputItemId, ITEM_IDS.PROCESSED_WOOD);
  assert.equal(res.outputQty, 1);
  assert.equal(await getQty(server, ITEM_IDS.TREE_LOGS), 1);
  assert.equal(await getQty(server, ITEM_IDS.PROCESSED_WOOD), 1);
});

test('craftRecipe crappy_axe fails atomically when missing CRAPPY_AXHEAD or WOODEN_TOOL_HANDLE', async () => {
  // Missing WOODEN_TOOL_HANDLE
  const serverA = await createServerWithItems([{ itemId: ITEM_IDS.CRAPPY_AXHEAD, qty: 1 }]);
  const beforeA = (await serverA.getSnapshot()).profile!.inventory;
  const resA = await serverA.craftRecipe('crappy_axe');
  assert.equal(resA.ok, false);
  const afterA = (await serverA.getSnapshot()).profile!.inventory;
  assert.deepEqual(afterA, beforeA);

  // Missing CRAPPY_AXHEAD
  const serverB = await createServerWithItems([{ itemId: ITEM_IDS.WOODEN_TOOL_HANDLE, qty: 1 }]);
  const beforeB = (await serverB.getSnapshot()).profile!.inventory;
  const resB = await serverB.craftRecipe('crappy_axe');
  assert.equal(resB.ok, false);
  const afterB = (await serverB.getSnapshot()).profile!.inventory;
  assert.deepEqual(afterB, beforeB);
});

test('craftRecipe unknown recipe fails cleanly without mutating inventory', async () => {
  const server = await createServerWithItems([{ itemId: ITEM_IDS.TREE_LOGS, qty: 3 }]);
  const before = (await server.getSnapshot()).profile!.inventory;

  const res = await server.craftRecipe('unknown');
  assert.equal(res.ok, false);

  const after = (await server.getSnapshot()).profile!.inventory;
  assert.deepEqual(after, before);
});

test('useScavengerScroll consumes 1 scroll and creates gateway expiring in 60_000 ms', async () => {
  const server = await createServerWithItems([{ itemId: ITEM_IDS.BASIC_SCAVENGER_SCROLL, qty: 2 }]);
  const now = 1_000_000;

  const res = await server.useScavengerScroll(12, 8, now);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(await getQty(server, ITEM_IDS.BASIC_SCAVENGER_SCROLL), 1);
  assert.equal(res.gateway.tileX, 12);
  assert.equal(res.gateway.tileY, 8);
  assert.equal(res.gateway.createdAt, now);
  assert.equal(res.gateway.gatewayExpiresAt, now + SCAVENGER_GATEWAY_TTL_MS);
  assert.equal(res.gateway.sessionExpiresAt, null);
});

test('useScavengerScroll while inside a Scavenger World fails without consuming a scroll', async () => {
  const server = await createServerWithItems([{ itemId: ITEM_IDS.BASIC_SCAVENGER_SCROLL, qty: 2 }]);
  const t0 = 2_000_000;

  const opened = await server.useScavengerScroll(10, 10, t0);
  assert.equal(opened.ok, true);
  if (!opened.ok) return;

  const entered = server.enterScavengerGateway(opened.gateway.sessionId, t0 + 1_000);
  assert.equal(entered.ok, true);
  assert.equal(server.isInScavengerWorld(), true);
  assert.equal(await getQty(server, ITEM_IDS.BASIC_SCAVENGER_SCROLL), 1);

  const nested = await server.useScavengerScroll(0, 0, t0 + 2_000);
  assert.equal(nested.ok, false);
  assert.equal(await getQty(server, ITEM_IDS.BASIC_SCAVENGER_SCROLL), 1);
  assert.equal(server.getActiveScavengerGateway()?.sessionId, opened.gateway.sessionId);
});

test('enterScavengerGateway sets sessionExpiresAt on first join only and preserves it on re-entry', async () => {
  const server = await createServerWithItems([{ itemId: ITEM_IDS.BASIC_SCAVENGER_SCROLL, qty: 1 }]);
  const t0 = 3_000_000;

  const opened = await server.useScavengerScroll(5, 7, t0);
  assert.equal(opened.ok, true);
  if (!opened.ok) return;

  const firstJoinAt = t0 + 5_000;
  const join1 = server.enterScavengerGateway(opened.gateway.sessionId, firstJoinAt);
  assert.equal(join1.ok, true);
  if (!join1.ok) return;

  const expectedSessionExpiry = firstJoinAt + SCAVENGER_SESSION_TTL_MS;
  assert.equal(join1.sessionExpiresAt, expectedSessionExpiry);
  assert.equal(join1.world.seed, opened.gateway.seed);
  assert.equal(typeof join1.spawnX, 'number');
  assert.equal(typeof join1.spawnY, 'number');

  // Exit manually and re-enter 10s later while gateway is still active.
  const exited = server.exitScavengerWorld('manual');
  assert.equal(exited.ok, true);
  if (!exited.ok) return;
  assert.equal(exited.originX, opened.gateway.originX);
  assert.equal(exited.originY, opened.gateway.originY);
  assert.equal(server.isInScavengerWorld(), false);

  const rejoinAt = firstJoinAt + 10_000;
  assert.ok(rejoinAt < opened.gateway.gatewayExpiresAt);
  const join2 = server.enterScavengerGateway(opened.gateway.sessionId, rejoinAt);
  assert.equal(join2.ok, true);
  if (!join2.ok) return;

  assert.equal(join2.sessionExpiresAt, expectedSessionExpiry);
});

test('enterScavengerGateway fails once now >= gatewayExpiresAt', async () => {
  const server = await createServerWithItems([{ itemId: ITEM_IDS.BASIC_SCAVENGER_SCROLL, qty: 1 }]);
  const t0 = 4_000_000;

  const opened = await server.useScavengerScroll(5, 7, t0);
  assert.equal(opened.ok, true);
  if (!opened.ok) return;

  const atExpiry = server.enterScavengerGateway(
    opened.gateway.sessionId,
    opened.gateway.gatewayExpiresAt
  );
  assert.equal(atExpiry.ok, false);

  const afterExpiry = server.enterScavengerGateway(
    opened.gateway.sessionId,
    opened.gateway.gatewayExpiresAt + 1_000
  );
  assert.equal(afterExpiry.ok, false);
});

test('mining COAL_ORE with CRAPPY_PICKAXE breaks faster than FIST, grants COAL on roll, and preserves loot on timeout exit', async () => {
  const server = await createServerWithItems([
    { itemId: ITEM_IDS.BASIC_SCAVENGER_SCROLL, qty: 1 },
    { itemId: ITEM_IDS.CRAPPY_PICKAXE, qty: 1 },
  ]);
  const t0 = 5_000_000;

  const opened = await server.useScavengerScroll(15, 9, t0);
  assert.equal(opened.ok, true);
  if (!opened.ok) return;

  const entered = server.enterScavengerGateway(opened.gateway.sessionId, t0);
  assert.equal(entered.ok, true);
  if (!entered.ok) return;

  // Place two deterministic COAL_ORE targets in the active Scavenger World.
  setScavengerTile(entered.world, 2, 20, ITEM_IDS.COAL_ORE);
  setScavengerTile(entered.world, 3, 20, ITEM_IDS.COAL_ORE);

  const baseHardness = CATALOG[ITEM_IDS.COAL_ORE].hardness;

  // Mine tile (2, 20) with CRAPPY_PICKAXE (1x multiplier).
  let pickHits = 0;
  let lastPickRes;
  while (pickHits < 100) {
    pickHits += 1;
    lastPickRes = await server.scavengerPunchTile(
      2,
      20,
      ITEM_IDS.CRAPPY_PICKAXE,
      t0 + 1_000,
      () => 0.1 // < 0.5 -> guaranteed COAL drop
    );
    assert.equal(lastPickRes.ok, true);
    if (lastPickRes.ok && lastPickRes.broken) break;
  }
  assert.equal(pickHits, baseHardness);
  assert.equal(lastPickRes?.ok && lastPickRes.drop?.itemId, ITEM_IDS.COAL);
  assert.equal(getScavengerTile(entered.world, 2, 20).fg, ITEM_IDS.AIR);
  assert.equal(await getQty(server, ITEM_IDS.COAL), 1);

  // Mine tile (3, 20) with FIST (4.5x multiplier).
  let fistHits = 0;
  let lastFistRes;
  while (fistHits < 100) {
    fistHits += 1;
    lastFistRes = await server.scavengerPunchTile(
      3,
      20,
      ITEM_IDS.FIST,
      t0 + 2_000,
      () => 0.9 // >= 0.5 -> no drop
    );
    assert.equal(lastFistRes.ok, true);
    if (lastFistRes.ok && lastFistRes.broken) break;
  }
  assert.ok(fistHits > pickHits, `expected FIST hits (${fistHits}) > pickaxe hits (${pickHits})`);
  assert.equal(fistHits, Math.ceil(baseHardness * 4.5));
  assert.equal(lastFistRes?.ok && lastFistRes.drop, null);
  assert.equal(getScavengerTile(entered.world, 3, 20).fg, ITEM_IDS.AIR);
  assert.equal(await getQty(server, ITEM_IDS.COAL), 1);

  // Timeout exit returns player to Homeworld origin and keeps all collected loot.
  const exited = server.exitScavengerWorld('timeout');
  assert.equal(exited.ok, true);
  if (!exited.ok) return;
  assert.equal(exited.reason, 'timeout');
  assert.equal(exited.originX, opened.gateway.originX);
  assert.equal(exited.originY, opened.gateway.originY);
  assert.equal(server.isInScavengerWorld(), false);
  assert.equal(await getQty(server, ITEM_IDS.COAL), 1);
});

test('scavengerPunchTile auto-exits with timeout when session has expired', async () => {
  const server = await createServerWithItems([{ itemId: ITEM_IDS.BASIC_SCAVENGER_SCROLL, qty: 1 }]);
  const t0 = 6_000_000;

  const opened = await server.useScavengerScroll(10, 10, t0);
  assert.equal(opened.ok, true);
  if (!opened.ok) return;

  const entered = server.enterScavengerGateway(opened.gateway.sessionId, t0);
  assert.equal(entered.ok, true);
  if (!entered.ok) return;

  setScavengerTile(entered.world, 2, 20, ITEM_IDS.COAL_ORE);

  const res = await server.scavengerPunchTile(
    2,
    20,
    ITEM_IDS.CRAPPY_PICKAXE,
    entered.sessionExpiresAt
  );
  assert.equal(res.ok, false);
  assert.equal(res.timedOut, true);
  assert.equal(server.isInScavengerWorld(), false);
  assert.equal(getScavengerTile(entered.world, 2, 20).fg, ITEM_IDS.COAL_ORE);
});
