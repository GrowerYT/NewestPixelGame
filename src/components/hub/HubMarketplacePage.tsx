import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  Compass,
  Cpu,
  Hammer,
  Package,
  Search,
  Sparkles,
  Sprout,
  Store,
  Tractor,
} from 'lucide-react';
import {
  CROP_SPECS,
  FERTILIZER_SPECS,
  GEM_STORE_LISTINGS,
  getCropSpec,
  getItemDef,
  isCropBlock,
  isCropItem,
  isShifterOrbItem,
  ITEM_IDS,
  type GemStoreListing,
} from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import { isMatteragenItemId } from '../../game/homeworld.ts';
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
  getListingsForMarketplaceStore,
  MARKETPLACE_STORES,
  type MarketplaceStoreId,
} from './hubLogic.ts';

export type VendorActionPayload = {
  action:
    | 'reclaim_hoe'
    | 'buy_hoe'
    | 'buy_seed'
    | 'buy_fertilizer'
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
  onVendorAction: (payload: VendorActionPayload) => void;
  onBuyGemStore: (listingId: string) => void;
  onUpgradeInventorySlots: () => void;
  onUiClick: () => void;
}

type FarmSubTab = 'seeds' | 'harvest' | 'supplies';
type WorldUtilSubTab = 'all' | 'engines' | 'scenery' | 'building';
type SmithySubTab = 'all' | 'sets' | 'wings' | 'auras_swords';

const STORE_ACCENTS: Record<
  MarketplaceStoreId,
  { border: string; bg: string; badge: string; text: string }
> = {
  farmers_market: {
    border: 'border-emerald-400/45 hover:border-emerald-300/80',
    bg: 'from-[#07261d]/95 via-[#071b24]/95 to-[#061128]/95',
    badge: 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200',
    text: 'text-emerald-300',
  },
  world_utilities: {
    border: 'border-sky-400/45 hover:border-sky-300/80',
    bg: 'from-[#07223c]/95 via-[#071730]/95 to-[#061128]/95',
    badge: 'bg-sky-500/18 border-sky-400/45 text-sky-200',
    text: 'text-sky-300',
  },
  equipment_smithy: {
    border: 'border-amber-400/45 hover:border-amber-300/80',
    bg: 'from-[#281b09]/95 via-[#181626]/95 to-[#061128]/95',
    badge: 'bg-amber-500/18 border-amber-400/45 text-amber-200',
    text: 'text-amber-300',
  },
  adventure_tradesman: {
    border: 'border-violet-400/45 hover:border-violet-300/80',
    bg: 'from-[#1d1238]/95 via-[#10142f]/95 to-[#061128]/95',
    badge: 'bg-violet-500/18 border-violet-400/45 text-violet-200',
    text: 'text-violet-300',
  },
};

const STORE_ICONS: Record<MarketplaceStoreId, React.FC<{ className?: string }>> = {
  farmers_market: Sprout,
  world_utilities: Cpu,
  equipment_smithy: Hammer,
  adventure_tradesman: Compass,
};

function formatGrowthTimeShort(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const mRem = mins % 60;
  return mRem > 0 ? `${hrs}h ${mRem}m` : `${hrs}h`;
}

