import { CATALOG, ITEM_IDS } from './catalog.ts';

export const SCAVENGER_WORLD_HEIGHT = 30;
export const SCAVENGER_MIN_GROUND_HEIGHT = 10;
export const SCAVENGER_MAX_GROUND_HEIGHT = 17;
export const SCAVENGER_BUFFER_MARGIN = 24;
export const SCAVENGER_GATEWAY_TTL_MS = 60_000;
export const SCAVENGER_SESSION_TTL_MS = 120_000;
export const SCAVENGER_WRONG_TOOL_MULTIPLIER = 4.5;

const BEDROCK_Y = SCAVENGER_WORLD_HEIGHT - 1;
const TREE_ELIGIBLE_CHANCE = 0.06;
const TREE_MIN_SPACING = 5;
const TREE_MAX_CROWN_RADIUS = 2;

const SALT_TERRAIN_LOW = 0x1b873593;
const SALT_TERRAIN_MID = 0x85ebca6b;
const SALT_TERRAIN_DETAIL = 0xc2b2ae35;
const SALT_SURFACE = 0x27d4eb2f;
const SALT_OUTCROP = 0x165667b1;
const SALT_COAL_VEIN = 0x9e3779b1;
const SALT_DIRT_POCKET = 0x7f4a7c15;
const SALT_TREE_ELIGIBLE = 0x517cc1b7;
const SALT_TREE_PRIORITY = 0x2545f491;
const SALT_TREE_HEIGHT = 0x94d049bb;
const SALT_TREE_CROWN = 0xbf58476d;

export interface ScavengerColumn {
  fg: Uint16Array;
  bg: Uint16Array;
}

export interface ScavengerGateway {
  sessionId: string;
  seed: number;
  tileX: number;
  tileY: number;
  createdAt: number;
  gatewayExpiresAt: number;
  sessionExpiresAt: number | null;
  originX: number;
  originY: number;
}

export interface ScavengerWorld {
  seed: number;
  columns: Map<number, ScavengerColumn>;
}

interface TreeSpec {
  trunkHeight: number;
  crownRadius: number;
}

/** Deterministic 32-bit integer hash for (seed, a, b, salt). */
function hash4(seed: number, a: number, b: number, salt: number): number {
  let h = (seed | 0) ^ (salt | 0);
  h = Math.imul(h ^ (a | 0), 0x27d4eb2d);
  h = (h ^ (h >>> 15)) | 0;
  h = Math.imul(h ^ (b | 0), 0x85ebca6b);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 0xc2b2ae35);
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

/** Deterministic float in [0, 1). */
function hashUnit(seed: number, a: number, b: number, salt: number): number {
  return hash4(seed, a, b, salt) / 0x1_0000_0000;
}

/** Smooth 1D value noise over arbitrary signed integer coordinates. */
function valueNoise1D(seed: number, x: number, period: number, salt: number): number {
  const scaled = x / period;
  const x0 = Math.floor(scaled);
  const t = scaled - x0;
  // Smoothstep interpolation
  const s = t * t * (3 - 2 * t);
  const v0 = hashUnit(seed, x0, 0, salt);
  const v1 = hashUnit(seed, x0 + 1, 0, salt);
  return v0 + (v1 - v0) * s;
}

function computeGroundY(seed: number, x: number): number {
  const ix = Math.trunc(x);
  const nLow = valueNoise1D(seed, ix, 24, SALT_TERRAIN_LOW);
  const nMid = valueNoise1D(seed, ix, 9, SALT_TERRAIN_MID);
  const nDetail = valueNoise1D(seed, ix, 4, SALT_TERRAIN_DETAIL);
  const combined = nLow * 0.55 + nMid * 0.3 + nDetail * 0.15;

  const span = SCAVENGER_MAX_GROUND_HEIGHT - SCAVENGER_MIN_GROUND_HEIGHT;
  const rawHeight = SCAVENGER_MIN_GROUND_HEIGHT + Math.round(combined * span);
  const clampedHeight = Math.max(
    SCAVENGER_MIN_GROUND_HEIGHT,
    Math.min(SCAVENGER_MAX_GROUND_HEIGHT, rawHeight),
  );
  return BEDROCK_Y - clampedHeight;
}

