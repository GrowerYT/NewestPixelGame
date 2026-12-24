import React, { useMemo, useState } from 'react';
import { Globe, Shield, Store, User } from 'lucide-react';
import { ACHIEVEMENTS, type PlayerStatKey } from '../game/catalog.ts';
import { soundEngine } from '../game/audio.ts';
import { DEFAULT_GAME_CONFIG, type GameConfig } from '../game/config.ts';
import type { InventorySlot, UserRole } from '../game/network.ts';
import type { BackupPreviewSummary } from '../game/offline/localVirtualServer.ts';
import { useViewportOrientation } from '../game/orientation.ts';
import type { EquippedWearables } from '../game/pixelArt.ts';
import { xpForNextLevel } from '../game/rules.ts';
import { APP_NAME, APP_VERSION } from '../game/version.ts';
import type { WorldState } from '../game/worldGen.ts';
import { AnimatedCurrencyValue } from './AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from './DigiBitsIcon.tsx';
import { PixobyteIcon } from './PixobyteIcon.tsx';
import { PlayExploreBackdrop } from './PlayExploreBackdrop.tsx';
import { RedGemIcon } from './RedGemIcon.tsx';
import {
  countReadyAchievements,
  HUB_PAGE_ORDER,
  resolveSlideDirection,
  type HubPageId,
  type SlideDirection,
} from './hub/hubLogic.ts';
import {
  HubMarketplacePage,
  type VendorActionPayload,
} from './hub/HubMarketplacePage.tsx';
import { HubProfilePage } from './hub/HubProfilePage.tsx';
import { HubWorldsPage } from './hub/HubWorldsPage.tsx';
import { useHubViewportBudgets } from './hub/useHubViewport.ts';
import { AlteriaCrestEmblem } from './ui/PixelUiTextures.tsx';

export interface ModeSelectionProps {
  playerName: string;
  role: UserRole;
  level: number;
  xp?: number;
  gems: number;
  alterbits?: number;
  pixobytes?: number;
  world: WorldState | null;
  cropMasteryXp?: number;
  cropMasteryLevel?: number;
  farmablockMasteryXp?: number;
  farmablockMasteryLevel?: number;
  gameConfig?: GameConfig;
  inventory?: InventorySlot[];
  maxInventorySlots?: number;
  equipped?: EquippedWearables;
  stats?: Record<PlayerStatKey, number>;
  claimedAchievements?: string[];
  muted?: boolean;
  hapticsEnabled?: boolean;
  touchEnabled?: boolean;
  developerModeEnabled?: boolean;
  showFpsHz?: boolean;
  toastMessage?: string | null;
  onEnterWorld: (worldName: string) => void;
  onRenameProfile: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onRenameWorld: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onResetWorld: () => Promise<{ ok: boolean; error?: string }>;
  onExportBackup: () => Promise<void>;
  onPreviewBackup: (
    jsonText: string
  ) => { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string };
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  onResetEverything: () => Promise<void>;
  initialTab?: HubPageId;
  onEquipWearable?: (itemId: number) => void;
  onClaimAchievement?: (achievementId: string) => void;
  onVendorAction?: (payload: VendorActionPayload) => void;
  onBuyGemStore?: (listingId: string, qty?: number) => void;
  onUpgradeInventorySlots?: () => void;
  onToggleMute?: () => void;
  onToggleHaptics?: () => void;
  onToggleTouch?: () => void;
  onToggleDeveloperMode?: () => void;
  onToggleShowFpsHz?: () => void;
  onOpenDeveloperTools?: () => void;
}

const DEFAULT_HUB_STATS: Record<PlayerStatKey, number> = {
  blocksBroken: 0,
  blocksPlaced: 0,
  treesHarvested: 0,
  seedsSpliced: 0,
  storePurchases: 0,
  vendingTrades: 0,
  locksPlaced: 0,
  friendsAdded: 0,
  oresMined: 0,
  fishCaught: 0,
  itemsSmelted: 0,
  exchangeTrades: 0,
};

