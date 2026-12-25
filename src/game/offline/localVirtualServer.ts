/**
 * Alteria Solo Offline Local Engine.
 *
 * Single-profile, single-unique-Homeworld-v2 local host backed by IndexedDB
 * (`alteria_offline_local_v1`) with legacy multi-account save migration,
 * retired-item sanitization, and portable JSON backup/restore.
 */

import {
  ATM_MIN_INTERVAL_MS,
  CATALOG,
  GEM_STORE_LISTINGS,
  ITEM_IDS,
  RETIRED_ITEM_IDS,
  getCoreTokenSpawnChance,
  getCropSpec,
  getFertilizerSpec,
  getItemDef,
  isCropBlock,
  isCropItem,
  isCropSeed,
  isFertilizerItem,
  isShifterOrbItem,
  FISHING_STATION_BIO_CRYSTAL_COST,
  FISHING_STATION_DIGIBITS_PRICE,
  HYDRATED_GROWTH_SPEED_MULT,
  HYDRATED_HARVEST_BAIT_DROP_CHANCE,
  MAX_ANGLER_MASTERY_LEVEL,
  MAX_ROD_MK_RANK,
  MAX_ROD_PERSONAL_LEVEL,
  OVERCLOCK_REMAINING_REDUCTION,
  POND_CODEX_MILESTONES,
  POND_CRAFTABLE_DECOR_IDS,
  POND_STARTER_KIT_GRANTS,
  POND_WATER_DIGIBITS_PRICE,
  ROD_MK_LABELS,
  TACKLE_BOX_POWER_MILLI_UNITS,
  WATERING_CAN_MAX_CHARGES,
  anglerXpForNextLevel,
  computeRodXpGain,
  getPondBaitSpec,
  getPondFishSpec,
  getPondRodSpec,
  getRodMkUpgradeRecipe,
  getUnlockedPondDecorIds,
  isPondFishItemId,
  isPondRodItemId,
  isPondWaterItemId,
  isRodUpgradeReady,
  rodXpForNextLevel,
  rollAtmGems,
  rollAtmIntervalMs,
  rollPondFishCatch,
  rollStoreRandomPool,
  rollTackleBoxBaits,
  rollTackleBoxIntervalMs,
  type RodMkRank,
} from '../catalog.ts';
import { measurePondInfo, stepFluidFrontier } from '../fluids.ts';
import { ACHIEVEMENTS, getSceneryThemeForOrb, type PlayerStatKey } from '../catalogStore.ts';
import {
  DEFAULT_GAME_CONFIG,
  cloneGameConfig,
  sanitizeGameConfig,
  type GameConfig,
} from '../config.ts';
import { MAX_UPGRADED_INVENTORY_SLOTS, MAX_WARDROBE_SLOTS, TILE_SIZE } from '../constants.ts';
import {
  ATM_POWER_MILLI_UNITS,
  FERTILITY_LEVELS,
  HOMEWORLD_SCHEMA_VERSION,
  MAX_MATTERAGEN_CYCLE_LEVEL,
  MAX_MATTERAGEN_ENERGETIC_LEVEL,
  MAX_MATTERAGEN_YIELD_LEVEL,
  POWER_CAPACITY_LEVELS,
  WORLD_SIZE_TIERS,
  createMatteragenInstanceId,
  expandHomeworldGrid,
  getEffectiveMatteragenCycleMs,
  getEffectiveMatteragenPowerMilliUnits,
  getFertilityLevelSpec,
  getHomeworldLayoutForWorld,
  getHomeworldPowerSummary,
  getMatteragenCycleLevel,
  getMatteragenEnergeticLevel,
  getMatteragenTrackUpgradeCost,
  getMatteragenYieldLevel,
  getPowerCapacitySpec,
  getProviderStatus,
  getWorldSizeTierSpec,
  isHomeworldProtectedSystemTile,
  isHomeworldV2,
  isInHomeworldBuildArea,
  isMatteragenItemId,
  migrateHomeworldV2ToV3,
  normalizeAtmRecord,
  normalizeMatteragenRecord,
  rollMatteragenYieldV2,
  shiftHomeworldEntities,
  type MatteragenUpgradeTrack,
} from '../homeworld.ts';
import type {
  AuthUserProfile,
  ClientMessage,
  ExchangeSnapshot,
  InventorySlot,
  RemotePlayerState,
  ServerMessage,
  UserRole,
  WorldDrop,
  WorldSummary,
} from '../network.ts';
import type { EquippedWearables } from '../pixelArt.ts';
import {
  addMasteryXp,
  addXp,
  canPlaceTile,
  canPlaceWorldCoreVaultbox,
  canPlowTile,
  countStandardBackpackSlots,
  countWardrobeSlots,
  getCropMasteryRequiredLevel,
  getEntrancePortalAt,
  getPlantGrowthState,
  getWardrobeSlotForItem,
  hasEditPermission,
  hasPlacementSupport,
  inBoundsWorld,
  isBedrockRowWorld,
  isDoorBlock,
  isIndestructiblePregenTile,
  isStandardBackpackItem,
  isSystemWorld,
  isWardrobeItem,
  tileIndexIn,
  worldXpForNextLevel,
} from '../rules.ts';
import {
  APP_VERSION,
  createFullAdminPermissions,
  type ServerIdentityInfo,
} from '../version.ts';
import {
  VAULTBOX_SLOT_COUNT,
  generateWorld,
  type WorldState,
} from '../worldGen.ts';
import { IndexedDbOfflineStore, type OfflineKvStore } from './indexedDbStore.ts';

const KEY_SOLO_PROFILE = 'solo_profile_v1';
const KEY_SOLO_WORLD = 'solo_world_v1';
const KEY_CONFIG = 'game_config_v1';

// Legacy keys for automatic migration from multi-account offline saves
const LEGACY_KEY_ACCOUNTS = 'accounts_v1';
const LEGACY_KEY_WORLD_INDEX = 'world_index_v1';
const LEGACY_KEY_WORLD_PREFIX = 'world_';
const LEGACY_KEY_SESSIONS = 'sessions_v1';

export const SOLO_PROFILE_TOKEN = 'solo_local_profile';

export interface SoloProfileRecord {
  id: string;
  username: string;
  role: UserRole;
  developerModeEnabled?: boolean;
  gems: number;
  alterbits: number;
  pixobytes: number;
  xp: number;
  level: number;
  cropMasteryXp: number;
  cropMasteryLevel: number;
  farmablockMasteryXp: number;
  farmablockMasteryLevel: number;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  unclaimedWl: number;
  hasClaimedStarterLootbox: boolean;
  wateringCanCharges?: number;
  anglerMasteryLevel?: number;
  anglerMasteryXp?: number;
  rodProgress?: Record<number, { level: number; xp: number; mkRank: RodMkRank }>;
  maxInventorySlots: number;
  ownedWorldName: string;
  createdAt: number;
  updatedAt: number;
}

export interface AlteriaSoloBackupV1 {
  format: 'alteria-solo-backup-v1';
  appVersion: string;
  exportedAt: number;
  profile: SoloProfileRecord;
  world: WorldState;
  gameConfig: GameConfig;
}

interface LegacyOfflineAccountRecord {
  id: string;
  username?: string;
  role?: UserRole;
  gems?: number;
  alterbits?: number;
  pixobytes?: number;
  xp?: number;
  level?: number;
  cropMasteryXp?: number;
  cropMasteryLevel?: number;
  farmablockMasteryXp?: number;
  farmablockMasteryLevel?: number;
  inventory?: InventorySlot[];
  equipped?: EquippedWearables;
  stats?: Partial<Record<PlayerStatKey, number>>;
  claimedAchievements?: string[];
  unclaimedWl?: number;
  hasClaimedStarterLootbox?: boolean;
  maxInventorySlots?: number;
  ownedWorldName?: string | null;
  createdAt?: number;
}

interface LegacyOfflineBackupV1 {
  format: 'alteria-offline-backup-v1';
  exportedAt?: number;
  accounts: LegacyOfflineAccountRecord[];
  worlds: WorldState[];
  gameConfig?: GameConfig;
}

export interface BackupPreviewSummary {
  format: 'alteria-solo-backup-v1' | 'alteria-offline-backup-v1';
  explorerName: string;
  worldName: string;
  level: number;
  worldLevel: number;
  exportedAt: number;
}

function createEmptyStats(): Record<PlayerStatKey, number> {
  return {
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
}

function defaultInventory(): InventorySlot[] {
  return [
    { itemId: ITEM_IDS.FIST, qty: 1 },
    { itemId: ITEM_IDS.WRENCH, qty: 1 },
  ];
}

function randomId(prefix: string): string {
  const rand =
    Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function sanitizeExplorerName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .slice(0, 16)
    .trim();
}

export function sanitizeWorldName(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 20);
}

function isRetainedItemId(itemId: number): boolean {
  if (!Number.isInteger(itemId) || itemId < 0) return false;
  if (RETIRED_ITEM_IDS.has(itemId)) return false;
  return Boolean(CATALOG[itemId]);
}

function sanitizeInventorySlots(slots: InventorySlot[] | undefined): InventorySlot[] {
  const result: InventorySlot[] = [];
  const hasFist = slots?.some((s) => s.itemId === ITEM_IDS.FIST && s.qty > 0);
  const hasWrench = slots?.some((s) => s.itemId === ITEM_IDS.WRENCH && s.qty > 0);
  if (!hasFist) result.push({ itemId: ITEM_IDS.FIST, qty: 1 });
  if (!hasWrench) result.push({ itemId: ITEM_IDS.WRENCH, qty: 1 });
  if (!Array.isArray(slots)) return result;

  for (const slot of slots) {
    if (!slot || typeof slot.itemId !== 'number' || typeof slot.qty !== 'number') continue;
    if (slot.qty <= 0 || !isRetainedItemId(slot.itemId)) continue;
    if (slot.itemId === ITEM_IDS.FIST || slot.itemId === ITEM_IDS.WRENCH) {
      if (!result.some((s) => s.itemId === slot.itemId)) {
        result.push({ itemId: slot.itemId, qty: 1 });
      }
      continue;
    }
    const existing = result.find((s) => s.itemId === slot.itemId);
    if (existing) {
      existing.qty += Math.floor(slot.qty);
    } else {
      result.push({ itemId: slot.itemId, qty: Math.floor(slot.qty) });
    }
  }
  return result;
}

function sanitizeEquipped(equipped: EquippedWearables | undefined): EquippedWearables {
  const out: EquippedWearables = {};
  if (!equipped || typeof equipped !== 'object') return out;
  for (const [, itemId] of Object.entries(equipped)) {
    if (typeof itemId === 'number' && isRetainedItemId(itemId)) {
      const rawSlot = getWardrobeSlotForItem(itemId);
      if (rawSlot) {
        const canonicalSlot = rawSlot === 'hair' ? 'head' : rawSlot;
        (out as Record<string, number>)[canonicalSlot] = itemId;
      }
    }
  }
  return out;
}

function hydrateAndSanitizeWorld(world: WorldState, profile: SoloProfileRecord): WorldState {
  world.name = sanitizeWorldName(world.name) || profile.ownedWorldName || 'SANCTUARY';
  world.plants = world.plants ?? {};
  world.areaLocks = {};
  world.shareLocks = {};
  world.vendingMachines = {};
  world.furnaces = {};
  world.oreCrushers = {};
  world.bfgCollectors = {};
  world.seedPots = world.seedPots ?? {};
  world.matteragenEngines = world.matteragenEngines ?? {};
  world.atmMachines = world.atmMachines ?? {};
  world.vaultboxes = world.vaultboxes ?? {};
  world.displayBlocks = world.displayBlocks ?? {};
  world.mannequinBlocks = world.mannequinBlocks ?? {};
  world.guestbooks = {};
  world.fishArchives = {};
  world.signs = world.signs ?? {};
  world.doorLinks = world.doorLinks ?? {};

  // Replace any retired or removed foreground/background tiles safely
  for (let i = 0; i < world.fg.length; i++) {
    const id = world.fg[i];
    if (id !== ITEM_IDS.AIR && !isRetainedItemId(id)) {
      world.fg[i] = ITEM_IDS.AIR;
    }
  }
  for (let i = 0; i < world.bg.length; i++) {
    const id = world.bg[i];
    if (id !== ITEM_IDS.AIR && id !== ITEM_IDS.BG_SKY && !isRetainedItemId(id)) {
      world.bg[i] = ITEM_IDS.BG_SKY;
    }
  }
  for (const [key, plant] of Object.entries(world.plants)) {
    if (!plant || !isRetainedItemId(plant.seedId)) {
      delete world.plants[key];
    }
  }
  for (const [key, eng] of Object.entries(world.matteragenEngines)) {
    if (!eng || !isRetainedItemId(eng.typeId)) {
      delete world.matteragenEngines[key];
      continue;
    }
    if (Array.isArray(eng.storedDrops)) {
      eng.storedDrops = eng.storedDrops.filter((d) => isRetainedItemId(d.itemId));
    }
  }
  for (const vault of Object.values(world.vaultboxes)) {
    if (Array.isArray(vault.slots)) {
      vault.slots = vault.slots.map((s) => (s && isRetainedItemId(s.itemId) ? s : null));
    }
  }
  for (const [key, disp] of Object.entries(world.displayBlocks)) {
    if (disp?.item && !isRetainedItemId(disp.item.itemId)) {
      disp.item = null;
    }
  }

  world.isPersonalRealm = true;
  if ((world.homeworldSchemaVersion ?? 1) === 2) {
    migrateHomeworldV2ToV3(world);
  } else if (
    typeof world.homeworldSchemaVersion !== 'number' &&
    typeof world.buildWidth === 'number' &&
    world.width === world.buildWidth + 7
  ) {
    world.homeworldSchemaVersion = 2;
    migrateHomeworldV2ToV3(world);
  } else if (typeof world.homeworldSchemaVersion === 'number' && world.homeworldSchemaVersion >= 2) {
    world.homeworldSchemaVersion = HOMEWORLD_SCHEMA_VERSION;
  }
  if (typeof world.revision !== 'number') world.revision = 1;
  if (typeof world.worldLevel !== 'number') world.worldLevel = 1;
  if (typeof world.worldXp !== 'number') world.worldXp = 0;
  if (typeof world.coreTokens !== 'number') world.coreTokens = 0;
  delete world.reservoir;

  const layout = getHomeworldLayoutForWorld(world);
  let coreX = layout.coreX;
  let coreY = layout.coreY;
  const scannedCoreIdx = world.fg.indexOf(ITEM_IDS.WORLD_CORE);
  if (scannedCoreIdx >= 0) {
    coreX = scannedCoreIdx % world.width;
    coreY = Math.floor(scannedCoreIdx / world.width);
  } else if (inBoundsWorld(world, layout.coreX, layout.coreY)) {
    world.fg[tileIndexIn(world, layout.coreX, layout.coreY)] = ITEM_IDS.WORLD_CORE;
  }

  if (!world.worldLock) {
    world.worldLock = {
      x: coreX,
      y: coreY,
      lockItemId: ITEM_IDS.WORLD_CORE,
      ownerId: profile.id,
      ownerName: profile.username,
      editors: [],
      editorNames: {},
      guests: [],
      guestNames: {},
      publicAccess: false,
    };
  } else {
    world.worldLock.x = coreX;
    world.worldLock.y = coreY;
    world.worldLock.lockItemId = ITEM_IDS.WORLD_CORE;
    world.worldLock.ownerId = profile.id;
    world.worldLock.ownerName = profile.username;
    world.worldLock.editors = [];
    world.worldLock.editorNames = {};
    world.worldLock.guests = [];
    world.worldLock.guestNames = {};
    world.worldLock.publicAccess = false;
  }

  world.tackleBoxes = world.tackleBoxes ?? {};
  for (const tb of Object.values(world.tackleBoxes)) {
    if (getProviderStatus(tb) === 'idle') {
      const now = Date.now();
      tb.status = 'active';
      tb.active = true;
      tb.isReady = false;
      tb.reservedPowerMilliUnits = 0;
      tb.cycleStartedAtMs = now;
      tb.intervalMs = tb.intervalMs || rollTackleBoxIntervalMs();
    } else if (getProviderStatus(tb) === 'active') {
      tb.reservedPowerMilliUnits = 0;
    }
  }
  world.bioInfusers = world.bioInfusers ?? {};
  world.aquariumTanks = world.aquariumTanks ?? {};
  world.hydratedSoil = world.hydratedSoil ?? {};
  world.pondCodex = world.pondCodex ?? {};
  world.pondMilestonesClaimed = Array.isArray(world.pondMilestonesClaimed)
    ? world.pondMilestonesClaimed
    : [];

  // Keep fluidType/fluidLevel synced for any placed POND_WATER tiles on load
  const pondFrontier = new Set<string>();
  for (let i = 0; i < world.fg.length; i++) {
    if (world.fg[i] === ITEM_IDS.POND_WATER) {
      const tx = i % world.width;
      const ty = Math.floor(i / world.width);
      pondFrontier.add(`${tx},${ty}`);
    }
  }
  if (pondFrontier.size > 0) {
    stepFluidFrontier(world, pondFrontier, pondFrontier.size + 10);
  }
  return world;
}

function buildFreshHomeworld(profile: SoloProfileRecord, worldName: string): WorldState {
  const cleanName = sanitizeWorldName(worldName) || 'SANCTUARY';
  const world = generateWorld(cleanName, false, {
    isPersonalWorld: true,
    includeStarterLootbox: !profile.hasClaimedStarterLootbox,
  });
  return hydrateAndSanitizeWorld(world, profile);
}

function buildEmptyExchange(): ExchangeSnapshot {
  return {
    listings: [],
    priceStats: {},
    totalWlBurned: 0,
    totalGemsCleared: 0,
  };
}

function normalizeSoloProfileFromLegacy(
  acc: LegacyOfflineAccountRecord,
  fallbackWorldName: string
): SoloProfileRecord {
  const now = Date.now();
  const safeName = sanitizeExplorerName(acc.username ?? '') || 'Explorer';
  const baseStats = createEmptyStats();
  if (acc.stats && typeof acc.stats === 'object') {
    for (const [k, v] of Object.entries(acc.stats)) {
      if (k in baseStats && typeof v === 'number' && Number.isFinite(v)) {
        baseStats[k as PlayerStatKey] = Math.max(0, Math.floor(v));
      }
    }
  }
  const claimed = Array.isArray(acc.claimedAchievements)
    ? acc.claimedAchievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id))
    : [];
  return {
    id: typeof acc.id === 'string' && acc.id ? acc.id : randomId('solo'),
    username: safeName,
    role: 'player',
    gems: Math.max(0, Math.floor(acc.gems ?? 0)),
    alterbits: Math.max(0, Math.floor(acc.alterbits ?? 0)),
    pixobytes: Math.max(0, Math.floor(acc.pixobytes ?? 0)),
    xp: Math.max(0, Math.floor(acc.xp ?? 0)),
    level: Math.max(1, Math.floor(acc.level ?? 1)),
    cropMasteryXp: Math.max(0, Math.floor(acc.cropMasteryXp ?? 0)),
    cropMasteryLevel: Math.max(1, Math.floor(acc.cropMasteryLevel ?? 1)),
    farmablockMasteryXp: Math.max(0, Math.floor(acc.farmablockMasteryXp ?? 0)),
    farmablockMasteryLevel: Math.max(1, Math.floor(acc.farmablockMasteryLevel ?? 1)),
    inventory: sanitizeInventorySlots(acc.inventory),
    equipped: sanitizeEquipped(acc.equipped),
    stats: baseStats,
    claimedAchievements: claimed,
    unclaimedWl: Math.max(0, Math.floor(acc.unclaimedWl ?? 0)),
    hasClaimedStarterLootbox: Boolean(acc.hasClaimedStarterLootbox),
    maxInventorySlots: Math.max(24, Math.min(60, Math.floor(acc.maxInventorySlots ?? 24))),
    ownedWorldName: sanitizeWorldName(fallbackWorldName) || 'SANCTUARY',
    createdAt: typeof acc.createdAt === 'number' ? acc.createdAt : now,
    updatedAt: now,
  };
}

