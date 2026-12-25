import { BEDROCK_ROWS } from './constants.ts';
import {
  ITEM_IDS,
  MATTERAGEN_TIER_FILTER_DEFAULTS,
  TACKLE_BOX_POWER_MILLI_UNITS,
  getFarmablesByTier,
  getMatteragenIntervalMs,
  getMatteragenTier,
  type MatteragenTierFilterConfig,
} from './catalog.ts';
import type { AtmMachineRecord, MatteragenRecord, TackleBoxRecord, WorldState } from './worldGen.ts';

// ---------------------------------------------------------------------------
// Homeworld Centered Spatial & Schema Constants
// ---------------------------------------------------------------------------

export const HOMEWORLD_SCHEMA_VERSION = 3;
export const HOMEWORLD_LEGACY_V2_SYSTEM_STRIP_WIDTH = 7;

/**
 * Centered 9-tile compact system platform & 2-row protected system area:
 * - Platform (y = HOMEWORLD_SURFACE_Y = 10): WORLD_CORE centered at coreX with exactly 4 solid
 *   platform blocks to the left and 4 to the right (9 blocks total).
 * - Protected system area: extends exactly 2 tile rows upward from the platform (y = 8..9) across
 *   all 9 platform columns for the 1×2 Entrance Portal, Starter Lootbox, and reserved cells.
 * - Terrain beneath the platform (y > 10) generates normal editable stratified terrain.
 * - Never counted toward purchased building-area dimensions (leftWing + rightWing = buildWidth).
 */
export const HOMEWORLD_SYSTEM_STRIP_WIDTH = 9;
export const HOMEWORLD_SURFACE_Y = 10;
export const HOMEWORLD_PROTECTED_ABOVE_ROWS = 2;
export const HOMEWORLD_PROTECTED_MIN_Y = HOMEWORLD_SURFACE_Y - HOMEWORLD_PROTECTED_ABOVE_ROWS; // 8
export const HOMEWORLD_PROTECTED_MAX_Y = HOMEWORLD_SURFACE_Y; // 10

// Tier-1 (buildWidth = 21) centered coordinates (actual width = 30: left 0..9, system 10..18, right 19..29)
export const HOMEWORLD_SANCTUARY_MIN_X = 10;
export const HOMEWORLD_SANCTUARY_MAX_X = 18;
export const HOMEWORLD_PORTAL_X = 14;
export const HOMEWORLD_PORTAL_Y = HOMEWORLD_SURFACE_Y - 1; // 9 (1×2 portal occupies y=8..9)
export const HOMEWORLD_CORE_X = 14;
export const HOMEWORLD_CORE_Y = HOMEWORLD_SURFACE_Y; // 10 (center tile of 9-wide platform)
export const HOMEWORLD_LOOTBOX_X = 16;
export const HOMEWORLD_LOOTBOX_Y = HOMEWORLD_SURFACE_Y - 1; // 9

export const POWER_MILLI_UNIT_SCALE = 100; // 1.00 Power Unit = 100 mU; 1.25 U = 125 mU

export const MAX_WORLD_SIZE_TIER = 25;
export const MAX_FERTILITY_LEVEL = 25;
export const MAX_POWER_CAPACITY_LEVEL = 25;

export const MAX_MATTERAGEN_CYCLE_LEVEL = 10;
export const MAX_MATTERAGEN_ENERGETIC_LEVEL = 6;
export const MAX_MATTERAGEN_YIELD_LEVEL = 10;

export type ProviderStatus = 'idle' | 'active' | 'ready';

/** Legacy optional compatibility type kept solely so older save files deserialize cleanly. */
export interface HomeworldReservoirState {
  storedMl: number;
  capacityLevel: number;
  replenishLevel: number;
  lastUpdatedAtMs: number;
  partialElapsedMs: number;
}

export interface HomeworldCenteredLayout {
  buildWidth: number;
  buildHeight: number;
  actualWidth: number;
  actualHeight: number;
  leftWing: number;
  rightWing: number;
  systemWidth: number;
  systemMinX: number;
  systemMaxX: number;
  protectedMinY: number;
  protectedMaxY: number;
  portalX: number;
  portalY: number;
  coreX: number;
  coreY: number;
  lootboxX: number;
  lootboxY: number;
}

export function getHomeworldCenteredLayout(
  buildWidth: number,
  buildHeight = 20,
  systemWidth = HOMEWORLD_SYSTEM_STRIP_WIDTH
): HomeworldCenteredLayout {
  const safeBuildW = Math.max(21, Math.floor(buildWidth || 21));
  const safeBuildH = Math.max(20, Math.floor(buildHeight || 20));
  const safeSystemW =
    systemWidth === HOMEWORLD_LEGACY_V2_SYSTEM_STRIP_WIDTH
      ? HOMEWORLD_LEGACY_V2_SYSTEM_STRIP_WIDTH
      : HOMEWORLD_SYSTEM_STRIP_WIDTH;
  const leftWing = Math.floor(safeBuildW / 2);
  const rightWing = safeBuildW - leftWing;
  const systemMinX = leftWing;
  const systemMaxX = systemMinX + safeSystemW - 1;
  const portalX = systemMinX + Math.floor(safeSystemW / 2);
  const portalY = HOMEWORLD_SURFACE_Y - 1;
  const coreX = portalX;
  const coreY = HOMEWORLD_SURFACE_Y;
  const lootboxX = portalX + 2;
  const lootboxY = HOMEWORLD_SURFACE_Y - 1;

  return {
    buildWidth: safeBuildW,
    buildHeight: safeBuildH,
    actualWidth: safeBuildW + safeSystemW,
    actualHeight: safeBuildH + BEDROCK_ROWS,
    leftWing,
    rightWing,
    systemWidth: safeSystemW,
    systemMinX,
    systemMaxX,
    protectedMinY: HOMEWORLD_PROTECTED_MIN_Y,
    protectedMaxY: HOMEWORLD_PROTECTED_MAX_Y,
    portalX,
    portalY,
    coreX,
    coreY,
    lootboxX,
    lootboxY,
  };
}

