/**
 * Pixel-True 2.5D Multi-Frame Wing Graphics, Physics-Coupled Animation Engine,
 * and Crisp Pixel Ambient FX.
 *
 * Built on the exact same texel grid (`TEX = 2` -> `upscaleTexelsToHiRes1px` with
 * 1px volumetric bevels & hue-shifted selective outlines) as `playerSpriteHD.ts`,
 * `wearableKnightAuraArt.ts`, and `wearableSciFiArmorArt.ts` so every wing matches
 * the character, Knight armor, and Sci-Fi armor pixel resolution 1:1.
 *
 * Covers all 5 wing wearables:
 *  - 404: Aether Feather Wings (sky-cyan & alabaster layered plumes + golden clasp)
 *  - 410: Dragon Bone Wings (ivory skeletal phalanges + knuckle joints + umber scalloped webbing)
 *  - 411: Angel Wings (seraphim multi-tier pearl & gold-tipped feathers + gilded halo mount)
 *  - 412: Demonic Wings (obsidian horned struts + crimson magma-veined bat webbing + rising embers)
 *  - 413: Legendary Stellar Wings (gilded astrolabe arch + cosmic nebula pinions + twinkling stars)
 */

import { BLOCKGROVE_ART_THEME as THEME } from './artTheme.ts';
import { ITEM_IDS } from './catalogIds.ts';
import { upscaleTexelsToHiRes1px } from './characterArtStyle.ts';
import {
  getWingSpriteSheetImage,
  onWingSpriteSheetReady,
  scrubWingSliceExteriorWhiteMatte,
  WING_SPRITE_SHEET_CONFIG,
} from './playerSpriteHD.ts';

const INK = THEME.ink.outline; // '#151b26'

export type WingKind = 'aether' | 'dragon_bone' | 'angel' | 'demonic' | 'stellar';

/** 6 discrete hand-crafted pixel-art wing animation frames (0=tucked .. 5=power downstroke). */
export const WING_FRAME_COUNT = 6;

/** Texel grid size per single wing half (24x24 texels -> 48x48 hi-res logical px via upscaleTexelsToHiRes1px). */
export const WING_GRID_W = 24;
export const WING_GRID_H = 24;

/** Shoulder socket anchor inside the 24x24 texel grid for the LEFT wing half (extends toward -X). */
const LEFT_PIVOT_TX = 22;
const LEFT_PIVOT_TY = 10;

export interface WingAnimState {
  /** Active pixel-art animation frame index (0..5) */
  frameIndex: number;
  /** Base shoulder angle metric (radians, informational & exposed for tests/physics callers) */
  shoulderAngle: number;
  /** Secondary tip flex metric (radians) */
  tipFlex: number;
  /** Horizontal span scale metric (0.68 tucked .. 1.18 full power flare) */
  spreadX: number;
  /** Vertical height scale metric */
  spreadY: number;
  /** Integer-snapped vertical shoulder bob in logical px */
  bobY: number;
  /** Continuous phase for pixel shimmer & ambient particle cycles */
  phase: number;
  /** Normalized flight intensity 0 (idle) .. 1 (full aerial power flap) */
  flightIntensity: number;
}

export interface WingRenderParams {
  itemId: number;
  nowMs: number;
  grounded: boolean;
  vx?: number;
  vy?: number;
  landing?: boolean;
  staticPose?: boolean;
  pass?: 'behind' | 'front_fx';
  shoulderOffsetX?: number;
  shoulderOffsetY?: number;
}

export function isRedesignedWingItem(itemId?: number): boolean {
  return (
    itemId === ITEM_IDS.WEAR_SKY_WINGS ||
    itemId === ITEM_IDS.WEAR_DRAGON_BONE_WINGS ||
    itemId === ITEM_IDS.WEAR_ANGEL_WINGS ||
    itemId === ITEM_IDS.WEAR_DEMONIC_WINGS ||
    itemId === ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS
  );
}

export function resolveWingKind(itemId?: number): WingKind | null {
  switch (itemId) {
    case ITEM_IDS.WEAR_SKY_WINGS:
      return 'aether';
    case ITEM_IDS.WEAR_DRAGON_BONE_WINGS:
      return 'dragon_bone';
    case ITEM_IDS.WEAR_ANGEL_WINGS:
      return 'angel';
    case ITEM_IDS.WEAR_DEMONIC_WINGS:
      return 'demonic';
    case ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS:
      return 'stellar';
    default:
      return null;
  }
}

/**
 * Computes physics-coupled pixel-art wing frame index (0..5) and animation telemetry.
 *
 * Frames:
 *  0 = Tucked / resting low (landing tuck & idle exhale)
 *  1 = Relaxed idle open (static display & idle inhale)
 *  2 = Mid-spread / walk flare / flap transition
 *  3 = High upstroke prep (tips raised high & arched)
 *  4 = Full power extension / soaring glide (widest majestic wingspan)
 *  5 = Power downstroke sweep (pinions/claws swept downward pushing air)
 */
