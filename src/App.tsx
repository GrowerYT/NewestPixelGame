import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud.tsx';
import {
  DeveloperToolPanelModal,
  type AdminActionPayload,
} from './components/hud/DeveloperToolPanelModal.tsx';
import { ModeSelection } from './components/ModeSelection.tsx';
import { TitleScreen } from './components/TitleScreen.tsx';
import type { HubPageId } from './components/hub/hubLogic.ts';
import {
  applyDirectHotbarAssignment,
  DEFAULT_HOTBAR_LENGTH,
} from './components/hud/hotbarAssign.ts';
import { createTransactionId, GameActionsProvider } from './contexts/GameActionsContext.tsx';
import { createFishingAudioHooks, soundEngine } from './game/audio.ts';
import { ITEM_IDS, type PlayerStatKey } from './game/catalog.ts';
import { TILE_SIZE } from './game/constants.ts';
import {
  cloneGameConfig,
  DEFAULT_GAME_CONFIG,
  type GameConfig,
} from './game/config.ts';
import {
  BlockgroveEngine,
  type SmartContextAction,
  type TileInspectInfo,
} from './game/engine.ts';
import { HapticFeedbackService } from './game/haptics.ts';
import type { FrameMetrics } from './game/motionSmoothing.ts';
import {
  GameSocketClient,
  type ClientMessage,
  type ExchangeSnapshot,
  type InventorySlot,
  type ServerMessage,
  type UserRole,
  type WorldSummary,
} from './game/network.ts';
import {
  localVirtualServer,
  SOLO_PROFILE_TOKEN,
  type BackupPreviewSummary,
  type SoloProfileRecord,
} from './game/offline/localVirtualServer.ts';
import {
  clampZoomMultiplier,
  DEFAULT_ZOOM_MULTIPLIER,
  useViewportOrientation,
} from './game/orientation.ts';
import type { EquippedWearables } from './game/pixelArt.ts';
import { measurePondInfo } from './game/fluids.ts';
import {
  FISH_ARCHETYPE_SPECS,
  HOTSPOT_BITE_WAIT_MULT,
  PERFECT_CATCH_THRESHOLD,
  computePondCombatStats,
  getPondFishSpec,
  isPondBaitItemId,
  isPondRodItemId,
  rollPondHookedFish,
  type PondTier,
  type RodMkRank,
} from './game/pondCatalog.ts';
import {
  FishingMinigameController,
  type FishingBitePayload,
  type FishingFishRarity,
  type FishingMinigameSnapshot,
  type FishingModifiers,
} from './game/fishing.ts';
import {
  DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD,
  type ReelerPointerSample,
} from './game/fishingReelerMath.ts';
import type { PondCatchCardData } from './components/hud/FishingCatchCard.tsx';
import type { CaughtFishSummary } from './components/hud/FishingMinigameHud.tsx';
import { isWearableHandTool } from './game/rules.ts';
import type { WorldState } from './game/worldGen.ts';

function pondDifficultyToRarity(difficulty: number): FishingFishRarity {
  if (difficulty >= 0.78) return 'legendary';
  if (difficulty >= 0.64) return 'epic';
  if (difficulty >= 0.48) return 'rare';
  if (difficulty >= 0.34) return 'uncommon';
  return 'common';
}

function buildPondCastConfig(
  world: WorldState | null,
  tx: number,
  ty: number,
  rodItemId: number,
  rodLevel: number,
  mkRank: RodMkRank,
  baitItemId: number | null,
  inHotspot: boolean
): {
  pondTier: PondTier;
  effectiveDepth: number;
  waitDurationSec: number;
  hookedFishItemId: number;
  hookedWeightGrams: number;
  bitePayload: FishingBitePayload;
  modifiers: FishingModifiers;
} {
  const pondInfo = world ? measurePondInfo(world, tx, ty) : { tier: 'shallow' as PondTier };
  const pondTier: PondTier = pondInfo.tier ?? 'shallow';
  const effectiveDepth = pondTier === 'grotto' ? 3 : pondTier === 'deep' ? 2 : 1;
  const hooked = rollPondHookedFish({
    pondTier,
    rodItemId,
    rodLevel,
    mkRank,
    baitItemId,
    inHotspot,
  });
  const { fish, weightGrams, sizeTier } = hooked;
  const fishRarity = pondDifficultyToRarity(fish.difficulty);
  const arch = FISH_ARCHETYPE_SPECS[fish.archetype];
  const combat = computePondCombatStats({
    fish,
    weightGrams,
    rodItemId,
    rodLevel,
    mkRank,
    baitItemId,
    inHotspot,
  });

  const bitePayload: FishingBitePayload = {
    kind: 'fish',
    itemId: fish.itemId,
    name: fish.name,
    depth: effectiveDepth,
    weightGrams,
    sizeTier,
    rarity: fishRarity,
    difficulty: fish.difficulty,
    fishRunBias: arch.runProbMult,
  };

  const modifiers: FishingModifiers = {
    target_zone_width: combat.targetZoneWidth,
    reticle_speed_multiplier: 0.92 + mkRank * 0.08 + (rodItemId === 1303 ? 0.35 : rodItemId === 1302 ? 0.18 : 0),
    fish_resistance_damping: 0.9 + mkRank * 0.08,
    progress_fill_rate: 0.95 + mkRank * 0.06,
    fish_move_speed: combat.fishMoveSpeed,
    fish_run_probability: combat.fishRunProbability,
    fish_movement_unpredictability: combat.fishMovementUnpredictability,
    strike_window_duration: 2.6,
    bite_wait_rate: inHotspot ? 1 / HOTSPOT_BITE_WAIT_MULT : 1.0,
    small_bite_sensitivity: 0.8,
    prevent_lure_stolen: true,
    rod_reel_strength: combat.rodReelStrength,
    rod_damage_power: combat.rodDamagePower,
    rod_line_tension_capacity: combat.rodLineTensionCapacity,
    fish_max_stamina: combat.fishMaxStamina,
    fish_max_health: combat.fishMaxHealth,
    fish_line_tension_depletion_rate: combat.fishLineTensionDepletionRate,
    fish_rarity: fishRarity,
    fish_daze_min_sec: combat.dazeMinSec,
    fish_daze_max_sec: combat.dazeMaxSec,
  };

  return {
    pondTier,
    effectiveDepth,
    waitDurationSec: combat.waitDurationSec,
    hookedFishItemId: fish.itemId,
    hookedWeightGrams: weightGrams,
    bitePayload,
    modifiers,
  };
}

export interface SystemLogEntry {
  id: string;
  text: string;
  tone: 'info' | 'gold' | 'emerald' | 'ruby';
  createdAt: number;
}

type AppStage = 'booting' | 'setup' | 'hub' | 'playing' | 'paused';

const EMPTY_STATS: Record<PlayerStatKey, number> = {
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

const EMPTY_EXCHANGE: ExchangeSnapshot = {
  listings: [],
  priceStats: {},
  totalWlBurned: 0,
  totalGemsCleared: 0,
};

const STORAGE_KEYS = {
  muted: 'alteria_solo_muted',
  touch: 'alteria_solo_touch',
  hotbar: 'alteria_solo_hotbar_v1',
  zoom: 'alteria_solo_zoom_v1',
  ghostPreview: 'alteria_solo_ghost_preview',
  reachRing: 'alteria_solo_reach_ring',
  showFpsHz: 'alteria_solo_show_fps_hz',
} as const;

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writeBoolPref(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function detectDefaultTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0
  );
}

function loadSavedHotbar(): number[] {
  const defaults = [
    ITEM_IDS.FIST,
    ITEM_IDS.GP_DIRT,
    ITEM_IDS.AIR,
    ITEM_IDS.AIR,
    ITEM_IDS.AIR,
  ];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.hotbar);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return defaults;
    const out = Array.from({ length: DEFAULT_HOTBAR_LENGTH }, (_, idx) => {
      const val = parsed[idx];
      return typeof val === 'number' && Number.isInteger(val) && val >= 0
        ? val
        : defaults[idx] ?? ITEM_IDS.AIR;
    });
    out[0] = ITEM_IDS.FIST;
    return out;
  } catch {
    return defaults;
  }
}

function loadSavedZoom(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.zoom);
    if (!raw) return DEFAULT_ZOOM_MULTIPLIER;
    return clampZoomMultiplier(Number(raw));
  } catch {
    return DEFAULT_ZOOM_MULTIPLIER;
  }
}

