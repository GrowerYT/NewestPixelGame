import type { ItemDefinition } from './catalogIds.ts';

// ---------------------------------------------------------------------------
// Fresh Homeworld Pond, Fishing Core & Aquaponics Catalog (IDs 1300..1328)
// Leaves RETIRED_ITEM_IDS completely untouched and avoids Fuel Cells (1200..1224).
// ---------------------------------------------------------------------------

export const POND_ITEM_IDS = {
  // Core Pond & Tools (1300..1304)
  POND_WATER: 1300,
  POND_ROD_BAMBOO: 1301,
  POND_ROD_RIVERGLASS: 1302,
  POND_ROD_PRISMATIC: 1303,
  POND_WATERING_CAN: 1304,

  // Refining, Providers & Decor (1305..1311)
  BIO_CATALYST: 1305,
  BIO_CRYSTAL: 1305,
  BIO_INFUSER: 1306,
  TACKLE_BOX: 1307,
  AQUARIUM_TANK: 1308,
  POND_LILY_PAD: 1309,
  KOI_LANTERN: 1310,
  POND_STEPPING_STONE: 1311,

  // 6 Weighted Baits dropped by Tackle Box (1312..1317)
  BAIT_WORM_GRUB: 1312,
  BAIT_MOSS_CRUMB: 1313,
  BAIT_DEWDROP_PELLET: 1314,
  BAIT_RIVER_SHRIMP: 1315,
  BAIT_HEAVY_CHUM: 1316,
  BAIT_PRISMATIC_LURE: 1317,

  // 10 Fresh Pond Fish Species (1318..1327)
  FISH_SUNLEAF_MINNOW: 1318,
  FISH_MOSS_LOACH: 1319,
  FISH_COPPER_CARP: 1320,
  FISH_DEWDROP_DACE: 1321,
  FISH_LANTERN_KOI: 1322,
  FISH_JADE_PERCH: 1323,
  FISH_AMBER_CATFISH: 1324,
  FISH_PRISM_ANGELFISH: 1325,
  FISH_OPAL_STURGEON: 1326,
  FISH_STARLIGHT_AROWANA: 1327,

  // Rod Upgrade Workbench (1328)
  FISHING_STATION: 1328,
} as const;

export const POND_WATER_DIGIBITS_PRICE = 15;
export const FISHING_STATION_BIO_CRYSTAL_COST = 4;
export const FISHING_STATION_DIGIBITS_PRICE = 250;
export const WATERING_CAN_MAX_CHARGES = 5;
export const HYDRATED_GROWTH_SPEED_MULT = 0.75; // -25% crop growth time
export const HYDRATED_HARVEST_BAIT_DROP_CHANCE = 0.2;
export const OVERCLOCK_REMAINING_REDUCTION = 0.2; // -20% remaining cycle time
export const TACKLE_BOX_POWER_MILLI_UNITS = 0; // 0 U (Zero-power automatic provider)
export const TACKLE_BOX_MAX_PER_WORLD = 5;
export const TACKLE_BOX_MIN_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
export const TACKLE_BOX_MAX_INTERVAL_MS = 3 * 60 * 60 * 1000; // 3 hours
export const PERFECT_CATCH_THRESHOLD = 0.85;
export const PERFECT_CATCH_WEIGHT_BONUS = 0.25;
export const PERFECT_CATCH_CATALYST_CHANCE = 0.25;
export const HOTSPOT_BITE_WAIT_MULT = 0.6; // -40% wait in a shimmering hotspot
export const MAX_ANGLER_MASTERY_LEVEL = 20;

export const MAX_ROD_PERSONAL_LEVEL = 10;
export const MAX_ROD_MK_RANK = 5;
export type RodMkRank = 1 | 2 | 3 | 4 | 5;

export const ROD_MK_UNLOCK_LEVELS: Readonly<Record<RodMkRank, number>> = {
  1: 1,
  2: 3,
  3: 5,
  4: 8,
  5: 10,
};

export const ROD_MK_LABELS: Readonly<Record<RodMkRank, string>> = {
  1: 'Mk I',
  2: 'Mk II',
  3: 'Mk III',
  4: 'Mk IV',
  5: 'Mk V Masterwork',
};

export type PondTier = 'shallow' | 'deep' | 'grotto';
export type FishAiPattern = 'smooth' | 'darting' | 'sinker' | 'erratic';
export type FishCombatArchetype = 'cruiser' | 'sprinter' | 'tank' | 'trickster' | 'apex';
export type PondFishSizeTier = 'tiny' | 'small' | 'medium' | 'large' | 'huge';

export interface FishArchetypeSpec {
  id: FishCombatArchetype;
  label: string;
  tone: 'sky' | 'emerald' | 'amber' | 'violet' | 'gold';
  speedMult: number;
  staminaMult: number;
  pullMult: number;
  dazeMult: number;
  runProbMult: number;
  unpredictability: number;
}

export const FISH_ARCHETYPE_SPECS: Readonly<Record<FishCombatArchetype, FishArchetypeSpec>> = {
  cruiser: {
    id: 'cruiser',
    label: 'Steady Cruiser',
    tone: 'sky',
    speedMult: 0.96,
    staminaMult: 1.0,
    pullMult: 0.96,
    dazeMult: 1.06,
    runProbMult: 0.85,
    unpredictability: 0.85,
  },
  sprinter: {
    id: 'sprinter',
    label: 'Agile Sprinter',
    tone: 'emerald',
    speedMult: 1.24,
    staminaMult: 0.9,
    pullMult: 1.08,
    dazeMult: 0.94,
    runProbMult: 1.28,
    unpredictability: 1.15,
  },
  tank: {
    id: 'tank',
    label: 'Armored Brute',
    tone: 'amber',
    speedMult: 0.82,
    staminaMult: 1.22,
    pullMult: 1.28,
    dazeMult: 1.04,
    runProbMult: 0.92,
    unpredictability: 0.9,
  },
  trickster: {
    id: 'trickster',
    label: 'Erratic Trickster',
    tone: 'violet',
    speedMult: 1.16,
    staminaMult: 0.96,
    pullMult: 1.12,
    dazeMult: 0.84,
    runProbMult: 1.22,
    unpredictability: 1.38,
  },
  apex: {
    id: 'apex',
    label: 'Apex Leviathan',
    tone: 'gold',
    speedMult: 1.26,
    staminaMult: 1.26,
    pullMult: 1.34,
    dazeMult: 0.82,
    runProbMult: 1.35,
    unpredictability: 1.32,
  },
};

export interface PondTierSpec {
  id: PondTier;
  name: string;
  minTiles: number;
  minDepth: number;
  catalystYield: number;
  accentHex: string;
}