export function computeWingAnimState(
  itemId: number,
  nowMs: number,
  grounded: boolean,
  vy = 0,
  vx = 0,
  landing = false,
  staticPose = false
): WingAnimState {
  const kind = resolveWingKind(itemId) ?? 'aether';
  const t = Math.max(0, nowMs) * 0.001;

  if (staticPose) {
    return {
      frameIndex: 1,
      shoulderAngle: kind === 'aether' ? 0.1 : 0.06,
      tipFlex: 0.02,
      spreadX: 0.92,
      spreadY: 1.0,
      bobY: 0,
      phase: 0,
      flightIntensity: 0,
    };
  }

  const speedBoost = Math.min(1, Math.abs(vx) / 210);

  if (landing) {
    return {
      frameIndex: 0,
      shoulderAngle: -0.05,
      tipFlex: -0.1,
      spreadX: 0.7,
      spreadY: 0.92,
      bobY: 2,
      phase: t * 2.5,
      flightIntensity: 0.15,
    };
  }

  if (grounded) {
    // Gentle 2-frame breathing idle (0 <-> 1), flaring into frame 2 when running briskly
    const breathSpeed = kind === 'demonic' ? 2.1 : kind === 'stellar' ? 1.8 : 2.0;
    const breath = Math.sin(t * breathSpeed);
    const frameIndex =
      speedBoost > 0.45
        ? Math.sin(t * 7.5) > 0.1
          ? 2
          : 1
        : breath > -0.15
          ? 1
          : 0;
    return {
      frameIndex,
      shoulderAngle: 0.04 + breath * 0.05 + speedBoost * 0.1,
      tipFlex: Math.sin(t * breathSpeed - 0.6) * 0.06,
      spreadX: 0.82 + breath * 0.05 + speedBoost * 0.1,
      spreadY: 0.98,
      bobY: breath > 0.35 ? -1 : breath < -0.5 ? 1 : 0,
      phase: t * 2.2,
      flightIntensity: speedBoost * 0.25,
    };
  }

  // Airborne physics-driven pixel-art wingbeat cycles
  if (vy < -85) {
    // Rapid energetic ascent flap cycle: [2, 3, 4, 5, 4, 3]
    const cycle = [2, 3, 4, 5, 4, 3] as const;
    const stepMs = kind === 'aether' ? 68 : kind === 'demonic' ? 88 : 78;
    const idx = Math.floor(Math.max(0, nowMs) / stepMs) % cycle.length;
    const frameIndex = cycle[idx];
    const wave = Math.sin((idx / cycle.length) * Math.PI * 2);
    return {
      frameIndex,
      shoulderAngle: 0.18 + wave * 0.26,
      tipFlex: Math.sin((idx / cycle.length) * Math.PI * 2 - 0.8) * 0.22,
      spreadX: frameIndex === 4 ? 1.16 : frameIndex === 5 ? 1.08 : 1.02,
      spreadY: 1.04,
      bobY: frameIndex === 3 ? -2 : frameIndex === 5 ? 1 : 0,
      phase: t * 6.4,
      flightIntensity: 1.0,
    };
  }

  if (vy < 30) {
    // Apex hover: rhythmic buoyant beat [2, 3, 4, 3]
    const cycle = [2, 3, 4, 3] as const;
    const idx = Math.floor(Math.max(0, nowMs) / 110) % cycle.length;
    const frameIndex = cycle[idx];
    return {
      frameIndex,
      shoulderAngle: 0.16 + (frameIndex - 2) * 0.1,
      tipFlex: (frameIndex - 3) * 0.08,
      spreadX: 1.04 + (frameIndex === 4 ? 0.1 : 0),
      spreadY: 1.0,
      bobY: frameIndex === 3 ? -1 : 0,
      phase: t * 4.8,
      flightIntensity: 0.8,
    };
  }

  // Descending / soaring glide: wide open catch-air hold gently rippling 4 <-> 3
  const fallFactor = Math.min(1, vy / 380);
  const frameIndex = Math.floor(Math.max(0, nowMs) / 180) % 4 === 0 ? 3 : 4;
  return {
    frameIndex,
    shoulderAngle: 0.24 + fallFactor * 0.1,
    tipFlex: 0.12,
    spreadX: 1.12 + fallFactor * 0.06,
    spreadY: 1.0,
    bobY: -1,
    phase: t * 4.2,
    flightIntensity: 0.55 + fallFactor * 0.3,
  };
}

// ============================================================================
// INTEGER TEXEL-GRID PIXEL BUFFER (EXACT SAME DENSITY AS PLAYER & ARMORS)
// ============================================================================

interface TexelBuffer {
  w: number;
  h: number;
  cells: (string | null)[];
  set(x: number, y: number, col: string | null): void;
  get(x: number, y: number): string | null;
  rect(x: number, y: number, w: number, h: number, col: string): void;
  disc(cx: number, cy: number, r: number, col: string): void;
  line(x0: number, y0: number, x1: number, y1: number, col: string, thick?: number): void;
  tri(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    deepCol: string,
    midCol: string,
    rimCol: string,
    scallopPull?: number,
    veinCol?: string
  ): void;
  feather(
    ox: number,
    oy: number,
    tx: number,
    ty: number,
    thick: number,
    baseCol: string,
    litCol: string,
    shadeCol: string,
    tipCol?: string,
    addSeam?: boolean
  ): void;
}

