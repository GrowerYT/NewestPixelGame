import type { AchievementDefinition, GemStoreListing, PlayerStatKey } from '../../game/catalog.ts';
import { getItemDef, ITEM_IDS, RETIRED_ITEM_IDS } from '../../game/catalog.ts';

export type HubPageId = 'overview' | 'marketplace' | 'profile';
export type HubProfileViewId = 'overview' | 'masteries' | 'wardrobe' | 'achievements' | 'settings';
export type HubAchievementFilterId = 'all' | 'ready' | 'in_progress' | 'claimed';
export type SlideDirection = 'left' | 'right';
export type MarketplaceStoreId =
  | 'farmers_market'
  | 'world_construction'
  | 'special_wardrobe';
export type MarketplaceCategoryId =
  | 'crop_seeds'
  | 'farming_toolshed'
  | 'consumable_boosting'
  | 'provider_facilities'
  | 'workstation_facilities'
  | 'world_utilities'
  | 'decorating';
export type MarketplaceCurrency = 'alterbits' | 'gems';

export interface MarketplaceStoreMeta {
  id: MarketplaceStoreId;
  title: string;
  shortTitle: string;
  subtitle: string;
  accentTone: 'emerald' | 'sky' | 'amber';
  /** Whether tapping this storefront opens a category selector homepage (true) or a direct single catalog page (false). */
  hasCategories: boolean;
  /** Default single currency for direct-catalog storefronts (stores with categories derive their supported currencies from their categories). */
  defaultCurrency: MarketplaceCurrency;
}

export interface MarketplaceCategoryMeta {
  id: MarketplaceCategoryId;
  storeId: MarketplaceStoreId;
  title: string;
  subtitle: string;
  currency: MarketplaceCurrency;
  iconItemId: number;
  comingSoon?: boolean;
}

export const MARKETPLACE_STORES: readonly MarketplaceStoreMeta[] = [
  {
    id: 'farmers_market',
    title: "Farmer's Market",
    shortTitle: "Farmer's Market",
    subtitle: 'Crop seeds, farming tools, and plant-boosting consumables.',
    accentTone: 'emerald',
    hasCategories: true,
    defaultCurrency: 'alterbits',
  },
  {
    id: 'world_construction',
    title: 'World & Construction',
    shortTitle: 'World & Build',
    subtitle: 'Provider facilities, workstations, world utilities, and decorating packs.',
    accentTone: 'sky',
    hasCategories: true,
    defaultCurrency: 'gems',
  },
  {
    id: 'special_wardrobe',
    title: 'Special Wardrobe',
    shortTitle: 'Special Wardrobe',
    subtitle: 'Special-effect wearables, armor sets, wings, and backpack capacity upgrades.',
    accentTone: 'amber',
    hasCategories: false,
    defaultCurrency: 'gems',
  },
];

