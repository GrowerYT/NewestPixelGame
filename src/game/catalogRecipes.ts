import { ITEM_IDS, type BiomeBranch } from './catalogIds.ts';

export const GROWPIXEL_COLLECTION_IDS = {
  blocks: [
    ITEM_IDS.GP_DIRT, ITEM_IDS.GP_ROCK, ITEM_IDS.GP_LAVA, ITEM_IDS.GP_CAVE_BACKGROUND,
    ITEM_IDS.GP_SAND, ITEM_IDS.GP_DOOR, ITEM_IDS.GP_GLASS_PANE, ITEM_IDS.GP_GRASS,
    ITEM_IDS.GP_LAVA_ROCK, ITEM_IDS.GP_SIGN, ITEM_IDS.GP_WOOD_BLOCK, ITEM_IDS.GP_BRICKS,
    ITEM_IDS.GP_CRAPPY_SIGN, ITEM_IDS.GP_DAISY, ITEM_IDS.GP_MUSHROOM, ITEM_IDS.GP_ROSE,
    ITEM_IDS.GP_WHEAT, ITEM_IDS.GP_WOODEN_PLATFORM, ITEM_IDS.GP_BLACK_BLOCK, ITEM_IDS.GP_BROWN_BLOCK,
    ITEM_IDS.GP_GREY_BLOCK, ITEM_IDS.GP_RED_BLOCK, ITEM_IDS.GP_AQUA_BLOCK, ITEM_IDS.GP_GREEN_BLOCK,
    ITEM_IDS.GP_WHITE_BLOCK, ITEM_IDS.GP_WINDOW, ITEM_IDS.GP_YELLOW_BLOCK, ITEM_IDS.GP_GLASS_BLOCK,
    ITEM_IDS.GP_TOILET, ITEM_IDS.GP_RED_BRICKS, ITEM_IDS.GP_DEATH_SPIKES, ITEM_IDS.GP_DUNGEON_DOOR,
    ITEM_IDS.GP_BUSH, ITEM_IDS.GP_HEDGE, ITEM_IDS.GP_ORANGE_BLOCK, ITEM_IDS.GP_BLUE_BLOCK,
    ITEM_IDS.GP_POPPY, ITEM_IDS.GP_WOODEN_BACKGROUND, ITEM_IDS.GP_ROCK_BACKGROUND, ITEM_IDS.GP_POINTY_SIGN,
    ITEM_IDS.GP_DANGER_SIGN, ITEM_IDS.GP_BLUEBERRY,
  ],
  seeds: [] as readonly number[],
} as const;

export interface SpliceRecipe {
  seedA: number;
  seedB: number;
  resultSeedId: number;
  branch?: BiomeBranch;
}

export const SPLICE_RECIPES: SpliceRecipe[] = [];

export type FurnaceCategory = 'smelting' | 'gear' | 'culinary';

export interface FurnaceRecipe {
  id: string;
  category: FurnaceCategory;
  name: string;
  description: string;
  inputs: { itemId: number; qty: number }[];
  fuelQty: number;
  outputItemId: number;
  outputQty: number;
  durationMs: number;
}

export interface OreCrusherRecipe {
  id: string;
  name: string;
  inputItemId: number;
  inputQty: number;
  outputItemId: number;
  outputQty: number;
  durationMs: number;
}

// Ore Crusher & Furnace smelting systems stripped in solo sandbox remix
export const ORE_CRUSHER_RECIPES: OreCrusherRecipe[] = [];
export const FURNACE_RECIPES: FurnaceRecipe[] = [];

export type CraftingRecipeCategory = 'processed_materials' | 'tool_parts' | 'tools';

export interface CraftingStationRecipe {
  id: string;
  category: CraftingRecipeCategory;
  name: string;
  inputs: { itemId: number; qty: number }[];
  outputItemId: number;
  outputQty: number;
}

const CRAFTING_CATEGORY_ORDER: readonly { category: CraftingRecipeCategory; label: string }[] = [
  { category: 'processed_materials', label: 'Processed Materials' },
  { category: 'tool_parts', label: 'Tool Parts' },
  { category: 'tools', label: 'Tools' },
];