function createWingTexelBuffer(w = WING_GRID_W, h = WING_GRID_H): TexelBuffer {
  const cells: (string | null)[] = new Array(w * h).fill(null);

  const set = (x: number, y: number, col: string | null) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= w || iy < 0 || iy >= h) return;
    cells[iy * w + ix] = col;
  };

  const get = (x: number, y: number): string | null => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= w || iy < 0 || iy >= h) return null;
    return cells[iy * w + ix];
  };

  const rect = (x: number, y: number, rw: number, rh: number, col: string) => {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    for (let dy = 0; dy < rh; dy++) {
      for (let dx = 0; dx < rw; dx++) {
        set(x0 + dx, y0 + dy, col);
      }
    }
  };

  const disc = (cx: number, cy: number, r: number, col: string) => {
    const r2 = r * r;
    const ir = Math.ceil(r);
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        if (dx * dx + dy * dy <= r2 + 0.15) {
          set(icx + dx, icy + dy, col);
        }
      }
    }
  };

  const line = (x0: number, y0: number, x1: number, y1: number, col: string, thick = 1) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = Math.round(x0 + (x1 - x0) * u);
      const py = Math.round(y0 + (y1 - y0) * u);
      set(px, py, col);
      if (thick >= 2) {
        set(px, py + 1, col);
        set(px - 1, py, col);
      }
    }
  };

  /**
   * Pixel-grid scalloped leather membrane triangle between root (ax,ay) and outer tips (bx,by)-(cx,cy).
   * Uses crisp integer barycentric rasterization with 3-stop pixel shading & optional vein pixels.
   */
  const tri = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    deepCol: string,
    midCol: string,
    rimCol: string,
    scallopPull = 0.24,
    veinCol?: string
  ) => {
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
    const denom = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(denom) < 0.001) return;

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const wA = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / denom;
        const wB = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / denom;
        const wC = 1 - wA - wB;
        if (wA < -0.02 || wB < -0.02 || wC < -0.02) continue;

        // Carve crisp concave bat-wing scallop arch along the bottom edge (where wA is smallest)
        const edgeMix = 4 * wB * wC; // 0 at tips B/C, 1 at midpoint between B and C
        const scallopThresh = scallopPull * edgeMix;
        if (wA < scallopThresh) continue;

        // 3-stop 2.5D shading: deep AO under upper bone (high wA), mid leather, lit lower scalloped rim
        let col = midCol;
        if (wA > 0.56) {
          col = deepCol;
        } else if (wA < scallopThresh + 0.14) {
          col = rimCol;
        }
        // Subtle branching pixel vein / magma crack near center of webbing bay
        if (veinCol && Math.abs(wB - wC) < 0.14 && wA > scallopThresh + 0.1 && wA < 0.72) {
          if (((px + py) & 1) === 0 || wA > 0.32) {
            col = veinCol;
          }
        }
        set(px, py, col);
      }
    }
  };

  /**
   * Crisp pixel-art feather plume rasterized strictly on integer texels from root (ox,oy) to tip (tx,ty).
   * Top-left facing edge receives `litCol`, center gets `baseCol`, lower cast-shadow edge gets `shadeCol`.
   */
  const feather = (
    ox: number,
    oy: number,
    tx: number,
    ty: number,
    thick: number,
    baseCol: string,
    litCol: string,
    shadeCol: string,
    tipCol?: string,
    addSeam = true
  ) => {
    const dx = tx - ox;
    const dy = ty - oy;
    const len = Math.max(1, Math.hypot(dx, dy));
    // Perpendicular unit vector pointing visually "downward" (shadow side)
    let nx = -dy / len;
    let ny = dx / len;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
    }

    const steps = Math.max(2, Math.ceil(len * 2));
    // Optional 1-texel dark underside separation seam so overlapping pixel feathers read crisply
    if (addSeam) {
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const px = ox + dx * u;
        const py = oy + dy * u;
        const halfW = u > 0.76 ? thick * 0.5 * (1 - (u - 0.76) / 0.28) : thick * 0.52;
        set(px + nx * (halfW + 0.85), py + ny * (halfW + 0.85), INK);
      }
    }

    // Fill feather body & 2.5D top-lit / bottom-shaded texel layers
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = ox + dx * u;
      const py = oy + dy * u;
      const taper = u > 0.72 ? Math.max(0.18, 1 - (u - 0.72) / 0.34) : u < 0.14 ? 0.65 + u * 2.5 : 1;
      const halfW = Math.max(0.35, thick * 0.5 * taper);
      const isTip = Boolean(tipCol && u >= 0.74);

      const sampleSteps = Math.max(2, Math.ceil(halfW * 3));
      for (let s = -sampleSteps; s <= sampleSteps; s++) {
        const v = s / sampleSteps; // -1 = top/sunlit edge, +1 = bottom/shadow edge
        const cx = Math.round(px + nx * v * halfW);
        const cy = Math.round(py + ny * v * halfW);
        let col = isTip ? tipCol! : baseCol;
        if (!isTip) {
          if (v <= -0.32) col = litCol;
          else if (v >= 0.38) col = shadeCol;
        } else if (v <= -0.35 && tipCol) {
          col = '#ffffff';
        }
        set(cx, cy, col);
      }
    }
  };

  return { w, h, cells, set, get, rect, disc, line, tri, feather };
}

// ============================================================================
// PER-FRAME POSE GEOMETRY FOR PIXEL-ART WINGS (FRAMES 0..5)
// ============================================================================

interface WingPoseGeometry {
  /** Horizontal reach multiplier (0.68 tucked .. 1.05 wide open) */
  span: number;
  /** Vertical lift offset applied to outer tips in texels (- = up, + = down) */
  tipLift: number;
  /** Elbow vertical lift in texels */
  elbowLift: number;
  /** Feather fan angular spread */
  fanSpread: number;
}

const FRAME_POSES: readonly WingPoseGeometry[] = [
  // Frame 0: Tucked / resting compact idle (still clearly visible past armor pauldrons)
  { span: 0.78, tipLift: 2.2, elbowLift: 0.8, fanSpread: 0.82 },
  // Frame 1: Relaxed proud open idle (default static display)
  { span: 0.9, tipLift: 0.0, elbowLift: -0.6, fanSpread: 0.94 },
  // Frame 2: Walk flare / flap mid-transition
  { span: 0.98, tipLift: -2.2, elbowLift: -1.6, fanSpread: 1.0 },
  // Frame 3: High upstroke prep (arched high!)
  { span: 0.95, tipLift: -5.8, elbowLift: -3.2, fanSpread: 0.96 },
  // Frame 4: Full power extension / soaring glide (widest majestic span)
  { span: 1.06, tipLift: -2.6, elbowLift: -2.0, fanSpread: 1.08 },
  // Frame 5: Deep power downstroke sweep (sweeping air downward)
  { span: 0.98, tipLift: 3.6, elbowLift: 0.6, fanSpread: 1.04 },
];

// ============================================================================
// 5 PIXEL-ART WING SPRITE GENERATORS (LEFT HALF ON 22x22 TEXEL GRID)
// ============================================================================

function drawBoneStrutPixel(
  b: TexelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  litCol: string,
  midCol: string,
  shadeCol: string,
  thick = 2,
  knuckle = true
) {
  // Draw shaded underside first, then midtone shaft, then sunlit upper-left bevel
  if (thick >= 2) {
    b.line(x0, y0 + 1, x1, y1 + 1, shadeCol, 1);
    b.line(x0, y0, x1, y1, midCol, 1);
    b.line(x0, y0 - 0.6, x1, y1 - 0.6, litCol, 1);
  } else {
    b.line(x0, y0, x1, y1, midCol, 1);
    b.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 0.5, litCol);
  }
  if (knuckle) {
    b.disc(x0, y0, thick >= 2 ? 1.45 : 1.0, midCol);
    b.set(x0 - 0.5, y0 - 0.5, litCol);
    b.set(x0 + 0.6, y0 + 0.6, shadeCol);
  }
}

function stampSocketTexels(
  b: TexelBuffer,
  cx: number,
  cy: number,
  base: string,
  lit: string,
  shade: string,
  gemCol?: string
) {
  b.disc(cx, cy, 1.9, shade);
  b.disc(cx - 0.3, cy - 0.3, 1.45, base);
  b.set(cx - 1, cy - 1, lit);
  b.set(cx, cy - 1, lit);
  if (gemCol) {
    b.set(cx, cy, gemCol);
  }
}