export const POND_TIER_SPECS: Readonly<Record<PondTier, PondTierSpec>> = {
  shallow: {
    id: 'shallow',
    name: 'Shallow Brook',
    minTiles: 1,
    minDepth: 1,
    catalystYield: 1,
    accentHex: '#38bdf8',
  },
  deep: {
    id: 'deep',
    name: 'Deep Basin',
    minTiles: 6,
    minDepth: 2,
    catalystYield: 2,
    accentHex: '#2dd4bf',
  },
  grotto: {
    id: 'grotto',
    name: 'Sunken Grotto',
    minTiles: 15,
    minDepth: 3,
    catalystYield: 3,
    accentHex: '#a78bfa',
  },
};

export interface PondRodSpec {
  itemId: number;
  tier: 1 | 2 | 3;
  name: string;
  castRangeTiles: number;
  catchBarWidthMult: number;
  trophyOddsBonusPct: number;
  reelStaminaDrain: number;
  reelerDamagePower: number;
  lineTensionCapacity: number;
  masterworkFishItemId: number;
}

export const POND_ROD_SPECS: readonly PondRodSpec[] = [
  {
    itemId: POND_ITEM_IDS.POND_ROD_BAMBOO,
    tier: 1,
    name: 'Bamboo Pond Rod',
    castRangeTiles: 3,
    catchBarWidthMult: 1.0,
    trophyOddsBonusPct: 0,
    reelStaminaDrain: 20,
    reelerDamagePower: 44,
    lineTensionCapacity: 105,
    masterworkFishItemId: POND_ITEM_IDS.FISH_DEWDROP_DACE,
  },
  {
    itemId: POND_ITEM_IDS.POND_ROD_RIVERGLASS,
    tier: 2,
    name: 'Riverglass Rod',
    castRangeTiles: 4,
    catchBarWidthMult: 1.12,
    trophyOddsBonusPct: 10,
    reelStaminaDrain: 30,
    reelerDamagePower: 68,
    lineTensionCapacity: 145,
    masterworkFishItemId: POND_ITEM_IDS.FISH_AMBER_CATFISH,
  },
  {
    itemId: POND_ITEM_IDS.POND_ROD_PRISMATIC,
    tier: 3,
    name: 'Prismatic Rod',
    castRangeTiles: 5,
    catchBarWidthMult: 1.24,
    trophyOddsBonusPct: 20,
    reelStaminaDrain: 42,
    reelerDamagePower: 96,
    lineTensionCapacity: 190,
    masterworkFishItemId: POND_ITEM_IDS.FISH_STARLIGHT_AROWANA,
  },
];

export interface PondBaitSpec {
  itemId: number;
  name: string;
  shortLabel: string;
  dropWeightPct: number; // sums to 100
  biteWaitMult: number;
  weightBonusPct: number;
  rareTierBonusPct: number;
  fishSpeedMult: number;
  catchBarWidthBonus: number;
  staminaDrainMult: number;
  tensionDrainMult: number;
  reelerDamageMult: number;
  dazeDurationMult: number;
  lineCapacityMult: number;
  combatPerkLabel: string;
  description: string;
}

export const POND_BAIT_SPECS: readonly PondBaitSpec[] = [
  {
    itemId: POND_ITEM_IDS.BAIT_WORM_GRUB,
    name: 'Worm Grub',
    shortLabel: 'Worm',
    dropWeightPct: 40,
    biteWaitMult: 0.8,
    weightBonusPct: 0,
    rareTierBonusPct: 0,
    fishSpeedMult: 1.0,
    catchBarWidthBonus: 0,
    staminaDrainMult: 1.1,
    tensionDrainMult: 1.0,
    reelerDamageMult: 1.0,
    dazeDurationMult: 1.0,
    lineCapacityMult: 1.0,
    combatPerkLabel: '+10% Stamina Drain',
    description: 'Cuts bite wait by 20% and grants +10% Stamina Drain.',
  },
  {
    itemId: POND_ITEM_IDS.BAIT_MOSS_CRUMB,
    name: 'Moss Crumb',
    shortLabel: 'Moss',
    dropWeightPct: 25,
    biteWaitMult: 0.75,
    weightBonusPct: 5,
    rareTierBonusPct: 5,
    fishSpeedMult: 0.96,
    catchBarWidthBonus: 0,
    staminaDrainMult: 1.0,
    tensionDrainMult: 0.88,
    reelerDamageMult: 1.0,
    dazeDurationMult: 1.0,
    lineCapacityMult: 1.0,
    combatPerkLabel: '-12% Tension Drain',
    description: 'Cuts bite wait by 25% and reduces line tension drain by 12%.',
  },
  {
    itemId: POND_ITEM_IDS.BAIT_DEWDROP_PELLET,
    name: 'Dewdrop Pellet',
    shortLabel: 'Dewdrop',
    dropWeightPct: 15,
    biteWaitMult: 0.82,
    weightBonusPct: 15,
    rareTierBonusPct: 8,
    fishSpeedMult: 0.88,
    catchBarWidthBonus: 0,
    staminaDrainMult: 1.0,
    tensionDrainMult: 1.0,
    reelerDamageMult: 1.0,
    dazeDurationMult: 1.0,
    lineCapacityMult: 1.0,
    combatPerkLabel: '-12% Fish Speed',
    description: '+15% weight and calms fish movement speed by 12%.',
  },
  {
    itemId: POND_ITEM_IDS.BAIT_RIVER_SHRIMP,
    name: 'River Shrimp',
    shortLabel: 'Shrimp',
    dropWeightPct: 10,
    biteWaitMult: 0.78,
    weightBonusPct: 10,
    rareTierBonusPct: 25,
    fishSpeedMult: 1.0,
    catchBarWidthBonus: 0,
    staminaDrainMult: 1.0,
    tensionDrainMult: 1.0,
    reelerDamageMult: 1.0,
    dazeDurationMult: 1.18,
    lineCapacityMult: 1.0,
    combatPerkLabel: '+18% Daze Window',
    description: '+25% rare attraction and extends the daze crank window by 18%.',
  },
  {
    itemId: POND_ITEM_IDS.BAIT_HEAVY_CHUM,
    name: 'Heavy Chum',
    shortLabel: 'Chum',
    dropWeightPct: 6,
    biteWaitMult: 0.85,
    weightBonusPct: 35,
    rareTierBonusPct: 15,
    fishSpeedMult: 1.02,
    catchBarWidthBonus: 0,
    staminaDrainMult: 1.0,
    tensionDrainMult: 1.0,
    reelerDamageMult: 1.2,
    dazeDurationMult: 1.0,
    lineCapacityMult: 1.0,
    combatPerkLabel: '+20% Crank DMG',
    description: '+35% trophy weight and boosts rotary crank damage by 20%.',
  },
  {
    itemId: POND_ITEM_IDS.BAIT_PRISMATIC_LURE,
    name: 'Prismatic Lure',
    shortLabel: 'Prismatic',
    dropWeightPct: 4,
    biteWaitMult: 0.7,
    weightBonusPct: 25,
    rareTierBonusPct: 40,
    fishSpeedMult: 0.92,
    catchBarWidthBonus: 0.12,
    staminaDrainMult: 1.0,
    tensionDrainMult: 1.0,
    reelerDamageMult: 1.0,
    dazeDurationMult: 1.0,
    lineCapacityMult: 1.15,
    combatPerkLabel: '+12% Bar & +15% Line Cap',
    description: '+40% rare odds, +12% catch-bar width, and +15% line capacity.',
  },
];