export function getHomeworldLayoutForWorld(
  world?: Pick<
    WorldState,
    'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier' | 'homeworldSchemaVersion'
  > | null
): HomeworldCenteredLayout {
  if (!world) return getHomeworldCenteredLayout(21, 20);
  const fallbackSpec = world.sizeTier ? getWorldSizeTierSpec(world.sizeTier) : null;
  const isUnmigratedV2 =
    world.homeworldSchemaVersion === 2 &&
    typeof world.width === 'number' &&
    typeof (world.buildWidth ?? fallbackSpec?.buildWidth) === 'number' &&
    world.width === (world.buildWidth ?? fallbackSpec!.buildWidth) + HOMEWORLD_LEGACY_V2_SYSTEM_STRIP_WIDTH;
  const systemWidth = isUnmigratedV2
    ? HOMEWORLD_LEGACY_V2_SYSTEM_STRIP_WIDTH
    : HOMEWORLD_SYSTEM_STRIP_WIDTH;
  const buildWidth =
    typeof world.buildWidth === 'number' && world.buildWidth >= 21
      ? world.buildWidth
      : fallbackSpec?.buildWidth ?? Math.max(21, (world.width || 21 + systemWidth) - systemWidth);
  const buildHeight =
    typeof world.buildHeight === 'number' && world.buildHeight >= 20
      ? world.buildHeight
      : fallbackSpec?.buildHeight ?? Math.max(20, (world.height || 26) - BEDROCK_ROWS);
  return getHomeworldCenteredLayout(buildWidth, buildHeight, systemWidth);
}

// ---------------------------------------------------------------------------
// Track 1 — World Size Progression (25 Tiers: T1 21×20 -> T25 80×60)
// ---------------------------------------------------------------------------

export interface WorldSizeTierSpec {
  tier: number;
  buildWidth: number;
  buildHeight: number;
  actualWidth: number;
  actualHeight: number;
  upgradeDigibits: number; // cost to advance FROM this tier to tier + 1 (0 at T25)
  upgradeCoreTokens: number;
}

const WORLD_SIZE_BUILD_DIMS: ReadonlyArray<readonly [number, number]> = [
  [21, 20], // T1
  [22, 22], // T2
  [23, 23], // T3
  [24, 24], // T4
  [25, 25], // T5
  [30, 26], // T6
  [31, 27], // T7
  [32, 28], // T8
  [33, 29], // T9
  [34, 30], // T10
  [40, 35], // T11
  [42, 36], // T12
  [44, 37], // T13
  [46, 38], // T14
  [48, 39], // T15
  [50, 40], // T16
  [53, 42], // T17
  [56, 44], // T18
  [59, 46], // T19
  [62, 48], // T20
  [65, 50], // T21
  [69, 52], // T22
  [73, 55], // T23
  [77, 57], // T24
  [80, 60], // T25
];

export const WORLD_SIZE_TIERS: readonly WorldSizeTierSpec[] = WORLD_SIZE_BUILD_DIMS.map(
  ([buildWidth, buildHeight], idx) => {
    const tier = idx + 1;
    const isMax = tier >= MAX_WORLD_SIZE_TIER;
    return {
      tier,
      buildWidth,
      buildHeight,
      actualWidth: HOMEWORLD_SYSTEM_STRIP_WIDTH + buildWidth,
      actualHeight: buildHeight + BEDROCK_ROWS,
      upgradeDigibits: isMax ? 0 : Math.round((450 * Math.pow(1.19, tier - 1)) / 25) * 25,
      upgradeCoreTokens: isMax ? 0 : tier < 5 ? 0 : Math.ceil((tier - 3) / 2),
    };
  }
);

export function getWorldSizeTierSpec(tier: number): WorldSizeTierSpec {
  const clamped = Math.max(1, Math.min(MAX_WORLD_SIZE_TIER, Math.floor(tier || 1)));
  return WORLD_SIZE_TIERS[clamped - 1];
}

// ---------------------------------------------------------------------------
// Track 2 — Ground Fertility / Land Farmability (25 Levels)
// ---------------------------------------------------------------------------

export interface FertilityLevelSpec {
  level: number;
  maxPlowedPlots: number;
  bonusHarvestYieldPct: number;
  upgradeDigibits: number; // cost to advance FROM this level to level + 1 (0 at Lv.25)
  upgradeCoreTokens: number;
}

export const FERTILITY_LEVELS: readonly FertilityLevelSpec[] = Array.from(
  { length: MAX_FERTILITY_LEVEL },
  (_, idx) => {
    const level = idx + 1;
    const isMax = level >= MAX_FERTILITY_LEVEL;
    return {
      level,
      maxPlowedPlots: 10 + (level - 1) * 5,
      bonusHarvestYieldPct: (level - 1) * 2,
      upgradeDigibits: isMax ? 0 : Math.round((250 * Math.pow(1.18, level - 1)) / 25) * 25,
      upgradeCoreTokens: isMax ? 0 : level < 6 ? 0 : Math.ceil((level - 4) / 3),
    };
  }
);

export function getFertilityLevelSpec(level: number): FertilityLevelSpec {
  const clamped = Math.max(1, Math.min(MAX_FERTILITY_LEVEL, Math.floor(level || 1)));
  return FERTILITY_LEVELS[clamped - 1];
}

// ---------------------------------------------------------------------------
// Track 3 — Production Power Capacity (25 Levels: 20 U -> 350 U)
// ---------------------------------------------------------------------------

export interface PowerCapacityLevelSpec {
  level: number;
  maxPowerUnits: number;
  maxPowerMilliUnits: number;
  upgradeDigibits: number; // cost to advance FROM this level to level + 1 (0 at Lv.25)
  upgradeCoreTokens: number;
}

export const POWER_CAPACITY_LEVELS: readonly PowerCapacityLevelSpec[] = Array.from(
  { length: MAX_POWER_CAPACITY_LEVEL },
  (_, idx) => {
    const level = idx + 1;
    const isMax = level >= MAX_POWER_CAPACITY_LEVEL;
    const maxPowerUnits =
      level === 1
        ? 20
        : level === MAX_POWER_CAPACITY_LEVEL
          ? 350
          : Math.round(20 + (350 - 20) * Math.pow((level - 1) / 24, 1.15));
    return {
      level,
      maxPowerUnits,
      maxPowerMilliUnits: maxPowerUnits * POWER_MILLI_UNIT_SCALE,
      upgradeDigibits: isMax ? 0 : Math.round((350 * Math.pow(1.185, level - 1)) / 25) * 25,
      upgradeCoreTokens: isMax ? 0 : level < 4 ? 0 : Math.ceil((level - 2) / 3),
    };
  }
);

