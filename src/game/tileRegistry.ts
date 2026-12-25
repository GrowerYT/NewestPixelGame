import { CATALOG, getItemDef, ITEM_IDS } from './catalog.ts';
import {
  getEntrancePortalAt,
  getPlantGrowthState,
  isDoorBlock,
  tileIndexIn,
} from './rules.ts';
import type { WorldState } from './worldGen.ts';
import { getProviderStatus } from './homeworld.ts';

export interface SmartContextAction {
  tx: number;
  ty: number;
  label: string;
  verb: string;
  tone: 'cyan' | 'emerald' | 'gold';
  actionKind: 'inspect' | 'door' | 'portal' | 'harvest' | 'wrench';
}

export interface InteractiveTileContext {
  world: WorldState;
  tx: number;
  ty: number;
  key: string;
  fgId: number;
  bgId: number;
  selectedItemId: number;
}

export interface InteractiveTileBehavior {
  id: string;
  matches: (ctx: InteractiveTileContext) => boolean;
  /** Whether clicking/wrenching this tile opens its inspect/interaction panel regardless of lock edits. */
  isSpecialBlock?: boolean;
  /** Whether joystick break-ray pass 1 should stop at this tile even when protected. */
  blocksBreakRay?: boolean;
  /** Whether tapping with hand/non-admin break tool prioritizes interaction over breaking. */
  smartInteractOnTap?: (ctx: InteractiveTileContext) => boolean;
  /** Whether a blocked break tap still opens inspect panel. */
  inspectOnBlockedBreak?: boolean;
  /** Smart context action badge when near this tile. */
  getSmartContext?: (ctx: InteractiveTileContext) => SmartContextAction | null;
}

export const INTERACTIVE_TILE_REGISTRY: readonly InteractiveTileBehavior[] = [
  {
    id: 'world_core',
    matches: (ctx) => ctx.fgId === ITEM_IDS.WORLD_CORE,
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: () => false,
    inspectOnBlockedBreak: false,
  },
  {
    id: 'atm_machine',
    matches: (ctx) => ctx.fgId === ITEM_IDS.ATM_MACHINE,
    isSpecialBlock: true,
    blocksBreakRay: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Gem ATM',
      verb: 'Use',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'scenic_modulator',
    matches: (ctx) => ctx.fgId === ITEM_IDS.SCENIC_MODULATOR,
    isSpecialBlock: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Scenic Modulator',
      verb: 'Shift',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'display_block',
    matches: (ctx) => ctx.fgId === ITEM_IDS.DISPLAY_BLOCK,
    isSpecialBlock: true,
    smartInteractOnTap: ({ world, key }) => Boolean(world.displayBlocks?.[key]?.item),
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Display Block',
      verb: 'Inspect',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'vaultbox',
    matches: (ctx) => ctx.fgId === ITEM_IDS.VAULTBOX || ctx.bgId === ITEM_IDS.VAULTBOX,
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: ({ fgId, bgId }) =>
      fgId === ITEM_IDS.AIR && bgId === ITEM_IDS.VAULTBOX,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'WorldCore Vaultbox',
      verb: 'Open',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'mannequin',
    matches: (ctx) => ctx.fgId === ITEM_IDS.MANNEQUIN || ctx.bgId === ITEM_IDS.MANNEQUIN,
    isSpecialBlock: true,
    smartInteractOnTap: ({ world, key }) =>
      Object.values(world.mannequinBlocks?.[key]?.slots ?? {}).some((s) =>
        Boolean(s && s.qty > 0)
      ),
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Mannequin',
      verb: 'Dress',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'matteragen_engine',
    matches: (ctx) =>
      ctx.fgId >= ITEM_IDS.MATTERAGEN_BOTANICAL && ctx.fgId <= ITEM_IDS.MATTERAGEN_COSMIC,
    isSpecialBlock: true,
    blocksBreakRay: true,
    getSmartContext: ({ world, key, fgId, tx, ty }) => {
      const eng = world.matteragenEngines?.[key];
      const status = getProviderStatus(eng);
      return {
        tx,
        ty,
        label: getItemDef(fgId)?.name ?? 'Matteragen',
        verb: status === 'ready' ? 'Collect' : 'Manage',
        tone: status === 'ready' ? 'emerald' : 'cyan',
        actionKind: status === 'ready' ? 'harvest' : 'inspect',
      };
    },
  },
  {
    id: 'tackle_box',
    matches: (ctx) => ctx.fgId === ITEM_IDS.TACKLE_BOX,
    isSpecialBlock: false,
    blocksBreakRay: false,
    inspectOnBlockedBreak: false,
    smartInteractOnTap: () => false,
    getSmartContext: ({ world, key, tx, ty }) => {
      const tb = world.tackleBoxes?.[key];
      const status = getProviderStatus(tb);
      if (status !== 'ready') return null;
      return {
        tx,
        ty,
        label: 'Tackle Box',
        verb: 'Harvest',
        tone: 'emerald',
        actionKind: 'harvest',
      };
    },
  },
  {
    id: 'bio_infuser',
    matches: (ctx) => ctx.fgId === ITEM_IDS.BIO_INFUSER,
    isSpecialBlock: true,
    blocksBreakRay: true,
    inspectOnBlockedBreak: true,
    smartInteractOnTap: () => true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Bio-Infuser',
      verb: 'Infuse',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'fishing_station',
    matches: (ctx) => ctx.fgId === ITEM_IDS.FISHING_STATION,
    isSpecialBlock: true,
    blocksBreakRay: true,
    inspectOnBlockedBreak: true,
    smartInteractOnTap: () => true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Fishing Station',
      verb: 'Upgrade',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'aquarium_tank',
    matches: (ctx) => ctx.fgId === ITEM_IDS.AQUARIUM_TANK,
    isSpecialBlock: true,
    blocksBreakRay: true,
    inspectOnBlockedBreak: true,
    smartInteractOnTap: () => true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Aquarium Tank',
      verb: 'Examine',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
] as const;

export function buildTileRegistryContext(
  world: WorldState,
  tx: number,
  ty: number,
  selectedItemId: number = ITEM_IDS.FIST
): InteractiveTileContext {
  const idx = tileIndexIn(world, tx, ty);
  return {
    world,
    tx,
    ty,
    key: `${tx},${ty}`,
    fgId: world.fg[idx] ?? ITEM_IDS.AIR,
    bgId: world.bg[idx] ?? ITEM_IDS.AIR,
    selectedItemId,
  };
}

export function isRegistrySpecialBlock(ctx: InteractiveTileContext): boolean {
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) => entry.isSpecialBlock && entry.matches(ctx)
  );
}