export interface PondFishSpec {
  itemId: number;
  name: string;
  tier: PondTier;
  aiPattern: FishAiPattern;
  archetype: FishCombatArchetype;
  baseHealth: number;
  baseStamina: number;
  basePullRate: number;
  difficulty: number; // 0.25 .. 0.88
  minWeightGrams: number;
  maxWeightGrams: number;
  anglerXp: number;
  catalystYield: number;
  rarityWeight: number;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  description: string;
}

export const POND_FISH_SPECS: readonly PondFishSpec[] = [
  // Shallow Brook (4)
  {
    itemId: POND_ITEM_IDS.FISH_SUNLEAF_MINNOW,
    name: 'Sunleaf Minnow',
    tier: 'shallow',
    aiPattern: 'smooth',
    archetype: 'cruiser',
    baseHealth: 98,
    baseStamina: 58,
    basePullRate: 8.2,
    difficulty: 0.28,
    minWeightGrams: 80,
    maxWeightGrams: 260,
    anglerXp: 18,
    catalystYield: 1,
    rarityWeight: 35,
    primaryHex: '#fbbf24',
    secondaryHex: '#d97706',
    accentHex: '#fef3c7',
    description: 'A gentle golden minnow that glides near sunlit lily pads.',
  },
  {
    itemId: POND_ITEM_IDS.FISH_MOSS_LOACH,
    name: 'Moss Loach',
    tier: 'shallow',
    aiPattern: 'sinker',
    archetype: 'tank',
    baseHealth: 143,
    baseStamina: 74,
    basePullRate: 10.6,
    difficulty: 0.34,
    minWeightGrams: 120,
    maxWeightGrams: 380,
    anglerXp: 22,
    catalystYield: 1,
    rarityWeight: 28,
    primaryHex: '#4ade80',
    secondaryHex: '#166534',
    accentHex: '#bbf7d0',
    description: 'A mossy bottom-dweller that hugs the pond bed.',
  },
  {
    itemId: POND_ITEM_IDS.FISH_COPPER_CARP,
    name: 'Copper Carp',
    tier: 'shallow',
    aiPattern: 'smooth',
    archetype: 'cruiser',
    baseHealth: 128,
    baseStamina: 68,
    basePullRate: 9.4,
    difficulty: 0.36,
    minWeightGrams: 260,
    maxWeightGrams: 720,
    anglerXp: 24,
    catalystYield: 1,
    rarityWeight: 22,
    primaryHex: '#f97316',
    secondaryHex: '#9a3412',
    accentHex: '#fed7aa',
    description: 'A hardy copper-scaled carp favored by beginner anglers.',
  },
  {
    itemId: POND_ITEM_IDS.FISH_DEWDROP_DACE,
    name: 'Dewdrop Dace',
    tier: 'shallow',
    aiPattern: 'darting',
    archetype: 'sprinter',
    baseHealth: 105,
    baseStamina: 62,
    basePullRate: 9.8,
    difficulty: 0.44,
    minWeightGrams: 140,
    maxWeightGrams: 420,
    anglerXp: 28,
    catalystYield: 1,
    rarityWeight: 15,
    primaryHex: '#38bdf8',
    secondaryHex: '#0369a1',
    accentHex: '#e0f2fe',
    description: 'A quick, shimmering swimmer that darts in crisp bursts.',
  },
  // Deep Basin (3)
  {
    itemId: POND_ITEM_IDS.FISH_LANTERN_KOI,
    name: 'Lantern Koi',
    tier: 'deep',
    aiPattern: 'smooth',
    archetype: 'cruiser',
    baseHealth: 180,
    baseStamina: 88,
    basePullRate: 11.4,
    difficulty: 0.48,
    minWeightGrams: 520,
    maxWeightGrams: 1450,
    anglerXp: 40,
    catalystYield: 2,
    rarityWeight: 42,
    primaryHex: '#fb7185',
    secondaryHex: '#be123c',
    accentHex: '#fef08a',
    description: 'An ornamental koi whose pale fins glow at dusk.',
  },
  {
    itemId: POND_ITEM_IDS.FISH_JADE_PERCH,
    name: 'Jade Perch',
    tier: 'deep',
    aiPattern: 'darting',
    archetype: 'sprinter',
    baseHealth: 165,
    baseStamina: 84,
    basePullRate: 12.2,
    difficulty: 0.56,
    minWeightGrams: 450,
    maxWeightGrams: 1200,
    anglerXp: 46,
    catalystYield: 2,
    rarityWeight: 34,
    primaryHex: '#2dd4bf',
    secondaryHex: '#0f766e',
    accentHex: '#ccfbf1',
    description: 'A feisty jade-striped perch thriving in deeper basins.',
  },
  {
    itemId: POND_ITEM_IDS.FISH_AMBER_CATFISH,
    name: 'Amber Catfish',
    tier: 'deep',
    aiPattern: 'sinker',
    archetype: 'tank',
    baseHealth: 248,
    baseStamina: 112,
    basePullRate: 14.5,
    difficulty: 0.6,
    minWeightGrams: 950,
    maxWeightGrams: 2600,
    anglerXp: 52,
    catalystYield: 2,
    rarityWeight: 24,
    primaryHex: '#f59e0b',
    secondaryHex: '#78350f',
    accentHex: '#fde68a',
    description: 'A heavy whiskered fighter that plunges straight to the floor.',
  },
  // Sunken Grotto (3)
  {
    itemId: POND_ITEM_IDS.FISH_PRISM_ANGELFISH,
    name: 'Prism Angelfish',
    tier: 'grotto',
    aiPattern: 'erratic',
    archetype: 'trickster',
    baseHealth: 218,
    baseStamina: 102,
    basePullRate: 13.8,
    difficulty: 0.68,
    minWeightGrams: 420,
    maxWeightGrams: 1180,
    anglerXp: 68,
    catalystYield: 3,
    rarityWeight: 42,
    primaryHex: '#c084fc',
    secondaryHex: '#5b21b6',
    accentHex: '#67e8f9',
    description: 'An iridescent angelfish drifting through deep grotto pools.',
  },
  {
    itemId: POND_ITEM_IDS.FISH_OPAL_STURGEON,
    name: 'Opal Sturgeon',
    tier: 'grotto',
    aiPattern: 'sinker',
    archetype: 'tank',
    baseHealth: 353,
    baseStamina: 138,
    basePullRate: 17.2,
    difficulty: 0.74,
    minWeightGrams: 1800,
    maxWeightGrams: 4800,
    anglerXp: 78,
    catalystYield: 3,
    rarityWeight: 35,
    primaryHex: '#94a3b8',
    secondaryHex: '#334155',
    accentHex: '#f0f9ff',
    description: 'An ancient armored giant that pulls heavily downward.',
  },
  {
    itemId: POND_ITEM_IDS.FISH_STARLIGHT_AROWANA,
    name: 'Starlight Arowana',
    tier: 'grotto',
    aiPattern: 'erratic',
    archetype: 'apex',
    baseHealth: 323,
    baseStamina: 132,
    basePullRate: 16.8,
    difficulty: 0.84,
    minWeightGrams: 1200,
    maxWeightGrams: 3400,
    anglerXp: 96,
    catalystYield: 3,
    rarityWeight: 23,
    primaryHex: '#818cf8',
    secondaryHex: '#312e81',
    accentHex: '#fde047',
    description: 'A mythic Sunken Grotto sovereign trailing starlit ripples.',
  },
];

