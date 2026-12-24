import React, { useMemo, useState } from 'react';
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
  onResetWorld: _onResetWorld,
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
  onOpenDeveloperTools: _onOpenDeveloperTools,
}) => {
  void _onResetWorld;
  void _onOpenDeveloperTools;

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

  return (
    <div
      data-testid="solo-hub-shell"
      className="fixed inset-0 flex flex-col overflow-hidden text-[#ecf6ff]"
    >
      <PlayExploreBackdrop />

      {toastMessage && (
        <div className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-[8px] border border-[#38bdf8]/65 bg-[#061830]/95 shadow-lg text-xs text-[#e0f2fe] whitespace-nowrap">
          {toastMessage}
        </div>
      )}

      {/* Default Open Landing Surface: Overview Page (Borderless Default Top Bar, No Gem Indicator, No Dev Tools, No Bottom/Left Nav) */}
      <header className="relative z-10 shrink-0 h-13 px-3 sm:px-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <AlteriaCrestEmblem sizeClass="w-6 h-6" accent="cyan" />
          <span className="font-pixel text-xs sm:text-sm text-[#f0f9ff] truncate ui-text-shadow">
            {APP_NAME}
          </span>
          <span className="hidden sm:inline-block font-mono-num text-[10px] font-bold text-[#7dd3fc]/80">
            {APP_VERSION}
          </span>
        </div>

        {/* Minimal Borderless Secondary Currencies Only (No Gem Indicator, No In-World Dev Tools Button) */}
        <div className="flex items-center gap-3 font-mono-num text-xs font-bold shrink-0">
          {alterbits > 0 && (
            <span className="inline-flex items-center gap-1 text-[#7dd3fc] ui-text-shadow">
              <AnimatedCurrencyValue value={alterbits} />
              <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
            </span>
          )}
          {pixobytes > 0 && (
            <span className="inline-flex items-center gap-1 text-[#c4b5fd] ui-text-shadow">
              <AnimatedCurrencyValue value={pixobytes} />
              <PixobyteIcon size={14} className="shrink-0" />
            </span>
          )}
        </div>
      </header>

      <main className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        <HubWorldsPage
          world={world}
          playerName={playerName}
          readyAchievementsCount={readyCount}
          compactLandscape={budgets.tightLandscape}
          compactWidth={budgets.compactWidth}
          onEnterWorld={onEnterWorld}
          onRenameWorld={onRenameWorld}
          onSelectMarketplace={() => selectTab('marketplace')}
          onSelectProfile={() => selectTab('profile')}
          onUiClick={() => soundEngine.uiClick()}
        />
      </main>

      {/* Full-Viewport Overlapping Scaled Marketplace Page */}
      {activeTab === 'marketplace' && (
        <div
          data-testid="marketplace-fullscreen-shell"
          className={`fixed inset-0 z-30 flex flex-col overflow-hidden ${
            slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
          }`}
        >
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
      )}

      {/* Full-Viewport Overlapping Scaled Profile Page */}
      {activeTab === 'profile' && (
        <div
          data-testid="profile-fullscreen-shell"
          className={`fixed inset-0 z-30 flex flex-col overflow-hidden ${
            slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
          }`}
        >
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
            onExitProfile={() => selectTab('overview')}
            onRenameProfile={onRenameProfile}
            onEquipWearable={onEquipWearable}
            onClaimAchievement={onClaimAchievement}
            onToggleMute={onToggleMute}
            onToggleHaptics={onToggleHaptics}
            onToggleTouch={onToggleTouch}
            onToggleDeveloperMode={onToggleDeveloperMode}
            onToggleShowFpsHz={onToggleShowFpsHz}
            onExportBackup={onExportBackup}
            onPreviewBackup={onPreviewBackup}
            onImportBackup={onImportBackup}
            onResetEverything={onResetEverything}
            onUiClick={() => soundEngine.uiClick()}
          />
        </div>
      )}
    </div>
  );
};