function paintAetherWingTexels(b: TexelBuffer, frameIdx: number) {
  const p = FRAME_POSES[frameIdx] ?? FRAME_POSES[1];
  const sx = LEFT_PIVOT_TX;
  const sy = LEFT_PIVOT_TY;
  const reach = 16.5 * p.span;

  // 4 distinctly stepped sky-cyan & alabaster feather tiers with crisp pixel-art notches
  // Tier 4 (lowest deep cyan trailing plume)
  b.feather(
    sx - 2.2,
    sy + 3.2,
    Math.max(1, sx - reach * 0.56),
    Math.min(22, sy + 9.2 * p.fanSpread + p.tipLift * 0.42),
    2.1,
    '#38bdf8',
    '#7dd3fc',
    '#0284c7',
    '#bae6fd',
    true
  );
  // Tier 3 (mid sky pinion)
  b.feather(
    sx - 2.6,
    sy + 1.4,
    Math.max(1, sx - reach * 0.78),
    Math.min(22, sy + 5.4 * p.fanSpread + p.tipLift * 0.62),
    2.3,
    '#7dd3fc',
    '#bae6fd',
    '#0284c7',
    '#e0f2fe',
    true
  );
  // Tier 2 (long alabaster-sky main pinion)
  b.feather(
    sx - 2.2,
    sy - 0.8,
    Math.max(1, sx - reach * 0.98),
    Math.max(1, Math.min(21, sy + 0.8 * p.fanSpread + p.tipLift * 0.85)),
    2.4,
    '#bae6fd',
    '#e0f2fe',
    '#38bdf8',
    '#ffffff',
    true
  );
  // Tier 1 (tall sweeping sunlit leading crest)
  b.feather(
    sx - 1.2,
    sy - 2.6,
    Math.max(1, sx - reach * 1.04),
    Math.max(1, Math.min(20, sy - 4.0 * p.fanSpread + p.tipLift)),
    2.4,
    '#e0f2fe',
    '#ffffff',
    '#7dd3fc',
    '#ffffff',
    false
  );
  // Upper covert shoulder tuft
  b.feather(
    sx - 1.0,
    sy - 2.4,
    sx - reach * 0.54,
    Math.max(1, sy - 5.2 + p.elbowLift * 0.7),
    1.9,
    '#ffffff',
    '#ffffff',
    '#bae6fd',
    undefined,
    false
  );

  // Sculpted golden winged shoulder clasp with azure core gem
  stampSocketTexels(b, sx - 0.5, sy - 0.5, '#eab308', '#fef08a', '#92400e', '#38bdf8');
}

function paintDragonBoneWingTexels(b: TexelBuffer, frameIdx: number) {
  const p = FRAME_POSES[frameIdx] ?? FRAME_POSES[1];
  const sx = LEFT_PIVOT_TX;
  const sy = LEFT_PIVOT_TY;

  // Articulated skeletal elbow & wrist joints
  const ex = sx - 6.0 * p.span;
  const ey = sy - 4.4 + p.elbowLift;
  const wx = sx - 12.0 * p.span;
  const wy = sy - 3.8 + p.elbowLift * 1.15 + p.tipLift * 0.45;

  // 4 splayed phalange claw tips
  const t1x = Math.max(1, sx - 19.6 * p.span);
  const t1y = Math.max(1, Math.min(22, sy + 1.0 + p.tipLift));
  const t2x = Math.max(2, sx - 14.4 * p.span);
  const t2y = Math.max(3, Math.min(22, sy + 9.2 * p.fanSpread + p.tipLift * 0.65));
  const t3x = Math.max(4, sx - 8.4 * p.span);
  const t3y = Math.max(4, Math.min(22, sy + 10.2 * p.fanSpread + p.tipLift * 0.42));
  const t4x = sx - 2.8 * p.span;
  const t4y = Math.min(22, sy + 7.4 + p.tipLift * 0.2);

  // Scalloped warm-parchment / smoky-umber bat membranes (drawn under skeletal ribs)
  b.tri(ex, ey, wx, wy, t1x, t1y, '#3f3030', '#775b4e', '#c5a589', 0.22, '#543d35');
  b.tri(wx, wy, t1x, t1y, t2x, t2y, '#38292b', '#6d5246', '#ba997f', 0.28, '#4e3931');
  b.tri(ex, ey, t2x, t2y, t3x, t3y, '#3c2d2d', '#735649', '#be9d83', 0.25, '#543e35');
  b.tri(sx - 1, sy, t3x, t3y, t4x, t4y, '#332526', '#60483f', '#a3836d', 0.22);

  // Ivory skeletal forearm & wrist strut
  drawBoneStrutPixel(b, sx, sy, ex, ey, '#fff8eb', '#f0d8b6', '#a88058', 2, true);
  drawBoneStrutPixel(b, ex, ey, wx, wy, '#fffaf0', '#f4dfc0', '#b2885e', 2, true);

  // Protruding curved thumb talon at wrist apex
  drawBoneStrutPixel(b, wx, wy, wx - 1.8, Math.max(1, wy - 3.6), '#ffffff', '#fff7ea', '#b89066', 1, false);

  // Splayed phalange finger bones + dark joint crevices
  drawBoneStrutPixel(b, sx - 1, sy + 0.5, t4x, t4y, '#fff5e3', '#e2c5a0', '#966f4a', 1, false);
  drawBoneStrutPixel(b, ex, ey, t3x, t3y, '#fff8eb', '#e9cda9', '#9f7650', 1, true);
  drawBoneStrutPixel(b, wx, wy, t2x, t2y, '#fffaf0', '#f0d7b5', '#ad8257', 1, true);
  drawBoneStrutPixel(b, wx, wy, t1x, t1y, '#ffffff', '#f5e1c3', '#b68a5e', 2, true);

  // Sculpted ivory shoulder ball joint with warm amber socket glint
  stampSocketTexels(b, sx - 0.5, sy - 0.2, '#f0d8b6', '#ffffff', '#966f4a', '#d97706');
}