export interface PondCodexMilestone {
  id: string;
  requiredSpecies: number;
  title: string;
  rewardLabel: string;
  grants: ReadonlyArray<{ itemId: number; qty: number }>;
  unlocksDecorIds: readonly number[];
  badgeTitle?: string;
}

export const POND_CODEX_MILESTONES: readonly PondCodexMilestone[] = [
  {
    id: 'pond_2',
    requiredSpecies: 2,
    title: 'Stepping Stones',
    rewardLabel: '2x Stepping Stone + Recipe',
    grants: [{ itemId: POND_ITEM_IDS.POND_STEPPING_STONE, qty: 2 }],
    unlocksDecorIds: [POND_ITEM_IDS.POND_STEPPING_STONE],
  },
  {
    id: 'pond_4',
    requiredSpecies: 4,
    title: 'Riverglass Angler',
    rewardLabel: 'Riverglass Rod + 2x Lily Pad',
    grants: [
      { itemId: POND_ITEM_IDS.POND_ROD_RIVERGLASS, qty: 1 },
      { itemId: POND_ITEM_IDS.POND_LILY_PAD, qty: 2 },
    ],
    unlocksDecorIds: [POND_ITEM_IDS.POND_LILY_PAD],
  },
  {
    id: 'pond_6',
    requiredSpecies: 6,
    title: 'Lantern Keeper',
    rewardLabel: 'Aquarium Tank + Koi Lantern + Tackle Box Recipe',
    grants: [
      { itemId: POND_ITEM_IDS.AQUARIUM_TANK, qty: 1 },
      { itemId: POND_ITEM_IDS.KOI_LANTERN, qty: 1 },
    ],
    unlocksDecorIds: [POND_ITEM_IDS.KOI_LANTERN, POND_ITEM_IDS.AQUARIUM_TANK, POND_ITEM_IDS.TACKLE_BOX],
  },
  {
    id: 'pond_8',
    requiredSpecies: 8,
    title: 'Prismatic Caster',
    rewardLabel: 'Prismatic Rod + 2x Koi Lantern',
    grants: [
      { itemId: POND_ITEM_IDS.POND_ROD_PRISMATIC, qty: 1 },
      { itemId: POND_ITEM_IDS.KOI_LANTERN, qty: 2 },
    ],
    unlocksDecorIds: [],
  },
  {
    id: 'pond_10',
    requiredSpecies: 10,
    title: 'Master Aquarist',
    rewardLabel: 'Aquarium Tank + Master Aquarist Badge',
    grants: [{ itemId: POND_ITEM_IDS.AQUARIUM_TANK, qty: 1 }],
    unlocksDecorIds: [],
    badgeTitle: 'Master Aquarist',
  },
];

export const POND_STARTER_KIT_GRANTS: ReadonlyArray<{ itemId: number; qty: number }> = [
  { itemId: POND_ITEM_IDS.POND_ROD_BAMBOO, qty: 1 },
  { itemId: POND_ITEM_IDS.POND_WATERING_CAN, qty: 1 },
  { itemId: POND_ITEM_IDS.POND_WATER, qty: 6 },
  { itemId: POND_ITEM_IDS.BIO_INFUSER, qty: 1 },
  { itemId: POND_ITEM_IDS.TACKLE_BOX, qty: 1 },
];

export const POND_CRAFTABLE_DECOR_IDS: readonly number[] = [
  POND_ITEM_IDS.POND_STEPPING_STONE,
  POND_ITEM_IDS.POND_LILY_PAD,
  POND_ITEM_IDS.KOI_LANTERN,
  POND_ITEM_IDS.AQUARIUM_TANK,
  POND_ITEM_IDS.TACKLE_BOX,
];

// ---------------------------------------------------------------------------
// Fast Lookup Helpers
// ---------------------------------------------------------------------------

const ROD_BY_ID = new Map<number, PondRodSpec>(POND_ROD_SPECS.map((r) => [r.itemId, r]));
const BAIT_BY_ID = new Map<number, PondBaitSpec>(POND_BAIT_SPECS.map((b) => [b.itemId, b]));
const FISH_BY_ID = new Map<number, PondFishSpec>(POND_FISH_SPECS.map((f) => [f.itemId, f]));

export function isPondWaterItemId(itemId: number): boolean {
  return itemId === POND_ITEM_IDS.POND_WATER;
}

export function isPondRodItemId(itemId: number): boolean {
  return ROD_BY_ID.has(itemId);
}

export function isPondBaitItemId(itemId: number): boolean {
  return BAIT_BY_ID.has(itemId);
}

export function isPondFishItemId(itemId: number): boolean {
  return FISH_BY_ID.has(itemId);
}

export function isTackleBoxItemId(itemId: number): boolean {
  return itemId === POND_ITEM_IDS.TACKLE_BOX;
}

export function isPondDecorItemId(itemId: number): boolean {
  return (
    itemId === POND_ITEM_IDS.POND_LILY_PAD ||
    itemId === POND_ITEM_IDS.KOI_LANTERN ||
    itemId === POND_ITEM_IDS.POND_STEPPING_STONE
  );
}

