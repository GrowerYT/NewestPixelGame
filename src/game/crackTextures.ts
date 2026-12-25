/**
 * Material-aware, deep-carved pixel fracture overlays for blocks being broken.
 *
 * - 6 crack families (stone, wood, glass, dirt, metal, foliage) chosen from the same
 *   material classification the sound engine uses (`getMaterialForItem`).
 * - 10 progressive stages authored on a native 30×30 grid and upscaled 2× (nearest
 *   neighbour) to the 60×60 tile texture size.
 * - Epicenters are authored in the upper-left quadrant; `computeCrackTransform` flips /
 *   rotates the overlay so the impact point faces the side the block was struck from.
 * - Optional alpha-silhouette masking keeps cracks and the hit-flash inside the
 *   opaque pixels of irregular sprites.
 *
 * Pure helpers (stage math, transforms, palettes, feature geometry) have no DOM
 * dependency so they can be unit tested in Node. Canvas work is lazy.
 */
import { BLOCKGROVE_ART_THEME as THEME } from './artTheme.ts';
import { getMaterialForItem, type SoundMaterial } from './audio.ts';

export type CrackMaterial = 'stone' | 'wood' | 'glass' | 'dirt' | 'metal' | 'foliage';

export const CRACK_MATERIALS: readonly CrackMaterial[] = [
  'stone',
  'wood',
  'glass',
  'dirt',
  'metal',
  'foliage',
];

export const CRACK_STAGE_COUNT = 10;
export const HIT_FLASH_DURATION_MS = 90;
/** Native authoring grid (matches CATALOG_TEX30_SIZE). */
export const CRACK_GRID_SIZE = 30;

const TILE_PX = THEME.tileTextureSize; // 60×60 = exact 2× of the 30×30 grid
const EPI_X = 11;
const EPI_Y = 11;

export interface CrackTransform {
  flipX: boolean;
  flipY: boolean;
  rotateQuarter: 0 | 1 | 2 | 3;
}

export const IDENTITY_CRACK_TRANSFORM: CrackTransform = Object.freeze({
  flipX: false,
  flipY: false,
  rotateQuarter: 0,
}) as CrackTransform;

export interface CrackMaterialPalette {
  /** Recessed fracture core */
  core: string;
  /** Widened fault trench on older segments */
  trench: string;
  /** Ambient-occlusion shadow halo (lower-right of the seam) */
  halo: string;
  /** Material-tinted inner wall / bruise vein colour */
  innerEdge: string;
  /** Crisp chipped-edge catch-light (upper-left lip) */
  specular: string;
  /** Deepest impact cavity / notch fill */
  cavity: string;
}

