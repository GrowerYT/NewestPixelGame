import test from 'node:test';
import assert from 'node:assert/strict';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import {
  formatDurationShort,
  MAX_PINNED_INVENTORY_ITEMS,
  resolveInventoryItemMeta,
  togglePinnedItemId,
} from './inventoryItemMeta.ts';

test('resolveInventoryItemMeta derives clear role labels, grid tags, descriptions, and connected loops across item types', () => {
  // 1. Background wall receives BG disambiguation tag and clear role
  const bgMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.GP_CAVE_BACKGROUND, qty: 40 });
  assert.equal(bgMeta.gridTag?.code, 'BG');
  assert.equal(bgMeta.roleLabel, 'Background Wall');
  assert.ok(bgMeta.usageBadges.some((b) => b.label.includes('Behind Blocks')));
  assert.ok(bgMeta.stackFillRatio !== null && bgMeta.stackFillRatio > 0 && bgMeta.stackFillRatio <= 1);

  // 2. Slippery ice foreground block surfaces surface effect without redundant BG tag
  const iceDef = getItemDef(ITEM_IDS.GLACIER_ICE)!;
  const iceMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.GLACIER_ICE, qty: 100 });
  assert.equal(iceMeta.gridTag, null);
  assert.ok(iceMeta.roleLabel.includes('Slippery Ice'));
  assert.ok(iceMeta.description.length > 10);
  assert.equal(iceMeta.stackFillRatio, 100 / iceDef.stackLimit);

  // 3. Crop seed displays SEED tag, grow duration, and connected Farmer's Market farming loop
  const seedMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.CROP_SEED_TURNIP, qty: 12 });
  assert.equal(seedMeta.gridTag?.code, 'SEED');
  assert.ok(seedMeta.roleLabel.includes('Crop Seed'));
  assert.ok(seedMeta.connectedLoop && seedMeta.connectedLoop.heading === 'Farming Loop');
  assert.ok(seedMeta.connectedLoop.steps.some((s) => s.includes('DigiBits') || s.includes("Farmer's Market")));

  // 4. Fertilizer consumable displays USE tag
  const fertMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM, qty: 5 });
  assert.equal(fertMeta.gridTag?.code, 'USE');
  assert.ok(fertMeta.description.length > 10);

  // 5. Interactive station (ATM Machine) receives MACH tag
  const atmMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.ATM_MACHINE, qty: 1 });
  assert.equal(atmMeta.gridTag?.code, 'MACH');
  assert.equal(atmMeta.roleLabel, 'Interactive Station');

  // 6. Scenery Shifter Orb receives ORB tag and sky theme loop
  const orbMeta = resolveInventoryItemMeta({
    itemId: ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON,
    qty: 1,
  });
  assert.equal(orbMeta.gridTag?.code, 'ORB');
  assert.equal(orbMeta.roleLabel, 'Scenery Shifter Orb');
  assert.ok(orbMeta.connectedLoop?.heading === 'World Scenery');
});

test('togglePinnedItemId adds, removes, deduplicates, and caps pinned items cleanly', () => {
  let pins: number[] = [];
  pins = togglePinnedItemId(pins, ITEM_IDS.GP_DIRT);
  assert.deepEqual(pins, [ITEM_IDS.GP_DIRT]);

  pins = togglePinnedItemId(pins, ITEM_IDS.ATM_MACHINE);
  assert.deepEqual(pins, [ITEM_IDS.ATM_MACHINE, ITEM_IDS.GP_DIRT]);

  // Toggling an existing pin removes it
  pins = togglePinnedItemId(pins, ITEM_IDS.GP_DIRT);
  assert.deepEqual(pins, [ITEM_IDS.ATM_MACHINE]);

  // Capped at MAX_PINNED_INVENTORY_ITEMS
  let many: number[] = [];
  for (let i = 1; i <= MAX_PINNED_INVENTORY_ITEMS + 6; i++) {
    many = togglePinnedItemId(many, 1000 + i);
  }
  assert.equal(many.length, MAX_PINNED_INVENTORY_ITEMS);
});

test('formatDurationShort formats seconds, minutes, and hours cleanly', () => {
  assert.equal(formatDurationShort(45, 'sec'), '45s');
  assert.equal(formatDurationShort(125, 'sec'), '2m 5s');
  assert.equal(formatDurationShort(300_000, 'ms'), '5m');
  assert.equal(formatDurationShort(3660, 'sec'), '1h 1m');
});
