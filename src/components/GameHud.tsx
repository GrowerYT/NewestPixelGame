import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getItemDef,
  ITEM_IDS,
  type PlayerStatKey,
} from '../game/catalog.ts';
import { MAX_INVENTORY_SLOTS } from '../game/constants.ts';
import {
  clampZoomMultiplier,
  DEFAULT_ZOOM_MULTIPLIER,
  MAX_ZOOM_MULTIPLIER,
  MIN_ZOOM_MULTIPLIER,
  useViewportOrientation,
  type DeviceOrientation,
} from '../game/orientation.ts';
import { getItemIconUrl, type EquippedWearables } from '../game/pixelArt.ts';
import { preloadEnhancedGeneratorSprites } from '../game/generatorSprites.ts';
import { subscribeTextureUpdates } from '../game/textureOverrides.ts';
import { isWearableHandTool, xpForNextLevel } from '../game/rules.ts';
import { resolvePixelSlotStateClass } from '../game/uiTextureTheme.ts';
import { globalOverlayStack } from './overlayStack.ts';
import {
  advancePrimaryHold,
  beginPrimaryHold,
  cancelPrimaryHold,
  computePrimaryHoldProgress,
  consumePrimaryClickSuppression,
  createInitialPrimaryHoldState,
  HOTBAR_PRIMARY_HOLD_MS,
  isPrimaryHoldUnequipEligible,
  releasePrimaryHold,
  type PrimaryHoldProgress,
  type PrimaryHoldState,
} from './hud/hotbarPrimaryHold.ts';
import type {
  ActiveBuff,
  ChatMessage,
  ExchangeSnapshot,
  FriendEntry,
  FriendRequestEntry,
  InventorySlot,
  PublicPlayerProfile,
  UserRole,
  WorldSummary,
} from '../game/network.ts';
import type { GameConfig } from '../game/config.ts';
import type { SmartContextAction, TileInspectInfo } from '../game/engine.ts';
import { formatHudNumber } from '../game/format.ts';
import { RedGemIcon } from './RedGemIcon.tsx';
import { DigiBitsIcon } from './DigiBitsIcon.tsx';
import { PixobyteIcon } from './PixobyteIcon.tsx';
import { AnimatedCurrencyValue } from './AnimatedCurrencyValue.tsx';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { InventoryDrawerModal } from './hud/InventoryDrawerModal.tsx';
import { ProfileDrawerModal } from './hud/ProfileDrawerModal.tsx';
import { PauseMenuModal } from './hud/PauseMenuModal.tsx';
import { CompactLevelProgressRail } from './hud/profileHudTextures.tsx';
import {
  PixelJumpActionTexture,
  PixelMoveArrowTexture,
  PixelPunchJoystickHousing,
} from './hud/movementControlTextures.tsx';
import { PixelWaterDropIcon, PixelZoomIcon } from './hud/hudPixelIcons.tsx';
import { PixelCornerRivets } from './ui/PixelUiTextures.tsx';
import { HudValueIndicatorsOverlay } from './hud/HudValueIndicatorsOverlay.tsx';
import type { MasteryCoinDisciplineKind } from './hud/masteryCoinIcons.tsx';
import {
  createInitialReactiveHudTrackerState,
  diffTopHudValues,
  getActiveReactiveIndicatorsList,
  pruneExpiredReactiveIndicators,
} from './hud/topHudReactiveValues.ts';
import { RoleBadgeIcon } from './hud/RoleBadgeIcon.tsx';

import { TileInspectModal } from './hud/TileInspectModal.tsx';
import { FishingCatchCard } from './hud/FishingCatchCard.tsx';
import {
  FishingMinigameHud,
  type CaughtFishSummary,
} from './hud/FishingMinigameHud.tsx';
import type { FishingMinigameSnapshot } from '../game/fishing.ts';
import type { ReelerPointerSample } from '../game/fishingReelerMath.ts';
import {
  POND_BAIT_SPECS,
  WATERING_CAN_MAX_CHARGES,
  isPondRodItemId,
  isRodUpgradeReady,
  type RodMkRank,
} from '../game/pondCatalog.ts';
import { isHomeworldV2 } from '../game/homeworld.ts';
import type { WorldState } from '../game/worldGen.ts';
import type { SystemLogEntry } from '../App.tsx';

type AdminActionPayload = Record<string, unknown>;
type WorldEntitiesSnapshot = Record<string, unknown>;

interface GameHudProps {
  mode: 'playing' | 'paused';
  playerId: string;
  playerName: string;
  role: UserRole;
  gameConfig: GameConfig;
  onUpdateGameConfig: (cfg: GameConfig) => void;
  onAdminAction: (opts: AdminActionPayload) => void;
  adminWorldEdit?: boolean;
  adminBrushItemId?: number | null;
  onToggleAdminWorldEdit?: (enabled: boolean, brushItemId?: number | null) => void;
  worldName: string;
  ownedWorldName?: string | null;
  worldOwner: string | null;
  worldOwnerId?: string | null;
  worldXp?: number;
  worldLevel?: number;
  worldCoreTokens?: number;
  worldHasFurnaceExpansion?: boolean;
  worldHasVaultboxExpansion?: boolean;
  worldHasFishArchiveExpansion?: boolean;
  vaultboxPlacementActive?: boolean;
  fishArchivePlacementActive?: boolean;
  matteragenRelocateActive?: boolean;
  currentWorld?: WorldState | null;
  playerCount: number;
  coords: { tx: number; ty: number };
  gems: number;
  alterbits?: number;
  pixobytes?: number;
  xp: number;
  level: number;
  cropMasteryXp?: number;
  cropMasteryLevel?: number;
  farmablockMasteryXp?: number;
  farmablockMasteryLevel?: number;
  publicProfile?: PublicPlayerProfile | null;
  onDismissPublicProfile?: () => void;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  friends: FriendEntry[];
  incomingRequests: FriendRequestEntry[];
  favoriteWorlds: string[];
  recentWorlds: string[];
  hotbarItemIds: number[];
  selectedItemId: number;
  onSelectItem: (itemId: number) => void;
  onTapPrimarySlot?: () => void;
  onAssignHotbar: (slotIndex: number, itemId: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  hapticsEnabled?: boolean;
  onToggleHaptics?: () => void;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  onTouchMove: (dir: 'left' | 'right' | 'down', active: boolean) => void;
  onTouchJump: (active: boolean) => void;
  onTouchPunch: (active: boolean) => void;
  onTouchPunchStick: (active: boolean, dx: number, dy: number) => void;
  onPause: () => void;
  onResume: () => void;
  onRespawn?: () => void;
  onOpenLeaderboard?: () => void;
  onReturnToHub: () => void;
  onLeaveWorld: () => void;
  worlds: WorldSummary[];
  onRefreshWorlds: () => void;
  onJoinWorld: (name: string) => void;
  onCreateWorld: (name: string, terraBlast: boolean) => void;
  onToggleFavoriteWorld?: (worldName: string) => void;
  chatMessages: ChatMessage[];
  onSendChat: (text: string) => void;
  onChatTyping?: (isTyping: boolean) => void;
  systemLogs?: SystemLogEntry[];
  onClearSystemLogs?: () => void;
  onSpliceSeeds?: (seedA: number, seedB: number) => void;
  onOpenMarketplace?: () => void;
  onEquipWearable: (itemId: number) => void;
  onClaimAchievement: (achievementId: string) => void;
  onFriendAction: (
    action: 'send_request' | 'accept' | 'decline' | 'remove',
    targetNameOrId: string
  ) => void;
  inspectInfo: TileInspectInfo | null;
  onDismissInspect: () => void;
  toastMessage: string | null;
  connected: boolean;
  onReconnectNow?: () => void;
  wateringCanCharges?: number;
  selectedBaitItemId?: number | null;
  onSelectPondBait?: (itemId: number | null) => void;

  pondCatchCard?: import('./hud/FishingCatchCard.tsx').PondCatchCardData | null;
  onDismissPondCatchCard?: () => void;
  worldKind?: 'standard' | 'mine_shaft' | 'rift';
  mineExpiresAt?: number | null;
  riftCompletions?: Record<number, number>;
  riftPermits?: Record<number, boolean>;
  riftProgress?: {
    riftTier: number;
    riftOresMined: number;
    riftOreQuota: number;
    riftTotalOres: number;
    riftCompleted: boolean;
  } | null;
  onRiftAction?: (action: string, tier: number) => void;
  activeBuffs: ActiveBuff[];
  unclaimedWl: number;
  exchange: ExchangeSnapshot;
  fishingSnapshot?: FishingMinigameSnapshot | null;
  selectedBaitId?: number | null;
  onSelectBait?: (baitItemId: number) => void;
  onFishingInputLeft?: (pressed: boolean) => void;
  onFishingInputRight?: (pressed: boolean) => void;
  onFishingSteerAxis?: (axis: number | null) => void;
  onFishingPullTarget?: (normX: number | null) => void;
  onFishingReelerDragBegin?: (sample: { dx: number; dy: number; radius: number }) => void;
  onFishingReelerPointer?: (sample: ReelerPointerSample) => void;
  onFishingReelerDragEnd?: () => void;
  onFishingReelerHoldKeyChange?: (held: boolean) => void;
  onFishingActionPress?: () => void;
  onFishingCancelWaiting?: () => void;
  onSubscribeFishingFrame?: (listener: (snap: FishingMinigameSnapshot) => void) => () => void;
  caughtFishSummary?: CaughtFishSummary | null;
  onDismissCaughtFish?: () => void;
  onExitMineShaft: () => void;
  onUseConsumable: (itemId: number) => void;
  onExchangeAction: (opts: {
    action: 'list' | 'post' | 'buy' | 'cancel' | 'claim_wl';
    itemId?: number;
    bundleSize?: number;
    bundles?: number;
    priceWl?: number;
    listingId?: string;
  }) => void;
  onStartWorldCoreVaultboxPlacement?: () => void;
  onCancelWorldCoreVaultboxPlacement?: () => void;
  onStartWorldCoreFishArchivePlacement?: () => void;
  onCancelWorldCoreFishArchivePlacement?: () => void;
  onInspectTileCoords?: (tx: number, ty: number) => void;
  onStartMatteragenRelocatePick?: (tx: number, ty: number) => void;
  onCancelMatteragenRelocate?: () => void;
  onEnterMyWorld?: () => void;
  onTrashInventoryItem?: (opts: {
    itemId: number;
    qty?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }) => void;
  onDropInventoryItem?: (opts: {
    itemId: number;
    qty?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }) => void;
  maxInventorySlots?: number;
  onUpgradeInventorySlots?: () => void;
  hasClaimedStarterLootbox?: boolean;
  onVendorAction?: (opts: {
    action:
      | 'reclaim_hoe'
      | 'buy_hoe'
      | 'buy_seed'
      | 'sell_crop'
      | 'sell_all_crops'
      | 'sell_cart'
      | 'buy_pixobyte';
    itemId?: number;
    qty?: number;
    currency?: 'gems' | 'alterbits' | 'digibits';
    cart?: Array<{ itemId: number; qty: number }>;
  }) => void;
  onNexusTeleport?: (targetX: number, targetY: number, label?: string) => void;
  entitiesSnapshot?: WorldEntitiesSnapshot | null;
  onRefreshEntities?: () => void;
  onTeleportEntity?: (opts: {
    entityKind: 'player' | 'npc';
    entityId: string;
    targetTx?: number;
    targetTy?: number;
    summon?: boolean;
  }) => void;
  orientation?: DeviceOrientation;
  zoomMultiplier?: number;
  onChangeZoomMultiplier?: (multiplier: number) => void;
  contextAction?: SmartContextAction | null;
  onTriggerContextAction?: () => void;
  showGhostPreview?: boolean;
  showReachRing?: boolean;
  onToggleGhostPreview?: () => void;
  onToggleReachRing?: () => void;
  showFpsHz?: boolean;
  fpsHzDisplayRef?: React.RefObject<HTMLSpanElement | null>;
  onOpenDeveloperTools?: () => void;
}

type ActivePanel =
  | 'none'
  | 'backpack'
  | 'profile';

interface PunchJoystickProps {
  selectedItemId: number;
  isPortrait: boolean;
  onChange: (active: boolean, dx: number, dy: number) => void;
}

const PunchJoystick: React.FC<PunchJoystickProps> = ({ selectedItemId, isPortrait, onChange }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobElRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);