export function getPowerCapacitySpec(level: number): PowerCapacityLevelSpec {
  const clamped = Math.max(1, Math.min(MAX_POWER_CAPACITY_LEVEL, Math.floor(level || 1)));
  return POWER_CAPACITY_LEVELS[clamped - 1];
}

export function formatPowerUnits(milliUnits: number): string {
  const units = Math.max(0, milliUnits) / POWER_MILLI_UNIT_SCALE;
  return Number.isInteger(units) ? units.toFixed(0) : units.toFixed(2).replace(/0$/, '');
}

export function formatPowerUnitsFixed(milliUnits: number): string {
  return (Math.max(0, milliUnits) / POWER_MILLI_UNIT_SCALE).toFixed(2);
}

// ---------------------------------------------------------------------------
// Provider Registry & Matteragen 3-Track Upgrade System
// ---------------------------------------------------------------------------

export type ProviderCategory = 'generalized' | 'improvable';

export interface ProviderRegistryEntry {
  itemId: number;
  kind: 'atm' | 'matteragen' | 'tackle_box';
  category: ProviderCategory;
  name: string;
  basePowerMilliUnits: number;
}

export const ATM_POWER_MILLI_UNITS = 125; // Exact 1.25 Power Units

export const PROVIDER_REGISTRY: Readonly<Record<number, ProviderRegistryEntry>> = {
  [ITEM_IDS.ATM_MACHINE]: {
    itemId: ITEM_IDS.ATM_MACHINE,
    kind: 'atm',
    category: 'generalized',
    name: 'ATM Machine',
    basePowerMilliUnits: ATM_POWER_MILLI_UNITS,
  },
  [ITEM_IDS.TACKLE_BOX]: {
    itemId: ITEM_IDS.TACKLE_BOX,
    kind: 'tackle_box',
    category: 'generalized',
    name: 'Tackle Box',
    basePowerMilliUnits: TACKLE_BOX_POWER_MILLI_UNITS,
  },
  [ITEM_IDS.MATTERAGEN_BOTANICAL]: {
    itemId: ITEM_IDS.MATTERAGEN_BOTANICAL,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Botanical Matteragen',
    basePowerMilliUnits: 1000, // 10.00 U
  },
  [ITEM_IDS.MATTERAGEN_GEOMINERAL]: {
    itemId: ITEM_IDS.MATTERAGEN_GEOMINERAL,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Geomineral Matteragen',
    basePowerMilliUnits: 1500, // 15.00 U
  },
  [ITEM_IDS.MATTERAGEN_LUMINESCENT]: {
    itemId: ITEM_IDS.MATTERAGEN_LUMINESCENT,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Luminescent Matteragen',
    basePowerMilliUnits: 2000, // 20.00 U
  },
  [ITEM_IDS.MATTERAGEN_ARCANE]: {
    itemId: ITEM_IDS.MATTERAGEN_ARCANE,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Arcane Matteragen',
    basePowerMilliUnits: 2500, // 25.00 U
  },
  [ITEM_IDS.MATTERAGEN_COSMIC]: {
    itemId: ITEM_IDS.MATTERAGEN_COSMIC,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Cosmic Matteragen',
    basePowerMilliUnits: 3000, // 30.00 U
  },
};

export function getProviderRegistryEntry(itemId: number): ProviderRegistryEntry | null {
  return PROVIDER_REGISTRY[itemId] ?? null;
}

export function isMatteragenItemId(itemId: number): boolean {
  return itemId >= ITEM_IDS.MATTERAGEN_BOTANICAL && itemId <= ITEM_IDS.MATTERAGEN_COSMIC;
}

export type MatteragenUpgradeTrack = 'cycle' | 'energetic' | 'yield';

export interface MatteragenTrackUpgradeCost {
  coreTokens: number;
  digibits: number;
}

const MATTERAGEN_CYCLE_COSTS: Readonly<Record<number, readonly [number, number]>> = {
  1: [3, 300],
  2: [5, 550],
  3: [7, 900],
  4: [10, 1400],
  5: [13, 2100],
  6: [16, 3000],
  7: [20, 4200],
  8: [25, 5800],
  9: [30, 8000],
};

const MATTERAGEN_ENERGETIC_COSTS: Readonly<Record<number, readonly [number, number]>> = {
  1: [4, 500],
  2: [8, 1100],
  3: [12, 2200],
  4: [18, 4000],
  5: [25, 6800],
};

const MATTERAGEN_YIELD_COSTS: Readonly<Record<number, readonly [number, number]>> = {
  1: [3, 350],
  2: [5, 650],
  3: [8, 1050],
  4: [11, 1650],
  5: [14, 2500],
  6: [18, 3600],
  7: [22, 5000],
  8: [27, 6800],
  9: [34, 9200],
};

export interface MatteragenYieldSpec {
  level: number;
  minUnits: number;
  maxUnits: number;
  bonusCellChancePct: number;
}

const MATTERAGEN_YIELD_TABLE: ReadonlyArray<readonly [number, number, number]> = [
  [1, 4, 0],  // Lv.1
  [1, 4, 10], // Lv.2
  [2, 4, 15], // Lv.3
  [2, 5, 15], // Lv.4
  [2, 5, 25], // Lv.5
  [3, 5, 30], // Lv.6
  [3, 6, 35], // Lv.7
  [3, 6, 50], // Lv.8
  [4, 7, 60], // Lv.9
  [4, 8, 75], // Lv.10
];

export function getMatteragenCycleLevel(rec?: Partial<MatteragenRecord> | null): number {
  const raw = rec?.cycleEfficiencyLevel ?? rec?.level ?? 1;
  return Math.max(1, Math.min(MAX_MATTERAGEN_CYCLE_LEVEL, Math.floor(raw || 1)));
}

export function getMatteragenEnergeticLevel(rec?: Partial<MatteragenRecord> | null): number {
  const raw = rec?.energeticEfficiencyLevel ?? 1;
  return Math.max(1, Math.min(MAX_MATTERAGEN_ENERGETIC_LEVEL, Math.floor(raw || 1)));
}