export function getPondRodSpec(itemId: number): PondRodSpec | null {
  return ROD_BY_ID.get(itemId) ?? null;
}

export function getPondBaitSpec(itemId: number): PondBaitSpec | null {
  return BAIT_BY_ID.get(itemId) ?? null;
}

export function getPondFishSpec(itemId: number): PondFishSpec | null {
  return FISH_BY_ID.get(itemId) ?? null;
}

export function getPondFishByTier(tier: PondTier): PondFishSpec[] {
  return POND_FISH_SPECS.filter((f) => f.tier === tier);
}

export function anglerXpForNextLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_ANGLER_MASTERY_LEVEL, Math.floor(level || 1)));
  return Math.round(60 * Math.pow(lv, 1.35));
}

export function classifyPondTier(poolSize: number, depth: number): PondTier {
  if (poolSize >= POND_TIER_SPECS.grotto.minTiles && depth >= POND_TIER_SPECS.grotto.minDepth) {
    return 'grotto';
  }
  if (poolSize >= POND_TIER_SPECS.deep.minTiles && depth >= POND_TIER_SPECS.deep.minDepth) {
    return 'deep';
  }
  return 'shallow';
}

export function getUnlockedPondDecorIds(claimedMilestones?: readonly string[] | null): Set<number> {
  const unlocked = new Set<number>();
  if (!claimedMilestones) return unlocked;
  for (const m of POND_CODEX_MILESTONES) {
    if (claimedMilestones.includes(m.id)) {
      for (const id of m.unlocksDecorIds) unlocked.add(id);
    }
  }
  return unlocked;
}

export function rollTackleBoxIntervalMs(rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(0.999999, rng()));
  return Math.round(
    TACKLE_BOX_MIN_INTERVAL_MS + t * (TACKLE_BOX_MAX_INTERVAL_MS - TACKLE_BOX_MIN_INTERVAL_MS)
  );
}

export function rollTackleBoxBaits(rng: () => number = Math.random): { itemId: number; count: number }[] {
  const dropCount = rng() < 0.65 ? 1 : 2;
  const counts = new Map<number, number>();
  const totalWeight = POND_BAIT_SPECS.reduce((acc, b) => acc + b.dropWeightPct, 0);
  for (let i = 0; i < dropCount; i++) {
    let cursor = Math.max(0, Math.min(0.999999, rng())) * totalWeight;
    let picked = POND_BAIT_SPECS[0];
    for (const spec of POND_BAIT_SPECS) {
      cursor -= spec.dropWeightPct;
      if (cursor <= 0) {
        picked = spec;
        break;
      }
    }
    counts.set(picked.itemId, (counts.get(picked.itemId) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([itemId, count]) => ({ itemId, count }));
}

export function classifyFishSizeTier(ratio: number): PondFishSizeTier {
  if (ratio >= 0.92) return 'huge';
  if (ratio >= 0.72) return 'large';
  if (ratio >= 0.42) return 'medium';
  if (ratio >= 0.18) return 'small';
  return 'tiny';
}

export function rodXpForNextLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_ROD_PERSONAL_LEVEL, Math.floor(level || 1)));
  if (lv >= MAX_ROD_PERSONAL_LEVEL) return 0;
  return Math.round(45 * Math.pow(lv, 1.32));
}

export function computeRodXpGain(opts: {
  fish: PondFishSpec;
  sizeTier: PondFishSizeTier;
  isPerfect: boolean;
}): number {
  const sizeMult: Record<PondFishSizeTier, number> = {
    tiny: 0.85,
    small: 0.95,
    medium: 1.05,
    large: 1.25,
    huge: 1.5,
  };
  const perfectMult = opts.isPerfect ? 1.5 : 1.0;
  return Math.max(5, Math.round(opts.fish.anglerXp * sizeMult[opts.sizeTier] * perfectMult));
}

export interface RodMkUpgradeRecipe {
  rodItemId: number;
  targetMk: 2 | 3 | 4 | 5;
  requiredRodLevel: number;
  bioCrystals: number;
  digibits: number;
  signatureFishItemId?: number;
}

export function getRodMkUpgradeRecipe(
  rodItemId: number,
  targetMk: 2 | 3 | 4 | 5
): RodMkUpgradeRecipe {
  const rod = getPondRodSpec(rodItemId) ?? POND_ROD_SPECS[0];
  const t = rod.tier;
  const requiredRodLevel = ROD_MK_UNLOCK_LEVELS[targetMk];
  if (targetMk === 2) {
    return { rodItemId: rod.itemId, targetMk, requiredRodLevel, bioCrystals: 2 * t, digibits: 120 * t };
  }
  if (targetMk === 3) {
    return { rodItemId: rod.itemId, targetMk, requiredRodLevel, bioCrystals: 4 * t, digibits: 260 * t };
  }
  if (targetMk === 4) {
    return { rodItemId: rod.itemId, targetMk, requiredRodLevel, bioCrystals: 7 * t, digibits: 480 * t };
  }
  return {
    rodItemId: rod.itemId,
    targetMk,
    requiredRodLevel,
    bioCrystals: 12 * t,
    digibits: 850 * t,
    signatureFishItemId: rod.masterworkFishItemId,
  };
}

export function isRodUpgradeReady(rodLevel: number, mkRank: RodMkRank): boolean {
  if (mkRank >= MAX_ROD_MK_RANK) return false;
  const nextMk = (mkRank + 1) as 2 | 3 | 4 | 5;
  return rodLevel >= ROD_MK_UNLOCK_LEVELS[nextMk];
}

export interface EffectivePondRodStats {
  rodItemId: number;
  rodLevel: number;
  mkRank: RodMkRank;
  mkLabel: string;
  castRangeTiles: number;
  catchBarWidthMult: number;
  trophyOddsBonusPct: number;
  reelStaminaDrain: number;
  reelerDamagePower: number;
  lineTensionCapacity: number;
}

