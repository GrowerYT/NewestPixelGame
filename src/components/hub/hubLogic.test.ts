import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, GEM_STORE_LISTINGS, ITEM_IDS, RETIRED_ITEM_IDS } from '../../game/catalog.ts';
import {
  computePurchasePreview,
  countReadyAchievements,
  filterSoloAchievements,
  getCategoryMeta,
  getListingsForMarketplaceCategory,
  getListingsForMarketplaceStore,
  getStoreCategories,
  getStoreSupportedCurrencies,
  HUB_PAGE_ORDER,
  HUB_PROFILE_VIEW_ORDER,
  isSoloDisplayableItem,
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_STORES,
  normalizePurchaseQty,
  resolveListingCurrency,
  resolveListingMarketplaceCategory,
  resolveListingMarketplaceStore,
  resolveSlideDirection,
} from './hubLogic.ts';
import { computePixelWordLayout, PIXEL_BANNER_GLYPHS } from './hubProfileBanners.tsx';

test('HUB_PAGE_ORDER exposes Overview, Marketplace, and Profile in exact spatial order', () => {
  assert.deepEqual(HUB_PAGE_ORDER, ['overview', 'marketplace', 'profile']);
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'overview', 'marketplace'), 'right');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'marketplace', 'profile'), 'right');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'profile', 'marketplace'), 'left');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'marketplace', 'overview'), 'left');
});

test('HUB_PROFILE_VIEW_ORDER exposes all 5 Profile tabs including Masteries', () => {
  assert.deepEqual(HUB_PROFILE_VIEW_ORDER, [
    'overview',
    'masteries',
    'wardrobe',
    'achievements',
    'settings',
  ]);
});

test('Marketplace defines 3 storefronts (Farmer Market, World & Construction, Special Wardrobe) with single-currency categories and 100% Gem Store coverage', () => {
  assert.deepEqual(
    MARKETPLACE_STORES.map((s) => s.id),
    ['farmers_market', 'world_construction', 'special_wardrobe']
  );

  // Farmer's Market -> 3 categories (all Digibits)
  const farmerCats = getStoreCategories('farmers_market');
  assert.deepEqual(
    farmerCats.map((c) => c.id),
    ['crop_seeds', 'farming_toolshed', 'consumable_boosting']
  );
  assert.deepEqual(getStoreSupportedCurrencies('farmers_market'), ['alterbits']);
  for (const cat of farmerCats) {
    assert.equal(cat.currency, 'alterbits');
  }

  // World & Construction -> 4 categories (all Gems; Workstation Facilities Coming Soon)
  const worldCats = getStoreCategories('world_construction');
  assert.deepEqual(
    worldCats.map((c) => c.id),
    ['provider_facilities', 'workstation_facilities', 'world_utilities', 'decorating']
  );
  assert.deepEqual(getStoreSupportedCurrencies('world_construction'), ['gems']);
  for (const cat of worldCats) {
    assert.equal(cat.currency, 'gems');
  }
  assert.equal(getCategoryMeta('workstation_facilities')?.comingSoon, true);
  assert.equal(
    getListingsForMarketplaceCategory(GEM_STORE_LISTINGS, 'workstation_facilities').length,
    0
  );

  // Special Wardrobe -> direct single Gems catalog (no subcategories)
  const wardrobeStore = MARKETPLACE_STORES.find((s) => s.id === 'special_wardrobe');
  assert.equal(wardrobeStore?.hasCategories, false);
  assert.equal(getStoreCategories('special_wardrobe').length, 0);
  assert.deepEqual(getStoreSupportedCurrencies('special_wardrobe'), ['gems']);

  // Listing placement checks
  const providers = getListingsForMarketplaceCategory(GEM_STORE_LISTINGS, 'provider_facilities');
  const utilities = getListingsForMarketplaceCategory(GEM_STORE_LISTINGS, 'world_utilities');
  const decorating = getListingsForMarketplaceCategory(GEM_STORE_LISTINGS, 'decorating');
  const wardrobe = getListingsForMarketplaceStore(GEM_STORE_LISTINGS, 'special_wardrobe');

  assert.ok(providers.some((l) => l.id === 'store_matteragen_botanical'));
  assert.ok(providers.some((l) => l.id === 'store_atm_machine'));
  assert.ok(providers.some((l) => l.id === 'store_seed_pot'));
  assert.ok(providers.some((l) => l.id === 'store_seed_pot_bundle'));
  assert.ok(utilities.some((l) => l.id === 'store_scenic_modulator'));
  assert.ok(utilities.some((l) => l.id === 'store_shifter_orb_deep_space'));
  assert.ok(utilities.some((l) => l.id === 'store_orbital_pioneer_supply'));
  assert.ok(decorating.some((l) => l.id === 'store_display_block'));
  assert.ok(decorating.some((l) => l.id === 'store_mannequin'));
  assert.ok(decorating.some((l) => l.id === 'store_scifi_infusion_hull'));
  assert.ok(wardrobe.some((l) => l.id === 'store_explorer_set'));
  assert.ok(wardrobe.some((l) => l.id === 'store_divine_knight_pack'));

  // Every GEM_STORE_LISTINGS entry maps cleanly with zero orphans and single-currency integrity
  for (const listing of GEM_STORE_LISTINGS) {
    const storeId = resolveListingMarketplaceStore(listing);
    assert.ok(storeId === 'world_construction' || storeId === 'special_wardrobe');
    assert.equal(resolveListingCurrency(listing), 'gems');
    if (storeId === 'world_construction') {
      const catId = resolveListingMarketplaceCategory(listing);
      assert.ok(
        catId === 'provider_facilities' || catId === 'world_utilities' || catId === 'decorating'
      );
    } else {
      assert.equal(resolveListingMarketplaceCategory(listing), null);
    }
  }

  assert.equal(
    providers.length + utilities.length + decorating.length + wardrobe.length,
    GEM_STORE_LISTINGS.length
  );
  assert.equal(MARKETPLACE_CATEGORIES.length, 7);
});

