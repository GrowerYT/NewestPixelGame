import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FishingMinigameController,
  type FishingBitePayload,
  type FishingModifiers,
} from './fishing.ts';
import { DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD } from './fishingReelerMath.ts';
import { ITEM_IDS } from './catalog.ts';
import {
  POND_BAIT_SPECS,
  POND_ROD_SPECS,
  getPondFishByTier,
  isPondBaitItemId,
  isPondRodItemId,
} from './pondCatalog.ts';

function makeModifiers(overrides: Partial<FishingModifiers> = {}): FishingModifiers {
  return {
    target_zone_width: 0.45,
    reticle_speed_multiplier: 1.5,
    fish_resistance_damping: 1.2,
    progress_fill_rate: 1.2,
    fish_move_speed: 0.25,
    fish_run_probability: 0.0,
    fish_movement_unpredictability: 0.2,
    strike_window_duration: 2.0,
    bite_wait_rate: 1.0,
    small_bite_sensitivity: 0.8,
    prevent_lure_stolen: true,
    rod_reel_strength: 60,
    rod_damage_power: 60,
    rod_line_tension_capacity: 120,
    fish_max_stamina: 30,
    fish_max_health: 60,
    fish_line_tension_depletion_rate: 30,
    fish_rarity: 'common',
    fish_daze_min_sec: 1.2,
    fish_daze_max_sec: 1.2,
    ...overrides,
  };
}

function makeBite(depth = 1): FishingBitePayload {
  const pool = getPondFishByTier(depth === 3 ? 'grotto' : depth === 2 ? 'deep' : 'shallow');
  const fish = pool[0];
  return {
    kind: 'fish',
    itemId: fish.itemId,
    name: fish.name,
    depth,
    weightGrams: fish.minWeightGrams + 50,
    sizeTier: 'medium',
    rarity: 'common',
    difficulty: fish.difficulty,
    fishRunBias: 0.5,
  };
}

test('full fishing loop: cast -> wait -> strike -> reel -> daze -> catch_landed', () => {
  const ctrl = new FishingMinigameController({ rng: () => 0.5 });

  // 1. Cast
  const cast = ctrl.startCast({
    bobberTx: 10,
    bobberTy: 10,
    effectiveDepth: 1,
    facing: 1,
    waitDurationSec: 0.2,
    bitePayload: makeBite(1),
    modifiers: makeModifiers(),
  });
  assert.equal(cast.snapshot.phase, 'WAITING');

  // 2. Wait until STRIKE_WINDOW
  let snap = cast.snapshot;
  for (let i = 0; i < 10 && snap.phase === 'WAITING'; i++) {
    snap = ctrl.step(0.05).snapshot;
  }
  assert.equal(snap.phase, 'STRIKE_WINDOW');

  // 3. Hook -> REELING
  const hook = ctrl.pressActionButton();
  assert.equal(hook.snapshot.phase, 'REELING');
  snap = hook.snapshot;

  // 4. Track fish until stamina hits 0 -> DAZE_REELER
  for (let i = 0; i < 120 && snap.phase === 'REELING'; i++) {
    ctrl.setReticlePullTarget(snap.fishPos);
    snap = ctrl.step(0.05).snapshot;
  }
  assert.equal(snap.phase, 'DAZE_REELER');
  assert.ok(snap.dazeCycleCount >= 1);

  // 5. Crank counterclockwise using keyboard fallback speed until catch_landed
  const holdOmega = DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD * 0.65;
  let caughtPayload: FishingBitePayload | undefined;
  for (let i = 0; i < 200 && snap.phase === 'DAZE_REELER'; i++) {
    const res = ctrl.applyReelerAngle(snap.reelerPinAngleRad + holdOmega * 0.05, 0.05);
    snap = res.snapshot;
    if (res.awardPayload) caughtPayload = res.awardPayload;
  }
  assert.equal(snap.phase, 'IDLE_READY');
  assert.equal(snap.lastEvent, 'catch_landed');
  assert.ok(caughtPayload, 'Expected awardPayload on catch_landed');
});

