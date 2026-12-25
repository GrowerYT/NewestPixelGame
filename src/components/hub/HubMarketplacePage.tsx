import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  ChevronRight,
  ChevronUp,
  Clock,
  Lock,
  Minus,
  Plus,
} from 'lucide-react';
import {
  CROP_SPECS,
  FERTILIZER_SPECS,
  GEM_STORE_LISTINGS,
  getItemDef,
  ITEM_IDS,
  type GemStoreListing,
} from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  countStandardBackpackSlots,
  getCropMasteryRequiredLevel,
} from '../../game/rules.ts';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import {
  computePurchasePreview,
  getCategoryMeta,
  getListingsForMarketplaceCategory,
  getListingsForMarketplaceStore,
  getStoreCategories,
  getStoreSupportedCurrencies,
  MARKETPLACE_CURRENCY_META,
  MARKETPLACE_STORES,
  normalizePurchaseQty,
  type MarketplaceCategoryId,
  type MarketplaceCurrency,
  type MarketplaceStoreId,
} from './hubLogic.ts';

export type VendorActionPayload = {
  action:
    | 'reclaim_hoe'
    | 'buy_hoe'
    | 'buy_seed'
    | 'buy_fertilizer'
    | 'buy_pond_water'
    | 'buy_fishing_station'
    | 'sell_crop'
    | 'sell_all_crops';
  itemId?: number;
  qty?: number;
};

export interface HubMarketplacePageProps {
  gems: number;
  alterbits: number;
  cropMasteryLevel: number;
  inventory: InventorySlot[];
  maxInventorySlots: number;
  gameConfig: GameConfig;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  onExitMarketplace?: () => void;
  onVendorAction: (payload: VendorActionPayload) => void;
  onBuyGemStore: (listingId: string, qty?: number) => void;
  onUpgradeInventorySlots: () => void;
  onUiClick: () => void;
}

type StoreQuantityMap = Record<MarketplaceStoreId, Record<string, number>>;

const QTY_STORAGE_KEY = 'alteria_marketplace_store_qtys_v2';

const EMPTY_STORE_QTYS: StoreQuantityMap = {
  farmers_market: {},
  world_construction: {},
  special_wardrobe: {},
};

// Natively composed low-resolution chunky pixel-art storefront banners & emblems matching game sprite scale
const STORE_ART: Record<
  MarketplaceStoreId,
  { banner: string; icon: string; bannerPos: string }
> = {
  farmers_market: {
    banner: new URL(
      '../../assets/images/farmers_market_pixel_banner_1798133723786.jpg',
      import.meta.url
    ).href,
    icon: new URL(
      '../../assets/images/farmers_market_pixel_icon_1798133728056.jpg',
      import.meta.url
    ).href,
    bannerPos: 'object-[center_62%]',
  },
  world_construction: {
    banner: new URL(
      '../../assets/images/world_construction_pixel_banner_1798133724868.jpg',
      import.meta.url
    ).href,
    icon: new URL(
      '../../assets/images/world_construction_pixel_icon_1798133727876.jpg',
      import.meta.url
    ).href,
    bannerPos: 'object-[center_62%]',
  },
  special_wardrobe: {
    banner: new URL(
      '../../assets/images/equipment_adventure_pixel_banner_1798133727815.jpg',
      import.meta.url
    ).href,
    icon: new URL(
      '../../assets/images/equipment_adventure_pixel_icon_1798133728396.jpg',
      import.meta.url
    ).href,
    bannerPos: 'object-center',
  },
};

interface StoreThemeTokens {
  pageBg: string;
  headerBorder: string;
  bannerBorder: string;
  bannerTitleShadow: string;
  emblemBorder: string;
  cardBg: string;
  cardBorder: string;
  cardExpandedBorder: string;
  cardExpandedBg: string;
  slotBg: string;
  accentText: string;
  buyBtn: string;
  presetActive: string;
}

const STORE_THEMES: Record<MarketplaceStoreId, StoreThemeTokens> = {
  farmers_market: {
    pageBg: 'bg-[#05120e]',
    headerBorder: 'border-emerald-700/45',
    bannerBorder: 'border-emerald-400/50 hover:border-emerald-300',
    bannerTitleShadow: 'drop-shadow-[0_2px_10px_rgba(3,18,12,0.95)]',
    emblemBorder: 'border-emerald-300/65 bg-[#07241a]',
    cardBg: 'bg-[#091c16]/95 hover:bg-[#0d261e]',
    cardBorder: 'border-emerald-700/45 hover:border-emerald-400/70',
    cardExpandedBorder: 'border-emerald-400/85',
    cardExpandedBg: 'bg-[#0b231b]/98',
    slotBg: 'bg-[#040f0b] border-emerald-700/45',
    accentText: 'text-emerald-300',
    buyBtn: 'border-emerald-400/80 bg-emerald-600 hover:bg-emerald-500 text-white',
    presetActive: 'bg-emerald-500/25 border-emerald-400 text-emerald-50',
  },
  world_construction: {
    pageBg: 'bg-[#040c1b]',
    headerBorder: 'border-sky-700/45',
    bannerBorder: 'border-sky-400/50 hover:border-sky-300',
    bannerTitleShadow: 'drop-shadow-[0_2px_10px_rgba(4,14,32,0.95)]',
    emblemBorder: 'border-sky-300/65 bg-[#061b38]',
    cardBg: 'bg-[#08152b]/95 hover:bg-[#0c1e3b]',
    cardBorder: 'border-sky-800/55 hover:border-sky-400/70',
    cardExpandedBorder: 'border-sky-400/85',
    cardExpandedBg: 'bg-[#0a1b36]/98',
    slotBg: 'bg-[#040b18] border-sky-800/55',
    accentText: 'text-sky-300',
    buyBtn: 'border-sky-400/80 bg-[#0284c7] hover:bg-[#0ea5e9] text-white',
    presetActive: 'bg-sky-500/25 border-sky-400 text-sky-50',
  },
  special_wardrobe: {
    pageBg: 'bg-[#110a07]',
    headerBorder: 'border-amber-700/45',
    bannerBorder: 'border-amber-400/50 hover:border-amber-300',
    bannerTitleShadow: 'drop-shadow-[0_2px_10px_rgba(24,12,5,0.95)]',
    emblemBorder: 'border-amber-300/65 bg-[#261509]',
    cardBg: 'bg-[#1a110b]/95 hover:bg-[#24170f]',
    cardBorder: 'border-amber-800/55 hover:border-amber-400/70',
    cardExpandedBorder: 'border-amber-400/85',
    cardExpandedBg: 'bg-[#21150d]/98',
    slotBg: 'bg-[#0d0805] border-amber-800/55',
    accentText: 'text-amber-300',
    buyBtn: 'border-amber-400/80 bg-amber-600 hover:bg-amber-500 text-white',
    presetActive: 'bg-amber-500/25 border-amber-400 text-amber-50',
  },
};