const PALETTES: Record<CrackMaterial, CrackMaterialPalette> = {
  stone: {
    core: 'rgba(10, 12, 18, 0.95)',
    trench: 'rgba(26, 30, 40, 0.82)',
    halo: 'rgba(8, 10, 16, 0.32)',
    innerEdge: 'rgba(92, 98, 112, 0.70)',
    specular: 'rgba(236, 240, 248, 0.55)',
    cavity: 'rgba(4, 5, 9, 0.97)',
  },
  wood: {
    core: 'rgba(30, 15, 6, 0.95)',
    trench: 'rgba(58, 32, 14, 0.82)',
    halo: 'rgba(20, 10, 4, 0.32)',
    innerEdge: 'rgba(152, 98, 52, 0.70)',
    specular: 'rgba(255, 226, 180, 0.50)',
    cavity: 'rgba(14, 7, 3, 0.97)',
  },
  glass: {
    core: 'rgba(14, 42, 62, 0.85)',
    trench: 'rgba(40, 92, 124, 0.60)',
    halo: 'rgba(10, 30, 50, 0.25)',
    innerEdge: 'rgba(120, 220, 255, 0.72)',
    specular: 'rgba(240, 252, 255, 0.88)',
    cavity: 'rgba(8, 24, 40, 0.90)',
  },
  dirt: {
    core: 'rgba(28, 17, 8, 0.95)',
    trench: 'rgba(50, 31, 16, 0.82)',
    halo: 'rgba(18, 10, 4, 0.30)',
    innerEdge: 'rgba(122, 86, 50, 0.70)',
    specular: 'rgba(222, 190, 150, 0.45)',
    cavity: 'rgba(12, 7, 3, 0.97)',
  },
  metal: {
    core: 'rgba(12, 16, 24, 0.95)',
    trench: 'rgba(42, 50, 64, 0.82)',
    halo: 'rgba(6, 8, 14, 0.30)',
    innerEdge: 'rgba(132, 146, 168, 0.72)',
    specular: 'rgba(248, 252, 255, 0.82)',
    cavity: 'rgba(6, 8, 12, 0.97)',
  },
  foliage: {
    core: 'rgba(10, 28, 12, 0.95)',
    trench: 'rgba(22, 52, 24, 0.82)',
    halo: 'rgba(6, 18, 8, 0.30)',
    innerEdge: 'rgba(28, 72, 30, 0.78)',
    specular: 'rgba(200, 255, 190, 0.45)',
    cavity: 'rgba(6, 16, 6, 0.97)',
  },
};

export function getCrackPalette(material: CrackMaterial): CrackMaterialPalette {
  return PALETTES[material] ?? PALETTES.stone;
}

export function mapSoundMaterialToCrackMaterial(mat: SoundMaterial): CrackMaterial {
  return mat === 'fluid' ? 'stone' : mat;
}

export function resolveCrackMaterial(itemId?: number): CrackMaterial {
  return mapSoundMaterialToCrackMaterial(getMaterialForItem(itemId));
}

/**
 * Maps damage progress to a 1..CRACK_STAGE_COUNT stage. Uses ceil so the very first
 * hit on a low-HP block already shows a clearly visible fracture (1/2 → 5, 1/3 → 4).
 */
export function computeCrackStage(hits: number, maxHits: number): number {
  if (!Number.isFinite(hits) || !Number.isFinite(maxHits) || hits <= 0 || maxHits <= 0) {
    return 1;
  }
  const ratio = Math.min(1, hits / maxHits);
  return Math.max(1, Math.min(CRACK_STAGE_COUNT, Math.ceil(ratio * CRACK_STAGE_COUNT)));
}

