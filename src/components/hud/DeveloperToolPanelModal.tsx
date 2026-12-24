import React, { useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Coins,
  Maximize2,
  Paintbrush,
  Search,
  Shield,
  Sparkles,
  Sprout,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  CATALOG,
  ITEM_IDS,
  RETIRED_ITEM_IDS,
  isCropSeed,
  type ItemDefinition,
} from '../../game/catalog.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { FrameMetrics } from '../../game/motionSmoothing.ts';
import type { ClientMessage } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import { isMatteragenItemId } from '../../game/homeworld.ts';
import { isWardrobeItem } from '../../game/rules.ts';
import type { WorldState } from '../../game/worldGen.ts';
import { WindowCloseButton } from '../WindowCloseButton.tsx';
import { PixelCornerRivets } from '../ui/PixelUiTextures.tsx';

export type AdminActionPayload = Omit<Extract<ClientMessage, { type: 'admin_action' }>, 'type'>;

export interface DeveloperToolPanelModalProps {
  open: boolean;
  inWorld: boolean;
  gems: number;
  alterbits: number;
  pixobytes: number;
  level: number;
  cropMasteryLevel: number;
  farmablockMasteryLevel: number;
  maxInventorySlots: number;
  world: WorldState | null;
  adminWorldEdit: boolean;
  showFpsHz: boolean;
  frameMetrics?: FrameMetrics | null;
  onClose: () => void;
  onAdminAction: (payload: AdminActionPayload) => void;
  onToggleAdminWorldEdit: (enabled: boolean) => void;
  onToggleShowFpsHz: () => void;
  onRespawn?: () => void;
}

type DevTabId = 'power' | 'spawner' | 'motion';
type SpawnerFilterId = 'all' | 'wearable' | 'tool' | 'seed' | 'facility' | 'block' | 'consumable';

const SPAWNER_FILTERS: ReadonlyArray<{ id: SpawnerFilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'wearable', label: 'Wearables' },
  { id: 'tool', label: 'Tools' },
  { id: 'seed', label: 'Seeds' },
  { id: 'facility', label: 'Facilities' },
  { id: 'block', label: 'Blocks' },
  { id: 'consumable', label: 'Consumables' },
];

function classifySpawnerItem(def: ItemDefinition): SpawnerFilterId {
  if (def.category === 'wearable') return 'wearable';
  if (def.category === 'tool') return 'tool';
  if (def.category === 'seed' || isCropSeed(def.id)) return 'seed';
  if (
    isMatteragenItemId(def.id) ||
    def.id === ITEM_IDS.ATM_MACHINE ||
    def.id === ITEM_IDS.VAULTBOX ||
    def.id === ITEM_IDS.WORLD_CORE ||
    def.id === ITEM_IDS.VENDING_MACHINE
  ) {
    return 'facility';
  }
  if (def.category === 'consumable') return 'consumable';
  return 'block';
}