function paintAngelWingTexels(b: TexelBuffer, frameIdx: number) {
  const p = FRAME_POSES[frameIdx] ?? FRAME_POSES[1];
  const sx = LEFT_PIVOT_TX;
  const sy = LEFT_PIVOT_TY;
  const reach = 19.0 * p.span;

  // Tier 3: 5 distinctly stepped seraphim primary pinions (crisp white/pearl vanes + subtle gold-dipped tips)
  const primaries: Array<[number, number, number, number, boolean]> = [
    [-2.5, 4.4, 0.5, 10.2, false],
    [-3.0, 2.8, 0.72, 7.6, false],
    [-3.2, 1.0, 0.9, 4.0, true],
    [-2.6, -1.0, 1.0, 0.0, true],
    [-1.8, -2.8, 1.05, -4.2, true],
  ];
  for (let i = 0; i < primaries.length; i++) {
    const [ox, oy, rMul, dy, goldTip] = primaries[i];
    b.feather(
      sx + ox,
      sy + oy,
      Math.max(1, sx - reach * rMul),
      Math.max(1, Math.min(22, sy + dy * p.fanSpread + p.tipLift * (0.4 + i * 0.15))),
      2.2,
      '#f1f5f9',
      '#ffffff',
      '#93c5fd',
      goldTip ? '#fef08a' : '#e0f2fe',
      true
    );
  }

  // Tier 2: Crisp alabaster mid-covert plumage (distinct stepped scallop ridge)
  const coverts: Array<[number, number, number, number]> = [
    [-1.8, 1.6, 0.44, 5.2],
    [-2.0, -0.2, 0.6, 1.8],
    [-1.5, -1.8, 0.68, -2.0],
    [-1.0, -3.0, 0.64, -5.0],
  ];
  for (let i = 0; i < coverts.length; i++) {
    const [ox, oy, rMul, dy] = coverts[i];
    b.feather(
      sx + ox,
      sy + oy,
      Math.max(2, sx - reach * rMul),
      Math.max(1, Math.min(21, sy + dy * p.fanSpread + p.tipLift * (0.3 + i * 0.14))),
      2.0,
      '#fffbeb',
      '#ffffff',
      '#cbd5e1',
      undefined,
      true
    );
  }

  // Gilded seraphim halo shoulder mount + celestial sapphire gem
  stampSocketTexels(b, sx - 0.6, sy - 0.6, '#facc15', '#fffbeb', '#a16207', '#38bdf8');
}

function paintDemonicWingTexels(b: TexelBuffer, frameIdx: number) {
  const p = FRAME_POSES[frameIdx] ?? FRAME_POSES[1];
  const sx = LEFT_PIVOT_TX;
  const sy = LEFT_PIVOT_TY;

  // Aggressive horned archfiend arm joints
  const ex = sx - 6.2 * p.span;
  const ey = sy - 5.2 + p.elbowLift;
  const wx = sx - 12.6 * p.span;
  const wy = sy - 4.2 + p.elbowLift * 1.15 + p.tipLift * 0.48;

  const t1x = Math.max(1, sx - 20.2 * p.span);
  const t1y = Math.max(1, Math.min(22, sy + 0.0 + p.tipLift));
  const t2x = Math.max(2, sx - 15.2 * p.span);
  const t2y = Math.max(3, Math.min(22, sy + 7.8 * p.fanSpread + p.tipLift * 0.68));
  const t3x = Math.max(4, sx - 9.0 * p.span);
  const t3y = Math.max(4, Math.min(22, sy + 10.2 * p.fanSpread + p.tipLift * 0.44));
  const t4x = sx - 3.0 * p.span;
  const t4y = Math.min(22, sy + 7.8 + p.tipLift * 0.2);

  // Crimson-scarlet scalloped bat webbing with glowing orange-gold magma veins
  const veinCol = frameIdx % 2 === 0 ? '#f97316' : '#fb923c';
  b.tri(ex, ey, wx, wy, t1x, t1y, '#3b0710', '#881337', '#ef4444', 0.3, veinCol);
  b.tri(wx, wy, t1x, t1y, t2x, t2y, '#2e050b', '#7f1d1d', '#dc2626', 0.34, '#fde047');
  b.tri(ex, ey, t2x, t2y, t3x, t3y, '#38060e', '#881337', '#e11d48', 0.3, veinCol);
  b.tri(sx - 1, sy, t3x, t3y, t4x, t4y, '#2a0409', '#6b0f1a', '#b91c1c', 0.26);

  // Obsidian-violet structural horn ribs
  drawBoneStrutPixel(b, sx, sy, ex, ey, '#8b74a3', '#463259', '#1e1329', 2, true);
  drawBoneStrutPixel(b, ex, ey, wx, wy, '#9d86b8', '#3c2a4d', '#191024', 2, true);

  // Sharp forward-curved obsidian wrist horn with molten ember tip
  const hornTipY = Math.max(1, wy - 4.4);
  drawBoneStrutPixel(b, wx, wy, wx - 2.4, hornTipY, '#a78bfa', '#4c385c', '#1b1124', 1, false);
  b.set(wx - 2.4, hornTipY, '#fde047');

  // Jagged archfiend wing struts
  drawBoneStrutPixel(b, sx - 1, sy + 0.5, t4x, t4y, '#6b5680', '#31223d', '#160e1f', 1, false);
  drawBoneStrutPixel(b, ex, ey, t3x, t3y, '#7e6896', '#382747', '#1a1122', 1, true);
  drawBoneStrutPixel(b, wx, wy, t2x, t2y, '#8e77a6', '#3f2c4f', '#1d1326', 1, true);
  drawBoneStrutPixel(b, wx, wy, t1x, t1y, '#a78bfa', '#4a345c', '#1e1329', 2, true);

  // Molten hellfire shoulder socket
  stampSocketTexels(b, sx - 0.5, sy - 0.2, '#463259', '#a78bfa', '#191024', '#fde047');
}