export function computeEffectivePondRodStats(
  rodItemId: number,
  rodLevel = 1,
  mkRank: RodMkRank = 1
): EffectivePondRodStats {
  const rod = getPondRodSpec(rodItemId) ?? POND_ROD_SPECS[0];
  const lv = Math.max(1, Math.min(MAX_ROD_PERSONAL_LEVEL, Math.floor(rodLevel || 1)));
  const mk = Math.max(1, Math.min(MAX_ROD_MK_RANK, Math.floor(mkRank || 1))) as RodMkRank;
  const lvBonus = (lv - 1) * 0.015; // +1.5% stamina drain & tension per level
  const mkSteps = mk - 1;
  return {
    rodItemId: rod.itemId,
    rodLevel: lv,
    mkRank: mk,
    mkLabel: ROD_MK_LABELS[mk],
    castRangeTiles: rod.castRangeTiles + (mk >= 5 ? 1 : 0),
    catchBarWidthMult: Number((rod.catchBarWidthMult + mkSteps * 0.04).toFixed(3)),
    trophyOddsBonusPct: rod.trophyOddsBonusPct + mkSteps * 3,
    reelStaminaDrain: Math.round(rod.reelStaminaDrain * (1 + lvBonus + mkSteps * 0.1)),
    reelerDamagePower: Math.round(rod.reelerDamagePower * (1 + mkSteps * 0.12)),
    lineTensionCapacity: Math.round(rod.lineTensionCapacity * (1 + lvBonus + mkSteps * 0.1)),
  };
}

export function rollPondHookedFish(opts: {
  pondTier: PondTier;
  rodItemId: number;
  rodLevel?: number;
  mkRank?: RodMkRank;
  baitItemId?: number | null;
  inHotspot?: boolean;
  rng?: () => number;
}): {
  fish: PondFishSpec;
  weightGrams: number;
  weightRatio: number;
  sizeTier: PondFishSizeTier;
} {
  const rng = opts.rng ?? Math.random;
  const rodStats = computeEffectivePondRodStats(opts.rodItemId, opts.rodLevel ?? 1, opts.mkRank ?? 1);
  const bait = opts.baitItemId ? getPondBaitSpec(opts.baitItemId) : null;
  const rareBonus = (bait?.rareTierBonusPct ?? 0) + (opts.inHotspot ? 18 : 0);

  let chosenTier: PondTier = opts.pondTier;
  if (opts.pondTier === 'grotto') {
    const roll = rng() * 100;
    const grottoCutoff = Math.min(72, 32 + rareBonus * 0.7);
    const deepCutoff = Math.min(92, grottoCutoff + 34);
    chosenTier = roll < grottoCutoff ? 'grotto' : roll < deepCutoff ? 'deep' : 'shallow';
  } else if (opts.pondTier === 'deep') {
    const roll = rng() * 100;
    const deepCutoff = Math.min(82, 46 + rareBonus * 0.7);
    chosenTier = roll < deepCutoff ? 'deep' : 'shallow';
  }

  const pool = getPondFishByTier(chosenTier);
  const totalW = pool.reduce((s, f) => s + f.rarityWeight, 0);
  let cursor = Math.max(0, Math.min(0.999999, rng())) * totalW;
  let fish = pool[0];
  for (const candidate of pool) {
    cursor -= candidate.rarityWeight;
    if (cursor <= 0) {
      fish = candidate;
      break;
    }
  }

  const trophyBonus =
    (rodStats.trophyOddsBonusPct + (bait?.weightBonusPct ?? 0) + (opts.inHotspot ? 12 : 0)) / 100;
  const baseRatio = Math.max(0, Math.min(1, rng() * 0.78 + trophyBonus * 0.48));
  const weightGrams = Math.round(
    fish.minWeightGrams + baseRatio * (fish.maxWeightGrams - fish.minWeightGrams)
  );
  const weightRatio = Math.max(
    0,
    Math.min(1, (weightGrams - fish.minWeightGrams) / Math.max(1, fish.maxWeightGrams - fish.minWeightGrams))
  );
  const sizeTier = classifyFishSizeTier(weightRatio);
  return { fish, weightGrams, weightRatio, sizeTier };
}

export function computePondCombatStats(opts: {
  fish: PondFishSpec;
  weightGrams: number;
  rodItemId: number;
  rodLevel?: number;
  mkRank?: RodMkRank;
  baitItemId?: number | null;
  inHotspot?: boolean;
}) {
  const { fish } = opts;
  const arch = FISH_ARCHETYPE_SPECS[fish.archetype];
  const rodStats = computeEffectivePondRodStats(opts.rodItemId, opts.rodLevel ?? 1, opts.mkRank ?? 1);
  const bait = opts.baitItemId ? getPondBaitSpec(opts.baitItemId) : null;

  const wRatio = Math.max(
    0,
    Math.min(1, (opts.weightGrams - fish.minWeightGrams) / Math.max(1, fish.maxWeightGrams - fish.minWeightGrams))
  );
  const sizeHealthMult = 0.75 + 0.9 * Math.pow(wRatio, 1.15); // 0.75x Tiny -> 1.65x Huge
  const sizeStaminaMult = 0.8 + 0.45 * wRatio; // 0.80x Tiny -> 1.25x Huge
  const sizeTensionPullMult = 0.85 + 0.35 * wRatio; // 0.85x Tiny -> 1.20x Huge

  const fishMaxHealth = Math.round(fish.baseHealth * sizeHealthMult);
  const fishMaxStamina = Math.round(fish.baseStamina * arch.staminaMult * sizeStaminaMult);
  const fishLineTensionDepletionRate = Number(
    (fish.basePullRate * arch.pullMult * sizeTensionPullMult * (bait?.tensionDrainMult ?? 1)).toFixed(2)
  );
  const rodReelStrength = Math.round(rodStats.reelStaminaDrain * (bait?.staminaDrainMult ?? 1));
  const rodDamagePower = Math.round(rodStats.reelerDamagePower * (bait?.reelerDamageMult ?? 1));
  const rodLineTensionCapacity = Math.round(rodStats.lineTensionCapacity * (bait?.lineCapacityMult ?? 1));
  const targetZoneWidth = Math.max(
    0.16,
    Math.min(0.44, 0.22 * (rodStats.catchBarWidthMult + (bait?.catchBarWidthBonus ?? 0)))
  );
  const fishMoveSpeed = Number(
    ((0.7 + fish.difficulty * 0.65) * arch.speedMult * (bait?.fishSpeedMult ?? 1)).toFixed(3)
  );
  const fishRunProbability = Number(
    Math.max(0.3, (0.62 + fish.difficulty * 0.72) * arch.runProbMult).toFixed(3)
  );
  const dazeMult = arch.dazeMult * (bait?.dazeDurationMult ?? 1);
  const dazeMinSec = Number((4.2 * dazeMult).toFixed(2));
  const dazeMaxSec = Number((6.8 * dazeMult).toFixed(2));
  const waitBase = (1.6 + 1.0) * (bait?.biteWaitMult ?? 1);
  const waitDurationSec = Number((opts.inHotspot ? waitBase * HOTSPOT_BITE_WAIT_MULT : waitBase).toFixed(2));

  return {
    weightRatio: wRatio,
    sizeHealthMult,
    sizeStaminaMult,
    sizeTensionPullMult,
    fishMaxHealth,
    fishMaxStamina,
    fishLineTensionDepletionRate,
    rodReelStrength,
    rodDamagePower,
    rodLineTensionCapacity,
    targetZoneWidth,
    fishMoveSpeed,
    fishRunProbability,
    fishMovementUnpredictability: arch.unpredictability,
    dazeMinSec,
    dazeMaxSec,
    waitDurationSec,
  };
}