export const CRAFTING_STATION_RECIPES: readonly CraftingStationRecipe[] = [
  {
    id: 'processed_wood',
    category: 'processed_materials',
    name: 'Processed Wood',
    inputs: [{ itemId: ITEM_IDS.TREE_LOGS, qty: 1 }],
    outputItemId: ITEM_IDS.PROCESSED_WOOD,
    outputQty: 1,
  },
  {
    id: 'wooden_sticks',
    category: 'processed_materials',
    name: 'Wooden Sticks',
    inputs: [{ itemId: ITEM_IDS.PROCESSED_WOOD, qty: 1 }],
    outputItemId: ITEM_IDS.WOODEN_STICKS,
    outputQty: 3,
  },
  {
    id: 'sharp_stone',
    category: 'processed_materials',
    name: 'Sharp Stone',
    inputs: [{ itemId: ITEM_IDS.STONE_PEBBLE, qty: 4 }],
    outputItemId: ITEM_IDS.SHARP_STONE,
    outputQty: 1,
  },
  {
    id: 'crappy_axhead',
    category: 'tool_parts',
    name: 'Crappy Axhead',
    inputs: [{ itemId: ITEM_IDS.SHARP_STONE, qty: 3 }],
    outputItemId: ITEM_IDS.CRAPPY_AXHEAD,
    outputQty: 1,
  },
  {
    id: 'crappy_pickhead',
    category: 'tool_parts',
    name: 'Crappy Pickhead',
    inputs: [{ itemId: ITEM_IDS.SHARP_STONE, qty: 4 }],
    outputItemId: ITEM_IDS.CRAPPY_PICKHEAD,
    outputQty: 1,
  },
  {
    id: 'wooden_tool_handle',
    category: 'tool_parts',
    name: 'Wooden Tool Handle',
    inputs: [{ itemId: ITEM_IDS.WOODEN_STICKS, qty: 2 }],
    outputItemId: ITEM_IDS.WOODEN_TOOL_HANDLE,
    outputQty: 1,
  },
  {
    id: 'crappy_pickaxe',
    category: 'tools',
    name: 'Crappy Pickaxe',
    inputs: [
      { itemId: ITEM_IDS.CRAPPY_PICKHEAD, qty: 1 },
      { itemId: ITEM_IDS.WOODEN_TOOL_HANDLE, qty: 1 },
    ],
    outputItemId: ITEM_IDS.CRAPPY_PICKAXE,
    outputQty: 1,
  },
  {
    id: 'crappy_axe',
    category: 'tools',
    name: 'Crappy Axe',
    inputs: [
      { itemId: ITEM_IDS.CRAPPY_AXHEAD, qty: 1 },
      { itemId: ITEM_IDS.WOODEN_TOOL_HANDLE, qty: 1 },
    ],
    outputItemId: ITEM_IDS.CRAPPY_AXE,
    outputQty: 1,
  },
];

export function getSortedCraftingRecipes(): {
  category: CraftingRecipeCategory;
  label: string;
  recipes: CraftingStationRecipe[];
}[] {
  return CRAFTING_CATEGORY_ORDER.map(({ category, label }) => ({
    category,
    label,
    recipes: CRAFTING_STATION_RECIPES.filter((recipe) => recipe.category === category),
  }));
}

export const RETIRED_ITEM_IDS: ReadonlySet<number> = new Set<number>([
  101, // WORLD_LOCK
  102, // SMALL_LOCK
  103, // VENDING_MACHINE
  120, // STONE_FURNACE
  121, // BFG_COLLECTOR
  122, // EXCHANGE_TERMINAL
  123, // MINING_SCROLL
  124, // ORE_CRUSHER
  130, 131, 132, 134, 141, 142, 143, // Pickaxes
  135, 136, 137, 138, 139, 140, // Fishing rods
  150, 151, 152, // Share locks
  154, // LANDLORD_NPC
  156, // GREENS_VENDOR_NPC
  158, // PIXOBYTE_DIGICHANGE
  159, // RIFT_TERMINAL_NPC
  // Fuel, fragments, ingots (200..218)
  ...Array.from({ length: 19 }, (_, i) => 200 + i),
  // Legacy fish/bait/buffs (220..224, 230..232)
  220, 221, 222, 223, 224, 230, 231, 232,
  // Fishing baits & lures (240..251)
  ...Array.from({ length: 12 }, (_, i) => 240 + i),
  // Fish species (260..286)
  ...Array.from({ length: 27 }, (_, i) => 260 + i),
  566, // GUESTBOOK
  567, // FISH_ARCHIVE
  // Cave blocks, rift stone, ore chunks, rift keys, raw ores
  740, 741, 742, 746, 747, 748,
  772,
  789,
  790, 791, 792, 793, 794, 795, 796, 797, 798,
  810, 811, 812, 813, 814,
  830, 831, 832, 833, 834, 835, 836, 837, 838, 839, 840, 841, 842, 843,
  // Retired legacy Farmablocks (900..939) & legacy Seeds (950..989)
  ...Array.from({ length: 40 }, (_, i) => 900 + i),
  ...Array.from({ length: 40 }, (_, i) => 950 + i),
]);