function paintStellarWingTexels(b: TexelBuffer, frameIdx: number) {
  const p = FRAME_POSES[frameIdx] ?? FRAME_POSES[1];
  const sx = LEFT_PIVOT_TX;
  const sy = LEFT_PIVOT_TY;
  const reach = 19.6 * p.span;

  // Back cosmic indigo-violet nebula pinions tipped with cyan & supercluster magenta (crisp stepped plumes)
  const primaries: Array<[number, number, number, number, string, string, string]> = [
    [-2.5, 4.4, 0.52, 10.4, '#312e81', '#4f46e5', '#38bdf8'],
    [-3.0, 2.6, 0.74, 7.2, '#4c1d95', '#7c3aed', '#67e8f9'],
    [-3.2, 0.6, 0.92, 3.6, '#581c87', '#a855f7', '#e879f9'],
    [-2.6, -1.2, 1.0, -0.4, '#3b0764', '#6d28d9', '#67e8f9'],
    [-1.8, -3.0, 1.05, -4.6, '#2e1065', '#4f46e5', '#e0f2fe'],
  ];
  for (let i = 0; i < primaries.length; i++) {
    const [ox, oy, rMul, dy, base, lit, tip] = primaries[i];
    b.feather(
      sx + ox,
      sy + oy,
      Math.max(1, sx - reach * rMul),
      Math.max(1, Math.min(22, sy + dy * p.fanSpread + p.tipLift * (0.4 + i * 0.15))),
      2.3,
      base,
      lit,
      '#1e1b4b',
      tip,
      true
    );
  }

  // Mid glowing astral covert tier
  const coverts: Array<[number, number, number, number, string]> = [
    [-1.8, 1.6, 0.46, 4.8, '#e879f9'],
    [-2.0, -0.2, 0.62, 1.4, '#67e8f9'],
    [-1.5, -2.0, 0.68, -2.2, '#f0abfc'],
  ];
  for (let i = 0; i < coverts.length; i++) {
    const [ox, oy, rMul, dy, tip] = coverts[i];
    b.feather(
      sx + ox,
      sy + oy,
      Math.max(2, sx - reach * rMul),
      Math.max(1, Math.min(21, sy + dy * p.fanSpread + p.tipLift * (0.3 + i * 0.14))),
      2.0,
      '#6d28d9',
      '#a855f7',
      '#1e1b4b',
      tip,
      true
    );
  }

  // Sculpted golden astrolabe leading wing arch
  const archMidX = sx - 6.4 * p.span;
  const archMidY = sy - 4.8 + p.elbowLift * 0.9;
  const archEndX = sx - 12.2 * p.span;
  const archEndY = Math.max(1, sy - 4.6 + p.elbowLift + p.tipLift * 0.4);
  drawBoneStrutPixel(b, sx - 0.5, sy - 0.5, archMidX, archMidY, '#fef08a', '#f59e0b', '#92400e', 2, false);
  drawBoneStrutPixel(b, archMidX, archMidY, archEndX, archEndY, '#ffffff', '#facc15', '#b45309', 1, false);

  // Embedded crisp pixel constellation stars inside nebula bays
  const starA_x = Math.round(sx - 8.8 * p.span);
  const starA_y = Math.round(sy - 0.5 + p.tipLift * 0.4);
  const starB_x = Math.round(sx - 13.6 * p.span);
  const starB_y = Math.round(sy + 2.4 + p.tipLift * 0.6);
  const starC_x = Math.round(sx - 7.8 * p.span);
  const starC_y = Math.round(sy + 4.8 + p.tipLift * 0.35);
  b.set(starA_x, starA_y, '#ffffff');
  b.set(starB_x, starB_y, frameIdx % 2 === 0 ? '#67e8f9' : '#ffffff');
  b.set(starC_x, starC_y, frameIdx % 2 === 0 ? '#f0abfc' : '#fef08a');

  // Pulsar astrolabe shoulder socket
  stampSocketTexels(b, sx - 0.6, sy - 0.5, '#f59e0b', '#fef08a', '#92400e', '#67e8f9');
}

// ============================================================================
// PIXEL-GRID GENERATOR & CACHED HI-RES SPRITE COMPILER
// ============================================================================

/**
 * Generates the raw 22x22 texel grid for a single wing half (`left` or `right`) at `frameIndex` (0..5).
 * Pure & headless-safe so unit tests can inspect texel counts and bounds directly in Node.
 */
export function buildWingFrameTexels(
  itemId: number,
  frameIndex: number,
  side: 'left' | 'right' = 'left'
): { cells: (string | null)[]; width: number; height: number; pivotTx: number; pivotTy: number } | null {
  const kind = resolveWingKind(itemId);
  if (!kind) return null;
  const clampedFrame = Math.max(0, Math.min(WING_FRAME_COUNT - 1, Math.round(frameIndex)));
  const b = createWingTexelBuffer(WING_GRID_W, WING_GRID_H);

  switch (kind) {
    case 'aether':
      paintAetherWingTexels(b, clampedFrame);
      break;
    case 'dragon_bone':
      paintDragonBoneWingTexels(b, clampedFrame);
      break;
    case 'angel':
      paintAngelWingTexels(b, clampedFrame);
      break;
    case 'demonic':
      paintDemonicWingTexels(b, clampedFrame);
      break;
    case 'stellar':
      paintStellarWingTexels(b, clampedFrame);
      break;
  }

  if (side === 'left') {
    return {
      cells: b.cells,
      width: WING_GRID_W,
      height: WING_GRID_H,
      pivotTx: LEFT_PIVOT_TX,
      pivotTy: LEFT_PIVOT_TY,
    };
  }

  // Mirror horizontally into right-wing texel grid so right wing gets its own crisp top-left 2.5D lighting
  // during upscaleTexelsToHiRes1px (zero ctx.scale(-1, 1) lighting inversion!)
  const mirrored: (string | null)[] = new Array(WING_GRID_W * WING_GRID_H).fill(null);
  for (let y = 0; y < WING_GRID_H; y++) {
    for (let x = 0; x < WING_GRID_W; x++) {
      mirrored[y * WING_GRID_W + (WING_GRID_W - 1 - x)] = b.cells[y * WING_GRID_W + x];
    }
  }
  return {
    cells: mirrored,
    width: WING_GRID_W,
    height: WING_GRID_H,
    pivotTx: WING_GRID_W - 1 - LEFT_PIVOT_TX,
    pivotTy: LEFT_PIVOT_TY,
  };
}

interface CachedWingHalfSprite {
  canvas: HTMLCanvasElement;
  pivotPxX: number;
  pivotPxY: number;
}

const wingHalfCanvasCache = new Map<string, CachedWingHalfSprite>();

let hasRegisteredReadyListener = false;
function ensureReadyListener(): void {
  if (hasRegisteredReadyListener || typeof document === 'undefined') return;
  hasRegisteredReadyListener = true;
  if (typeof onWingSpriteSheetReady === 'function') {
    onWingSpriteSheetReady((readyItemId) => {
      for (const k of Array.from(wingHalfCanvasCache.keys())) {
        if (k.includes(`:${readyItemId}:`) || (readyItemId === 411 && k.includes(':404:'))) {
          wingHalfCanvasCache.delete(k);
        }
      }
    });
  }
}