export function rollPondFishCatch(opts: {
  pondTier: PondTier;
  rodItemId: number;
  rodLevel?: number;
  mkRank?: RodMkRank;
  baitItemId?: number | null;
  inHotspot?: boolean;
  qualityScore: number; // 0..1
  isPerfect: boolean;
  hookedFishItemId?: number;
  hookedWeightGrams?: number;
  rng?: () => number;
}): {
  fish: PondFishSpec;
  weightGrams: number;
  sizeTier: PondFishSizeTier;
  anglerXp: number;
  bonusCatalyst: boolean;
} {
  const rng = opts.rng ?? Math.random;
  const q = Math.max(0, Math.min(1, opts.qualityScore));

  let fish: PondFishSpec | null = null;
  let weightGrams = 0;

  if (typeof opts.hookedFishItemId === 'number') {
    const candidate = getPondFishSpec(opts.hookedFishItemId);
    const tierOrder: Record<PondTier, number> = { shallow: 1, deep: 2, grotto: 3 };
    if (candidate && tierOrder[candidate.tier] <= tierOrder[opts.pondTier]) {
      fish = candidate;
      const rawW = typeof opts.hookedWeightGrams === 'number' ? opts.hookedWeightGrams : candidate.minWeightGrams;
      weightGrams = Math.round(Math.max(candidate.minWeightGrams, Math.min(candidate.maxWeightGrams, rawW)));
    }
  }

  if (!fish) {
    const hooked = rollPondHookedFish({
      pondTier: opts.pondTier,
      rodItemId: opts.rodItemId,
      rodLevel: opts.rodLevel,
      mkRank: opts.mkRank,
      baitItemId: opts.baitItemId,
      inHotspot: opts.inHotspot,
      rng,
    });
    fish = hooked.fish;
    weightGrams = hooked.weightGrams;
  }

  // Zero post-fight weight change: sizeTier matches the exact hooked weight
  const normalizedRatio = Math.max(
    0,
    Math.min(1, (weightGrams - fish.minWeightGrams) / Math.max(1, fish.maxWeightGrams - fish.minWeightGrams))
  );
  const sizeTier = classifyFishSizeTier(normalizedRatio);
  const xpMult = opts.isPerfect ? 1.5 : 1 + q * 0.25;
  const anglerXp = Math.round(fish.anglerXp * xpMult);
  const bonusCatalyst = opts.isPerfect && rng() < PERFECT_CATCH_CATALYST_CHANCE;

  return { fish, weightGrams, sizeTier, anglerXp, bonusCatalyst };
}

// ---------------------------------------------------------------------------
// ItemDefinition Entries merged into CATALOG
// ---------------------------------------------------------------------------