function hashTile(tx: number, ty: number): number {
  let h = Math.imul((tx | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= Math.imul((ty | 0) ^ 0xc2b2ae35, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 13;
  return h >>> 0;
}

/**
 * Locks an orientation for a damaged tile. The authored upper-left epicenter always
 * lands on the corner facing the player (tile offset dirX/dirY from the player → impact
 * comes from -dirX/-dirY). The tile hash picks between the identity and the transposed
 * (diagonal-mirrored) fracture so neighbouring blocks don't crack identically.
 */
export function computeCrackTransform(
  tx: number,
  ty: number,
  dirX: number,
  dirY: number
): CrackTransform {
  const transpose = (hashTile(tx, ty) & 1) === 1;
  const hitFromRight = dirX < 0;
  const hitFromBelow = dirY < 0;
  // Transpose == rotate 90° clockwise then mirror X.
  return {
    rotateQuarter: transpose ? 1 : 0,
    flipX: transpose !== hitFromRight,
    flipY: hitFromBelow,
  };
}

// ---------------------------------------------------------------------------
// Feature geometry (pure, deterministic)
// ---------------------------------------------------------------------------

export type CrackFeatureKind = 'core' | 'vein' | 'chip' | 'notch';

export interface CrackFeature {
  stage: number;
  kind: CrackFeatureKind;
  pixels: ReadonlyArray<readonly [number, number]>;
}

interface StagedPoint {
  x: number;
  y: number;
  stage: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inBounds = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < CRACK_GRID_SIZE && y < CRACK_GRID_SIZE;

function bresenham(x0: number, y0: number, x1: number, y1: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    out.push([x, y]);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return out;
}

class FeatureBuilder {
  private buckets = new Map<string, Array<[number, number]>>();

  add(kind: CrackFeatureKind, stage: number, x: number, y: number): boolean {
    const s = Math.round(stage);
    if (s < 1 || s > CRACK_STAGE_COUNT || !inBounds(x, y)) return false;
    const key = `${kind}:${s}`;
    let list = this.buckets.get(key);
    if (!list) {
      list = [];
      this.buckets.set(key, list);
    }
    list.push([x, y]);
    return true;
  }

  build(): CrackFeature[] {
    const out: CrackFeature[] = [];
    for (const [key, pixels] of this.buckets) {
      const [kind, stage] = key.split(':');
      out.push({ kind: kind as CrackFeatureKind, stage: Number(stage), pixels });
    }
    out.sort((a, b) => a.stage - b.stage);
    return out;
  }
}

interface BranchOpts {
  x: number;
  y: number;
  /** Degrees, screen space (0 = right, 90 = down) */
  angle: number;
  length: number;
  startStage: number;
  /** Pixels revealed per stage */
  growth: number;
  /** Max random heading change per step, degrees */
  jitter?: number;
  kind?: CrackFeatureKind;
  /** Stage from which the path is widened by a second pixel */
  widenFromStage?: number;
}

/** Grows a 1px fracture path that extends a few pixels every stage. */
function branch(b: FeatureBuilder, rng: () => number, o: BranchOpts): StagedPoint[] {
  const pts: StagedPoint[] = [];
  const kind = o.kind ?? 'core';
  let heading = (o.angle * Math.PI) / 180;
  const jitter = ((o.jitter ?? 0) * Math.PI) / 180;
  let fx = o.x;
  let fy = o.y;
  let px = Math.round(fx);
  let py = Math.round(fy);
  let idx = 0;
  for (let step = 0; step < o.length; step++) {
    heading += (rng() - 0.5) * 2 * jitter;
    fx += Math.cos(heading);
    fy += Math.sin(heading);
    const nx = Math.round(fx);
    const ny = Math.round(fy);
    const seg = bresenham(px, py, nx, ny).slice(1);
    for (const [x, y] of seg) {
      const stage = o.startStage + Math.floor(idx / Math.max(1, o.growth));
      if (stage > CRACK_STAGE_COUNT || !inBounds(x, y)) return pts;
      b.add(kind, stage, x, y);
      if (o.widenFromStage !== undefined) {
        b.add(kind, Math.max(stage, o.widenFromStage), x + 1, y);
      }
      pts.push({ x, y, stage });
      idx++;
    }
    px = nx;
    py = ny;
  }
  return pts;
}

/** Straight line revealed progressively (used for glass rays, metal seams, plate seams). */
function line(
  b: FeatureBuilder,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  startStage: number,
  growth: number,
  kind: CrackFeatureKind = 'core'
): StagedPoint[] {
  const pts: StagedPoint[] = [];
  bresenham(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)).forEach(
    ([x, y], i) => {
      const stage = startStage + Math.floor(i / Math.max(1, growth));
      if (b.add(kind, stage, x, y)) pts.push({ x, y, stage });
    }
  );
  return pts;
}

/** Chipped notches wherever a fracture path reaches the tile border (late stages). */
function edgeNotches(b: FeatureBuilder, pts: StagedPoint[], minStage: number) {
  const max = CRACK_GRID_SIZE - 1;
  for (const p of pts) {
    if (p.x !== 0 && p.y !== 0 && p.x !== max && p.y !== max) continue;
    const stage = Math.min(CRACK_STAGE_COUNT, Math.max(minStage, p.stage + 1));
    b.add('notch', stage, p.x, p.y);
    const ix = p.x === 0 ? 1 : p.x === max ? max - 1 : p.x;
    const iy = p.y === 0 ? 1 : p.y === max ? max - 1 : p.y;
    b.add('notch', stage, ix, iy);
  }
}

/** Guarantees visible progression: a few spall chips beside the existing fracture per stage. */
function stageChips(b: FeatureBuilder, rng: () => number, pts: StagedPoint[], perStage: number) {
  for (let s = 1; s <= CRACK_STAGE_COUNT; s++) {
    const pool = pts.filter((p) => p.stage <= s);
    let placed = 0;
    for (let tries = 0; tries < 40 && placed < perStage; tries++) {
      const base = pool.length
        ? pool[Math.floor(rng() * pool.length)]
        : { x: EPI_X, y: EPI_Y, stage: 1 };
      const x = base.x + Math.round((rng() - 0.5) * 5);
      const y = base.y + Math.round((rng() - 0.5) * 5);
      if (b.add('chip', s, x, y)) placed++;
    }
  }
}

function buildStone(): CrackFeature[] {
  const b = new FeatureBuilder();
  const rng = mulberry32(0x51701e);
  const all: StagedPoint[] = [];
  // Stage-1 impact star
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, -1], [1, 1]] as const) {
    b.add('core', 1, EPI_X + dx, EPI_Y + dy);
  }
  const mains = [
    { a: 12, s: 1 },
    { a: 98, s: 1 },
    { a: 48, s: 2 },
    { a: 205, s: 3 },
    { a: 290, s: 3 },
    { a: 150, s: 5 },
  ];
  for (const m of mains) {
    const pts = branch(b, rng, {
      x: EPI_X, y: EPI_Y, angle: m.a, length: 30, startStage: m.s, growth: 3, jitter: 24,
    });
    all.push(...pts);
    // Jagged forks splitting off the main fault
    for (const forkAt of [5, 11, 17]) {
      const p = pts[forkAt];
      if (!p) continue;
      const side = rng() > 0.5 ? 1 : -1;
      all.push(
        ...branch(b, rng, {
          x: p.x, y: p.y, angle: m.a + side * (35 + rng() * 20), length: 9,
          startStage: p.stage + 2, growth: 2, jitter: 28,
        })
      );
    }
  }
  // Chipped pits scattered in the face
  for (let s = 4; s <= CRACK_STAGE_COUNT; s += 2) {
    const x = 4 + Math.floor(rng() * 22);
    const y = 4 + Math.floor(rng() * 22);
    b.add('notch', s, x, y);
    b.add('notch', s, x + 1, y);
  }
  edgeNotches(b, all, 8);
  stageChips(b, rng, all, 2);
  return b.build();
}