test('daze recovery grants 1.0s grace buffer before line tension drains', () => {
  const ctrl = new FishingMinigameController({ rng: () => 0.5 });
  let snap = ctrl.startCast({
    bobberTx: 4,
    bobberTy: 4,
    effectiveDepth: 2,
    facing: 1,
    waitDurationSec: 0.05,
    bitePayload: makeBite(2),
    modifiers: makeModifiers({
      fish_max_health: 500, // stay alive through daze timeout
      fish_daze_min_sec: 0.4,
      fish_daze_max_sec: 0.4,
      target_zone_width: 0.12,
      fish_line_tension_depletion_rate: 45,
      rod_line_tension_capacity: 100,
    }),
  }).snapshot;

  snap = ctrl.step(0.1).snapshot;
  assert.equal(snap.phase, 'STRIKE_WINDOW');
  snap = ctrl.pressActionButton().snapshot;
  assert.equal(snap.phase, 'REELING');

  // Drain stamina to enter DAZE_REELER
  for (let i = 0; i < 120 && snap.phase === 'REELING'; i++) {
    ctrl.setReticlePullTarget(snap.fishPos);
    snap = ctrl.step(0.05).snapshot;
  }
  assert.equal(snap.phase, 'DAZE_REELER');
  const tensionAtDaze = snap.lineTension;

  // Let daze expire back to REELING
  for (let i = 0; i < 40 && snap.phase === 'DAZE_REELER'; i++) {
    snap = ctrl.step(0.05).snapshot;
  }
  assert.equal(snap.phase, 'REELING');

  // Force reticle far away from fish for 0.8s (still inside 1.0s grace window)
  for (let i = 0; i < 16; i++) {
    ctrl.setReticlePullTarget(snap.fishPos > 0.5 ? 0.0 : 1.0);
    snap = ctrl.step(0.05).snapshot;
  }
  assert.equal(
    snap.lineTension,
    tensionAtDaze,
    'Line tension must not drain during the 1.0s post-daze grace buffer'
  );
  assert.equal(snap.lineTensionDepleting, false);

  // Advance up to 2.0s off-target; tension must resume draining after grace + tensionGrace
  for (let i = 0; i < 40; i++) {
    ctrl.setReticlePullTarget(snap.fishPos > 0.5 ? 0.0 : 1.0);
    snap = ctrl.step(0.05).snapshot;
  }
  assert.ok(
    snap.lineTension < tensionAtDaze,
    `Line tension should resume draining after the 1.0s grace buffer expires (was ${tensionAtDaze}, now ${snap.lineTension}, phase=${snap.phase})`
  );
});

test('missed strike returns cleanly to IDLE_READY', () => {
  const ctrl = new FishingMinigameController({ rng: () => 0.5 });
  let snap = ctrl.startCast({
    bobberTx: 2,
    bobberTy: 2,
    effectiveDepth: 1,
    facing: 1,
    waitDurationSec: 0.05,
    bitePayload: makeBite(1),
    modifiers: makeModifiers({ strike_window_duration: 0.25 }),
  }).snapshot;

  snap = ctrl.step(0.1).snapshot;
  assert.equal(snap.phase, 'STRIKE_WINDOW');
  for (let i = 0; i < 12 && snap.phase === 'STRIKE_WINDOW'; i++) {
    snap = ctrl.step(0.05).snapshot;
  }
  assert.equal(snap.phase, 'IDLE_READY');
  assert.equal(snap.lastEvent, 'missed_strike');
});

test('line snap returns cleanly to IDLE_READY', () => {
  const ctrl = new FishingMinigameController({ rng: () => 0.5 });
  let snap = ctrl.startCast({
    bobberTx: 2,
    bobberTy: 2,
    effectiveDepth: 1,
    facing: 1,
    waitDurationSec: 0.05,
    bitePayload: makeBite(1),
    modifiers: makeModifiers({
      target_zone_width: 0.1,
      rod_line_tension_capacity: 25,
      fish_line_tension_depletion_rate: 80,
    }),
  }).snapshot;

  snap = ctrl.step(0.1).snapshot;
  snap = ctrl.pressActionButton().snapshot;
  assert.equal(snap.phase, 'REELING');

  for (let i = 0; i < 60 && snap.phase === 'REELING'; i++) {
    ctrl.setReticlePullTarget(snap.fishPos > 0.5 ? 0.0 : 1.0);
    snap = ctrl.step(0.05).snapshot;
  }
  assert.equal(snap.phase, 'IDLE_READY');
  assert.ok(snap.lastEvent === 'line_snap' || snap.lastEvent === 'fish_lost');
});

test('pond rods and baits catalog IDs are recognized by helpers', () => {
  assert.equal(POND_ROD_SPECS.length, 3);
  for (const rod of POND_ROD_SPECS) {
    assert.equal(isPondRodItemId(rod.itemId), true);
  }
  assert.equal(isPondRodItemId(ITEM_IDS.POND_ROD_BAMBOO), true);
  assert.equal(POND_BAIT_SPECS.length, 6);
  for (const bait of POND_BAIT_SPECS) {
    assert.equal(isPondBaitItemId(bait.itemId), true);
  }
  assert.equal(isPondBaitItemId(ITEM_IDS.POND_ROD_BAMBOO), false);
});