export const DeveloperToolPanelModal: React.FC<DeveloperToolPanelModalProps> = ({
  open,
  inWorld,
  gems,
  alterbits,
  pixobytes,
  level,
  cropMasteryLevel,
  farmablockMasteryLevel,
  maxInventorySlots,
  world,
  adminWorldEdit,
  showFpsHz,
  frameMetrics,
  onClose,
  onAdminAction,
  onToggleAdminWorldEdit,
  onToggleShowFpsHz,
  onRespawn,
}) => {
  const [activeTab, setActiveTab] = useState<DevTabId>('power');
  const [searchQuery, setSearchQuery] = useState('');
  const [spawnerFilter, setSpawnerFilter] = useState<SpawnerFilterId>('all');

  const catalogItems = useMemo(() => {
    return Object.values(CATALOG)
      .filter(
        (def) =>
          def &&
          def.id !== ITEM_IDS.AIR &&
          def.id !== ITEM_IDS.FIST &&
          def.id !== ITEM_IDS.WRENCH &&
          !RETIRED_ITEM_IDS.has(def.id)
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogItems.filter((def) => {
      if (spawnerFilter !== 'all' && classifySpawnerItem(def) !== spawnerFilter) {
        return false;
      }
      if (!q) return true;
      return def.name.toLowerCase().includes(q) || String(def.id) === q;
    });
  }, [catalogItems, searchQuery, spawnerFilter]);

  if (!open) return null;

  return (
    <div
      data-testid="developer-tool-panel-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#020713]/78 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="alteria-window alteria-trim-admin relative w-full max-w-[780px] max-h-[88dvh] flex flex-col overflow-hidden text-[#ecf6ff]">
        <PixelCornerRivets accent="gold" />
        {/* Header */}
        <div className="alteria-window-header alteria-header-weave--gold shrink-0 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[8px] border border-[#f5b942]/75 bg-[#2c1a06] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(254,240,138,0.28)]">
              <Shield className="w-4 h-4 text-[#fde047]" />
            </span>
            <div className="min-w-0">
              <h2 className="font-pixel text-xs sm:text-sm text-[#fef08a] truncate">
                Developer Tool Panel
              </h2>
              <p className="text-[10.5px] text-[#a5c0dc] truncate">
                Admin Power Tools · {inWorld ? `World: ${world?.name ?? 'Active'}` : 'Main Menu'}
              </p>
            </div>
          </div>

          <WindowCloseButton
            size="sm"
            testId="dev-panel-close-btn"
            ariaLabel="Close Developer Tool Panel"
            onClick={onClose}
          />
        </div>

        {/* Tab Bar */}
        <div className="shrink-0 px-4 py-2 border-b border-[#f5b942]/25 bg-[#070f20] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'power', label: 'Admin Power Tools', icon: Zap },
              { id: 'spawner', label: 'Item Spawner', icon: Box },
              { id: 'motion', label: 'FPS & Hz Telemetry', icon: Activity },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`dev-tab-${id}`}
                onClick={() => setActiveTab(id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-[8px] border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'alteria-slot-active-gold text-[#fef08a]'
                    : 'alteria-subcard-textured text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#f5b942]/65'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-3.5">
          {activeTab === 'power' && (
            <>
              {/* Live Account Snapshot */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-num">
                <div className="alteria-subcard-textured px-3 py-2">
                  <div className="text-[10px] uppercase text-[#96b7d8] font-sans font-semibold">Gems</div>
                  <div className="text-sm font-bold text-[#fca5a5]">{formatHudNumber(gems)}</div>
                </div>
                <div className="alteria-subcard-textured px-3 py-2">
                  <div className="text-[10px] uppercase text-[#96b7d8] font-sans font-semibold">Digibits</div>
                  <div className="text-sm font-bold text-[#7dd3fc]">{formatHudNumber(alterbits)}</div>
                </div>
                <div className="alteria-subcard-textured px-3 py-2">
                  <div className="text-[10px] uppercase text-[#96b7d8] font-sans font-semibold">Pixobytes</div>
                  <div className="text-sm font-bold text-[#c4b5fd]">{formatHudNumber(pixobytes)}</div>
                </div>
                <div className="alteria-subcard-textured px-3 py-2">
                  <div className="text-[10px] uppercase text-[#96b7d8] font-sans font-semibold">Core Tokens</div>
                  <div className="text-sm font-bold text-[#fde68a]">
                    {formatHudNumber(world?.coreTokens ?? 0)}
                  </div>
                </div>
              </div>

              {/* Currency & Progression Grants */}
              <section className="alteria-card-textured alteria-card-textured--gold p-3 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#fef08a]">
                  <Coins className="w-4 h-4 text-[#f5b942]" />
                  <span>Economy &amp; Progression Grants</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    data-testid="dev-grant-gems-btn"
                    onClick={() =>
                      onAdminAction({ action: 'modify_player_values', valueMode: 'add', gems: 10000 })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#f87171]/60 bg-[#2b0f17] hover:bg-[#3f1622] text-xs font-bold text-[#fecaca] cursor-pointer transition-colors"
                  >
                    +10,000 Gems
                  </button>
                  <button
                    type="button"
                    data-testid="dev-grant-digibits-btn"
                    onClick={() =>
                      onAdminAction({
                        action: 'modify_player_values',
                        valueMode: 'add',
                        alterbits: 10000,
                      })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#38bdf8]/60 bg-[#0a233d] hover:bg-[#0e3256] text-xs font-bold text-[#bae6fd] cursor-pointer transition-colors"
                  >
                    +10,000 Digibits
                  </button>
                  <button
                    type="button"
                    data-testid="dev-grant-pixobytes-btn"
                    onClick={() =>
                      onAdminAction({
                        action: 'modify_player_values',
                        valueMode: 'add',
                        pixobytes: 1000,
                      })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#c084fc]/60 bg-[#22123b] hover:bg-[#311a54] text-xs font-bold text-[#e9d5ff] cursor-pointer transition-colors"
                  >
                    +1,000 Pixobytes
                  </button>
                  <button
                    type="button"
                    data-testid="dev-grant-tokens-btn"
                    onClick={() =>
                      onAdminAction({
                        action: 'modify_player_values',
                        valueMode: 'add',
                        coreTokens: 25,
                      })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#f5b942]/60 bg-[#2d1e07] hover:bg-[#422c0a] text-xs font-bold text-[#fde68a] cursor-pointer transition-colors"
                  >
                    +25 Core Tokens
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    data-testid="dev-level-up-btn"
                    onClick={() =>
                      onAdminAction({ action: 'modify_player_values', valueMode: 'add', level: 5 })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#36628f]/70 bg-[#0b1f3a] hover:border-[#38bdf8] text-xs font-bold text-[#e2eefb] cursor-pointer transition-colors"
                  >
                    +5 Player Lv (Lv.{level})
                  </button>
                  <button
                    type="button"
                    data-testid="dev-crop-mastery-btn"
                    onClick={() =>
                      onAdminAction({
                        action: 'modify_player_values',
                        valueMode: 'add',
                        cropMasteryLevel: 5,
                      })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#34d399]/60 bg-[#072920] hover:bg-[#0b3d2f] text-xs font-bold text-[#a7f3d0] cursor-pointer transition-colors"
                  >
                    +5 Crop Mastery (Lv.{cropMasteryLevel})
                  </button>
                  <button
                    type="button"
                    data-testid="dev-farm-mastery-btn"
                    onClick={() =>
                      onAdminAction({
                        action: 'modify_player_values',
                        valueMode: 'add',
                        farmablockMasteryLevel: 5,
                      })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#38bdf8]/60 bg-[#08223d] hover:bg-[#0c3158] text-xs font-bold text-[#bae6fd] cursor-pointer transition-colors"
                  >
                    +5 Block Mastery (Lv.{farmablockMasteryLevel})
                  </button>
                  <button
                    type="button"
                    data-testid="dev-max-backpack-btn"
                    onClick={() => onAdminAction({ action: 'unlock_max_backpack' })}
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#f5b942]/60 bg-[#2b1b07] hover:bg-[#3f270b] text-xs font-bold text-[#fde68a] cursor-pointer transition-colors"
                  >
                    Max Backpack ({maxInventorySlots}/50)
                  </button>
                </div>
              </section>

              {/* World & Admin Power Operations */}
              <section className="alteria-card-textured p-3 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#bae6fd]">
                  <Sparkles className="w-4 h-4 text-[#38bdf8]" />
                  <span>World &amp; Builder Admin Powers</span>
                </div>

                {/* SysEdit Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={adminWorldEdit}
                  data-testid="dev-toggle-sysedit-btn"
                  onClick={() => onToggleAdminWorldEdit(!adminWorldEdit)}
                  className={`w-full min-h-[46px] px-3 py-2 rounded-[9px] border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                    adminWorldEdit
                      ? 'alteria-slot-equipped text-[#ecfdf5]'
                      : 'alteria-subcard-textured text-[#cbd5e1] hover:border-[#38bdf8]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Paintbrush className="w-4 h-4 shrink-0 text-[#6ee7b7]" />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold">
                        SysEdit / God-Build Mode
                      </span>
                      <span className="block text-[10.5px] text-[#96b7d8]">
                        1-hit break, unlimited reach, free tile placement, edit protected zones
                      </span>
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] font-bold uppercase shrink-0">
                    {adminWorldEdit ? 'ACTIVE' : 'OFF'}
                  </span>
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="dev-grow-crops-btn"
                    onClick={() => onAdminAction({ action: 'grow_all_trees' })}
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#34d399]/60 bg-[#072920] hover:bg-[#0b3d2f] text-xs font-bold text-[#a7f3d0] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Sprout className="w-3.5 h-3.5 shrink-0" />
                    <span>Instant Grow Crops</span>
                  </button>
                  <button
                    type="button"
                    data-testid="dev-charge-providers-btn"
                    onClick={() => onAdminAction({ action: 'charge_all_providers' })}
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#38bdf8]/60 bg-[#08223d] hover:bg-[#0c3158] text-xs font-bold text-[#bae6fd] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>Charge All Providers</span>
                  </button>
                  <button
                    type="button"
                    data-testid="dev-upgrade-world-size-btn"
                    onClick={() =>
                      onAdminAction({ action: 'grant_world_upgrade', upgradeKind: 'size' })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#f5b942]/60 bg-[#2b1b07] hover:bg-[#3f270b] text-xs font-bold text-[#fde68a] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                    <span>+1 Size Tier (T{world?.sizeTier ?? 1})</span>
                  </button>
                  <button
                    type="button"
                    data-testid="dev-upgrade-world-level-btn"
                    onClick={() =>
                      onAdminAction({ action: 'grant_world_upgrade', upgradeKind: 'world_level' })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#36628f]/70 bg-[#0b1f3a] hover:border-[#38bdf8] text-xs font-bold text-[#e2eefb] cursor-pointer transition-colors"
                  >
                    +1 World Lv (Lv.{world?.worldLevel ?? 1})
                  </button>
                  <button
                    type="button"
                    data-testid="dev-upgrade-fertility-btn"
                    onClick={() =>
                      onAdminAction({ action: 'grant_world_upgrade', upgradeKind: 'fertility' })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#36628f]/70 bg-[#0b1f3a] hover:border-[#34d399] text-xs font-bold text-[#e2eefb] cursor-pointer transition-colors"
                  >
                    +1 Fertility (Lv.{world?.fertilityLevel ?? 1})
                  </button>
                  <button
                    type="button"
                    data-testid="dev-upgrade-power-btn"
                    onClick={() =>
                      onAdminAction({ action: 'grant_world_upgrade', upgradeKind: 'power' })
                    }
                    className="min-h-[40px] px-2.5 py-2 rounded-[8px] border border-[#36628f]/70 bg-[#0b1f3a] hover:border-[#f5b942] text-xs font-bold text-[#e2eefb] cursor-pointer transition-colors"
                  >
                    +1 Power Cap (Lv.{world?.powerCapacityLevel ?? 1})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#1e3d63]/60">
                  {inWorld && onRespawn && (
                    <button
                      type="button"
                      onClick={() => {
                        onRespawn();
                        onClose();
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-[8px] border border-[#38bdf8]/60 bg-[#0a233d] hover:bg-[#0e3256] text-xs font-bold text-[#bae6fd] cursor-pointer"
                    >
                      Teleport to Spawn Portal
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="dev-clear-backpack-btn"
                    onClick={() =>
                      onAdminAction({ action: 'clear_inventory', inventoryLayer: 'backpack' })
                    }
                    className="min-h-[40px] px-3 py-1.5 rounded-[8px] border border-[#f87171]/60 bg-[#2b0f17] hover:bg-[#3f1622] text-xs font-bold text-[#fecaca] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Backpack</span>
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'spawner' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#7ea6cc] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="dev-spawner-search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search item name or ID..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-[8px] border border-[#36628f]/75 bg-[#050e1e] text-xs text-[#ecf6ff] placeholder:text-[#6f93b8] focus:outline-none focus:border-[#f5b942]"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {SPAWNER_FILTERS.map((f) => {
                    const active = spawnerFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        data-testid={`dev-spawner-filter-${f.id}`}
                        onClick={() => setSpawnerFilter(f.id)}
                        className={`min-h-[40px] px-2.5 py-1 rounded-[8px] border text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                          active
                            ? 'alteria-slot-active-gold text-[#fef08a]'
                            : 'alteria-subcard-textured text-[#96b7d8] hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="text-[11px] text-[#8db2d6] font-mono-num">
                Showing {Math.min(filteredItems.length, 80)} of {filteredItems.length} items
              </div>

              <div className="flex flex-col gap-1.5">
                {filteredItems.slice(0, 80).map((def) => {
                  const equippable = isWardrobeItem(def.id);
                  return (
                    <div
                      key={def.id}
                      data-testid={`dev-spawn-row-${def.id}`}
                      className="alteria-subcard-textured px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="pixel-slot w-9 h-9 flex items-center justify-center shrink-0">
                          <img
                            src={getItemIconUrl(def.id)}
                            alt={def.name}
                            className="w-6 h-6 pixelated object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#ecf6ff] truncate">
                            {def.name}
                          </div>
                          <div className="text-[10px] text-[#8db2d6] font-mono-num">
                            #{def.id} · {def.category}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid={`dev-spawn-1-${def.id}`}
                          onClick={() =>
                            onAdminAction({ action: 'grant_item', itemId: def.id, qty: 1 })
                          }
                          className="min-h-[36px] min-w-[40px] px-2 rounded-[7px] border border-[#38bdf8]/60 bg-[#0a2442] hover:bg-[#0e345e] text-[11px] font-mono-num font-bold text-[#bae6fd] cursor-pointer"
                        >
                          +1
                        </button>
                        {!equippable && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onAdminAction({ action: 'grant_item', itemId: def.id, qty: 10 })
                              }
                              className="min-h-[36px] min-w-[42px] px-2 rounded-[7px] border border-[#36628f]/70 bg-[#0b1f3a] hover:border-[#38bdf8] text-[11px] font-mono-num font-bold text-[#dceeff] cursor-pointer"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onAdminAction({ action: 'grant_item', itemId: def.id, qty: 99 })
                              }
                              className="min-h-[36px] min-w-[42px] px-2 rounded-[7px] border border-[#36628f]/70 bg-[#0b1f3a] hover:border-[#f5b942] text-[11px] font-mono-num font-bold text-[#fde68a] cursor-pointer"
                            >
                              +99
                            </button>
                          </>
                        )}
                        {equippable && (
                          <button
                            type="button"
                            data-testid={`dev-spawn-equip-${def.id}`}
                            onClick={() =>
                              onAdminAction({
                                action: 'grant_item',
                                itemId: def.id,
                                qty: 1,
                                equipAfterGrant: true,
                              })
                            }
                            className="min-h-[36px] px-2.5 rounded-[7px] border border-[#f5b942]/70 bg-[#2f1e07] hover:bg-[#462c0a] text-[11px] font-bold text-[#fef08a] cursor-pointer whitespace-nowrap"
                          >
                            Spawn &amp; Equip
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'motion' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-2 font-mono-num">
                <div className="alteria-subcard-textured px-3 py-2.5">
                  <div className="text-[10px] uppercase text-[#96b7d8] font-sans font-semibold">Live FPS</div>
                  <div className="text-lg font-bold text-[#6ee7b7]">
                    {frameMetrics ? frameMetrics.fps : '—'}
                  </div>
                </div>
                <div className="alteria-subcard-textured px-3 py-2.5">
                  <div className="text-[10px] uppercase text-[#96b7d8] font-sans font-semibold">Display Rate</div>
                  <div className="text-lg font-bold text-[#7dd3fc]">
                    {frameMetrics ? `${frameMetrics.displayHz}Hz` : '—'}
                  </div>
                </div>
                <div className="alteria-subcard-textured px-3 py-2.5">
                  <div className="text-[10px] uppercase text-[#96b7d8] font-sans font-semibold">Frame Time</div>
                  <div className="text-lg font-bold text-[#fde68a]">
                    {frameMetrics ? `${frameMetrics.frameTimeMs.toFixed(1)} ms` : '—'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={showFpsHz}
                data-testid="dev-toggle-fps-hz-btn"
                onClick={onToggleShowFpsHz}
                className={`w-full min-h-[46px] px-3 py-2 rounded-[9px] border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                  showFpsHz
                    ? 'alteria-slot-active-cyan text-[#f0f9ff]'
                    : 'alteria-subcard-textured text-[#cbd5e1]'
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-xs font-bold">In-Game FPS &amp; Hz Display</span>
                  <span className="block text-[10.5px] text-[#96b7d8]">
                    Show live frame rate and detected panel refresh rate in the top-right HUD
                  </span>
                </span>
                <span className="font-mono-num text-[11px] font-bold uppercase shrink-0">
                  {showFpsHz ? 'ON' : 'OFF'}
                </span>
              </button>

              <div className="alteria-subcard-textured p-3 text-[11px] text-[#a5c0dc] leading-relaxed">
                Engine pacing runs unlocked on native <span className="font-mono-num text-[#ecf6ff]">requestAnimationFrame</span> with
                120Hz fixed-timestep physics, sub-frame render interpolation, damped spring landing recovery, and exponential camera look-ahead.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