export const ModeSelection: React.FC<ModeSelectionProps> = ({
  playerName,
  role,
  level,
  xp = 0,
  gems,
  alterbits = 0,
  pixobytes = 0,
  world,
  cropMasteryXp = 0,
  cropMasteryLevel = 1,
  farmablockMasteryXp = 0,
  farmablockMasteryLevel = 1,
  gameConfig = DEFAULT_GAME_CONFIG,
  inventory = [],
  maxInventorySlots = 24,
  equipped = {},
  stats = DEFAULT_HUB_STATS,
  claimedAchievements = [],
  muted = false,
  hapticsEnabled = true,
  touchEnabled = false,
  developerModeEnabled = false,
  showFpsHz = true,
  toastMessage = null,
  onEnterWorld,
  onRenameProfile,
  onRenameWorld,
  onResetWorld,
  onExportBackup,
  onPreviewBackup,
  onImportBackup,
  onResetEverything,
  initialTab = 'overview',
  onEquipWearable = () => {},
  onClaimAchievement = () => {},
  onVendorAction = () => {},
  onBuyGemStore = () => {},
  onUpgradeInventorySlots = () => {},
  onToggleMute = () => {},
  onToggleHaptics = () => {},
  onToggleTouch = () => {},
  onToggleDeveloperMode,
  onToggleShowFpsHz,
  onOpenDeveloperTools,
}) => {
  const [activeTab, setActiveTab] = useState<HubPageId>(initialTab);
  const [slideDir, setSlideDir] = useState<SlideDirection>('right');
  const orientation = useViewportOrientation();
  const budgets = useHubViewportBudgets();
  const isPortrait = orientation === 'portrait';

  const readyCount = useMemo(
    () => countReadyAchievements(ACHIEVEMENTS, stats, claimedAchievements),
    [stats, claimedAchievements]
  );

  const nextXp = xpForNextLevel(level);

  const selectTab = (next: HubPageId) => {
    if (next === activeTab) return;
    soundEngine.uiClick();
    setSlideDir(resolveSlideDirection(HUB_PAGE_ORDER, activeTab, next));
    setActiveTab(next);
  };

  const navItems: ReadonlyArray<{
    id: HubPageId;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: Globe },
    { id: 'marketplace', label: 'Marketplace', icon: Store },
    { id: 'profile', label: 'Profile', icon: User, badge: readyCount > 0 ? readyCount : undefined },
  ];

  const isMarketplaceFullScreen = activeTab === 'marketplace';

  return (
    <div
      data-testid="solo-hub-shell"
      className="fixed inset-0 flex flex-col overflow-hidden text-[#ecf6ff]"
    >
      <PlayExploreBackdrop />

      {isMarketplaceFullScreen ? (
        <div
          data-testid="marketplace-fullscreen-shell"
          className="relative z-20 flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          {toastMessage && (
            <div className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-[8px] border border-[#38bdf8]/65 bg-[#061830]/95 shadow-lg text-xs text-[#e0f2fe] whitespace-nowrap">
              {toastMessage}
            </div>
          )}
          <HubMarketplacePage
            gems={gems}
            alterbits={alterbits}
            cropMasteryLevel={cropMasteryLevel}
            inventory={inventory}
            maxInventorySlots={maxInventorySlots}
            gameConfig={gameConfig}
            compactLandscape={budgets.tightLandscape}
            compactWidth={budgets.compactWidth}
            onExitMarketplace={() => selectTab('overview')}
            onVendorAction={onVendorAction}
            onBuyGemStore={onBuyGemStore}
            onUpgradeInventorySlots={onUpgradeInventorySlots}
            onUiClick={() => soundEngine.uiClick()}
          />
        </div>
      ) : (
        <>

      {/* Top Bar */}
      <header className="alteria-header-weave !rounded-none relative z-20 shrink-0 h-14 px-3 sm:px-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="alteria-subcard-textured w-9 h-9 flex items-center justify-center shrink-0">
            <AlteriaCrestEmblem sizeClass="w-6 h-6" accent="cyan" />
          </div>
          <span className="font-pixel text-xs sm:text-sm text-[#f0f9ff] truncate ui-text-shadow">
            {APP_NAME}
          </span>
          <span className="hidden sm:inline-block alteria-qty-tag px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#7dd3fc]">
            {APP_VERSION}
          </span>
        </div>

        {/* Currency Strip + Optional Dev Tools shortcut when Developer Mode is active */}
        <div className="flex items-center gap-1.5 sm:gap-2 font-mono-num text-[11px] sm:text-xs font-bold shrink-0">
          {developerModeEnabled && onOpenDeveloperTools && (
            <button
              type="button"
              data-testid="hub-topbar-dev-tools-btn"
              onClick={() => {
                soundEngine.uiClick();
                onOpenDeveloperTools();
              }}
              className="hub-press-btn pixel-btn pixel-btn-gold min-h-[36px] !px-2.5 !py-1 inline-flex items-center gap-1.5 text-[11px] cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 shrink-0 text-[#fef08a]" />
              <span>Dev Tools</span>
            </button>
          )}
          <span className="alteria-subcard-textured px-2.5 py-1 inline-flex items-center gap-1.5 text-[#fca5a5]">
            <AnimatedCurrencyValue value={gems} />
            <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
          </span>
          <span className="hidden sm:inline-flex alteria-subcard-textured px-2.5 py-1 items-center gap-1.5 text-[#7dd3fc]">
            <AnimatedCurrencyValue value={alterbits} />
            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
          </span>
          <span className="hidden sm:inline-flex alteria-subcard-textured px-2.5 py-1 items-center gap-1.5 text-[#c4b5fd]">
            <AnimatedCurrencyValue value={pixobytes} />
            <PixobyteIcon size={14} className="shrink-0" />
          </span>
        </div>
      </header>

      {/* Main Layout: Desktop Left Rail + Active Content */}
      <div className="relative z-10 flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop Left Navigation Rail */}
        <aside className="hidden md:flex w-52 shrink-0 flex-col gap-1.5 p-3 border-r-2 border-[#2c537e]/75 bg-[#061126]/95">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`hub-nav-${id}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => selectTab(id)}
                className={`hub-press-btn w-full min-h-[44px] px-3 py-2 rounded-[9px] border-1.5 flex items-center justify-between gap-2 font-pixel text-xs cursor-pointer transition-colors ${
                  active
                    ? 'alteria-slot-active-cyan text-[#f0f9ff]'
                    : 'alteria-subcard-textured text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#38bdf8]/65'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#7dd3fc]' : ''}`} />
                  <span>{label}</span>
                </span>
                {badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-[5px] bg-[#059669] border border-[#6ee7b7]/70 text-[#ecfdf5] text-[9px] font-mono-num font-bold leading-none">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Active View Surface */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {toastMessage && (
            <div className="mx-3 mt-2 px-3 py-1.5 rounded-[8px] border border-[#38bdf8]/55 bg-[#08203f]/90 text-xs text-[#e0f2fe] shrink-0">
              {toastMessage}
            </div>
          )}

          <div
            key={`${activeTab}-${slideDir}`}
            className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
              slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
            }`}
          >
            {activeTab === 'overview' ? (
              <HubWorldsPage
                world={world}
                playerName={playerName}
                compactLandscape={budgets.tightLandscape}
                compactWidth={budgets.compactWidth}
                onEnterWorld={onEnterWorld}
                onRenameWorld={onRenameWorld}
                onResetWorld={onResetWorld}
                onExportBackup={onExportBackup}
                onPreviewBackup={onPreviewBackup}
                onImportBackup={onImportBackup}
                onUiClick={() => soundEngine.uiClick()}
              />
            ) : (
              <HubProfilePage
                playerName={playerName}
                role={role}
                level={level}
                xp={xp}
                nextXp={nextXp}
                gems={gems}
                alterbits={alterbits}
                pixobytes={pixobytes}
                ownedWorldName={world?.name ?? null}
                cropMasteryXp={cropMasteryXp}
                cropMasteryLevel={cropMasteryLevel}
                farmablockMasteryXp={farmablockMasteryXp}
                farmablockMasteryLevel={farmablockMasteryLevel}
                gameConfig={gameConfig}
                inventory={inventory}
                equipped={equipped}
                stats={stats}
                claimedAchievements={claimedAchievements}
                muted={muted}
                hapticsEnabled={hapticsEnabled}
                touchEnabled={touchEnabled}
                developerModeEnabled={developerModeEnabled}
                showFpsHz={showFpsHz}
                isPortrait={isPortrait}
                compactLandscape={budgets.tightLandscape}
                compactWidth={budgets.compactWidth}
                achievementsPageSize={budgets.achievementsPageSize}
                wardrobeAssignPageSize={budgets.wardrobeAssignPageSize}
                onRenameProfile={onRenameProfile}
                onEquipWearable={onEquipWearable}
                onClaimAchievement={onClaimAchievement}
                onToggleMute={onToggleMute}
                onToggleHaptics={onToggleHaptics}
                onToggleTouch={onToggleTouch}
                onToggleDeveloperMode={onToggleDeveloperMode}
                onToggleShowFpsHz={onToggleShowFpsHz}
                onOpenDeveloperTools={onOpenDeveloperTools}
                onExportBackup={onExportBackup}
                onPreviewBackup={onPreviewBackup}
                onImportBackup={onImportBackup}
                onResetEverything={onResetEverything}
                onUiClick={() => soundEngine.uiClick()}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile 3-Tab Bottom Dock */}
      <nav
        aria-label="Main Menu Navigation"
        className="md:hidden relative z-20 shrink-0 grid grid-cols-3 gap-1.5 px-2.5 py-2 border-t-2 border-[#2c537e]/75 bg-[#051026]/97"
      >
        {navItems.map(({ id, label, icon: Icon, badge }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`hub-dock-${id}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => selectTab(id)}
              className={`hub-press-btn min-h-[44px] rounded-[9px] border flex items-center justify-center gap-2 font-pixel text-xs cursor-pointer ${
                active
                  ? 'alteria-slot-active-cyan text-[#f0f9ff]'
                  : 'alteria-subcard-textured text-[#96b7d8]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
              {badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-[5px] bg-[#059669] border border-[#6ee7b7]/70 text-[#ecfdf5] text-[9px] font-mono-num font-bold leading-none">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
        </>
      )}
    </div>
  );
};