export function getMatteragenYieldLevel(rec?: Partial<MatteragenRecord> | null): number {
  const raw = rec?.resourcefulYieldLevel ?? 1;
  return Math.max(1, Math.min(MAX_MATTERAGEN_YIELD_LEVEL, Math.floor(raw || 1)));
}

export function getMatteragenCycleReductionPct(cycleLevel: number): number {
  const clamped = Math.max(1, Math.min(MAX_MATTERAGEN_CYCLE_LEVEL, Math.floor(cycleLevel || 1)));
  return (clamped - 1) * 5; // 0% .. 45%
}

export function getEffectiveMatteragenCycleMs(typeId: number, cycleLevel = 1): number {
  const baseMs = getMatteragenIntervalMs(typeId);
  const reductionPct = getMatteragenCycleReductionPct(cycleLevel);
  return Math.max(60_000, Math.round((baseMs * (100 - reductionPct)) / 100));
}

export function getMatteragenPowerReductionPct(energeticLevel: number): number {
  const clamped = Math.max(1, Math.min(MAX_MATTERAGEN_ENERGETIC_LEVEL, Math.floor(energeticLevel || 1)));
  return (clamped - 1) * 5; // 0% .. 25%
}

export function getEffectiveMatteragenPowerMilliUnits(typeId: number, energeticLevel = 1): number {
  const entry = getProviderRegistryEntry(typeId);
  const baseMu = entry?.basePowerMilliUnits ?? 1000;
  const reductionPct = getMatteragenPowerReductionPct(energeticLevel);
  return Math.max(25, Math.round((baseMu * (100 - reductionPct)) / 100));
}

export function getMatteragenYieldSpec(yieldLevel = 1): MatteragenYieldSpec {
  const clamped = Math.max(1, Math.min(MAX_MATTERAGEN_YIELD_LEVEL, Math.floor(yieldLevel || 1)));
  const [minUnits, maxUnits, bonusCellChancePct] = MATTERAGEN_YIELD_TABLE[clamped - 1];
  return { level: clamped, minUnits, maxUnits, bonusCellChancePct };
}

export function getMatteragenTrackUpgradeCost(
  track: MatteragenUpgradeTrack,
  currentLevel: number
): MatteragenTrackUpgradeCost | null {
  const lv = Math.floor(currentLevel || 1);
  if (track === 'cycle') {
    const pair = MATTERAGEN_CYCLE_COSTS[lv];
    return pair ? { coreTokens: pair[0], digibits: pair[1] } : null;
  }
  if (track === 'energetic') {
    const pair = MATTERAGEN_ENERGETIC_COSTS[lv];
    return pair ? { coreTokens: pair[0], digibits: pair[1] } : null;
  }
  const pair = MATTERAGEN_YIELD_COSTS[lv];
  return pair ? { coreTokens: pair[0], digibits: pair[1] } : null;
}

export function getProviderStatus(rec?: { status?: ProviderStatus; isReady?: boolean; active?: boolean } | null): ProviderStatus {
  if (!rec) return 'idle';
  if (rec.status === 'ready' || rec.isReady) return 'ready';
  if (rec.status === 'active' || rec.active === true) return 'active';
  return 'idle';
}

export function rollMatteragenYieldV2(
  typeId: number,
  yieldLevel = 1,
  customFilter?: Partial<MatteragenTierFilterConfig>,
  rng: () => number = Math.random
): { itemId: number; count: number }[] {
  const tier = getMatteragenTier(typeId);
  const pool = getFarmablesByTier(tier);
  if (pool.length === 0) return [];

  const yieldSpec = getMatteragenYieldSpec(yieldLevel);
  const baseFilter = MATTERAGEN_TIER_FILTER_DEFAULTS[tier];
  const minUnits = yieldSpec.minUnits;
  const maxUnits = yieldSpec.maxUnits;
  const weights = customFilter?.volumeWeightsPct ?? baseFilter.volumeWeightsPct;
  const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, Number(w) || 0), 0);

  const span = maxUnits - minUnits + 1;
  let totalUnits = minUnits + Math.min(span - 1, Math.floor(Math.max(0, Math.min(0.9999999, rng())) * span));
  if (yieldSpec.bonusCellChancePct > 0 && rng() * 100 < yieldSpec.bonusCellChancePct) {
    totalUnits += 1;
  }

  const countsByItemId = new Map<number, number>();
  for (let u = 0; u < totalUnits; u++) {
    let chosenIdx = 0;
    if (totalWeight > 0) {
      let cursor = Math.max(0, Math.min(0.9999999, rng())) * totalWeight;
      chosenIdx = pool.length - 1;
      for (let i = 0; i < pool.length; i++) {
        cursor -= Math.max(0, Number(weights[i]) || 0);
        if (cursor <= 0) {
          chosenIdx = i;
          break;
        }
      }
    } else {
      chosenIdx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    }
    const picked = pool[chosenIdx];
    if (picked) {
      countsByItemId.set(picked.id, (countsByItemId.get(picked.id) ?? 0) + 1);
    }
  }

  return Array.from(countsByItemId.entries()).map(([itemId, count]) => ({ itemId, count }));
}

// ---------------------------------------------------------------------------
// Homeworld Spatial, Power, and Plowed-Plot Pure Queries
// ---------------------------------------------------------------------------

export function isHomeworldV2(world?: Pick<WorldState, 'isPersonalRealm' | 'homeworldSchemaVersion'> | null): boolean {
  return Boolean(world && world.isPersonalRealm && (world.homeworldSchemaVersion ?? 1) >= 2);
}

export function isInReservedSystemStrip(
  world?: Pick<
    WorldState,
    'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier'
  > | null,
  tx?: number
): boolean {
  if (!world || !isHomeworldV2(world) || typeof tx !== 'number') return false;
  const layout = getHomeworldLayoutForWorld(world);
  return tx >= layout.systemMinX && tx <= layout.systemMaxX;
}