function buildWood(): CrackFeature[] {
  const b = new FeatureBuilder();
  const rng = mulberry32(0x3009d);
  const all: StagedPoint[] = [];
  b.add('core', 1, EPI_X, EPI_Y);
  b.add('core', 1, EPI_X, EPI_Y + 1);
  // Main split running with the vertical grain
  const down = branch(b, rng, {
    x: EPI_X, y: EPI_Y, angle: 90, length: 20, startStage: 1, growth: 3, jitter: 7,
  });
  const up = branch(b, rng, {
    x: EPI_X, y: EPI_Y, angle: 270, length: 12, startStage: 1, growth: 2, jitter: 7,
  });
  all.push(...down, ...up);
  // Parallel grain splits opening further from the impact
  const splits = [
    { x: 6, y: 5, a: 90, s: 3 },
    { x: 17, y: 25, a: 270, s: 4 },
    { x: 23, y: 3, a: 91, s: 6 },
    { x: 3, y: 27, a: 269, s: 7 },
    { x: 27, y: 27, a: 270, s: 9 },
  ];
  for (const sp of splits) {
    all.push(
      ...branch(b, rng, {
        x: sp.x, y: sp.y, angle: sp.a, length: 26, startStage: sp.s, growth: 4, jitter: 6,
      })
    );
  }
  // Short splinters peeling sideways off the grain splits
  const grain = all.slice();
  for (let i = 3; i < grain.length; i += 5) {
    const p = grain[i];
    const dir = rng() > 0.5 ? 0 : 180;
    all.push(
      ...branch(b, rng, {
        x: p.x, y: p.y, angle: dir + (rng() - 0.5) * 50, length: 3,
        startStage: p.stage + 2, growth: 2, jitter: 10,
      })
    );
  }
  // Final cross-grain snap
  all.push(...branch(b, rng, {
    x: 0, y: 19, angle: 0, length: 32, startStage: 10, growth: 40, jitter: 9,
  }));
  edgeNotches(b, all, 7);
  stageChips(b, rng, all, 1);
  return b.build();
}

