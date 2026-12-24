import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_IDS } from '../../game/catalog.ts';
import type { InventorySlot } from '../../game/network.ts';
import {
  classifyBackpackSlotCategory,
  countBackpackSlotsByCategory,
  countWardrobeSlotsByGroup,
  filterBackpackSlotsByCategory,
  filterWardrobeVaultSlots,
  getWardrobeGroupForSocket,
  groupBackpackSlotsIntoShelves,
  matchesInventorySearch,
  resolveSlotTapIntent,
  sortBackpackSlots,
  sortWardrobeSlots,
} from './inventoryCompartments.ts';

test('classifyBackpackSlotCategory partitions blocks, utility, seeds/crops, and consumables accurately', () => {
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.GP_DIRT), 'blocks');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.GP_CAVE_BACKGROUND), 'blocks');

  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.MATTERAGEN_BOTANICAL), 'utility');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.ATM_MACHINE), 'utility');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.STARTER_LOOTBOX), 'utility');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON), 'utility');

  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.CROP_SEED_TURNIP), 'seeds_crops');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.CROP_TURNIP), 'seeds_crops');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.SEED_POT), 'seeds_crops');

  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.WORLD_BLAST), 'consumables');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.FERTILIZER_RAPID_BLOOM), 'consumables');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.FERTILIZER_BOUNTIFUL), 'consumables');
});

test('filterBackpackSlotsByCategory and countBackpackSlotsByCategory isolate compartments without leaking wardrobe items', () => {
  const sampleInventory: InventorySlot[] = [
    { itemId: ITEM_IDS.FIST, qty: 1 },
    { itemId: ITEM_IDS.WRENCH, qty: 1 },
    { itemId: ITEM_IDS.GP_DIRT, qty: 45 },
    { itemId: ITEM_IDS.ATM_MACHINE, qty: 2 },
    { itemId: ITEM_IDS.CROP_SEED_TURNIP, qty: 10 },
    { itemId: ITEM_IDS.WORLD_BLAST, qty: 1 },
    { itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM, qty: 4 },
    { itemId: ITEM_IDS.WEAR_IRON_BARBUTE_HELM, qty: 1 }, // Wardrobe item (excluded from Backpack)
  ];

  const counts = countBackpackSlotsByCategory(sampleInventory);
  assert.equal(counts.all, 5);
  assert.equal(counts.blocks, 1);
  assert.equal(counts.utility, 1);
  assert.equal(counts.seeds_crops, 1);
  assert.equal(counts.consumables, 2);

  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'blocks').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'utility').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'seeds_crops').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'consumables').length, 2);
});

test('sortBackpackSlots and groupBackpackSlotsIntoShelves honor pinned items, smart grouping, and qty', () => {
  const bag: InventorySlot[] = [
    { itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM, qty: 5 },
    { itemId: ITEM_IDS.GP_CAVE_BACKGROUND, qty: 90 },
    { itemId: ITEM_IDS.GP_DIRT, qty: 25 },
    { itemId: ITEM_IDS.MATTERAGEN_BOTANICAL, qty: 1 },
  ];

  // Smart sort places pinned item first, then Blocks (FG before BG), Utility
  const smart = sortBackpackSlots(bag, {
    sortMode: 'smart',
    pinnedIds: [ITEM_IDS.FERTILIZER_RAPID_BLOOM],
  });
  assert.equal(smart[0].itemId, ITEM_IDS.FERTILIZER_RAPID_BLOOM);
  assert.equal(smart[1].itemId, ITEM_IDS.GP_DIRT);
  assert.equal(smart[2].itemId, ITEM_IDS.GP_CAVE_BACKGROUND);
  assert.equal(smart[3].itemId, ITEM_IDS.MATTERAGEN_BOTANICAL);

  // Shelves put Pinned shelf first, followed by functional shelves
  const shelves = groupBackpackSlotsIntoShelves(smart, [ITEM_IDS.FERTILIZER_RAPID_BLOOM]);
  assert.deepEqual(
    shelves.map((s) => s.id),
    ['pinned', 'blocks', 'utility']
  );
  assert.equal(shelves[0].slots.length, 1);

  // Qty sort puts highest qty first (when nothing is pinned)
  const byQty = sortBackpackSlots(bag, { sortMode: 'qty' });
  assert.equal(byQty[0].itemId, ITEM_IDS.GP_CAVE_BACKGROUND);
  assert.equal(byQty[1].itemId, ITEM_IDS.GP_DIRT);

  // Search matches by name and role label
  assert.equal(matchesInventorySearch({ itemId: ITEM_IDS.GP_CAVE_BACKGROUND, qty: 5 }, 'background'), true);
  assert.equal(matchesInventorySearch({ itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM, qty: 5 }, 'fertilizer'), true);
  assert.equal(matchesInventorySearch({ itemId: ITEM_IDS.GP_DIRT, qty: 5 }, 'fertilizer'), false);
});