export const MARKETPLACE_CATEGORIES: readonly MarketplaceCategoryMeta[] = [
  {
    id: 'crop_seeds',
    storeId: 'farmers_market',
    title: 'Crop Seeds',
    subtitle: 'All buyable plantable crop seeds across every mastery tier.',
    currency: 'alterbits',
    iconItemId: ITEM_IDS.CROP_SEED_TURNIP,
  },
  {
    id: 'farming_toolshed',
    storeId: 'farmers_market',
    title: 'Farming Toolshed',
    subtitle: 'Farming Hoe and wearable farming improvement tools.',
    currency: 'alterbits',
    iconItemId: ITEM_IDS.FARMING_HOE,
  },
  {
    id: 'consumable_boosting',
    storeId: 'farmers_market',
    title: 'Consumable Boosting',
    subtitle: 'Fertilizers and plant-boosting consumables for growth & harvest yield.',
    currency: 'alterbits',
    iconItemId: ITEM_IDS.FERTILIZER_RAPID_BLOOM,
  },
  {
    id: 'provider_facilities',
    storeId: 'world_construction',
    title: 'Provider Facilities',
    subtitle: 'Matteragen Engines, Gem ATM Machine, and Seed Pot growboxes.',
    currency: 'gems',
    iconItemId: ITEM_IDS.MATTERAGEN_BOTANICAL,
  },
  {
    id: 'workstation_facilities',
    storeId: 'world_construction',
    title: 'Workstation Facilities',
    subtitle: 'Dedicated crafting and processing workstations.',
    currency: 'gems',
    iconItemId: ITEM_IDS.STONE_FURNACE,
    comingSoon: true,
  },
  {
    id: 'world_utilities',
    storeId: 'world_construction',
    title: 'World Utilities',
    subtitle: 'Scenic Modulator, Shifter Orbs, and atmospheric supply kits.',
    currency: 'gems',
    iconItemId: ITEM_IDS.SCENIC_MODULATOR,
  },
  {
    id: 'decorating',
    storeId: 'world_construction',
    title: 'Decorating',
    subtitle: 'Display Blocks, Mannequins, architectural packs, and paint bundles.',
    currency: 'gems',
    iconItemId: ITEM_IDS.DISPLAY_BLOCK,
  },
];

export const MARKETPLACE_CURRENCY_META: Record<
  MarketplaceCurrency,
  { id: MarketplaceCurrency; label: string; shortLabel: string; accentTone: 'amber' | 'rose' }
> = {
  alterbits: {
    id: 'alterbits',
    label: 'Digibits',
    shortLabel: 'DB',
    accentTone: 'amber',
  },
  gems: {
    id: 'gems',
    label: 'Gems',
    shortLabel: 'Gems',
    accentTone: 'rose',
  },
};

export function getStoreCategories(
  storeId: MarketplaceStoreId
): readonly MarketplaceCategoryMeta[] {
  return MARKETPLACE_CATEGORIES.filter((c) => c.storeId === storeId);
}

export function getCategoryMeta(
  categoryId: MarketplaceCategoryId
): MarketplaceCategoryMeta | undefined {
  return MARKETPLACE_CATEGORIES.find((c) => c.id === categoryId);
}

/**
 * Derives all currencies supported across a storefront's categories (or its single catalog currency).
 * Storefront homepages display these balances read-only; each individual category enforces strictly one currency.
 */
export function getStoreSupportedCurrencies(
  storeId: MarketplaceStoreId
): readonly MarketplaceCurrency[] {
  const categories = getStoreCategories(storeId);
  if (categories.length > 0) {
    const seen = new Set<MarketplaceCurrency>();
    const ordered: MarketplaceCurrency[] = [];
    for (const cat of categories) {
      if (!seen.has(cat.currency)) {
        seen.add(cat.currency);
        ordered.push(cat.currency);
      }
    }
    return ordered;
  }
  const store = MARKETPLACE_STORES.find((s) => s.id === storeId);
  return [store?.defaultCurrency ?? 'gems'];
}

export function resolveListingCurrency(_listing: GemStoreListing): MarketplaceCurrency {
  return 'gems';
}

const PROVIDER_FACILITY_IDS = new Set<string>([
  'store_matteragen_botanical',
  'store_matteragen_geomineral',
  'store_matteragen_luminescent',
  'store_matteragen_arcane',
  'store_matteragen_cosmic',
  'store_atm_machine',
  'store_seed_pot',
  'store_seed_pot_bundle',
]);

const WORLD_UTILITY_IDS = new Set<string>([
  'store_scenic_modulator',
  'store_shifter_cosmic_collection',
  'store_orbital_pioneer_supply',
]);

export function resolveListingMarketplaceStore(listing: GemStoreListing): MarketplaceStoreId {
  if (listing.section === 'wearables') {
    return 'special_wardrobe';
  }
  return 'world_construction';
}

/**
 * Classifies every Gem Store listing belonging to a categorized storefront into its exact single-currency category.
 * Returns null for direct-catalog storefronts (`special_wardrobe`).
 */