function buildGlass(): CrackFeature[] {
  const b = new FeatureBuilder();
  const rng = mulberry32(0x61a55);
  const all: StagedPoint[] = [];
  b.add('core', 1, EPI_X, EPI_Y);
  const rayStages = [1, 1, 1, 2, 2, 3, 3, 4, 5];
  const offset = 8;
  const angles = rayStages.map((_, k) => offset + k * 40 + (rng() - 0.5) * 10);
  angles.forEach((deg, k) => {
    const r = (deg * Math.PI) / 180;
    all.push(
      ...line(b, EPI_X, EPI_Y, EPI_X + Math.cos(r) * 34, EPI_Y + Math.sin(r) * 34,
        rayStages[k], 4)
    );
  });
  // Spiderweb rings linking neighbouring rays
  const rings = [
    { radius: 4, stage: 4 },
    { radius: 8, stage: 6 },
    { radius: 13, stage: 8 },
    { radius: 19, stage: 10 },
  ];
  for (const ring of rings) {
    for (let k = 0; k < angles.length; k++) {
      const a0 = (angles[k] * Math.PI) / 180;
      const a1 = (angles[(k + 1) % angles.length] * Math.PI) / 180;
      const wobble = ring.radius * (0.85 + rng() * 0.25);
      all.push(
        ...line(b,
          EPI_X + Math.cos(a0) * wobble, EPI_Y + Math.sin(a0) * wobble,
          EPI_X + Math.cos(a1) * ring.radius, EPI_Y + Math.sin(a1) * ring.radius,
          ring.stage, 99)
      );
    }
  }
  stageChips(b, rng, all, 2);
  return b.build();
}

function buildDirt(): CrackFeature[] {
  const b = new FeatureBuilder();
  const rng = mulberry32(0xd127);
  const all: StagedPoint[] = [];
  const neighbours = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1]] as const;
  let prev = { x: EPI_X, y: EPI_Y };
  for (let s = 1; s <= CRACK_STAGE_COUNT; s++) {
    const radius = 1 + s * 1.7;
    const clumps = 1 + Math.floor(s / 2);
    for (let c = 0; c < clumps; c++) {
      const ang = rng() * Math.PI * 2;
      const r = radius * (0.55 + rng() * 0.45);
      const cx = Math.round(EPI_X + Math.cos(ang) * r);
      const cy = Math.round(EPI_Y + Math.sin(ang) * r);
      if (b.add('core', s, cx, cy)) all.push({ x: cx, y: cy, stage: s });
      const size = 1 + Math.floor(rng() * 4);
      for (let n = 0; n < size; n++) {
        const [dx, dy] = neighbours[Math.floor(rng() * neighbours.length)];
        if (b.add('core', s, cx + dx, cy + dy)) all.push({ x: cx + dx, y: cy + dy, stage: s });
      }
      // Crumbly hairline joining clumps
      if (s >= 2 && rng() > 0.35) {
        all.push(...line(b, prev.x, prev.y, cx, cy, s, 99, 'vein'));
      }
      prev = { x: cx, y: cy };
    }
  }
  edgeNotches(b, all, 8);
  stageChips(b, rng, all, 3);
  return b.build();
}