function pickPrimaryLegacyAccount(
  accounts: LegacyOfflineAccountRecord[]
): LegacyOfflineAccountRecord | null {
  if (!Array.isArray(accounts) || accounts.length === 0) return null;
  return accounts.find((a) => a?.role === 'admin') ?? accounts.find((a) => Boolean(a?.id)) ?? null;
}

function pickLegacyWorld(
  worlds: WorldState[],
  preferredName: string | null | undefined
): WorldState | null {
  const valid = worlds.filter(
    (w) => w && typeof w.name === 'string' && !isSystemWorld(w.name.toUpperCase())
  );
  if (preferredName) {
    const clean = sanitizeWorldName(preferredName);
    const match = valid.find((w) => sanitizeWorldName(w.name) === clean);
    if (match) return match;
  }
  return valid[0] ?? null;
}

export class LocalVirtualServer {
  private kv: OfflineKvStore;
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  private profile: SoloProfileRecord | null = null;
  private world: WorldState | null = null;
  private worldDamage = new Map<string, number>();
  private worldDrops = new Map<string, WorldDrop>();
  private gameConfig: GameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
  private inWorld = false;

  // Active local socket connection
  private activeEmitter: ((msg: ServerMessage) => void) | null = null;
  private activePlayerPose: RemotePlayerState | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private processedTxIds = new Set<string>();

  constructor(store?: OfflineKvStore) {
    this.kv = store ?? new IndexedDbOfflineStore();
  }

  async initialize(): Promise<void> {
    return this.ensureInitialized();
  }

  async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const savedConfig = await this.kv.get<GameConfig>(KEY_CONFIG);
      if (savedConfig) {
        this.gameConfig = sanitizeGameConfig(savedConfig);
      }

      const savedProfile = await this.kv.get<SoloProfileRecord>(KEY_SOLO_PROFILE);
      const savedWorld = await this.kv.get<WorldState>(KEY_SOLO_WORLD);

      if (savedProfile && savedProfile.id) {
        savedProfile.inventory = sanitizeInventorySlots(savedProfile.inventory);
        savedProfile.equipped = sanitizeEquipped(savedProfile.equipped);
        savedProfile.claimedAchievements = (savedProfile.claimedAchievements ?? []).filter((id) =>
          ACHIEVEMENTS.some((a) => a.id === id)
        );
        savedProfile.ownedWorldName =
          sanitizeWorldName(savedProfile.ownedWorldName || savedWorld?.name || '') || 'SANCTUARY';
        savedProfile.developerModeEnabled = Boolean(savedProfile.developerModeEnabled);
        savedProfile.role = savedProfile.developerModeEnabled ? 'admin' : 'player';
        this.profile = savedProfile;
        if (savedWorld && savedWorld.name) {
          const prevSchema = savedWorld.homeworldSchemaVersion ?? 1;
          this.world = hydrateAndSanitizeWorld(savedWorld, savedProfile);
          if ((this.world.homeworldSchemaVersion ?? 1) !== prevSchema) {
            await this.persistWorld();
          }
        } else {
          this.world = buildFreshHomeworld(savedProfile, savedProfile.ownedWorldName);
          await this.persistWorld();
        }
        this.initialized = true;
        return;
      }

      // Auto-migrate legacy multi-account IndexedDB saves if present
      const legacyAccounts = await this.kv.get<LegacyOfflineAccountRecord[]>(LEGACY_KEY_ACCOUNTS);
      const primary = Array.isArray(legacyAccounts) ? pickPrimaryLegacyAccount(legacyAccounts) : null;
      if (primary) {
        const legacyWorldNames = (await this.kv.get<string[]>(LEGACY_KEY_WORLD_INDEX)) ?? [];
        const legacyWorlds: WorldState[] = [];
        for (const rawName of legacyWorldNames) {
          const w = await this.kv.get<WorldState>(LEGACY_KEY_WORLD_PREFIX + rawName);
          if (w && w.name) legacyWorlds.push(w);
        }
        const chosenWorld = pickLegacyWorld(legacyWorlds, primary.ownedWorldName);
        const worldName =
          sanitizeWorldName(chosenWorld?.name || primary.ownedWorldName || '') || 'SANCTUARY';
        const migratedProfile = normalizeSoloProfileFromLegacy(primary, worldName);
        const migratedWorld = chosenWorld
          ? hydrateAndSanitizeWorld(chosenWorld, migratedProfile)
          : buildFreshHomeworld(migratedProfile, worldName);
        migratedProfile.ownedWorldName = migratedWorld.name;

        // Clean legacy multi-account/NEXUS keys and store solo records
        await this.kv.clear();
        this.profile = migratedProfile;
        this.world = migratedWorld;
        await this.kv.set(KEY_CONFIG, this.gameConfig);
        await this.persistProfile();
        await this.persistWorld();
      }