/** True only for the compact centered 9-wide solid platform row at y = HOMEWORLD_SURFACE_Y (10). */
export function isHomeworldPlatformTile(
  world?: Pick<
    WorldState,
    'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier'
  > | null,
  tx?: number,
  ty?: number
): boolean {
  if (!world || !isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  const layout = getHomeworldLayoutForWorld(world);
  return tx >= layout.systemMinX && tx <= layout.systemMaxX && ty === HOMEWORLD_SURFACE_Y;
}

/** True for the exact 2 tile rows directly above the platform (y = 8..9) across all 9 platform columns. */
export function isHomeworldReservedSystemArea(
  world?: Pick<
    WorldState,
    'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier'
  > | null,
  tx?: number,
  ty?: number
): boolean {
  if (!world || !isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  const layout = getHomeworldLayoutForWorld(world);
  return (
    tx >= layout.systemMinX &&
    tx <= layout.systemMaxX &&
    ty >= layout.protectedMinY &&
    ty < HOMEWORLD_SURFACE_Y
  );
}

/**
 * Unified protection footprint for Homeworld v3:
 * Compact 9-wide platform at y=10 plus the exact 2-row reserved system area above it (y=8..9).
 * Terrain below (y > 10) and open sky above (y < 8) are NOT protected.
 */
export function isHomeworldProtectedSystemTile(
  world?: Pick<
    WorldState,
    'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier'
  > | null,
  tx?: number,
  ty?: number
): boolean {
  if (!world || !isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  const layout = getHomeworldLayoutForWorld(world);
  return (
    tx >= layout.systemMinX &&
    tx <= layout.systemMaxX &&
    ty >= layout.protectedMinY &&
    ty <= layout.protectedMaxY
  );
}

export function isHomeworldSanctuaryTile(
  world?: Pick<
    WorldState,
    'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier'
  > | null,
  tx?: number,
  ty?: number
): boolean {
  return isHomeworldProtectedSystemTile(world, tx, ty);
}

export function isHomeworldSanctuaryHeadroom(
  world?: Pick<
    WorldState,
    'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier'
  > | null,
  tx?: number,
  ty?: number
): boolean {
  return isHomeworldReservedSystemArea(world, tx, ty);
}

export function isInHomeworldBuildArea(
  world?: Pick<
    WorldState,
    'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height' | 'buildWidth' | 'buildHeight' | 'sizeTier'
  > | null,
  tx?: number,
  ty?: number
): boolean {
  if (!world || !isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  const playableHeight = Math.max(0, world.height - BEDROCK_ROWS);
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= playableHeight) return false;
  return !isHomeworldProtectedSystemTile(world, tx, ty);
}

export function countActivePlowedPlots(world?: Pick<WorldState, 'fg'> | null): number {
  if (!world?.fg) return 0;
  let count = 0;
  for (let i = 0; i < world.fg.length; i++) {
    if (world.fg[i] === ITEM_IDS.PLOWED_DIRT_SOIL) count += 1;
  }
  return count;
}

export interface HomeworldPowerBreakdownItem {
  key: string;
  tx: number;
  ty: number;
  kind: 'atm' | 'matteragen' | 'tackle_box';
  itemId: number;
  name: string;
  status: ProviderStatus;
  powerMilliUnits: number;
  reservedPowerMilliUnits: number;
  instanceId?: string;
}

export interface HomeworldPowerSummary {
  level: number;
  maxMilliUnits: number;
  allocatedMilliUnits: number;
  availableMilliUnits: number;
  activeCount: number;
  totalProviders: number;
  providers: HomeworldPowerBreakdownItem[];
}

export function getHomeworldPowerSummary(
  world?: Pick<WorldState, 'powerCapacityLevel' | 'matteragenEngines' | 'atmMachines' | 'tackleBoxes'> | null
): HomeworldPowerSummary {
  const level = Math.max(1, Math.min(MAX_POWER_CAPACITY_LEVEL, Math.floor(world?.powerCapacityLevel ?? 1)));
  const maxMilliUnits = getPowerCapacitySpec(level).maxPowerMilliUnits;
  const providers: HomeworldPowerBreakdownItem[] = [];
  let allocatedMilliUnits = 0;
  let activeCount = 0;

  for (const [key, eng] of Object.entries(world?.matteragenEngines ?? {})) {
    const status = getProviderStatus(eng);
    const drawMu = getEffectiveMatteragenPowerMilliUnits(eng.typeId, getMatteragenEnergeticLevel(eng));
    const reserved = status === 'active' ? (eng.reservedPowerMilliUnits ?? drawMu) : 0;
    if (status === 'active') {
      allocatedMilliUnits += reserved;
      activeCount += 1;
    }
    const entry = getProviderRegistryEntry(eng.typeId);
    providers.push({
      key,
      tx: eng.x,
      ty: eng.y,
      kind: 'matteragen',
      itemId: eng.typeId,
      name: entry?.name ?? 'Matteragen',
      status,
      powerMilliUnits: drawMu,
      reservedPowerMilliUnits: reserved,
      instanceId: eng.instanceId,
    });
  }

  for (const [key, atm] of Object.entries(world?.atmMachines ?? {})) {
    const status = getProviderStatus(atm);
    const reserved = status === 'active' ? (atm.reservedPowerMilliUnits ?? ATM_POWER_MILLI_UNITS) : 0;
    if (status === 'active') {
      allocatedMilliUnits += reserved;
      activeCount += 1;
    }
    providers.push({
      key,
      tx: atm.x,
      ty: atm.y,
      kind: 'atm',
      itemId: ITEM_IDS.ATM_MACHINE,
      name: 'ATM Machine',
      status,
      powerMilliUnits: ATM_POWER_MILLI_UNITS,
      reservedPowerMilliUnits: reserved,
    });
  }

  for (const [key, tb] of Object.entries(world?.tackleBoxes ?? {})) {
    const status = getProviderStatus(tb);
    const reserved = status === 'active' ? (tb.reservedPowerMilliUnits ?? TACKLE_BOX_POWER_MILLI_UNITS) : 0;
    if (status === 'active') {
      allocatedMilliUnits += reserved;
      activeCount += 1;
    }
    providers.push({
      key,
      tx: tb.x,
      ty: tb.y,
      kind: 'tackle_box',
      itemId: ITEM_IDS.TACKLE_BOX,
      name: 'Tackle Box',
      status,
      powerMilliUnits: TACKLE_BOX_POWER_MILLI_UNITS,
      reservedPowerMilliUnits: reserved,
    });
  }

  return {
    level,
    maxMilliUnits,
    allocatedMilliUnits,
    availableMilliUnits: Math.max(0, maxMilliUnits - allocatedMilliUnits),
    activeCount,
    totalProviders: providers.length,
    providers,
  };
}

// ---------------------------------------------------------------------------
// Deterministic Flat Stratified Terrain Generator & Symmetric Outward Expansion
// ---------------------------------------------------------------------------

function hashTerrainCoord(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

export function generateHomeworldTerrainCell(
  x: number,
  y: number,
  layout: HomeworldCenteredLayout,
  seed: number
): { fg: number; bg: number } {
  const playableH = layout.buildHeight;

  if (y >= playableH) {
    return { fg: ITEM_IDS.BEDROCK, bg: ITEM_IDS.GP_CAVE_BACKGROUND };
  }
  if (y < HOMEWORLD_SURFACE_Y) {
    return { fg: ITEM_IDS.AIR, bg: ITEM_IDS.BG_SKY };
  }

  // Compact centered 9-wide solid platform ONLY at y = HOMEWORLD_SURFACE_Y (no subterranean pillar)
  if (y === HOMEWORLD_SURFACE_Y && x >= layout.systemMinX && x <= layout.systemMaxX) {
    if (x === layout.coreX) {
      return { fg: ITEM_IDS.WORLD_CORE, bg: ITEM_IDS.GP_ROCK_BACKGROUND };
    }
    return { fg: ITEM_IDS.GP_ROCK, bg: ITEM_IDS.GP_ROCK_BACKGROUND };
  }

  // Stratified natural terrain (outer wings at y=10, and full width including beneath platform for y > 10)
  if (y === HOMEWORLD_SURFACE_Y) {
    return { fg: ITEM_IDS.GP_GRASS, bg: ITEM_IDS.GP_CAVE_BACKGROUND };
  }
  if (y <= HOMEWORLD_SURFACE_Y + 3) {
    return { fg: ITEM_IDS.GP_DIRT, bg: ITEM_IDS.GP_CAVE_BACKGROUND };
  }
  if (y === playableH - 1) {
    return { fg: ITEM_IDS.GP_LAVA, bg: ITEM_IDS.GP_CAVE_BACKGROUND };
  }

  const minMixY = HOMEWORLD_SURFACE_Y + 4;
  const maxMixY = Math.max(minMixY, playableH - 2);
  const depthRatio = maxMixY > minMixY ? (y - minMixY) / (maxMixY - minMixY) : 1;
  const stoneChance = 0.16 + depthRatio * 0.74;
  const roll = hashTerrainCoord(seed, x, y);
  return {
    fg: roll < stoneChance ? ITEM_IDS.GP_ROCK : ITEM_IDS.GP_DIRT,
    bg: ITEM_IDS.GP_CAVE_BACKGROUND,
  };
}

export interface HomeworldResizeResult {
  width: number;
  height: number;
  buildWidth: number;
  buildHeight: number;
  sizeTier: number;
  deltaX: number;
  fg: number[];
  bg: number[];
  fluidType: number[];
  fluidLevel: number[];
}

/**
 * Symmetrically expands a centered Homeworld v2 grid LEFTWARD/RIGHTWARD (-X/+X) and DOWNWARD (+Y).
 * - Shifts existing playable terrain by `deltaX = nextLayout.leftWing - prevLayout.leftWing` so the
 *   7-wide center plaza, Gate, floor-mounted World Core, and player structures stay cleanly centered.
 * - Populates newly exposed left, right, and downward outer cells with stratified terrain
 *   (Grass top, Dirt subsoil, progressive Stone, and bottom GP_LAVA above 6 BEDROCK rows).
 */
export function expandHomeworldGrid(
  world: Pick<WorldState, 'width' | 'height' | 'fg' | 'bg' | 'fluidType' | 'fluidLevel' | 'sizeTier' | 'buildWidth' | 'buildHeight' | 'seed'>,
  nextTier: number
): HomeworldResizeResult {
  const prevLayout = getHomeworldLayoutForWorld(world);
  const spec = getWorldSizeTierSpec(nextTier);
  const nextLayout = getHomeworldCenteredLayout(spec.buildWidth, spec.buildHeight);

  const oldW = world.width;
  const oldH = world.height;
  const oldPlayableH = Math.max(0, oldH - BEDROCK_ROWS);

  const newW = spec.actualWidth;
  const newH = spec.actualHeight;
  const newPlayableH = spec.buildHeight;

  if (newW < oldW || newH < oldH) {
    throw new Error(`Homeworld resize cannot shrink (${oldW}x${oldH} -> ${newW}x${newH}).`);
  }

  const deltaX = nextLayout.leftWing - prevLayout.leftWing;
  const seed = world.seed || 1337;
  const total = newW * newH;
  const fg = new Array<number>(total).fill(ITEM_IDS.AIR);
  const bg = new Array<number>(total).fill(ITEM_IDS.BG_SKY);
  const fluidType = new Array<number>(total).fill(0);
  const fluidLevel = new Array<number>(total).fill(0);

  const oldFluidType = world.fluidType;
  const oldFluidLevel = world.fluidLevel;

  for (let y = 0; y < newH; y++) {
    for (let x = 0; x < newW; x++) {
      const dstIdx = y * newW + x;

      // 1. Bottom bedrock boundary (always exact BEDROCK_ROWS rows at bottom)
      if (y >= newPlayableH) {
        fg[dstIdx] = ITEM_IDS.BEDROCK;
        bg[dstIdx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        continue;
      }

      // 2. Existing playable slice shifted cleanly by deltaX
      const oldX = x - deltaX;
      if (oldX >= 0 && oldX < oldW && y < oldPlayableH) {
        const srcIdx = y * oldW + oldX;
        fg[dstIdx] = world.fg[srcIdx] ?? ITEM_IDS.AIR;
        bg[dstIdx] = world.bg[srcIdx] ?? ITEM_IDS.BG_SKY;
        if (oldFluidType) fluidType[dstIdx] = oldFluidType[srcIdx] ?? 0;
        if (oldFluidLevel) fluidLevel[dstIdx] = oldFluidLevel[srcIdx] ?? 0;
        continue;
      }

      // 3. Newly revealed left/right columns or downward reclaimed strata
      // Use shifted world-relative x (`x - nextLayout.leftWing`) so terrain texture stays deterministic on expansion
      const worldRelX = x - nextLayout.leftWing;
      const cell = generateHomeworldTerrainCell(
        x,
        y,
        nextLayout,
        seed + Math.imul(worldRelX, 31)
      );
      fg[dstIdx] = cell.fg;
      bg[dstIdx] = cell.bg;
    }
  }

  return {
    width: newW,
    height: newH,
    buildWidth: spec.buildWidth,
    buildHeight: spec.buildHeight,
    sizeTier: spec.tier,
    deltaX,
    fg,
    bg,
    fluidType,
    fluidLevel,
  };
}

function remapCoordMapX<T extends { x?: number }>(
  map: Record<string, T> | undefined,
  mapX: (ox: number) => number
): Record<string, T> {
  if (!map) return {};
  const next: Record<string, T> = {};
  for (const [key, val] of Object.entries(map)) {
    const parts = key.split(',');
    const ox = Number(parts[0]);
    const oy = Number(parts[1]);
    if (!Number.isInteger(ox) || !Number.isInteger(oy)) continue;
    const nx = mapX(ox);
    next[`${nx},${oy}`] = {
      ...val,
      ...(typeof val.x === 'number' ? { x: mapX(val.x) } : {}),
    };
  }
  return next;
}

function remapHomeworldEntitiesWithFn(world: WorldState, mapX: (ox: number) => number): void {
  world.spawnX = mapX(world.spawnX ?? 0);
  if (world.worldLock) {
    world.worldLock = { ...world.worldLock, x: mapX(world.worldLock.x) };
  }
  if (world.plants) {
    const shifted: typeof world.plants = {};
    for (const [key, plant] of Object.entries(world.plants)) {
      const [ox, oy] = key.split(',').map(Number);
      if (Number.isInteger(ox) && Number.isInteger(oy)) {
        const nx = mapX(ox);
        shifted[`${nx},${oy}`] = { ...plant, x: nx };
      }
    }
    world.plants = shifted;
  }
  if (world.signs) {
    const shifted: Record<string, string> = {};
    for (const [key, text] of Object.entries(world.signs)) {
      const [ox, oy] = key.split(',').map(Number);
      if (Number.isInteger(ox) && Number.isInteger(oy)) {
        shifted[`${mapX(ox)},${oy}`] = text;
      }
    }
    world.signs = shifted;
  }
  if (world.seedPots) {
    const shifted: NonNullable<typeof world.seedPots> = {};
    for (const [key, pot] of Object.entries(world.seedPots)) {
      const [ox, oy] = key.split(',').map(Number);
      if (Number.isInteger(ox) && Number.isInteger(oy)) {
        const nx = mapX(ox);
        shifted[`${nx},${oy}`] = { ...pot, x: nx };
      }
    }
    world.seedPots = shifted;
  }
  if (world.areaLocks) world.areaLocks = remapCoordMapX(world.areaLocks, mapX);
  if (world.shareLocks) world.shareLocks = remapCoordMapX(world.shareLocks, mapX);
  if (world.matteragenEngines) world.matteragenEngines = remapCoordMapX(world.matteragenEngines, mapX);
  if (world.atmMachines) world.atmMachines = remapCoordMapX(world.atmMachines, mapX);
  if (world.tackleBoxes) world.tackleBoxes = remapCoordMapX(world.tackleBoxes, mapX);
  if (world.bioInfusers) world.bioInfusers = remapCoordMapX(world.bioInfusers, mapX);
  if (world.aquariumTanks) world.aquariumTanks = remapCoordMapX(world.aquariumTanks, mapX);
  if (world.hydratedSoil) {
    const shifted: Record<string, number> = {};
    for (const [key, ts] of Object.entries(world.hydratedSoil)) {
      const [ox, oy] = key.split(',').map(Number);
      if (Number.isInteger(ox) && Number.isInteger(oy)) {
        shifted[`${mapX(ox)},${oy}`] = ts;
      }
    }
    world.hydratedSoil = shifted;
  }
  if (world.vaultboxes) world.vaultboxes = remapCoordMapX(world.vaultboxes, mapX);
  if (world.displayBlocks) world.displayBlocks = remapCoordMapX(world.displayBlocks, mapX);
  if (world.guestbooks) world.guestbooks = remapCoordMapX(world.guestbooks, mapX);
  if (world.fishArchives) world.fishArchives = remapCoordMapX(world.fishArchives, mapX);
  if (world.mannequinBlocks) world.mannequinBlocks = remapCoordMapX(world.mannequinBlocks, mapX);
  if (world.vendingMachines) world.vendingMachines = remapCoordMapX(world.vendingMachines, mapX);
  if (world.furnaces) world.furnaces = remapCoordMapX(world.furnaces, mapX);
  if (world.oreCrushers) world.oreCrushers = remapCoordMapX(world.oreCrushers, mapX);
  if (world.bfgCollectors) world.bfgCollectors = remapCoordMapX(world.bfgCollectors, mapX);
  if (world.doorLinks) {
    const shifted: NonNullable<typeof world.doorLinks> = {};
    for (const [key, link] of Object.entries(world.doorLinks)) {
      const [ox, oy] = key.split(',').map(Number);
      if (Number.isInteger(ox) && Number.isInteger(oy)) {
        const nx = mapX(ox);
        shifted[`${nx},${oy}`] = {
          ...link,
          x: nx,
          targetX: mapX(link.targetX),
        };
      }
    }
    world.doorLinks = shifted;
  }
}

export function shiftHomeworldEntities(world: WorldState, dx: number): void {
  if (!dx) return;
  remapHomeworldEntitiesWithFn(world, (ox) => ox + dx);
}

/**
 * Safely migrates a legacy v2 Homeworld (7-wide centered strip, actualWidth = buildWidth + 7)
 * in-place to v3 (9-wide compact platform at y=10 with 2-row protected system area above,
 * actualWidth = buildWidth + 9) without resetting or overwriting any player structures or entities.
 *
 * Column remapping preserves every existing block:
 * - Left wing   (0 .. prevSystemMinX - 1)             -> stays at ox (+0)
 * - New left platform outer column (nextSystemMinX)   -> inserted cleanly (platform at y=10, normal terrain below)
 * - Old 7-wide center (prevSystemMinX .. prevMaxX)    -> shifts to ox + 1 (+1)
 * - New right platform outer column (nextSystemMaxX)  -> inserted cleanly (platform at y=10, normal terrain below)
 * - Right wing  (prevSystemMaxX + 1 .. prevW - 1)     -> shifts to ox + 2 (+2)
 *
 * Pre-v2 personal realms (schemaVersion < 2) are left untouched to preserve legacy compatibility.
 */
export function migrateHomeworldV2ToV3(world: WorldState): boolean {
  if (!world.isPersonalRealm) return false;
  const schema = world.homeworldSchemaVersion ?? 1;
  if (schema >= HOMEWORLD_SCHEMA_VERSION || schema < 2) return false;

  const fallbackSpec = world.sizeTier ? getWorldSizeTierSpec(world.sizeTier) : null;
  const buildWidth =
    typeof world.buildWidth === 'number' && world.buildWidth >= 21
      ? world.buildWidth
      : fallbackSpec?.buildWidth ?? Math.max(21, (world.width || 28) - HOMEWORLD_LEGACY_V2_SYSTEM_STRIP_WIDTH);
  const buildHeight =
    typeof world.buildHeight === 'number' && world.buildHeight >= 20
      ? world.buildHeight
      : fallbackSpec?.buildHeight ?? Math.max(20, (world.height || 26) - BEDROCK_ROWS);

  const prevLayout = getHomeworldCenteredLayout(
    buildWidth,
    buildHeight,
    HOMEWORLD_LEGACY_V2_SYSTEM_STRIP_WIDTH
  );
  const nextLayout = getHomeworldCenteredLayout(
    buildWidth,
    buildHeight,
    HOMEWORLD_SYSTEM_STRIP_WIDTH
  );

  // Only perform column insertion when the world currently matches the legacy 7-wide grid width
  if (world.width === prevLayout.actualWidth) {
    const oldW = world.width;
    const oldH = world.height;
    const newW = nextLayout.actualWidth; // oldW + 2
    const total = newW * oldH;
    const seed = world.seed || 1337;

    const fg = new Array<number>(total).fill(ITEM_IDS.AIR);
    const bg = new Array<number>(total).fill(ITEM_IDS.BG_SKY);
    const fluidType = new Array<number>(total).fill(0);
    const fluidLevel = new Array<number>(total).fill(0);

    const oldFluidType = world.fluidType;
    const oldFluidLevel = world.fluidLevel;

    const mapX = (ox: number): number => {
      if (ox < prevLayout.systemMinX) return ox;
      if (ox <= prevLayout.systemMaxX) return ox + 1;
      return ox + 2;
    };

    // 1. Copy every existing column verbatim to its remapped X position
    for (let y = 0; y < oldH; y++) {
      for (let ox = 0; ox < oldW; ox++) {
        const nx = mapX(ox);
        const srcIdx = y * oldW + ox;
        const dstIdx = y * newW + nx;
        fg[dstIdx] = world.fg[srcIdx] ?? ITEM_IDS.AIR;
        bg[dstIdx] = world.bg[srcIdx] ?? ITEM_IDS.BG_SKY;
        if (oldFluidType) fluidType[dstIdx] = oldFluidType[srcIdx] ?? 0;
        if (oldFluidLevel) fluidLevel[dstIdx] = oldFluidLevel[srcIdx] ?? 0;
      }
    }

    // 2. Populate the two newly inserted outer platform columns (leftmost & rightmost of the 9-wide platform)
    for (const insertedX of [nextLayout.systemMinX, nextLayout.systemMaxX]) {
      for (let y = 0; y < oldH; y++) {
        const dstIdx = y * newW + insertedX;
        const cell = generateHomeworldTerrainCell(insertedX, y, nextLayout, seed);
        fg[dstIdx] = cell.fg;
        bg[dstIdx] = cell.bg;
      }
    }

    // 3. Guarantee intact 9-wide platform at y = HOMEWORLD_SURFACE_Y and centered WorldCore/Portal
    for (let x = nextLayout.systemMinX; x <= nextLayout.systemMaxX; x++) {
      const idx = HOMEWORLD_SURFACE_Y * newW + x;
      fg[idx] = x === nextLayout.coreX ? ITEM_IDS.WORLD_CORE : ITEM_IDS.GP_ROCK;
      bg[idx] = ITEM_IDS.GP_ROCK_BACKGROUND;
    }
    fg[nextLayout.portalY * newW + nextLayout.portalX] = ITEM_IDS.ENTRANCE_PORTAL;

    world.width = newW;
    world.buildWidth = buildWidth;
    world.buildHeight = buildHeight;
    world.fg = fg;
    world.bg = bg;
    world.fluidType = fluidType;
    world.fluidLevel = fluidLevel;

    remapHomeworldEntitiesWithFn(world, mapX);
  }

  world.homeworldSchemaVersion = HOMEWORLD_SCHEMA_VERSION;
  return true;
}

export function createMatteragenInstanceId(nowMs = Date.now()): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `MG-${nowMs.toString(36).toUpperCase()}-${rand}`;
}

export function normalizeAtmRecord(rec: AtmMachineRecord): AtmMachineRecord {
  const status = getProviderStatus(rec);
  return {
    ...rec,
    status,
    isReady: status === 'ready',
    active: status === 'active',
    reservedPowerMilliUnits: status === 'active' ? (rec.reservedPowerMilliUnits ?? ATM_POWER_MILLI_UNITS) : 0,
  };
}

export function normalizeMatteragenRecord(rec: MatteragenRecord): MatteragenRecord {
  const cycleEfficiencyLevel = getMatteragenCycleLevel(rec);
  const energeticEfficiencyLevel = getMatteragenEnergeticLevel(rec);
  const resourcefulYieldLevel = getMatteragenYieldLevel(rec);
  const status = getProviderStatus(rec);
  const drawMu = getEffectiveMatteragenPowerMilliUnits(rec.typeId, energeticEfficiencyLevel);
  const cycleDurationMs = getEffectiveMatteragenCycleMs(rec.typeId, cycleEfficiencyLevel);
  return {
    ...rec,
    instanceId: rec.instanceId || createMatteragenInstanceId(rec.placedAtMs || Date.now()),
    level: cycleEfficiencyLevel,
    cycleEfficiencyLevel,
    energeticEfficiencyLevel,
    resourcefulYieldLevel,
    status,
    isReady: status === 'ready',
    active: status === 'active',
    cycleDurationMs,
    reservedPowerMilliUnits: status === 'active' ? (rec.reservedPowerMilliUnits ?? drawMu) : 0,
  };
}