function getCachedWingHalfSprite(
  itemId: number,
  frameIndex: number,
  side: 'left' | 'right'
): CachedWingHalfSprite | null {
  if (typeof document === 'undefined') return null;
  ensureReadyListener();

  const key = `authentic:${itemId}:${frameIndex}:${side}`;
  const existing = wingHalfCanvasCache.get(key);
  if (existing) return existing;

  const sheetItemId = itemId === 404 ? 411 : itemId;
  const cfg = WING_SPRITE_SHEET_CONFIG[sheetItemId];
  const img = getWingSpriteSheetImage(sheetItemId);

  if (cfg && img && img.complete && img.naturalWidth > 0) {
    const safeIdx = Math.max(0, Math.min(cfg.frames.length - 1, frameIndex));
    const coords = cfg.frames[safeIdx][side];

    const raw = document.createElement('canvas');
    raw.width = coords.sw;
    raw.height = coords.sh;
    const rctx = raw.getContext('2d');
    if (rctx) {
      rctx.imageSmoothingEnabled = false;
      rctx.drawImage(img, coords.sx, coords.sy, coords.sw, coords.sh, 0, 0, coords.sw, coords.sh);
      scrubWingSliceExteriorWhiteMatte(raw);

      // Recolor plumage for 404 Aether / Sky Wings (celestial cyan & white plumes + gold clasp)
      if (itemId === 404) {
        const idata = rctx.getImageData(0, 0, raw.width, raw.height);
        const d = idata.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 20) continue;
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
          if (lum < 0.28) {
            d[i] = 15;
            d[i + 1] = 23;
            d[i + 2] = 42; // Deep navy outline
          } else if (lum > 0.88) {
            d[i] = 255;
            d[i + 1] = 255;
            d[i + 2] = 255; // Pure white feather tip
          } else if (lum > 0.7) {
            d[i] = 224;
            d[i + 1] = 242;
            d[i + 2] = 254; // Alabaster/light cyan
          } else if (lum > 0.48) {
            d[i] = 56;
            d[i + 1] = 189;
            d[i + 2] = 248; // Sky cyan
          } else {
            d[i] = 2;
            d[i + 1] = 132;
            d[i + 2] = 199; // Deep ocean cyan
          }
        }
        rctx.putImageData(idata, 0, 0);
      }

      const scale = 0.208;
      const dstW = Math.max(1, Math.round(coords.sw * scale));
      const dstH = Math.max(1, Math.round(coords.sh * scale));
      const dst = document.createElement('canvas');
      dst.width = dstW;
      dst.height = dstH;
      const dctx = dst.getContext('2d');
      if (dctx) {
        dctx.imageSmoothingEnabled = false;
        dctx.drawImage(raw, 0, 0, coords.sw, coords.sh, 0, 0, dstW, dstH);
      }

      const entry: CachedWingHalfSprite = {
        canvas: dst,
        pivotPxX: Math.round(coords.ballX * scale),
        pivotPxY: Math.round(coords.ballY * scale),
      };
      wingHalfCanvasCache.set(key, entry);
      return entry;
    }
  }

  // Fallback while image loads or in offline test environment
  const fallbackKey = `fallback:${itemId}:${frameIndex}:${side}`;
  const existingFallback = wingHalfCanvasCache.get(fallbackKey);
  if (existingFallback) return existingFallback;

  const raw = buildWingFrameTexels(itemId, frameIndex, side);
  if (!raw) return null;

  const hi = upscaleTexelsToHiRes1px(raw.cells, raw.width, raw.height, INK, {
    addInnerOutline: true,
    volumetricPolish: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = hi.width;
  canvas.height = hi.height;
  const cctx = canvas.getContext('2d');
  if (cctx) {
    cctx.imageSmoothingEnabled = false;
    for (let y = 0; y < hi.height; y++) {
      for (let x = 0; x < hi.width; x++) {
        const col = hi.cells[y * hi.width + x];
        if (!col) continue;
        cctx.fillStyle = col;
        cctx.fillRect(x, y, 1, 1);
      }
    }
  }

  const fallbackEntry: CachedWingHalfSprite = {
    canvas,
    pivotPxX: raw.pivotTx * 2 + 1,
    pivotPxY: raw.pivotTy * 2 + 1,
  };
  wingHalfCanvasCache.set(fallbackKey, fallbackEntry);
  return fallbackEntry;
}

// ============================================================================
// CRISP PIXEL-GRID AMBIENT PER-WING FX (2x2 PIXEL BLOCKS MATCHING AURAS)
// ============================================================================

function drawPixelSpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  armCol: string,
  coreCol = '#ffffff',
  big = false
) {
  const ix = Math.round(x / 2) * 2;
  const iy = Math.round(y / 2) * 2;
  ctx.fillStyle = armCol;
  if (big) {
    ctx.fillRect(ix - 2, iy, 6, 2);
    ctx.fillRect(ix, iy - 2, 2, 6);
  } else {
    ctx.fillRect(ix - 1, iy, 4, 2);
    ctx.fillRect(ix, iy - 1, 2, 4);
  }
  ctx.fillStyle = coreCol;
  ctx.fillRect(ix, iy, 2, 2);
}

