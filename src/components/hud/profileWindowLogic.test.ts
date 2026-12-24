import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOriginMorphOffset,
  getEquipmentQuickViewState,
  getOwnedItemsForQuickAssignSlot,
  resolveSafeSelectedGearSlot,
} from './profileWindowLogic.ts';
import { ITEM_IDS } from '../../game/catalogIds.ts';
import { getWardrobeSlotForItem } from '../../game/rules.ts';
import type { InventorySlot } from '../../game/network.ts';

const ALL_NUMERIC_IDS: number[] = (Object.values(ITEM_IDS) as unknown[]).filter(
  (v): v is number => typeof v === 'number'
);
const SAMPLE_HEAD_ID = ALL_NUMERIC_IDS.find((id) => getWardrobeSlotForItem(id) === 'head') ?? 0;
const SAMPLE_TORSO_ID = ALL_NUMERIC_IDS.find((id) => getWardrobeSlotForItem(id) === 'torso') ?? 0;

test('computeOriginMorphOffset maps top-left trigger rect to clamped offset toward viewport center', () => {
  const offset = computeOriginMorphOffset(
    { left: 12, top: 10, width: 208, height: 38 },
    { width: 1280, height: 720 }
  );
  assert.equal(offset.dx, Math.round(12 + 104 - 640));
  assert.equal(offset.dy, Math.round(10 + 19 - 360));

  const fallback = computeOriginMorphOffset(null, { width: 1000, height: 800 });
  assert.ok(fallback.dx < 0 && fallback.dy < 0);

  const clamped = computeOriginMorphOffset(
    { left: -5000, top: -5000, width: 100, height: 40 },
    { width: 1000, height: 800 }
  );
  assert.equal(clamped.dx, -480);
  assert.equal(clamped.dy, -384);
});

test('getEquipmentQuickViewState returns 8 core slots and hides bait slot when no rod is worn', () => {
  const inv: InventorySlot[] = [
    ...(SAMPLE_HEAD_ID ? [{ itemId: SAMPLE_HEAD_ID, qty: 1 }] : []),
    ...(SAMPLE_TORSO_ID ? [{ itemId: SAMPLE_TORSO_ID, qty: 1 }] : []),
  ];

  const state = getEquipmentQuickViewState(
    { head: SAMPLE_HEAD_ID || undefined },
    inv
  );
  assert.equal(state.slots.length, 8);
  assert.equal(state.rodEquipped, false);
  assert.equal(state.baitSlot, null);
  assert.equal(state.wornCoreCount, SAMPLE_HEAD_ID ? 1 : 0);
});

test('getOwnedItemsForQuickAssignSlot filters strictly to matching wearable slot', () => {
  const inv: InventorySlot[] = [
    ...(SAMPLE_HEAD_ID ? [{ itemId: SAMPLE_HEAD_ID, qty: 1 }] : []),
    ...(SAMPLE_TORSO_ID ? [{ itemId: SAMPLE_TORSO_ID, qty: 1 }] : []),
  ];

  if (SAMPLE_HEAD_ID) {
    const headItems = getOwnedItemsForQuickAssignSlot('head', inv);
    assert.deepEqual(
      headItems.map((s) => s.itemId),
      [SAMPLE_HEAD_ID]
    );
  }
});

test('resolveSafeSelectedGearSlot clears bait selection when rod is unequipped and preserves core slots', () => {
  assert.equal(resolveSafeSelectedGearSlot('bait', false), null);
  assert.equal(resolveSafeSelectedGearSlot('bait', true), 'bait');
  assert.equal(resolveSafeSelectedGearSlot('hand', false), 'hand');
  assert.equal(resolveSafeSelectedGearSlot(null, false), null);
});