  const setKnobTransform = (x: number, y: number) => {
    if (knobElRef.current) {
      knobElRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  };

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxOffset = Math.max(14, Math.round(rect.width * 0.25));
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const rawX = clientX - cx;
    const rawY = clientY - cy;
    const dist = Math.hypot(rawX, rawY);
    const radius = Math.max(18, rect.width * 0.36);
    const clampedDist = Math.min(dist, radius);
    const scale = dist > 0.001 ? clampedDist / dist : 0;
    const normX = (rawX * scale) / radius;
    const normY = (rawY * scale) / radius;
    setKnobTransform(normX * maxOffset, normY * maxOffset);
    onChange(true, normX, normY);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnobTransform(0, 0);
    onChange(false, 0, 0);
  };

  return (
    <div
      ref={baseRef}
      data-testid="punch-joystick"
      role="slider"
      aria-label="Punch Joystick"
      aria-valuetext={active ? 'Active' : 'Idle'}
      onPointerDown={(e) => {
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        setActive(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture failure
        }
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      className={`relative ${
        isPortrait ? 'w-14 h-14' : 'w-[68px] h-[68px]'
      } flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing transition-transform ${
        active ? 'scale-[1.03]' : ''
      }`}
    >
      {/* Custom Pixel-Art Housing Template */}
      <PixelPunchJoystickHousing active={active} />

      {/* Movable thumb knob */}
      <div
        ref={knobElRef}
        className={`pointer-events-none relative z-[1] ${
          isPortrait ? 'w-8 h-8' : 'w-10 h-10'
        } rounded-[6px] border-[1.5px] flex flex-col items-center justify-center will-change-transform transition-colors ${
          active
            ? 'bg-[#0b3559]/85 border-[#bae6fd] shadow-[inset_0_1px_0_rgba(224,242,254,0.45),0_0_14px_rgba(56,189,248,0.65)]'
            : 'bg-[#061022]/65 border-[#38bdf8]/65 shadow-[inset_0_1px_0_rgba(186,230,253,0.22),0_2px_8px_rgba(2,6,18,0.55)]'
        }`}
        style={{
          transform: 'translate3d(0px, 0px, 0)',
        }}
      >
        <img
          src={getItemIconUrl(selectedItemId)}
          alt="Action"
          className={`${isPortrait ? 'w-4 h-4' : 'w-5 h-5'} pixelated`}
          referrerPolicy="no-referrer"
        />
        <span
          className={`${
            isPortrait ? 'text-[7px]' : 'text-[8px]'
          } font-bold uppercase tracking-wider text-[#fff2ec] leading-none mt-0.5`}
        >
          {selectedItemId === ITEM_IDS.FIST
            ? 'Punch'
            : selectedItemId === ITEM_IDS.WRENCH
              ? 'Use'
              : getItemDef(selectedItemId)?.toolKind === 'hoe'
                ? 'Plow'
                : getItemDef(selectedItemId)?.toolKind === 'rod'
                  ? 'Fish'
                  : getItemDef(selectedItemId)?.toolKind === 'pickaxe'
                    ? 'Mine'
                    : getItemDef(selectedItemId)?.category === 'consumable'
                      ? 'Use'
                      : 'Place'}
        </span>
      </div>
    </div>
  );
};

const PixelArrowIcon: React.FC<{
  direction: 'left' | 'right' | 'up';
  className?: string;
}> = ({ direction, className = 'w-8 h-8' }) => {
  if (direction === 'up') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
        {/* Dark pixel outline */}
        <rect x="6" y="1" width="4" height="2" fill="#060d1b" />
        <rect x="4" y="3" width="8" height="2" fill="#060d1b" />
        <rect x="2" y="5" width="12" height="2" fill="#060d1b" />
        <rect x="1" y="7" width="14" height="4" fill="#060d1b" />
        <rect x="5" y="11" width="6" height="4" fill="#060d1b" />
        {/* Beveled Aether cyan body & bright top highlight */}
        <rect x="7" y="2" width="2" height="2" fill="#e0f2fe" />
        <rect x="5" y="4" width="6" height="2" fill="#7dd3fc" />
        <rect x="3" y="6" width="10" height="2" fill="#38bdf8" />
        <rect x="2" y="8" width="12" height="2" fill="#0ea5e9" />
        <rect x="6" y="10" width="4" height="4" fill="#0284c7" />
        <rect x="7" y="6" width="2" height="6" fill="#bae6fd" />
      </svg>
    );
  }
  if (direction === 'left') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="1" y="6" width="2" height="4" fill="#060d1b" />
        <rect x="3" y="4" width="2" height="8" fill="#060d1b" />
        <rect x="5" y="2" width="2" height="12" fill="#060d1b" />
        <rect x="7" y="1" width="4" height="14" fill="#060d1b" />
        <rect x="11" y="5" width="4" height="6" fill="#060d1b" />
        <rect x="2" y="7" width="2" height="2" fill="#e0f2fe" />
        <rect x="4" y="5" width="2" height="6" fill="#7dd3fc" />
        <rect x="6" y="3" width="2" height="10" fill="#38bdf8" />
        <rect x="8" y="2" width="2" height="12" fill="#0ea5e9" />
        <rect x="10" y="6" width="4" height="4" fill="#0284c7" />
        <rect x="6" y="7" width="6" height="2" fill="#bae6fd" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="13" y="6" width="2" height="4" fill="#060d1b" />
      <rect x="11" y="4" width="2" height="8" fill="#060d1b" />
      <rect x="9" y="2" width="2" height="12" fill="#060d1b" />
      <rect x="5" y="1" width="4" height="14" fill="#060d1b" />
      <rect x="1" y="5" width="4" height="6" fill="#060d1b" />
      <rect x="12" y="7" width="2" height="2" fill="#e0f2fe" />
      <rect x="10" y="5" width="2" height="6" fill="#7dd3fc" />
      <rect x="8" y="3" width="2" height="10" fill="#38bdf8" />
      <rect x="6" y="2" width="2" height="12" fill="#0ea5e9" />
      <rect x="2" y="6" width="4" height="4" fill="#0284c7" />
      <rect x="4" y="7" width="6" height="2" fill="#bae6fd" />
    </svg>
  );
};

const PRIMARY_HOLD_RADIAL_SEGMENTS: ReadonlyArray<{ x: number; y: number; w: number; h: number }> = [
  { x: 11, y: 1, w: 3, h: 2 },
  { x: 16, y: 1, w: 3, h: 2 },
  { x: 21, y: 4, w: 2, h: 3 },
  { x: 21, y: 10, w: 2, h: 4 },
  { x: 21, y: 17, w: 2, h: 3 },
  { x: 16, y: 21, w: 3, h: 2 },
  { x: 11, y: 21, w: 3, h: 2 },
  { x: 5, y: 21, w: 3, h: 2 },
  { x: 1, y: 17, w: 2, h: 3 },
  { x: 1, y: 10, w: 2, h: 4 },
  { x: 1, y: 4, w: 2, h: 3 },
  { x: 5, y: 1, w: 3, h: 2 },
];

const EMPTY_SYSTEM_LOGS: SystemLogEntry[] = [];
const EMPTY_RIFT_COMPLETIONS: Record<number, number> = {};
const EMPTY_RIFT_PERMITS: Record<number, boolean> = {};

