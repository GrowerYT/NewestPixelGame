import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, ITEM_IDS, RETIRED_ITEM_IDS } from '../../game/catalog.ts';
import {
  countReadyAchievements,
  filterSoloAchievements,
  HUB_PAGE_ORDER,
  isSoloDisplayableItem,
  resolveSlideDirection,
} from './hubLogic.ts';

test('HUB_PAGE_ORDER exposes strictly World and Profile tabs', () => {
  assert.deepEqual(HUB_PAGE_ORDER, ['world', 'profile']);
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'world', 'profile'), 'right');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'profile', 'world'), 'left');
});

test('filterSoloAchievements excludes retired multiplayer/fishing/mining stat keys', () => {
  const solo = filterSoloAchievements(ACHIEVEMENTS);
  const retiredKeys = new Set([
    'vendingTrades',
    'locksPlaced',
    'friendsAdded',
    'oresMined',
    'fishCaught',
    'itemsSmelted',
    'exchangeTrades',
  ]);
  for (const ach of solo) {
    assert.equal(retiredKeys.has(ach.statKey), false);
  }
  assert.ok(solo.length > 0);
});

test('countReadyAchievements ignores retired achievements', () => {
  const stats = {
    blocksBroken: 10000,
    blocksPlaced: 0,
    treesHarvested: 0,
    seedsSpliced: 0,
    storePurchases: 0,
    vendingTrades: 999,
    locksPlaced: 999,
    friendsAdded: 999,
    oresMined: 999,
    fishCaught: 999,
    itemsSmelted: 999,
    exchangeTrades: 999,
  };
  const ready = countReadyAchievements(ACHIEVEMENTS, stats, []);
  const solo = filterSoloAchievements(ACHIEVEMENTS);
  const expected = solo.filter((a) => stats[a.statKey] >= a.target).length;
  assert.equal(ready, expected);
});

test('isSoloDisplayableItem blocks retired items and allows active items', () => {
  assert.equal(isSoloDisplayableItem(ITEM_IDS.GP_DIRT), true);
  for (const id of RETIRED_ITEM_IDS) {
    assert.equal(isSoloDisplayableItem(id), false);
  }
});
