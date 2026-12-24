import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CATALOG, ITEM_IDS } from './catalog.ts';
import { MAX_UPGRADED_INVENTORY_SLOTS, TILE_SIZE } from './constants.ts';
import { HOMEWORLD_SURFACE_Y, getHomeworldLayoutForWorld } from './homeworld.ts';
import {
  FIXED_PHYSICS_DT,
  FramePacingMonitor,
  applySquashImpulse,
  createSmoothCameraState,
  createSmoothPlayerVisualState,
  expDamp,
  quantizeDisplayHz,
  stepSmoothCamera,
  stepSmoothPlayerVisual,
} from './motionSmoothing.ts';
import type { ServerMessage } from './network.ts';
import { MemoryOfflineKvStore } from './offline/indexedDbStore.ts';
import { LocalVirtualServer } from './offline/localVirtualServer.ts';
import { createPlayerBody, stepPlayerPhysics } from './physics.ts';
import { tileIndexIn } from './rules.ts';
import { generateWorld } from './worldGen.ts';

async function flushMicrotasks(ticks = 6): Promise<void> {
  for (let i = 0; i < ticks; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

function findFirstWearableBySlot(slot: string): number {
  for (const def of Object.values(CATALOG)) {
    if (def.category === 'wearable' && def.wearableSlot === slot) {
      return def.id;
    }
  }
  throw new Error(`No wearable item found for slot ${slot}`);
}

describe('Item Equipping & Persistence (Hub + World)', () => {
  it('equips and unequips both hand tools (FARMING_HOE) and wearables, and persists across reloads', async () => {
    const store = new MemoryOfflineKvStore();
    const server = new LocalVirtualServer(store);
    const created = await server.createInitialProfileAndWorld('Tester', 'SANCTUARY');
    assert.equal(created.ok, true);

    const headWearableId = findFirstWearableBySlot('head');
    const backWearableId = findFirstWearableBySlot('back');

    const messages: ServerMessage[] = [];
    const sock = server.connectSocket((msg) => messages.push(msg));
    try {
      await server.setDeveloperMode(true);
      sock.send({ type: 'admin_action', action: 'grant_item', itemId: ITEM_IDS.FARMING_HOE, qty: 1 });
      sock.send({ type: 'admin_action', action: 'grant_item', itemId: headWearableId, qty: 1 });
      sock.send({ type: 'admin_action', action: 'grant_item', itemId: backWearableId, qty: 1 });
      await flushMicrotasks();

      // Equip Farming Hoe (category: 'tool', slot: 'hand')
      messages.length = 0;
      sock.send({ type: 'equip_wearable', itemId: ITEM_IDS.FARMING_HOE });
      await flushMicrotasks();

      let snap = await server.getSnapshot();
      assert.equal(snap.profile?.equipped.hand, ITEM_IDS.FARMING_HOE);
      assert.equal(
        messages.some((m) => m.type === 'profile_updated' && m.equipped.hand === ITEM_IDS.FARMING_HOE),
        true
      );

      // Equip head & back wearables
      sock.send({ type: 'equip_wearable', itemId: headWearableId });
      sock.send({ type: 'equip_wearable', itemId: backWearableId });
      await flushMicrotasks();

      snap = await server.getSnapshot();
      assert.equal(snap.profile?.equipped.head, headWearableId);
      assert.equal(snap.profile?.equipped.back, backWearableId);
      assert.equal(snap.profile?.equipped.hand, ITEM_IDS.FARMING_HOE);

      // Reload from the same KV store — verify Farming Hoe is NOT stripped by sanitizeEquipped!
      await server.flush();
      const reloaded = new LocalVirtualServer(store);
      const reloadedSnap = await reloaded.getSnapshot();
      assert.equal(reloadedSnap.profile?.equipped.hand, ITEM_IDS.FARMING_HOE);
      assert.equal(reloadedSnap.profile?.equipped.head, headWearableId);
      assert.equal(reloadedSnap.profile?.equipped.back, backWearableId);

      // Unequipping by toggling the same item clears the slot
      sock.send({ type: 'equip_wearable', itemId: ITEM_IDS.FARMING_HOE });
      await flushMicrotasks();
      snap = await server.getSnapshot();
      assert.equal(snap.profile?.equipped.hand, undefined);
    } finally {
      sock.close();
    }
  });

  it('rejects equipping an unowned item without mutating equipped slots', async () => {
    const store = new MemoryOfflineKvStore();
    const server = new LocalVirtualServer(store);
    await server.createInitialProfileAndWorld('Tester', 'SANCTUARY');
    const headWearableId = findFirstWearableBySlot('head');

    const messages: ServerMessage[] = [];
    const sock = server.connectSocket((msg) => messages.push(msg));
    try {
      sock.send({ type: 'equip_wearable', itemId: headWearableId });
      await flushMicrotasks();

      const snap = await server.getSnapshot();
      assert.equal(snap.profile?.equipped.head, undefined);
      assert.equal(
        messages.some((m) => m.type === 'world_error'),
        true
      );
    } finally {
      sock.close();
    }
  });
});

describe('Developer Tool Panel & Admin Power Tools', () => {
  it('blocks admin_action by default, unlocks all admin power tools when enabled, and revokes when disabled', async () => {
    const store = new MemoryOfflineKvStore();
    const server = new LocalVirtualServer(store);
    const created = await server.createInitialProfileAndWorld('DevHero', 'DEVREALM');
    assert.equal(created.ok, true);

    const messages: ServerMessage[] = [];
    const sock = server.connectSocket((msg) => messages.push(msg));
    try {
      // Blocked by default
      const beforeGems = (await server.getSnapshot()).profile!.gems;
      sock.send({ type: 'admin_action', action: 'grant_gems', gems: 5000 });
      await flushMicrotasks();
      assert.equal((await server.getSnapshot()).profile!.gems, beforeGems);
      assert.equal(
        messages.some((m) => m.type === 'world_error'),
        true
      );

      // Enable Developer Tool Panel
      messages.length = 0;
      const enabledRes = await server.setDeveloperMode(true);
      assert.equal(enabledRes.ok, true);
      if (enabledRes.ok) {
        assert.equal(enabledRes.profile.role, 'admin');
        assert.equal(enabledRes.profile.developerModeEnabled, true);
      }

      // Join world so world-scoped admin tools also run
      sock.send({ type: 'join_world', worldName: 'DEVREALM' });
      await flushMicrotasks();

      // Set exact currencies & progression values
      sock.send({
        type: 'admin_action',
        action: 'modify_player_values',
        valueMode: 'set',
        gems: 25_000,
        alterbits: 12_000,
        pixobytes: 500,
        level: 20,
        cropMasteryLevel: 10,
        farmablockMasteryLevel: 10,
        coreTokens: 25,
        worldXp: 1500,
      });
      await flushMicrotasks();

      let snap = await server.getSnapshot();
      assert.equal(snap.profile?.gems, 25_000);
      assert.equal(snap.profile?.alterbits, 12_000);
      assert.equal(snap.profile?.pixobytes, 500);
      assert.equal(snap.profile?.level, 20);
      assert.equal(snap.profile?.cropMasteryLevel, 10);
      assert.equal(snap.profile?.farmablockMasteryLevel, 10);
      assert.equal(snap.world?.coreTokens, 25);

      // Spawn & auto-equip item
      sock.send({
        type: 'admin_action',
        action: 'grant_item',
        itemId: ITEM_IDS.FARMING_HOE,
        qty: 1,
        equipAfterGrant: true,
      });
      // Max backpack expansion
      sock.send({ type: 'admin_action', action: 'unlock_max_backpack' });
      // Homeworld upgrades
      const prevSizeTier = snap.world?.sizeTier ?? 1;
      const prevFertility = snap.world?.fertilityLevel ?? 1;
      const prevPower = snap.world?.powerCapacityLevel ?? 1;
      const prevWorldLevel = snap.world?.worldLevel ?? 1;
      sock.send({ type: 'admin_action', action: 'grant_world_upgrade', upgradeKind: 'size' });
      sock.send({ type: 'admin_action', action: 'grant_world_upgrade', upgradeKind: 'fertility' });
      sock.send({ type: 'admin_action', action: 'grant_world_upgrade', upgradeKind: 'power' });
      sock.send({ type: 'admin_action', action: 'grant_world_upgrade', upgradeKind: 'world_level' });
      await flushMicrotasks();

      snap = await server.getSnapshot();
      assert.equal(snap.profile?.equipped.hand, ITEM_IDS.FARMING_HOE);
      assert.equal(snap.profile?.maxInventorySlots, MAX_UPGRADED_INVENTORY_SLOTS);
      assert.equal((snap.world?.sizeTier ?? 1) > prevSizeTier, true);
      assert.equal((snap.world?.fertilityLevel ?? 1) > prevFertility, true);
      assert.equal((snap.world?.powerCapacityLevel ?? 1) > prevPower, true);
      assert.equal((snap.world?.worldLevel ?? 1) > prevWorldLevel, true);

      // SysEdit instant 1-hit break on a solid soil block inside build area
      const w = snap.world!;
      const layout = getHomeworldLayoutForWorld(w);
      const targetTx = Math.max(0, layout.systemMinX - 1);
      const targetTy = HOMEWORLD_SURFACE_Y + 1;
      const idx = tileIndexIn(w, targetTx, targetTy);
      assert.notEqual(w.fg[idx], ITEM_IDS.AIR);

      sock.send({
        type: 'punch_tile',
        tx: targetTx,
        ty: targetTy,
        toolItemId: ITEM_IDS.FIST,
        adminEdit: true,
      });
      await flushMicrotasks();
      snap = await server.getSnapshot();
      assert.equal(snap.world?.fg[idx], ITEM_IDS.AIR);

      // Persists developerModeEnabled across reload
      await server.flush();
      const reloaded = new LocalVirtualServer(store);
      const reloadedSnap = await reloaded.getSnapshot();
      assert.equal(reloadedSnap.profile?.developerModeEnabled, true);
      assert.equal(reloadedSnap.profile?.role, 'admin');

      // Disabling Developer Mode revokes admin role and blocks admin_action
      const disabledRes = await server.setDeveloperMode(false);
      assert.equal(disabledRes.ok, true);
      if (disabledRes.ok) {
        assert.equal(disabledRes.profile.role, 'player');
        assert.equal(disabledRes.profile.developerModeEnabled, false);
      }
      const gemsBeforeRevoked = (await server.getSnapshot()).profile!.gems;
      sock.send({ type: 'admin_action', action: 'grant_gems', gems: 9999 });
      await flushMicrotasks();
      assert.equal((await server.getSnapshot()).profile!.gems, gemsBeforeRevoked);
    } finally {
      sock.close();
    }
  });
});

describe('Motion Smoothing, Frame Rate / Hz Monitor, and 120Hz Physics', () => {
  it('expDamp is frame-rate invariant across 60Hz, 120Hz, and 144Hz steps', () => {
    const stepForDuration = (fps: number, durationSec: number): number => {
      const dt = 1 / fps;
      const steps = Math.round(durationSec * fps);
      let v = 0;
      for (let i = 0; i < steps; i += 1) {
        v = expDamp(v, 100, 12, dt);
      }
      return v;
    };
    const at60 = stepForDuration(60, 0.5);
    const at120 = stepForDuration(120, 0.5);
    const at144 = stepForDuration(144, 0.5);
    assert.ok(Math.abs(at60 - at120) < 1e-4, `60Hz=${at60} vs 120Hz=${at120}`);
    assert.ok(Math.abs(at120 - at144) < 1e-4, `120Hz=${at120} vs 144Hz=${at144}`);
  });

  it('FramePacingMonitor detects 60Hz, 120Hz, 144Hz, and 240Hz tiers cleanly despite jitter spikes', () => {
    assert.equal(quantizeDisplayHz(59.9), 60);
    assert.equal(quantizeDisplayHz(119.8), 120);
    assert.equal(quantizeDisplayHz(143.9), 144);
    assert.equal(quantizeDisplayHz(239.5), 240);

    for (const targetHz of [60, 120, 144, 240]) {
      const monitor = new FramePacingMonitor();
      const stepMs = 1000 / targetHz;
      let t = 1000;
      monitor.recordFrame(t);
      for (let i = 0; i < 40; i += 1) {
        const jitter = i === 15 ? stepMs * 2.5 : 0;
        t += stepMs + jitter;
        monitor.recordFrame(t);
      }
      const m = monitor.getMetrics();
      assert.equal(m.displayHz, targetHz, `Expected ${targetHz}Hz, got ${m.displayHz}Hz`);
      assert.ok(m.fps >= targetHz * 0.85 && m.fps <= targetHz * 1.15);
    }
  });

  it('smooth camera look-ahead and spring squash/stretch remain stable and recover smoothly', () => {
    const camState = createSmoothCameraState();
    let camX = 0;
    let camY = 0;
    for (let i = 0; i < 120; i += 1) {
      const next = stepSmoothCamera(camState, {
        camX,
        camY,
        focusX: 800,
        focusY: 400,
        vx: 260,
        vy: 0,
        viewW: 600,
        viewH: 400,
        maxCamX: 2000,
        maxCamY: 2000,
        macroBlend: 0,
        dt: FIXED_PHYSICS_DT,
      });
      camX = next.camX;
      camY = next.camY;
    }
    assert.ok(Number.isFinite(camX) && Number.isFinite(camY));
    assert.ok(camState.lookAheadX > 10, 'Camera should lead smoothly ahead when moving right');

    const vis = createSmoothPlayerVisualState(0, 0);
    applySquashImpulse(vis, 0.86);
    assert.ok(vis.squashY < 0.9);
    let lastScale = { scaleX: 1, scaleY: 1, leanRad: 0 };
    for (let i = 0; i < 180; i += 1) {
      lastScale = stepSmoothPlayerVisual(vis, 0, 0, true, FIXED_PHYSICS_DT);
    }
    assert.ok(Math.abs(lastScale.scaleX - 1) < 0.02);
    assert.ok(Math.abs(lastScale.scaleY - 1) < 0.02);
    assert.ok(vis.walkBlend < 0.02);
  });

  it('produces consistent jump height and smooth movement across 60Hz and 120Hz steps', () => {
    const world = generateWorld('PHYS_TEST');

    const simulateJump = (fps: number): number => {
      const body = createPlayerBody(world.spawnX, world.spawnY);
      const dt = 1 / fps;
      // Settle onto ground first
      for (let i = 0; i < fps * 2; i += 1) {
        stepPlayerPhysics(
          body,
          world,
          { left: false, right: false, jumpHeld: false, jumpJustPressed: false, down: false },
          dt
        );
      }
      assert.equal(body.grounded, true);
      const startY = body.y;
      let minY = startY;
      // Jump and hold right for 0.8s (full jump arc)
      const steps = Math.round(0.8 * fps);
      for (let i = 0; i < steps; i += 1) {
        stepPlayerPhysics(
          body,
          world,
          {
            left: false,
            right: true,
            jumpHeld: true,
            jumpJustPressed: i === 0,
            down: false,
          },
          dt
        );
        if (body.y < minY) minY = body.y;
      }
      return startY - minY;
    };

    const height60 = simulateJump(60);
    const height120 = simulateJump(120);
    assert.ok(
      height60 > TILE_SIZE * 1.1,
      `Jump height should clear > 1.1 tiles (got ${height60.toFixed(1)}px)`
    );
    assert.ok(
      Math.abs(height60 - height120) < 6,
      `Jump height should match across 60Hz (${height60.toFixed(1)}) and 120Hz (${height120.toFixed(1)})`
    );
  });
});