test('normalizePurchaseQty and computePurchasePreview compute independent custom amounts safely', () => {
  assert.equal(normalizePurchaseQty(0, 99), 1);
  assert.equal(normalizePurchaseQty(-5, 99), 1);
  assert.equal(normalizePurchaseQty(Number.NaN, 99), 1);
  assert.equal(normalizePurchaseQty(250, 100), 100);
  assert.equal(normalizePurchaseQty(7.8, 100), 7);

  const okPreview = computePurchasePreview(250, 4, 1500, 99);
  assert.equal(okPreview.qty, 4);
  assert.equal(okPreview.totalCost, 1000);
  assert.equal(okPreview.remainingBalance, 500);
  assert.equal(okPreview.canAfford, true);

  const shortPreview = computePurchasePreview(500, 3, 1200, 99);
  assert.equal(shortPreview.totalCost, 1500);
  assert.equal(shortPreview.remainingBalance, -300);
  assert.equal(shortPreview.canAfford, false);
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

test('Overview Market and Profile pixel signboard labels fit cleanly within the 82x26 plaque well', () => {
  for (const word of ['Market', 'Profile']) {
    for (const ch of word.toUpperCase()) {
      assert.ok(PIXEL_BANNER_GLYPHS[ch], `Missing pixel glyph for ${ch}`);
    }
    const layout = computePixelWordLayout(word, 2, 2);
    assert.ok(layout.cells.length > 40, `Expected dense pixel cells for ${word}`);
    assert.ok(layout.width <= 76, `Expected ${word} width (${layout.width}) to fit inside 82px plaque with margins`);
    assert.equal(layout.height, 14, `Expected 7-row scale-2 glyph height for ${word}`);
    for (const cell of layout.cells) {
      assert.ok(cell.x >= 0 && cell.x + 2 <= layout.width);
      assert.ok(cell.y >= 0 && cell.y + 2 <= layout.height);
    }
  }
});
