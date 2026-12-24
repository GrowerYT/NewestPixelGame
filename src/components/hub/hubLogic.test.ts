import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, GEM_STORE_LISTINGS, ITEM_IDS, RETIRED_ITEM_IDS } from '../../game/catalog.ts';
import {
  countReadyAchievements,
  filterSoloAchievements,
  getListingsForMarketplaceStore,
  HUB_PAGE_ORDER,
  isSoloDisplayableItem,
  MARKETPLACE_STORES,
  resolveSlideDirection,
} from './hubLogic.ts';

test('HUB_PAGE_ORDER exposes World, Marketplace, and Profile tabs in spatial order', () => {
  assert.deepEqual(HUB_PAGE_ORDER, ['world', 'marketplace', 'profile']);
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'world', 'marketplace'), 'right');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'marketplace', 'profile'), 'right');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'profile', 'marketplace'), 'left');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'marketplace', 'world'), 'left');
});

test('Marketplace storefront helpers partition listings cleanly across the four stores', () => {
  assert.equal(MARKETPLACE_STORES.length, 4);
  const farmListings = getListingsForMarketplaceStore(GEM_STORE_LISTINGS, 'farmers_market');
  const utilityListings = getListingsForMarketplaceStore(GEM_STORE_LISTINGS, 'world_utilities');
  const smithyListings = getListingsForMarketplaceStore(GEM_STORE_LISTINGS, 'equipment_smithy');
  const tradesmanListings = getListingsForMarketplaceStore(GEM_STORE_LISTINGS, 'adventure_tradesman');

  assert.ok(farmListings.some((l) => l.id === 'store_seed_pot'));
  assert.ok(utilityListings.some((l) => l.id === 'store_matteragen_botanical'));
  assert.ok(smithyListings.some((l) => l.id === 'store_explorer_set'));
  assert.ok(tradesmanListings.some((l) => l.id === 'store_scifi_infusion_hull'));
  assert.equal(
    farmListings.length + utilityListings.length + smithyListings.length + tradesmanListings.length,
    GEM_STORE_LISTINGS.length
  );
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