export function resolveListingMarketplaceCategory(
  listing: GemStoreListing
): MarketplaceCategoryId | null {
  if (listing.section === 'wearables') return null;
  if (PROVIDER_FACILITY_IDS.has(listing.id) || listing.section === 'seeds') {
    return 'provider_facilities';
  }
  if (WORLD_UTILITY_IDS.has(listing.id) || listing.id.startsWith('store_shifter_orb_')) {
    return 'world_utilities';
  }
  return 'decorating';
}

export function getListingsForMarketplaceStore(
  listings: readonly GemStoreListing[],
  storeId: MarketplaceStoreId
): GemStoreListing[] {
  return listings.filter((l) => resolveListingMarketplaceStore(l) === storeId);
}

export function getListingsForMarketplaceCategory(
  listings: readonly GemStoreListing[],
  categoryId: MarketplaceCategoryId
): GemStoreListing[] {
  const meta = getCategoryMeta(categoryId);
  if (!meta || meta.comingSoon) return [];
  return listings.filter(
    (l) =>
      resolveListingMarketplaceCategory(l) === categoryId &&
      resolveListingCurrency(l) === meta.currency
  );
}

export function normalizePurchaseQty(rawQty: number, maxQty = 99): number {
  const safeMax = Math.max(1, Math.floor(maxQty));
  if (!Number.isFinite(rawQty)) return 1;
  return Math.max(1, Math.min(safeMax, Math.floor(rawQty)));
}

export interface PurchasePreview {
  qty: number;
  unitPrice: number;
  totalCost: number;
  currentBalance: number;
  remainingBalance: number;
  canAfford: boolean;
}

export function computePurchasePreview(
  unitPrice: number,
  rawQty: number,
  currentBalance: number,
  maxQty = 99
): PurchasePreview {
  const qty = normalizePurchaseQty(rawQty, maxQty);
  const safeUnitPrice = Math.max(0, Math.floor(unitPrice));
  const safeBalance = Math.max(0, Math.floor(currentBalance));
  const totalCost = safeUnitPrice * qty;
  const remainingBalance = safeBalance - totalCost;
  return {
    qty,
    unitPrice: safeUnitPrice,
    totalCost,
    currentBalance: safeBalance,
    remainingBalance,
    canAfford: safeBalance >= totalCost,
  };
}

export const HUB_PAGE_ORDER: readonly HubPageId[] = ['overview', 'marketplace', 'profile'];
export const HUB_PROFILE_VIEW_ORDER: readonly HubProfileViewId[] = [
  'overview',
  'masteries',
  'wardrobe',
  'achievements',
  'settings',
];
export const HUB_ACHIEVEMENT_FILTER_ORDER: readonly HubAchievementFilterId[] = [
  'all',
  'ready',
  'in_progress',
  'claimed',
];

const RETIRED_STAT_KEYS = new Set<PlayerStatKey>([
  'vendingTrades',
  'locksPlaced',
  'friendsAdded',
  'oresMined',
  'fishCaught',
  'itemsSmelted',
  'exchangeTrades',
]);

export function resolveSlideDirection<T extends string>(
  order: readonly T[],
  prevId: T,
  nextId: T
): SlideDirection {
  const prevIdx = order.indexOf(prevId);
  const nextIdx = order.indexOf(nextId);
  if (prevIdx === -1 || nextIdx === -1 || nextIdx >= prevIdx) {
    return 'right';
  }
  return 'left';
}

export interface PaginatedSlice<T> {
  pageItems: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export function paginateItems<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: number
): PaginatedSlice<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.max(1, Math.min(totalPages, Math.floor(requestedPage || 1)));
  const start = (page - 1) * safeSize;
  return {
    pageItems: items.slice(start, start + safeSize),
    page,
    totalPages,
    totalItems,
    hasPrev: page > 1,
    hasNext: page < totalPages,
  };
}