function buildMetal(): CrackFeature[] {
  const b = new FeatureBuilder();
  const rng = mulberry32(0x3e7a1);
  const all: StagedPoint[] = [];
  // Dent crease chevron at the impact
  all.push(...line(b, EPI_X - 3, EPI_Y + 2, EPI_X, EPI_Y, 1, 99));
  all.push(...line(b, EPI_X, EPI_Y, EPI_X + 3, EPI_Y + 2, 1, 99));
  // Clean stress seams that kink at 45°
  const seams: Array<{ s: number; segs: Array<[number, number]> }> = [
    { s: 1, segs: [[0, 7], [45, 10], [0, 12]] },
    { s: 2, segs: [[90, 6], [135, 8], [90, 14]] },
    { s: 3, segs: [[225, 6], [270, 10]] },
    { s: 4, segs: [[315, 5], [0, 7], [315, 10]] },
    { s: 6, segs: [[180, 6], [135, 12]] },
  ];
  for (const seam of seams) {
    let x = EPI_X;
    let y = EPI_Y;
    let stage = seam.s;
    for (const [deg, len] of seam.segs) {
      const r = (deg * Math.PI) / 180;
      const nx = x + Math.round(Math.cos(r) * len);
      const ny = y + Math.round(Math.sin(r) * len);
      const pts = line(b, x, y, nx, ny, stage, 4);
      all.push(...pts);
      stage = (pts[pts.length - 1]?.stage ?? stage) + 1;
      x = nx;
      y = ny;
      if (stage > CRACK_STAGE_COUNT) break;
    }
  }
  // Plate seams buckling across the panel late
  all.push(...line(b, 0, 21, 29, 21, 7, 99));
  all.push(...line(b, 22, 0, 22, 29, 9, 99));
  edgeNotches(b, all, 8);
  stageChips(b, rng, all, 1);
  return b.build();
}

function buildFoliage(): CrackFeature[] {
  const b = new FeatureBuilder();
  const rng = mulberry32(0xf011a);
  const all: StagedPoint[] = [];
  b.add('core', 1, EPI_X, EPI_Y);
  // Ragged torn rips that widen as they open
  const rips = [
    { a: 28, s: 1 },
    { a: 118, s: 2 },
    { a: 250, s: 3 },
    { a: 338, s: 5 },
    { a: 175, s: 7 },
  ];
  for (const r of rips) {
    all.push(
      ...branch(b, rng, {
        x: EPI_X, y: EPI_Y, angle: r.a, length: 24, startStage: r.s, growth: 3,
        jitter: 40, widenFromStage: r.s + 3,
      })
    );
  }
  // Bruised veins spreading through the leaves
  const veins = [
    { a: 70, s: 2 },
    { a: 195, s: 4 },
    { a: 300, s: 6 },
    { a: 10, s: 8 },
  ];
  for (const v of veins) {
    branch(b, rng, {
      x: EPI_X, y: EPI_Y, angle: v.a, length: 18, startStage: v.s, growth: 3,
      jitter: 30, kind: 'vein',
    });
  }
  edgeNotches(b, all, 8);
  stageChips(b, rng, all, 2);
  return b.build();
}

const FEATURE_BUILDERS: Record<CrackMaterial, () => CrackFeature[]> = {
  stone: buildStone,
  wood: buildWood,
  glass: buildGlass,
  dirt: buildDirt,
  metal: buildMetal,
  foliage: buildFoliage,
};

const featureCache = new Map<CrackMaterial, CrackFeature[]>();

export function getCrackFeatures(material: CrackMaterial): readonly CrackFeature[] {
  let f = featureCache.get(material);
  if (!f) {
    f = (FEATURE_BUILDERS[material] ?? buildStone)();
    featureCache.set(material, f);
  }
  return f;
}