export function blocksJoystickBreakRay(ctx: InteractiveTileContext): boolean {
  if (
    CATALOG[ctx.fgId]?.collision === 'solid' ||
    Boolean(CATALOG[ctx.fgId]?.key.includes('sign')) ||
    ctx.fgId === ITEM_IDS.SEED_POT
  ) {
    return true;
  }
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) => entry.blocksBreakRay && entry.matches(ctx)
  );
}

export function shouldSmartInteractOnTap(ctx: InteractiveTileContext): boolean {
  const hasDoor = isDoorBlock(ctx.fgId) || isDoorBlock(ctx.bgId);
  if (
    Boolean(getEntrancePortalAt(ctx.world, ctx.tx, ctx.ty)) &&
    ctx.world.name !== 'NEXUS' &&
    ctx.selectedItemId === ITEM_IDS.FIST
  ) {
    return true;
  }
  if (
    hasDoor &&
    (ctx.world.name === 'NEXUS' ||
      (Boolean(ctx.world.doorLinks?.[ctx.key]) && ctx.selectedItemId === ITEM_IDS.FIST))
  ) {
    return true;
  }
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) =>
      Boolean(entry.smartInteractOnTap) &&
      entry.matches(ctx) &&
      Boolean(entry.smartInteractOnTap?.(ctx))
  );
}

export function shouldInspectOnBlockedBreak(ctx: InteractiveTileContext): boolean {
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) => entry.inspectOnBlockedBreak && entry.matches(ctx)
  );
}

export function detectRegistrySmartContext(
  ctx: InteractiveTileContext,
  nowMs = Date.now()
): SmartContextAction | null {
  const plant = ctx.world.plants[ctx.key];
  if (plant && getPlantGrowthState(plant, nowMs).stage === 'mature') {
    const seedName = getItemDef(plant.seedId)?.name?.replace(/\s*Seed$/i, '') ?? 'Crop';
    return {
      tx: ctx.tx,
      ty: ctx.ty,
      label: seedName,
      verb: 'Harvest',
      tone: 'emerald',
      actionKind: 'harvest',
    };
  }

  const portal = getEntrancePortalAt(ctx.world, ctx.tx, ctx.ty);
  if (portal && ctx.world.name !== 'NEXUS') {
    return {
      tx: portal.anchorX,
      ty: portal.topY + 1,
      label: 'Entrance Portal',
      verb: 'Leave World',
      tone: 'cyan',
      actionKind: 'portal',
    };
  }

  if (isDoorBlock(ctx.fgId) || isDoorBlock(ctx.bgId)) {
    const link = ctx.world.doorLinks?.[ctx.key];
    if (link) {
      return {
        tx: ctx.tx,
        ty: ctx.ty,
        label: link.label || 'Linked Door',
        verb: 'Warp',
        tone: 'cyan',
        actionKind: 'door',
      };
    }
  }

  for (const entry of INTERACTIVE_TILE_REGISTRY) {
    if (entry.getSmartContext && entry.matches(ctx)) {
      const action = entry.getSmartContext(ctx);
      if (action) return action;
    }
  }

  return null;
}