export const POND_CATALOG_ENTRIES: Readonly<Record<number, ItemDefinition>> = {
  [POND_ITEM_IDS.POND_WATER]: {
    id: POND_ITEM_IDS.POND_WATER,
    key: 'pond_water',
    name: 'Pond Water',
    description: 'Clear spring water for digging private ponds. Larger, deeper pools unlock rarer fish tiers.',
    category: 'fluid',
    rarity: 'common',
    stackLimit: 500,
    collision: 'none',
    breakable: true,
    hardness: 1,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    fluidKind: 'water',
    colorPrimary: '#0ea5e9',
    colorSecondary: '#0369a1',
    colorAccent: '#bae6fd',
  },
  [POND_ITEM_IDS.POND_ROD_BAMBOO]: {
    id: POND_ITEM_IDS.POND_ROD_BAMBOO,
    key: 'pond_rod_bamboo',
    name: 'Bamboo Pond Rod',
    description: 'Tier 1 fishing rod. Tap any Pond Water tile within 3 tiles to cast.',
    category: 'tool',
    rarity: 'common',
    stackLimit: 1,
    collision: 'none',
    breakable: false,
    hardness: 1,
    placeable: false,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    toolKind: 'rod',
    rodType: 1,
    undroppable: true,
    colorPrimary: '#d9a441',
    colorSecondary: '#7c5322',
    colorAccent: '#fef08a',
  },
  [POND_ITEM_IDS.POND_ROD_RIVERGLASS]: {
    id: POND_ITEM_IDS.POND_ROD_RIVERGLASS,
    key: 'pond_rod_riverglass',
    name: 'Riverglass Rod',
    description: 'Tier 2 fishing rod. Range 4 tiles, +12% catch-bar width, +10% trophy odds.',
    category: 'tool',
    rarity: 'rare',
    stackLimit: 1,
    collision: 'none',
    breakable: false,
    hardness: 1,
    placeable: false,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    toolKind: 'rod',
    rodType: 2,
    undroppable: true,
    colorPrimary: '#2dd4bf',
    colorSecondary: '#0f766e',
    colorAccent: '#ccfbf1',
  },
  [POND_ITEM_IDS.POND_ROD_PRISMATIC]: {
    id: POND_ITEM_IDS.POND_ROD_PRISMATIC,
    key: 'pond_rod_prismatic',
    name: 'Prismatic Rod',
    description: 'Tier 3 master rod. Range 5 tiles, +24% catch-bar width, +20% trophy odds.',
    category: 'tool',
    rarity: 'legendary',
    stackLimit: 1,
    collision: 'none',
    breakable: false,
    hardness: 1,
    placeable: false,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    toolKind: 'rod',
    rodType: 3,
    undroppable: true,
    colorPrimary: '#c084fc',
    colorSecondary: '#4c1d95',
    colorAccent: '#fde047',
  },
  [POND_ITEM_IDS.POND_WATERING_CAN]: {
    id: POND_ITEM_IDS.POND_WATERING_CAN,
    key: 'pond_watering_can',
    name: 'Pond Watering Can',
    description: 'Dip in Pond Water to fill (5 charges). Tap plowed soil to hydrate crops (-25% growth time).',
    category: 'tool',
    rarity: 'common',
    stackLimit: 1,
    collision: 'none',
    breakable: false,
    hardness: 1,
    placeable: false,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    toolKind: 'hoe',
    undroppable: true,
    colorPrimary: '#38bdf8',
    colorSecondary: '#075985',
    colorAccent: '#e0f2fe',
  },
  [POND_ITEM_IDS.BIO_CATALYST]: {
    id: POND_ITEM_IDS.BIO_CATALYST,
    key: 'bio_catalyst',
    name: 'Bio-Crystal',
    description: 'Crystalline essence refined from pond fish. Upgrades rods at the Fishing Station and overclocks active providers (-20% time).',
    category: 'consumable',
    rarity: 'uncommon',
    stackLimit: 500,
    collision: 'none',
    breakable: false,
    hardness: 1,
    placeable: false,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    colorPrimary: '#2dd4bf',
    colorSecondary: '#0f766e',
    colorAccent: '#fde047',
  },
  [POND_ITEM_IDS.BIO_INFUSER]: {
    id: POND_ITEM_IDS.BIO_INFUSER,
    key: 'bio_infuser',
    name: 'Bio-Infuser',
    description: 'Refines pond fish into Bio-Crystals and crafts the Fishing Station & Pond Decor.',
    category: 'interactive',
    rarity: 'uncommon',
    stackLimit: 20,
    collision: 'none',
    breakable: true,
    hardness: 2,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    colorPrimary: '#14b8a6',
    colorSecondary: '#134e4a',
    colorAccent: '#67e8f9',
  },
  [POND_ITEM_IDS.FISHING_STATION]: {
    id: POND_ITEM_IDS.FISHING_STATION,
    key: 'fishing_station',
    name: 'Fishing Station',
    description: 'Angler workbench for upgrading leveled Pond Rods from Mk I to Mk V Masterwork using Bio-Crystals & DigiBits.',
    category: 'interactive',
    rarity: 'rare',
    stackLimit: 20,
    collision: 'none',
    breakable: true,
    hardness: 2,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    colorPrimary: '#0ea5e9',
    colorSecondary: '#78350f',
    colorAccent: '#fde047',
  },
  [POND_ITEM_IDS.TACKLE_BOX]: {
    id: POND_ITEM_IDS.TACKLE_BOX,
    key: 'tackle_box',
    name: 'Tackle Box',
    description: 'Walk-through zero-power provider. Auto-cycles every 1–3h to drop 1–2 weighted Fishing Baits; punch when ready!',
    category: 'interactive',
    rarity: 'uncommon',
    stackLimit: 10,
    collision: 'none',
    breakable: true,
    hardness: 2,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    colorPrimary: '#ef4444',
    colorSecondary: '#7f1d1d',
    colorAccent: '#fde68a',
  },
  [POND_ITEM_IDS.AQUARIUM_TANK]: {
    id: POND_ITEM_IDS.AQUARIUM_TANK,
    key: 'aquarium_tank',
    name: 'Aquarium Tank',
    description: 'Decorative glass tank that showcases one caught pond fish swimming live inside.',
    category: 'interactive',
    rarity: 'rare',
    stackLimit: 20,
    collision: 'none',
    breakable: true,
    hardness: 2,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    colorPrimary: '#38bdf8',
    colorSecondary: '#1e3a5f',
    colorAccent: '#e0f2fe',
  },
  [POND_ITEM_IDS.POND_LILY_PAD]: {
    id: POND_ITEM_IDS.POND_LILY_PAD,
    key: 'pond_lily_pad',
    name: 'Glowing Lily Pad',
    description: 'Cosmetic lotus pad that can float above Pond Water or decorate your garden.',
    category: 'interactive',
    rarity: 'uncommon',
    stackLimit: 500,
    collision: 'none',
    breakable: true,
    hardness: 1,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    colorPrimary: '#22c55e',
    colorSecondary: '#14532d',
    colorAccent: '#f9a8d4',
  },
  [POND_ITEM_IDS.KOI_LANTERN]: {
    id: POND_ITEM_IDS.KOI_LANTERN,
    key: 'koi_lantern',
    name: 'Koi Paper Lantern',
    description: 'Warm glowing pondside lantern unlocked through the Pond Codex.',
    category: 'interactive',
    rarity: 'rare',
    stackLimit: 500,
    collision: 'none',
    breakable: true,
    hardness: 1,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    colorPrimary: '#fb923c',
    colorSecondary: '#9a3412',
    colorAccent: '#fef08a',
  },
  [POND_ITEM_IDS.POND_STEPPING_STONE]: {
    id: POND_ITEM_IDS.POND_STEPPING_STONE,
    key: 'pond_stepping_stone',
    name: 'Mossy Stepping Stone',
    description: 'Walk-through decorative garden stone for framing your ponds.',
    category: 'interactive',
    rarity: 'common',
    stackLimit: 500,
    collision: 'none',
    breakable: true,
    hardness: 1,
    placeable: true,
    tradeable: false,
    gemValue: 0,
    xpValue: 0,
    transparent: true,
    colorPrimary: '#94a3b8',
    colorSecondary: '#475569',
    colorAccent: '#4ade80',
  },
  // Baits
  ...Object.fromEntries(
    POND_BAIT_SPECS.map((bait, idx) => [
      bait.itemId,
      {
        id: bait.itemId,
        key: `pond_bait_${idx + 1}`,
        name: bait.name,
        description: bait.description,
        category: 'consumable',
        rarity:
          idx <= 1 ? 'common' : idx <= 2 ? 'uncommon' : idx <= 4 ? 'rare' : 'epic',
        stackLimit: 500,
        collision: 'none',
        breakable: false,
        hardness: 1,
        placeable: false,
        tradeable: false,
        gemValue: 0,
        xpValue: 0,
        baitIntendedDepth: 1,
        wearableSlot: 'bait' as const,
        colorPrimary: ['#d97706', '#22c55e', '#38bdf8', '#fb7185', '#f59e0b', '#c084fc'][idx],
        colorSecondary: ['#78350f', '#14532d', '#0369a1', '#9f1239', '#78350f', '#5b21b6'][idx],
        colorAccent: ['#fef3c7', '#bbf7d0', '#e0f2fe', '#ffe4e6', '#fde68a', '#fde047'][idx],
      } satisfies ItemDefinition,
    ])
  ),
  // Fish
  ...Object.fromEntries(
    POND_FISH_SPECS.map((fish) => [
      fish.itemId,
      {
        id: fish.itemId,
        key: fish.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        name: fish.name,
        description: fish.description,
        category: 'material',
        rarity:
          fish.tier === 'shallow' ? 'common' : fish.tier === 'deep' ? 'rare' : 'epic',
        stackLimit: 500,
        collision: 'none',
        breakable: false,
        hardness: 1,
        placeable: false,
        tradeable: false,
        gemValue: 0,
        xpValue: fish.anglerXp,
        colorPrimary: fish.primaryHex,
        colorSecondary: fish.secondaryHex,
        colorAccent: fish.accentHex,
      } satisfies ItemDefinition,
    ])
  ),
};