function drawWingAmbientFX(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  anim: WingAnimState,
  nowMs: number,
  shoulderOffsetX: number,
  shoulderOffsetY: number,
  pass: 'behind' | 'front_fx'
) {
  const kind = resolveWingKind(itemId);
  if (!kind) return;
  const t = Math.max(0, nowMs) * 0.001;
  const rate = 0.55 + anim.flightIntensity * 0.95;

  ctx.save();
  if (pass === 'behind') {
    if (kind === 'demonic') {
      for (let i = 0; i < 6; i++) {
        const cyc = (t * (0.7 + rate * 0.45) + i * 0.166) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const x = Math.round((side * (16 + (i % 3) * 7) + Math.sin(t * 4.5 + i * 2) * 3) / 2) * 2;
        const y = Math.round((shoulderOffsetY + 14 - cyc * 30) / 2) * 2;
        ctx.globalAlpha = (1 - cyc) * (0.55 + anim.flightIntensity * 0.4);
        ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#fde047';
        ctx.fillRect(x, y, 2, 2);
      }
    } else if (kind === 'dragon_bone') {
      for (let i = 0; i < 4; i++) {
        const cyc = (t * 0.5 + i * 0.25) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const x = Math.round((side * (18 + i * 4) + Math.sin(t * 2.6 + i) * 3) / 2) * 2;
        const y = Math.round((shoulderOffsetY + 12 + cyc * 14) / 2) * 2;
        ctx.globalAlpha = (1 - cyc) * 0.55;
        ctx.fillStyle = i % 2 === 0 ? '#f3dec0' : '#fbbf24';
        ctx.fillRect(x, y, 2, 2);
      }
    } else if (kind === 'stellar') {
      for (let i = 0; i < 6; i++) {
        const cyc = (t * (0.55 + rate * 0.4) + i * 0.166) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (shoulderOffsetX + 12 + (i % 3) * 6) + Math.sin(t * 3 + i) * 4;
        const y = shoulderOffsetY + 8 + cyc * 16 - anim.flightIntensity * 10;
        ctx.globalAlpha = Math.sin(cyc * Math.PI) * 0.85;
        drawPixelSpark(ctx, x, y, i % 2 === 0 ? '#67e8f9' : '#e879f9', '#ffffff', i % 3 === 0);
      }
    }
  } else if (pass === 'front_fx') {
    if (anim.flightIntensity < 0.2) {
      ctx.restore();
      return;
    }
    if (kind === 'angel' || kind === 'aether') {
      const count = kind === 'angel' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const cyc = (t * 0.8 + i * (1 / count)) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const x = Math.round((side * (16 + i * 5) + Math.sin(t * 4.5 + i * 1.9) * 4) / 2) * 2;
        const y = Math.round((shoulderOffsetY + 2 + cyc * 24) / 2) * 2;
        ctx.globalAlpha = Math.sin(cyc * Math.PI) * 0.9;
        ctx.fillStyle = kind === 'angel' ? '#fffbeb' : '#bae6fd';
        ctx.fillRect(x, y, 4, 2);
        ctx.fillStyle = kind === 'angel' ? '#fde047' : '#ffffff';
        ctx.fillRect(x, y, 2, 2);
      }
    } else if (kind === 'demonic') {
      for (let i = 0; i < 3; i++) {
        const cyc = (t * 1.2 + i * 0.33) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const x = Math.round((side * (14 + i * 6) + Math.cos(t * 6 + i) * 4) / 2) * 2;
        const y = Math.round((shoulderOffsetY + 10 - cyc * 26) / 2) * 2;
        ctx.globalAlpha = (1 - cyc) * 0.9;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x, y, 2, 2);
      }
    } else if (kind === 'stellar') {
      for (let i = 0; i < 3; i++) {
        const cyc = (t * 0.95 + i * 0.33) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (16 + i * 6) + Math.sin(t * 3.8 + i) * 4;
        const y = shoulderOffsetY - 4 + cyc * 26;
        ctx.globalAlpha = Math.sin(cyc * Math.PI) * 0.95;
        drawPixelSpark(ctx, x, y, '#e879f9', '#ffffff', false);
      }
    }
  }
  ctx.restore();
}

// ============================================================================
// MAIN RENDER ENTRY POINT (ZERO ROTATION BLUR, 100% CRISP PIXEL ALIGNMENT)
// ============================================================================

/**
 * Draws any of the 5 redesigned 2.5D pixel-art wing pairs in torso-local space.
 */
export function drawArticulatedWings25D(
  ctx: CanvasRenderingContext2D,
  params: WingRenderParams
): boolean {
  const kind = resolveWingKind(params.itemId);
  if (!kind) return false;

  const anim = computeWingAnimState(
    params.itemId,
    params.nowMs,
    params.grounded,
    params.vy ?? 0,
    params.vx ?? 0,
    params.landing ?? false,
    params.staticPose ?? false
  );

  const shoulderOffsetX = params.shoulderOffsetX ?? (kind === 'aether' ? 11 : 12);
  const shoulderOffsetY = params.shoulderOffsetY ?? (kind === 'dragon_bone' ? -37 : -36);
  const pass = params.pass ?? 'behind';

  if (pass === 'front_fx') {
    drawWingAmbientFX(ctx, params.itemId, anim, params.nowMs, shoulderOffsetX, shoulderOffsetY, 'front_fx');
    return true;
  }

  // Rear crisp pixel particles first so wing silhouettes stay razor sharp in front
  drawWingAmbientFX(ctx, params.itemId, anim, params.nowMs, shoulderOffsetX, shoulderOffsetY, 'behind');

  const bob = Math.round(anim.bobY);
  const leftSprite = getCachedWingHalfSprite(params.itemId, anim.frameIndex, 'left');
  const rightSprite = getCachedWingHalfSprite(params.itemId, anim.frameIndex, 'right');

  if (leftSprite && rightSprite) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    // Blit strictly at integer pixel coordinates with ZERO smooth rotation!
    ctx.drawImage(
      leftSprite.canvas,
      Math.round(-shoulderOffsetX - leftSprite.pivotPxX),
      Math.round(shoulderOffsetY + bob - leftSprite.pivotPxY)
    );
    ctx.drawImage(
      rightSprite.canvas,
      Math.round(shoulderOffsetX - rightSprite.pivotPxX),
      Math.round(shoulderOffsetY + bob - rightSprite.pivotPxY)
    );
    ctx.imageSmoothingEnabled = prevSmooth;
  } else {
    // Headless Node test fallback: paint texels directly via crisp fillRect blocks
    const rawL = buildWingFrameTexels(params.itemId, anim.frameIndex, 'left');
    const rawR = buildWingFrameTexels(params.itemId, anim.frameIndex, 'right');
    if (rawL && rawR) {
      for (const [raw, sign] of [
        [rawL, -1],
        [rawR, 1],
      ] as const) {
        const ox = Math.round(sign * shoulderOffsetX - raw.pivotTx * 2);
        const oy = Math.round(shoulderOffsetY + bob - raw.pivotTy * 2);
        for (let y = 0; y < raw.height; y++) {
          for (let x = 0; x < raw.width; x++) {
            const col = raw.cells[y * raw.width + x];
            if (!col) continue;
            ctx.fillStyle = col;
            ctx.fillRect(ox + x * 2, oy + y * 2, 2, 2);
          }
        }
      }
    }
  }

  // Subtle living pixel twinkle on Stellar wings (strictly integer 2x2 pixel glints)
  if (kind === 'stellar' && !params.staticPose) {
    const pulse = Math.sin(anim.phase * 1.9);
    if (pulse > 0.25) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, pulse);
      for (const side of [-1, 1] as const) {
        const sx = side * (shoulderOffsetX + 16);
        const sy = shoulderOffsetY + bob - 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
        ctx.fillStyle = '#67e8f9';
        ctx.fillRect(Math.round(sx + side * 6), Math.round(sy + 4), 2, 2);
      }
      ctx.restore();
    }
  }

  return true;
}