const StoreListingCard: React.FC<{
  listing: GemStoreListing;
  gems: number;
  onBuy: (id: string) => void;
}> = ({ listing, gems, onBuy }) => {
  const canAfford = gems >= listing.gemPrice;
  return (
    <div
      data-testid={`market-listing-${listing.id}`}
      className="rounded-[12px] border border-[#36628f]/50 bg-[#071631]/90 p-3 flex flex-col justify-between gap-2.5"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <div className="w-11 h-11 rounded-[9px] border border-[#36628f]/55 bg-[#040d1f]/90 flex items-center justify-center shrink-0">
          <img
            src={getItemIconUrl(listing.iconItemId)}
            alt={listing.name}
            className="w-8 h-8 pixelated"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-[#f0f9ff] leading-snug">{listing.name}</div>
          <p className="text-[11px] text-[#96b7d8] leading-snug mt-0.5 line-clamp-2">
            {listing.description}
          </p>
        </div>
      </div>

      {/* Compact grant preview chips */}
      <div className="flex flex-wrap items-center gap-1">
        {listing.grants.slice(0, 4).map((g) => {
          const def = getItemDef(g.itemId);
          return (
            <span
              key={`${listing.id}-${g.itemId}`}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-[#040d1f]/80 border border-[#36628f]/40 text-[10px] text-[#cbe4fa] font-mono-num"
            >
              <img
                src={getItemIconUrl(g.itemId)}
                alt={def?.name ?? 'Item'}
                className="w-3.5 h-3.5 pixelated"
                referrerPolicy="no-referrer"
              />
              <span>
                {g.qty}× {def?.name ?? `#${g.itemId}`}
              </span>
            </span>
          );
        })}
        {listing.grants.length > 4 && (
          <span className="text-[10px] font-mono-num text-[#7dd3fc]">
            +{listing.grants.length - 4} more
          </span>
        )}
        {listing.randomPool && listing.randomPool.entries.length > 0 && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-violet-500/15 border border-violet-400/40 text-[10px] text-violet-200 font-mono-num">
            +{listing.randomPool.rolls} random rolls
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2c537e]/35">
        <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#fca5a5]">
          <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{formatHudNumber(listing.gemPrice)} Gems</span>
        </span>
        <button
          type="button"
          data-testid={`market-buy-${listing.id}`}
          disabled={!canAfford}
          onClick={() => onBuy(listing.id)}
          className="hub-press-btn min-h-[34px] px-3 py-1 rounded-[8px] border border-[#38bdf8]/75 bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 disabled:pointer-events-none text-white font-pixel text-[10px] cursor-pointer"
        >
          {canAfford ? 'Purchase' : 'Need Gems'}
        </button>
      </div>
    </div>
  );
};

export const HubMarketplacePage: React.FC<HubMarketplacePageProps> = ({
  gems,
  alterbits,
  cropMasteryLevel,
  inventory,
  maxInventorySlots,
  gameConfig,
  compactLandscape = false,
  compactWidth = false,
  onVendorAction,
  onBuyGemStore,
  onUpgradeInventorySlots,
  onUiClick,
}) => {
  const [selectedStore, setSelectedStore] = useState<MarketplaceStoreId | 'directory'>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [farmTab, setFarmTab] = useState<FarmSubTab>('seeds');
  const [utilTab, setUtilTab] = useState<WorldUtilSubTab>('all');
  const [smithyTab, setSmithyTab] = useState<SmithySubTab>('all');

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

  const harvestableInventory = useMemo(() => {
    return inventory
      .filter(
        (slot) =>
          slot.qty > 0 &&
          (isCropItem(slot.itemId) || isCropBlock(slot.itemId)) &&
          Boolean(getCropSpec(slot.itemId))
      )
      .map((slot) => {
        const spec = getCropSpec(slot.itemId)!;
        return {
          slot,
          spec,
          unitPrice: spec.sellAlterbits,
          stackValue: spec.sellAlterbits * slot.qty,
        };
      });
  }, [inventory]);

  const totalCropSellValue = useMemo(
    () => harvestableInventory.reduce((sum, entry) => sum + entry.stackValue, 0),
    [harvestableInventory]
  );

  const usedBackpackSlots = useMemo(() => countStandardBackpackSlots(inventory), [inventory]);
  const hasHoe = (qtyByItemId.get(ITEM_IDS.FARMING_HOE) ?? 0) > 0;

  const farmListings = useMemo(
    () => getListingsForMarketplaceStore(allListings, 'farmers_market'),
    [allListings]
  );
  const worldUtilityListings = useMemo(
    () => getListingsForMarketplaceStore(allListings, 'world_utilities'),
    [allListings]
  );
  const smithyListings = useMemo(
    () => getListingsForMarketplaceStore(allListings, 'equipment_smithy'),
    [allListings]
  );
  const adventureListings = useMemo(
    () => getListingsForMarketplaceStore(allListings, 'adventure_tradesman'),
    [allListings]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCrops = useMemo(() => {
    if (!normalizedQuery) return CROP_SPECS;
    return CROP_SPECS.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.keyBase.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredWorldUtilities = useMemo(() => {
    let base = worldUtilityListings;
    if (utilTab === 'engines') {
      base = base.filter(
        (l) => isMatteragenItemId(l.iconItemId) || l.iconItemId === ITEM_IDS.ATM_MACHINE
      );
    } else if (utilTab === 'scenery') {
      base = base.filter(
        (l) => l.iconItemId === ITEM_IDS.SCENIC_MODULATOR || isShifterOrbItem(l.iconItemId)
      );
    } else if (utilTab === 'building') {
      base = base.filter(
        (l) =>
          !isMatteragenItemId(l.iconItemId) &&
          l.iconItemId !== ITEM_IDS.ATM_MACHINE &&
          l.iconItemId !== ITEM_IDS.SCENIC_MODULATOR &&
          !isShifterOrbItem(l.iconItemId)
      );
    }
    if (!normalizedQuery) return base;
    return base.filter(
      (l) =>
        l.name.toLowerCase().includes(normalizedQuery) ||
        l.description.toLowerCase().includes(normalizedQuery)
    );
  }, [worldUtilityListings, utilTab, normalizedQuery]);

  const filteredSmithy = useMemo(() => {
    let base = smithyListings;
    if (smithyTab === 'wings') {
      base = base.filter((l) => /wing/i.test(l.name));
    } else if (smithyTab === 'auras_swords') {
      base = base.filter((l) => /aura|sword|armory/i.test(l.name));
    } else if (smithyTab === 'sets') {
      base = base.filter((l) => !/wing/i.test(l.name) && !/aura|armory/i.test(l.name));
    }
    if (!normalizedQuery) return base;
    return base.filter(
      (l) =>
        l.name.toLowerCase().includes(normalizedQuery) ||
        l.description.toLowerCase().includes(normalizedQuery)
    );
  }, [smithyListings, smithyTab, normalizedQuery]);

  const openStore = (storeId: MarketplaceStoreId | 'directory') => {
    if (storeId === selectedStore) return;
    onUiClick();
    setSearchQuery('');
    setSelectedStore(storeId);
  };

  const renderStoreDirectory = () => (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
      <div className="max-w-5xl mx-auto flex flex-col gap-4">
        {/* Marketplace Hero Banner */}
        <section className="rounded-[14px] border border-[#38bdf8]/40 bg-gradient-to-br from-[#071f3d]/95 via-[#06132b]/95 to-[#040d1f]/95 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-pixel uppercase text-[#7dd3fc] mb-1">
              <Store className="w-3.5 h-3.5" />
              <span>Central Trade Commons</span>
            </div>
            <h1 className="font-pixel text-base sm:text-lg text-[#f0f9ff]">Alteria Marketplace</h1>
            <p className="text-xs sm:text-sm text-[#96b7d8] mt-1 max-w-2xl">
              Browse dedicated district storefronts to stock botanical seeds, sell harvested produce, equip
              world hardware, forge armor sets, and claim frontier curios.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 font-mono-num text-xs font-bold">
            <div className="px-2.5 py-1.5 rounded-[9px] bg-[#040d1f]/85 border border-[#36628f]/50 inline-flex items-center gap-1.5 text-[#fca5a5]">
              <RedGemIcon className="w-4 h-4" />
              <AnimatedCurrencyValue value={gems} />
            </div>
            <div className="px-2.5 py-1.5 rounded-[9px] bg-[#040d1f]/85 border border-[#36628f]/50 inline-flex items-center gap-1.5 text-[#7dd3fc]">
              <DigiBitsIcon className="w-4 h-4" />
              <AnimatedCurrencyValue value={alterbits} />
            </div>
          </div>
        </section>

        {/* 4 Structured Storefront Directory Cards */}
        <section
          aria-label="Marketplace Storefronts"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4"
        >
          {MARKETPLACE_STORES.map((store) => {
            const Icon = STORE_ICONS[store.id];
            const accent = STORE_ACCENTS[store.id];
            const stockCount =
              store.id === 'farmers_market'
                ? CROP_SPECS.length + FERTILIZER_SPECS.length + farmListings.length + 1
                : store.id === 'world_utilities'
                  ? worldUtilityListings.length
                  : store.id === 'equipment_smithy'
                    ? smithyListings.length + 1
                    : adventureListings.length;

            const featuredIcons =
              store.id === 'farmers_market'
                ? [
                    ITEM_IDS.CROP_TURNIP,
                    ITEM_IDS.CROP_SAFFRON,
                    ITEM_IDS.FERTILIZER_RAPID_BLOOM,
                    ITEM_IDS.FARMING_HOE,
                  ]
                : store.id === 'world_utilities'
                  ? [
                      ITEM_IDS.MATTERAGEN_COSMIC,
                      ITEM_IDS.SCENIC_MODULATOR,
                      ITEM_IDS.ATM_MACHINE,
                      ITEM_IDS.MODERN_CURTAIN_GLASS,
                    ]
                  : store.id === 'equipment_smithy'
                    ? [
                        ITEM_IDS.WEAR_DIVINE_CROWNHELM,
                        ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS,
                        ITEM_IDS.WEAR_SWORD_DIVINE,
                        ITEM_IDS.WEAR_AURA_DIVINIUM,
                      ]
                    : [
                        ITEM_IDS.SCIFI_HOLO_PROJECTOR,
                        ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON,
                        ITEM_IDS.SCIFI_CRYO_PANEL,
                        ITEM_IDS.SCIFI_ORBITAL_HULL,
                      ];

            return (
              <button
                key={store.id}
                type="button"
                data-testid={`marketplace-card-${store.id}`}
                onClick={() => openStore(store.id)}
                className={`hub-press-btn text-left rounded-[14px] border ${accent.border} bg-gradient-to-br ${accent.bg} p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all shadow-[0_8px_24px_rgba(2,8,23,0.45)]`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-10 h-10 rounded-[10px] border flex items-center justify-center shrink-0 ${accent.badge}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-pixel text-sm text-[#f0f9ff] truncate">{store.title}</h2>
                        <div className={`text-[10px] font-mono-num font-bold uppercase ${accent.text}`}>
                          {store.highlightText}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#040d1f]/80 border border-[#36628f]/45 font-mono-num text-[10px] font-bold text-[#cbe4fa] shrink-0">
                      {stockCount} items
                    </span>
                  </div>

                  <p className="text-xs text-[#a5c3e0] mt-2.5 leading-relaxed">{store.subtitle}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2c537e]/35">
                  <div className="flex items-center gap-1.5">
                    {featuredIcons.map((itemId) => (
                      <div
                        key={itemId}
                        className="w-7 h-7 rounded-[6px] bg-[#040d1f]/85 border border-[#36628f]/45 flex items-center justify-center"
                      >
                        <img
                          src={getItemIconUrl(itemId)}
                          alt={getItemDef(itemId)?.name ?? 'Featured'}
                          className="w-5 h-5 pixelated"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {store.id === 'farmers_market' && totalCropSellValue > 0 && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-mono-num font-bold text-emerald-200">
                        +{formatHudNumber(totalCropSellValue)} DB ready
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-[7px] bg-[#0b2747] border border-[#38bdf8]/55 font-pixel text-[10px] text-[#e0f2fe]">
                      Enter Store
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );

  const renderFarmersMarket = () => (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Sub-navigation + Quick Sell All banner */}
      <div className="px-3 sm:px-5 pt-2.5 pb-2 border-b border-[#2c537e]/45 bg-[#041024]/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'seeds', label: 'Seed Catalogue (20)' },
              {
                id: 'harvest',
                label: `Harvest Stand (${harvestableInventory.length})`,
              },
              { id: 'supplies', label: 'Tools, Pots & Fertilizers' },
            ] as const
          ).map((tab) => {
            const active = farmTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`farm-subtab-${tab.id}`}
                onClick={() => {
                  onUiClick();
                  setFarmTab(tab.id);
                }}
                className={`min-h-[36px] px-3 py-1 rounded-[8px] border text-[11px] font-pixel cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-500/22 border-emerald-400 text-emerald-100'
                    : 'bg-[#061128]/75 border-[#36628f]/45 text-[#96b7d8] hover:text-[#f0f9ff]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono-num text-emerald-300 font-bold">
            Crop Mastery Lv.{cropMasteryLevel}
          </span>
          {totalCropSellValue > 0 && (
            <button
              type="button"
              data-testid="farm-sell-all-crops"
              onClick={() => onVendorAction({ action: 'sell_all_crops' })}
              className="hub-press-btn min-h-[36px] px-3 py-1 rounded-[8px] border border-emerald-400/75 bg-emerald-600 hover:bg-emerald-500 text-white font-pixel text-[10px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Tractor className="w-3.5 h-3.5" />
              <span>Sell All (+{formatHudNumber(totalCropSellValue)} DB)</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
        <div className="max-w-5xl mx-auto">
          {farmTab === 'seeds' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredCrops.map((crop) => {
                const reqLv = getCropMasteryRequiredLevel(crop.seedId);
                const unlocked = cropMasteryLevel >= reqLv;
                const ownedSeeds = qtyByItemId.get(crop.seedId) ?? 0;
                const seedDef = getItemDef(crop.seedId);

                return (
                  <div
                    key={crop.seedId}
                    data-testid={`farm-seed-row-${crop.tier}`}
                    className={`rounded-[12px] border p-3 flex flex-col gap-2.5 ${
                      unlocked
                        ? 'border-[#36628f]/50 bg-[#071631]/90'
                        : 'border-[#36628f]/25 bg-[#050f23]/75 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-[9px] border border-[#36628f]/55 bg-[#040d1f] flex items-center justify-center shrink-0 relative">
                          <img
                            src={getItemIconUrl(crop.seedId)}
                            alt={seedDef?.name ?? crop.name}
                            className="w-8 h-8 pixelated"
                            referrerPolicy="no-referrer"
                          />
                          <img
                            src={getItemIconUrl(crop.cropItemId)}
                            alt={crop.name}
                            className="w-4 h-4 pixelated absolute -bottom-1 -right-1 rounded bg-[#040d1f] border border-[#36628f]/60"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[#f0f9ff]">
                              T{crop.tier} · {crop.name} Seeds
                            </span>
                            {!unlocked && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-[9px] font-mono-num text-amber-200">
                                Mastery Lv.{reqLv}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono-num text-[#96b7d8] mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                            <span>Grow {formatGrowthTimeShort(crop.growthTimeSec)}</span>
                            <span>
                              Yield {crop.minYield}–{crop.maxYield}×
                            </span>
                            <span className="text-emerald-300">
                              Sells {formatHudNumber(crop.sellAlterbits)} DB ea
                            </span>
                          </div>
                        </div>
                      </div>

                      {ownedSeeds > 0 && (
                        <span className="px-2 py-0.5 rounded-[6px] bg-[#040d1f]/80 border border-[#36628f]/45 font-mono-num text-[10px] text-[#cbe4fa] shrink-0">
                          In Bag: {ownedSeeds}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#2c537e]/35">
                      <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#7dd3fc]">
                        <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatHudNumber(crop.seedAlterbitPrice)} DB / seed</span>
                      </span>

                      <div className="flex items-center gap-1">
                        {([1, 5, 10] as const).map((qty) => {
                          const total = crop.seedAlterbitPrice * qty;
                          const canBuy = unlocked && alterbits >= total;
                          return (
                            <button
                              key={qty}
                              type="button"
                              data-testid={`farm-buy-seed-${crop.tier}-x${qty}`}
                              disabled={!canBuy}
                              onClick={() =>
                                onVendorAction({
                                  action: 'buy_seed',
                                  itemId: crop.seedId,
                                  qty,
                                })
                              }
                              className="hub-press-btn min-h-[32px] px-2 py-1 rounded-[7px] border border-emerald-400/60 bg-emerald-700/80 hover:bg-emerald-600 disabled:opacity-35 disabled:pointer-events-none text-white font-mono-num text-[10px] font-bold cursor-pointer"
                            >
                              ×{qty}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {farmTab === 'harvest' && (
            <div className="flex flex-col gap-3">
              {harvestableInventory.length === 0 ? (
                <div className="rounded-[12px] border border-[#36628f]/45 bg-[#061128]/90 p-6 text-center">
                  <Sprout className="w-8 h-8 text-emerald-300/70 mx-auto mb-2" />
                  <div className="font-pixel text-xs text-[#f0f9ff]">No Harvested Crops in Bag</div>
                  <p className="text-xs text-[#96b7d8] mt-1">
                    Plant seeds on plowed soil in your Homeworld, harvest mature crops, and bring them
                    here to cash out for Digibits.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {harvestableInventory.map(({ slot, spec, unitPrice, stackValue }) => (
                    <div
                      key={slot.itemId}
                      data-testid={`farm-sell-row-${slot.itemId}`}
                      className="rounded-[12px] border border-emerald-400/40 bg-[#071631]/90 p-3 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-[9px] border border-emerald-400/45 bg-[#040d1f] flex items-center justify-center shrink-0">
                          <img
                            src={getItemIconUrl(slot.itemId)}
                            alt={spec.name}
                            className="w-8 h-8 pixelated"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#f0f9ff] truncate">
                            {spec.name} <span className="font-mono-num text-[#7dd3fc]">×{slot.qty}</span>
                          </div>
                          <div className="text-[10px] font-mono-num text-emerald-300 mt-0.5">
                            {formatHudNumber(unitPrice)} DB each · Stack: {formatHudNumber(stackValue)} DB
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onVendorAction({ action: 'sell_crop', itemId: slot.itemId, qty: 1 })
                          }
                          className="hub-press-btn min-h-[32px] px-2.5 py-1 rounded-[7px] border border-emerald-400/55 bg-[#08203f] hover:bg-emerald-700 text-emerald-100 font-mono-num text-[10px] font-bold cursor-pointer"
                        >
                          Sell 1
                        </button>
                        <button
                          type="button"
                          data-testid={`farm-sell-stack-${slot.itemId}`}
                          onClick={() =>
                            onVendorAction({ action: 'sell_crop', itemId: slot.itemId, qty: slot.qty })
                          }
                          className="hub-press-btn min-h-[32px] px-2.5 py-1 rounded-[7px] border border-emerald-400/75 bg-emerald-600 hover:bg-emerald-500 text-white font-mono-num text-[10px] font-bold cursor-pointer"
                        >
                          Sell All
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {farmTab === 'supplies' && (
            <div className="flex flex-col gap-3">
              {/* Farming Hoe Card */}
              <div className="rounded-[12px] border border-[#36628f]/50 bg-[#071631]/90 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-[9px] border border-[#36628f]/55 bg-[#040d1f] flex items-center justify-center shrink-0">
                    <img
                      src={getItemIconUrl(ITEM_IDS.FARMING_HOE)}
                      alt="Farming Hoe"
                      className="w-8 h-8 pixelated"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#f0f9ff]">Default Farming Hoe</div>
                    <p className="text-[11px] text-[#96b7d8] mt-0.5">
                      Plows Homeworld soil for planting seeds. Reclaim free if lost, or buy a spare.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!hasHoe && (
                    <button
                      type="button"
                      data-testid="farm-reclaim-hoe"
                      onClick={() => onVendorAction({ action: 'reclaim_hoe' })}
                      className="hub-press-btn min-h-[34px] px-3 py-1 rounded-[8px] border border-emerald-400/75 bg-emerald-600 hover:bg-emerald-500 text-white font-pixel text-[10px] cursor-pointer"
                    >
                      Reclaim Free
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="farm-buy-hoe"
                    disabled={alterbits < 50}
                    onClick={() => onVendorAction({ action: 'buy_hoe' })}
                    className="hub-press-btn min-h-[34px] px-3 py-1 rounded-[8px] border border-[#38bdf8]/70 bg-[#082546] hover:bg-[#0e3968] disabled:opacity-40 text-[#e0f2fe] font-mono-num text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Buy Spare · 50 DB</span>
                  </button>
                </div>
              </div>

              {/* Fertilizers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {FERTILIZER_SPECS.map((fert) => {
                  const owned = qtyByItemId.get(fert.id) ?? 0;
                  return (
                    <div
                      key={fert.id}
                      data-testid={`farm-fertilizer-${fert.id}`}
                      className="rounded-[12px] border border-[#36628f]/50 bg-[#071631]/90 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-11 h-11 rounded-[9px] border border-[#36628f]/55 bg-[#040d1f] flex items-center justify-center shrink-0">
                            <img
                              src={getItemIconUrl(fert.id)}
                              alt={fert.name}
                              className="w-8 h-8 pixelated"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f0f9ff]">{fert.name}</div>
                            <p className="text-[11px] text-[#96b7d8] mt-0.5 leading-snug">
                              {fert.description}
                            </p>
                          </div>
                        </div>
                        {owned > 0 && (
                          <span className="px-2 py-0.5 rounded-[6px] bg-[#040d1f]/80 border border-[#36628f]/45 font-mono-num text-[10px] text-[#cbe4fa] shrink-0">
                            In Bag: {owned}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#2c537e]/35">
                        <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#7dd3fc]">
                          <DigiBitsIcon className="w-3.5 h-3.5" />
                          <span>{fert.cropAlterbitPrice} DB each</span>
                        </span>
                        <div className="flex items-center gap-1">
                          {([1, 5, 10] as const).map((qty) => {
                            const total = fert.cropAlterbitPrice * qty;
                            return (
                              <button
                                key={qty}
                                type="button"
                                data-testid={`farm-buy-fert-${fert.id}-x${qty}`}
                                disabled={alterbits < total}
                                onClick={() =>
                                  onVendorAction({
                                    action: 'buy_fertilizer',
                                    itemId: fert.id,
                                    qty,
                                  })
                                }
                                className="hub-press-btn min-h-[32px] px-2 py-1 rounded-[7px] border border-emerald-400/60 bg-emerald-700/80 hover:bg-emerald-600 disabled:opacity-35 disabled:pointer-events-none text-white font-mono-num text-[10px] font-bold cursor-pointer"
                              >
                                ×{qty}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gem Seed Pots */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {farmListings.map((listing) => (
                  <StoreListingCard
                    key={listing.id}
                    listing={listing}
                    gems={gems}
                    onBuy={onBuyGemStore}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderWorldUtilities = () => (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="px-3 sm:px-5 pt-2.5 pb-2 border-b border-[#2c537e]/45 bg-[#041024]/70 flex flex-wrap items-center gap-1.5 shrink-0">
        {(
          [
            { id: 'all', label: 'All Utilities' },
            { id: 'engines', label: 'Matteragen & ATM' },
            { id: 'scenery', label: 'Modulator & Orbs' },
            { id: 'building', label: 'Architect Packs' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              onUiClick();
              setUtilTab(tab.id);
            }}
            className={`min-h-[34px] px-3 py-1 rounded-[8px] border text-[11px] font-pixel cursor-pointer ${
              utilTab === tab.id
                ? 'bg-[#0ea5e9]/22 border-[#38bdf8] text-[#f0f9ff]'
                : 'bg-[#061128]/75 border-[#36628f]/45 text-[#96b7d8] hover:text-[#f0f9ff]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredWorldUtilities.map((listing) => (
            <StoreListingCard
              key={listing.id}
              listing={listing}
              gems={gems}
              onBuy={onBuyGemStore}
            />
          ))}
        </div>
      </div>
    </div>
  );

  const renderEquipmentSmithy = () => {
    const canUpgradeBag = gems >= 250 && maxInventorySlots < 60;
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="px-3 sm:px-5 pt-2.5 pb-2 border-b border-[#2c537e]/45 bg-[#041024]/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: 'All Gear' },
                { id: 'sets', label: 'Armor & Suits' },
                { id: 'wings', label: 'Flight Wings' },
                { id: 'auras_swords', label: 'Swords & Auras' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onUiClick();
                  setSmithyTab(tab.id);
                }}
                className={`min-h-[34px] px-3 py-1 rounded-[8px] border text-[11px] font-pixel cursor-pointer ${
                  smithyTab === tab.id
                    ? 'bg-amber-500/22 border-amber-400 text-amber-100'
                    : 'bg-[#061128]/75 border-[#36628f]/45 text-[#96b7d8] hover:text-[#f0f9ff]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="smithy-upgrade-backpack"
            disabled={!canUpgradeBag}
            onClick={onUpgradeInventorySlots}
            className="hub-press-btn min-h-[34px] px-3 py-1 rounded-[8px] border border-amber-400/70 bg-amber-600/80 hover:bg-amber-500 disabled:opacity-40 text-white font-mono-num text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Backpack className="w-3.5 h-3.5" />
            <span>
              {maxInventorySlots >= 60
                ? `Backpack Max (${maxInventorySlots})`
                : `+4 Bag Slots (${usedBackpackSlots}/${maxInventorySlots}) · 250 Gems`}
            </span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredSmithy.map((listing) => (
              <StoreListingCard
                key={listing.id}
                listing={listing}
                gems={gems}
                onBuy={onBuyGemStore}
              />
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderAdventureTradesman = () => {
    const visible = normalizedQuery
      ? adventureListings.filter(
          (l) =>
            l.name.toLowerCase().includes(normalizedQuery) ||
            l.description.toLowerCase().includes(normalizedQuery)
        )
      : adventureListings;

    const upcomingExpeditions = [
      {
        title: 'Relic Blueprint Vaults',
        desc: 'Rare blueprint schematics for modular Homeworld monuments and kinetic machines.',
        tag: 'Future Expedition',
      },
      {
        title: 'Drone & Pet Companions',
        desc: 'Autonomous floating collectors and garden scouts unlocked across off-world expeditions.',
        tag: 'Future Expedition',
      },
      {
        title: 'Seasonal Tome Challenges',
        desc: 'Timed artifact hunts trading expedition trophies for limited atmosphere shaders.',
        tag: 'Future Expedition',
      },
    ];

    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
        <div className="max-w-5xl mx-auto flex flex-col gap-4">
          <section className="rounded-[12px] border border-violet-400/40 bg-violet-950/25 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-pixel uppercase text-violet-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Specialty Caches</span>
              </div>
              <p className="text-xs text-[#c5d7ec] mt-0.5">
                Acquire off-world Sci-Fi station caches and bundled Shifter Orb atmosphere collections.
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visible.map((listing) => (
              <StoreListingCard
                key={listing.id}
                listing={listing}
                gems={gems}
                onBuy={onBuyGemStore}
              />
            ))}
          </div>

          {/* Structured Future Additions Shelf */}
          <section className="rounded-[12px] border border-[#36628f]/45 bg-[#051026]/85 p-3.5">
            <div className="flex items-center gap-2 mb-2.5">
              <Package className="w-4 h-4 text-violet-300" />
              <h3 className="font-pixel text-xs text-[#f0f9ff]">Upcoming Expedition Catalogue</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {upcomingExpeditions.map((exp) => (
                <div
                  key={exp.title}
                  className="rounded-[10px] border border-[#36628f]/35 bg-[#071631]/70 p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-[#e2eefb]">{exp.title}</div>
                    <p className="text-[11px] text-[#8baad0] mt-1 leading-snug">{exp.desc}</p>
                  </div>
                  <span className="self-start px-2 py-0.5 rounded-[5px] bg-violet-500/15 border border-violet-400/35 text-[9px] font-pixel uppercase text-violet-200">
                    {exp.tag}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  };

  if (selectedStore === 'directory') {
    return (
      <div data-testid="hub-marketplace-page" className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {renderStoreDirectory()}
      </div>
    );
  }

  const activeMeta = MARKETPLACE_STORES.find((s) => s.id === selectedStore)!;

  return (
    <div data-testid="hub-marketplace-page" className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Storefront Header & Quick Switcher */}
      <div
        className={`shrink-0 ${compactLandscape ? 'px-3 py-2' : 'px-3 sm:px-5 py-2.5'} border-b border-[#2c537e]/60 bg-[#051229]/90 flex flex-col gap-2`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="marketplace-back-directory"
              onClick={() => openStore('directory')}
              className="hub-press-btn min-h-[36px] px-2.5 py-1 rounded-[8px] border border-[#36628f]/60 bg-[#081a36] hover:border-[#38bdf8] text-xs text-[#e0f2fe] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">All Stores</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-pixel text-xs sm:text-sm text-[#f0f9ff] truncate">
                {activeMeta.title}
              </h1>
              {!compactLandscape && (
                <p className="text-[11px] text-[#8fb2d4] truncate">{activeMeta.subtitle}</p>
              )}
            </div>
          </div>

          <label className="relative w-full sm:w-56 shrink-0">
            <Search className="w-3.5 h-3.5 text-[#7dd3fc] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeMeta.shortTitle}...`}
              className="w-full min-h-[34px] pl-8 pr-2.5 rounded-[8px] border border-[#36628f]/60 bg-[#040d1f]/90 text-xs text-[#ecf6ff] placeholder-[#6c8fb4] focus:outline-none focus:border-[#38bdf8]"
            />
          </label>
        </div>

        {/* Storefront Switcher Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {MARKETPLACE_STORES.map((store) => {
            const Icon = STORE_ICONS[store.id];
            const isCurrent = store.id === selectedStore;
            return (
              <button
                key={store.id}
                type="button"
                data-testid={`marketplace-tab-${store.id}`}
                onClick={() => openStore(store.id)}
                className={`hub-press-btn min-h-[34px] px-2.5 py-1 rounded-[8px] border inline-flex items-center gap-1.5 text-[11px] font-pixel whitespace-nowrap cursor-pointer shrink-0 ${
                  isCurrent
                    ? 'bg-[#0ea5e9]/22 border-[#38bdf8] text-[#f0f9ff]'
                    : 'bg-[#061128]/75 border-[#36628f]/45 text-[#96b7d8] hover:text-[#ecf6ff]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{compactWidth ? store.shortTitle : store.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedStore === 'farmers_market' && renderFarmersMarket()}
      {selectedStore === 'world_utilities' && renderWorldUtilities()}
      {selectedStore === 'equipment_smithy' && renderEquipmentSmithy()}
      {selectedStore === 'adventure_tradesman' && renderAdventureTradesman()}
    </div>
  );
};