export const GameHud: React.FC<GameHudProps> = ({
  mode,
  playerId,
  playerName,
  role,
  gameConfig,
  onUpdateGameConfig,
  onAdminAction,
  adminWorldEdit = false,
  adminBrushItemId = null,
  onToggleAdminWorldEdit,
  worldName,
  ownedWorldName = null,
  worldOwner,
  worldOwnerId = null,
  worldXp = 0,
  worldLevel = 1,
  worldCoreTokens = 0,
  worldHasFurnaceExpansion = false,
  worldHasVaultboxExpansion = false,
  worldHasFishArchiveExpansion = false,
  vaultboxPlacementActive = false,
  fishArchivePlacementActive = false,
  matteragenRelocateActive = false,
  currentWorld = null,
  playerCount,
  coords,
  gems,
  alterbits = 0,
  pixobytes = 0,
  xp,
  level,
  cropMasteryXp = 0,
  cropMasteryLevel = 1,
  farmablockMasteryXp = 0,
  farmablockMasteryLevel = 1,
  publicProfile = null,
  onDismissPublicProfile,
  inventory,
  equipped,
  stats,
  claimedAchievements,
  friends,
  incomingRequests,
  favoriteWorlds: _favoriteWorlds,
  recentWorlds: _recentWorlds,
  hotbarItemIds,
  selectedItemId,
  onSelectItem,
  onTapPrimarySlot,
  onAssignHotbar,
  muted,
  onToggleMute,
  hapticsEnabled = true,
  onToggleHaptics,
  touchEnabled,
  onToggleTouch,
  onTouchMove,
  onTouchJump,
  onTouchPunch: _onTouchPunch,
  onTouchPunchStick,
  onPause,
  onResume,
  onRespawn,
  onOpenLeaderboard,
  onReturnToHub,
  onLeaveWorld,
  worlds,
  onRefreshWorlds,
  onJoinWorld,
  onCreateWorld,
  onToggleFavoriteWorld: _onToggleFavoriteWorld,
  chatMessages,
  onSendChat,
  onChatTyping,
  systemLogs = EMPTY_SYSTEM_LOGS,
  onClearSystemLogs,
  onSpliceSeeds: _onSpliceSeeds,
  onOpenMarketplace,
  onEquipWearable,
  onClaimAchievement,
  onFriendAction,
  inspectInfo,
  onDismissInspect,
  toastMessage,
  connected,
  onReconnectNow,
  wateringCanCharges = 0,
  selectedBaitItemId = null,
  onSelectPondBait,
  pondCatchCard = null,
  onDismissPondCatchCard,

  worldKind = 'standard',
  mineExpiresAt = null,
  riftCompletions = EMPTY_RIFT_COMPLETIONS,
  riftPermits = EMPTY_RIFT_PERMITS,
  riftProgress = null,
  onRiftAction,
  activeBuffs,
  unclaimedWl,
  exchange,
  fishingSnapshot,
  selectedBaitId,
  onSelectBait,
  onFishingInputLeft,
  onFishingInputRight,
  onFishingSteerAxis,
  onFishingPullTarget,
  onFishingReelerDragBegin,
  onFishingReelerPointer,
  onFishingReelerDragEnd,
  onFishingReelerHoldKeyChange,
  onFishingActionPress,
  onFishingCancelWaiting,
  onSubscribeFishingFrame,
  caughtFishSummary = null,
  onDismissCaughtFish,
  onExitMineShaft,
  onUseConsumable,
  onExchangeAction,
  onStartWorldCoreVaultboxPlacement,
  onCancelWorldCoreVaultboxPlacement,
  onStartWorldCoreFishArchivePlacement,
  onCancelWorldCoreFishArchivePlacement,
  onInspectTileCoords,
  onStartMatteragenRelocatePick,
  onCancelMatteragenRelocate,
  onEnterMyWorld,
  onTrashInventoryItem: _onTrashInventoryItem,
  onDropInventoryItem,
  maxInventorySlots = MAX_INVENTORY_SLOTS,
  onUpgradeInventorySlots,
  hasClaimedStarterLootbox: _hasClaimedStarterLootbox = false,
  onVendorAction,
  onNexusTeleport,
  entitiesSnapshot = null,
  onRefreshEntities,
  onTeleportEntity,
  orientation,
  zoomMultiplier = DEFAULT_ZOOM_MULTIPLIER,
  onChangeZoomMultiplier,
  contextAction: _contextAction = null,
  onTriggerContextAction: _onTriggerContextAction,
  showGhostPreview = true,
  showReachRing = true,
  onToggleGhostPreview,
  onToggleReachRing,
  showFpsHz = false,
  fpsHzDisplayRef,
  onOpenDeveloperTools,
}) => {
  void _hasClaimedStarterLootbox;
  void _favoriteWorlds;
  void _recentWorlds;
  void _onToggleFavoriteWorld;
  void _onTrashInventoryItem;
  void _contextAction;
  void _onTriggerContextAction;
  const trackedOrientation = useViewportOrientation();
  const activeOrientation: DeviceOrientation = orientation ?? trackedOrientation;
  const isPortrait = activeOrientation === 'portrait';
  const isFishingActive = Boolean(fishingSnapshot && fishingSnapshot.phase !== 'IDLE_READY');
  const isMacroFishing = Boolean(
    fishingSnapshot &&
      (fishingSnapshot.phase === 'REELING' ||
        fishingSnapshot.phase === 'DAZE_REELER' ||
        fishingSnapshot.phase === 'LAND_READY')
  );
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [profileDrawerExpanded, setProfileDrawerExpanded] = useState(false);
  const [pressedMove, setPressedMove] = useState<{ left: boolean; right: boolean; jump: boolean }>({
    left: false,
    right: false,
    jump: false,
  });

  const onTouchMoveRef = useRef(onTouchMove);
  onTouchMoveRef.current = onTouchMove;
  const onTouchJumpRef = useRef(onTouchJump);
  onTouchJumpRef.current = onTouchJump;
  const onTouchPunchStickRef = useRef(onTouchPunchStick);
  onTouchPunchStickRef.current = onTouchPunchStick;
  const onDismissPublicProfileRef = useRef(onDismissPublicProfile);
  onDismissPublicProfileRef.current = onDismissPublicProfile;
  const onDismissInspectRef = useRef(onDismissInspect);
  onDismissInspectRef.current = onDismissInspect;

  // Release any held touch movement/jump/punch states when fishing starts and hides nav controls
  useEffect(() => {
    if (!isFishingActive) return;
    onTouchMoveRef.current('left', false);
    onTouchMoveRef.current('right', false);
    onTouchJumpRef.current(false);
    onTouchPunchStickRef.current(false, 0, 0);
  }, [isFishingActive]);

  // Clear unrelated overlays/panels as soon as a live fish encounter enters macro focus
  useEffect(() => {
    if (!isMacroFishing) return;
    setZoomOpen((cur) => (cur ? false : cur));
    setActivePanel((cur) => (cur !== 'none' ? 'none' : cur));
    if (publicProfile && onDismissPublicProfileRef.current) {
      onDismissPublicProfileRef.current();
    }
    if (inspectInfo) {
      onDismissInspectRef.current();
    }
  }, [isMacroFishing, publicProfile, inspectInfo]);

  const [showPanelView, setShowPanelView] = useState<boolean>(true);
  const [zoomOpen, setZoomOpen] = useState<boolean>(false);
  const zoomContainerRef = useRef<HTMLDivElement | null>(null);
  const [, setTextureRev] = useState<number>(0);
  const [assignSlot, setAssignSlot] = useState<number>(1);
  void _onSpliceSeeds;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);

  const topLeftTriggerRef = useRef<HTMLButtonElement | null>(null);
  const topRightControlsRef = useRef<HTMLDivElement | null>(null);
  const drawerShellRef = useRef<HTMLDivElement | null>(null);
  const centerObstaclesRef = useRef<HTMLDivElement | null>(null);

  const handleInspectMastery = useCallback((_kind: MasteryCoinDisciplineKind) => {}, []);

  const [trackerState, setTrackerState] = useState(() =>
    createInitialReactiveHudTrackerState({
      gems,
      alterbits,
      pixobytes,
      level,
      xp,
      cropMasteryLevel,
      cropMasteryXp,
      farmablockMasteryLevel,
      farmablockMasteryXp,
      playerXpCurve: gameConfig?.datasets?.playerMainXp,
      cropMasteryCurve: gameConfig?.datasets?.cropMastery,
      farmablockMasteryCurve: gameConfig?.datasets?.farmablockMastery,
    })
  );

  // Always-active reactive diffing across currency balances, Account Legacy XP, and Mastery XP
  useEffect(() => {
    const now = Date.now();
    setNowMs(now);
    setTrackerState((prev) =>
      diffTopHudValues(
        prev,
        {
          gems,
          alterbits,
          pixobytes,
          level,
          xp,
          cropMasteryLevel,
          cropMasteryXp,
          farmablockMasteryLevel,
          farmablockMasteryXp,
          playerXpCurve: gameConfig?.datasets?.playerMainXp,
          cropMasteryCurve: gameConfig?.datasets?.cropMastery,
          farmablockMasteryCurve: gameConfig?.datasets?.farmablockMastery,
        },
        now
      )
    );
  }, [
    gems,
    alterbits,
    pixobytes,
    level,
    xp,
    cropMasteryLevel,
    cropMasteryXp,
    farmablockMasteryLevel,
    farmablockMasteryXp,
    gameConfig?.datasets?.playerMainXp,
    gameConfig?.datasets?.cropMastery,
    gameConfig?.datasets?.farmablockMastery,
  ]);

  const activeReactiveIndicators = getActiveReactiveIndicatorsList(trackerState, nowMs);
  const xpPulseActive = trackerState.xpPulseExpiresAtMs > nowMs;
  const playerLevelUpActive = trackerState.playerLevelUpExpiresAtMs > nowMs;

  useEffect(() => {
    if (activeReactiveIndicators.length === 0 && !xpPulseActive && !playerLevelUpActive) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      setTrackerState((prev) => pruneExpiredReactiveIndicators(prev, t));
    }, 100);
    return () => window.clearInterval(timer);
  }, [activeReactiveIndicators.length, xpPulseActive, playerLevelUpActive]);

  const primaryHoldEligible = isPrimaryHoldUnequipEligible(equipped.hand, selectedItemId);
  const primaryHoldEligibleRef = useRef<boolean>(primaryHoldEligible);
  primaryHoldEligibleRef.current = primaryHoldEligible;
  const equippedHandRef = useRef<number | undefined>(equipped.hand);
  equippedHandRef.current = equipped.hand;
  const primaryHoldStateRef = useRef<PrimaryHoldState>(createInitialPrimaryHoldState());
  const primaryHoldRafRef = useRef<number>(0);
  const primaryHoldTimerRef = useRef<number>(0);
  const [primaryHoldProgress, setPrimaryHoldProgress] = useState<PrimaryHoldProgress>(() =>
    computePrimaryHoldProgress(0, false)
  );

  const stopPrimaryHoldTimers = () => {
    if (primaryHoldRafRef.current) {
      window.cancelAnimationFrame(primaryHoldRafRef.current);
      primaryHoldRafRef.current = 0;
    }
    if (primaryHoldTimerRef.current) {
      window.clearTimeout(primaryHoldTimerRef.current);
      primaryHoldTimerRef.current = 0;
    }
  };

  useEffect(() => {
    if (primaryHoldEligible && !isFishingActive) return;
    stopPrimaryHoldTimers();
    primaryHoldStateRef.current = createInitialPrimaryHoldState();
    setPrimaryHoldProgress((prev) =>
      !prev.active && prev.ratio === 0 ? prev : computePrimaryHoldProgress(0, false)
    );
  }, [primaryHoldEligible, isFishingActive]);

  useEffect(() => {
    return () => {
      stopPrimaryHoldTimers();
    };
  }, []);

  void systemLogs;

  useEffect(() => {
    preloadEnhancedGeneratorSprites();
    return subscribeTextureUpdates(() => setTextureRev((rev) => rev + 1));
  }, []);

  useEffect(() => {
    if (!zoomOpen) return;
    const handleOutside = (e: Event) => {
      if (zoomContainerRef.current && !zoomContainerRef.current.contains(e.target as Node)) {
        setZoomOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('mousedown', handleOutside, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('mousedown', handleOutside, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [zoomOpen]);

  useEffect(() => {
    const syncFullscreenState = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreenState);
    syncFullscreenState();
    return () => document.removeEventListener('fullscreenchange', syncFullscreenState);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // The browser/device may deny fullscreen; reflect the actual state.
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
  };

  useEffect(() => {
    if (
      worldKind !== 'mine_shaft' &&
      worldKind !== 'rift' &&
      activeBuffs.length === 0 &&
      !inspectInfo?.matteragenEngine &&
      !inspectInfo?.atmMachine
    ) {
      return;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [worldKind, activeBuffs.length, inspectInfo?.matteragenEngine, inspectInfo?.atmMachine]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (globalOverlayStack.hasAny()) {
          return;
        }
        if (mode === 'paused') {
          return;
        }
        if (publicProfile && onDismissPublicProfile) {
          e.preventDefault();
          onDismissPublicProfile();
          return;
        }
        if (inspectInfo) {
          e.preventDefault();
          onDismissInspect();
          return;
        }
        if (activePanel !== 'none') {
          e.preventDefault();
          setActivePanel('none');
          return;
        }
      }
      if (mode !== 'playing') return;
      if (
        activePanel === 'profile' &&
        (e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'ArrowUp' ||
          e.code === 'KeyA' ||
          e.code === 'KeyD' ||
          e.code === 'KeyW' ||
          e.code === 'Space')
      ) {
        setActivePanel('none');
      }
      if (e.code === 'KeyB' || e.code === 'KeyI') {
        e.preventDefault();
        setActivePanel((cur) => (cur === 'backpack' ? 'none' : 'backpack'));
        return;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    role,
    publicProfile,
    onDismissPublicProfile,
    inspectInfo,
    onDismissInspect,
    activePanel,
    onRefreshEntities,
    onRefreshWorlds,
  ]);

  const liveBuffs = activeBuffs.filter((b) => b.expiresAt > nowMs);
  const selectedDef = getItemDef(selectedItemId);
  const nextXp = xpForNextLevel(level);
  const levelXpPct = nextXp > 0 ? Math.max(0, Math.min(100, (xp / nextXp) * 100)) : 100;

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((cur) => (cur === panel ? 'none' : panel));
  };

  const getQty = (itemId: number) => inventory.find((s) => s.itemId === itemId)?.qty ?? 0;

  const myRealms = worlds.filter((world) => world.ownerId === playerId);

  return (
    <div
      data-testid="game-hud-root"
      data-orientation={activeOrientation}
      style={{
        paddingTop: isPortrait
          ? 'max(0.375rem, env(safe-area-inset-top))'
          : 'max(0.625rem, env(safe-area-inset-top))',
        paddingBottom: isPortrait
          ? 'max(0.375rem, env(safe-area-inset-bottom))'
          : 'max(0.625rem, env(safe-area-inset-bottom))',
        paddingLeft: isPortrait
          ? 'max(0.375rem, env(safe-area-inset-left))'
          : 'max(0.625rem, env(safe-area-inset-left))',
        paddingRight: isPortrait
          ? 'max(0.375rem, env(safe-area-inset-right))'
          : 'max(0.625rem, env(safe-area-inset-right))',
      }}
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between"
    >
      {/* Top Perimeter Bar (Cleared during live-fish macro encounter: REELING / DAZE_REELER / LAND_READY) */}
      {!isMacroFishing ? (
      <div className={`flex items-start justify-between ${isPortrait ? 'gap-1.5' : 'gap-2'}`}>
        {/* Top-left Column: Player Profile Plate (Custom 16-bit pixel-art plate & inner containers, tap to open Profile drawer) */}
        <div className="flex flex-col items-start gap-1 min-w-0 shrink">
          {showPanelView && (
            <button
              type="button"
              ref={topLeftTriggerRef}
              data-testid="hud-player-profile-trigger"
              aria-label={`Open profile for ${playerName}`}
              title={`Profile: ${playerName} (Tap to open)`}
              onClick={() => togglePanel('profile')}
              className={`pointer-events-auto group cursor-pointer animate-hud-slide-down relative inline-flex items-center hud-glass-plate select-none ${
                role === 'admin' ? 'hud-glass-plate--admin' : ''
              } ${
                isPortrait
                  ? 'min-h-[46px] min-w-[168px] px-2.5 py-1.5'
                  : 'min-h-[52px] min-w-[214px] px-3 py-2'
              }`}
            >
              <PixelCornerRivets accent={role === 'admin' ? 'gold' : 'cyan'} />

              {/* Inner Container Stack */}
              <div className="relative z-10 flex flex-col w-full gap-1">
                <div className={`flex items-center w-full ${isPortrait ? 'gap-1.5' : 'gap-2'}`}>
                  {/* Inner Crest Box Container */}
                  <span
                    className={`hud-glass-surface ${
                      role === 'admin' ? 'hud-glass-surface--gold' : 'hud-glass-surface--cyan'
                    } relative flex items-center justify-center shrink-0 ${
                      isPortrait ? 'w-7 h-7' : 'w-8 h-8'
                    }`}
                  >
                    <img
                      src="/assets/ui/hud/profile-crest-emblem.png"
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className={`hud-pixel-art select-none ${
                        isPortrait ? 'w-5 h-5' : 'w-6 h-6'
                      }`}
                    />
                  </span>

                  {/* Inner Name Plate Container */}
                  <span
                    className={`hud-glass-surface ${
                      role === 'admin' ? 'hud-glass-surface--gold' : 'hud-glass-surface--cyan'
                    } flex-1 min-w-0 inline-flex items-center ${
                      isPortrait ? 'h-7 px-1.5' : 'h-8 px-2'
                    }`}
                  >
                    <span
                      className={`font-display font-bold tracking-wide truncate max-w-[105px] sm:max-w-[145px] hud-pixel-text-shadow leading-none ${
                        role === 'admin' ? 'text-[#fef08a]' : 'text-[#f8fafc]'
                      } ${isPortrait ? 'text-[11.5px]' : 'text-[13px]'}`}
                    >
                      {playerName || 'Explorer'}
                    </span>
                  </span>

                  {/* Inner Level Badge Container */}
                  <span
                    className={`hud-glass-surface hud-glass-surface--gold inline-flex items-center justify-center shrink-0 ${
                      isPortrait ? 'h-7 px-1.5' : 'h-8 px-2'
                    }`}
                  >
                    <span
                      className={`font-mono-num font-black text-[#fde68a] tabular-nums leading-none hud-pixel-text-shadow ${
                        isPortrait ? 'text-[10px]' : 'text-[11px]'
                      }`}
                    >
                      Lv.{formatHudNumber(level)}
                    </span>
                  </span>
                </div>

                {/* Hard-edged Segmented Pixel XP Progress Rail */}
                <CompactLevelProgressRail
                  pct={levelXpPct}
                  isAdmin={role === 'admin'}
                  xpPulseActive={xpPulseActive}
                  playerLevelUpActive={playerLevelUpActive}
                />
              </div>
            </button>
          )}
        </div>

        {/* Top-right: Status + Minimal Zoom Drag Control + Menu Button (+ stacked FPS/Hz chip in Portrait) */}
        <div
          ref={topRightControlsRef}
          className={`pointer-events-auto flex shrink-0 ${
            isPortrait ? 'flex-col items-end gap-1' : 'flex-row items-center gap-1.5'
          }`}
        >
          <div className="flex items-center gap-1.5 shrink-0">
            {!connected && (
              <button
                type="button"
                onClick={onReconnectNow}
                className="hud-glass-surface hud-glass-surface--rose !h-9 !px-2.5 !text-[10px] font-display font-bold whitespace-nowrap cursor-pointer"
              >
                Retry
              </button>
            )}

            {/* Upper-Right Minimal Zoom Icon & Continuous Drag Bar */}
            <div
              ref={zoomContainerRef}
              className="relative flex items-center justify-end shrink-0"
            >
              {!zoomOpen ? (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-zoom-toggle"
                  aria-label="Zoom"
                  aria-expanded={false}
                  title={`Zoom (${Math.round(zoomMultiplier * 100)}%)`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setZoomOpen(true);
                  }}
                  className="hud-glass-btn hud-glass-btn--cyan touch-hit-expand relative w-[42px] h-[42px] text-[#ecf6ff] cursor-pointer shrink-0"
                >
                  <PixelZoomIcon className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <div
                  data-testid="hud-zoom-popover"
                  className="hud-glass-surface hud-glass-surface--cyan h-[42px] px-2.5 flex items-center gap-2 shrink-0"
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Collapse Zoom"
                    onClick={() => setZoomOpen(false)}
                    className="text-[#ecf6ff] hover:text-[#38bdf8] cursor-pointer shrink-0 flex items-center justify-center"
                  >
                    <PixelZoomIcon className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    data-testid="hud-zoom-slider"
                    aria-label="Camera Zoom"
                    min={MIN_ZOOM_MULTIPLIER}
                    max={MAX_ZOOM_MULTIPLIER}
                    step={0.01}
                    value={zoomMultiplier}
                    onChange={(e) => onChangeZoomMultiplier?.(clampZoomMultiplier(e.target.value))}
                    className="hud-zoom-slider"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-zoom-reset"
                    title="Reset zoom to 100%"
                    onClick={() => onChangeZoomMultiplier?.(DEFAULT_ZOOM_MULTIPLIER)}
                    className="text-[10px] font-mono-num font-bold text-[#96b7d8] hover:text-[#ecf6ff] cursor-pointer shrink-0 min-w-[30px] text-right"
                  >
                    {Math.round(zoomMultiplier * 100)}%
                  </button>
                </div>
              )}
            </div>

            {!isPortrait && showFpsHz && (
              <div
                className="hud-glass-surface hud-glass-surface--cyan h-[42px] px-2.5 flex items-center text-[10px] font-mono-num font-bold text-[#9be7ff] shrink-0 select-none"
                title="Frame rate and detected display refresh rate"
              >
                <span ref={fpsHzDisplayRef} data-testid="hud-fps-hz-display">
                  60 FPS · 60Hz
                </span>
              </div>
            )}

            {role === 'admin' && onOpenDeveloperTools && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-dev-tools-button"
                aria-label="Developer Tool Panel"
                title={adminWorldEdit ? 'Developer Tools (SysEdit Active)' : 'Developer Tool Panel'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenDeveloperTools();
                }}
                className={`hud-glass-btn hud-glass-btn--gold touch-hit-expand relative w-[42px] h-[42px] cursor-pointer shrink-0 ${
                  adminWorldEdit ? 'is-active' : ''
                }`}
              >
                <img
                  src={
                    adminWorldEdit
                      ? '/assets/ui/hud/hud-icon-admin-active.png'
                      : '/assets/ui/hud/hud-icon-admin.png'
                  }
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="hud-pixel-art w-6 h-6 shrink-0 select-none"
                />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-menu-button"
              aria-label="Menu"
              title="Menu"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="hud-glass-btn hud-glass-btn--cyan touch-hit-expand relative w-[42px] h-[42px] cursor-pointer shrink-0"
            >
              <img
                src="/assets/ui/hud/hud-icon-menu.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="hud-pixel-art w-6 h-6 shrink-0 select-none"
              />
              {incomingRequests.length > 0 && (
                <span className="pointer-events-none absolute -top-2.5 -right-2.5 w-5 h-5 flex items-center justify-center">
                  <img
                    src="/assets/ui/hud/hud-notif-badge.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="hud-pixel-art absolute inset-0 w-full h-full select-none"
                  />
                  <span className="relative z-10 text-[9px] font-mono-num font-black text-white leading-none hud-pixel-text-shadow">
                    {incomingRequests.length}
                  </span>
                </span>
              )}
            </button>
          </div>

          {isPortrait && showFpsHz && (
            <div
              className="alteria-wallet-frame h-6 px-2 flex items-center text-[9.5px] font-mono-num font-bold text-[#9be7ff] shrink-0 select-none"
              title="Frame rate and detected display refresh rate"
            >
              <span ref={fpsHzDisplayRef} data-testid="hud-fps-hz-display">
                60 FPS · 60Hz
              </span>
            </div>
          )}
        </div>
      </div>
      ) : (
        <div aria-hidden="true" />
      )}

      {/* 3-Zone Temporary HUD Value Indicators Overlay (Mastery Coin Dock, Legacy XP Ribbon, Treasury Balance Rail) */}
      <HudValueIndicatorsOverlay
        trackerState={trackerState}
        nowMs={nowMs}
        isPortrait={isPortrait}
        isAdmin={role === 'admin'}
        isMacroFishing={isMacroFishing}
        profileExpanded={false}
        zoomOpen={zoomOpen}
        worldKind={worldKind}
        connected={connected}
        topLeftTriggerRef={topLeftTriggerRef}
        topRightControlsRef={topRightControlsRef}
        drawerShellRef={drawerShellRef}
        centerObstaclesRef={centerObstaclesRef}
        onInspectMastery={handleInspectMastery}
      />

      {/* Active Timed Culinary Buffs + Toast + Inspector */}
      <div
        ref={centerObstaclesRef}
        className="mb-auto mt-2 sm:mt-3 flex flex-col items-center gap-2 pointer-events-none"
      >
        {liveBuffs.length > 0 && (
          <div className="hud-glass-surface hud-glass-surface--emerald flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1 text-[10px] font-mono-num text-[#6ee7b7]">
            {liveBuffs.map((b) => {
              const remSec = Math.max(0, Math.ceil((b.expiresAt - nowMs) / 1000));
              const m = Math.floor(remSec / 60);
              const s = String(remSec % 60).padStart(2, '0');
              return (
                <span key={b.buffType} className="font-bold">
                  {b.label} +{b.bonusPct}% ({m}:{s})
                </span>
              );
            })}
          </div>
        )}

        {toastMessage && (
          <div className="hud-glass-surface hud-glass-surface--gold text-[#fde68a] text-xs font-semibold px-3.5 py-1.5">
            {toastMessage}
          </div>
        )}
        <TileInspectModal
          inspectInfo={inspectInfo}
          playerId={playerId}
          role={role}
          adminWorldEdit={adminWorldEdit}
          worldName={worldName}
          worldOwnerId={worldOwnerId}
          worldXp={worldXp}
          worldLevel={worldLevel}
          worldCoreTokens={worldCoreTokens}
          worldHasVaultboxExpansion={worldHasVaultboxExpansion}
          playerCount={playerCount}
          coords={coords}
          alterbits={alterbits}
          pixobytes={pixobytes}
          nowMs={nowMs}
          gameConfig={gameConfig}
          inventory={inventory}
          onDismissInspect={onDismissInspect}
          currentWorld={currentWorld}
          onStartWorldCoreVaultboxPlacement={onStartWorldCoreVaultboxPlacement}
          onInspectTileCoords={onInspectTileCoords}
          onStartMatteragenRelocatePick={onStartMatteragenRelocatePick}
        />
      </div>

      {/* Bottom Perimeter: Temporarily hidden during active fishing (WAITING -> LAND_READY) to clear space for fishing controls.
          - Portrait Mode: Toolbar anchored at the bottom (order-2) retaining full Landscape scaling; Touch Controls elevated directly on top of the toolbar (order-1, tight 4px gap).
          - Landscape Mode: Single bottom row [Left Controls (order-1)] — [Center Toolbar (order-2)] — [Right Controls (order-3)]. */}
      {!isFishingActive && (
      <div
        data-testid="hud-bottom-perimeter"
        data-orientation={activeOrientation}
        className={
          isPortrait
            ? 'flex flex-col items-stretch justify-end gap-1'
            : 'flex flex-row items-end justify-between gap-2'
        }
      >
        {/* Center Hotbar / Toolbar (Bottom-most in Portrait [order-2], Center in Landscape [order-2]; retains identical Landscape scaling in both states) */}
        <div
          data-testid="hud-toolbar-container"
          className="pointer-events-auto order-2 flex flex-col items-center gap-1 self-center max-w-full"
        >
          {(selectedDef || (role === 'admin' && adminWorldEdit)) && (
            <div className="alteria-wallet-frame !rounded-[7px] text-[10px] font-bold text-[#ecf6ff] px-2.5 py-[3px] whitespace-nowrap max-w-[92vw] truncate">
              {selectedDef ? selectedDef.name : 'System Edit Mode'}
              {role === 'admin' && adminWorldEdit && (
                <span className="text-[#fde68a] font-bold">
                  {' '}
                  · SysEdit Active
                </span>
              )}
            </div>
          )}
          <div
            data-testid="hud-hotbar"
            className="alteria-hotbar-tray hud-hotbar-tray flex items-center gap-1 p-1.5 max-w-full overflow-x-auto"
          >
            {hotbarItemIds.map((itemId, idx) => {
              const isPrimarySlot = idx === 0;
              const primaryBaseToolId = isWearableHandTool(equipped.hand)
                ? equipped.hand!
                : ITEM_IDS.FIST;
              const effectiveId = isPrimarySlot
                ? selectedItemId === ITEM_IDS.WRENCH
                  ? ITEM_IDS.WRENCH
                  : primaryBaseToolId
                : itemId;
              const def = getItemDef(effectiveId);
              const invSlot = inventory.find((s) => s.itemId === effectiveId);
              const isExemptTool =
                isPrimarySlot ||
                effectiveId === ITEM_IDS.FIST ||
                effectiveId === ITEM_IDS.WRENCH;
              const qty = isExemptTool ? null : getQty(effectiveId);
              const active = isPrimarySlot
                ? selectedItemId === primaryBaseToolId || selectedItemId === ITEM_IDS.WRENCH
                : selectedItemId === effectiveId;
              const hasDurability =
                typeof invSlot?.maxDurability === 'number' && invSlot.maxDurability > 0;
              const durRatio = hasDurability
                ? Math.max(
                    0,
                    Math.min(
                      1,
                      (invSlot!.durability ?? invSlot!.maxDurability!) / invSlot!.maxDurability!
                    )
                  )
                : 1;
              const primaryToolLabel = getItemDef(primaryBaseToolId)?.name ?? 'Fist';
              return (
                <button
                  key={`${idx}-${effectiveId}`}
                  type="button"
                  tabIndex={-1}
                  data-testid={`hotbar-slot-${idx + 1}`}
                  aria-label={
                    isPrimarySlot
                      ? `Slot 1: ${
                          selectedItemId === ITEM_IDS.WRENCH
                            ? `Wrench (Tap again for ${primaryToolLabel})`
                            : `${primaryToolLabel} (Tap again for Wrench)`
                        }`
                      : `Slot ${idx + 1}: ${def?.name ?? 'Empty'}`
                  }
                  title={
                    isPrimarySlot
                      ? `${def?.name ?? primaryToolLabel} · Tap while active to toggle ${primaryToolLabel}/Wrench`
                      : def
                        ? `${def.name}${qty !== null ? ` (${formatHudNumber(qty)})` : ''}`
                        : `Slot ${idx + 1}: Empty`
                  }
                  onPointerDown={(e) => {
                    if (!isPrimarySlot) return;
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    const eligible = primaryHoldEligibleRef.current;
                    if (!eligible || !equippedHandRef.current) return;
                    if (
                      primaryHoldStateRef.current.activePointerId !== null &&
                      primaryHoldStateRef.current.activePointerId !== e.pointerId
                    ) {
                      return;
                    }
                    const started = beginPrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId,
                      performance.now(),
                      true
                    );
                    primaryHoldStateRef.current = started;
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, true));

                    stopPrimaryHoldTimers();
                    const tickHold = () => {
                      const res = advancePrimaryHold(
                        primaryHoldStateRef.current,
                        performance.now(),
                        primaryHoldEligibleRef.current
                      );
                      primaryHoldStateRef.current = res.state;
                      if (res.triggeredUnequip && equippedHandRef.current) {
                        stopPrimaryHoldTimers();
                        setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                        onEquipWearable(equippedHandRef.current);
                        return;
                      }
                      if (res.state.activePointerId !== null && !res.state.completed) {
                        setPrimaryHoldProgress(computePrimaryHoldProgress(res.state.elapsedMs, true));
                        primaryHoldRafRef.current = window.requestAnimationFrame(tickHold);
                      }
                    };
                    primaryHoldRafRef.current = window.requestAnimationFrame(tickHold);
                    primaryHoldTimerRef.current = window.setTimeout(() => {
                      tickHold();
                    }, HOTBAR_PRIMARY_HOLD_MS + 4);
                  }}
                  onPointerUp={(e) => {
                    if (!isPrimarySlot) return;
                    if (primaryHoldStateRef.current.activePointerId !== e.pointerId) return;
                    stopPrimaryHoldTimers();
                    const rel = releasePrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId,
                      performance.now(),
                      primaryHoldEligibleRef.current
                    );
                    primaryHoldStateRef.current = rel.state;
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                    if (rel.triggeredUnequip && equippedHandRef.current) {
                      onEquipWearable(equippedHandRef.current);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (!isPrimarySlot) return;
                    if (primaryHoldStateRef.current.activePointerId !== e.pointerId) return;
                    stopPrimaryHoldTimers();
                    primaryHoldStateRef.current = cancelPrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId
                    );
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                  }}
                  onPointerCancel={(e) => {
                    if (!isPrimarySlot) return;
                    if (primaryHoldStateRef.current.activePointerId !== e.pointerId) return;
                    stopPrimaryHoldTimers();
                    primaryHoldStateRef.current = cancelPrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId
                    );
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (isPrimarySlot) {
                      const { suppressed, state: nextHoldState } = consumePrimaryClickSuppression(
                        primaryHoldStateRef.current
                      );
                      primaryHoldStateRef.current = nextHoldState;
                      if (suppressed) {
                        return;
                      }
                      if (onTapPrimarySlot) onTapPrimarySlot();
                      else
                        onSelectItem(
                          selectedItemId === primaryBaseToolId ? ITEM_IDS.WRENCH : primaryBaseToolId
                        );
                      return;
                    }
                    setAssignSlot(idx);
                    if (effectiveId !== ITEM_IDS.AIR) onSelectItem(effectiveId);
                  }}
                  className={`pixel-slot ${resolvePixelSlotStateClass({
                    isEmpty: effectiveId === ITEM_IDS.AIR,
                    isActive: active,
                    isWrench: effectiveId === ITEM_IDS.WRENCH,
                  })} relative w-[44px] h-[44px] sm:w-[51px] sm:h-[51px] shrink-0 flex flex-col items-center justify-center touch-none select-none cursor-pointer transition-transform ${
                    active ? '-translate-y-0.5' : ''
                  }`}
                >
                  {isPrimarySlot && primaryHoldEligible && primaryHoldProgress.active && (
                    <svg
                      viewBox="0 0 24 24"
                      shapeRendering="crispEdges"
                      data-testid="hotbar-slot-1-unequip-ring"
                      data-progress={primaryHoldProgress.pct}
                      data-segments={primaryHoldProgress.activeSegments}
                      className="pointer-events-none absolute inset-0 w-full h-full z-20"
                      aria-hidden="true"
                    >
                      {PRIMARY_HOLD_RADIAL_SEGMENTS.map((seg, sIdx) => {
                        const lit = sIdx < primaryHoldProgress.activeSegments;
                        const isLead = lit && sIdx === primaryHoldProgress.activeSegments - 1;
                        const fill = !lit
                          ? 'rgba(6, 13, 27, 0.72)'
                          : primaryHoldProgress.phaseColor === 'gold' || sIdx >= 6
                            ? isLead
                              ? '#fef08a'
                              : '#facc15'
                            : isLead
                              ? '#bae6fd'
                              : '#38bdf8';
                        return (
                          <rect
                            key={sIdx}
                            x={seg.x}
                            y={seg.y}
                            width={seg.w}
                            height={seg.h}
                            fill={fill}
                          />
                        );
                      })}
                    </svg>
                  )}
                  {effectiveId !== ITEM_IDS.AIR && (
                    <img
                      src={getItemIconUrl(effectiveId)}
                      alt={def?.name ?? 'Item'}
                      className="pixelated shrink-0 w-[29px] h-[29px]"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  {isPondRodItemId(effectiveId) && (() => {
                    const rodLv = Math.max(1, Math.min(10, invSlot?.rodLevel ?? 1));
                    const rodMk = Math.max(1, Math.min(5, invSlot?.rodUpgradeRank ?? 1)) as RodMkRank;
                    const roman = ['I', 'II', 'III', 'IV', 'V'][rodMk - 1] ?? 'I';
                    const ready = isRodUpgradeReady(rodLv, rodMk);
                    return (
                      <>
                        <span
                          className={`pointer-events-none absolute bottom-[2px] left-[2px] px-[3px] py-[0.5px] rounded-[2px] text-[6.5px] font-mono-num font-black leading-none border ${
                            rodMk >= 5
                              ? 'bg-[#3b2905]/95 text-[#fde047] border-[#facc15]/80'
                              : 'bg-[#081224]/92 text-[#7dd3fc] border-[#38bdf8]/55'
                          }`}
                        >
                          Mk {roman}
                        </span>
                        <span className="pointer-events-none absolute top-[2px] right-[2px] px-[2.5px] py-[0.5px] rounded-[2px] bg-[#081224]/90 text-[6.5px] font-mono-num font-bold text-[#cbd5e1] leading-none">
                          L{rodLv}
                        </span>
                        {ready && (
                          <span
                            title="Masterwork Upgrade Ready at Fishing Station!"
                            className="pointer-events-none absolute top-[2px] left-[2px] w-2 h-2 rounded-full bg-[#34d399] border border-[#052e16] animate-pulse shadow-[0_0_6px_rgba(52,211,153,0.9)]"
                          />
                        )}
                      </>
                    );
                  })()}
                  {qty !== null && !hasDurability && (
                    <span
                      data-testid={`hotbar-item-qty-${idx + 1}`}
                      className="alteria-qty-tag absolute bottom-[2px] right-[2px] px-[4px] py-[1px] text-[8px] font-mono-num font-bold text-[#ecf6ff] leading-none"
                    >
                      {formatHudNumber(qty)}x
                    </span>
                  )}
                  {hasDurability && (
                    <div className="absolute inset-x-1 bottom-0.5 h-1 rounded-[3px] bg-[#060d1b] border border-[#284a70]/60 overflow-hidden">
                      <div
                        className={`h-full ${
                          durRatio > 0.4 ? 'bg-[#34d399]' : durRatio > 0.15 ? 'bg-[#f5b942]' : 'bg-[#f87171]'
                        }`}
                        style={{ width: `${Math.round(durRatio * 100)}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
            <div className="h-7 w-[2px] rounded-[2px] bg-[#38bdf8]/25 mx-0.5 shrink-0" />
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-backpack-button"
              aria-label="Backpack Inventory Toggle"
              aria-expanded={activePanel === 'backpack'}
              onClick={(e) => {
                e.currentTarget.blur();
                setActivePanel((cur) => (cur === 'backpack' ? 'none' : 'backpack'));
              }}
              className={`hud-glass-btn relative w-[50px] h-[50px] sm:w-[56px] sm:h-[56px] shrink-0 flex flex-col items-center justify-center gap-0.5 touch-none select-none cursor-pointer ${
                activePanel === 'backpack'
                  ? 'hud-glass-btn--gold is-active'
                  : 'hud-glass-btn--cyan'
              }`}
            >
              <img
                src={
                  activePanel === 'backpack'
                    ? '/assets/ui/hud/hud-icon-bag-open.png'
                    : '/assets/ui/hud/hud-icon-bag.png'
                }
                alt=""
                aria-hidden="true"
                draggable={false}
                className="hud-pixel-art w-6 h-6 sm:w-7 sm:h-7 shrink-0 select-none"
              />
              <span
                className={`text-[8px] font-display font-bold uppercase tracking-wide leading-none hud-pixel-text-shadow ${
                  activePanel === 'backpack' ? 'text-[#fde68a]' : 'text-[#ecf6ff]'
                }`}
              >
                Bag
              </span>
            </button>
          </div>
        </div>

        {/* Touch Controls: Elevated directly on top of the toolbar in Portrait (order-1); split left/right of Hotbar in Landscape */}
        <div
          data-testid="hud-touch-controls-row"
          className={
            isPortrait
              ? 'order-1 w-full flex items-end justify-between gap-2'
              : 'contents'
          }
        >
          {/* Left Touch Movement Controls */}
          <div className={`${isPortrait ? '' : 'order-1'} flex-1 flex items-end justify-start`}>
            {touchEnabled && (
              <div
                className={`pointer-events-auto flex items-center ${
                  isPortrait ? 'gap-1.5' : 'gap-2'
                }`}
                data-testid="touch-left-controls"
              >
                <button
                  type="button"
                  aria-label="Move Left"
                  onPointerDown={(e) => {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture failure
                    }
                    if (activePanel === 'profile') setActivePanel('none');
                    setPressedMove((prev) => ({ ...prev, left: true }));
                    onTouchMove('left', true);
                  }}
                  onPointerUp={() => {
                    setPressedMove((prev) => ({ ...prev, left: false }));
                    onTouchMove('left', false);
                  }}
                  onPointerCancel={() => {
                    setPressedMove((prev) => ({ ...prev, left: false }));
                    onTouchMove('left', false);
                  }}
                  className={`${
                    isPortrait ? 'w-14 h-14' : 'w-[66px] h-[66px]'
                  } flex items-center justify-center touch-none select-none cursor-pointer transition-transform active:scale-[0.96]`}
                >
                  <PixelMoveArrowTexture direction="left" pressed={pressedMove.left} />
                </button>
                <button
                  type="button"
                  aria-label="Move Right"
                  onPointerDown={(e) => {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture failure
                    }
                    if (activePanel === 'profile') setActivePanel('none');
                    setPressedMove((prev) => ({ ...prev, right: true }));
                    onTouchMove('right', true);
                  }}
                  onPointerUp={() => {
                    setPressedMove((prev) => ({ ...prev, right: false }));
                    onTouchMove('right', false);
                  }}
                  onPointerCancel={() => {
                    setPressedMove((prev) => ({ ...prev, right: false }));
                    onTouchMove('right', false);
                  }}
                  className={`${
                    isPortrait ? 'w-14 h-14' : 'w-[66px] h-[66px]'
                  } flex items-center justify-center touch-none select-none cursor-pointer transition-transform active:scale-[0.96]`}
                >
                  <PixelMoveArrowTexture direction="right" pressed={pressedMove.right} />
                </button>
              </div>
            )}
          </div>

          {/* Right Touch Punch Joystick & Jump Button */}
          <div className={`${isPortrait ? '' : 'order-3'} flex-1 flex items-end justify-end`}>
            {touchEnabled && (
              <div
                className={`pointer-events-auto flex items-end ${
                  isPortrait ? 'gap-1.5' : 'gap-2'
                }`}
                data-testid="touch-right-controls"
              >
                <PunchJoystick
                  selectedItemId={selectedItemId}
                  isPortrait={isPortrait}
                  onChange={(active, dx, dy) => {
                    if (active && activePanel === 'profile') setActivePanel('none');
                    onTouchPunchStick(active, dx, dy);
                  }}
                />
                <button
                  type="button"
                  aria-label="Jump"
                  onPointerDown={(e) => {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture failure
                    }
                    if (activePanel === 'profile') setActivePanel('none');
                    setPressedMove((prev) => ({ ...prev, jump: true }));
                    onTouchJump(true);
                  }}
                  onPointerUp={() => {
                    setPressedMove((prev) => ({ ...prev, jump: false }));
                    onTouchJump(false);
                  }}
                  onPointerCancel={() => {
                    setPressedMove((prev) => ({ ...prev, jump: false }));
                    onTouchJump(false);
                  }}
                  className={`${
                    isPortrait ? 'w-14 h-14' : 'w-[66px] h-[66px]'
                  } flex items-center justify-center touch-none select-none cursor-pointer transition-transform active:scale-[0.96]`}
                >
                  <PixelJumpActionTexture pressed={pressedMove.jump} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Connected Inventory UI: Backpack Layer <-> Player Wardrobe Panel */}
      {activePanel === 'backpack' && (
        <InventoryDrawerModal
          isPortrait={isPortrait}
          touchEnabled={touchEnabled}
          role={role}
          gems={gems}
          gameConfig={gameConfig}
          inventory={inventory}
          equipped={equipped}
          hotbarItemIds={hotbarItemIds}
          selectedItemId={selectedItemId}
          assignSlot={assignSlot}
          maxInventorySlots={maxInventorySlots}
          onSelectItem={onSelectItem}
          onAssignHotbar={onAssignHotbar}
          onChangeAssignSlot={setAssignSlot}
          onEquipWearable={onEquipWearable}
          onUseConsumable={onUseConsumable}
          onDropInventoryItem={onDropInventoryItem}
          onUpgradeInventorySlots={onUpgradeInventorySlots}
          onAdminAction={onAdminAction}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Player Profile Drawer Modal (opened via Top-Left Player Profile Plate) */}
      {activePanel === 'profile' && (
        <ProfileDrawerModal
          expanded={true}
          onToggleExpand={() => setActivePanel('none')}
          isPortrait={isPortrait}
          playerId={playerId}
          playerName={playerName}
          role={role}
          worldOwner={worldOwner}
          level={level}
          xp={xp}
          nextXp={nextXp}
          gems={gems}
          alterbits={alterbits ?? 0}
          pixobytes={pixobytes ?? 0}
          cropMasteryXp={cropMasteryXp ?? 0}
          cropMasteryLevel={cropMasteryLevel ?? 1}
          farmablockMasteryXp={farmablockMasteryXp ?? 0}
          farmablockMasteryLevel={farmablockMasteryLevel ?? 1}
          gameConfig={gameConfig}
          inventory={inventory}
          equipped={equipped}
          stats={stats}
          claimedAchievements={claimedAchievements}
          onClaimAchievement={onClaimAchievement}
          onEquipWearable={onEquipWearable}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Public Player Profile Modal (opened via Wrench click on nearby player) */}
      {publicProfile && (
        <div
          data-testid="public-profile-modal"
          className="pointer-events-auto fixed inset-0 z-30 bg-[#040814]/76 flex items-center justify-center p-3"
        >
          <div
            className={`w-full max-w-xs pixel-box p-3 flex flex-col gap-2.5 text-[#ecf6ff] ${
              publicProfile.role === 'admin' ? 'hud-admin-frame' : ''
            }`}
          >
            <div
              className={`-mx-3 -mt-3 px-3 py-2 flex items-center justify-between gap-2 rounded-t-[8px] border-b ${
                publicProfile.role === 'admin'
                  ? 'border-[#f5b942]/45 bg-[#2a1a08]/75'
                  : 'pixel-box-header'
              }`}
            >
              <div
                className={`rounded-[7px] px-2.5 py-1 flex-1 min-w-0 flex items-center justify-between gap-1.5 ${
                  publicProfile.role === 'admin' ? 'hud-admin-namebox' : 'hud-metallic-player'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <RoleBadgeIcon
                    kind={publicProfile.role === 'admin' ? 'admin' : 'guest'}
                    className="w-6 h-6 shrink-0"
                  />
                  <h2
                    className={`hud-nameplate-text text-[18px] font-bold tracking-tight leading-none truncate ${
                      publicProfile.role === 'admin' ? 'text-[#fde047]' : 'text-[#ffffff]'
                    }`}
                  >
                    {publicProfile.playerName}
                  </h2>
                </div>
                <span className="px-1.5 py-0.5 rounded-[5px] bg-[#060d1b]/90 border border-[#38bdf8]/45 text-[9px] font-bold text-[#ecf6ff] shrink-0">
                  {publicProfile.role === 'admin' ? 'ADMIN' : 'EXPLORER'}
                </span>
              </div>
              <WindowCloseButton
                size="sm"
                testId="public-profile-close-btn"
                ariaLabel="Close Player Profile"
                onClick={() => onDismissPublicProfile?.()}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#7dd3fc] uppercase font-bold">Player Level</div>
                <div className="font-mono-num font-bold text-[#ecf6ff]">
                  LVL {formatHudNumber(publicProfile.level)}
                </div>
              </div>
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#7dd3fc] uppercase font-bold">Achievements</div>
                <div className="font-mono-num font-bold text-[#fde68a]">
                  {publicProfile.claimedAchievementsCount}/{publicProfile.totalAchievementsCount}
                </div>
              </div>
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#6ee7b7] uppercase font-bold">Crop Mastery</div>
                <div className="font-mono-num font-bold text-[#6ee7b7]">
                  LVL {formatHudNumber(publicProfile.cropMasteryLevel)}
                </div>
              </div>
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#7dd3fc] uppercase font-bold">Farmablock Mastery</div>
                <div className="font-mono-num font-bold text-[#7dd3fc]">
                  LVL {formatHudNumber(publicProfile.farmablockMasteryLevel)}
                </div>
              </div>
            </div>

            {publicProfile.ownedWorldName && (
              <div className="pixel-slot p-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="text-[9px] text-[#96b7d8] uppercase">Personal World</div>
                  <div className="font-bold text-[#fde68a] truncate">
                    {publicProfile.ownedWorldName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onJoinWorld(publicProfile.ownedWorldName!);
                    onDismissPublicProfile?.();
                  }}
                  className="pixel-btn pixel-btn-primary !py-1 !px-2.5 !text-[10px] shrink-0"
                >
                  Visit
                </button>
              </div>
            )}

            {publicProfile.playerId !== playerId &&
              !friends.some((f) => f.id === publicProfile.playerId) && (
                <button
                  type="button"
                  onClick={() => {
                    onFriendAction('send_request', publicProfile.playerName);
                  }}
                  className="pixel-btn pixel-btn-emerald w-full !py-1.5 !text-[10px]"
                >
                  Add Friend
                </button>
              )}
          </div>
        </div>
      )}



      {/* Redesigned In-Game Menu Modal (Memoized Sub-Panel) */}
      {mode === 'paused' && (
        <PauseMenuModal
          worldName={worldName}
          ownedWorldName={ownedWorldName}
          playerId={playerId}
          playerName={playerName}
          worldOwner={worldOwner}
          playerCount={playerCount}
          level={level}
          xp={xp}
          gems={gems}
          alterbits={alterbits}
          pixobytes={pixobytes}
          cropMasteryXp={cropMasteryXp}
          cropMasteryLevel={cropMasteryLevel}
          farmablockMasteryXp={farmablockMasteryXp}
          farmablockMasteryLevel={farmablockMasteryLevel}
          gameConfig={gameConfig}
          inventory={inventory}
          equipped={equipped}
          stats={stats}
          claimedAchievements={claimedAchievements}
          friends={friends}
          incomingRequests={incomingRequests}
          role={role}
          adminWorldEdit={Boolean(adminWorldEdit)}
          friendsCount={friends.length}
          incomingRequestsCount={incomingRequests.length}
          showPanelView={showPanelView}
          touchEnabled={touchEnabled}
          muted={muted}
          hapticsEnabled={hapticsEnabled}
          isFullscreen={isFullscreen}
          showGhostPreview={Boolean(showGhostPreview)}
          showReachRing={Boolean(showReachRing)}
          onResume={onResume}
          onRespawn={onRespawn}
          onOpenPanel={(panel) => {
            if (panel === 'admin') {
              onOpenDeveloperTools?.();
            } else {
              setActivePanel(panel);
            }
          }}
          onOpenMarketplace={onOpenMarketplace}
          onClaimAchievement={onClaimAchievement}
          onEquipWearable={onEquipWearable}
          onFriendAction={onFriendAction}
          onJoinWorld={onJoinWorld}
          onEnterMyWorld={onEnterMyWorld}
          onTogglePanelView={() => setShowPanelView((v) => !v)}
          onToggleTouch={onToggleTouch}
          onToggleMute={onToggleMute}
          onToggleHaptics={onToggleHaptics}
          onToggleFullscreen={() => void toggleFullscreen()}
          onToggleGhostPreview={onToggleGhostPreview}
          onToggleReachRing={onToggleReachRing}
          onToggleAdminWorldEdit={onToggleAdminWorldEdit}
          onOpenLeaderboard={onOpenLeaderboard}
          onReturnToHub={onReturnToHub}
          onLeaveWorld={onLeaveWorld}
        />
      )}

      {/* WorldCore Lv.7 Vaultbox Interactive Placement Prompt */}
      {vaultboxPlacementActive && (
        <div
          data-testid="vaultbox-placement-banner"
          className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-30 hud-glass-surface hud-glass-surface--emerald px-3.5 py-2 flex items-center gap-3"
        >
          <span className="text-xs font-bold text-[#6ee7b7]">
            {currentWorld && isHomeworldV2(currentWorld)
              ? 'Tap any highlighted green tile inside your Homeworld building area to place Vaultbox'
              : 'Tap any highlighted green tile within 5 tiles of WorldCore to place Vaultbox'}
          </span>
          <button
            type="button"
            data-testid="vaultbox-placement-cancel"
            onClick={() => onCancelWorldCoreVaultboxPlacement?.()}
            className="pixel-btn pixel-btn-danger !py-1 !px-2.5 !text-[10px] shrink-0"
          >
            Cancel
          </button>
        </div>
      )}



      {/* Matteragen Atomic Relocation Interactive Prompt */}
      {matteragenRelocateActive && (
        <div
          data-testid="matteragen-relocate-banner"
          className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-30 hud-glass-surface hud-glass-surface--emerald px-3.5 py-2 flex items-center gap-3"
        >
          <span className="text-xs font-bold text-[#5eead4]">
            Tap any highlighted emerald tile to relocate Matteragen (preserves all upgrades)
          </span>
          <button
            type="button"
            data-testid="matteragen-relocate-cancel"
            onClick={() => onCancelMatteragenRelocate?.()}
            className="pixel-btn pixel-btn-danger !py-1 !px-2.5 !text-[10px] shrink-0"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Watering Can Charge Pill */}
      {selectedItemId === ITEM_IDS.POND_WATERING_CAN && mode === 'playing' && (
        <div
          data-testid="watering-can-pill"
          className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-30 hud-glass-surface hud-glass-surface--cyan flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-[#e0f2fe]"
        >
          <PixelWaterDropIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono-num tabular-nums">
            {wateringCanCharges} / {WATERING_CAN_MAX_CHARGES}
          </span>
          <span className="text-[10px] font-normal text-[#93c5fd]">
            {wateringCanCharges > 0 ? 'Tap soil to water' : 'Tap Pond Water to fill'}
          </span>
        </div>
      )}

      {/* Pond Rod Bait Selector Pill */}
      {isPondRodItemId(selectedItemId) &&
        mode === 'playing' &&
        (!fishingSnapshot || fishingSnapshot.phase === 'IDLE_READY') &&
        !caughtFishSummary && (
          <div
            data-testid="rod-bait-pill"
            className="pointer-events-auto fixed bottom-24 left-1/2 -translate-x-1/2 z-30 hud-glass-surface hud-glass-surface--cyan flex items-center gap-1.5 px-2.5 py-1.5 max-w-[94vw] overflow-x-auto text-[11px] font-bold text-[#e0f2fe]"
          >
            <span className="text-[10px] uppercase tracking-wider text-cyan-200/80 pr-1 shrink-0">
              Bait:
            </span>
            <button
              type="button"
              data-testid="rod-bait-none"
              onClick={() => onSelectPondBait?.(null)}
              className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 cursor-pointer transition-colors ${
                !(selectedBaitItemId ?? selectedBaitId)
                  ? 'border-cyan-300 bg-cyan-500/30 text-white'
                  : 'border-white/15 bg-black/30 text-slate-300 hover:bg-white/10'
              }`}
            >
              No Bait
            </button>
            {POND_BAIT_SPECS.map((bait) => {
              const slot = inventory.find((s) => s.itemId === bait.itemId);
              const qty = slot?.qty ?? 0;
              if (qty <= 0) return null;
              const isSelected = (selectedBaitItemId ?? selectedBaitId) === bait.itemId;
              return (
                <button
                  key={bait.itemId}
                  type="button"
                  data-testid={`rod-bait-${bait.itemId}`}
                  onClick={() => onSelectPondBait?.(bait.itemId)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-emerald-300 bg-emerald-500/30 text-white'
                      : 'border-white/15 bg-black/30 text-cyan-100 hover:bg-white/10'
                  }`}
                  title={bait.name}
                >
                  <img
                    src={getItemIconUrl(bait.itemId)}
                    alt={bait.name}
                    className="w-3.5 h-3.5 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <span className="font-mono-num tabular-nums">×{qty}</span>
                </button>
              );
            })}
          </div>
        )}

      {/* Full Fishing Minigame HUD (Stamina Drain Slide Lever + Daze Rotary Reeler + Strike/Land) */}
      {fishingSnapshot && (
        <FishingMinigameHud
          snapshot={fishingSnapshot}
          rodEquipped={Boolean(
            isPondRodItemId(selectedItemId) ||
              selectedDef?.toolKind === 'rod' ||
              (equipped.hand &&
                (isPondRodItemId(equipped.hand) || getItemDef(equipped.hand)?.toolKind === 'rod'))
          )}
          inventory={inventory}
          selectedBaitId={selectedBaitId ?? selectedBaitItemId}
          fishingSystem={undefined}
          isPortrait={isPortrait}
          touchEnabled={touchEnabled}
          onSelectBait={onSelectBait ?? (() => {})}
          onInputLeftChange={onFishingInputLeft ?? (() => {})}
          onInputRightChange={onFishingInputRight ?? (() => {})}
          onSteerAxisChange={onFishingSteerAxis}
          onReticlePullTarget={onFishingPullTarget}
          onReelerDragBegin={onFishingReelerDragBegin}
          onReelerPointerSample={onFishingReelerPointer}
          onReelerDragEnd={onFishingReelerDragEnd}
          onReelerHoldKeyChange={onFishingReelerHoldKeyChange}
          onActionPress={onFishingActionPress ?? (() => {})}
          onCancelWaiting={onFishingCancelWaiting ?? (() => {})}
          onSubscribeFrame={onSubscribeFishingFrame}
          caughtFishSummary={caughtFishSummary}
          onDismissCaughtFish={onDismissCaughtFish}
        />
      )}

      {/* Compact Leap-Apex Catch Card (fallback only when rich showcase modal is not active) */}
      {!caughtFishSummary && pondCatchCard && onDismissPondCatchCard && (
        <FishingCatchCard data={pondCatchCard} onDismiss={onDismissPondCatchCard} />
      )}
    </div>
  );
};