// ---------------------------------------------------------------------------
// Canvas rendering (lazy, browser only)
// ---------------------------------------------------------------------------

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function renderNativeStage(material: CrackMaterial, stage: number): HTMLCanvasElement {
  const pal = getCrackPalette(material);
  const [c, ctx] = makeCanvas(CRACK_GRID_SIZE, CRACK_GRID_SIZE);
  const visible = getCrackFeatures(material).filter((f) => f.stage <= stage);
  const coreKeys = new Set<string>();
  const cores: Array<{ x: number; y: number; age: number }> = [];
  for (const f of visible) {
    if (f.kind !== 'core') continue;
    for (const [x, y] of f.pixels) {
      coreKeys.add(`${x},${y}`);
      cores.push({ x, y, age: stage - f.stage });
    }
  }
  const isCore = (x: number, y: number) => coreKeys.has(`${x},${y}`);
  const px = (style: string, x: number, y: number) => {
    ctx.fillStyle = style;
    ctx.fillRect(x, y, 1, 1);
  };

  // 1. AO halo on the shadow side + specular catch-light on the chipped upper-left lip
  for (const p of cores) {
    if (!isCore(p.x + 1, p.y + 1)) px(pal.halo, p.x + 1, p.y + 1);
    if (!isCore(p.x - 1, p.y - 1)) px(pal.specular, p.x - 1, p.y - 1);
  }
  // 2. Bruise / hairline veins
  for (const f of visible) {
    if (f.kind !== 'vein') continue;
    for (const [x, y] of f.pixels) if (!isCore(x, y)) px(pal.innerEdge, x, y);
  }
  // 3. Material-tinted inner wall, deepening into a widened trench on older faults
  for (const p of cores) {
    if (isCore(p.x + 1, p.y)) continue;
    if (p.age >= 3) px(pal.trench, p.x + 1, p.y);
    else if (p.age >= 1) px(pal.innerEdge, p.x + 1, p.y);
  }
  // 4. Recessed fracture core
  for (const p of cores) px(pal.core, p.x, p.y);
  // 5. Epicenter impact cavity
  if (material === 'glass') {
    if (stage >= 3) px(pal.cavity, EPI_X, EPI_Y);
    if (stage >= 7) {
      px(pal.cavity, EPI_X + 1, EPI_Y);
      px(pal.cavity, EPI_X, EPI_Y + 1);
      px(pal.specular, EPI_X - 1, EPI_Y);
      px(pal.specular, EPI_X, EPI_Y - 1);
    }
  } else {
    ctx.fillStyle = pal.cavity;
    if (stage >= 3) ctx.fillRect(EPI_X, EPI_Y, 2, 2);
    if (stage >= 6) ctx.fillRect(EPI_X - 1, EPI_Y - 1, 3, 3);
    if (stage >= 9) {
      ctx.fillRect(EPI_X - 1, EPI_Y + 2, 2, 1);
      ctx.fillRect(EPI_X + 2, EPI_Y - 1, 1, 2);
      px(pal.specular, EPI_X - 2, EPI_Y - 2);
    }
    if (stage >= 6) px(pal.specular, EPI_X - 2, EPI_Y - 1);
  }
  // 6. Detached spall chips & chipped edge notches
  for (const f of visible) {
    if (f.kind !== 'chip' && f.kind !== 'notch') continue;
    const fill = f.kind === 'notch' ? pal.cavity : pal.core;
    for (const [x, y] of f.pixels) {
      px(fill, x, y);
      if (!isCore(x - 1, y - 1)) px(pal.specular, x - 1, y - 1);
    }
  }
  return c;
}

const baseCache = new Map<string, HTMLCanvasElement>();
const transformedCache = new Map<string, HTMLCanvasElement>();