      this.initialized = true;
    })();
    return this.initPromise;
  }

  private async persistProfile(): Promise<void> {
    if (!this.profile) return;
    this.profile.updatedAt = Date.now();
    await this.kv.set(KEY_SOLO_PROFILE, this.profile);
  }

  private async persistWorld(): Promise<void> {
    if (!this.world) return;
    await this.kv.set(KEY_SOLO_WORLD, this.world);
  }

  async flush(): Promise<void> {
    await this.ensureInitialized();
    await Promise.all([this.persistProfile(), this.persistWorld()]);
  }

  async hasSave(): Promise<boolean> {
    await this.ensureInitialized();
    return Boolean(this.profile && this.world);
  }

  async getSnapshot(): Promise<{
    profile: SoloProfileRecord | null;
    world: WorldState | null;
    gameConfig: GameConfig;
  }> {
    await this.ensureInitialized();
    return {
      profile: this.profile ? structuredClone(this.profile) : null,
      world: this.world ? structuredClone(this.world) : null,
      gameConfig: cloneGameConfig(this.gameConfig),
    };
  }

  async getLocalSummary(): Promise<{
    hasSave: boolean;
    explorerName: string | null;
    worldName: string | null;
    level: number;
    worldLevel: number;
  }> {
    await this.ensureInitialized();
    return {
      hasSave: Boolean(this.profile && this.world),
      explorerName: this.profile?.username ?? null,
      worldName: this.world?.name ?? null,
      level: this.profile?.level ?? 1,
      worldLevel: this.world?.worldLevel ?? 1,
    };
  }

  async createInitialProfileAndWorld(
    rawExplorerName: string,
    rawWorldName: string
  ): Promise<
    | { ok: true; profile: SoloProfileRecord; world: WorldState; gameConfig: GameConfig }
    | { ok: false; error: string }
  > {
    await this.ensureInitialized();
    const explorerName = sanitizeExplorerName(rawExplorerName);
    const worldName = sanitizeWorldName(rawWorldName);
    if (explorerName.length < 3 || explorerName.length > 16) {
      return { ok: false, error: 'Explorer Name must be 3–16 characters.' };
    }
    if (worldName.length < 3 || worldName.length > 20) {
      return { ok: false, error: 'World Name must be 3–20 letters, numbers, _ or -.' };
    }
    if (isSystemWorld(worldName)) {
      return { ok: false, error: 'Choose a personal world name (system names are reserved).' };
    }

    const now = Date.now();
    const profile: SoloProfileRecord = {
      id: randomId('solo'),
      username: explorerName,
      role: 'player',
      gems: 0,
      alterbits: 0,
      pixobytes: 0,
      xp: 0,
      level: 1,
      cropMasteryXp: 0,
      cropMasteryLevel: 1,
      farmablockMasteryXp: 0,
      farmablockMasteryLevel: 1,
      inventory: defaultInventory(),
      equipped: {},
      stats: createEmptyStats(),
      claimedAchievements: [],
      unclaimedWl: 0,
      hasClaimedStarterLootbox: false,
      maxInventorySlots: 24,
      ownedWorldName: worldName,
      createdAt: now,
      updatedAt: now,
    };
    const world = buildFreshHomeworld(profile, worldName);
    this.profile = profile;
    this.world = world;
    this.worldDamage.clear();
    this.worldDrops.clear();
    await this.kv.set(KEY_CONFIG, this.gameConfig);
    await this.persistProfile();
    await this.persistWorld();
    return {
      ok: true,
      profile: structuredClone(profile),
      world: structuredClone(world),
      gameConfig: cloneGameConfig(this.gameConfig),
    };
  }

  async renameProfile(
    rawName: string
  ): Promise<{ ok: true; profile: SoloProfileRecord } | { ok: false; error: string }> {
    await this.ensureInitialized();
    if (!this.profile) return { ok: false, error: 'No local profile found.' };
    const clean = sanitizeExplorerName(rawName);
    if (clean.length < 3 || clean.length > 16) {
      return { ok: false, error: 'Explorer Name must be 3–16 characters.' };
    }
    this.profile.username = clean;
    if (this.world?.worldLock) {
      this.world.worldLock.ownerName = clean;
      await this.persistWorld();
    }
    await this.persistProfile();
    this.emitProfile(`Renamed explorer to ${clean}.`);
    return { ok: true, profile: structuredClone(this.profile) };
  }

  async setDeveloperMode(
    enabled: boolean
  ): Promise<{ ok: true; profile: SoloProfileRecord } | { ok: false; error: string }> {
    await this.ensureInitialized();
    if (!this.profile) return { ok: false, error: 'No local profile found.' };
    this.profile.developerModeEnabled = Boolean(enabled);
    this.profile.role = enabled ? 'admin' : 'player';
    if (this.activePlayerPose) {
      this.activePlayerPose.role = this.profile.role;
    }
    await this.persistProfile();
    this.emitProfile(
      enabled
        ? 'Developer Tool Panel enabled — Admin Power Tools unlocked.'
        : 'Developer Tool Panel disabled.'
    );
    return { ok: true, profile: structuredClone(this.profile) };
  }

  async renameWorld(
    rawName: string
  ): Promise<{ ok: true; world: WorldState } | { ok: false; error: string }> {
    await this.ensureInitialized();
    if (!this.profile || !this.world) return { ok: false, error: 'No local world found.' };
    const clean = sanitizeWorldName(rawName);
    if (clean.length < 3 || clean.length > 20) {
      return { ok: false, error: 'World Name must be 3–20 letters, numbers, _ or -.' };
    }
    if (isSystemWorld(clean)) {
      return { ok: false, error: 'Choose a personal world name (system names are reserved).' };
    }
    this.world.name = clean;
    this.world.revision += 1;
    this.profile.ownedWorldName = clean;
    await this.persistProfile();
    await this.persistWorld();
    this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries() });
    this.emitProfile(`Renamed world to ${clean}.`);
    return { ok: true, world: structuredClone(this.world) };
  }

  async resetWorld(): Promise<
    { ok: true; world: WorldState } | { ok: false; error: string }
  > {
    await this.ensureInitialized();
    if (!this.profile || !this.world) return { ok: false, error: 'No local world found.' };
    const fresh = buildFreshHomeworld(this.profile, this.world.name);
    this.world = fresh;
    this.worldDamage.clear();
    this.worldDrops.clear();
    await this.persistWorld();
    this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries() });
    return { ok: true, world: structuredClone(fresh) };
  }

  async resetEverything(): Promise<void> {
    this.stopTickLoop();
    this.inWorld = false;
    this.activePlayerPose = null;
    this.profile = null;
    this.world = null;
    this.worldDamage.clear();
    this.worldDrops.clear();
    this.gameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
    await this.kv.delete(KEY_SOLO_PROFILE);
    await this.kv.delete(KEY_SOLO_WORLD);
    await this.kv.delete(KEY_CONFIG);
    await this.kv.delete(LEGACY_KEY_ACCOUNTS);
    await this.kv.delete(LEGACY_KEY_SESSIONS);
    await this.kv.delete(LEGACY_KEY_WORLD_INDEX);
    await this.kv.clear();
    this.initialized = true;
    this.initPromise = null;
  }

  // ---------------------------------------------------------------------------
  // Portable JSON Backup Export / Preview / Import
  // ---------------------------------------------------------------------------

  async exportSoloBackup(): Promise<string> {
    await this.ensureInitialized();
    if (!this.profile || !this.world) {
      throw new Error('Create a profile and world before exporting a backup.');
    }
    const payload: AlteriaSoloBackupV1 = {
      format: 'alteria-solo-backup-v1',
      appVersion: APP_VERSION,
      exportedAt: Date.now(),
      profile: structuredClone(this.profile),
      world: structuredClone(this.world),
      gameConfig: cloneGameConfig(this.gameConfig),
    };
    return JSON.stringify(payload, null, 2);
  }

  previewBackupJson(
    rawJson: string
  ): { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string } {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Backup file is empty or unreadable.' };
      }
      if (parsed.format === 'alteria-solo-backup-v1') {
        const p = parsed.profile as Partial<SoloProfileRecord> | undefined;
        const w = parsed.world as Partial<WorldState> | undefined;
        if (!p || !w || typeof p.username !== 'string' || typeof w.name !== 'string') {
          return { ok: false, error: 'Solo backup is missing profile or world data.' };
        }
        return {
          ok: true,
          summary: {
            format: 'alteria-solo-backup-v1',
            explorerName: p.username,
            worldName: w.name,
            level: Math.max(1, Math.floor(p.level ?? 1)),
            worldLevel: Math.max(1, Math.floor(w.worldLevel ?? 1)),
            exportedAt: typeof parsed.exportedAt === 'number' ? parsed.exportedAt : Date.now(),
          },
        };
      }
      if (parsed.format === 'alteria-offline-backup-v1') {
        const legacy = parsed as unknown as LegacyOfflineBackupV1;
        if (!Array.isArray(legacy.accounts) || !Array.isArray(legacy.worlds)) {
          return { ok: false, error: 'Legacy backup is missing accounts or worlds.' };
        }
        const primary = pickPrimaryLegacyAccount(legacy.accounts);
        if (!primary) {
          return { ok: false, error: 'Legacy backup contains no valid profile.' };
        }
        const chosenWorld = pickLegacyWorld(legacy.worlds, primary.ownedWorldName);
        return {
          ok: true,
          summary: {
            format: 'alteria-offline-backup-v1',
            explorerName: sanitizeExplorerName(primary.username ?? '') || 'Explorer',
            worldName:
              sanitizeWorldName(chosenWorld?.name || primary.ownedWorldName || '') || 'SANCTUARY',
            level: Math.max(1, Math.floor(primary.level ?? 1)),
            worldLevel: Math.max(1, Math.floor(chosenWorld?.worldLevel ?? 1)),
            exportedAt: typeof legacy.exportedAt === 'number' ? legacy.exportedAt : Date.now(),
          },
        };
      }
      return { ok: false, error: 'Unsupported backup format.' };
    } catch {
      return { ok: false, error: 'Could not parse backup JSON file.' };
    }
  }

  async importSoloBackup(
    rawJson: string
  ): Promise<
    | { ok: true; summary: BackupPreviewSummary; migratedFromLegacy: boolean }
    | { ok: false; error: string }
  > {
    const preview = this.previewBackupJson(rawJson);
    if (!preview.ok) return preview;

    try {
      const parsed = JSON.parse(rawJson) as AlteriaSoloBackupV1 | LegacyOfflineBackupV1;
      let nextProfile: SoloProfileRecord;
      let nextWorld: WorldState;
      let migratedFromLegacy = false;

      if (parsed.format === 'alteria-solo-backup-v1') {
        const p = parsed.profile;
        const w = parsed.world;
        nextProfile = {
          ...p,
          username: sanitizeExplorerName(p.username) || 'Explorer',
          role: 'player',
          inventory: sanitizeInventorySlots(p.inventory),
          equipped: sanitizeEquipped(p.equipped),
          stats: { ...createEmptyStats(), ...(p.stats ?? {}) },
          claimedAchievements: Array.isArray(p.claimedAchievements)
            ? p.claimedAchievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id))
            : [],
          ownedWorldName: sanitizeWorldName(p.ownedWorldName || w.name) || 'SANCTUARY',
          updatedAt: Date.now(),
        };
        nextWorld = hydrateAndSanitizeWorld(w, nextProfile);
        this.gameConfig = sanitizeGameConfig(parsed.gameConfig ?? DEFAULT_GAME_CONFIG);
      } else {
        migratedFromLegacy = true;
        const primary = pickPrimaryLegacyAccount(parsed.accounts);
        if (!primary) {
          return { ok: false, error: 'Legacy backup contains no valid profile.' };
        }
        const chosenWorld = pickLegacyWorld(parsed.worlds, primary.ownedWorldName);
        const worldName =
          sanitizeWorldName(chosenWorld?.name || primary.ownedWorldName || '') || 'SANCTUARY';
        nextProfile = normalizeSoloProfileFromLegacy(primary, worldName);
        nextWorld = chosenWorld
          ? hydrateAndSanitizeWorld(chosenWorld, nextProfile)
          : buildFreshHomeworld(nextProfile, worldName);
        nextProfile.ownedWorldName = nextWorld.name;
        this.gameConfig = sanitizeGameConfig(parsed.gameConfig ?? DEFAULT_GAME_CONFIG);
      }

      await this.kv.clear();
      this.profile = nextProfile;
      this.world = nextWorld;
      this.worldDamage.clear();
      this.worldDrops.clear();
      await this.kv.set(KEY_CONFIG, this.gameConfig);
      await this.persistProfile();
      await this.persistWorld();
      this.initialized = true;

      return {
        ok: true,
        migratedFromLegacy,
        summary: {
          format: parsed.format,
          explorerName: nextProfile.username,
          worldName: nextWorld.name,
          level: nextProfile.level,
          worldLevel: nextWorld.worldLevel ?? 1,
          exportedAt: typeof parsed.exportedAt === 'number' ? parsed.exportedAt : Date.now(),
        },
      };
    } catch {
      return { ok: false, error: 'Failed to import backup JSON file.' };
    }
  }

  // ---------------------------------------------------------------------------
  // Auth / Profile / World Summaries
  // ---------------------------------------------------------------------------

  private getServerInfo(): ServerIdentityInfo {
    return {
      serverId: 'solo_local',
      serverName: 'Local Device',
      serverType: 'offline_local',
      accessMode: 'public',
      ownerName: this.profile?.username ?? 'Explorer',
      isOwner: true,
      isServerAdmin: false,
      adminPermissions: createFullAdminPermissions(),
      maxPlayers: 1,
      motd: 'Offline single-player world saved on this device.',
    };
  }

  toAuthUserProfile(): AuthUserProfile | null {
    if (!this.profile) return null;
    const p = this.profile;
    return {
      playerId: p.id,
      playerName: p.username,
      email: '',
      role: p.developerModeEnabled ? 'admin' : 'player',
      gems: p.gems,
      alterbits: p.alterbits,
      pixobytes: p.pixobytes,
      xp: p.xp,
      level: p.level,
      cropMasteryXp: p.cropMasteryXp,
      cropMasteryLevel: p.cropMasteryLevel,
      farmablockMasteryXp: p.farmablockMasteryXp,
      farmablockMasteryLevel: p.farmablockMasteryLevel,
      inventory: p.inventory.map((s) => ({ ...s })),
      equipped: { ...p.equipped },
      stats: { ...p.stats },
      claimedAchievements: [...p.claimedAchievements],
      friends: [],
      incomingRequests: [],
      favoriteWorlds: [p.ownedWorldName],
      recentWorlds: [p.ownedWorldName],
      activeBuffs: [],
      unclaimedWl: p.unclaimedWl,
      hasClaimedStarterLootbox: p.hasClaimedStarterLootbox,
      maxInventorySlots: p.maxInventorySlots,
      ownedWorldName: p.ownedWorldName,
      riftCompletions: {},
      riftPermits: {},
      fishingScore: 0,
      wateringCanCharges: p.wateringCanCharges ?? 0,
      anglerMasteryLevel: p.anglerMasteryLevel ?? 1,
      anglerMasteryXp: p.anglerMasteryXp ?? 0,
      serverInfo: this.getServerInfo(),
    };
  }

  listWorldSummaries(): WorldSummary[] {
    if (!this.world || !this.profile) return [];
    const w = this.world;
    return [
      {
        name: w.name,
        playerCount: this.inWorld ? 1 : 0,
        isPersonalRealm: true,
        accessKind: 'home',
        ownerName: this.profile.username,
        ownerId: this.profile.id,
        publicAccess: false,
        width: w.width,
        height: w.height,
        worldLevel: w.worldLevel ?? 1,
        worldXp: w.worldXp ?? 0,
      },
    ];
  }

  // ---------------------------------------------------------------------------
  // In-Memory Socket Channel (used by GameSocketClient)
  // ---------------------------------------------------------------------------

  connectSocket(emit: (msg: ServerMessage) => void): {
    send: (msg: ClientMessage) => void;
    close: () => void;
  } {
    this.activeEmitter = emit;
    this.startTickLoop();
    return {
      send: (msg: ClientMessage) => {
        void this.handleClientMessage(msg);
      },
      close: () => {
        if (this.activeEmitter === emit) {
          this.activeEmitter = null;
          this.inWorld = false;
          this.activePlayerPose = null;
          this.stopTickLoop();
          void this.flush();
        }
      },
    };
  }

  private emit(msg: ServerMessage): void {
    this.activeEmitter?.(msg);
  }

  private emitProfile(notice?: string): void {
    const p = this.toAuthUserProfile();
    if (!p) return;
    this.emit({
      type: 'profile_updated',
      gems: p.gems,
      alterbits: p.alterbits,
      pixobytes: p.pixobytes,
      xp: p.xp,
      level: p.level,
      cropMasteryXp: p.cropMasteryXp,
      cropMasteryLevel: p.cropMasteryLevel,
      farmablockMasteryXp: p.farmablockMasteryXp,
      farmablockMasteryLevel: p.farmablockMasteryLevel,
      role: p.role,
      email: p.email,
      inventory: p.inventory,
      equipped: p.equipped,
      stats: p.stats,
      claimedAchievements: p.claimedAchievements,
      friends: p.friends,
      incomingRequests: p.incomingRequests,
      favoriteWorlds: p.favoriteWorlds,
      recentWorlds: p.recentWorlds,
      activeBuffs: p.activeBuffs,
      unclaimedWl: p.unclaimedWl,
      hasClaimedStarterLootbox: p.hasClaimedStarterLootbox,
      maxInventorySlots: p.maxInventorySlots,
      ownedWorldName: p.ownedWorldName,
      riftCompletions: {},
      riftPermits: {},
      fishingScore: 0,
      wateringCanCharges: p.wateringCanCharges ?? 0,
      anglerMasteryLevel: p.anglerMasteryLevel ?? 1,
      anglerMasteryXp: p.anglerMasteryXp ?? 0,
      serverInfo: p.serverInfo,
      ...(notice ? { notice } : {}),
    });
  }

  private emitHomeworldState(world: WorldState, notice?: string): void {
    this.emit({
      type: 'homeworld_state_updated',
      worldName: world.name,
      homeworldSchemaVersion: world.homeworldSchemaVersion ?? HOMEWORLD_SCHEMA_VERSION,
      sizeTier: world.sizeTier ?? 1,
      buildWidth: world.buildWidth ?? world.width,
      buildHeight: world.buildHeight ?? world.height,
      fertilityLevel: world.fertilityLevel ?? 1,
      powerCapacityLevel: world.powerCapacityLevel ?? 1,
      coreTokens: world.coreTokens ?? 0,
      worldLevel: world.worldLevel ?? 1,
      worldXp: world.worldXp ?? 0,
      revision: world.revision,
      ...(notice ? { notice } : {}),
    });
  }

  private emitTileUpdate(world: WorldState, tx: number, ty: number): void {
    const idx = tileIndexIn(world, tx, ty);
    const key = `${tx},${ty}`;
    this.emit({
      type: 'tile_updated',
      tx,
      ty,
      fg: world.fg[idx],
      bg: world.bg[idx],
      plant: world.plants[key] ?? null,
      worldLock:
        world.worldLock && world.worldLock.x === tx && world.worldLock.y === ty
          ? world.worldLock
          : null,
      matteragenEngine: world.matteragenEngines?.[key] ?? null,
      atmMachine: world.atmMachines?.[key] ?? null,
      tackleBox: world.tackleBoxes?.[key] ?? null,
      vaultbox: world.vaultboxes?.[key] ?? null,
      displayBlock: world.displayBlocks?.[key] ?? null,
      mannequin: world.mannequinBlocks?.[key] ?? null,
      signText: world.signs?.[key] ?? null,
      doorLink: world.doorLinks?.[key] ?? null,
      revision: world.revision,
    });
  }

  private spawnHarvestDrops(
    world: WorldState,
    profileId: string,
    tx: number,
    ty: number,
    entries: ReadonlyArray<{ itemId: number; qty: number; isGem?: boolean }>
  ): WorldDrop[] {
    const now = Date.now();
    const valid = entries.filter((e) => Number.isFinite(e.qty) && e.qty > 0);
    const centerX = tx * TILE_SIZE + TILE_SIZE * 0.5;
    const centerY = ty * TILE_SIZE + TILE_SIZE * 0.48;
    const spawned: WorldDrop[] = [];
    for (let i = 0; i < valid.length; i++) {
      const e = valid[i];
      const spreadX =
        valid.length <= 1 ? 0 : Math.round((i - (valid.length - 1) * 0.5) * 14);
      const dropX = Math.max(
        TILE_SIZE * 0.4,
        Math.min((world.width - 0.4) * TILE_SIZE, centerX + spreadX)
      );
      const drop: WorldDrop = {
        id: randomId('drop'),
        itemId: e.isGem ? 0 : e.itemId,
        qty: Math.max(1, Math.floor(e.qty)),
        x: dropX,
        y: centerY,
        ...(e.isGem ? { isGem: true } : {}),
        droppedByPlayerId: profileId,
        pickupUnlockAt: now + 260,
      };
      this.worldDrops.set(drop.id, drop);
      this.emit({ type: 'drop_spawned', drop });
      spawned.push(drop);
    }
    return spawned;
  }

  private startTickLoop(): void {
    this.stopTickLoop();
    if (typeof setInterval === 'undefined') return;
    this.tickTimer = setInterval(() => {
      void this.tickActiveWorld(Date.now());
    }, 1000);
    const maybeTimer = this.tickTimer as unknown as { unref?: () => void };
    if (typeof maybeTimer.unref === 'function') {
      maybeTimer.unref();
    }
  }

  private stopTickLoop(): void {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  async tickActiveWorld(now = Date.now()): Promise<void> {
    if (!this.inWorld || !this.world) return;
    const world = this.world;
    let changed = false;
    const updatedCoords: Array<{ tx: number; ty: number }> = [];

    if (world.matteragenEngines) {
      for (const eng of Object.values(world.matteragenEngines)) {
        if (getProviderStatus(eng) !== 'active') continue;
        const cycleLv = getMatteragenCycleLevel(eng);
        const yieldLv = getMatteragenYieldLevel(eng);
        const interval = getEffectiveMatteragenCycleMs(eng.typeId, cycleLv);
        const startedAt = eng.cycleStartedAtMs || eng.lastHarvestMs || eng.placedAtMs || now;
        if (now - startedAt >= interval) {
          eng.status = 'ready';
          eng.isReady = true;
          eng.active = false;
          eng.reservedPowerMilliUnits = 0;
          eng.storedDrops = rollMatteragenYieldV2(eng.typeId, yieldLv);
          changed = true;
          updatedCoords.push({ tx: eng.x, ty: eng.y });
        }
      }
    }

    if (world.atmMachines) {
      for (const atm of Object.values(world.atmMachines)) {
        if (getProviderStatus(atm) !== 'active') continue;
        const interval = atm.intervalMs || ATM_MIN_INTERVAL_MS;
        const startedAt = atm.cycleStartedAtMs || atm.lastHarvestMs || atm.placedAtMs || now;
        if (now - startedAt >= interval) {
          atm.status = 'ready';
          atm.isReady = true;
          atm.active = false;
          atm.reservedPowerMilliUnits = 0;
          atm.storedGems = rollAtmGems();
          changed = true;
          updatedCoords.push({ tx: atm.x, ty: atm.y });
        }
      }
    }

    if (world.tackleBoxes) {
      for (const tb of Object.values(world.tackleBoxes)) {
        if (getProviderStatus(tb) !== 'active') continue;
        const interval = tb.intervalMs || 60 * 60 * 1000;
        const startedAt = tb.cycleStartedAtMs || tb.lastHarvestMs || tb.placedAtMs || now;
        if (now - startedAt >= interval) {
          tb.status = 'ready';
          tb.isReady = true;
          tb.active = false;
          tb.reservedPowerMilliUnits = 0;
          tb.storedBaits = rollTackleBoxBaits();
          changed = true;
          updatedCoords.push({ tx: tb.x, ty: tb.y });
        }
      }
    }

    if (changed) {
      world.revision += 1;
      await this.persistWorld();
      for (const c of updatedCoords) {
        this.emitTileUpdate(world, c.tx, c.ty);
      }
      this.emitHomeworldState(world);
    }
  }

  private isDuplicateTxId(txId?: string): boolean {
    if (typeof txId !== 'string') return false;
    const clean = txId.trim();
    return clean.length > 0 && this.processedTxIds.has(clean);
  }

  private recordTxId(txId?: string): void {
    if (typeof txId !== 'string') return;
    const clean = txId.trim();
    if (!clean) return;
    this.processedTxIds.add(clean);
    if (this.processedTxIds.size > 500) {
      const oldest = this.processedTxIds.values().next().value;
      if (oldest !== undefined) this.processedTxIds.delete(oldest);
    }
  }

  private canFitInventoryGrants(
    profile: SoloProfileRecord,
    grants: ReadonlyArray<{ itemId: number; qty: number }>
  ): { ok: boolean; reason?: string } {
    const aggregated = new Map<number, number>();
    for (const g of grants) {
      if (
        !Number.isInteger(g.qty) ||
        g.qty <= 0 ||
        g.itemId === ITEM_IDS.AIR ||
        !isRetainedItemId(g.itemId) ||
        !getItemDef(g.itemId)
      ) {
        return { ok: false, reason: 'Invalid catalog item in purchase.' };
      }
      aggregated.set(g.itemId, (aggregated.get(g.itemId) ?? 0) + g.qty);
    }

    const existingIds = new Set<number>();
    for (const slot of profile.inventory) {
      if (slot.qty > 0) existingIds.add(slot.itemId);
    }

    let newStandardSlots = 0;
    let newWardrobeSlots = 0;
    for (const itemId of aggregated.keys()) {
      if (existingIds.has(itemId)) continue;
      if (isWardrobeItem(itemId)) {
        newWardrobeSlots += 1;
      } else if (isStandardBackpackItem(itemId)) {
        newStandardSlots += 1;
      }
    }

    const currentStandard = countStandardBackpackSlots(profile.inventory);
    if (currentStandard + newStandardSlots > profile.maxInventorySlots) {
      return {
        ok: false,
        reason: `Backpack needs ${newStandardSlots} free slot${newStandardSlots === 1 ? '' : 's'} (${currentStandard}/${profile.maxInventorySlots} used).`,
      };
    }

    const currentWardrobe = countWardrobeSlots(profile.inventory);
    if (currentWardrobe + newWardrobeSlots > MAX_WARDROBE_SLOTS) {
      return {
        ok: false,
        reason: `Wardrobe needs ${newWardrobeSlots} free slot${newWardrobeSlots === 1 ? '' : 's'} (${currentWardrobe}/${MAX_WARDROBE_SLOTS} used).`,
      };
    }

    return { ok: true };
  }

  private addInventory(profile: SoloProfileRecord, itemId: number, qty: number): boolean {
    if (qty <= 0 || itemId === ITEM_IDS.AIR || !isRetainedItemId(itemId)) return false;
    const existing = profile.inventory.find((s) => s.itemId === itemId);
    if (existing) {
      existing.qty += qty;
      return true;
    }
    if (isWardrobeItem(itemId)) {
      if (countWardrobeSlots(profile.inventory) >= MAX_WARDROBE_SLOTS) return false;
    } else if (isStandardBackpackItem(itemId)) {
      if (countStandardBackpackSlots(profile.inventory) >= profile.maxInventorySlots) return false;
    }
    profile.inventory.push({ itemId, qty });
    return true;
  }

  private consumeInventory(profile: SoloProfileRecord, itemId: number, qty: number): boolean {
    if (qty <= 0) return true;
    const idx = profile.inventory.findIndex((s) => s.itemId === itemId);
    if (idx < 0 || profile.inventory[idx].qty < qty) return false;
    profile.inventory[idx].qty -= qty;
    if (profile.inventory[idx].qty <= 0 && itemId !== ITEM_IDS.FIST && itemId !== ITEM_IDS.WRENCH) {
      profile.inventory.splice(idx, 1);
    }
    return true;
  }

  private awardXp(profile: SoloProfileRecord, world: WorldState, amount: number): void {
    const res = addXp(profile.xp, profile.level, amount);
    profile.xp = res.xp;
    profile.level = res.level;
    world.worldXp = (world.worldXp ?? 0) + amount;
    let nextReq = worldXpForNextLevel(world.worldLevel ?? 1, this.gameConfig.datasets?.worldCoreXp);
    while (world.worldXp >= nextReq) {
      world.worldXp -= nextReq;
      world.worldLevel = (world.worldLevel ?? 1) + 1;
      world.coreTokens = (world.coreTokens ?? 0) + 2;
      nextReq = worldXpForNextLevel(world.worldLevel, this.gameConfig.datasets?.worldCoreXp);
    }
  }

  private sendAck(msg: ClientMessage, ok: boolean, errorMessage?: string): void {
    const meta = msg as ClientMessage & { ackId?: string };
    if (!meta.ackId) return;
    this.emit({
      type: 'action_ack',
      ackId: meta.ackId,
      actionType: msg.type,
      ok,
      serverTime: Date.now(),
      worldName: this.world?.name ?? null,
      worldRevision: this.world?.revision ?? null,
      ...(errorMessage ? { errorMessage } : {}),
    });
  }

  async handleClientMessage(msg: ClientMessage): Promise<void> {
    await this.ensureInitialized();

    if (msg.type === 'hello') {
      const authProfile = this.toAuthUserProfile();
      if (!authProfile) {
        this.emit({ type: 'auth_error', message: 'Create your explorer profile to begin.' });
        return;
      }
      this.emit({
        type: 'welcome',
        ...authProfile,
        gameConfig: cloneGameConfig(this.gameConfig),
        exchange: buildEmptyExchange(),
        sessionToken: SOLO_PROFILE_TOKEN,
      });
      this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries() });
      return;
    }

    if (msg.type === 'ping') {
      this.emit({
        type: 'pong',
        clientTime: msg.clientTime,
        serverTime: Date.now(),
        worldName: this.inWorld ? this.world?.name ?? null : null,
        worldRevision: this.world?.revision ?? null,
        playerCount: this.inWorld ? 1 : 0,
        authenticated: Boolean(this.profile),
      });
      return;
    }

    const profile = this.profile;
    const world = this.world;
    if (!profile || !world) {
      this.sendAck(msg, false, 'No local profile or world initialized.');
      return;
    }

    if (msg.type === 'list_worlds') {
      this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries() });
      return;
    }

    if (msg.type === 'join_world') {
      this.inWorld = true;
      await this.persistWorld();

      const spawnX = msg.resumePosition?.x ?? world.spawnX * TILE_SIZE;
      const spawnY = msg.resumePosition?.y ?? (world.spawnY - 1) * TILE_SIZE;
      const pose: RemotePlayerState = {
        id: profile.id,
        name: profile.username,
        role: profile.developerModeEnabled ? 'admin' : 'player',
        level: profile.level,
        x: spawnX,
        y: spawnY,
        vx: 0,
        vy: 0,
        facing: 1,
        grounded: true,
        punching: false,
        shirtColor: '#38bdf8',
        equipped: { ...profile.equipped },
      };
      this.activePlayerPose = pose;
      this.emit({
        type: 'world_joined',
        world: structuredClone(world),
        players: [pose],
        drops: Array.from(this.worldDrops.values()),
        chatHistory: [],
      });
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'leave_world') {
      this.inWorld = false;
      this.activePlayerPose = null;
      await this.flush();
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'move') {
      if (this.activePlayerPose) {
        this.activePlayerPose.x = msg.x;
        this.activePlayerPose.y = msg.y;
        this.activePlayerPose.vx = msg.vx;
        this.activePlayerPose.vy = msg.vy;
        this.activePlayerPose.facing = msg.facing;
        this.activePlayerPose.grounded = msg.grounded;
      }
      return;
    }

    if (msg.type === 'equip_wearable') {
      const def = getItemDef(msg.itemId);
      const rawSlot = getWardrobeSlotForItem(msg.itemId);
      if (!def || !rawSlot) {
        this.emit({ type: 'world_error', message: 'This item cannot be equipped.' });
        this.sendAck(msg, false, 'Item is not equippable.');
        return;
      }
      const slot = rawSlot === 'hair' ? 'head' : rawSlot;
      const equippedRecord = profile.equipped as Record<string, number | undefined>;
      const cur = equippedRecord[slot];
      let notice: string;
      if (cur === msg.itemId) {
        delete equippedRecord[slot];
        if (slot === 'head') delete equippedRecord.hair;
        notice = `Unequipped ${def.name}.`;
      } else {
        const ownsItem = profile.inventory.some((s) => s.itemId === msg.itemId && s.qty > 0);
        if (!ownsItem) {
          this.emit({ type: 'world_error', message: `You do not own ${def.name}.` });
          this.sendAck(msg, false, 'Item not owned.');
          return;
        }
        equippedRecord[slot] = msg.itemId;
        if (slot === 'head') delete equippedRecord.hair;
        notice = `Equipped ${def.name}!`;
      }
      if (this.activePlayerPose) {
        this.activePlayerPose.equipped = { ...profile.equipped };
      }
      await this.persistProfile();
      this.emitProfile(notice);
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'admin_action') {
      if (!profile.developerModeEnabled || profile.role !== 'admin') {
        this.emit({
          type: 'world_error',
          message: 'Enable Developer Tool Panel in Profile Settings to use Admin Power Tools.',
        });
        this.sendAck(msg, false, 'Developer mode disabled.');
        return;
      }
      await this.handleAdminAction(profile, world, msg);
      return;
    }

    if (msg.type === 'buy_gem_store') {
      if (this.isDuplicateTxId(msg.txId)) {
        this.emit({ type: 'world_error', message: 'Duplicate transaction ignored.' });
        this.sendAck(msg, false, 'Duplicate transaction.');
        return;
      }
      const listing = GEM_STORE_LISTINGS.find((l) => l.id === msg.listingId);
      if (!listing) {
        this.emit({ type: 'world_error', message: 'Store listing not found.' });
        this.sendAck(msg, false, 'Store listing not found.');
        return;
      }
      const qty = msg.qty === undefined ? 1 : msg.qty;
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
        this.emit({ type: 'world_error', message: 'Quantity must be a whole number from 1 to 99.' });
        this.sendAck(msg, false, 'Invalid purchase quantity.');
        return;
      }
      const totalCost = listing.gemPrice * qty;
      if (profile.gems < totalCost) {
        this.emit({
          type: 'world_error',
          message: `Need ${totalCost.toLocaleString()} Gems.`,
        });
        this.sendAck(msg, false, 'Insufficient Gems.');
        return;
      }

      const bonusDrops: Array<{ itemId: number; qty: number }> = [];
      if (listing.randomPool && listing.randomPool.entries.length > 0) {
        for (let i = 0; i < qty; i += 1) {
          bonusDrops.push(...rollStoreRandomPool(listing.randomPool));
        }
      }
      const combinedGrants: Array<{ itemId: number; qty: number }> = [
        ...listing.grants.map((g) => ({ itemId: g.itemId, qty: g.qty * qty })),
        ...bonusDrops,
      ];
      const fit = this.canFitInventoryGrants(profile, combinedGrants);
      if (!fit.ok) {
        const reason = fit.reason ?? 'Inventory is full.';
        this.emit({ type: 'world_error', message: reason });
        this.sendAck(msg, false, reason);
        return;
      }

      // Atomic commit: all validations passed
      this.recordTxId(msg.txId);
      profile.gems -= totalCost;
      profile.stats.storePurchases += qty;
      for (const grant of combinedGrants) {
        this.addInventory(profile, grant.itemId, grant.qty);
      }
      await this.persistProfile();
      const qtyPrefix = qty > 1 ? `${qty}× ` : '';
      this.emitProfile(
        bonusDrops.length > 0
          ? `Purchased ${qtyPrefix}${listing.name} (+${bonusDrops.length} bonus supply rolls)!`
          : `Purchased ${qtyPrefix}${listing.name}!`
      );
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'vendor_action') {
      if (this.isDuplicateTxId(msg.txId)) {
        this.emit({ type: 'world_error', message: 'Duplicate transaction ignored.' });
        this.sendAck(msg, false, 'Duplicate transaction.');
        return;
      }

      const parseValidatedQty = (maxQty: number): number | null => {
        const q = msg.qty === undefined ? 1 : msg.qty;
        if (!Number.isInteger(q) || q < 1 || q > maxQty) return null;
        return q;
      };

      if (msg.action === 'reclaim_hoe') {
        const hasHoe = profile.inventory.some((s) => s.itemId === ITEM_IDS.FARMING_HOE && s.qty > 0);
        if (hasHoe) {
          this.emitProfile('You already carry a Farming Hoe in your Wardrobe.');
          this.sendAck(msg, true);
          return;
        }
        const fit = this.canFitInventoryGrants(profile, [{ itemId: ITEM_IDS.FARMING_HOE, qty: 1 }]);
        if (!fit.ok) {
          const reason = fit.reason ?? 'Wardrobe is full.';
          this.emit({ type: 'world_error', message: reason });
          this.sendAck(msg, false, reason);
          return;
        }
        this.recordTxId(msg.txId);
        this.addInventory(profile, ITEM_IDS.FARMING_HOE, 1);
        await this.persistProfile();
        this.emitProfile('Reclaimed your Farming Hoe!');
        this.sendAck(msg, true);
        return;
      }

      if (msg.action === 'buy_hoe') {
        const qty = parseValidatedQty(10);
        if (qty === null) {
          this.emit({ type: 'world_error', message: 'Quantity must be a whole number from 1 to 10.' });
          this.sendAck(msg, false, 'Invalid purchase quantity.');
          return;
        }
        const cost = 50 * qty;
        if (profile.alterbits < cost) {
          this.emit({ type: 'world_error', message: `Need ${cost.toLocaleString()} Digibits for Farming Hoe.` });
          this.sendAck(msg, false, 'Insufficient Digibits.');
          return;
        }
        const fit = this.canFitInventoryGrants(profile, [{ itemId: ITEM_IDS.FARMING_HOE, qty }]);
        if (!fit.ok) {
          const reason = fit.reason ?? 'Wardrobe is full.';
          this.emit({ type: 'world_error', message: reason });
          this.sendAck(msg, false, reason);
          return;
        }
        this.recordTxId(msg.txId);
        profile.alterbits -= cost;
        this.addInventory(profile, ITEM_IDS.FARMING_HOE, qty);
        profile.stats.storePurchases += qty;
        await this.persistProfile();
        this.emitProfile(
          qty > 1
            ? `Purchased ${qty}× Farming Hoe for ${cost.toLocaleString()} Digibits!`
            : 'Purchased Farming Hoe!'
        );
        this.sendAck(msg, true);
        return;
      }

      if (msg.action === 'buy_pond_water') {
        const qty = parseValidatedQty(100);
        if (qty === null) {
          this.emit({ type: 'world_error', message: 'Quantity must be a whole number from 1 to 100.' });
          this.sendAck(msg, false, 'Invalid purchase quantity.');
          return;
        }
        const cost = POND_WATER_DIGIBITS_PRICE * qty;
        if (profile.alterbits < cost) {
          this.emit({ type: 'world_error', message: `Need ${cost.toLocaleString()} Digibits for Pond Water.` });
          this.sendAck(msg, false, 'Insufficient Digibits.');
          return;
        }
        const fit = this.canFitInventoryGrants(profile, [{ itemId: ITEM_IDS.POND_WATER, qty }]);
        if (!fit.ok) {
          const reason = fit.reason ?? 'Backpack is full.';
          this.emit({ type: 'world_error', message: reason });
          this.sendAck(msg, false, reason);
          return;
        }
        this.recordTxId(msg.txId);
        profile.alterbits -= cost;
        this.addInventory(profile, ITEM_IDS.POND_WATER, qty);
        profile.stats.storePurchases += qty;
        await this.persistProfile();
        this.emitProfile(`Purchased ${qty}× Pond Water for ${cost.toLocaleString()} Digibits!`);
        this.sendAck(msg, true);
        return;
      }

      if ((msg.action as string) === 'buy_fishing_station') {
        const qty = parseValidatedQty(20);
        if (qty === null) {
          this.emit({ type: 'world_error', message: 'Quantity must be a whole number from 1 to 20.' });
          this.sendAck(msg, false, 'Invalid purchase quantity.');
          return;
        }
        const cost = FISHING_STATION_DIGIBITS_PRICE * qty;
        if (profile.alterbits < cost) {
          this.emit({ type: 'world_error', message: `Need ${cost.toLocaleString()} Digibits for Fishing Station.` });
          this.sendAck(msg, false, 'Insufficient Digibits.');
          return;
        }
        const fit = this.canFitInventoryGrants(profile, [{ itemId: ITEM_IDS.FISHING_STATION, qty }]);
        if (!fit.ok) {
          const reason = fit.reason ?? 'Backpack is full.';
          this.emit({ type: 'world_error', message: reason });
          this.sendAck(msg, false, reason);
          return;
        }
        this.recordTxId(msg.txId);
        profile.alterbits -= cost;
        this.addInventory(profile, ITEM_IDS.FISHING_STATION, qty);
        profile.stats.storePurchases += qty;
        await this.persistProfile();
        this.emitProfile(`Purchased ${qty}× Fishing Station for ${cost.toLocaleString()} Digibits!`);
        this.sendAck(msg, true);
        return;
      }

      if (msg.action === 'buy_seed') {
        const seedId = msg.itemId ?? 0;
        const spec = getCropSpec(seedId);
        if (!spec || !isCropSeed(seedId)) {
          this.emit({ type: 'world_error', message: 'Seed not found in Farmer’s Market.' });
          this.sendAck(msg, false, 'Invalid seed.');
          return;
        }
        const qty = parseValidatedQty(100);
        if (qty === null) {
          this.emit({ type: 'world_error', message: 'Seed quantity must be a whole number from 1 to 100.' });
          this.sendAck(msg, false, 'Invalid purchase quantity.');
          return;
        }
        const reqLevel = getCropMasteryRequiredLevel(spec.seedId);
        if (profile.cropMasteryLevel < reqLevel) {
          this.emit({
            type: 'world_error',
            message: `Requires Crop Mastery Lv.${reqLevel} to purchase ${spec.name} seeds.`,
          });
          this.sendAck(msg, false, 'Crop Mastery level too low.');
          return;
        }
        const totalCost = spec.seedAlterbitPrice * qty;
        if (profile.alterbits < totalCost) {
          this.emit({
            type: 'world_error',
            message: `Need ${totalCost.toLocaleString()} Digibits.`,
          });
          this.sendAck(msg, false, 'Insufficient Digibits.');
          return;
        }
        const fit = this.canFitInventoryGrants(profile, [{ itemId: spec.seedId, qty }]);
        if (!fit.ok) {
          const reason = fit.reason ?? 'Backpack is full.';
          this.emit({ type: 'world_error', message: reason });
          this.sendAck(msg, false, reason);
          return;
        }
        this.recordTxId(msg.txId);
        profile.alterbits -= totalCost;
        this.addInventory(profile, spec.seedId, qty);
        profile.stats.storePurchases += 1;
        await this.persistProfile();
        const seedDef = getItemDef(spec.seedId);
        this.emitProfile(
          `Bought ${qty}× ${seedDef?.name ?? spec.name} for ${totalCost.toLocaleString()} Digibits!`
        );
        this.sendAck(msg, true);
        return;
      }

      if (msg.action === 'buy_fertilizer') {
        const fertId = msg.itemId ?? 0;
        const fertSpec = getFertilizerSpec(fertId);
        if (!fertSpec) {
          this.emit({ type: 'world_error', message: 'Fertilizer not found.' });
          this.sendAck(msg, false, 'Invalid fertilizer.');
          return;
        }
        const qty = parseValidatedQty(100);
        if (qty === null) {
          this.emit({ type: 'world_error', message: 'Fertilizer quantity must be a whole number from 1 to 100.' });
          this.sendAck(msg, false, 'Invalid purchase quantity.');
          return;
        }
        const totalCost = fertSpec.cropAlterbitPrice * qty;
        if (profile.alterbits < totalCost) {
          this.emit({
            type: 'world_error',
            message: `Need ${totalCost.toLocaleString()} Digibits.`,
          });
          this.sendAck(msg, false, 'Insufficient Digibits.');
          return;
        }
        const fit = this.canFitInventoryGrants(profile, [{ itemId: fertSpec.id, qty }]);
        if (!fit.ok) {
          const reason = fit.reason ?? 'Backpack is full.';
          this.emit({ type: 'world_error', message: reason });
          this.sendAck(msg, false, reason);
          return;
        }
        this.recordTxId(msg.txId);
        profile.alterbits -= totalCost;
        this.addInventory(profile, fertSpec.id, qty);
        profile.stats.storePurchases += 1;
        await this.persistProfile();
        this.emitProfile(
          `Bought ${qty}× ${fertSpec.name} for ${totalCost.toLocaleString()} Digibits!`
        );
        this.sendAck(msg, true);
        return;
      }

      if (msg.action === 'sell_crop') {
        const itemId = msg.itemId ?? 0;
        const spec = getCropSpec(itemId);
        if (!spec || (!isCropItem(itemId) && !isCropBlock(itemId))) {
          this.emit({ type: 'world_error', message: 'Only harvested crops can be sold here.' });
          this.sendAck(msg, false, 'Not a sellable crop.');
          return;
        }
        const qty = parseValidatedQty(500);
        if (qty === null) {
          this.emit({ type: 'world_error', message: 'Sell quantity must be a whole number from 1 to 500.' });
          this.sendAck(msg, false, 'Invalid sell quantity.');
          return;
        }
        const slot = profile.inventory.find((s) => s.itemId === itemId && s.qty > 0);
        if (!slot) {
          this.emit({ type: 'world_error', message: 'You do not have this crop in your bag.' });
          this.sendAck(msg, false, 'Crop not in bag.');
          return;
        }
        const sellQty = Math.min(slot.qty, qty);
        if (!this.consumeInventory(profile, itemId, sellQty)) {
          this.sendAck(msg, false, 'Failed to sell crop.');
          return;
        }
        this.recordTxId(msg.txId);
        const earned = sellQty * spec.sellAlterbits;
        profile.alterbits += earned;
        await this.persistProfile();
        this.emitProfile(`Sold ${sellQty}× ${spec.name} for ${earned.toLocaleString()} Digibits!`);
        this.sendAck(msg, true);
        return;
      }

      if (msg.action === 'sell_all_crops') {
        const sellable = profile.inventory.filter(
          (s) => s.qty > 0 && (isCropItem(s.itemId) || isCropBlock(s.itemId)) && Boolean(getCropSpec(s.itemId))
        );
        if (sellable.length === 0) {
          this.emit({ type: 'world_error', message: 'No harvested crops in bag to sell.' });
          this.sendAck(msg, false, 'No crops to sell.');
          return;
        }
        this.recordTxId(msg.txId);
        let totalQty = 0;
        let totalEarned = 0;
        for (const s of sellable) {
          const spec = getCropSpec(s.itemId)!;
          const q = s.qty;
          if (this.consumeInventory(profile, s.itemId, q)) {
            totalQty += q;
            totalEarned += q * spec.sellAlterbits;
          }
        }
        profile.alterbits += totalEarned;
        await this.persistProfile();
        this.emitProfile(`Sold ${totalQty} crops for ${totalEarned.toLocaleString()} Digibits!`);
        this.sendAck(msg, true);
        return;
      }

      this.sendAck(msg, false, 'Unsupported vendor action.');
      return;
    }

    if (msg.type === 'claim_achievement') {
      const ach = ACHIEVEMENTS.find((a) => a.id === msg.achievementId);
      if (!ach || profile.claimedAchievements.includes(ach.id)) return;
      profile.claimedAchievements.push(ach.id);
      profile.gems += ach.gemReward ?? 0;
      await this.persistProfile();
      this.emitProfile(`Claimed achievement: ${ach.name}!`);
      return;
    }

    if (msg.type === 'upgrade_inventory_slots') {
      if (this.isDuplicateTxId(msg.txId)) {
        this.emit({ type: 'world_error', message: 'Duplicate transaction ignored.' });
        this.sendAck(msg, false, 'Duplicate transaction.');
        return;
      }
      const cost = 250;
      if (profile.maxInventorySlots >= 60) {
        this.emit({
          type: 'world_error',
          message: 'Backpack is already at maximum capacity (60 slots).',
        });
        this.sendAck(msg, false, 'Backpack at maximum capacity.');
        return;
      }
      if (profile.gems < cost) {
        this.emit({
          type: 'world_error',
          message: `Need ${cost.toLocaleString()} Gems to expand Backpack.`,
        });
        this.sendAck(msg, false, 'Insufficient Gems.');
        return;
      }
      this.recordTxId(msg.txId);
      profile.gems -= cost;
      profile.maxInventorySlots += 4;
      profile.stats.storePurchases += 1;
      await this.persistProfile();
      this.emitProfile(`Expanded Backpack to ${profile.maxInventorySlots} slots!`);
      this.sendAck(msg, true);
      return;
    }

    if (!this.inWorld) {
      this.sendAck(msg, false, 'Not in your world.');
      return;
    }

    if (msg.type === 'use_consumable') {
      if (isFertilizerItem(msg.itemId)) {
        const fertSpec = getFertilizerSpec(msg.itemId);
        if (!fertSpec || typeof msg.tx !== 'number' || typeof msg.ty !== 'number') {
          this.emit({
            type: 'world_error',
            message: 'Select a fertilizer and tap a growing crop to apply it.',
          });
          this.sendAck(msg, false, 'Select a growing crop tile.');
          return;
        }
        const { tx, ty } = msg;
        if (
          !inBoundsWorld(world, tx, ty) ||
          isHomeworldProtectedSystemTile(world, tx, ty) ||
          !hasEditPermission(world, profile.id, tx, ty, 'build')
        ) {
          this.emit({ type: 'world_error', message: 'Cannot apply fertilizer here.' });
          this.sendAck(msg, false, 'Cannot fertilize here.');
          return;
        }
        const key = `${tx},${ty}`;
        const plant = world.plants[key];
        if (!plant || !isCropSeed(plant.seedId)) {
          this.emit({ type: 'world_error', message: 'Fertilizer can only be applied to growing crops.' });
          this.sendAck(msg, false, 'No growing crop on tile.');
          return;
        }
        const now = Date.now();
        const growth = getPlantGrowthState(plant, now);
        if (growth.stage === 'mature') {
          this.emit({ type: 'world_error', message: 'This crop is already mature and ready to harvest!' });
          this.sendAck(msg, false, 'Crop already mature.');
          return;
        }
        if (plant.fertilizerKind === fertSpec.effectKind) {
          this.emit({ type: 'world_error', message: `${fertSpec.name} is already active on this crop.` });
          this.sendAck(msg, false, 'Already fertilized.');
          return;
        }
        if (!this.consumeInventory(profile, msg.itemId, 1)) {
          this.emit({ type: 'world_error', message: 'Fertilizer not in inventory.' });
          this.sendAck(msg, false, 'Missing fertilizer.');
          return;
        }
        if (fertSpec.effectKind === 'speed') {
          const remaining = Math.max(1000, plant.maturityAt - now);
          plant.maturityAt = now + Math.max(1000, Math.floor(remaining * 0.5));
        }
        plant.fertilizerKind = fertSpec.effectKind;
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitTileUpdate(world, tx, ty);
        this.emitProfile(
          fertSpec.effectKind === 'speed'
            ? 'Applied Rapid-Bloom Fertilizer! Remaining growth time halved.'
            : 'Applied Bountiful Harvest Fertilizer! +50% harvest yield boost.'
        );
        this.sendAck(msg, true);
        return;
      }
      this.sendAck(msg, false, 'Unsupported consumable.');
      return;
    }

    if (msg.type === 'pickup_drop') {
      const drop = this.worldDrops.get(msg.dropId);
      if (!drop) return;
      this.worldDrops.delete(msg.dropId);
      if (drop.isGem) {
        profile.gems += drop.qty;
      } else {
        this.addInventory(profile, drop.itemId, drop.qty);
      }
      await this.persistProfile();
      this.emit({ type: 'drop_removed', dropId: drop.id });
      this.emitProfile();
      return;
    }

    if (msg.type === 'plow_tile') {
      const isAdminEdit = Boolean(msg.adminEdit && profile.developerModeEnabled && profile.role === 'admin');
      const ctx = {
        id: profile.id,
        x: this.activePlayerPose?.x ?? 0,
        y: this.activePlayerPose?.y ?? 0,
        adminWorldEdit: isAdminEdit,
      };
      const check = canPlowTile(world, ctx, msg.tx, msg.ty, isAdminEdit ? 999 : 6);
      if (!check.ok) {
        this.emit({ type: 'world_error', message: check.reason || 'Cannot plow here.' });
        this.sendAck(msg, false, check.reason);
        return;
      }
      const idx = tileIndexIn(world, msg.tx, msg.ty);
      world.fg[idx] = ITEM_IDS.PLOWED_DIRT_SOIL;
      world.revision += 1;
      await this.persistWorld();
      this.emitTileUpdate(world, msg.tx, msg.ty);
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'place_tile') {
      if (!isRetainedItemId(msg.itemId)) {
        this.sendAck(msg, false, 'Item is not available.');
        return;
      }
      const isAdminEdit = Boolean(msg.adminEdit && profile.developerModeEnabled && profile.role === 'admin');
      const ctx = {
        id: profile.id,
        x: this.activePlayerPose?.x ?? 0,
        y: this.activePlayerPose?.y ?? 0,
        adminWorldEdit: isAdminEdit,
      };
      const check = canPlaceTile(world, ctx, msg.itemId, msg.tx, msg.ty, isAdminEdit ? 999 : 6);
      if (!check.ok) {
        this.emit({ type: 'world_error', message: check.reason || 'Cannot place tile here.' });
        this.sendAck(msg, false, check.reason);
        return;
      }
      if (!isAdminEdit && !this.consumeInventory(profile, msg.itemId, 1)) {
        this.emit({ type: 'world_error', message: 'Item not in inventory.' });
        this.sendAck(msg, false, 'Item not in inventory.');
        return;
      }
      const idx = tileIndexIn(world, msg.tx, msg.ty);
      const key = `${msg.tx},${msg.ty}`;
      const def = getItemDef(msg.itemId);
      const now = Date.now();

      if (def?.category === 'background') {
        world.bg[idx] = msg.itemId;
      } else if (def?.category === 'seed' || isCropSeed(msg.itemId)) {
        const baseGrowMs = def?.growthTimeMs ?? 30_000;
        const soilKey = `${msg.tx},${msg.ty + 1}`;
        const isSoilHydrated = Boolean(world.hydratedSoil?.[soilKey]);
        const growMs = isSoilHydrated
          ? Math.max(1000, Math.round(baseGrowMs * HYDRATED_GROWTH_SPEED_MULT))
          : baseGrowMs;
        world.plants[key] = {
          x: msg.tx,
          y: msg.ty,
          seedId: msg.itemId,
          plantedAt: now,
          maturityAt: now + growMs,
          ownerId: profile.id,
          ...(isSoilHydrated ? { hydrated: true, hydratedAt: now } : {}),
        };
      } else {
        world.fg[idx] = msg.itemId;
        if (isPondWaterItemId(msg.itemId)) {
          const deltas = stepFluidFrontier(world, new Set([key]), 4);
          if (deltas.length > 0) {
            this.emit({ type: 'fluid_delta', deltas });
          }
        } else if (isMatteragenItemId(msg.itemId)) {
          world.matteragenEngines = world.matteragenEngines ?? {};
          world.matteragenEngines[key] = {
            x: msg.tx,
            y: msg.ty,
            typeId: msg.itemId,
            instanceId: createMatteragenInstanceId(now),
            level: 1,
            cycleEfficiencyLevel: 1,
            energeticEfficiencyLevel: 1,
            resourcefulYieldLevel: 1,
            placedAtMs: now,
            lastHarvestMs: now,
            cycleDurationMs: getEffectiveMatteragenCycleMs(msg.itemId, 1),
            status: 'idle',
            isReady: false,
            active: false,
            reservedPowerMilliUnits: 0,
            storedDrops: [],
          };
        } else if (msg.itemId === ITEM_IDS.ATM_MACHINE) {
          world.atmMachines = world.atmMachines ?? {};
          world.atmMachines[key] = {
            x: msg.tx,
            y: msg.ty,
            ownerId: profile.id,
            placedAtMs: now,
            lastHarvestMs: now,
            intervalMs: rollAtmIntervalMs(),
            status: 'idle',
            isReady: false,
            active: false,
            reservedPowerMilliUnits: 0,
            storedGems: 0,
          };
        } else if (msg.itemId === ITEM_IDS.TACKLE_BOX) {
          world.tackleBoxes = world.tackleBoxes ?? {};
          world.tackleBoxes[key] = {
            x: msg.tx,
            y: msg.ty,
            ownerId: profile.id,
            placedAtMs: now,
            lastHarvestMs: now,
            cycleStartedAtMs: now,
            intervalMs: rollTackleBoxIntervalMs(),
            status: 'active',
            isReady: false,
            active: true,
            reservedPowerMilliUnits: 0,
            storedBaits: [],
          };
        } else if (msg.itemId === ITEM_IDS.BIO_INFUSER) {
          world.bioInfusers = world.bioInfusers ?? {};
          world.bioInfusers[key] = { x: msg.tx, y: msg.ty, ownerId: profile.id };
        } else if (msg.itemId === ITEM_IDS.AQUARIUM_TANK) {
          world.aquariumTanks = world.aquariumTanks ?? {};
          world.aquariumTanks[key] = { x: msg.tx, y: msg.ty, ownerId: profile.id, fishItemId: null };
        }
      }
      profile.stats.blocksPlaced += 1;
      world.revision += 1;
      await this.persistWorld();
      await this.persistProfile();
      this.emitTileUpdate(world, msg.tx, msg.ty);
      if (isHomeworldV2(world)) this.emitHomeworldState(world);
      this.emitProfile();
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'punch_tile') {
      const { tx, ty } = msg;
      if (!inBoundsWorld(world, tx, ty) || isBedrockRowWorld(world, ty)) {
        this.sendAck(msg, false, 'Indestructible.');
        return;
      }
      if (!hasEditPermission(world, profile.id, tx, ty, 'break')) {
        this.emit({ type: 'world_error', message: 'You cannot break this tile.' });
        this.sendAck(msg, false, 'No permission.');
        return;
      }
      const idx = tileIndexIn(world, tx, ty);
      const key = `${tx},${ty}`;
      const fg = world.fg[idx];
      const bg = world.bg[idx];
      const plant = world.plants[key];

      if (fg === ITEM_IDS.STARTER_LOOTBOX) {
        world.fg[idx] = ITEM_IDS.AIR;
        if (!profile.hasClaimedStarterLootbox) {
          profile.hasClaimedStarterLootbox = true;
          this.addInventory(profile, ITEM_IDS.FARMING_HOE, 1);
          this.addInventory(profile, ITEM_IDS.GP_DIRT, 25);
          this.addInventory(profile, ITEM_IDS.CROP_SEED_TURNIP, 3);
          profile.alterbits += 150;
          profile.gems += 100;
        }
        if (!world.pondStarterKitClaimed) {
          world.pondStarterKitClaimed = true;
          for (const g of POND_STARTER_KIT_GRANTS) {
            this.addInventory(profile, g.itemId, g.qty);
          }
        }
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitTileUpdate(world, tx, ty);
        this.emitHomeworldState(world);
        this.emitProfile(
          'Opened Starter Lootbox! Received Farming Kit, Pond Rod, Watering Can, 6× Pond Water, Bio-Infuser, Tackle Box, 150 Digibits & 100 Gems.'
        );
        this.sendAck(msg, true);
        return;
      }

      const atm = world.atmMachines?.[key];
      if (fg === ITEM_IDS.ATM_MACHINE && atm && getProviderStatus(atm) === 'ready') {
        const gems = atm.storedGems || rollAtmGems();
        this.spawnHarvestDrops(world, profile.id, tx, ty, [{ itemId: 0, qty: gems, isGem: true }]);
        atm.storedGems = 0;
        atm.status = 'idle';
        atm.isReady = false;
        atm.active = false;
        atm.reservedPowerMilliUnits = 0;
        atm.cycleStartedAtMs = undefined;
        atm.lastHarvestMs = Date.now();
        atm.intervalMs = rollAtmIntervalMs();
        world.revision += 1;
        await this.persistWorld();
        this.emitTileUpdate(world, tx, ty);
        this.emitHomeworldState(world, `Dropped ${gems} Gems from ATM Machine!`);
        this.sendAck(msg, true);
        return;
      }

      const matteragen = world.matteragenEngines?.[key];
      if (isMatteragenItemId(fg) && matteragen && getProviderStatus(matteragen) === 'ready') {
        await this.handleClaimMatteragen(profile, world, tx, ty, msg);
        return;
      }

      const tackleBox = world.tackleBoxes?.[key];
      if (fg === ITEM_IDS.TACKLE_BOX && tackleBox && getProviderStatus(tackleBox) === 'ready') {
        const baits = tackleBox.storedBaits?.length ? tackleBox.storedBaits : rollTackleBoxBaits();
        const labels: string[] = [];
        for (const b of baits) {
          const spec = getPondBaitSpec(b.itemId);
          labels.push(`${b.count}× ${spec?.name ?? 'Bait'}`);
        }
        this.spawnHarvestDrops(
          world,
          profile.id,
          tx,
          ty,
          baits.map((b) => ({ itemId: b.itemId, qty: b.count }))
        );
        const now = Date.now();
        tackleBox.storedBaits = [];
        tackleBox.status = 'active';
        tackleBox.isReady = false;
        tackleBox.active = true;
        tackleBox.reservedPowerMilliUnits = 0;
        tackleBox.cycleStartedAtMs = now;
        tackleBox.overclockedCycleStartedAtMs = undefined;
        tackleBox.overclockedAtMs = undefined;
        tackleBox.lastHarvestMs = now;
        tackleBox.intervalMs = rollTackleBoxIntervalMs();
        world.revision += 1;
        await this.persistWorld();
        this.emitTileUpdate(world, tx, ty);
        this.emitHomeworldState(world);
        this.emitProfile(`Dropped ${labels.join(', ')}! Tackle Box started its next cycle.`);
        this.sendAck(msg, true);
        return;
      }

      const isAdminEdit = Boolean(msg.adminEdit && profile.developerModeEnabled && profile.role === 'admin');
      if (!isAdminEdit && (isIndestructiblePregenTile(world, tx, ty) || getEntrancePortalAt(world, tx, ty))) {
        this.emit({
          type: 'world_error',
          message: 'Sanctuary & WorldCore plaza infrastructure is indestructible.',
        });
        this.sendAck(msg, false, 'Indestructible.');
        return;
      }

      const layer: 'fg' | 'bg' | 'plant' = plant ? 'plant' : fg !== ITEM_IDS.AIR ? 'fg' : 'bg';
      if (layer === 'bg' && bg === ITEM_IDS.BG_SKY) {
        this.sendAck(msg, false);
        return;
      }

      const plantProductId = plant
        ? (getItemDef(plant.seedId)?.producesTileId ?? plant.seedId)
        : ITEM_IDS.AIR;
      const targetId = layer === 'plant' ? plantProductId : layer === 'fg' ? fg : bg;
      const def = getItemDef(targetId);
      const maxHits = isAdminEdit ? 1 : Math.max(1, def?.hardness ?? 3);

      const hits = (this.worldDamage.get(key) ?? 0) + 1;
      if (hits < maxHits) {
        this.worldDamage.set(key, hits);
        this.emit({ type: 'tile_damaged', tx, ty, hits, maxHits, layer });
        this.sendAck(msg, true);
        return;
      }

      this.worldDamage.delete(key);
      let customNotice: string | undefined;
      if (layer === 'plant' && plant) {
        const cropSpec = isCropSeed(plant.seedId) ? getCropSpec(plant.seedId) : undefined;
        if (cropSpec) {
          const growth = getPlantGrowthState(plant, Date.now());
          delete world.plants[key];
          if (growth.stage !== 'mature') {
            this.addInventory(profile, plant.seedId, 1);
            customNotice = 'Uprooted unripe crop (seed refunded).';
          } else {
            const baseQty =
              cropSpec.minYield +
              Math.floor(Math.random() * (cropSpec.maxYield - cropSpec.minYield + 1));
            const fertPct = getFertilityLevelSpec(world.fertilityLevel ?? 1).bonusHarvestYieldPct;
            const exactScaled = baseQty * (1 + fertPct / 100);
            const extraFert = Math.random() < exactScaled % 1 ? 1 : 0;
            let harvestQty = Math.max(baseQty, Math.floor(exactScaled) + extraFert);
            if (plant.fertilizerKind === 'yield') {
              harvestQty += Math.max(1, Math.round(harvestQty * 0.5));
            }
            this.addInventory(profile, cropSpec.cropItemId, harvestQty);
            profile.stats.treesHarvested += 1;
            const cm = addMasteryXp(
              profile.cropMasteryLevel,
              profile.cropMasteryXp,
              cropSpec.xpValue,
              'crop'
            );
            profile.cropMasteryLevel = cm.level;
            profile.cropMasteryXp = cm.xp;
            if (Math.random() < getCoreTokenSpawnChance({ kind: 'soil_crop', tier: cropSpec.tier })) {
              world.coreTokens = (world.coreTokens ?? 0) + 1;
            }
            const soilKey = `${tx},${ty + 1}`;
            const wasHydrated = Boolean(plant.hydrated || world.hydratedSoil?.[soilKey]);
            if (world.hydratedSoil?.[soilKey]) {
              delete world.hydratedSoil[soilKey];
            }
            let baitBonusText = '';
            if (wasHydrated && Math.random() < HYDRATED_HARVEST_BAIT_DROP_CHANCE) {
              this.addInventory(profile, ITEM_IDS.BAIT_WORM_GRUB, 1);
              baitBonusText = ' (+1 Worm Grub bait)';
            }
            this.awardXp(profile, world, cropSpec.worldXpValue);
            customNotice = cm.leveledUp
              ? `Harvested ${harvestQty}× ${cropSpec.name}!${baitBonusText} Crop Mastery reached Lv.${cm.level}!`
              : `Harvested ${harvestQty}× ${cropSpec.name}!${baitBonusText}`;
          }
        } else {
          delete world.plants[key];
          this.addInventory(profile, plantProductId, 1);
          profile.stats.treesHarvested += 1;
          this.awardXp(profile, world, 8);
        }
      } else if (layer === 'fg') {
        world.fg[idx] = ITEM_IDS.AIR;
        if (world.matteragenEngines?.[key]) delete world.matteragenEngines[key];
        if (world.atmMachines?.[key]) delete world.atmMachines[key];
        if (world.tackleBoxes?.[key]) delete world.tackleBoxes[key];
        if (world.bioInfusers?.[key]) delete world.bioInfusers[key];
        if (world.aquariumTanks?.[key]) {
          const tank = world.aquariumTanks[key];
          if (tank.fishItemId && isPondFishItemId(tank.fishItemId)) {
            this.addInventory(profile, tank.fishItemId, 1);
          }
          delete world.aquariumTanks[key];
        }
        if (world.hydratedSoil?.[key]) delete world.hydratedSoil[key];
        if (world.signs?.[key]) delete world.signs[key];
        if (world.displayBlocks?.[key]) delete world.displayBlocks[key];
        if (world.mannequinBlocks?.[key]) delete world.mannequinBlocks[key];
        const blockCropSpec = isCropBlock(fg) ? getCropSpec(fg) : undefined;
        if (blockCropSpec) {
          const harvestQty =
            blockCropSpec.minYield +
            Math.floor(Math.random() * (blockCropSpec.maxYield - blockCropSpec.minYield + 1));
          this.addInventory(profile, blockCropSpec.cropItemId, harvestQty);
          customNotice = `Harvested ${harvestQty}× ${blockCropSpec.name}!`;
        } else if (isPondWaterItemId(fg)) {
          this.addInventory(profile, fg, 1);
          if (world.fluidType) world.fluidType[idx] = 0;
          if (world.fluidLevel) world.fluidLevel[idx] = 0;
          this.emit({
            type: 'fluid_delta',
            deltas: [{ tx, ty, fluidType: 0, fluidLevel: 0 }],
          });
          customNotice = 'Reclaimed Pond Water.';
        } else {
          this.addInventory(profile, fg, 1);
          profile.gems += 2;
        }
        if (!isPondWaterItemId(fg)) {
          profile.stats.blocksBroken += 1;
          this.awardXp(profile, world, 8);
        }
      } else {
        world.bg[idx] = ITEM_IDS.BG_SKY;
        this.addInventory(profile, bg, 1);
        profile.stats.blocksBroken += 1;
        this.awardXp(profile, world, 8);
      }

      world.revision += 1;
      await this.persistWorld();
      await this.persistProfile();
      this.emitTileUpdate(world, tx, ty);
      if (isHomeworldV2(world)) this.emitHomeworldState(world);
      this.emitProfile(customNotice);
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'homeworld_upgrade') {
      await this.handleHomeworldUpgrade(profile, world, msg.track, msg);
      return;
    }
    if (msg.type === 'toggle_generator_active') {
      await this.handleToggleGeneratorActive(
        profile,
        world,
        msg.kind,
        msg.tx,
        msg.ty,
        msg.active,
        msg
      );
      return;
    }
    if (msg.type === 'upgrade_matteragen_track') {
      await this.handleUpgradeMatteragenTrack(
        profile,
        world,
        msg.tx,
        msg.ty,
        msg.track,
        msg
      );
      return;
    }
    if (msg.type === 'relocate_matteragen') {
      await this.handleRelocateMatteragen(
        world,
        msg.tx,
        msg.ty,
        msg.targetTx,
        msg.targetTy,
        msg
      );
      return;
    }
    if (msg.type === 'claim_matteragen') {
      await this.handleClaimMatteragen(profile, world, msg.tx, msg.ty, msg);
      return;
    }

    if (msg.type === 'tile_action') {
      const { kind, tx, ty, payload } = msg;
      const key = `${tx},${ty}`;
      if (kind === 'homeworld_upgrade') {
        await this.handleHomeworldUpgrade(
          profile,
          world,
          (payload as { track: 'world_size' | 'fertility' | 'power_capacity' }).track,
          msg
        );
        return;
      }
      if (kind === 'toggle_generator') {
        const p = payload as { generatorKind: 'atm' | 'matteragen'; active: boolean };
        await this.handleToggleGeneratorActive(
          profile,
          world,
          p.generatorKind,
          tx,
          ty,
          p.active,
          msg
        );
        return;
      }
      if (kind === 'matteragen_upgrade_track') {
        await this.handleUpgradeMatteragenTrack(
          profile,
          world,
          tx,
          ty,
          (payload as { track: MatteragenUpgradeTrack }).track,
          msg
        );
        return;
      }
      if (kind === 'matteragen_relocate') {
        const p = payload as { targetTx: number; targetTy: number };
        await this.handleRelocateMatteragen(world, tx, ty, p.targetTx, p.targetTy, msg);
        return;
      }
      if (kind === 'claim_matteragen') {
        await this.handleClaimMatteragen(profile, world, tx, ty, msg);
        return;
      }
      if (kind === 'sign') {
        if (!inBoundsWorld(world, tx, ty) || isHomeworldProtectedSystemTile(world, tx, ty)) {
          this.emit({ type: 'world_error', message: 'Cannot modify tiles inside the protected WorldCore system area.' });
          this.sendAck(msg, false, 'Protected system area.');
          return;
        }
        world.signs = world.signs ?? {};
        world.signs[key] = String((payload as { text?: string }).text ?? '').slice(0, 120);
        world.revision += 1;
        await this.persistWorld();
        this.emitTileUpdate(world, tx, ty);
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'configure_door') {
        if (!inBoundsWorld(world, tx, ty) || isHomeworldProtectedSystemTile(world, tx, ty)) {
          this.emit({ type: 'world_error', message: 'Cannot modify tiles inside the protected WorldCore system area.' });
          this.sendAck(msg, false, 'Protected system area.');
          return;
        }
        const p = payload as { targetX?: number; targetY?: number; label?: string };
        world.doorLinks = world.doorLinks ?? {};
        world.doorLinks[key] = {
          x: tx,
          y: ty,
          targetX: Math.max(0, Math.min(world.width - 1, Math.floor(p.targetX ?? tx))),
          targetY: Math.max(0, Math.min(world.height - 1, Math.floor(p.targetY ?? ty))),
          ...(p.label ? { label: String(p.label).slice(0, 32) } : {}),
        };
        world.revision += 1;
        await this.persistWorld();
        this.emitTileUpdate(world, tx, ty);
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'unlock_worldcore_vaultbox') {
        const check = canPlaceWorldCoreVaultbox(world, tx, ty);
        if (!check.ok) {
          this.emit({ type: 'world_error', message: check.reason || 'Invalid Vaultbox tile.' });
          return;
        }
        world.bg[tileIndexIn(world, tx, ty)] = ITEM_IDS.VAULTBOX;
        world.vaultboxes = world.vaultboxes ?? {};
        world.vaultboxes[key] = {
          x: tx,
          y: ty,
          ownerId: profile.id,
          ownerName: profile.username,
          slots: Array.from({ length: VAULTBOX_SLOT_COUNT }, () => null),
        };
        world.hasVaultboxExpansion = true;
        world.revision += 1;
        await this.persistWorld();
        this.emitTileUpdate(world, tx, ty);
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'vaultbox') {
        const vault = world.vaultboxes?.[key];
        if (!vault) {
          this.sendAck(msg, false, 'Vaultbox not found.');
          return;
        }
        const p = payload as {
          action: 'deposit' | 'withdraw';
          itemId?: number;
          qty?: number;
          slotIndex?: number;
        };
        if (p.action === 'deposit' && typeof p.itemId === 'number' && typeof p.qty === 'number') {
          const qty = Math.max(1, Math.floor(p.qty));
          const slotIdx =
            typeof p.slotIndex === 'number'
              ? p.slotIndex
              : vault.slots.findIndex((s) => s === null);
          if (slotIdx < 0 || slotIdx >= vault.slots.length) {
            this.emit({ type: 'world_error', message: 'Vaultbox is full.' });
            return;
          }
          if (!this.consumeInventory(profile, p.itemId, qty)) {
            this.emit({ type: 'world_error', message: 'Not enough items in bag.' });
            return;
          }
          vault.slots[slotIdx] = { itemId: p.itemId, qty };
        } else if (p.action === 'withdraw' && typeof p.slotIndex === 'number') {
          const slot = vault.slots[p.slotIndex];
          if (!slot) return;
          const qty = Math.min(slot.qty, Math.max(1, Math.floor(p.qty ?? slot.qty)));
          if (!this.addInventory(profile, slot.itemId, qty)) {
            this.emit({ type: 'world_error', message: 'Inventory is full.' });
            return;
          }
          slot.qty -= qty;
          if (slot.qty <= 0) vault.slots[p.slotIndex] = null;
        }
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitTileUpdate(world, tx, ty);
        this.emitProfile();
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'display_block') {
        if (!inBoundsWorld(world, tx, ty) || isHomeworldProtectedSystemTile(world, tx, ty)) {
          this.emit({ type: 'world_error', message: 'Cannot modify tiles inside the protected WorldCore system area.' });
          this.sendAck(msg, false, 'Protected system area.');
          return;
        }
        const p = payload as { action: 'store' | 'withdraw'; itemId?: number };
        world.displayBlocks = world.displayBlocks ?? {};
        if (p.action === 'store' && typeof p.itemId === 'number' && isRetainedItemId(p.itemId)) {
          const existing = world.displayBlocks[key];
          if (existing?.item) {
            this.addInventory(profile, existing.item.itemId, Math.max(1, existing.item.qty));
          }
          if (!this.consumeInventory(profile, p.itemId, 1)) {
            this.emit({ type: 'world_error', message: 'Item not in inventory.' });
            return;
          }
          world.displayBlocks[key] = {
            x: tx,
            y: ty,
            ownerId: profile.id,
            ownerName: profile.username,
            item: { itemId: p.itemId, qty: 1 },
          };
        } else if (p.action === 'withdraw') {
          const existing = world.displayBlocks[key];
          if (existing?.item) {
            this.addInventory(profile, existing.item.itemId, Math.max(1, existing.item.qty));
            world.displayBlocks[key] = {
              x: tx,
              y: ty,
              ownerId: profile.id,
              ownerName: profile.username,
              item: null,
            };
          }
        }
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitTileUpdate(world, tx, ty);
        this.emitProfile();
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'mannequin') {
        if (!inBoundsWorld(world, tx, ty) || isHomeworldProtectedSystemTile(world, tx, ty)) {
          this.emit({ type: 'world_error', message: 'Cannot modify tiles inside the protected WorldCore system area.' });
          this.sendAck(msg, false, 'Protected system area.');
          return;
        }
        world.mannequinBlocks = world.mannequinBlocks ?? {};
        const cur = world.mannequinBlocks[key] ?? {
          x: tx,
          y: ty,
          ownerId: profile.id,
          ownerName: profile.username,
          slots: {},
        };
        const p = payload as { equipped?: EquippedWearables };
        if (p.equipped) {
          const clean = sanitizeEquipped(p.equipped);
          const nextSlots: typeof cur.slots = {};
          for (const [slotKey, itemId] of Object.entries(clean)) {
            if (typeof itemId === 'number' && isRetainedItemId(itemId)) {
              (nextSlots as Record<string, { itemId: number; qty: number }>)[slotKey] = {
                itemId,
                qty: 1,
              };
            }
          }
          cur.slots = nextSlots;
        }
        world.mannequinBlocks[key] = cur;
        world.revision += 1;
        await this.persistWorld();
        this.emitTileUpdate(world, tx, ty);
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'shifter_orb') {
        const orbId = (payload as { orbItemId?: number }).orbItemId;
        if (typeof orbId === 'number' && isShifterOrbItem(orbId)) {
          const theme = getSceneryThemeForOrb(orbId);
          if (theme) {
            world.sceneryTheme = theme;
            world.revision += 1;
            await this.persistWorld();
            this.emit({
              type: 'world_scenery_updated',
              worldName: world.name,
              sceneryTheme: theme,
              orbItemId: orbId,
              appliedByName: profile.username,
            });
          }
        }
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'claim_pond_starter_kit') {
        if (world.pondStarterKitClaimed) {
          this.sendAck(msg, false, 'Starter Pond Kit already claimed.');
          return;
        }
        world.pondStarterKitClaimed = true;
        for (const g of POND_STARTER_KIT_GRANTS) {
          this.addInventory(profile, g.itemId, g.qty);
        }
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitHomeworldState(world);
        this.emitProfile(
          'Claimed Starter Pond Kit! Received Bamboo Rod, Watering Can, 6× Pond Water, Bio-Infuser & Tackle Box.'
        );
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'claim_pond_milestone') {
        const milestoneId = (payload as { milestoneId?: string }).milestoneId;
        const spec = POND_CODEX_MILESTONES.find((m) => m.id === milestoneId);
        if (!spec) {
          this.sendAck(msg, false, 'Unknown pond milestone.');
          return;
        }
        world.pondMilestonesClaimed = world.pondMilestonesClaimed ?? [];
        if (world.pondMilestonesClaimed.includes(spec.id)) {
          this.sendAck(msg, false, 'Milestone already claimed.');
          return;
        }
        const discoveredCount = Object.keys(world.pondCodex ?? {}).length;
        if (discoveredCount < spec.requiredSpecies) {
          this.sendAck(msg, false, `Discover ${spec.requiredSpecies} species first.`);
          return;
        }
        world.pondMilestonesClaimed.push(spec.id);
        for (const g of spec.grants) {
          this.addInventory(profile, g.itemId, g.qty);
        }
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitHomeworldState(world);
        this.emitProfile(`Claimed Pond Codex Milestone: ${spec.title}!`);
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'fill_watering_can') {
        if (!inBoundsWorld(world, tx, ty) || world.fg[tileIndexIn(world, tx, ty)] !== ITEM_IDS.POND_WATER) {
          this.sendAck(msg, false, 'Tap a Pond Water tile to fill your Watering Can.');
          return;
        }
        const hasCan = profile.inventory.some((s) => s.itemId === ITEM_IDS.POND_WATERING_CAN && s.qty > 0);
        if (!hasCan) {
          this.sendAck(msg, false, 'You need a Pond Watering Can.');
          return;
        }
        profile.wateringCanCharges = WATERING_CAN_MAX_CHARGES;
        await this.persistProfile();
        this.emitProfile(`Watering Can filled (${WATERING_CAN_MAX_CHARGES}/${WATERING_CAN_MAX_CHARGES}).`);
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'water_plowed_soil') {
        if (!inBoundsWorld(world, tx, ty)) {
          this.sendAck(msg, false, 'Out of bounds.');
          return;
        }
        const hasCan = profile.inventory.some((s) => s.itemId === ITEM_IDS.POND_WATERING_CAN && s.qty > 0);
        if (!hasCan) {
          this.sendAck(msg, false, 'You need a Pond Watering Can.');
          return;
        }
        const charges = profile.wateringCanCharges ?? 0;
        if (charges <= 0) {
          this.emit({ type: 'world_error', message: 'Watering Can is empty! Dip it in Pond Water first.' });
          this.sendAck(msg, false, 'Watering Can is empty.');
          return;
        }
        // Allow tapping either the plowed soil tile or the planted crop directly above it
        let soilTx = tx;
        let soilTy = ty;
        if (world.fg[tileIndexIn(world, tx, ty)] !== ITEM_IDS.PLOWED_DIRT_SOIL) {
          if (inBoundsWorld(world, tx, ty + 1) && world.fg[tileIndexIn(world, tx, ty + 1)] === ITEM_IDS.PLOWED_DIRT_SOIL) {
            soilTy = ty + 1;
          } else {
            this.sendAck(msg, false, 'Tap plowed soil or a planted crop to water it.');
            return;
          }
        }
        const now = Date.now();
        const soilKey = `${soilTx},${soilTy}`;
        const plantKey = `${soilTx},${soilTy - 1}`;
        const plant = world.plants[plantKey];
        if (world.hydratedSoil?.[soilKey] && (!plant || plant.hydrated)) {
          this.sendAck(msg, false, 'This plot is already hydrated.');
          return;
        }
        profile.wateringCanCharges = charges - 1;
        world.hydratedSoil = world.hydratedSoil ?? {};
        world.hydratedSoil[soilKey] = now;
        if (plant && !plant.hydrated && now < plant.maturityAt) {
          const remaining = Math.max(0, plant.maturityAt - now);
          plant.maturityAt = now + Math.max(1000, Math.round(remaining * HYDRATED_GROWTH_SPEED_MULT));
          plant.hydrated = true;
          plant.hydratedAt = now;
        }
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitTileUpdate(world, soilTx, soilTy);
        if (plant) this.emitTileUpdate(world, soilTx, soilTy - 1);
        this.emitProfile(`Hydrated soil! (${profile.wateringCanCharges}/${WATERING_CAN_MAX_CHARGES} charges left)`);
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'pond_cast_consume_bait') {
        const p = payload as { baitItemId?: number | null };
        const pondInfo = measurePondInfo(world, tx, ty);
        if (!pondInfo.isPond) {
          this.sendAck(msg, false, 'Cast into a Pond Water tile.');
          return;
        }
        if (typeof p.baitItemId === 'number' && getPondBaitSpec(p.baitItemId)) {
          if (this.consumeInventory(profile, p.baitItemId, 1)) {
            const remaining = profile.inventory.find((s) => s.itemId === p.baitItemId)?.qty ?? 0;
            if (remaining <= 0 && profile.equipped.bait === p.baitItemId) {
              delete profile.equipped.bait;
              if (this.activePlayerPose) {
                this.activePlayerPose.equipped = { ...profile.equipped };
              }
            }
            await this.persistProfile();
            this.emitProfile();
            this.sendAck(msg, true);
            return;
          }
          this.sendAck(msg, false, 'You do not have that bait.');
          return;
        }
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'pond_fish_catch') {
        const p = payload as {
          rodItemId?: number;
          baitItemId?: number | null;
          baitAlreadyConsumed?: boolean;
          inHotspot?: boolean;
          qualityScore?: number;
          isPerfect?: boolean;
          hookedFishItemId?: number;
          hookedWeightGrams?: number;
        };
        const pondInfo = measurePondInfo(world, tx, ty);
        if (!pondInfo.isPond) {
          this.sendAck(msg, false, 'Cast into a Pond Water tile.');
          return;
        }
        const rodItemId = typeof p.rodItemId === 'number' && isPondRodItemId(p.rodItemId)
          ? p.rodItemId
          : ITEM_IDS.POND_ROD_BAMBOO;
        const rodSlot = profile.inventory.find((s) => s.itemId === rodItemId && s.qty > 0);
        if (!rodSlot) {
          this.sendAck(msg, false, 'You do not own that fishing rod.');
          return;
        }
        let usedBaitId: number | null = null;
        if (typeof p.baitItemId === 'number' && getPondBaitSpec(p.baitItemId)) {
          if (p.baitAlreadyConsumed) {
            usedBaitId = p.baitItemId;
          } else if (this.consumeInventory(profile, p.baitItemId, 1)) {
            usedBaitId = p.baitItemId;
            const remaining = profile.inventory.find((s) => s.itemId === p.baitItemId)?.qty ?? 0;
            if (remaining <= 0 && profile.equipped.bait === p.baitItemId) {
              delete profile.equipped.bait;
              if (this.activePlayerPose) {
                this.activePlayerPose.equipped = { ...profile.equipped };
              }
            }
          }
        }
        profile.rodProgress = profile.rodProgress ?? {};
        const prevRodProg = profile.rodProgress[rodItemId] ?? {
          level: Math.max(1, Math.min(MAX_ROD_PERSONAL_LEVEL, rodSlot.rodLevel ?? 1)),
          xp: Math.max(0, rodSlot.rodXp ?? 0),
          mkRank: Math.max(1, Math.min(MAX_ROD_MK_RANK, rodSlot.rodUpgradeRank ?? 1)) as RodMkRank,
        };
        const qualityScore = Math.max(0, Math.min(1, Number(p.qualityScore ?? 0.5)));
        const isPerfect = Boolean(p.isPerfect);
        const result = rollPondFishCatch({
          pondTier: pondInfo.tier,
          rodItemId,
          rodLevel: prevRodProg.level,
          mkRank: prevRodProg.mkRank,
          baitItemId: usedBaitId,
          inHotspot: Boolean(p.inHotspot),
          qualityScore,
          isPerfect,
          hookedFishItemId: p.hookedFishItemId,
          hookedWeightGrams: p.hookedWeightGrams,
        });
        this.addInventory(profile, result.fish.itemId, 1);
        let bonusCatalystGranted = false;
        if (result.bonusCatalyst) {
          this.addInventory(profile, ITEM_IDS.BIO_CATALYST, 1);
          bonusCatalystGranted = true;
        }
        // Update Angler Mastery
        let curLv = Math.max(1, Math.min(MAX_ANGLER_MASTERY_LEVEL, profile.anglerMasteryLevel ?? 1));
        let curXp = Math.max(0, (profile.anglerMasteryXp ?? 0) + result.anglerXp);
        while (curLv < MAX_ANGLER_MASTERY_LEVEL && curXp >= anglerXpForNextLevel(curLv)) {
          curXp -= anglerXpForNextLevel(curLv);
          curLv += 1;
        }
        profile.anglerMasteryLevel = curLv;
        profile.anglerMasteryXp = curXp;

        // Update Personal Rod XP (Lv. 1 -> 10)
        const rodXpGained = computeRodXpGain({
          fish: result.fish,
          sizeTier: result.sizeTier,
          isPerfect,
        });
        const rodPrevLevel = prevRodProg.level;
        let nextRodLv = prevRodProg.level;
        let nextRodXp = prevRodProg.xp + rodXpGained;
        while (nextRodLv < MAX_ROD_PERSONAL_LEVEL && nextRodXp >= rodXpForNextLevel(nextRodLv)) {
          nextRodXp -= rodXpForNextLevel(nextRodLv);
          nextRodLv += 1;
        }
        if (nextRodLv >= MAX_ROD_PERSONAL_LEVEL) nextRodXp = 0;
        const nextProg = { level: nextRodLv, xp: nextRodXp, mkRank: prevRodProg.mkRank };
        profile.rodProgress[rodItemId] = nextProg;
        rodSlot.rodLevel = nextRodLv;
        rodSlot.rodXp = nextRodXp;
        rodSlot.rodUpgradeRank = nextProg.mkRank;
        const rodUpgradeReady = isRodUpgradeReady(nextRodLv, nextProg.mkRank);

        // Update World Pond Codex
        world.pondCodex = world.pondCodex ?? {};
        const prev = world.pondCodex[result.fish.itemId];
        const isNewSpecies = !prev;
        const isNewRecord = !prev || result.weightGrams > prev.bestWeightGrams;
        world.pondCodex[result.fish.itemId] = {
          catches: (prev?.catches ?? 0) + 1,
          bestWeightGrams: isNewRecord ? result.weightGrams : prev.bestWeightGrams,
          bestSizeTier: isNewRecord ? result.sizeTier : prev.bestSizeTier,
          firstCaughtAt: prev?.firstCaughtAt ?? Date.now(),
        };

        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitHomeworldState(world);
        this.emit({
          type: 'pond_catch_result',
          tx,
          ty,
          fishItemId: result.fish.itemId,
          fishName: result.fish.name,
          weightGrams: result.weightGrams,
          sizeTier: result.sizeTier,
          anglerXpGained: result.anglerXp,
          anglerMasteryLevel: curLv,
          anglerMasteryXp: curXp,
          isNewSpecies,
          isNewRecord,
          isPerfect,
          bonusCatalyst: result.bonusCatalyst,
          bonusCatalystGranted,
          archetype: result.fish.archetype,
          rodItemId,
          rodXpGained,
          rodLevel: nextRodLv,
          rodPrevLevel,
          rodXp: nextRodXp,
          rodNextLevelXp: rodXpForNextLevel(nextRodLv),
          rodMkRank: nextProg.mkRank,
          rodUpgradeReady,
        });
        this.emitProfile(
          `Caught ${result.fish.name} (${result.weightGrams}g${isPerfect ? ', PERFECT!' : ''})${bonusCatalystGranted ? ' +1 Bio-Crystal!' : ''}`
        );
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'bio_infuser_refine') {
        const p = payload as {
          mode?: 'catalyst' | 'decor' | 'fishing_station';
          fishItemId?: number;
          decorItemId?: number;
        };
        if (world.fg[tileIndexIn(world, tx, ty)] !== ITEM_IDS.BIO_INFUSER) {
          this.sendAck(msg, false, 'Target is not a Bio-Infuser.');
          return;
        }
        if (p.mode === 'fishing_station') {
          if (!this.consumeInventory(profile, ITEM_IDS.BIO_CATALYST, FISHING_STATION_BIO_CRYSTAL_COST)) {
            this.sendAck(msg, false, `Need ${FISHING_STATION_BIO_CRYSTAL_COST}× Bio-Crystals.`);
            return;
          }
          this.addInventory(profile, ITEM_IDS.FISHING_STATION, 1);
          await this.persistProfile();
          this.emitProfile('Crafted 1× Fishing Station!');
          this.sendAck(msg, true);
          return;
        }
        const fishId = Number(p.fishItemId);
        const fishSpec = getPondFishSpec(fishId);
        if (!fishSpec) {
          this.sendAck(msg, false, 'Select a valid pond fish.');
          return;
        }
        if (p.mode === 'decor') {
          const decorId = Number(p.decorItemId);
          if (!POND_CRAFTABLE_DECOR_IDS.includes(decorId)) {
            this.sendAck(msg, false, 'Invalid pond decor recipe.');
            return;
          }
          const unlocked = getUnlockedPondDecorIds(world.pondMilestonesClaimed);
          if (!unlocked.has(decorId)) {
            this.sendAck(msg, false, 'Unlock this recipe via the Pond Codex first.');
            return;
          }
          if (!this.consumeInventory(profile, fishId, 1)) {
            this.sendAck(msg, false, 'Fish not in inventory.');
            return;
          }
          this.addInventory(profile, decorId, 1);
          await this.persistProfile();
          this.emitProfile(`Crafted 1× ${getItemDef(decorId)?.name ?? 'Pond Decor'}!`);
          this.sendAck(msg, true);
          return;
        }
        if (!this.consumeInventory(profile, fishId, 1)) {
          this.sendAck(msg, false, 'Fish not in inventory.');
          return;
        }
        this.addInventory(profile, ITEM_IDS.BIO_CATALYST, fishSpec.catalystYield);
        await this.persistProfile();
        this.emitProfile(`Refined ${fishSpec.name} into ${fishSpec.catalystYield}× Bio-Crystal!`);
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'fishing_station_upgrade') {
        const p = payload as { rodItemId?: number };
        if (world.fg[tileIndexIn(world, tx, ty)] !== ITEM_IDS.FISHING_STATION) {
          this.sendAck(msg, false, 'Target is not a Fishing Station.');
          return;
        }
        const rodItemId = Number(p.rodItemId);
        if (!isPondRodItemId(rodItemId)) {
          this.sendAck(msg, false, 'Select a valid Pond Rod.');
          return;
        }
        const rodSlot = profile.inventory.find((s) => s.itemId === rodItemId && s.qty > 0);
        if (!rodSlot) {
          this.sendAck(msg, false, 'You do not own that fishing rod.');
          return;
        }
        profile.rodProgress = profile.rodProgress ?? {};
        const prog = profile.rodProgress[rodItemId] ?? {
          level: Math.max(1, Math.min(MAX_ROD_PERSONAL_LEVEL, rodSlot.rodLevel ?? 1)),
          xp: Math.max(0, rodSlot.rodXp ?? 0),
          mkRank: Math.max(1, Math.min(MAX_ROD_MK_RANK, rodSlot.rodUpgradeRank ?? 1)) as RodMkRank,
        };
        if (prog.mkRank >= MAX_ROD_MK_RANK) {
          this.sendAck(msg, false, 'Rod is already Mk V Masterwork.');
          return;
        }
        const nextMk = (prog.mkRank + 1) as 2 | 3 | 4 | 5;
        const recipe = getRodMkUpgradeRecipe(rodItemId, nextMk);
        if (prog.level < recipe.requiredRodLevel) {
          this.sendAck(msg, false, `Requires Rod Lv.${recipe.requiredRodLevel}.`);
          return;
        }
        const crystalQty = profile.inventory.find((s) => s.itemId === ITEM_IDS.BIO_CATALYST)?.qty ?? 0;
        if (crystalQty < recipe.bioCrystals) {
          this.sendAck(msg, false, `Need ${recipe.bioCrystals}× Bio-Crystals.`);
          return;
        }
        if (profile.alterbits < recipe.digibits) {
          this.sendAck(msg, false, `Need ${recipe.digibits.toLocaleString()} Digibits.`);
          return;
        }
        if (recipe.signatureFishItemId) {
          const fishQty = profile.inventory.find((s) => s.itemId === recipe.signatureFishItemId)?.qty ?? 0;
          if (fishQty < 1) {
            const fishName = getPondFishSpec(recipe.signatureFishItemId)?.name ?? 'signature fish';
            this.sendAck(msg, false, `Need 1× ${fishName} for Masterwork!`);
            return;
          }
          this.consumeInventory(profile, recipe.signatureFishItemId, 1);
        }
        this.consumeInventory(profile, ITEM_IDS.BIO_CATALYST, recipe.bioCrystals);
        profile.alterbits -= recipe.digibits;
        prog.mkRank = nextMk;
        profile.rodProgress[rodItemId] = prog;
        rodSlot.rodLevel = prog.level;
        rodSlot.rodXp = prog.xp;
        rodSlot.rodUpgradeRank = nextMk;
        await this.persistProfile();
        const rodName = getPondRodSpec(rodItemId)?.name ?? 'Pond Rod';
        this.emitProfile(`Upgraded ${rodName} to ${ROD_MK_LABELS[nextMk]}!`);
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'overclock_provider') {
        const now = Date.now();
        const atm = world.atmMachines?.[key];
        const eng = world.matteragenEngines?.[key];
        const tb = world.tackleBoxes?.[key];
        const target = eng ?? atm ?? tb;
        if (!target || getProviderStatus(target) !== 'active') {
          this.sendAck(msg, false, 'Provider must be actively running to overclock.');
          return;
        }
        const startedAt = target.cycleStartedAtMs || target.lastHarvestMs || target.placedAtMs || now;
        if (target.overclockedCycleStartedAtMs === startedAt) {
          this.sendAck(msg, false, 'Already overclocked for this cycle.');
          return;
        }
        if (!this.consumeInventory(profile, ITEM_IDS.BIO_CATALYST, 1)) {
          this.sendAck(msg, false, 'Need 1 Bio-Catalyst to overclock.');
          return;
        }
        const interval = eng
          ? getEffectiveMatteragenCycleMs(eng.typeId, getMatteragenCycleLevel(eng))
          : (target as { intervalMs?: number }).intervalMs || ATM_MIN_INTERVAL_MS;
        const remaining = Math.max(0, interval - (now - startedAt));
        const shavedMs = Math.round(remaining * OVERCLOCK_REMAINING_REDUCTION);
        const nextStartedAt = startedAt - shavedMs;
        target.cycleStartedAtMs = nextStartedAt;
        target.overclockedCycleStartedAtMs = nextStartedAt;
        target.overclockedAtMs = now;
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitTileUpdate(world, tx, ty);
        this.emitHomeworldState(world);
        this.emitProfile(`Aquaponic Overclock! Shaved ${Math.max(1, Math.round(shavedMs / 60000))}m off active cycle.`);
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'aquarium_tank') {
        const p = payload as { action?: 'store' | 'withdraw'; fishItemId?: number };
        if (world.fg[tileIndexIn(world, tx, ty)] !== ITEM_IDS.AQUARIUM_TANK) {
          this.sendAck(msg, false, 'Target is not an Aquarium Tank.');
          return;
        }
        world.aquariumTanks = world.aquariumTanks ?? {};
        const tank = world.aquariumTanks[key] ?? { x: tx, y: ty, ownerId: profile.id, fishItemId: null };
        if (p.action === 'withdraw') {
          if (!tank.fishItemId) {
            this.sendAck(msg, false, 'Tank is already empty.');
            return;
          }
          this.addInventory(profile, tank.fishItemId, 1);
          tank.fishItemId = null;
          tank.fishWeightGrams = undefined;
          tank.fishSizeTier = undefined;
        } else {
          const fishId = Number(p.fishItemId);
          if (!isPondFishItemId(fishId)) {
            this.sendAck(msg, false, 'Only Pond Fish can swim in an Aquarium Tank.');
            return;
          }
          if (!this.consumeInventory(profile, fishId, 1)) {
            this.sendAck(msg, false, 'Fish not in inventory.');
            return;
          }
          if (tank.fishItemId) {
            this.addInventory(profile, tank.fishItemId, 1);
          }
          const codex = world.pondCodex?.[fishId];
          tank.fishItemId = fishId;
          tank.fishWeightGrams = codex?.bestWeightGrams;
          tank.fishSizeTier = codex?.bestSizeTier;
        }
        world.aquariumTanks[key] = tank;
        world.revision += 1;
        await this.persistWorld();
        await this.persistProfile();
        this.emitTileUpdate(world, tx, ty);
        this.emitProfile(tank.fishItemId ? 'Fish placed inside Aquarium Tank!' : 'Retrieved fish from Aquarium Tank.');
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'tackle_box_activate') {
        const tb = world.tackleBoxes?.[key];
        if (!tb || world.fg[tileIndexIn(world, tx, ty)] !== ITEM_IDS.TACKLE_BOX) {
          this.sendAck(msg, false, 'Tackle Box not found.');
          return;
        }
        if (getProviderStatus(tb) === 'ready') {
          this.sendAck(msg, false, 'Tackle Box is ready to harvest.');
          return;
        }
        if (getProviderStatus(tb) === 'idle') {
          const now = Date.now();
          tb.status = 'active';
          tb.active = true;
          tb.isReady = false;
          tb.cycleStartedAtMs = now;
          tb.reservedPowerMilliUnits = TACKLE_BOX_POWER_MILLI_UNITS;
          tb.intervalMs = rollTackleBoxIntervalMs();
          tb.overclockedCycleStartedAtMs = undefined;
          tb.overclockedAtMs = undefined;
          world.revision += 1;
          await this.persistWorld();
          this.emitTileUpdate(world, tx, ty);
          this.emitHomeworldState(world);
        }
        this.sendAck(msg, true);
        return;
      }

      if (kind === 'tackle_box_collect') {
        const tb = world.tackleBoxes?.[key];
        if (!tb || world.fg[tileIndexIn(world, tx, ty)] !== ITEM_IDS.TACKLE_BOX) {
          this.sendAck(msg, false, 'Tackle Box not found.');
          return;
        }
        if (getProviderStatus(tb) !== 'ready') {
          this.sendAck(msg, false, 'Tackle Box is not ready to collect.');
          return;
        }
        const baits = tb.storedBaits?.length ? tb.storedBaits : rollTackleBoxBaits();
        const labels: string[] = [];
        for (const b of baits) {
          const spec = getPondBaitSpec(b.itemId);
          labels.push(`${b.count}× ${spec?.name ?? 'Bait'}`);
        }
        this.spawnHarvestDrops(
          world,
          profile.id,
          tx,
          ty,
          baits.map((b) => ({ itemId: b.itemId, qty: b.count }))
        );
        const now = Date.now();
        tb.storedBaits = [];
        tb.status = 'active';
        tb.isReady = false;
        tb.active = true;
        tb.reservedPowerMilliUnits = 0;
        tb.cycleStartedAtMs = now;
        tb.overclockedCycleStartedAtMs = undefined;
        tb.overclockedAtMs = undefined;
        tb.lastHarvestMs = now;
        tb.intervalMs = rollTackleBoxIntervalMs();
        world.revision += 1;
        await this.persistWorld();
        this.emitTileUpdate(world, tx, ty);
        this.emitHomeworldState(world);
        this.emitProfile(`Dropped ${labels.join(', ') || 'Bait'} from Tackle Box! Next cycle started.`);
        this.sendAck(msg, true);
        return;
      }

      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'apply_shifter_orb' && isShifterOrbItem(msg.orbItemId)) {
      const theme = getSceneryThemeForOrb(msg.orbItemId);
      if (theme) {
        world.sceneryTheme = theme;
        world.revision += 1;
        await this.persistWorld();
        this.emit({
          type: 'world_scenery_updated',
          worldName: world.name,
          sceneryTheme: theme,
          orbItemId: msg.orbItemId,
          appliedByName: profile.username,
        });
      }
      return;
    }

    if (msg.type === 'use_door') {
      const link = world.doorLinks?.[`${msg.tx},${msg.ty}`];
      if (link && isDoorBlock(world.bg[tileIndexIn(world, msg.tx, msg.ty)])) {
        this.emit({
          type: 'player_teleported',
          tx: link.targetX,
          ty: link.targetY,
          notice: link.label,
        });
      }
      return;
    }

    this.sendAck(msg, true);
  }

  // ---------------------------------------------------------------------------
  // Homeworld v2 Upgrade & Generator Handlers
  // ---------------------------------------------------------------------------

  private async handleHomeworldUpgrade(
    profile: SoloProfileRecord,
    world: WorldState,
    track: 'world_size' | 'fertility' | 'power_capacity',
    msg: ClientMessage
  ): Promise<void> {
    const curTokens = world.coreTokens ?? 0;

    if (track === 'world_size') {
      const tier = world.sizeTier ?? 1;
      if (tier >= WORLD_SIZE_TIERS.length) {
        this.emit({ type: 'world_error', message: 'World Size is already at max Tier 25 (80×60).' });
        return;
      }
      const spec = getWorldSizeTierSpec(tier);
      const next = getWorldSizeTierSpec(tier + 1);
      if (profile.alterbits < spec.upgradeDigibits || curTokens < spec.upgradeCoreTokens) {
        this.emit({
          type: 'world_error',
          message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradeCoreTokens} Core Tokens.`,
        });
        return;
      }
      profile.alterbits -= spec.upgradeDigibits;
      world.coreTokens = curTokens - spec.upgradeCoreTokens;
      const expanded = expandHomeworldGrid(world, next.tier);
      world.width = expanded.width;
      world.height = expanded.height;
      world.buildWidth = expanded.buildWidth;
      world.buildHeight = expanded.buildHeight;
      world.sizeTier = expanded.sizeTier;
      world.fg = expanded.fg;
      world.bg = expanded.bg;
      world.fluidType = expanded.fluidType;
      world.fluidLevel = expanded.fluidLevel;
      if (expanded.deltaX !== 0) {
        shiftHomeworldEntities(world, expanded.deltaX);
        if (this.activePlayerPose) {
          this.activePlayerPose.x += expanded.deltaX * TILE_SIZE;
        }
        for (const drop of this.worldDrops.values()) {
          drop.x += expanded.deltaX * TILE_SIZE;
        }
        const shiftedDamage = new Map<string, number>();
        for (const [k, v] of this.worldDamage.entries()) {
          const [kx, ky] = k.split(',').map(Number);
          if (Number.isFinite(kx) && Number.isFinite(ky)) {
            shiftedDamage.set(`${kx + expanded.deltaX},${ky}`, v);
          }
        }
        this.worldDamage = shiftedDamage;
      }
      world.revision += 1;
      await this.persistWorld();
      await this.persistProfile();
      this.emit({
        type: 'world_resized',
        world: structuredClone(world),
        resizeDeltaX: expanded.deltaX,
        notice: `Expanded Homeworld to Tier ${next.tier} (${next.buildWidth}×${next.buildHeight} building area)!`,
      });
      this.emitProfile();
      this.sendAck(msg, true);
      return;
    }

    if (track === 'fertility') {
      const lv = world.fertilityLevel ?? 1;
      if (lv >= FERTILITY_LEVELS.length) {
        this.emit({ type: 'world_error', message: 'Ground Fertility is already at max Lv.25.' });
        return;
      }
      const spec = getFertilityLevelSpec(lv);
      const next = getFertilityLevelSpec(lv + 1);
      if (profile.alterbits < spec.upgradeDigibits || curTokens < spec.upgradeCoreTokens) {
        this.emit({
          type: 'world_error',
          message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradeCoreTokens} Core Tokens.`,
        });
        return;
      }
      profile.alterbits -= spec.upgradeDigibits;
      world.coreTokens = curTokens - spec.upgradeCoreTokens;
      world.fertilityLevel = next.level;
      world.revision += 1;
      await this.persistWorld();
      await this.persistProfile();
      this.emitHomeworldState(
        world,
        `Ground Fertility upgraded to Lv.${next.level} (${next.maxPlowedPlots} plots)!`
      );
      this.emitProfile();
      this.sendAck(msg, true);
      return;
    }

    const lv = world.powerCapacityLevel ?? 1;
    if (lv >= POWER_CAPACITY_LEVELS.length) {
      this.emit({
        type: 'world_error',
        message: 'Production Power Capacity is already at max Lv.25.',
      });
      return;
    }
    const spec = getPowerCapacitySpec(lv);
    const next = getPowerCapacitySpec(lv + 1);
    if (profile.alterbits < spec.upgradeDigibits || curTokens < spec.upgradeCoreTokens) {
      this.emit({
        type: 'world_error',
        message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradeCoreTokens} Core Tokens.`,
      });
      return;
    }
    profile.alterbits -= spec.upgradeDigibits;
    world.coreTokens = curTokens - spec.upgradeCoreTokens;
    world.powerCapacityLevel = next.level;
    world.revision += 1;
    await this.persistWorld();
    await this.persistProfile();
    this.emitHomeworldState(
      world,
      `Production Power Capacity upgraded to Lv.${next.level} (${next.maxPowerUnits} U)!`
    );
    this.emitProfile();
    this.sendAck(msg, true);
  }

  private async handleToggleGeneratorActive(
    _profile: SoloProfileRecord,
    world: WorldState,
    kind: 'atm' | 'matteragen',
    tx: number,
    ty: number,
    active: boolean,
    msg: ClientMessage
  ): Promise<void> {
    const key = `${tx},${ty}`;
    const now = Date.now();
    const powerSummary = getHomeworldPowerSummary(world);

    if (kind === 'atm') {
      const raw = world.atmMachines?.[key];
      if (!raw) {
        this.emit({ type: 'world_error', message: 'ATM Machine not found.' });
        return;
      }
      const atm = normalizeAtmRecord(raw);
      const status = getProviderStatus(atm);
      if (active) {
        if (status === 'ready') {
          this.emit({
            type: 'world_error',
            message: 'Collect ready Gems before starting a new ATM cycle.',
          });
          return;
        }
        if (status === 'active') return;
        if (powerSummary.availableMilliUnits < ATM_POWER_MILLI_UNITS) {
          this.emit({
            type: 'world_error',
            message: 'Insufficient Homeworld Production Power (ATM requires 1.25 U).',
          });
          return;
        }
        world.atmMachines![key] = {
          ...atm,
          status: 'active',
          active: true,
          isReady: false,
          cycleStartedAtMs: now,
          lastHarvestMs: now,
          reservedPowerMilliUnits: ATM_POWER_MILLI_UNITS,
        };
      } else {
        world.atmMachines![key] = {
          ...atm,
          status: 'idle',
          active: false,
          isReady: false,
          cycleStartedAtMs: undefined,
          reservedPowerMilliUnits: 0,
        };
      }
      world.revision += 1;
      await this.persistWorld();
      this.emitTileUpdate(world, tx, ty);
      this.emitHomeworldState(
        world,
        active ? 'ATM Machine activated (1.25 U reserved).' : 'ATM Machine deactivated.'
      );
      this.sendAck(msg, true);
      return;
    }

    const raw = world.matteragenEngines?.[key];
    if (!raw) {
      this.emit({ type: 'world_error', message: 'Matteragen Engine not found.' });
      return;
    }
    const eng = normalizeMatteragenRecord(raw);
    const status = getProviderStatus(eng);
    const drawMu = getEffectiveMatteragenPowerMilliUnits(eng.typeId, getMatteragenEnergeticLevel(eng));

    if (active) {
      if (status === 'ready') {
        this.emit({
          type: 'world_error',
          message: 'Claim ready drops before starting a new Matteragen cycle.',
        });
        return;
      }
      if (status === 'active') return;
      if (powerSummary.availableMilliUnits < drawMu) {
        this.emit({
          type: 'world_error',
          message: 'Insufficient Homeworld Production Power for this Matteragen.',
        });
        return;
      }
      world.matteragenEngines![key] = {
        ...eng,
        status: 'active',
        active: true,
        isReady: false,
        cycleStartedAtMs: now,
        lastHarvestMs: now,
        reservedPowerMilliUnits: drawMu,
      };
    } else {
      world.matteragenEngines![key] = {
        ...eng,
        status: 'idle',
        active: false,
        isReady: false,
        cycleStartedAtMs: undefined,
        reservedPowerMilliUnits: 0,
      };
    }
    world.revision += 1;
    await this.persistWorld();
    this.emitTileUpdate(world, tx, ty);
    this.emitHomeworldState(
      world,
      active ? 'Matteragen activated.' : 'Matteragen deactivated and power released.'
    );
    this.sendAck(msg, true);
  }

  private async handleUpgradeMatteragenTrack(
    profile: SoloProfileRecord,
    world: WorldState,
    tx: number,
    ty: number,
    track: MatteragenUpgradeTrack,
    msg: ClientMessage
  ): Promise<void> {
    const key = `${tx},${ty}`;
    const raw = world.matteragenEngines?.[key];
    if (!raw) {
      this.emit({ type: 'world_error', message: 'Matteragen Engine not found.' });
      return;
    }
    const eng = normalizeMatteragenRecord(raw);
    const curLv =
      track === 'cycle'
        ? getMatteragenCycleLevel(eng)
        : track === 'energetic'
          ? getMatteragenEnergeticLevel(eng)
          : getMatteragenYieldLevel(eng);
    const maxLv =
      track === 'cycle'
        ? MAX_MATTERAGEN_CYCLE_LEVEL
        : track === 'energetic'
          ? MAX_MATTERAGEN_ENERGETIC_LEVEL
          : MAX_MATTERAGEN_YIELD_LEVEL;
    if (curLv >= maxLv) {
      this.emit({ type: 'world_error', message: 'Upgrade track is already at maximum level.' });
      return;
    }
    const cost = getMatteragenTrackUpgradeCost(track, curLv);
    if (!cost) return;
    const curTokens = world.coreTokens ?? 0;
    if (profile.alterbits < cost.digibits || curTokens < cost.coreTokens) {
      this.emit({
        type: 'world_error',
        message: `Need ${cost.digibits.toLocaleString()} Digibits and ${cost.coreTokens} Core Tokens.`,
      });
      return;
    }
    profile.alterbits -= cost.digibits;
    world.coreTokens = curTokens - cost.coreTokens;
    const nextLv = curLv + 1;
    if (track === 'cycle') {
      eng.cycleEfficiencyLevel = nextLv;
      eng.level = nextLv;
      eng.cycleDurationMs = getEffectiveMatteragenCycleMs(eng.typeId, nextLv);
    } else if (track === 'energetic') {
      eng.energeticEfficiencyLevel = nextLv;
    } else {
      eng.resourcefulYieldLevel = nextLv;
    }
    world.matteragenEngines![key] = eng;
    world.revision += 1;
    await this.persistWorld();
    await this.persistProfile();
    this.emitTileUpdate(world, tx, ty);
    this.emitHomeworldState(world, `Upgraded Matteragen ${track} track to Lv.${nextLv}!`);
    this.emitProfile();
    this.sendAck(msg, true);
  }

  private async handleRelocateMatteragen(
    world: WorldState,
    tx: number,
    ty: number,
    targetTx: number,
    targetTy: number,
    msg: ClientMessage
  ): Promise<void> {
    const srcKey = `${tx},${ty}`;
    const dstKey = `${targetTx},${targetTy}`;
    const raw = world.matteragenEngines?.[srcKey];
    if (!raw) {
      this.emit({ type: 'world_error', message: 'Source Matteragen not found.' });
      return;
    }
    if (!inBoundsWorld(world, targetTx, targetTy) || isBedrockRowWorld(world, targetTy)) {
      this.emit({ type: 'world_error', message: 'Destination tile is out of bounds.' });
      return;
    }
    if (!isInHomeworldBuildArea(world, targetTx, targetTy)) {
      this.emit({
        type: 'world_error',
        message: 'Destination must be inside the Homeworld building area.',
      });
      return;
    }
    if (
      isIndestructiblePregenTile(world, targetTx, targetTy) ||
      isHomeworldProtectedSystemTile(world, targetTx, targetTy)
    ) {
      this.emit({
        type: 'world_error',
        message: 'Destination tile is reserved for a world structure.',
      });
      return;
    }
    const dstIdx = tileIndexIn(world, targetTx, targetTy);
    if (
      world.fg[dstIdx] !== ITEM_IDS.AIR ||
      world.plants[dstKey] ||
      !hasPlacementSupport(world, targetTx, targetTy)
    ) {
      this.emit({
        type: 'world_error',
        message: 'Destination tile must be empty with block/background support.',
      });
      return;
    }

    const eng = normalizeMatteragenRecord(raw);
    world.fg[tileIndexIn(world, tx, ty)] = ITEM_IDS.AIR;
    world.fg[dstIdx] = eng.typeId;
    delete world.matteragenEngines![srcKey];
    world.matteragenEngines![dstKey] = { ...eng, x: targetTx, y: targetTy };
    world.revision += 1;
    await this.persistWorld();
    this.emitTileUpdate(world, tx, ty);
    this.emitTileUpdate(world, targetTx, targetTy);
    this.emitHomeworldState(
      world,
      `Relocated Matteragen to (${targetTx}, ${targetTy}) with all upgrades preserved!`
    );
    this.sendAck(msg, true);
  }

  private async handleClaimMatteragen(
    profile: SoloProfileRecord,
    world: WorldState,
    tx: number,
    ty: number,
    msg: ClientMessage
  ): Promise<void> {
    const key = `${tx},${ty}`;
    const raw = world.matteragenEngines?.[key];
    if (!raw || getProviderStatus(raw) !== 'ready') {
      this.emit({ type: 'world_error', message: 'Matteragen is not ready to claim.' });
      return;
    }
    const drops = raw.storedDrops ?? [];
    this.spawnHarvestDrops(
      world,
      profile.id,
      tx,
      ty,
      drops.map((d) => ({ itemId: d.itemId, qty: d.count }))
    );
    raw.storedDrops = [];
    raw.status = 'idle';
    raw.isReady = false;
    raw.active = false;
    raw.reservedPowerMilliUnits = 0;
    raw.cycleStartedAtMs = undefined;
    raw.lastHarvestMs = Date.now();
    world.revision += 1;
    await this.persistWorld();
    this.emitTileUpdate(world, tx, ty);
    this.emitHomeworldState(world, 'Dropped Matteragen synthesis yield! Engine returned to IDLE.');
    this.sendAck(msg, true);
  }

  private async handleAdminAction(
    profile: SoloProfileRecord,
    world: WorldState,
    msg: Extract<ClientMessage, { type: 'admin_action' }>
  ): Promise<void> {
    if (msg.action === 'grant_gems') {
      const amount = Math.max(0, Math.min(10_000_000, Math.floor(msg.gems ?? 1000)));
      profile.gems = Math.min(99_999_999, profile.gems + amount);
      await this.persistProfile();
      this.emitProfile(`Admin: Granted +${amount.toLocaleString()} Gems.`);
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'modify_player_values') {
      const isSet = msg.valueMode === 'set';
      const changes: string[] = [];

      if (typeof msg.gems === 'number' && Number.isFinite(msg.gems)) {
        const val = Math.floor(msg.gems);
        profile.gems = Math.max(0, Math.min(99_999_999, isSet ? val : profile.gems + val));
        changes.push(`${isSet ? 'Gems=' : `${val >= 0 ? '+' : ''}`}${val.toLocaleString()} Gems`);
      }
      if (typeof msg.alterbits === 'number' && Number.isFinite(msg.alterbits)) {
        const val = Math.floor(msg.alterbits);
        profile.alterbits = Math.max(0, Math.min(99_999_999, isSet ? val : profile.alterbits + val));
        changes.push(`${isSet ? 'Digibits=' : `${val >= 0 ? '+' : ''}`}${val.toLocaleString()} Digibits`);
      }
      if (typeof msg.pixobytes === 'number' && Number.isFinite(msg.pixobytes)) {
        const val = Math.floor(msg.pixobytes);
        profile.pixobytes = Math.max(0, Math.min(99_999_999, isSet ? val : profile.pixobytes + val));
        changes.push(`${isSet ? 'Pixobytes=' : `${val >= 0 ? '+' : ''}`}${val.toLocaleString()} Pixobytes`);
      }
      if (typeof msg.xp === 'number' && Number.isFinite(msg.xp) && msg.xp > 0) {
        const gained = addXp(profile.level, profile.xp, Math.floor(msg.xp));
        profile.level = gained.level;
        profile.xp = gained.xp;
        changes.push(`+${Math.floor(msg.xp).toLocaleString()} XP`);
      }
      if (typeof msg.level === 'number' && Number.isFinite(msg.level)) {
        profile.level = Math.max(1, Math.min(999, isSet ? Math.floor(msg.level) : profile.level + Math.floor(msg.level)));
        changes.push(`Lv.${profile.level}`);
      }
      if (typeof msg.cropMasteryLevel === 'number' && Number.isFinite(msg.cropMasteryLevel)) {
        profile.cropMasteryLevel = Math.max(
          1,
          Math.min(100, isSet ? Math.floor(msg.cropMasteryLevel) : profile.cropMasteryLevel + Math.floor(msg.cropMasteryLevel))
        );
        changes.push(`Crop Mastery Lv.${profile.cropMasteryLevel}`);
      }
      if (typeof msg.farmablockMasteryLevel === 'number' && Number.isFinite(msg.farmablockMasteryLevel)) {
        profile.farmablockMasteryLevel = Math.max(
          1,
          Math.min(100, isSet ? Math.floor(msg.farmablockMasteryLevel) : profile.farmablockMasteryLevel + Math.floor(msg.farmablockMasteryLevel))
        );
        changes.push(`Farmablock Mastery Lv.${profile.farmablockMasteryLevel}`);
      }

      let worldChanged = false;
      if (typeof msg.coreTokens === 'number' && Number.isFinite(msg.coreTokens)) {
        const val = Math.floor(msg.coreTokens);
        world.coreTokens = Math.max(0, Math.min(999_999, isSet ? val : (world.coreTokens ?? 0) + val));
        worldChanged = true;
        changes.push(`${isSet ? 'Core Tokens=' : `${val >= 0 ? '+' : ''}`}${val.toLocaleString()} Core Tokens`);
      }
      if (typeof msg.worldXp === 'number' && Number.isFinite(msg.worldXp) && msg.worldXp > 0) {
        let curLvl = world.worldLevel ?? 1;
        let curXp = (world.worldXp ?? 0) + Math.floor(msg.worldXp);
        while (curXp >= worldXpForNextLevel(curLvl) && curLvl < 100) {
          curXp -= worldXpForNextLevel(curLvl);
          curLvl += 1;
        }
        world.worldLevel = curLvl;
        world.worldXp = curXp;
        worldChanged = true;
        changes.push(`World Lv.${curLvl}`);
      }

      await this.persistProfile();
      if (worldChanged) {
        world.revision += 1;
        await this.persistWorld();
        this.emitHomeworldState(world);
        this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries() });
      }
      this.emitProfile(changes.length > 0 ? `Admin: ${changes.join(' · ')}` : 'Admin values updated.');
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'grant_item' && typeof msg.itemId === 'number') {
      if (!isRetainedItemId(msg.itemId)) {
        this.emit({ type: 'world_error', message: 'Item is not available.' });
        this.sendAck(msg, false, 'Unavailable item.');
        return;
      }
      const def = getItemDef(msg.itemId);
      if (!def) {
        this.sendAck(msg, false, 'Unknown item.');
        return;
      }
      const qty = Math.max(1, Math.min(500, Math.floor(msg.qty ?? 1)));
      this.addInventory(profile, msg.itemId, qty);
      let equippedSuffix = '';
      if (msg.equipAfterGrant) {
        const rawSlot = getWardrobeSlotForItem(msg.itemId);
        if (rawSlot) {
          const slot = rawSlot === 'hair' ? 'head' : rawSlot;
          (profile.equipped as Record<string, number | undefined>)[slot] = msg.itemId;
          if (slot === 'head') delete (profile.equipped as Record<string, number | undefined>).hair;
          if (this.activePlayerPose) {
            this.activePlayerPose.equipped = { ...profile.equipped };
          }
          equippedSuffix = ' & equipped';
        }
      }
      await this.persistProfile();
      this.emitProfile(`Admin: Spawned ${qty}× ${def.name}${equippedSuffix}.`);
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'grant_items_batch' && Array.isArray(msg.items)) {
      let grantedCount = 0;
      for (const entry of msg.items) {
        if (!entry || typeof entry.itemId !== 'number' || !isRetainedItemId(entry.itemId)) continue;
        const q = Math.max(1, Math.min(500, Math.floor(entry.qty ?? 1)));
        this.addInventory(profile, entry.itemId, q);
        grantedCount += 1;
      }
      await this.persistProfile();
      this.emitProfile(`Admin: Granted ${grantedCount} item stacks.`);
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'grow_all_trees') {
      const now = Date.now();
      let grown = 0;
      const updatedCoords: Array<{ tx: number; ty: number }> = [];
      for (const plant of Object.values(world.plants)) {
        if (plant.maturityAt > now) {
          plant.maturityAt = now - 1000;
          grown += 1;
          updatedCoords.push({ tx: plant.x, ty: plant.y });
        }
      }
      if (grown > 0) {
        world.revision += 1;
        await this.persistWorld();
        for (const c of updatedCoords) {
          this.emitTileUpdate(world, c.tx, c.ty);
        }
      }
      this.emitProfile(
        grown > 0 ? `Admin: Instantly matured ${grown} planted crop(s)!` : 'Admin: No growing crops to mature.'
      );
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'charge_all_providers') {
      const now = Date.now();
      let charged = 0;
      const updatedCoords: Array<{ tx: number; ty: number }> = [];

      if (world.matteragenEngines) {
        for (const [key, raw] of Object.entries(world.matteragenEngines)) {
          const eng = normalizeMatteragenRecord(raw);
          if (getProviderStatus(eng) !== 'ready') {
            const yieldLv = getMatteragenYieldLevel(eng);
            const drops = rollMatteragenYieldV2(eng.typeId, yieldLv);
            eng.storedDrops = drops;
            eng.status = 'ready';
            eng.isReady = true;
            eng.active = false;
            eng.reservedPowerMilliUnits = 0;
            eng.lastHarvestMs = now;
            world.matteragenEngines[key] = eng;
            charged += 1;
            updatedCoords.push({ tx: eng.x, ty: eng.y });
          }
        }
      }
      if (world.atmMachines) {
        for (const [key, raw] of Object.entries(world.atmMachines)) {
          const atm = normalizeAtmRecord(raw);
          if (getProviderStatus(atm) !== 'ready') {
            atm.storedGems = Math.max(atm.storedGems || 0, rollAtmGems());
            atm.status = 'ready';
            atm.isReady = true;
            atm.active = false;
            atm.reservedPowerMilliUnits = 0;
            world.atmMachines[key] = atm;
            charged += 1;
            updatedCoords.push({ tx: atm.x, ty: atm.y });
          }
        }
      }
      if (world.tackleBoxes) {
        for (const [key, tb] of Object.entries(world.tackleBoxes)) {
          if (getProviderStatus(tb) !== 'ready') {
            tb.storedBaits = tb.storedBaits?.length ? tb.storedBaits : rollTackleBoxBaits();
            tb.status = 'ready';
            tb.isReady = true;
            tb.active = false;
            tb.reservedPowerMilliUnits = 0;
            world.tackleBoxes[key] = tb;
            charged += 1;
            updatedCoords.push({ tx: tb.x, ty: tb.y });
          }
        }
      }

      if (charged > 0) {
        world.revision += 1;
        await this.persistWorld();
        for (const c of updatedCoords) {
          this.emitTileUpdate(world, c.tx, c.ty);
        }
        this.emitHomeworldState(world, `Admin: Charged ${charged} provider(s) to READY!`);
      } else {
        this.emitProfile('Admin: All placed providers are already ready (or none placed).');
      }
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'grant_world_upgrade') {
      if (msg.upgradeKind === 'fertility') {
        const cur = world.fertilityLevel ?? 1;
        if (cur < FERTILITY_LEVELS.length) {
          world.fertilityLevel = cur + 1;
          world.revision += 1;
          await this.persistWorld();
          this.emitHomeworldState(world, `Admin: World Fertility upgraded to Lv.${world.fertilityLevel}!`);
        } else {
          this.emitProfile('Admin: World Fertility is already max level.');
        }
        this.sendAck(msg, true);
        return;
      }
      if (msg.upgradeKind === 'power') {
        const cur = world.powerCapacityLevel ?? 1;
        if (cur < POWER_CAPACITY_LEVELS.length) {
          world.powerCapacityLevel = cur + 1;
          world.revision += 1;
          await this.persistWorld();
          this.emitHomeworldState(world, `Admin: World Power Capacity upgraded to Lv.${world.powerCapacityLevel}!`);
        } else {
          this.emitProfile('Admin: World Power Capacity is already max level.');
        }
        this.sendAck(msg, true);
        return;
      }
      if (msg.upgradeKind === 'size') {
        const cur = world.sizeTier ?? 1;
        if (cur < WORLD_SIZE_TIERS.length) {
          const nextSpec = getWorldSizeTierSpec(cur + 1);
          const expanded = expandHomeworldGrid(world, nextSpec.tier);
          world.width = expanded.width;
          world.height = expanded.height;
          world.buildWidth = expanded.buildWidth;
          world.buildHeight = expanded.buildHeight;
          world.sizeTier = expanded.sizeTier;
          world.fg = expanded.fg;
          world.bg = expanded.bg;
          world.fluidType = expanded.fluidType;
          world.fluidLevel = expanded.fluidLevel;
          if (expanded.deltaX !== 0) {
            shiftHomeworldEntities(world, expanded.deltaX);
            if (this.activePlayerPose) {
              this.activePlayerPose.x += expanded.deltaX * TILE_SIZE;
            }
            for (const drop of this.worldDrops.values()) {
              drop.x += expanded.deltaX * TILE_SIZE;
            }
            const shiftedDamage = new Map<string, number>();
            for (const [k, v] of this.worldDamage.entries()) {
              const [kx, ky] = k.split(',').map(Number);
              if (Number.isFinite(kx) && Number.isFinite(ky)) {
                shiftedDamage.set(`${kx + expanded.deltaX},${ky}`, v);
              }
            }
            this.worldDamage = shiftedDamage;
          }
          world.revision += 1;
          await this.persistWorld();
          this.emit({
            type: 'world_resized',
            world: structuredClone(world),
            resizeDeltaX: expanded.deltaX,
            notice: `Admin: Expanded Homeworld to Tier ${nextSpec.tier} (${nextSpec.buildWidth}×${nextSpec.buildHeight})!`,
          });
          this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries() });
        } else {
          this.emitProfile('Admin: Homeworld is already maximum size tier.');
        }
        this.sendAck(msg, true);
        return;
      }
      // Default: bump world level by +1
      world.worldLevel = Math.min(100, (world.worldLevel ?? 1) + 1);
      world.revision += 1;
      await this.persistWorld();
      this.emitHomeworldState(world, `Admin: World Level raised to Lv.${world.worldLevel}!`);
      this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries() });
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'unlock_max_backpack') {
      profile.maxInventorySlots = MAX_UPGRADED_INVENTORY_SLOTS;
      await this.persistProfile();
      this.emitProfile(`Admin: Expanded Backpack to maximum (${MAX_UPGRADED_INVENTORY_SLOTS} slots)!`);
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'delete_inventory_slot' && typeof msg.itemId === 'number') {
      if (msg.itemId === ITEM_IDS.FIST || msg.itemId === ITEM_IDS.WRENCH) {
        this.sendAck(msg, false, 'Cannot delete core tools.');
        return;
      }
      profile.inventory = profile.inventory.filter((s) => s.itemId !== msg.itemId);
      const eq = profile.equipped as Record<string, number | undefined>;
      for (const [k, v] of Object.entries(eq)) {
        if (v === msg.itemId) delete eq[k];
      }
      await this.persistProfile();
      this.emitProfile('Admin: Removed item slot.');
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'clear_inventory') {
      const layer = msg.inventoryLayer ?? 'backpack';
      profile.inventory = profile.inventory.filter((s) => {
        if (s.itemId === ITEM_IDS.FIST || s.itemId === ITEM_IDS.WRENCH) return true;
        if (layer === 'all') return false;
        if (layer === 'wardrobe') return !isWardrobeItem(s.itemId);
        return isWardrobeItem(s.itemId);
      });
      if (layer === 'all' || layer === 'wardrobe') {
        profile.equipped = {};
        if (this.activePlayerPose) this.activePlayerPose.equipped = {};
      }
      await this.persistProfile();
      this.emitProfile(`Admin: Cleared ${layer} inventory.`);
      this.sendAck(msg, true);
      return;
    }

    if (msg.action === 'sys_reset_world') {
      const res = await this.resetWorld();
      if (res.ok && this.inWorld && this.activePlayerPose) {
        this.activePlayerPose.x = res.world.spawnX * TILE_SIZE;
        this.activePlayerPose.y = (res.world.spawnY - 1) * TILE_SIZE;
        this.emit({
          type: 'world_joined',
          world: structuredClone(res.world),
          players: [this.activePlayerPose],
          drops: [],
          chatHistory: [],
        });
      }
      this.sendAck(msg, res.ok);
      return;
    }

    this.sendAck(msg, false, 'Unsupported admin action.');
  }
}

export const localVirtualServer = new LocalVirtualServer();
