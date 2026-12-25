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
import { soundEngine } from './game/audio.ts';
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
  getPondBaitSpec,
  getPondFishByTier,
  getPondRodSpec,
  isPondRodItemId,
  type FishAiPattern,
  type PondTier,
} from './game/pondCatalog.ts';
import type { PondCatchCardData } from './components/hud/FishingCatchCard.tsx';
import { isWearableHandTool } from './game/rules.ts';
import type { WorldState } from './game/worldGen.ts';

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
  const [selectedBaitItemId, setSelectedBaitItemId] = useState<number | null>(null);
  const [pondFishingActive, setPondFishingActive] = useState<{
    tx: number;
    ty: number;
    rodItemId: number;
    pondTier: PondTier;
    aiPattern: FishAiPattern;
    difficulty: number;
    fishSpeedMult: number;
    barWidthMult: number;
    inHotspot: boolean;
  } | null>(null);
  const [pondCatchCard, setPondCatchCard] = useState<PondCatchCardData | null>(null);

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
          const cardData: PondCatchCardData = {
            fishItemId: msg.fishItemId,
            fishName: msg.fishName,
            weightGrams: msg.weightGrams,
            sizeTier: msg.sizeTier,
            anglerXpGained: msg.anglerXpGained,
            anglerMasteryLevel: msg.anglerMasteryLevel,
            anglerMasteryXp: msg.anglerMasteryXp,
            isNewSpecies: msg.isNewSpecies,
            isNewRecord: msg.isNewRecord,
            isPerfect: msg.isPerfect,
            bonusCatalystGranted: msg.bonusCatalystGranted,
          };
          if (engineRef.current && curProfile) {
            engineRef.current.triggerFishingCatchReveal({
              playerId: curProfile.id,
              itemId: msg.fishItemId,
              sizeTier:
                msg.sizeTier === 'large' || msg.sizeTier === 'huge'
                  ? msg.sizeTier
                  : undefined,
              onHandoff: (screenX, screenY) => {
                setPondCatchCard({ ...cardData, screenX, screenY });
              },
            });
          } else {
            setPondCatchCard(cardData);
          }
          break;
        }
        case 'world_joined': {
          setCurrentWorld(msg.world);
          setInspectInfo(null);
          setVaultboxPlacementActive(false);
          setMatteragenRelocateActive(false);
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
            msg.mannequin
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

  const handleQuickPondCast = useCallback(() => {
    const world = currentWorld;
    if (!world || !isPondRodItemId(selectedItemId)) {
      showToast('Equip a Pond Rod first.');
      return;
    }
    const rod = getPondRodSpec(selectedItemId);
    const range = rod?.castRangeTiles ?? 3;
    let bestTx = -1;
    let bestTy = -1;
    let bestDist = Infinity;
    for (let dy = -range; dy <= range; dy++) {
      for (let dx = -range; dx <= range; dx++) {
        const tx = coords.tx + dx;
        const ty = coords.ty + dy;
        if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) continue;
        if (world.fg[ty * world.width + tx] !== ITEM_IDS.POND_WATER) continue;
        const d = Math.hypot(dx, dy);
        if (d <= range + 0.5 && d < bestDist) {
          bestDist = d;
          bestTx = tx;
          bestTy = ty;
        }
      }
    }
    if (bestTx < 0) {
      showToast(`Move within ${range} tiles of Pond Water to cast.`);
      return;
    }
    const pondInfo = measurePondInfo(world, bestTx, bestTy);
    const pool = getPondFishByTier(pondInfo.tier);
    const sampleFish = pool[Math.floor(Math.random() * pool.length)] ?? pool[0];
    const bait = selectedBaitItemId ? getPondBaitSpec(selectedBaitItemId) : null;
    const inHotspot = Math.random() < 0.25;
    setPondCatchCard(null);
    setPondFishingActive({
      tx: bestTx,
      ty: bestTy,
      rodItemId: selectedItemId,
      pondTier: pondInfo.tier,
      aiPattern: sampleFish.aiPattern,
      difficulty: sampleFish.difficulty,
      fishSpeedMult: bait?.fishSpeedMult ?? 1.0,
      barWidthMult: (rod?.catchBarWidthMult ?? 1.0) + (bait?.catchBarWidthBonus ?? 0),
      inHotspot,
    });
  }, [coords.tx, coords.ty, currentWorld, selectedBaitItemId, selectedItemId, showToast]);

  const handlePondFishingComplete = useCallback(
    (qualityScore: number, isPerfect: boolean) => {
      if (!pondFishingActive) return;
      const active = pondFishingActive;
      setPondFishingActive(null);
      sendMessage({
        type: 'tile_action',
        kind: 'pond_fish_catch',
        tx: active.tx,
        ty: active.ty,
        payload: {
          rodItemId: active.rodItemId,
          baitItemId: selectedBaitItemId,
          inHotspot: active.inHotspot,
          qualityScore,
          isPerfect,
        },
      });
    },
    [pondFishingActive, selectedBaitItemId, sendMessage]
  );

  const handlePondFishingEscape = useCallback(() => {
    setPondFishingActive(null);
    showToast('The fish slipped away!');
  }, [showToast]);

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
            selectedBaitItemId={selectedBaitItemId}
            onSelectPondBait={setSelectedBaitItemId}
            pondFishingActive={pondFishingActive}
            onPondFishingComplete={handlePondFishingComplete}
            onPondFishingEscape={handlePondFishingEscape}
            pondCatchCard={pondCatchCard}
            onDismissPondCatchCard={() => setPondCatchCard(null)}
            onQuickPondCast={handleQuickPondCast}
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