function isTreeCandidate(seed: number, x: number): boolean {
  return hashUnit(seed, x, 0, SALT_TREE_ELIGIBLE) < TREE_ELIGIBLE_CHANCE;
}

function getTreeSpecAt(seed: number, x: number): TreeSpec | null {
  const ix = Math.trunc(x);
  if (!isTreeCandidate(seed, ix)) return null;

  const myPriority = hash4(seed, ix, 0, SALT_TREE_PRIORITY);
  for (let offset = 1; offset < TREE_MIN_SPACING; offset += 1) {
    for (const neighbor of [ix - offset, ix + offset]) {
      if (!isTreeCandidate(seed, neighbor)) continue;
      const neighborPriority = hash4(seed, neighbor, 0, SALT_TREE_PRIORITY);
      if (neighborPriority > myPriority || (neighborPriority === myPriority && neighbor < ix)) {
        return null;
      }
    }
  }

  const trunkHeight = 3 + (hash4(seed, ix, 0, SALT_TREE_HEIGHT) % 3); // 3..5 tiles
  const crownRadius = 1 + (hash4(seed, ix, 0, SALT_TREE_CROWN) % 2); // 1..2 tiles
  return { trunkHeight, crownRadius };
}

function generateColumn(seed: number, x: number): ScavengerColumn {
  const fg = new Uint16Array(SCAVENGER_WORLD_HEIGHT);
  const bg = new Uint16Array(SCAVENGER_WORLD_HEIGHT);
  const groundY = computeGroundY(seed, x);
  const localTree = getTreeSpecAt(seed, x);

  // Fill strata from surface down to bedrock.
  for (let y = groundY; y < SCAVENGER_WORLD_HEIGHT; y += 1) {
    if (y === BEDROCK_Y) {
      fg[y] = ITEM_IDS.BEDROCK;
      bg[y] = ITEM_IDS.GP_ROCK_BACKGROUND;
      continue;
    }

    const depth = y - groundY;
    bg[y] = depth <= 3 ? ITEM_IDS.GP_CAVE_BACKGROUND : ITEM_IDS.GP_ROCK_BACKGROUND;

    if (depth === 0) {
      const surfaceRoll = hashUnit(seed, x, y, SALT_SURFACE);
      fg[y] = localTree !== null || surfaceRoll < 0.85 ? ITEM_IDS.GP_GRASS : ITEM_IDS.GP_DIRT;
    } else if (depth <= 3) {
      const rockOutcrop = depth >= 2 && hashUnit(seed, x, y, SALT_OUTCROP) < 0.22;
      fg[y] = rockOutcrop ? ITEM_IDS.GP_ROCK : ITEM_IDS.GP_DIRT;
    } else {
      const coalRoll = hashUnit(seed, x, y, SALT_COAL_VEIN);
      const dirtPocketRoll = hashUnit(seed, x, y, SALT_DIRT_POCKET);
      if (coalRoll < 0.09) {
        fg[y] = ITEM_IDS.COAL_ORE;
      } else if (depth <= 6 && dirtPocketRoll < 0.12) {
        fg[y] = ITEM_IDS.GP_DIRT;
      } else {
        fg[y] = ITEM_IDS.GP_ROCK;
      }
    }
  }

  // Place local tree trunk directly on groundY and upward, clipped to y >= 0.
  if (localTree !== null) {
    const trunkTopY = Math.max(0, groundY - localTree.trunkHeight);
    for (let y = groundY - 1; y >= trunkTopY; y -= 1) {
      fg[y] = ITEM_IDS.RAW_TREE;
    }
  }

  // Place foliage crowns purely from neighboring tree specs (order-independent),
  // clipped strictly to y >= 0 and only filling AIR so trunks/ground remain intact.
  for (let tx = x - TREE_MAX_CROWN_RADIUS; tx <= x + TREE_MAX_CROWN_RADIUS; tx += 1) {
    const tree = getTreeSpecAt(seed, tx);
    if (tree === null) continue;
    const dx = Math.abs(x - tx);
    if (dx > tree.crownRadius) continue;

    const treeGroundY = computeGroundY(seed, tx);
    const trunkTopY = treeGroundY - tree.trunkHeight;

    let minCrownY: number;
    let maxCrownY: number;
    if (dx === 0) {
      minCrownY = trunkTopY - 2;
      maxCrownY = trunkTopY - 1;
    } else if (dx === 1) {
      minCrownY = trunkTopY - 1;
      maxCrownY = trunkTopY + 1;
    } else {
      minCrownY = trunkTopY;
      maxCrownY = trunkTopY;
    }

    const startY = Math.max(0, minCrownY);
    const endY = Math.min(treeGroundY - 1, maxCrownY);
    for (let y = startY; y <= endY; y += 1) {
      if (fg[y] === ITEM_IDS.AIR) {
        fg[y] = ITEM_IDS.FOLIAGE;
      }
    }
  }

  return { fg, bg };
}

