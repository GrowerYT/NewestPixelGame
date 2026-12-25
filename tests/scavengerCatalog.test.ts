import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CATALOG,
  CRAFTING_STATION_RECIPES,
  ITEM_IDS,
  RETIRED_ITEM_IDS,
  getSortedCraftingRecipes,
} from '../src/game/catalog.ts';

const EXPECTED_SCAVENGER_IDS: ReadonlyArray<readonly [keyof typeof ITEM_IDS, number]> = [
  ['CRAPPY_AXE', 1225],
  ['CRAPPY_PICKAXE', 1226],
  ['RAW_TREE', 1227],
  ['FOLIAGE', 1228],
  ['COAL_ORE', 1229],
  ['STONE_PEBBLE', 1230],
  ['TREE_LOGS', 1231],
  ['COAL', 1232],
  ['BASIC_SCAVENGER_SCROLL', 1233],
  ['CRAFTING_STATION', 1234],
  ['PROCESSED_WOOD', 1235],
  ['WOODEN_STICKS', 1236],
  ['SHARP_STONE', 1237],
  ['CRAPPY_AXHEAD', 1238],
  ['CRAPPY_PICKHEAD', 1239],
  ['WOODEN_TOOL_HANDLE', 1240],
];

test('all 16 scavenger item IDs (1225-1240) exist in ITEM_IDS and resolve to active CATALOG entries', () => {
  for (const [key, expectedId] of EXPECTED_SCAVENGER_IDS) {
    assert.equal(ITEM_IDS[key], expectedId, `ITEM_IDS.${key} should equal ${expectedId}`);
    const def = CATALOG[expectedId];
    assert.ok(def, `CATALOG[${expectedId}] (${key}) should exist`);
    assert.equal(def.id, expectedId);
    assert.equal(RETIRED_ITEM_IDS.has(expectedId), false, `${key} (${expectedId}) must not be retired`);
  }
});

test('CRAPPY_AXE and CRAPPY_PICKAXE definitions match tool specs', () => {
  const axe = CATALOG[ITEM_IDS.CRAPPY_AXE];
  assert.ok(axe);
  assert.equal(axe.category, 'tool');
  assert.equal(axe.wearableSlot, 'hand');
  assert.equal(axe.toolKind, 'axe');
  assert.equal(axe.maxDurability, 40);
  assert.equal(axe.stackLimit, 1);

  const pickaxe = CATALOG[ITEM_IDS.CRAPPY_PICKAXE];
  assert.ok(pickaxe);
  assert.equal(pickaxe.category, 'tool');
  assert.equal(pickaxe.wearableSlot, 'hand');
  assert.equal(pickaxe.toolKind, 'pickaxe');
  assert.equal(pickaxe.maxDurability, 40);
  assert.equal(pickaxe.stackLimit, 1);
});

test('RAW_TREE and FOLIAGE have expected collision and transparency flags', () => {
  const rawTree = CATALOG[ITEM_IDS.RAW_TREE];
  assert.ok(rawTree);
  assert.equal(rawTree.collision, 'none');
  assert.equal(rawTree.transparent, true);

  const foliage = CATALOG[ITEM_IDS.FOLIAGE];
  assert.ok(foliage);
  assert.equal(foliage.transparent, true);
});

test('COAL is a material whose description references fuel and Furnace', () => {
  const coal = CATALOG[ITEM_IDS.COAL];
  assert.ok(coal);
  assert.equal(coal.category, 'material');
  assert.match(coal.description, /fuel/i);
  assert.match(coal.description, /furnace/i);
});

test('legacy retired IDs (130, 200, 790, 830) remain retired and absent from CATALOG', () => {
  for (const id of [130, 200, 790, 830]) {
    assert.equal(RETIRED_ITEM_IDS.has(id), true, `ID ${id} must remain in RETIRED_ITEM_IDS`);
    assert.equal(CATALOG[id], undefined, `ID ${id} must be absent from CATALOG`);
  }
});

test('CRAFTING_STATION_RECIPES has exact length 8 and matches spec inputs/outputs', () => {
  assert.equal(CRAFTING_STATION_RECIPES.length, 8);

  const actual = CRAFTING_STATION_RECIPES.map((r) => ({
    category: r.category,
    inputs: r.inputs.map((i) => [i.itemId, i.qty]),
    outputItemId: r.outputItemId,
    outputQty: r.outputQty,
  }));

  const expected = [
    {
      category: 'processed_materials',
      inputs: [[ITEM_IDS.TREE_LOGS, 1]],
      outputItemId: ITEM_IDS.PROCESSED_WOOD,
      outputQty: 1,
    },
    {
      category: 'processed_materials',
      inputs: [[ITEM_IDS.PROCESSED_WOOD, 1]],
      outputItemId: ITEM_IDS.WOODEN_STICKS,
      outputQty: 3,
    },
    {
      category: 'processed_materials',
      inputs: [[ITEM_IDS.STONE_PEBBLE, 4]],
      outputItemId: ITEM_IDS.SHARP_STONE,
      outputQty: 1,
    },
    {
      category: 'tool_parts',
      inputs: [[ITEM_IDS.SHARP_STONE, 3]],
      outputItemId: ITEM_IDS.CRAPPY_AXHEAD,
      outputQty: 1,
    },
    {
      category: 'tool_parts',
      inputs: [[ITEM_IDS.SHARP_STONE, 4]],
      outputItemId: ITEM_IDS.CRAPPY_PICKHEAD,
      outputQty: 1,
    },
    {
      category: 'tool_parts',
      inputs: [[ITEM_IDS.WOODEN_STICKS, 2]],
      outputItemId: ITEM_IDS.WOODEN_TOOL_HANDLE,
      outputQty: 1,
    },
    {
      category: 'tools',
      inputs: [
        [ITEM_IDS.CRAPPY_PICKHEAD, 1],
        [ITEM_IDS.WOODEN_TOOL_HANDLE, 1],
      ],
      outputItemId: ITEM_IDS.CRAPPY_PICKAXE,
      outputQty: 1,
    },
    {
      category: 'tools',
      inputs: [
        [ITEM_IDS.CRAPPY_AXHEAD, 1],
        [ITEM_IDS.WOODEN_TOOL_HANDLE, 1],
      ],
      outputItemId: ITEM_IDS.CRAPPY_AXE,
      outputQty: 1,
    },
  ];

  assert.deepEqual(actual, expected);
});

test('getSortedCraftingRecipes returns groups in order: Processed Materials, Tool Parts, Tools', () => {
  const groups = getSortedCraftingRecipes();
  assert.deepEqual(
    groups.map((g) => ({ category: g.category, label: g.label, count: g.recipes.length })),
    [
      { category: 'processed_materials', label: 'Processed Materials', count: 3 },
      { category: 'tool_parts', label: 'Tool Parts', count: 3 },
      { category: 'tools', label: 'Tools', count: 2 },
    ],
  );
});