function triggerJsonDownload(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  const orientation = useViewportOrientation();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BlockgroveEngine | null>(null);
  const socketRef = useRef<GameSocketClient | null>(null);
  const hapticsRef = useRef<HapticFeedbackService | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  if (!hapticsRef.current) {
    hapticsRef.current = new HapticFeedbackService();
  }

  const [stage, setStage] = useState<AppStage>('booting');
  const [hubInitialTab, setHubInitialTab] = useState<HubPageId>('overview');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupSubmitting, setSetupSubmitting] = useState(false);

  const [profile, setProfile] = useState<SoloProfileRecord | null>(null);
  const [currentWorld, setCurrentWorld] = useState<WorldState | null>(null);
  const [worldSummaries, setWorldSummaries] = useState<WorldSummary[]>([]);
  const [gameConfig, setGameConfig] = useState<GameConfig>(() =>
    cloneGameConfig(DEFAULT_GAME_CONFIG)
  );
  const [connected, setConnected] = useState(false);

  const [coords, setCoords] = useState<{ tx: number; ty: number }>({ tx: 0, ty: 0 });
  const [hotbarItemIds, setHotbarItemIds] = useState<number[]>(() => loadSavedHotbar());
  const [selectedItemId, setSelectedItemId] = useState<number>(ITEM_IDS.FIST);
  const [inspectInfo, setInspectInfo] = useState<TileInspectInfo | null>(null);
  const [contextAction, setContextAction] = useState<SmartContextAction | null>(null);
  const [vaultboxPlacementActive, setVaultboxPlacementActive] = useState(false);
  const [matteragenRelocateActive, setMatteragenRelocateActive] = useState(false);
  const [pondCatchCard, setPondCatchCard] = useState<PondCatchCardData | null>(null);
  const [caughtFishSummary, setCaughtFishSummary] = useState<CaughtFishSummary | null>(null);
  const [selectedBaitItemId, setSelectedBaitItemId] = useState<number | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [systemLogs, setSystemLogs] = useState<SystemLogEntry[]>([]);

  const [muted, setMuted] = useState<boolean>(() => readBoolPref(STORAGE_KEYS.muted, false));
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(
    () => hapticsRef.current?.isEnabled() ?? true
  );
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() =>
    readBoolPref(STORAGE_KEYS.touch, detectDefaultTouch())
  );
  const [zoomMultiplier, setZoomMultiplier] = useState<number>(() => loadSavedZoom());
  const [showGhostPreview, setShowGhostPreview] = useState<boolean>(() =>
    readBoolPref(STORAGE_KEYS.ghostPreview, true)
  );
  const [showReachRing, setShowReachRing] = useState<boolean>(() =>
    readBoolPref(STORAGE_KEYS.reachRing, true)
  );
  const [showFpsHz, setShowFpsHz] = useState<boolean>(() =>
    readBoolPref(STORAGE_KEYS.showFpsHz, true)
  );
  const [adminWorldEdit, setAdminWorldEdit] = useState<boolean>(false);
  const [devPanelOpen, setDevPanelOpen] = useState<boolean>(false);
  const [frameMetrics, setFrameMetrics] = useState<FrameMetrics | null>(null);

  // Refs to avoid stale closures inside engine/socket callbacks
  const stageRef = useRef<AppStage>(stage);
  stageRef.current = stage;
  const profileRef = useRef<SoloProfileRecord | null>(profile);
  profileRef.current = profile;
  const worldRef = useRef<WorldState | null>(currentWorld);
  worldRef.current = currentWorld;
  const selectedItemIdRef = useRef<number>(selectedItemId);
  selectedItemIdRef.current = selectedItemId;
  const fpsHzDisplayRef = useRef<HTMLSpanElement | null>(null);
  const devPanelOpenRef = useRef<boolean>(devPanelOpen);
  devPanelOpenRef.current = devPanelOpen;
  const activeFishingCastRef = useRef<{
    tx: number;
    ty: number;
    rodItemId: number;
    baitItemId: number | null;
    baitAlreadyConsumed?: boolean;
    hookedFishItemId?: number;
    hookedWeightGrams?: number;
    inHotspot: boolean;
  } | null>(null);
  const reelerKeyHeldRef = useRef<boolean>(false);
  const catchHandoffTimerRef = useRef<number | null>(null);
  const fishingAccuracyRef = useRef<{ totalSec: number; overlapSec: number }>({
    totalSec: 0,
    overlapSec: 0,
  });
  const fishingControllerRef = useRef<FishingMinigameController | null>(null);
  if (!fishingControllerRef.current) {
    fishingControllerRef.current = new FishingMinigameController({
      hooks: createFishingAudioHooks({
        haptics: hapticsRef.current ?? undefined,
      }),
    });
  }
  const fishingInputRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const [fishingSnapshot, setFishingSnapshot] = useState<FishingMinigameSnapshot>(() =>
    fishingControllerRef.current!.getSnapshot()
  );
  const handleFishingActionPressRef = useRef<() => void>(() => {});
  const handleFishingCancelWaitingRef = useRef<() => void>(() => {});
  const handleReturnToHubRef = useRef<() => void>(() => {});

  const showToast = useCallback((text: string, durationMs = 2800) => {
    setToastMessage(text);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const pushSystemLog = useCallback(
    (text: string, tone: SystemLogEntry['tone'] = 'info') => {
      setSystemLogs((prev) => [
        ...prev.slice(-39),
        {
          id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text,
          tone,
          createdAt: Date.now(),
        },
      ]);
    },
    []
  );

  const sendMessage = useCallback((msg: ClientMessage) => {
    socketRef.current?.send(msg);
  }, []);

  const hydrateFromSnapshot = useCallback(async () => {
    const snap = await localVirtualServer.getSnapshot();
    setGameConfig(snap.gameConfig);
    setProfile(snap.profile);
    setCurrentWorld(snap.world);
    setWorldSummaries(localVirtualServer.listWorldSummaries());
    if (snap.profile) {
      const role: UserRole =
        snap.profile.developerModeEnabled || snap.profile.role === 'admin' ? 'admin' : 'player';
      engineRef.current?.setLocalIdentity(snap.profile.id, snap.profile.username, role);
      engineRef.current?.setLocalEquipped(snap.profile.equipped);
    }
    engineRef.current?.applyGameConfig(snap.gameConfig);
    return snap;
  }, []);

  const connectLocalSocket = useCallback(() => {
    let client = socketRef.current;
    if (!client) {
      client = new GameSocketClient();
      socketRef.current = client;
    }
    client.connectWithToken(SOLO_PROFILE_TOKEN);
  }, []);

  // Sync audio mute
  useEffect(() => {
    soundEngine.muted = muted;
    writeBoolPref(STORAGE_KEYS.muted, muted);
  }, [muted]);

  // Sync touch pref
  useEffect(() => {
    writeBoolPref(STORAGE_KEYS.touch, touchEnabled);
  }, [touchEnabled]);

  // Sync hotbar pref
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.hotbar, JSON.stringify(hotbarItemIds));
    } catch {
      // ignore
    }
  }, [hotbarItemIds]);

  // Sync canvas helpers & zoom
  useEffect(() => {
    engineRef.current?.setCanvasHelpers({ showGhostPreview, showReachRing });
    writeBoolPref(STORAGE_KEYS.ghostPreview, showGhostPreview);
    writeBoolPref(STORAGE_KEYS.reachRing, showReachRing);
  }, [showGhostPreview, showReachRing]);

  useEffect(() => {
    engineRef.current?.setZoomMultiplier(zoomMultiplier);
    try {
      window.localStorage.setItem(STORAGE_KEYS.zoom, String(zoomMultiplier));
    } catch {
      // ignore
    }
  }, [zoomMultiplier]);

  // Keep selected item synced with engine
  useEffect(() => {
    engineRef.current?.setSelectedItem(selectedItemId);
  }, [selectedItemId]);

  // Keep equipped pond rod Mk rank synced with engine for live Mk IV-V shimmer VFX
  useEffect(() => {
    const equippedHandId = profile?.equipped?.hand;
    const activeRodId = isPondRodItemId(selectedItemId)
      ? selectedItemId
      : equippedHandId && isPondRodItemId(equippedHandId)
        ? equippedHandId
        : null;
    if (!activeRodId) {
      engineRef.current?.setLocalRodMkRank(1);
      return;
    }
    const rodSlot = profile?.inventory.find((s) => s.itemId === activeRodId && s.qty > 0);
    engineRef.current?.setLocalRodMkRank(rodSlot?.rodUpgradeRank ?? 1);
  }, [selectedItemId, profile?.equipped?.hand, profile?.inventory]);

  // Persist FPS/Hz HUD preference and immediately sync live metrics text when shown
  useEffect(() => {
    writeBoolPref(STORAGE_KEYS.showFpsHz, showFpsHz);
    if (showFpsHz && fpsHzDisplayRef.current) {
      const m = engineRef.current?.getFrameMetrics();
      if (m && m.sampleCount > 0) {
        fpsHzDisplayRef.current.textContent = `${m.fps} FPS · ${m.displayHz}Hz`;
      }
    }
  }, [showFpsHz, stage]);

  // Flush local IndexedDB save when app/tab hides
  useEffect(() => {
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        void localVirtualServer.flush();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Mount Canvas2D engine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = new BlockgroveEngine(host, {
      onMoveSync: (pose) => {
        socketRef.current?.send({
          type: 'move',
          x: pose.x,
          y: pose.y,
          vx: pose.vx,
          vy: pose.vy,
          facing: pose.facing,
          grounded: pose.grounded,
          punching: pose.punching,
          placing: pose.placing,
        });
      },
      onPunchTile: (tx, ty, toolItemId, adminEdit) => {
        socketRef.current?.send({
          type: 'punch_tile',
          tx,
          ty,
          toolItemId,
          adminEdit,
        });
      },
      onPlaceTile: (tx, ty, itemId, adminEdit) => {
        socketRef.current?.send({
          type: 'place_tile',
          tx,
          ty,
          itemId,
          adminEdit,
        });
      },
      onPlowTile: (tx, ty, adminEdit) => {
        socketRef.current?.send({
          type: 'plow_tile',
          tx,
          ty,
          adminEdit,
        });
      },
      onPickupDrop: (dropId, x, y) => {
        socketRef.current?.send({
          type: 'pickup_drop',
          dropId,
          x,
          y,
        });
      },
      onInspectTile: (info) => {
        setInspectInfo(info);
      },
      onCoordsChange: (tx, ty) => {
        setCoords({ tx, ty });
      },
      onUseConsumable: (itemId, tx, ty) => {
        socketRef.current?.send({ type: 'use_consumable', itemId, tx, ty });
      },
      onApplyShifterOrb: (tx, ty, orbItemId) => {
        socketRef.current?.send({
          type: 'apply_shifter_orb',
          tx,
          ty,
          orbItemId,
        });
      },
      onUseDoor: (tx, ty) => {
        socketRef.current?.send({ type: 'use_door', tx, ty });
      },
      onUseEntrancePortal: () => {
        handleReturnToHubRef.current();
      },
      onPlaceWorldCoreVaultbox: (tx, ty) => {
        setVaultboxPlacementActive(false);
        engine.setVaultboxPlacementMode(false);
        socketRef.current?.send({
          type: 'tile_action',
          kind: 'unlock_worldcore_vaultbox',
          tx,
          ty,
          payload: {},
        });
      },
      onRelocateMatteragen: (srcTx, srcTy, dstTx, dstTy) => {
        setMatteragenRelocateActive(false);
        engine.setMatteragenRelocateMode(null);
        socketRef.current?.send({
          type: 'relocate_matteragen',
          tx: srcTx,
          ty: srcTy,
          targetTx: dstTx,
          targetTy: dstTy,
        });
      },
      onSystemNotice: (text, tone) => {
        pushSystemLog(text, tone);
        showToast(text);
      },
      onContextActionChange: (action) => {
        setContextAction(action);
      },
      onFrameMetrics: (metrics) => {
        if (fpsHzDisplayRef.current) {
          fpsHzDisplayRef.current.textContent = `${metrics.fps} FPS · ${metrics.displayHz}Hz`;
        }
        if (devPanelOpenRef.current) {
          setFrameMetrics(metrics);
        }
      },
      onCastFishing: (tx, ty, rodItemId, baitItemId, inHotspotArg) => {
        const ctrl = fishingControllerRef.current;
        if (!ctrl) return;
        const curProfile = profileRef.current;
        const pid = curProfile?.id ?? 'player';
        const effectiveBaitId =
          baitItemId &&
          isPondBaitItemId(baitItemId) &&
          (curProfile?.inventory.find((s) => s.itemId === baitItemId)?.qty ?? 0) > 0
            ? baitItemId
            : null;
        if (effectiveBaitId) {
          socketRef.current?.send({
            type: 'tile_action',
            kind: 'pond_cast_consume_bait',
            tx,
            ty,
            payload: { baitItemId: effectiveBaitId },
          });
        }
        const inHotspot = Boolean(inHotspotArg);
        if (inHotspot) {
          showToast('Shimmering Hotspot! (-40% Wait · +Rare/Weight)');
        }
        const rodSlot = curProfile?.inventory.find((s) => s.itemId === rodItemId && s.qty > 0);
        const rodLevel = Math.max(1, Math.min(10, rodSlot?.rodLevel ?? 1));
        const rodMkRank = Math.max(1, Math.min(5, rodSlot?.rodUpgradeRank ?? 1)) as RodMkRank;
        engine.setLocalRodMkRank(rodMkRank);
        const cfg = buildPondCastConfig(
          worldRef.current,
          tx,
          ty,
          rodItemId,
          rodLevel,
          rodMkRank,
          effectiveBaitId,
          inHotspot
        );
        activeFishingCastRef.current = {
          tx,
          ty,
          rodItemId,
          baitItemId: effectiveBaitId,
          baitAlreadyConsumed: Boolean(effectiveBaitId),
          hookedFishItemId: cfg.hookedFishItemId,
          hookedWeightGrams: cfg.hookedWeightGrams,
          inHotspot,
        };
        fishingAccuracyRef.current = { totalSec: 0, overlapSec: 0 };
        fishingInputRef.current = { left: false, right: false };
        reelerKeyHeldRef.current = false;
        if (catchHandoffTimerRef.current !== null) {
          window.clearTimeout(catchHandoffTimerRef.current);
          catchHandoffTimerRef.current = null;
        }
        setPondCatchCard(null);
        setCaughtFishSummary(null);
        const res = ctrl.startCast({
          bobberTx: tx,
          bobberTy: ty,
          effectiveDepth: cfg.effectiveDepth,
          facing: 1,
          modifiers: cfg.modifiers,
          waitDurationSec: cfg.waitDurationSec,
          bitePayload: cfg.bitePayload,
        });
        setFishingSnapshot(res.snapshot);
        engine.setLocalFishingPhase(res.snapshot.phase, res.snapshot.fishRunActive);
        engine.setFishingCast({
          playerId: pid,
          playerName: curProfile?.username ?? 'Player',
          bobberTx: tx,
          bobberTy: ty,
          fluidType: 1,
          depthTier:
            cfg.pondTier === 'grotto'
              ? 'abyssal'
              : cfg.pondTier === 'deep'
                ? 'deep'
                : 'shallow',
          depthLevel: cfg.effectiveDepth,
          waterColumnDepth: cfg.effectiveDepth + 1,
          rodItemId,
          baitItemId: effectiveBaitId ?? 0,
          biting: false,
          startedAt: Date.now(),
          pullProgress: 0,
          lineTension: 1,
          bobberOffset: 0,
          fightPattern: 'smooth' as any,
        });
      },
      onFishingActionPress: () => {
        handleFishingActionPressRef.current();
      },
      onFishingEarlyCancel: () => {
        handleFishingCancelWaitingRef.current();
      },
    });
    engine.setCanvasHelpers({ showGhostPreview, showReachRing });
    engine.setZoomMultiplier(zoomMultiplier);
    engine.setMode('title');
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally mounted once for the lifetime of App
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wire local socket listeners and boot IndexedDB save
  useEffect(() => {
    const client = new GameSocketClient();
    socketRef.current = client;

    const offStatus = client.onStatus((nextConnected) => {
      setConnected(nextConnected);
    });

    const offMsg = client.onMessage((msg: ServerMessage) => {
      switch (msg.type) {
        case 'welcome': {
          setGameConfig(msg.gameConfig);
          engineRef.current?.applyGameConfig(msg.gameConfig);
          const welcomeRole: UserRole = msg.role === 'admin' ? 'admin' : 'player';
          setProfile((prev) => ({
            id: msg.playerId,
            username: msg.playerName,
            role: welcomeRole,
            developerModeEnabled: welcomeRole === 'admin',
            gems: msg.gems,
            alterbits: msg.alterbits ?? 0,
            pixobytes: msg.pixobytes ?? 0,
            xp: msg.xp,
            level: msg.level,
            cropMasteryXp: msg.cropMasteryXp ?? 0,
            cropMasteryLevel: msg.cropMasteryLevel ?? 1,
            farmablockMasteryXp: msg.farmablockMasteryXp ?? 0,
            farmablockMasteryLevel: msg.farmablockMasteryLevel ?? 1,
            inventory: msg.inventory,
            equipped: msg.equipped,
            stats: msg.stats,
            claimedAchievements: msg.claimedAchievements,
            unclaimedWl: msg.unclaimedWl ?? 0,
            hasClaimedStarterLootbox: Boolean(msg.hasClaimedStarterLootbox),
            maxInventorySlots: msg.maxInventorySlots ?? 24,
            ownedWorldName:
              msg.ownedWorldName ?? prev?.ownedWorldName ?? worldRef.current?.name ?? 'SANCTUARY',
            createdAt: prev?.createdAt ?? Date.now(),
            updatedAt: Date.now(),
          }));
          engineRef.current?.setLocalIdentity(msg.playerId, msg.playerName, welcomeRole);
          engineRef.current?.setLocalEquipped(msg.equipped);
          break;
        }
        case 'worlds_list': {
          setWorldSummaries(msg.worlds);
          break;
        }
        case 'profile_updated': {
          const prevProfile = profileRef.current;
          const prevEquippedHand = prevProfile?.equipped.hand;
          const nextEquippedHand = msg.equipped.hand;
          const nextRole: UserRole =
            msg.role ??
            (prevProfile?.developerModeEnabled || prevProfile?.role === 'admin'
              ? 'admin'
              : 'player');
          setProfile((prev) => {
            if (!prev) return prev;
            const next: SoloProfileRecord = {
              ...prev,
              role: nextRole,
              developerModeEnabled: nextRole === 'admin',
              gems: msg.gems,
              alterbits: msg.alterbits ?? prev.alterbits,
              pixobytes: msg.pixobytes ?? prev.pixobytes,
              xp: msg.xp,
              level: msg.level,
              cropMasteryXp: msg.cropMasteryXp ?? prev.cropMasteryXp,
              cropMasteryLevel: msg.cropMasteryLevel ?? prev.cropMasteryLevel,
              farmablockMasteryXp: msg.farmablockMasteryXp ?? prev.farmablockMasteryXp,
              farmablockMasteryLevel: msg.farmablockMasteryLevel ?? prev.farmablockMasteryLevel,
              inventory: msg.inventory,
              equipped: msg.equipped,
              stats: msg.stats,
              claimedAchievements: msg.claimedAchievements,
              unclaimedWl: msg.unclaimedWl ?? prev.unclaimedWl,
              hasClaimedStarterLootbox:
                msg.hasClaimedStarterLootbox ?? prev.hasClaimedStarterLootbox,
              wateringCanCharges: msg.wateringCanCharges ?? prev.wateringCanCharges,
              anglerMasteryLevel: msg.anglerMasteryLevel ?? prev.anglerMasteryLevel,
              anglerMasteryXp: msg.anglerMasteryXp ?? prev.anglerMasteryXp,
              maxInventorySlots: msg.maxInventorySlots ?? prev.maxInventorySlots,
              ownedWorldName: msg.ownedWorldName ?? prev.ownedWorldName,
              updatedAt: Date.now(),
            };
            return next;
          });
          if (prevProfile) {
            engineRef.current?.setLocalIdentity(prevProfile.id, prevProfile.username, nextRole);
          }
          engineRef.current?.setLocalEquipped(msg.equipped);
          if (nextEquippedHand !== prevEquippedHand) {
            if (
              typeof nextEquippedHand === 'number' &&
              isWearableHandTool(nextEquippedHand) &&
              (selectedItemIdRef.current === ITEM_IDS.FIST ||
                isWearableHandTool(selectedItemIdRef.current))
            ) {
              setSelectedItemId(nextEquippedHand);
              engineRef.current?.setSelectedItem(nextEquippedHand);
            } else if (
              !nextEquippedHand &&
              prevEquippedHand &&
              selectedItemIdRef.current === prevEquippedHand
            ) {
              setSelectedItemId(ITEM_IDS.FIST);
              engineRef.current?.setSelectedItem(ITEM_IDS.FIST);
            }
          }
          if (msg.notice) {
            showToast(msg.notice);
            pushSystemLog(msg.notice, 'info');
          }
          break;
        }
        case 'pond_catch_result': {
          const curProfile = profileRef.current;
          const pondFishTierDepth =
            msg.sizeTier === 'huge' || msg.sizeTier === 'large' ? 2 : 1;
          const pondSpec = getPondFishSpec(msg.fishItemId);
          const summaryBase: CaughtFishSummary = {
            itemId: msg.fishItemId,
            name: msg.fishName,
            rarity: pondSpec ? pondDifficultyToRarity(pondSpec.difficulty) : undefined,
            archetype: msg.archetype ?? pondSpec?.archetype,
            weightGrams: msg.weightGrams,
            sizeTier:
              msg.sizeTier === 'tiny' ||
              msg.sizeTier === 'small' ||
              msg.sizeTier === 'medium' ||
              msg.sizeTier === 'large' ||
              msg.sizeTier === 'huge'
                ? msg.sizeTier
                : 'medium',
            caughtDepth: pondFishTierDepth,
            anglerXpGained: msg.anglerXpGained,
            anglerMasteryLevel: msg.anglerMasteryLevel,
            anglerMasteryXp: msg.anglerMasteryXp,
            isNewSpecies: msg.isNewSpecies,
            isNewRecord: msg.isNewRecord,
            isPerfect: msg.isPerfect,
            bonusCatalystGranted: msg.bonusCatalystGranted,
            rodItemId: msg.rodItemId,
            rodXpGained: msg.rodXpGained,
            rodLevel: msg.rodLevel,
            rodPrevLevel: msg.rodPrevLevel,
            rodXp: msg.rodXp,
            rodNextLevelXp: msg.rodNextLevelXp,
            rodMkRank: msg.rodMkRank,
            rodUpgradeReady: msg.rodUpgradeReady,
            morphOrigin: null,
          };
          if (catchHandoffTimerRef.current !== null) {
            window.clearTimeout(catchHandoffTimerRef.current);
            catchHandoffTimerRef.current = null;
          }
          let settled = false;
          const revealModal = (origin: { x: number; y: number } | null) => {
            if (settled) return;
            settled = true;
            if (catchHandoffTimerRef.current !== null) {
              window.clearTimeout(catchHandoffTimerRef.current);
              catchHandoffTimerRef.current = null;
            }
            setPondCatchCard(null);
            setCaughtFishSummary({ ...summaryBase, morphOrigin: origin });
          };
          const prefersReducedMotion =
            typeof window !== 'undefined' &&
            Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

          if (prefersReducedMotion || !engineRef.current || !curProfile) {
            revealModal(null);
          } else {
            catchHandoffTimerRef.current = window.setTimeout(() => revealModal(null), 650);
            engineRef.current.triggerFishingCatchReveal({
              playerId: curProfile.id,
              itemId: msg.fishItemId,
              sizeTier:
                msg.sizeTier === 'large' || msg.sizeTier === 'huge'
                  ? msg.sizeTier
                  : undefined,
              onHandoff: (screenX, screenY) => {
                revealModal({ x: screenX, y: screenY });
              },
            });
          }
          break;
        }
        case 'world_joined': {
          setCurrentWorld(msg.world);
          setInspectInfo(null);
          setVaultboxPlacementActive(false);
          setMatteragenRelocateActive(false);
          setCaughtFishSummary(null);
          setPondCatchCard(null);
          if (catchHandoffTimerRef.current !== null) {
            window.clearTimeout(catchHandoffTimerRef.current);
            catchHandoffTimerRef.current = null;
          }
          const curProfile = profileRef.current;
          engineRef.current?.loadWorld(msg.world, msg.players, msg.drops);
          if (curProfile) {
            const curRole: UserRole =
              curProfile.developerModeEnabled || curProfile.role === 'admin' ? 'admin' : 'player';
            engineRef.current?.setLocalIdentity(curProfile.id, curProfile.username, curRole);
            engineRef.current?.setLocalEquipped(curProfile.equipped);
          }
          engineRef.current?.setMode('playing');
          setStage('playing');
          break;
        }
        case 'world_resized': {
          setCurrentWorld(msg.world);
          engineRef.current?.applyWorldResized(msg.world, msg.resizeDeltaX ?? 0);
          if (msg.notice) {
            showToast(msg.notice);
            pushSystemLog(msg.notice, 'gold');
          }
          break;
        }
        case 'homeworld_state_updated': {
          setCurrentWorld((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              homeworldSchemaVersion: msg.homeworldSchemaVersion ?? prev.homeworldSchemaVersion,
              sizeTier: msg.sizeTier ?? prev.sizeTier,
              buildWidth: msg.buildWidth ?? prev.buildWidth,
              buildHeight: msg.buildHeight ?? prev.buildHeight,
              fertilityLevel: msg.fertilityLevel ?? prev.fertilityLevel,
              powerCapacityLevel: msg.powerCapacityLevel ?? prev.powerCapacityLevel,
              coreTokens: msg.coreTokens ?? prev.coreTokens,
              worldLevel: msg.worldLevel ?? prev.worldLevel,
              worldXp: msg.worldXp ?? prev.worldXp,
              revision: msg.revision ?? prev.revision,
            };
          });
          engineRef.current?.applyHomeworldStateUpdate(msg);
          if (msg.notice) {
            showToast(msg.notice);
            pushSystemLog(msg.notice, 'emerald');
          }
          break;
        }
        case 'tile_damaged': {
          engineRef.current?.applyTileDamaged(msg.tx, msg.ty, msg.hits, msg.maxHits);
          break;
        }
        case 'tile_updated': {
          engineRef.current?.applyTileUpdated(
            msg.tx,
            msg.ty,
            msg.fg,
            msg.bg,
            msg.plant,
            msg.worldLock,
            msg.areaLock,
            msg.shareLock,
            msg.vendingMachine,
            msg.signText,
            msg.fluidType,
            msg.fluidLevel,
            msg.furnace,
            msg.bfgCollector,
            msg.seedPot,
            msg.matteragenEngine,
            msg.atmMachine,
            msg.vaultbox,
            msg.doorLink,
            msg.revision,
            msg.displayBlock,
            msg.guestbook,
            msg.fishArchive,
            msg.oreCrusher,
            msg.mannequin,
            msg.tackleBox
          );
          const updatedWorld = engineRef.current?.getWorldState();
          if (updatedWorld) {
            setCurrentWorld({ ...updatedWorld });
          }
          break;
        }
        case 'drop_spawned': {
          engineRef.current?.addDrop(msg.drop);
          break;
        }
        case 'drop_removed': {
          engineRef.current?.removeDrop(msg.dropId);
          break;
        }
        case 'world_scenery_updated': {
          engineRef.current?.setWorldSceneryTheme(msg.sceneryTheme);
          break;
        }
        case 'player_teleported': {
          engineRef.current?.teleportLocalPlayer(msg.tx * TILE_SIZE, msg.ty * TILE_SIZE);
          break;
        }
        case 'world_error': {
          showToast(msg.message);
          pushSystemLog(msg.message, 'ruby');
          break;
        }
        default:
          break;
      }
    });

    let cancelled = false;
    (async () => {
      try {
        await localVirtualServer.initialize();
        const snap = await hydrateFromSnapshot();
        if (cancelled) return;
        if (snap.profile && snap.world) {
          client.connectWithToken(SOLO_PROFILE_TOKEN);
          setStage('hub');
        } else {
          setStage('setup');
        }
      } catch {
        if (!cancelled) {
          setSetupError('Could not open local device storage.');
          setStage('setup');
        }
      }
    })();

    return () => {
      cancelled = true;
      offStatus();
      offMsg();
      client.disconnect();
      socketRef.current = null;
    };
  }, [hydrateFromSnapshot, pushSystemLog, showToast]);

  // Escape key toggles pause menu when in world
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (stageRef.current === 'paused') {
        engineRef.current?.setMode('playing');
        setStage('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Handlers
  const handleCreateInitialWorld = useCallback(
    async (explorerName: string, worldName: string) => {
      setSetupSubmitting(true);
      setSetupError(null);
      try {
        const res = await localVirtualServer.createInitialProfileAndWorld(
          explorerName,
          worldName
        );
        if (!res.ok) {
          setSetupError(res.error);
          return;
        }
        setProfile(res.profile);
        setCurrentWorld(res.world);
        setGameConfig(res.gameConfig);
        setWorldSummaries(localVirtualServer.listWorldSummaries());
        connectLocalSocket();
        setStage('hub');
        showToast(`Created ${res.world.name}!`);
      } finally {
        setSetupSubmitting(false);
      }
    },
    [connectLocalSocket, showToast]
  );

  const handleEnterWorld = useCallback(
    (worldName: string) => {
      soundEngine.uiClick();
      const target = worldName || currentWorld?.name || profile?.ownedWorldName || 'SANCTUARY';
      socketRef.current?.joinWorld(target);
    },
    [currentWorld?.name, profile?.ownedWorldName]
  );

  const returnToHubTab = useCallback(
    (tab: HubPageId) => {
      soundEngine.uiClick();
      setHubInitialTab(tab);
      setInspectInfo(null);
      setVaultboxPlacementActive(false);
      setMatteragenRelocateActive(false);
      engineRef.current?.setVaultboxPlacementMode(false);
      engineRef.current?.setMatteragenRelocateMode(null);
      engineRef.current?.setMode('title');
      socketRef.current?.leaveWorld();
      void localVirtualServer.flush().then(() => hydrateFromSnapshot());
      setStage('hub');
    },
    [hydrateFromSnapshot]
  );

  const handleReturnToHub = useCallback(() => returnToHubTab('overview'), [returnToHubTab]);
  handleReturnToHubRef.current = handleReturnToHub;
  const handleOpenHubMarketplace = useCallback(
    () => returnToHubTab('marketplace'),
    [returnToHubTab]
  );

  const handleRenameProfile = useCallback(async (nextName: string) => {
    const res = await localVirtualServer.renameProfile(nextName);
    if (!res.ok) return { ok: false, error: res.error };
    setProfile(res.profile);
    const nextRole: UserRole =
      res.profile.developerModeEnabled || res.profile.role === 'admin' ? 'admin' : 'player';
    engineRef.current?.setLocalIdentity(res.profile.id, res.profile.username, nextRole);
    setWorldSummaries(localVirtualServer.listWorldSummaries());
    return { ok: true };
  }, []);

  const handleRenameWorld = useCallback(async (nextName: string) => {
    const res = await localVirtualServer.renameWorld(nextName);
    if (!res.ok) return { ok: false, error: res.error };
    setCurrentWorld(res.world);
    setProfile((prev) => (prev ? { ...prev, ownedWorldName: res.world.name } : prev));
    setWorldSummaries(localVirtualServer.listWorldSummaries());
    return { ok: true };
  }, []);

  const handleResetWorld = useCallback(async () => {
    const res = await localVirtualServer.resetWorld();
    if (!res.ok) return { ok: false, error: res.error };
    setCurrentWorld(res.world);
    setWorldSummaries(localVirtualServer.listWorldSummaries());
    showToast(`World ${res.world.name} layout reset.`);
    return { ok: true };
  }, [showToast]);

  const handleExportBackup = useCallback(async () => {
    try {
      const json = await localVirtualServer.exportSoloBackup();
      const dateStr = new Date().toISOString().slice(0, 10);
      const name = currentWorld?.name ?? 'SANCTUARY';
      triggerJsonDownload(`alteria-solo-${name}-${dateStr}.json`, json);
      showToast('Backup JSON exported.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to export backup.');
    }
  }, [currentWorld?.name, showToast]);

  const handlePreviewBackup = useCallback(
    (jsonText: string): { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string } => {
      return localVirtualServer.previewBackupJson(jsonText);
    },
    []
  );

  const handleImportBackup = useCallback(
    async (jsonText: string): Promise<{ ok: boolean; message: string }> => {
      setSetupSubmitting(true);
      try {
        const res = await localVirtualServer.importSoloBackup(jsonText);
        if (!res.ok) return { ok: false, message: res.error };
        await hydrateFromSnapshot();
        connectLocalSocket();
        setStage('hub');
        const msg = res.migratedFromLegacy
          ? `Migrated & restored ${res.summary.worldName}!`
          : `Restored ${res.summary.worldName}!`;
        showToast(msg);
        return { ok: true, message: msg };
      } finally {
        setSetupSubmitting(false);
      }
    },
    [connectLocalSocket, hydrateFromSnapshot, showToast]
  );

  const handleResetEverything = useCallback(async () => {
    socketRef.current?.disconnect();
    engineRef.current?.setMode('title');
    await localVirtualServer.resetEverything();
    setProfile(null);
    setCurrentWorld(null);
    setWorldSummaries([]);
    setInspectInfo(null);
    setVaultboxPlacementActive(false);
    setMatteragenRelocateActive(false);
    setAdminWorldEdit(false);
    setDevPanelOpen(false);
    engineRef.current?.setAdminWorldEdit(false);
    setSelectedItemId(ITEM_IDS.FIST);
    setSetupError(null);
    setStage('setup');
  }, []);

  const handleToggleHaptics = useCallback(() => {
    const svc = hapticsRef.current;
    if (!svc) return;
    const next = !svc.isEnabled();
    svc.setEnabled(next);
    setHapticsEnabled(next);
  }, []);

  const handleSelectItem = useCallback((itemId: number) => {
    setSelectedItemId(itemId);
    engineRef.current?.setSelectedItem(itemId);
  }, []);

  const handleTapPrimarySlot = useCallback(() => {
    const equippedHand = profileRef.current?.equipped.hand;
    const baseTool = isWearableHandTool(equippedHand) ? equippedHand! : ITEM_IDS.FIST;
    const next = selectedItemIdRef.current === baseTool ? ITEM_IDS.WRENCH : baseTool;
    handleSelectItem(next);
  }, [handleSelectItem]);

  const handleAssignHotbar = useCallback((slotIndex: number, itemId: number) => {
    setHotbarItemIds((prev) => applyDirectHotbarAssignment(prev, slotIndex, itemId).nextHotbar);
  }, []);

  const handleBuyGemStore = useCallback(
    (listingId: string, qty = 1) =>
      sendMessage({ type: 'buy_gem_store', listingId, qty, txId: createTransactionId() }),
    [sendMessage]
  );

  const handleEquipWearable = useCallback(
    (itemId: number) => sendMessage({ type: 'equip_wearable', itemId }),
    [sendMessage]
  );

  const handleClaimAchievement = useCallback(
    (achievementId: string) => sendMessage({ type: 'claim_achievement', achievementId }),
    [sendMessage]
  );

  const handleUseConsumable = useCallback(
    (itemId: number, tx?: number, ty?: number) =>
      sendMessage({ type: 'use_consumable', itemId, tx, ty }),
    [sendMessage]
  );

  const handleUpgradeInventorySlots = useCallback(
    () => sendMessage({ type: 'upgrade_inventory_slots', txId: createTransactionId() }),
    [sendMessage]
  );

  const handleVendorAction = useCallback(
    (payload: {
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
    }) =>
      sendMessage({
        type: 'vendor_action',
        action: payload.action,
        itemId: payload.itemId,
        qty: payload.qty,
        txId: createTransactionId(),
      }),
    [sendMessage]
  );

  const handleStartVaultboxPlacement = useCallback(() => {
    setInspectInfo(null);
    setVaultboxPlacementActive(true);
    engineRef.current?.setVaultboxPlacementMode(true);
  }, []);

  const handleCancelVaultboxPlacement = useCallback(() => {
    setVaultboxPlacementActive(false);
    engineRef.current?.setVaultboxPlacementMode(false);
  }, []);

  const handleStartMatteragenRelocate = useCallback((tx: number, ty: number) => {
    setInspectInfo(null);
    setMatteragenRelocateActive(true);
    engineRef.current?.setMatteragenRelocateMode({ tx, ty });
  }, []);

  const handleCancelMatteragenRelocate = useCallback(() => {
    setMatteragenRelocateActive(false);
    engineRef.current?.setMatteragenRelocateMode(null);
  }, []);

  const handleInspectTileCoords = useCallback((tx: number, ty: number) => {
    engineRef.current?.emitInspectAt(tx, ty, false, 'edit');
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setMode('paused');
    setStage('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setMode('playing');
    setStage('playing');
  }, []);

  const handleRespawn = useCallback(() => {
    engineRef.current?.respawnToEntryGate();
  }, []);

  const developerModeEnabled = Boolean(
    profile?.developerModeEnabled || profile?.role === 'admin'
  );
  const activeRole: UserRole = developerModeEnabled ? 'admin' : 'player';

  const handleToggleDeveloperMode = useCallback(async () => {
    const nextEnabled = !developerModeEnabled;
    const res = await localVirtualServer.setDeveloperMode(nextEnabled);
    if (!res.ok) return;
    setProfile(res.profile);
    const nextRole: UserRole = nextEnabled ? 'admin' : 'player';
    engineRef.current?.setLocalIdentity(res.profile.id, res.profile.username, nextRole);
    if (!nextEnabled) {
      setAdminWorldEdit(false);
      setDevPanelOpen(false);
      engineRef.current?.setAdminWorldEdit(false);
    }
  }, [developerModeEnabled]);

  const handleToggleAdminWorldEdit = useCallback((enabled: boolean) => {
    setAdminWorldEdit(enabled);
    engineRef.current?.setAdminWorldEdit(enabled);
    showToast(enabled ? 'SysEdit God-Build Mode enabled.' : 'SysEdit God-Build Mode disabled.');
  }, [showToast]);

  const handleAdminAction = useCallback(
    (payload: AdminActionPayload) => {
      sendMessage({ type: 'admin_action', ...payload });
    },
    [sendMessage]
  );

  const handleOpenDeveloperTools = useCallback(() => {
    if (!developerModeEnabled) return;
    const snap = engineRef.current?.getFrameMetrics();
    if (snap) setFrameMetrics(snap);
    setDevPanelOpen(true);
  }, [developerModeEnabled]);

  const inventory: InventorySlot[] = profile?.inventory ?? [];
  const equipped: EquippedWearables = profile?.equipped ?? {};
  const stats: Record<PlayerStatKey, number> = profile?.stats ?? EMPTY_STATS;



  useEffect(() => {
    const eqBait = profile?.equipped?.bait ?? null;
    if (eqBait && isPondBaitItemId(eqBait)) {
      const qty = profile?.inventory.find((s) => s.itemId === eqBait)?.qty ?? 0;
      const next = qty > 0 ? eqBait : null;
      setSelectedBaitItemId(next);
      engineRef.current?.setSelectedBaitItemId(next);
    } else if (selectedBaitItemId !== null) {
      const qty = profile?.inventory.find((s) => s.itemId === selectedBaitItemId)?.qty ?? 0;
      if (qty <= 0) {
        setSelectedBaitItemId(null);
        engineRef.current?.setSelectedBaitItemId(null);
      }
    }
  }, [profile?.equipped?.bait, profile?.inventory]);

  const handleSelectPondBait = useCallback((itemId: number | null) => {
    const next = itemId && isPondBaitItemId(itemId) ? itemId : null;
    setSelectedBaitItemId(next);
    engineRef.current?.setSelectedBaitItemId(next);
  }, []);

  const handleFishingReelerHoldKeyChange = useCallback((held: boolean) => {
    reelerKeyHeldRef.current = held;
  }, []);

  const completePondFishCatch = useCallback(() => {
    const cast = activeFishingCastRef.current;
    activeFishingCastRef.current = null;
    const acc = fishingAccuracyRef.current;
    const qualityScore =
      acc.totalSec > 0 ? Math.max(0.25, Math.min(1, acc.overlapSec / acc.totalSec)) : 0.75;
    const isPerfect = qualityScore >= PERFECT_CATCH_THRESHOLD;
    fishingAccuracyRef.current = { totalSec: 0, overlapSec: 0 };
    if (!cast) return;
    if (cast.inHotspot) {
      engineRef.current?.consumePondHotspotAt(cast.tx, cast.ty);
    }
    socketRef.current?.send({
      type: 'tile_action',
      kind: 'pond_fish_catch',
      tx: cast.tx,
      ty: cast.ty,
      payload: {
        rodItemId: cast.rodItemId,
        baitItemId: cast.baitItemId,
        baitAlreadyConsumed: cast.baitAlreadyConsumed ?? false,
        hookedFishItemId: cast.hookedFishItemId,
        hookedWeightGrams: cast.hookedWeightGrams,
        inHotspot: cast.inHotspot,
        qualityScore,
        isPerfect,
      },
    });
  }, []);

  const handleFishingInputLeft = useCallback((pressed: boolean) => {
    fishingInputRef.current.left = pressed;
    fishingControllerRef.current?.setTrackInput(
      fishingInputRef.current.left,
      fishingInputRef.current.right
    );
  }, []);

  const handleFishingInputRight = useCallback((pressed: boolean) => {
    fishingInputRef.current.right = pressed;
    fishingControllerRef.current?.setTrackInput(
      fishingInputRef.current.left,
      fishingInputRef.current.right
    );
  }, []);

  const handleFishingSteerAxis = useCallback((axis: number | null) => {
    fishingControllerRef.current?.setAnalogInput(axis);
  }, []);

  const handleFishingPullTarget = useCallback((normX: number | null) => {
    fishingControllerRef.current?.setReticlePullTarget(normX);
  }, []);

  const handleFishingReelerDragBegin = useCallback(
    (sample: { dx: number; dy: number; radius: number }) => {
      fishingControllerRef.current?.beginReelerDrag(sample);
    },
    []
  );

  const handleFishingReelerDragEnd = useCallback(() => {
    fishingControllerRef.current?.endReelerDrag();
  }, []);

  const handleFishingReelerPointer = useCallback((sample: ReelerPointerSample) => {
    const ctrl = fishingControllerRef.current;
    if (!ctrl || ctrl.getPhase() !== 'DAZE_REELER') return;
    const res = ctrl.applyReelerPointerSample(sample);
    const snap = res.snapshot;
    setFishingSnapshot((prev) => {
      if (
        prev.phase !== snap.phase ||
        prev.reelerDamagePulseSeq !== snap.reelerDamagePulseSeq ||
        prev.reelerSpeedLimitPulseSeq !== snap.reelerSpeedLimitPulseSeq ||
        Math.round(prev.fishHealthRatio * 100) !== Math.round(snap.fishHealthRatio * 100)
      ) {
        return snap;
      }
      return prev;
    });
    engineRef.current?.setLocalFishingPhase(snap.phase, snap.fishRunActive);
    if (snap.lastEvent === 'catch_landed') {
      fishingInputRef.current = { left: false, right: false };
      ctrl.setAnalogInput(null);
      ctrl.setReticlePullTarget(null);
      hapticsRef.current?.cancelAll();
      setFishingSnapshot(snap);
      completePondFishCatch();
    }
  }, [completePondFishCatch]);

  const handleFishingCancelWaiting = useCallback(() => {
    const ctrl = fishingControllerRef.current;
    if (!ctrl) return;
    const res = ctrl.cancelEarly();
    activeFishingCastRef.current = null;
    fishingInputRef.current = { left: false, right: false };
    ctrl.setAnalogInput(null);
    ctrl.setReticlePullTarget(null);
    hapticsRef.current?.cancelAll();
    setFishingSnapshot(res.snapshot);
    const pid = profileRef.current?.id ?? 'player';
    engineRef.current?.setLocalFishingPhase('IDLE_READY', false);
    engineRef.current?.removeFishingCast(pid);
    showToast('Fishing cancelled.');
  }, [showToast]);

  const handleFishingActionPress = useCallback(() => {
    const ctrl = fishingControllerRef.current;
    if (!ctrl) return;
    const prevPhase = ctrl.getPhase();
    const res = ctrl.pressActionButton();
    setFishingSnapshot(res.snapshot);
    engineRef.current?.setLocalFishingPhase(res.snapshot.phase, res.snapshot.fishRunActive);

    if (prevPhase === 'STRIKE_WINDOW') {
      if (res.snapshot.lastEvent === 'lure_stolen') {
        activeFishingCastRef.current = null;
        hapticsRef.current?.cancelAll();
        const pid = profileRef.current?.id ?? 'player';
        engineRef.current?.removeFishingCast(pid);
        showToast('Lure stolen!');
      }
      return;
    }

    if (prevPhase === 'LAND_READY' && res.snapshot.lastEvent === 'catch_landed') {
      fishingInputRef.current = { left: false, right: false };
      ctrl.setReticlePullTarget(null);
      hapticsRef.current?.cancelAll();
      completePondFishCatch();
    }
  }, [completePondFishCatch, showToast]);

  handleFishingActionPressRef.current = handleFishingActionPress;
  handleFishingCancelWaitingRef.current = handleFishingCancelWaiting;

  const handleSubscribeFishingFrame = useCallback(
    (listener: (snap: FishingMinigameSnapshot) => void) => {
      const ctrl = fishingControllerRef.current;
      if (!ctrl) return () => {};
      return ctrl.subscribeFrame(listener);
    },
    []
  );

  // Cancel held fishing drags & haptics on blur / tab switch
  useEffect(() => {
    const clearActiveInteraction = () => {
      fishingControllerRef.current?.setReticlePullTarget(null);
      fishingControllerRef.current?.endReelerDrag();
      hapticsRef.current?.cancelAll();
    };
    const handleVisibilityChange = () => {
      if (document.hidden) clearActiveInteraction();
    };
    window.addEventListener('blur', clearActiveInteraction);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', clearActiveInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      hapticsRef.current?.cancelAll();
    };
  }, []);

  // Step FishingMinigameController smoothly while active (WAITING -> STRIKE_WINDOW -> REELING -> DAZE_REELER -> LAND_READY)
  useEffect(() => {
    if (fishingSnapshot.phase === 'IDLE_READY') return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (nowTs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowTs - lastTs) / 1000));
      lastTs = nowTs;
      const ctrl = fishingControllerRef.current;
      if (!ctrl || ctrl.getPhase() === 'IDLE_READY') return;

      const prevPhase = ctrl.getPhase();
      let res = ctrl.step(dt);
      if (res.snapshot.phase === 'DAZE_REELER' && reelerKeyHeldRef.current) {
        const holdOmega = DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD * 0.65;
        res = ctrl.applyReelerAngle(res.snapshot.reelerPinAngleRad + holdOmega * dt, dt);
      }
      const snap = res.snapshot;
      if (snap.phase === 'REELING') {
        fishingAccuracyRef.current.totalSec += dt;
        if (snap.overlapping) {
          fishingAccuracyRef.current.overlapSec += dt;
        }
      }

      if (prevPhase === 'WAITING' && snap.phase === 'STRIKE_WINDOW') {
        const pid = profileRef.current?.id ?? 'player';
        engineRef.current?.markFishingBite(pid);
      }

      setFishingSnapshot((prev) => {
        if (
          prev.phase !== snap.phase ||
          prev.overlapping !== snap.overlapping ||
          prev.fishRunActive !== snap.fishRunActive ||
          prev.staminaRecovering !== snap.staminaRecovering ||
          prev.lineTensionDepleting !== snap.lineTensionDepleting ||
          prev.dazeCycleCount !== snap.dazeCycleCount ||
          prev.reelerDamagePulseSeq !== snap.reelerDamagePulseSeq ||
          prev.effectiveDepth !== snap.effectiveDepth ||
          prev.bitePayload?.itemId !== snap.bitePayload?.itemId ||
          Math.round(prev.fishStaminaRatio * 100) !== Math.round(snap.fishStaminaRatio * 100) ||
          Math.round(prev.fishHealthRatio * 100) !== Math.round(snap.fishHealthRatio * 100) ||
          Math.round(prev.lineTensionRatio * 20) !== Math.round(snap.lineTensionRatio * 20) ||
          Math.ceil(prev.strikeRemainingSec * 10) !== Math.ceil(snap.strikeRemainingSec * 10)
        ) {
          return snap;
        }
        return prev;
      });
      engineRef.current?.setLocalFishingPhase(snap.phase, snap.fishRunActive);

      if (prevPhase !== 'IDLE_READY' && snap.phase === 'IDLE_READY') {
        fishingInputRef.current = { left: false, right: false };
        ctrl.setAnalogInput(null);
        ctrl.setReticlePullTarget(null);
        hapticsRef.current?.cancelAll();
        activeFishingCastRef.current = null;
        setFishingSnapshot(snap);
        const pid = profileRef.current?.id ?? 'player';
        if (snap.lastEvent === 'missed_strike') {
          engineRef.current?.removeFishingCast(pid);
          showToast('Missed the strike!');
        } else if (snap.lastEvent === 'line_snap' || snap.lastEvent === 'fish_lost') {
          const failMsg =
            snap.lastEvent === 'line_snap'
              ? 'Line snapped! The fish escaped!'
              : 'The fish broke free and escaped!';
          const prefersReducedMotion =
            typeof window !== 'undefined' &&
            Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
          if (prefersReducedMotion || !engineRef.current) {
            engineRef.current?.removeFishingCast(pid);
            showToast(failMsg);
          } else {
            engineRef.current.triggerFishingEscapeReveal({
              playerId: pid,
              onComplete: () => {
                showToast(failMsg);
              },
            });
          }
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [fishingSnapshot.phase, showToast]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#040814] text-[#ecf6ff] select-none">
      {/* Persistent full-bleed Canvas2D world viewport */}
      <div
        ref={canvasHostRef}
        className={`fixed inset-0 w-full h-full ${
          stage === 'playing' || stage === 'paused' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {stage === 'booting' && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#040814] text-[#96b7d8] font-pixel text-xs">
          Loading local sanctuary...
        </div>
      )}

      {stage === 'setup' && (
        <TitleScreen
          onCreateWorld={handleCreateInitialWorld}
          onPreviewBackup={handlePreviewBackup}
          onImportBackup={handleImportBackup}
          errorMessage={setupError}
          submitting={setupSubmitting}
        />
      )}

      {stage === 'hub' && profile && (
        <ModeSelection
          playerName={profile.username}
          role={activeRole}
          level={profile.level}
          xp={profile.xp}
          gems={profile.gems}
          alterbits={profile.alterbits}
          pixobytes={profile.pixobytes}
          world={currentWorld}
          cropMasteryXp={profile.cropMasteryXp}
          cropMasteryLevel={profile.cropMasteryLevel}
          farmablockMasteryXp={profile.farmablockMasteryXp}
          farmablockMasteryLevel={profile.farmablockMasteryLevel}
          gameConfig={gameConfig}
          inventory={inventory}
          maxInventorySlots={profile.maxInventorySlots}
          equipped={equipped}
          stats={stats}
          claimedAchievements={profile.claimedAchievements}
          muted={muted}
          hapticsEnabled={hapticsEnabled}
          touchEnabled={touchEnabled}
          developerModeEnabled={developerModeEnabled}
          showFpsHz={showFpsHz}
          toastMessage={toastMessage}
          onEnterWorld={handleEnterWorld}
          onRenameProfile={handleRenameProfile}
          onRenameWorld={handleRenameWorld}
          onResetWorld={handleResetWorld}
          onExportBackup={handleExportBackup}
          onPreviewBackup={handlePreviewBackup}
          onImportBackup={handleImportBackup}
          onResetEverything={handleResetEverything}
          initialTab={hubInitialTab}
          onEquipWearable={handleEquipWearable}
          onClaimAchievement={handleClaimAchievement}
          onVendorAction={handleVendorAction}
          onBuyGemStore={handleBuyGemStore}
          onUpgradeInventorySlots={handleUpgradeInventorySlots}
          onToggleMute={() => setMuted((v) => !v)}
          onToggleHaptics={handleToggleHaptics}
          onToggleTouch={() => setTouchEnabled((v) => !v)}
          onToggleDeveloperMode={() => void handleToggleDeveloperMode()}
          onToggleShowFpsHz={() => setShowFpsHz((v) => !v)}
          onVisualSettingsChange={(next) => engineRef.current?.setVisualSettings(next)}
          onOpenDeveloperTools={handleOpenDeveloperTools}
        />
      )}

      {(stage === 'playing' || stage === 'paused') && profile && (
        <GameActionsProvider sendMessage={sendMessage}>
          <GameHud
            mode={stage === 'paused' ? 'paused' : 'playing'}
            playerId={profile.id}
            playerName={profile.username}
            role={activeRole}
            gameConfig={gameConfig}
            onUpdateGameConfig={(cfg) => setGameConfig(cfg)}
            onAdminAction={(payload) => handleAdminAction(payload as AdminActionPayload)}
            adminWorldEdit={adminWorldEdit}
            onToggleAdminWorldEdit={(enabled) => handleToggleAdminWorldEdit(enabled)}
            worldName={currentWorld?.name ?? profile.ownedWorldName}
            ownedWorldName={profile.ownedWorldName}
            worldOwner={profile.username}
            worldOwnerId={profile.id}
            worldXp={currentWorld?.worldXp ?? 0}
            worldLevel={currentWorld?.worldLevel ?? 1}
            worldCoreTokens={currentWorld?.coreTokens ?? 0}
            worldHasVaultboxExpansion={
              Object.keys(currentWorld?.vaultboxes ?? {}).length > 0
            }
            vaultboxPlacementActive={vaultboxPlacementActive}
            matteragenRelocateActive={matteragenRelocateActive}
            wateringCanCharges={profile.wateringCanCharges ?? 0}
            fishingSnapshot={fishingSnapshot}
            selectedBaitItemId={selectedBaitItemId}
            selectedBaitId={selectedBaitItemId}
            onSelectPondBait={handleSelectPondBait}
            onFishingInputLeft={handleFishingInputLeft}
            onFishingInputRight={handleFishingInputRight}
            onFishingSteerAxis={handleFishingSteerAxis}
            onFishingPullTarget={handleFishingPullTarget}
            onFishingReelerDragBegin={handleFishingReelerDragBegin}
            onFishingReelerPointer={handleFishingReelerPointer}
            onFishingReelerDragEnd={handleFishingReelerDragEnd}
            onFishingReelerHoldKeyChange={handleFishingReelerHoldKeyChange}
            onFishingActionPress={handleFishingActionPress}
            onFishingCancelWaiting={handleFishingCancelWaiting}
            onSubscribeFishingFrame={handleSubscribeFishingFrame}
            caughtFishSummary={caughtFishSummary}
            onDismissCaughtFish={() => setCaughtFishSummary(null)}
            pondCatchCard={pondCatchCard}
            onDismissPondCatchCard={() => setPondCatchCard(null)}

            currentWorld={currentWorld}
            playerCount={1}
            coords={coords}
            gems={profile.gems}
            alterbits={profile.alterbits}
            pixobytes={profile.pixobytes}
            xp={profile.xp}
            level={profile.level}
            cropMasteryXp={profile.cropMasteryXp}
            cropMasteryLevel={profile.cropMasteryLevel}
            farmablockMasteryXp={profile.farmablockMasteryXp}
            farmablockMasteryLevel={profile.farmablockMasteryLevel}
            inventory={inventory}
            equipped={equipped}
            stats={stats}
            claimedAchievements={profile.claimedAchievements}
            friends={[]}
            incomingRequests={[]}
            favoriteWorlds={[profile.ownedWorldName]}
            recentWorlds={[profile.ownedWorldName]}
            hotbarItemIds={hotbarItemIds}
            selectedItemId={selectedItemId}
            onSelectItem={handleSelectItem}
            onTapPrimarySlot={handleTapPrimarySlot}
            onAssignHotbar={handleAssignHotbar}
            muted={muted}
            onToggleMute={() => setMuted((v) => !v)}
            hapticsEnabled={hapticsEnabled}
            onToggleHaptics={handleToggleHaptics}
            touchEnabled={touchEnabled}
            onToggleTouch={() => setTouchEnabled((v) => !v)}
            onTouchMove={(dir, active) => engineRef.current?.setTouchMove(dir, active)}
            onTouchJump={(active) => engineRef.current?.setTouchJump(active)}
            onTouchPunch={(active) => engineRef.current?.setTouchPunch(active)}
            onTouchPunchStick={(active, dx, dy) =>
              engineRef.current?.setTouchPunchStick(active, dx, dy)
            }
            onPause={handlePause}
            onResume={handleResume}
            onRespawn={handleRespawn}
            onReturnToHub={handleReturnToHub}
            onLeaveWorld={handleReturnToHub}
            worlds={worldSummaries}
            onRefreshWorlds={() => sendMessage({ type: 'list_worlds' })}
            onJoinWorld={handleEnterWorld}
            onCreateWorld={() => {}}
            chatMessages={[]}
            onSendChat={() => {}}
            systemLogs={systemLogs}
            onClearSystemLogs={() => setSystemLogs([])}
            onOpenMarketplace={handleOpenHubMarketplace}
            onEquipWearable={handleEquipWearable}
            onClaimAchievement={handleClaimAchievement}
            onFriendAction={() => {}}
            inspectInfo={inspectInfo}
            onDismissInspect={() => setInspectInfo(null)}
            toastMessage={toastMessage}
            connected={connected}
            onReconnectNow={() => connectLocalSocket()}
            worldKind="standard"
            activeBuffs={[]}
            unclaimedWl={profile.unclaimedWl}
            exchange={EMPTY_EXCHANGE}
            onExitMineShaft={handleReturnToHub}
            onUseConsumable={handleUseConsumable}
            onExchangeAction={() => {}}
            onStartWorldCoreVaultboxPlacement={handleStartVaultboxPlacement}
            onCancelWorldCoreVaultboxPlacement={handleCancelVaultboxPlacement}
            onInspectTileCoords={handleInspectTileCoords}
            onStartMatteragenRelocatePick={handleStartMatteragenRelocate}
            onCancelMatteragenRelocate={handleCancelMatteragenRelocate}
            onEnterMyWorld={() => handleEnterWorld(profile.ownedWorldName)}
            maxInventorySlots={profile.maxInventorySlots}
            onUpgradeInventorySlots={handleUpgradeInventorySlots}
            hasClaimedStarterLootbox={profile.hasClaimedStarterLootbox}
            orientation={orientation}
            zoomMultiplier={zoomMultiplier}
            onChangeZoomMultiplier={setZoomMultiplier}
            contextAction={contextAction}
            onTriggerContextAction={() => engineRef.current?.triggerContextAction()}
            showGhostPreview={showGhostPreview}
            showReachRing={showReachRing}
            onToggleGhostPreview={() => setShowGhostPreview((v) => !v)}
            onToggleReachRing={() => setShowReachRing((v) => !v)}
            showFpsHz={showFpsHz}
            fpsHzDisplayRef={fpsHzDisplayRef}
            onOpenDeveloperTools={handleOpenDeveloperTools}
          />
        </GameActionsProvider>
      )}

      {developerModeEnabled && devPanelOpen && profile && (
        <DeveloperToolPanelModal
          open={devPanelOpen}
          inWorld={stage === 'playing' || stage === 'paused'}
          gems={profile.gems}
          alterbits={profile.alterbits}
          pixobytes={profile.pixobytes}
          level={profile.level}
          cropMasteryLevel={profile.cropMasteryLevel}
          farmablockMasteryLevel={profile.farmablockMasteryLevel}
          maxInventorySlots={profile.maxInventorySlots}
          world={currentWorld}
          adminWorldEdit={adminWorldEdit}
          showFpsHz={showFpsHz}
          frameMetrics={frameMetrics}
          onClose={() => setDevPanelOpen(false)}
          onAdminAction={handleAdminAction}
          onToggleAdminWorldEdit={handleToggleAdminWorldEdit}
          onToggleShowFpsHz={() => setShowFpsHz((v) => !v)}
          onRespawn={stage === 'playing' || stage === 'paused' ? handleRespawn : undefined}
        />
      )}
    </div>
  );
}

export default App;