export function createScavengerWorld(seed: number): ScavengerWorld {
  return {
    seed: seed | 0,
    columns: new Map<number, ScavengerColumn>(),
  };
}

export function ensureColumns(world: ScavengerWorld, minX: number, maxX: number): void {
  const start = Math.floor(Math.min(minX, maxX));
  const end = Math.ceil(Math.max(minX, maxX));
  for (let x = start; x <= end; x += 1) {
    if (!world.columns.has(x)) {
      world.columns.set(x, generateColumn(world.seed, x));
    }
  }
}

export function getScavengerGroundY(world: ScavengerWorld, x: number): number {
  return computeGroundY(world.seed, x);
}

export function getScavengerTile(
  world: ScavengerWorld,
  x: number,
  y: number,
): { fg: number; bg: number } {
  const iy = Math.trunc(y);
  if (iy < 0 || iy >= SCAVENGER_WORLD_HEIGHT) {
    return { fg: ITEM_IDS.AIR, bg: ITEM_IDS.AIR };
  }
  const ix = Math.trunc(x);
  ensureColumns(world, ix, ix);
  const col = world.columns.get(ix);
  if (!col) {
    return { fg: ITEM_IDS.AIR, bg: ITEM_IDS.AIR };
  }
  return { fg: col.fg[iy], bg: col.bg[iy] };
}

export function setScavengerTile(
  world: ScavengerWorld,
  x: number,
  y: number,
  fg: number,
  bg?: number,
): void {
  const iy = Math.trunc(y);
  if (iy < 0 || iy >= SCAVENGER_WORLD_HEIGHT) {
    return;
  }
  const ix = Math.trunc(x);
  ensureColumns(world, ix, ix);
  const col = world.columns.get(ix);
  if (!col) {
    return;
  }
  col.fg[iy] = fg;
  if (bg !== undefined) {
    col.bg[iy] = bg;
  }
}

export function getScavengerMiningMultiplier(tileId: number, toolItemId: number): number {
  const toolKind = CATALOG[toolItemId]?.toolKind;
  if (tileId === ITEM_IDS.RAW_TREE || tileId === ITEM_IDS.FOLIAGE) {
    return toolKind === 'axe' ? 1 : SCAVENGER_WRONG_TOOL_MULTIPLIER;
  }
  if (tileId === ITEM_IDS.GP_ROCK || tileId === ITEM_IDS.COAL_ORE) {
    return toolKind === 'pickaxe' ? 1 : SCAVENGER_WRONG_TOOL_MULTIPLIER;
  }
  return 1;
}

export function rollScavengerDrop(
  tileId: number,
  rng: () => number = Math.random,
): { itemId: number; qty: number } | null {
  let dropItemId: number | null = null;
  if (tileId === ITEM_IDS.GP_ROCK) {
    dropItemId = ITEM_IDS.STONE_PEBBLE;
  } else if (tileId === ITEM_IDS.RAW_TREE) {
    dropItemId = ITEM_IDS.TREE_LOGS;
  } else if (tileId === ITEM_IDS.COAL_ORE) {
    dropItemId = ITEM_IDS.COAL;
  }

  if (dropItemId === null) {
    return null;
  }

  return rng() < 0.5 ? { itemId: dropItemId, qty: 1 } : null;
}

export function isGatewayActive(gateway: ScavengerGateway, now: number): boolean {
  return now < gateway.gatewayExpiresAt;
}

export function isSessionActive(gateway: ScavengerGateway, now: number): boolean {
  if (gateway.sessionExpiresAt === null) {
    return true;
  }
  return now < gateway.sessionExpiresAt;
}