export interface HubViewportBudgets {
  tightLandscape: boolean;
  compactWidth: boolean;
  achievementsPageSize: number;
  wardrobeAssignPageSize: number;
}

export function getHubViewportBudgets(width: number, height: number): HubViewportBudgets {
  const w = Number.isFinite(width) && width > 0 ? width : 1280;
  const h = Number.isFinite(height) && height > 0 ? height : 720;
  const tightLandscape = h <= 500 && w > h;
  const compactWidth = w < 768;

  if (tightLandscape) {
    return {
      tightLandscape: true,
      compactWidth,
      achievementsPageSize: 1,
      wardrobeAssignPageSize: 2,
    };
  }

  if (compactWidth) {
    return {
      tightLandscape: false,
      compactWidth: true,
      achievementsPageSize: h >= 760 ? 3 : 2,
      wardrobeAssignPageSize: 2,
    };
  }

  if (h < 760 || w < 1024) {
    return {
      tightLandscape: false,
      compactWidth: false,
      achievementsPageSize: 3,
      wardrobeAssignPageSize: 4,
    };
  }

  return {
    tightLandscape: false,
    compactWidth: false,
    achievementsPageSize: 4,
    wardrobeAssignPageSize: 4,
  };
}

export interface EvaluatedAchievement {
  def: AchievementDefinition;
  progress: number;
  pct: number;
  claimed: boolean;
  ready: boolean;
}

export function computeSafeProgressPct(current: number, target: number): number {
  const safeTarget = Number.isFinite(target) && target > 0 ? target : 1;
  const safeCurrent = Number.isFinite(current) && current > 0 ? current : 0;
  return Math.max(0, Math.min(100, Math.round((safeCurrent / safeTarget) * 100)));
}

export function filterSoloAchievements(
  achievements: readonly AchievementDefinition[]
): AchievementDefinition[] {
  return achievements.filter((def) => !RETIRED_STAT_KEYS.has(def.statKey));
}

export function evaluateHubAchievements(
  achievements: readonly AchievementDefinition[],
  stats: Record<PlayerStatKey, number>,
  claimedAchievements: readonly string[]
): EvaluatedAchievement[] {
  const claimedSet = new Set(claimedAchievements);
  const active = filterSoloAchievements(achievements);
  return active
    .map((def) => {
      const progress = Math.max(0, stats[def.statKey] ?? 0);
      const pct = computeSafeProgressPct(progress, def.target);
      const claimed = claimedSet.has(def.id);
      const ready = !claimed && progress >= def.target;
      return { def, progress, pct, claimed, ready };
    })
    .sort((a, b) => {
      if (a.ready !== b.ready) return a.ready ? -1 : 1;
      if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
      if (a.pct !== b.pct) return b.pct - a.pct;
      return a.def.name.localeCompare(b.def.name);
    });
}

export function filterHubAchievements(
  items: readonly EvaluatedAchievement[],
  filter: HubAchievementFilterId
): EvaluatedAchievement[] {
  if (filter === 'ready') return items.filter((a) => a.ready);
  if (filter === 'in_progress') return items.filter((a) => !a.claimed && !a.ready);
  if (filter === 'claimed') return items.filter((a) => a.claimed);
  return [...items];
}

export function countReadyAchievements(
  achievements: readonly AchievementDefinition[],
  stats: Record<PlayerStatKey, number>,
  claimedAchievements: readonly string[]
): number {
  const claimedSet = new Set(claimedAchievements);
  return filterSoloAchievements(achievements).reduce((count, def) => {
    if (claimedSet.has(def.id)) return count;
    const progress = stats[def.statKey] ?? 0;
    return progress >= def.target ? count + 1 : count;
  }, 0);
}

export function isSoloDisplayableItem(itemId: number): boolean {
  if (RETIRED_ITEM_IDS.has(itemId)) return false;
  return Boolean(getItemDef(itemId));
}
