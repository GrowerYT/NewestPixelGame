import type { AchievementDefinition, GemStoreListing, PlayerStatKey } from '../../game/catalog.ts';
import { getItemDef, RETIRED_ITEM_IDS } from '../../game/catalog.ts';

export type HubPageId = 'world' | 'marketplace' | 'profile';
export type HubProfileViewId = 'overview' | 'wardrobe' | 'achievements' | 'settings';
export type HubAchievementFilterId = 'all' | 'ready' | 'in_progress' | 'claimed';
export type SlideDirection = 'left' | 'right';
export type MarketplaceStoreId =
  | 'farmers_market'
  | 'world_utilities'
  | 'equipment_smithy'
  | 'adventure_tradesman';

export interface MarketplaceStoreMeta {
  id: MarketplaceStoreId;
  title: string;
  shortTitle: string;
  subtitle: string;
  accentTone: 'emerald' | 'sky' | 'amber' | 'violet';
  highlightText: string;
}

export const MARKETPLACE_STORES: readonly MarketplaceStoreMeta[] = [
  {
    id: 'farmers_market',
    title: "Farmer's Market",
    shortTitle: 'Farm Market',
    subtitle: '20 botanical seeds, harvest crop selling stand, Farming Hoe, Seed Pots & fertilizers.',
    accentTone: 'emerald',
    highlightText: 'Digibits & Gems',
  },
  {
    id: 'world_utilities',
    title: 'World Utilities',
    shortTitle: 'World Tech',
    subtitle: 'Matteragen engines, ATM, Scenic Modulator, Shifter Orbs & architectural block packs.',
    accentTone: 'sky',
    highlightText: 'Hardware & Scenery',
  },
  {
    id: 'equipment_smithy',
    title: 'Equipment Smithy',
    shortTitle: 'Smithy Gear',
    subtitle: 'Knight armor sets, winged flight packs, elemental auras, EVA suits & Backpack expansion.',
    accentTone: 'amber',
    highlightText: 'Wearables & Storage',
  },
  {
    id: 'adventure_tradesman',
    title: 'Adventure Tradesman',
    shortTitle: 'Tradesman',
    subtitle: 'Specialty frontier caches, cosmic bundles & upcoming expedition shelves.',
    accentTone: 'violet',
    highlightText: 'Frontier Curios',
  },
];

const ADVENTURE_LISTING_IDS = new Set([
  'store_scifi_infusion_hull',
  'store_scifi_infusion_command',
  'store_orbital_pioneer_supply',
  'store_shifter_cosmic_collection',
]);

export function resolveListingMarketplaceStore(listing: GemStoreListing): MarketplaceStoreId {
  if (ADVENTURE_LISTING_IDS.has(listing.id)) return 'adventure_tradesman';
  if (listing.section === 'seeds') return 'farmers_market';
  if (listing.section === 'wearables') return 'equipment_smithy';
  if (listing.section === 'tools') return 'adventure_tradesman';
  return 'world_utilities';
}

export function getListingsForMarketplaceStore(
  listings: readonly GemStoreListing[],
  storeId: MarketplaceStoreId
): GemStoreListing[] {
  return listings.filter((l) => resolveListingMarketplaceStore(l) === storeId);
}

export const HUB_PAGE_ORDER: readonly HubPageId[] = ['world', 'marketplace', 'profile'];
export const HUB_PROFILE_VIEW_ORDER: readonly HubProfileViewId[] = [
  'overview',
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