function loadSavedStoreQtys(): StoreQuantityMap {
  try {
    const raw = window.sessionStorage.getItem(QTY_STORAGE_KEY);
    if (!raw) return { ...EMPTY_STORE_QTYS };
    const parsed = JSON.parse(raw) as Partial<StoreQuantityMap>;
    return {
      farmers_market: { ...(parsed.farmers_market ?? {}) },
      world_construction: { ...(parsed.world_construction ?? {}) },
      special_wardrobe: { ...(parsed.special_wardrobe ?? {}) },
    };
  } catch {
    return { ...EMPTY_STORE_QTYS };
  }
}

function formatGrowthTimeShort(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const mRem = mins % 60;
  return mRem > 0 ? `${hrs}h ${mRem}m` : `${hrs}h`;
}

const CurrencyGlyph: React.FC<{ currency: MarketplaceCurrency; className?: string }> = ({
  currency,
  className = 'w-3.5 h-3.5 shrink-0',
}) => {
  if (currency === 'alterbits') return <DigiBitsIcon className={className} />;
  return <RedGemIcon className={className} />;
};

const CustomAmountControls: React.FC<{
  qty: number;
  maxQty: number;
  presets: readonly number[];
  theme: StoreThemeTokens;
  disabled?: boolean;
  testIdPrefix: string;
  onChangeQty: (nextQty: number) => void;
}> = ({ qty, maxQty, presets, theme, disabled = false, testIdPrefix, onChangeQty }) => {
  const safeQty = normalizePurchaseQty(qty, maxQty);
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="inline-flex items-center rounded-[8px] border border-white/15 bg-black/45 overflow-hidden">
        <button
          type="button"
          data-testid={`${testIdPrefix}-dec`}
          disabled={disabled || safeQty <= 1}
          onClick={() => onChangeQty(safeQty - 1)}
          aria-label="Decrease quantity"
          className="w-8 h-8 flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <input
          type="number"
          min={1}
          max={maxQty}
          step={1}
          disabled={disabled}
          data-testid={`${testIdPrefix}-qty`}
          aria-label="Purchase quantity"
          value={safeQty}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            onChangeQty(Number.isFinite(parsed) ? parsed : 1);
          }}
          className="w-12 h-8 bg-transparent text-center font-mono-num tabular-nums text-xs font-bold text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          data-testid={`${testIdPrefix}-inc`}
          disabled={disabled || safeQty >= maxQty}
          onClick={() => onChangeQty(safeQty + 1)}
          aria-label="Increase quantity"
          className="w-8 h-8 flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1">
        {presets.map((preset) => {
          const active = safeQty === preset;
          return (
            <button
              key={preset}
              type="button"
              disabled={disabled || preset > maxQty}
              onClick={() => onChangeQty(preset)}
              className={`px-2 h-7 rounded-[6px] border font-mono-num tabular-nums text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-30 ${
                active
                  ? theme.presetActive
                  : 'bg-black/35 border-white/15 text-white/70 hover:text-white'
              }`}
            >
              ×{preset}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface ExpandableProductCardProps {
  testId: string;
  expanded: boolean;
  onToggleExpand: () => void;
  icon: React.ReactNode;
  name: string;
  unitPriceNode: React.ReactNode;
  ownedBadge?: string;
  locked?: boolean;
  theme: StoreThemeTokens;
  children: React.ReactNode;
}

/**
 * Unified compact-by-default product tile:
 * - Collapsed: ONLY Item Icon, Item Name, and Cost Per Unit below.
 * - Expanded (on tap): Expands smoothly in place revealing item details + purchasing controls.
 */
const ExpandableProductCard: React.FC<ExpandableProductCardProps> = ({
  testId,
  expanded,
  onToggleExpand,
  icon,
  name,
  unitPriceNode,
  ownedBadge,
  locked = false,
  theme,
  children,
}) => {
  if (!expanded) {
    return (
      <button
        type="button"
        data-testid={testId}
        aria-expanded={false}
        onClick={onToggleExpand}
        className={`hub-press-btn text-center rounded-[12px] border p-3 flex flex-col items-center justify-between gap-2 transition-colors cursor-pointer min-h-[124px] ${
          locked ? 'opacity-65' : ''
        } ${theme.cardBg} ${theme.cardBorder}`}
      >
        <div
          className={`w-12 h-12 rounded-[10px] border flex items-center justify-center shrink-0 relative ${theme.slotBg}`}
        >
          {icon}
          {locked && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/85 border border-amber-400/70 flex items-center justify-center text-amber-300">
              <Lock className="w-2.5 h-2.5" />
            </span>
          )}
          {ownedBadge && (
            <span className="absolute -bottom-1.5 -right-1.5 rounded bg-sky-500/90 border border-sky-300/80 px-1 py-0.5 text-[8px] font-bold text-white shadow">
              {ownedBadge}
            </span>
          )}
        </div>
        <div className="w-full min-w-0">
          <div className="text-xs font-bold text-[#f4f8ff] leading-tight line-clamp-2">
            {name}
          </div>
          <div className="mt-1 flex items-center justify-center">{unitPriceNode}</div>
        </div>
      </button>
    );
  }

  return (
    <div
      data-testid={testId}
      aria-expanded={true}
      className={`col-span-2 sm:col-span-2 lg:col-span-2 rounded-[14px] border p-3.5 flex flex-col gap-3 shadow-lg ${theme.cardExpandedBg} ${theme.cardExpandedBorder}`}
    >
      <button
        type="button"
        onClick={onToggleExpand}
        className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-12 h-12 rounded-[10px] border flex items-center justify-center shrink-0 relative ${theme.slotBg}`}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white leading-snug truncate">{name}</div>
            <div className="mt-0.5 flex items-center gap-2">{unitPriceNode}</div>
          </div>
        </div>
        <span
          aria-label="Collapse product details"
          className="w-8 h-8 rounded-[8px] border border-white/15 bg-black/35 flex items-center justify-center text-white/75 hover:text-white shrink-0"
        >
          <ChevronUp className="w-4 h-4" />
        </span>
      </button>

      <div className="pt-2.5 border-t border-white/10 flex flex-col gap-2.5">{children}</div>
    </div>
  );
};

const GemListingProductCard: React.FC<{
  listing: GemStoreListing;
  gems: number;
  qty: number;
  expanded: boolean;
  theme: StoreThemeTokens;
  onToggleExpand: () => void;
  onChangeQty: (nextQty: number) => void;
  onBuy: (id: string, qty: number) => void;
}> = ({ listing, gems, qty, expanded, theme, onToggleExpand, onChangeQty, onBuy }) => {
  const preview = computePurchasePreview(listing.gemPrice, qty, gems, 99);
  return (
    <ExpandableProductCard
      testId={`market-listing-${listing.id}`}
      expanded={expanded}
      onToggleExpand={onToggleExpand}
      theme={theme}
      name={listing.name}
      icon={
        <img
          src={getItemIconUrl(listing.iconItemId)}
          alt={listing.name}
          className="w-9 h-9 pixelated"
          referrerPolicy="no-referrer"
        />
      }
      unitPriceNode={
        <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[11px] font-bold text-[#fca5a5]">
          <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{formatHudNumber(listing.gemPrice)}</span>
        </span>
      }
    >
      <p className="text-xs text-white/75 leading-relaxed">{listing.description}</p>

      {/* Included items breakdown */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-white/85 font-mono-num">
        {listing.grants.map((g, idx) => {
          const def = getItemDef(g.itemId);
          return (
            <span
              key={`${listing.id}-${g.itemId}`}
              className="inline-flex items-center gap-1 text-[11px] text-white/85"
            >
              {idx > 0 && (
                <span aria-hidden="true" className="text-white/30 mr-0.5">
                  ·
                </span>
              )}
              <img
                src={getItemIconUrl(g.itemId)}
                alt={def?.name ?? 'Item'}
                className="w-4 h-4 pixelated shrink-0"
                referrerPolicy="no-referrer"
              />
              <span>
                {g.qty * preview.qty}× {def?.name ?? `#${g.itemId}`}
              </span>
            </span>
          );
        })}
        {listing.randomPool && listing.randomPool.entries.length > 0 && (
          <span className="text-violet-300">
            · +{listing.randomPool.rolls * preview.qty} bonus rolls
          </span>
        )}
      </div>

      <CustomAmountControls
        qty={preview.qty}
        maxQty={99}
        presets={[1, 2, 5, 10]}
        theme={theme}
        testIdPrefix={`market-${listing.id}`}
        onChangeQty={onChangeQty}
      />

      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="min-w-0 font-mono-num tabular-nums">
          <div className="inline-flex items-center gap-1 text-xs font-bold text-[#fca5a5]">
            <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{formatHudNumber(preview.totalCost)}</span>
          </div>
          <div
            className={`text-[10.5px] ${
              preview.canAfford ? 'text-emerald-300/90' : 'text-rose-300'
            }`}
          >
            {preview.canAfford
              ? `After: ${formatHudNumber(preview.remainingBalance)}`
              : `Short ${formatHudNumber(Math.abs(preview.remainingBalance))}`}
          </div>
        </div>

        <button
          type="button"
          data-testid={`market-buy-${listing.id}`}
          disabled={!preview.canAfford}
          onClick={() => onBuy(listing.id, preview.qty)}
          className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${theme.buyBtn}`}
        >
          {preview.canAfford ? `Buy ×${preview.qty}` : 'Need Gems'}
        </button>
      </div>
    </ExpandableProductCard>
  );
};

export const HubMarketplacePage: React.FC<HubMarketplacePageProps> = ({
  gems,
  alterbits,
  cropMasteryLevel,
  inventory,
  maxInventorySlots,
  gameConfig,
  onExitMarketplace,
  onVendorAction,
  onBuyGemStore,
  onUpgradeInventorySlots,
  onUiClick,
}) => {
  const [selectedStore, setSelectedStore] = useState<MarketplaceStoreId | 'directory'>('directory');
  const [selectedCategory, setSelectedCategory] = useState<MarketplaceCategoryId | null>(null);
  const [storeQtys, setStoreQtys] = useState<StoreQuantityMap>(loadSavedStoreQtys);
  const [expandedProductKey, setExpandedProductKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(QTY_STORAGE_KEY, JSON.stringify(storeQtys));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [storeQtys]);

  const getProductQty = useCallback(
    (storeId: MarketplaceStoreId, productKey: string, maxQty = 99): number => {
      const stored = storeQtys[storeId]?.[productKey];
      return normalizePurchaseQty(stored ?? 1, maxQty);
    },
    [storeQtys]
  );

  const setProductQty = useCallback(
    (storeId: MarketplaceStoreId, productKey: string, rawQty: number, maxQty = 99) => {
      const normalized = normalizePurchaseQty(rawQty, maxQty);
      setStoreQtys((prev) => ({
        ...prev,
        [storeId]: {
          ...prev[storeId],
          [productKey]: normalized,
        },
      }));
    },
    []
  );

  const toggleProductExpanded = (productKey: string) => {
    onUiClick();
    setExpandedProductKey((prev) => (prev === productKey ? null : productKey));
  };

  const openStore = (storeId: MarketplaceStoreId) => {
    onUiClick();
    setExpandedProductKey(null);
    setSelectedCategory(null);
    setSelectedStore(storeId);
  };

  const openCategory = (categoryId: MarketplaceCategoryId) => {
    onUiClick();
    setExpandedProductKey(null);
    setSelectedCategory(categoryId);
  };

  const exitCategoryToStoreHome = () => {
    onUiClick();
    setExpandedProductKey(null);
    setSelectedCategory(null);
  };

  const exitStoreToDirectory = () => {
    onUiClick();
    setExpandedProductKey(null);
    setSelectedCategory(null);
    setSelectedStore('directory');
  };

  const allListings = gameConfig.storeListings ?? GEM_STORE_LISTINGS;

  const qtyByItemId = useMemo(() => {
    const map = new Map<number, number>();
    for (const slot of inventory) {
      if (slot.qty > 0) {
        map.set(slot.itemId, (map.get(slot.itemId) ?? 0) + slot.qty);
      }
    }
    return map;
  }, [inventory]);

  const usedBackpackSlots = useMemo(() => countStandardBackpackSlots(inventory), [inventory]);
  const hasHoe = (qtyByItemId.get(ITEM_IDS.FARMING_HOE) ?? 0) > 0;

  const specialWardrobeListings = useMemo(
    () => getListingsForMarketplaceStore(allListings, 'special_wardrobe'),
    [allListings]
  );

  const getCategoryItemCount = useCallback(
    (categoryId: MarketplaceCategoryId): number => {
      if (categoryId === 'crop_seeds') return CROP_SPECS.length;
      if (categoryId === 'farming_toolshed') return 1;
      if (categoryId === 'consumable_boosting') return FERTILIZER_SPECS.length;
      return getListingsForMarketplaceCategory(allListings, categoryId).length;
    },
    [allListings]
  );

  const handleBuyListing = (listingId: string, qty: number) => {
    onUiClick();
    onBuyGemStore(listingId, qty);
  };

  // ======================== MINIMAL VISUAL DIRECTORY (FULL-SCREEN) ========================
  if (selectedStore === 'directory') {
    return (
      <div
        data-testid="hub-marketplace-directory"
        className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#040a17]"
      >
        {/* Minimal Marketplace Top Bar */}
        <header className="shrink-0 h-14 px-3 sm:px-5 bg-[#040c1b]/92 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {onExitMarketplace && (
              <button
                type="button"
                data-testid="marketplace-exit-hub"
                onClick={() => {
                  onUiClick();
                  onExitMarketplace();
                }}
                className="hub-press-btn min-h-[38px] px-3 rounded-[9px] border border-[#36628f]/65 bg-[#081934] hover:border-[#38bdf8] text-xs font-pixel text-[#ecf6ff] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Back</span>
              </button>
            )}
            <h1 className="font-pixel text-sm sm:text-base text-[#f0f9ff] whitespace-nowrap truncate">
              Marketplace
            </h1>
          </div>
        </header>

        {/* 3 Full-Viewport Interactive Storefront Banners (Texture + Emblem + Name ONLY) */}
        <div className="flex-1 min-h-0 flex flex-col gap-3 p-3 sm:p-5 overflow-y-auto">
          {MARKETPLACE_STORES.map((store) => {
            const art = STORE_ART[store.id];
            const theme = STORE_THEMES[store.id];
            return (
              <button
                key={store.id}
                type="button"
                data-testid={`marketplace-store-card-${store.id}`}
                onClick={() => openStore(store.id)}
                className={`group relative flex-1 min-h-[140px] w-full rounded-[16px] border overflow-hidden text-left cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${theme.bannerBorder}`}
              >
                {/* Storefront Pixel Art Banner Texture */}
                <img
                  src={art.banner}
                  alt={store.title}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-cover pixelated transition-[filter] duration-200 group-hover:brightness-115 ${art.bannerPos}`}
                />
                {/* Measured Contrast Scrim for Crisp Title Legibility */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#040a16]/88 via-[#040a16]/45 to-transparent" />

                {/* Pixel Art Emblem + Storefront Name ONLY */}
                <div className="relative z-10 h-full px-5 sm:px-8 py-4 flex items-center gap-4 sm:gap-5">
                  <div
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-[14px] border-2 overflow-hidden shrink-0 shadow-[0_6px_22px_rgba(0,0,0,0.65)] ${theme.emblemBorder}`}
                  >
                    <img
                      src={art.icon}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover pixelated"
                    />
                  </div>
                  <span
                    className={`font-pixel text-lg sm:text-2xl md:text-3xl text-white tracking-wide ${theme.bannerTitleShadow}`}
                  >
                    {store.title}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ======================== INDIVIDUAL STOREFRONT & CATEGORY PAGES ========================
  const activeStoreMeta = MARKETPLACE_STORES.find((s) => s.id === selectedStore)!;
  const activeArt = STORE_ART[selectedStore];
  const theme = STORE_THEMES[selectedStore];
  const storeCategories = getStoreCategories(selectedStore);
  const activeCategoryMeta = selectedCategory ? getCategoryMeta(selectedCategory) ?? null : null;
  const isStoreHomepage = activeStoreMeta.hasCategories && !activeCategoryMeta;

  // Storefront homepage displays all currencies supported by its categories (read-only);
  // Specific category pages and direct-catalog storefronts display strictly their single currency.
  const headerCurrencies: readonly MarketplaceCurrency[] = activeCategoryMeta
    ? [activeCategoryMeta.currency]
    : getStoreSupportedCurrencies(selectedStore);

  const backpackUpgradeCost = 250;
  const backpackAtMax = maxInventorySlots >= 60;
  const backpackPreview = computePurchasePreview(backpackUpgradeCost, 1, gems, 1);

  return (
    <div
      data-testid={
        activeCategoryMeta
          ? `hub-marketplace-category-${activeCategoryMeta.id}`
          : `hub-marketplace-store-${selectedStore}`
      }
      className={`flex-1 min-h-0 flex flex-col overflow-hidden ${theme.pageBg}`}
    >
      {/* Storefront / Category Themed Banner Header */}
      <header
        className={`relative shrink-0 h-16 sm:h-[72px] px-3 sm:px-5 border-b overflow-hidden flex items-center justify-between gap-3 ${theme.headerBorder}`}
      >
        <img
          src={activeArt.banner}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full object-cover pixelated opacity-35 pointer-events-none ${activeArt.bannerPos}`}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/55 to-black/75 pointer-events-none" />

        {/* Left: Direct Back + Storefront/Category Identity */}
        <div className="relative z-10 flex items-center gap-2.5 sm:gap-3 min-w-0">
          {activeCategoryMeta ? (
            <button
              type="button"
              data-testid="marketplace-back-store-home"
              onClick={exitCategoryToStoreHome}
              aria-label={`Back to ${activeStoreMeta.title}`}
              className="hub-press-btn min-h-[40px] px-3 rounded-[9px] border border-white/25 bg-black/55 hover:bg-black/75 text-xs font-pixel text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{activeStoreMeta.shortTitle}</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="marketplace-back-directory"
              onClick={exitStoreToDirectory}
              aria-label="Back to Marketplace"
              className="hub-press-btn min-h-[40px] px-3 rounded-[9px] border border-white/25 bg-black/55 hover:bg-black/75 text-xs font-pixel text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Marketplace</span>
            </button>
          )}

          <div
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-[10px] border overflow-hidden shrink-0 flex items-center justify-center ${theme.emblemBorder}`}
          >
            {activeCategoryMeta ? (
              <img
                src={getItemIconUrl(activeCategoryMeta.iconItemId)}
                alt=""
                referrerPolicy="no-referrer"
                className="w-8 h-8 object-contain pixelated"
              />
            ) : (
              <img
                src={activeArt.icon}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pixelated"
              />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-pixel text-sm sm:text-base text-white truncate">
              {activeCategoryMeta ? activeCategoryMeta.title : activeStoreMeta.title}
            </h1>
            {activeCategoryMeta && (
              <div className="text-[11px] text-white/65 truncate">{activeStoreMeta.title}</div>
            )}
          </div>
        </div>

        {/* Right: Read-Only Currency Balances (No Currency Selector Toggle) */}
        <div
          className="relative z-10 flex items-center gap-2 shrink-0"
          data-testid={`marketplace-currency-bar-${selectedStore}`}
        >
          {headerCurrencies.map((currency) => {
            const balance = currency === 'alterbits' ? alterbits : gems;
            return (
              <div
                key={currency}
                data-testid={`marketplace-currency-${selectedStore}-${currency}`}
                title={MARKETPLACE_CURRENCY_META[currency].label}
                className="min-h-[38px] px-3 rounded-[10px] border border-white/20 bg-black/60 inline-flex items-center gap-2 font-mono-num tabular-nums text-xs sm:text-sm font-bold text-white whitespace-nowrap"
              >
                <CurrencyGlyph currency={currency} className="w-4 h-4 shrink-0" />
                <AnimatedCurrencyValue value={balance} />
              </div>
            );
          })}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-5">
        {/* ======================== STOREFRONT CATEGORY SELECTOR HOMEPAGE ======================== */}
        {isStoreHomepage && (
          <div
            data-testid={`marketplace-category-selector-${selectedStore}`}
            className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5"
          >
            {storeCategories.map((cat) => {
              const count = getCategoryItemCount(cat.id);
              const currencyLabel = MARKETPLACE_CURRENCY_META[cat.currency].label;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`marketplace-category-card-${cat.id}`}
                  onClick={() => openCategory(cat.id)}
                  className={`group hub-press-btn text-left rounded-[14px] border p-4 flex items-center justify-between gap-4 transition-all duration-150 cursor-pointer min-h-[104px] ${theme.cardBg} ${theme.cardBorder}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-14 h-14 rounded-[12px] border flex items-center justify-center shrink-0 ${theme.slotBg}`}
                    >
                      <img
                        src={getItemIconUrl(cat.iconItemId)}
                        alt={cat.title}
                        className="w-10 h-10 pixelated object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-pixel text-sm sm:text-base text-white truncate">
                        {cat.title}
                      </div>
                      <p className="text-xs text-white/65 line-clamp-2 mt-1 leading-snug">
                        {cat.subtitle}
                      </p>
                      <div className="mt-2 inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold text-white/80">
                        <CurrencyGlyph currency={cat.currency} className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {cat.comingSoon
                            ? `Coming Soon · ${currencyLabel}`
                            : `${count} ${count === 1 ? 'item' : 'items'} · ${currencyLabel}`}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-white/45 group-hover:text-white shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button>
              );
            })}
          </div>
        )}

        {/* ======================== 1. FARMER'S MARKET CATEGORIES (DIGIBITS) ======================== */}
        {selectedStore === 'farmers_market' && activeCategoryMeta?.id === 'crop_seeds' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 items-start">
            {CROP_SPECS.map((crop) => {
              const reqLv = getCropMasteryRequiredLevel(crop.seedId);
              const unlocked = cropMasteryLevel >= reqLv;
              const ownedSeeds = qtyByItemId.get(crop.seedId) ?? 0;
              const productKey = `seed_${crop.seedId}`;
              const selectedQty = getProductQty('farmers_market', productKey, 100);
              const preview = computePurchasePreview(
                crop.seedAlterbitPrice,
                selectedQty,
                alterbits,
                100
              );

              return (
                <ExpandableProductCard
                  key={crop.seedId}
                  testId={`market-seed-${crop.seedId}`}
                  expanded={expandedProductKey === productKey}
                  onToggleExpand={() => toggleProductExpanded(productKey)}
                  theme={theme}
                  locked={!unlocked}
                  name={`${crop.name} Seed`}
                  icon={
                    <img
                      src={getItemIconUrl(crop.seedId)}
                      alt={crop.name}
                      className="w-9 h-9 pixelated"
                      referrerPolicy="no-referrer"
                    />
                  }
                  unitPriceNode={
                    <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[11px] font-bold text-[#7dd3fc]">
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatHudNumber(crop.seedAlterbitPrice)}</span>
                    </span>
                  }
                >
                  <div className="flex items-center gap-2.5 text-xs text-white/80 font-mono-num flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <img
                        src={getItemIconUrl(crop.cropItemId)}
                        alt={crop.name}
                        className="w-4 h-4 pixelated"
                        referrerPolicy="no-referrer"
                      />
                      <span>Yields {crop.name}</span>
                    </span>
                    <span aria-hidden="true" className="text-white/30">
                      ·
                    </span>
                    <span>Grow {formatGrowthTimeShort(crop.growthTimeSec)}</span>
                    <span aria-hidden="true" className="text-white/30">
                      ·
                    </span>
                    <span>In Bag: {ownedSeeds}</span>
                  </div>

                  {!unlocked ? (
                    <div className="py-2 text-xs font-pixel text-amber-300">
                      Requires Crop Mastery Lv.{reqLv} (Current Lv.{cropMasteryLevel})
                    </div>
                  ) : (
                    <>
                      <CustomAmountControls
                        qty={preview.qty}
                        maxQty={100}
                        presets={[1, 5, 10, 25]}
                        theme={theme}
                        testIdPrefix={`seed-${crop.seedId}`}
                        onChangeQty={(n) => setProductQty('farmers_market', productKey, n, 100)}
                      />
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="font-mono-num tabular-nums">
                          <div className="inline-flex items-center gap-1 text-xs font-bold text-[#7dd3fc]">
                            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{formatHudNumber(preview.totalCost)}</span>
                          </div>
                          <div
                            className={`text-[10.5px] ${
                              preview.canAfford ? 'text-emerald-300/90' : 'text-rose-300'
                            }`}
                          >
                            {preview.canAfford
                              ? `After: ${formatHudNumber(preview.remainingBalance)}`
                              : `Short ${formatHudNumber(Math.abs(preview.remainingBalance))}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`buy-seed-${crop.seedId}`}
                          disabled={!preview.canAfford}
                          onClick={() => {
                            onUiClick();
                            onVendorAction({
                              action: 'buy_seed',
                              itemId: crop.seedId,
                              qty: preview.qty,
                            });
                          }}
                          className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] cursor-pointer disabled:opacity-40 ${theme.buyBtn}`}
                        >
                          {preview.canAfford ? `Buy ×${preview.qty}` : 'Need Digibits'}
                        </button>
                      </div>
                    </>
                  )}
                </ExpandableProductCard>
              );
            })}
          </div>
        )}

        {selectedStore === 'farmers_market' && activeCategoryMeta?.id === 'farming_toolshed' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 items-start">
            {(() => {
              const hoeKey = 'farming_hoe';
              const hoeQty = getProductQty('farmers_market', hoeKey, 10);
              const hoePreview = computePurchasePreview(50, hoeQty, alterbits, 10);
              return (
                <ExpandableProductCard
                  testId="market-farming-hoe"
                  expanded={expandedProductKey === hoeKey}
                  onToggleExpand={() => toggleProductExpanded(hoeKey)}
                  theme={theme}
                  name="Farming Hoe"
                  icon={
                    <img
                      src={getItemIconUrl(ITEM_IDS.FARMING_HOE)}
                      alt="Farming Hoe"
                      className="w-9 h-9 pixelated"
                      referrerPolicy="no-referrer"
                    />
                  }
                  unitPriceNode={
                    !hasHoe ? (
                      <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                        Free
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[11px] font-bold text-[#7dd3fc]">
                        <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>50</span>
                      </span>
                    )
                  }
                >
                  <p className="text-xs text-white/75 leading-relaxed">
                    Equip from your Wardrobe to till soil blocks into fertile farm plots.
                  </p>
                  <div className="text-[11px] font-mono-num text-white/65">
                    Owned: {qtyByItemId.get(ITEM_IDS.FARMING_HOE) ?? 0}
                  </div>
                  {!hasHoe ? (
                    <div className="flex items-center justify-end pt-1">
                      <button
                        type="button"
                        data-testid="market-reclaim-hoe"
                        onClick={() => {
                          onUiClick();
                          onVendorAction({ action: 'reclaim_hoe' });
                        }}
                        className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] cursor-pointer ${theme.buyBtn}`}
                      >
                        Reclaim Free
                      </button>
                    </div>
                  ) : (
                    <>
                      <CustomAmountControls
                        qty={hoePreview.qty}
                        maxQty={10}
                        presets={[1, 2, 5]}
                        theme={theme}
                        testIdPrefix="farming-hoe"
                        onChangeQty={(n) => setProductQty('farmers_market', hoeKey, n, 10)}
                      />
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="font-mono-num tabular-nums">
                          <div className="inline-flex items-center gap-1 text-xs font-bold text-[#7dd3fc]">
                            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{formatHudNumber(hoePreview.totalCost)}</span>
                          </div>
                          <div
                            className={`text-[10.5px] ${
                              hoePreview.canAfford ? 'text-emerald-300/90' : 'text-rose-300'
                            }`}
                          >
                            {hoePreview.canAfford
                              ? `After: ${formatHudNumber(hoePreview.remainingBalance)}`
                              : `Short ${formatHudNumber(Math.abs(hoePreview.remainingBalance))}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid="market-buy-hoe"
                          disabled={!hoePreview.canAfford}
                          onClick={() => {
                            onUiClick();
                            onVendorAction({ action: 'buy_hoe', qty: hoePreview.qty });
                          }}
                          className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] cursor-pointer disabled:opacity-40 ${theme.buyBtn}`}
                        >
                          {hoePreview.canAfford ? `Buy ×${hoePreview.qty}` : 'Need Digibits'}
                        </button>
                      </div>
                    </>
                  )}
                </ExpandableProductCard>
              );
            })()}
            {(() => {
              const stationKey = 'fishing_station';
              const owned = qtyByItemId.get(ITEM_IDS.FISHING_STATION) ?? 0;
              const stationQty = getProductQty('farmers_market', stationKey, 5);
              const stationPreview = computePurchasePreview(250, stationQty, alterbits, 5);
              return (
                <ExpandableProductCard
                  testId="market-fishing-station"
                  expanded={expandedProductKey === stationKey}
                  onToggleExpand={() => toggleProductExpanded(stationKey)}
                  theme={theme}
                  name="Fishing Station"
                  icon={
                    <img
                      src={getItemIconUrl(ITEM_IDS.FISHING_STATION)}
                      alt="Fishing Station"
                      className="w-9 h-9 pixelated"
                      referrerPolicy="no-referrer"
                    />
                  }
                  unitPriceNode={
                    <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[11px] font-bold text-[#7dd3fc]">
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>250</span>
                    </span>
                  }
                  ownedBadge={`×${owned}`}
                >
                  <>
                    <p className="text-[11px] leading-relaxed text-[#cfe7ff]/85">
                      Angler workbench for upgrading leveled Pond Rods from Mk I to Mk V Masterwork
                      using Bio-Crystals and DigiBits.
                    </p>
                    <CustomAmountControls
                      qty={stationPreview.qty}
                      maxQty={5}
                      presets={[1, 2]}
                      theme={theme}
                      testIdPrefix="fishing-station"
                      onChangeQty={(n) => setProductQty('farmers_market', stationKey, n, 5)}
                    />
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-[#7dd3fc]">
                        <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatHudNumber(stationPreview.totalCost)}</span>
                      </span>
                      <button
                        type="button"
                        data-testid="market-buy-fishing-station"
                        disabled={!stationPreview.canAfford}
                        onClick={() => {
                          onUiClick();
                          onVendorAction({ action: 'buy_fishing_station', qty: stationPreview.qty });
                        }}
                        className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] cursor-pointer disabled:opacity-40 ${theme.buyBtn}`}
                      >
                        {stationPreview.canAfford ? `Buy ×${stationPreview.qty}` : 'Need Digibits'}
                      </button>
                    </div>
                  </>
                </ExpandableProductCard>
              );
            })()}
          </div>
        )}

        {selectedStore === 'farmers_market' && activeCategoryMeta?.id === 'consumable_boosting' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 items-start">
            {(() => {
              const pondKey = 'pond_water';
              const owned = qtyByItemId.get(ITEM_IDS.POND_WATER) ?? 0;
              const selectedQty = getProductQty('farmers_market', pondKey, 100);
              const preview = computePurchasePreview(15, selectedQty, alterbits, 100);
              return (
                <ExpandableProductCard
                  key="pond_water"
                  testId="market-pond-water"
                  expanded={expandedProductKey === pondKey}
                  onToggleExpand={() => toggleProductExpanded(pondKey)}
                  theme={theme}
                  name="Pond Water"
                  icon={
                    <img
                      src={getItemIconUrl(ITEM_IDS.POND_WATER)}
                      alt="Pond Water"
                      className="w-9 h-9 pixelated"
                      referrerPolicy="no-referrer"
                    />
                  }
                  unitPriceNode={
                    <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[11px] font-bold text-[#7dd3fc]">
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>15</span>
                    </span>
                  }
                  ownedBadge={`×${owned}`}
                >
                  <>
                    <p className="text-[11px] leading-relaxed text-[#cfe7ff]/85">
                      Clear spring water for building Private World ponds. Deeper pools unlock
                      rarer fish tiers and fill your Watering Can.
                    </p>
                    <CustomAmountControls
                      qty={preview.qty}
                      maxQty={100}
                      presets={[5, 10, 25]}
                      theme={theme}
                      testIdPrefix="pond-water"
                      onChangeQty={(n) => setProductQty('farmers_market', pondKey, n, 100)}
                    />
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-[#7dd3fc]">
                        <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatHudNumber(preview.totalCost)}</span>
                      </span>
                      <button
                        type="button"
                        data-testid="market-buy-pond-water"
                        disabled={!preview.canAfford}
                        onClick={() => {
                          onUiClick();
                          onVendorAction({ action: 'buy_pond_water', qty: preview.qty });
                        }}
                        className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] cursor-pointer disabled:opacity-40 ${theme.buyBtn}`}
                      >
                        {preview.canAfford ? `Buy ×${preview.qty}` : 'Need Digibits'}
                      </button>
                    </div>
                  </>
                </ExpandableProductCard>
              );
            })()}
            {FERTILIZER_SPECS.map((fert) => {
              const fertKey = `fert_${fert.id}`;
              const owned = qtyByItemId.get(fert.id) ?? 0;
              const selectedQty = getProductQty('farmers_market', fertKey, 100);
              const preview = computePurchasePreview(
                fert.cropAlterbitPrice,
                selectedQty,
                alterbits,
                100
              );
              return (
                <ExpandableProductCard
                  key={fert.id}
                  testId={`market-fertilizer-${fert.id}`}
                  expanded={expandedProductKey === fertKey}
                  onToggleExpand={() => toggleProductExpanded(fertKey)}
                  theme={theme}
                  name={fert.name}
                  icon={
                    <img
                      src={getItemIconUrl(fert.id)}
                      alt={fert.name}
                      className="w-9 h-9 pixelated"
                      referrerPolicy="no-referrer"
                    />
                  }
                  unitPriceNode={
                    <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[11px] font-bold text-[#7dd3fc]">
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatHudNumber(fert.cropAlterbitPrice)}</span>
                    </span>
                  }
                >
                  <p className="text-xs text-white/75 leading-relaxed">{fert.description}</p>
                  <div className="text-[11px] font-mono-num text-white/65">In Bag: {owned}</div>
                  <CustomAmountControls
                    qty={preview.qty}
                    maxQty={100}
                    presets={[1, 5, 10, 25]}
                    theme={theme}
                    testIdPrefix={`fert-${fert.id}`}
                    onChangeQty={(n) => setProductQty('farmers_market', fertKey, n, 100)}
                  />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="font-mono-num tabular-nums">
                      <div className="inline-flex items-center gap-1 text-xs font-bold text-[#7dd3fc]">
                        <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatHudNumber(preview.totalCost)}</span>
                      </div>
                      <div
                        className={`text-[10.5px] ${
                          preview.canAfford ? 'text-emerald-300/90' : 'text-rose-300'
                        }`}
                      >
                        {preview.canAfford
                          ? `After: ${formatHudNumber(preview.remainingBalance)}`
                          : `Short ${formatHudNumber(Math.abs(preview.remainingBalance))}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`buy-fertilizer-${fert.id}`}
                      disabled={!preview.canAfford}
                      onClick={() => {
                        onUiClick();
                        onVendorAction({
                          action: 'buy_fertilizer',
                          itemId: fert.id,
                          qty: preview.qty,
                        });
                      }}
                      className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] cursor-pointer disabled:opacity-40 ${theme.buyBtn}`}
                    >
                      {preview.canAfford ? `Buy ×${preview.qty}` : 'Need Digibits'}
                    </button>
                  </div>
                </ExpandableProductCard>
              );
            })}
          </div>
        )}

        {/* ======================== 2. WORLD & CONSTRUCTION CATEGORIES (GEMS) ======================== */}
        {selectedStore === 'world_construction' && activeCategoryMeta && (
          activeCategoryMeta.comingSoon ? (
            <div
              data-testid={`marketplace-category-coming-soon-${activeCategoryMeta.id}`}
              className={`max-w-lg mx-auto mt-6 rounded-[16px] border p-6 text-center flex flex-col items-center gap-3 ${theme.cardBg} ${theme.cardBorder}`}
            >
              <div
                className={`w-14 h-14 rounded-[12px] border flex items-center justify-center ${theme.slotBg}`}
              >
                <Clock className="w-6 h-6 text-sky-300" />
              </div>
              <div className="font-pixel text-sm sm:text-base text-white">
                {activeCategoryMeta.title}
              </div>
              <p className="text-xs text-white/70 leading-relaxed max-w-sm">
                Coming Soon — dedicated crafting and processing workstations are in development for
                a future World &amp; Construction update.
              </p>
              <button
                type="button"
                onClick={exitCategoryToStoreHome}
                className={`hub-press-btn min-h-[40px] mt-1 px-4 rounded-[9px] border font-pixel text-xs inline-flex items-center gap-1.5 cursor-pointer ${theme.buyBtn}`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Categories</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 items-start">
              {getListingsForMarketplaceCategory(allListings, activeCategoryMeta.id).map(
                (listing) => (
                  <GemListingProductCard
                    key={listing.id}
                    listing={listing}
                    gems={gems}
                    qty={getProductQty('world_construction', listing.id, 99)}
                    expanded={expandedProductKey === listing.id}
                    theme={theme}
                    onToggleExpand={() => toggleProductExpanded(listing.id)}
                    onChangeQty={(n) => setProductQty('world_construction', listing.id, n, 99)}
                    onBuy={handleBuyListing}
                  />
                )
              )}
            </div>
          )
        )}

        {/* ======================== 3. SPECIAL WARDROBE (DIRECT SINGLE GEMS CATALOG) ======================== */}
        {selectedStore === 'special_wardrobe' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 items-start">
            {/* +5 Backpack Slots */}
            <ExpandableProductCard
              testId="market-backpack-expansion"
              expanded={expandedProductKey === 'backpack_expansion'}
              onToggleExpand={() => toggleProductExpanded('backpack_expansion')}
              theme={theme}
              name="+5 Backpack Slots"
              icon={<Backpack className="w-7 h-7 text-amber-300" />}
              unitPriceNode={
                backpackAtMax ? (
                  <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                    Maxed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[11px] font-bold text-[#fca5a5]">
                    <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{formatHudNumber(backpackUpgradeCost)}</span>
                  </span>
                )
              }
            >
              <p className="text-xs text-white/75 leading-relaxed">
                Permanently expand standard Backpack storage by +5 slots (up to 60 slots).
              </p>
              <div className="text-[11px] font-mono-num text-white/70">
                Capacity: {usedBackpackSlots} / {maxInventorySlots} slots
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="font-mono-num tabular-nums">
                  {!backpackAtMax && (
                    <>
                      <div className="inline-flex items-center gap-1 text-xs font-bold text-[#fca5a5]">
                        <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatHudNumber(backpackPreview.totalCost)}</span>
                      </div>
                      <div
                        className={`text-[10.5px] ${
                          backpackPreview.canAfford ? 'text-emerald-300/90' : 'text-rose-300'
                        }`}
                      >
                        {backpackPreview.canAfford
                          ? `After: ${formatHudNumber(backpackPreview.remainingBalance)}`
                          : `Short ${formatHudNumber(Math.abs(backpackPreview.remainingBalance))}`}
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="market-buy-backpack-expansion"
                  disabled={backpackAtMax || !backpackPreview.canAfford}
                  onClick={() => {
                    onUiClick();
                    onUpgradeInventorySlots();
                  }}
                  className={`hub-press-btn min-h-[38px] px-4 rounded-[9px] border font-pixel text-[11px] cursor-pointer disabled:opacity-40 ${theme.buyBtn}`}
                >
                  {backpackAtMax
                    ? 'Maxed'
                    : backpackPreview.canAfford
                      ? 'Expand +5'
                      : 'Need Gems'}
                </button>
              </div>
            </ExpandableProductCard>

            {/* All Special Wardrobe Wearables */}
            {specialWardrobeListings.map((listing) => (
              <GemListingProductCard
                key={listing.id}
                listing={listing}
                gems={gems}
                qty={getProductQty('special_wardrobe', listing.id, 99)}
                expanded={expandedProductKey === listing.id}
                theme={theme}
                onToggleExpand={() => toggleProductExpanded(listing.id)}
                onChangeQty={(n) => setProductQty('special_wardrobe', listing.id, n, 99)}
                onBuy={handleBuyListing}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