function getBaseStage(material: CrackMaterial, stage: number): HTMLCanvasElement {
  const key = `${material}:${stage}`;
  let c = baseCache.get(key);
  if (!c) {
    const native = renderNativeStage(material, stage);
    const [scaled, sCtx] = makeCanvas(TILE_PX, TILE_PX);
    sCtx.drawImage(native, 0, 0, CRACK_GRID_SIZE, CRACK_GRID_SIZE, 0, 0, TILE_PX, TILE_PX);
    baseCache.set(key, scaled);
    c = scaled;
  }
  return c;
}

const clampStage = (stage: number) =>
  Math.max(1, Math.min(CRACK_STAGE_COUNT, Math.round(Number.isFinite(stage) ? stage : 1)));

/**
 * Returns the 60×60 crack overlay for a stage / material / locked orientation.
 * Backward compatible with the old `getCrackOverlay(stage)` call (stone, identity).
 */
export function getCrackOverlay(
  stage: number,
  material: CrackMaterial = 'stone',
  transform: CrackTransform = IDENTITY_CRACK_TRANSFORM
): HTMLCanvasElement {
  const s = clampStage(stage);
  const { rotateQuarter: q, flipX, flipY } = transform;
  if (q === 0 && !flipX && !flipY) return getBaseStage(material, s);
  const key = `${material}:${s}:${q}:${flipX ? 1 : 0}:${flipY ? 1 : 0}`;
  let c = transformedCache.get(key);
  if (!c) {
    const [out, ctx] = makeCanvas(TILE_PX, TILE_PX);
    ctx.translate(TILE_PX / 2, TILE_PX / 2);
    ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    ctx.rotate((q * Math.PI) / 2);
    ctx.drawImage(getBaseStage(material, s), -TILE_PX / 2, -TILE_PX / 2);
    transformedCache.set(key, out);
    c = out;
  }
  return c;
}

const MASKED_PER_SPRITE_LIMIT = 48;
const maskedCache = new WeakMap<CanvasImageSource, Map<string, HTMLCanvasElement>>();
const flashCache = new WeakMap<CanvasImageSource, HTMLCanvasElement>();

/**
 * Crack overlay clipped to the opaque pixels of `sprite` (drawn at tile size), so
 * fractures never float over transparent parts of trees, props or furniture.
 * Cached per sprite canvas identity, so texture overrides naturally get fresh masks.
 */
export function getMaskedCrackOverlay(
  sprite: HTMLCanvasElement,
  stage: number,
  material: CrackMaterial,
  transform: CrackTransform
): HTMLCanvasElement {
  const s = clampStage(stage);
  const key = `${material}:${s}:${transform.rotateQuarter}:${transform.flipX ? 1 : 0}:${transform.flipY ? 1 : 0}`;
  let perSprite = maskedCache.get(sprite);
  if (!perSprite) {
    perSprite = new Map();
    maskedCache.set(sprite, perSprite);
  }
  let c = perSprite.get(key);
  if (!c) {
    if (perSprite.size >= MASKED_PER_SPRITE_LIMIT) perSprite.clear();
    const [out, ctx] = makeCanvas(TILE_PX, TILE_PX);
    ctx.drawImage(getCrackOverlay(s, material, transform), 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(sprite, 0, 0, TILE_PX, TILE_PX);
    perSprite.set(key, out);
    c = out;
  }
  return c;
}

/** Warm-white flash silhouette of `sprite` for the brief on-hit flash. */
export function getMaskedHitFlashCanvas(sprite: HTMLCanvasElement): HTMLCanvasElement {
  let c = flashCache.get(sprite);
  if (!c) {
    const [out, ctx] = makeCanvas(TILE_PX, TILE_PX);
    ctx.fillStyle = 'rgba(255, 252, 240, 0.72)';
    ctx.fillRect(0, 0, TILE_PX, TILE_PX);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(sprite, 0, 0, TILE_PX, TILE_PX);
    flashCache.set(sprite, out);
    c = out;
  }
  return c;
}