test('filterWardrobeVaultSlots and sortWardrobeSlots filter and sort by equipped state and socket', () => {
  const sampleInventory: InventorySlot[] = [
    { itemId: ITEM_IDS.WEAR_IRON_BARBUTE_HELM, qty: 1 }, // head
    { itemId: ITEM_IDS.WEAR_COPPER_GREATHELM, qty: 1 }, // head
    { itemId: ITEM_IDS.WEAR_CRIMSON_CLOAK, qty: 1 }, // back
    { itemId: ITEM_IDS.WEAR_AURA_CELESTIAL, qty: 1 }, // aura
    { itemId: ITEM_IDS.FARMING_HOE, qty: 1 }, // hand
  ];

  const counts = countWardrobeSlotsByGroup(sampleInventory);
  assert.equal(counts.all, 5);
  assert.equal(counts.armor, 2);
  assert.equal(counts.back_aura, 2);
  assert.equal(counts.tools_rods, 1);

  assert.equal(getWardrobeGroupForSocket('head'), 'armor');
  assert.equal(getWardrobeGroupForSocket('back'), 'back_aura');
  assert.equal(getWardrobeGroupForSocket('hand'), 'tools_rods');

  const headOnly = filterWardrobeVaultSlots(sampleInventory, {
    group: 'all',
    socketFilter: 'head',
  });
  assert.equal(headOnly.length, 2);

  // Equipped sort puts equipped Crimson Cloak at the very top
  const equippedSorted = sortWardrobeSlots(
    filterWardrobeVaultSlots(sampleInventory, { group: 'all', socketFilter: null }),
    { sortMode: 'equipped', equipped: { back: ITEM_IDS.WEAR_CRIMSON_CLOAK } }
  );
  assert.equal(equippedSorted[0].itemId, ITEM_IDS.WEAR_CRIMSON_CLOAK);
});

test('resolveSlotTapIntent differentiates single-tap inspection from double-tap quick action', () => {
  const tap1 = resolveSlotTapIntent(null, 'slot-100', 1000, 340);
  assert.equal(tap1.intent, 'inspect');
  assert.deepEqual(tap1.nextTap, { key: 'slot-100', atMs: 1000 });

  const tap2 = resolveSlotTapIntent(tap1.nextTap, 'slot-100', 1210, 340);
  assert.equal(tap2.intent, 'quick_action');
  assert.equal(tap2.nextTap, null);

  const tap3 = resolveSlotTapIntent(tap1.nextTap, 'slot-200', 1150, 340);
  assert.equal(tap3.intent, 'inspect');
  assert.deepEqual(tap3.nextTap, { key: 'slot-200', atMs: 1150 });

  const tap4 = resolveSlotTapIntent(tap3.nextTap, 'slot-200', 1600, 340);
  assert.equal(tap4.intent, 'inspect');
});
