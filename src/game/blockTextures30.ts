import {
  BLOCKGROVE_ART_THEME as THEME,
  deriveColorRamp,
  mixHex,
  shadeHex,
} from './artTheme.ts';
import type { ItemDefinition as ItemDef } from './catalog.ts';
import { hueShiftHex, selectOutlineColor } from './characterArtStyle.ts';

/**
 * Ground-Up 2.5D Hand-Crafted 30x30 Block Texture Engine
 * ------------------------------------------------------
 * Authors brand-new surface compositions for all foreground terrain, masonry,
 * wood, painted tiles, glass, platforms, background walls, biome packs,
 * Rift Stone, 8 canonical ore veins, and Sci-Fi station blocks.
 *
 * Design Grammar:
 * - Unified 45deg top-left warm sunlit key light + cool indigo/plum occlusion.
 * - Selective hue-shifted outlines (`sel-out`) matching characters & Shifter Orbs.
 * - 60-30-10 visual discipline: calm midtone body, sculptural form seams, crisp speculars.
 * - Deterministic 4-variant surface diversity (`v = 0..3`) for repeatable blocks
 *   (`v = 0` is always the clean canonical inventory/hotbar icon face).
 */

const MULTI_VARIANT_IDS = new Set<number>([
  // Bedrock & Core Terrain
  10, 500, 501, 502, 503, 504, 507, 508,
  // Masonry, Wood, Painted, Hedge, Plowed Soil, Platforms & Backgrounds
  510, 511, 517, 518, 519, 520, 521, 522, 523, 524, 526, 529, 532, 533, 534, 535, 537, 538, 558,
  // Desert, Arctic & Cave Biomes
  700, 701, 702, 703, 707,
  720, 721, 722, 723, 724, 725, 726,
  740, 741, 742, 743, 747, 748,
  // Rift Stone & 8 Canonical Ore Chunks
  789, 790, 791, 792, 794, 795, 796, 797, 798,
  // Sci-Fi Repeatable Blocks, Walls & Platforms
  1100, 1101, 1102, 1103, 1105, 1106, 1107, 1108, 1109, 1110, 1111, 1113, 1114,
  1115, 1116, 1117, 1118, 1121, 1122, 1123, 1124, 1125, 1131, 1132,
  // Modern Structural Blocks & Background Walls (modernStructuralArt30.ts)
  1140, 1141, 1142, 1143, 1144, 1145, 1146, 1147, 1148, 1149,
  1151, 1153, 1155, 1156, 1157,
  1160, 1161, 1162, 1163, 1164, 1165, 1166, 1167, 1168, 1169,
]);

export function getBlockVariantCount(itemId: number): number {
  return MULTI_VARIANT_IDS.has(itemId) ? 4 : 1;
}

/**
 * Pure deterministic spatial hash selecting variant index `0..(count - 1)` from
 * `(itemId, tx, ty)`. Editing neighboring tiles never alters an existing tile's face.
 */
export function pickDeterministicTileVariant(
  itemId: number,
  tx: number,
  ty: number
): number {
  const count = getBlockVariantCount(itemId);
  if (count <= 1) return 0;
  let h = (Math.imul(tx | 0, 374761393) + Math.imul(ty | 0, 668265263) + Math.imul(itemId | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) % count;
}

// ============================================================================
// Low-Level Clamped 30x30 Drawing Primitives
// ============================================================================

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= 30 || iy < 0 || iy >= 30) return;
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, 1, 1);
}

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(30, Math.round(x + w));
  const y1 = Math.min(30, Math.round(y + h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function line(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const r = Math.floor(thickness / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    rect(ctx, cx - r, cy - r, thickness, thickness, color);
  }
}

function prng(seed: number): () => number {
  let s = (seed * 2654435761 + 1013904223) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Draws a sculpted 2.5D outer block shell with selective hue-shifted contours,
 * warm sunlit top-left bevel, and cool deep lower-right thickness shoulder.
 */
function sculptedShell30(
  ctx: CanvasRenderingContext2D,
  base: string,
  hi: string,
  sh: string,
  out: string,
  recessed = false,
  seamless = false
): void {
  if (seamless) {
    rect(ctx, 0, 0, 30, 30, base);
    return;
  }
  const outLit = selectOutlineColor(base, true, out);
  const outDark = selectOutlineColor(base, false, out);
  const deepSh = hueShiftHex(sh, -12, 0.06, -0.09);
  const rimSpec = hueShiftHex(hi, 6, -0.05, 0.12);

  rect(ctx, 0, 0, 30, 30, outDark);
  if (!recessed) {
    rect(ctx, 0, 0, 29, 1, outLit);
    rect(ctx, 0, 0, 1, 29, outLit);
  }
  rect(ctx, 1, 1, 28, 28, base);
  if (!recessed) {
    rect(ctx, 1, 1, 28, 1, hi);
    rect(ctx, 1, 1, 1, 28, hi);
    rect(ctx, 2, 1, 11, 1, rimSpec);
    rect(ctx, 1, 28, 28, 1, sh);
    rect(ctx, 28, 1, 1, 28, sh);
    px(ctx, 28, 28, deepSh);
  } else {
    // Inset shadow on recessed walls so foreground reads decisively closer
    rect(ctx, 1, 1, 28, 1, deepSh);
    rect(ctx, 1, 1, 1, 28, deepSh);
    rect(ctx, 1, 28, 28, 1, mixHex(base, hi, 0.18));
  }
}

/**
 * Draws a single sculpted pebble or soil clod with sunlit top-left edge and cool cast shadow.
 */
function drawClod(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  body: string,
  hi: string,
  sh: string,
  castShadow: string
): void {
  rect(ctx, x, y + h, w, 1, castShadow);
  rect(ctx, x + w, y + 1, 1, h, castShadow);
  rect(ctx, x, y, w, h, body);
  rect(ctx, x, y, Math.max(1, w - 1), 1, hi);
  px(ctx, x, y + Math.min(1, h - 1), hi);
  rect(ctx, x + 1, y + h - 1, Math.max(1, w - 1), 1, sh);
  if (w >= 3 && h >= 2) {
    px(ctx, x + w - 1, y + h - 1, castShadow);
  }
}

/**
 * Draws a sculpted irregular stone block (ashlar/boulder/slate) with chamfered top-left rim,
 * subtle inner value plane, and recessed shadow fold.
 */
function drawSculptedStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  body: string,
  hi: string,
  spec: string,
  sh: string,
  deep: string,
  chippedCorner = false
): void {
  if (w <= 1 || h <= 1) return;
  rect(ctx, x, y, w, h, body);
  // Warm top-left lit bevel
  rect(ctx, x, y, w - 1, 1, hi);
  rect(ctx, x, y, 1, h - 1, hi);
  if (w >= 5 && h >= 4) {
    rect(ctx, x + 1, y + 1, Math.min(4, w - 3), 1, mixHex(body, hi, 0.45));
    px(ctx, x + 1, y, spec);
  }
  // Cool bottom-right bevel
  rect(ctx, x + 1, y + h - 1, w - 1, 1, sh);
  rect(ctx, x + w - 1, y + 1, 1, h - 1, sh);
  px(ctx, x + w - 1, y + h - 1, deep);
  if (chippedCorner && w >= 6 && h >= 5) {
    px(ctx, x + w - 1, y, deep);
    px(ctx, x, y + h - 1, deep);
  }
}

/**
 * Draws a protruding faceted 2.5D mineral crystal cluster embedded in rock.
 */
function drawCrystalPocket(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  base: string,
  hi: string,
  sh: string,
  socket: string,
  flip = false
): void {
  const dx = flip ? -1 : 1;
  // Dark rock socket shadow directly below & right of protruding mineral pocket
  rect(ctx, cx - size, cy - size + 1, size * 2 + 1, size * 2 + 1, socket);
  // Main faceted mineral body
  rect(ctx, cx - size + 1, cy - size, size * 2 - 1, size * 2 - 1, base);
  rect(ctx, cx - size, cy - size + 1, size * 2, size * 2 - 2, base);
  // Protruding angled crystal spire
  rect(ctx, cx + dx * 1, cy - size - 1, Math.max(2, size), size + 1, base);
  // Lit top-left crystal facet planes
  rect(ctx, cx - size + 1, cy - size, size, 1, hi);
  rect(ctx, cx - size, cy - size + 1, 1, size, hi);
  px(ctx, cx - size + 1, cy - size + 1, '#ffffff');
  px(ctx, cx + dx, cy - size - 1, hi);
  // Cool lower-right crystal facet shadow
  rect(ctx, cx, cy + size - 2, size, 1, sh);
  rect(ctx, cx + size - 1, cy, 1, size - 1, sh);
}

// ============================================================================
// Bespoke Material Family Painters (Ground-Up Brand-New Compositions)
// ============================================================================

/**
 * Brand-new layered warm loam earth (used by Dirt 500 & Grass 507 subsoil).
 * Features undulating humic strata, rounded smooth pebbles, root filaments, and 4 variants.
 */
function drawLayeredLoam30(
  ctx: CanvasRenderingContext2D,
  out: string,
  variant: number,
  topOffset = 1,
  seamless = false
): void {
  const loamBase = '#7f5130';
  const loamMid = '#6d4327';
  const loamWarm = '#98643c';
  const loamHi = '#b67d4e';
  const loamDeep = '#4a2b19';
  const loamShadow = '#381f12';
  const pebbleBody = '#8c7e73';
  const pebbleHi = '#b8aa9d';
  const pebbleSh = '#5a4f48';
  const rootCol = '#a67b4d';

  sculptedShell30(ctx, loamBase, loamHi, loamDeep, out, false, seamless);

  // Sculpted organic undulating soil bands (30px-periodic with zero edge phase jump in seamless mode)
  const vPhase = seamless ? 0 : variant * 5;
  const xStart = seamless ? 0 : 2;
  const xEnd = seamless ? 30 : 28;
  const yStart = seamless ? (topOffset <= 1 ? 0 : topOffset) : Math.max(2, topOffset);
  const yEnd = seamless ? 30 : 28;
  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const wave = seamless
        ? Math.sin((x / 30) * Math.PI * 2) * 1.35
        : Math.sin((x + vPhase) * 0.34 + y * 0.16) * 1.4;
      const bandY = y + wave;
      if (bandY > 6.5 && bandY < 10.5) {
        px(ctx, x, y, loamWarm);
      } else if (bandY >= 14 && bandY < 18) {
        px(ctx, x, y, loamMid);
      } else if (bandY >= 21.5 && bandY < 25.5) {
        px(ctx, x, y, loamDeep);
      }
    }
  }

  // Deterministic sculpted earth clods & smooth river pebbles per variant (kept safely inside 3..25 in seamless mode)
  const rand = prng(5001 + variant * 137);
  const clodCount = 5;
  for (let i = 0; i < clodCount; i++) {
    const cx = 3 + Math.floor(rand() * 19);
    const cy = Math.max(topOffset + 2, 3 + Math.floor(rand() * 20));
    const cw = 3 + Math.floor(rand() * 3);
    const ch = 2 + Math.floor(rand() * 2);
    if (cy + ch >= 26) continue;
    drawClod(ctx, cx, cy, cw, ch, loamWarm, loamHi, loamDeep, loamShadow);
  }

  // 2-3 embedded smooth quartz/slate river pebbles
  const pebbleCount = 2 + (variant % 2);
  for (let i = 0; i < pebbleCount; i++) {
    const px0 = 4 + Math.floor(rand() * 18);
    const py0 = Math.max(topOffset + 2, 5 + Math.floor(rand() * 18));
    const pw = 2 + (i % 2);
    const ph = 2;
    if (py0 + ph >= 26) continue;
    drawClod(ctx, px0, py0, pw, ph, pebbleBody, pebbleHi, pebbleSh, loamShadow);
  }

  // Fine organic root wisps & subtle micro-mineral flecks
  const rx = 5 + ((variant * 7) % 15);
  const ry = Math.max(topOffset + 2, 5 + ((variant * 5) % 9));
  px(ctx, rx, ry, rootCol);
  px(ctx, rx + 1, ry + 1, rootCol);
  px(ctx, rx + 1, ry + 2, loamWarm);
  px(ctx, rx + 2, ry + 3, loamShadow);

  for (let i = 0; i < 14; i++) {
    const sx = 3 + Math.floor(rand() * 24);
    const sy = Math.max(topOffset + 2, 3 + Math.floor(rand() * 23));
    px(ctx, sx, sy, rand() > 0.55 ? loamHi : loamShadow);
  }
}

/**
 * Brand-new fractured stone block (Rock 501, Frost Rock 726, Rock BG 538, Rugged Cave 748).
 * Irregular interlocking polygon-style slabs with angled cleavage bevels and quartz flecks.
 */
// Fixed periodic Voronoi cell centers on the 30x30 torus for 100% seamless stone merging
const SEAMLESS_CRAG_CELLS: ReadonlyArray<readonly [number, number, number]> = [
  [5, 4, 0.04],
  [18, 3, -0.03],
  [27, 8, 0.02],
  [9, 13, -0.04],
  [21, 14, 0.03],
  [3, 21, -0.02],
  [15, 22, 0.05],
  [26, 25, -0.05],
  [11, 28, -0.01],
];

function drawFracturedCragStone30(
  ctx: CanvasRenderingContext2D,
  palette: {
    base: string;
    hi: string;
    spec: string;
    sh: string;
    crevice: string;
    fleck: string;
  },
  out: string,
  variant: number,
  recessed = false,
  frostDust?: string,
  seamless = false
): void {
  const { base, hi, spec, sh, crevice, fleck } = palette;
  if (seamless) {
    // Periodic toroidal Voronoi fractured rock plates — zero horizontal/vertical seams across any edge or variant
    const cellBodies = SEAMLESS_CRAG_CELLS.map((c) => shadeHex(base, c[2]));
    const cellHis = SEAMLESS_CRAG_CELLS.map((c) => shadeHex(hi, c[2] * 0.5));
    const cellShs = SEAMLESS_CRAG_CELLS.map((c) => shadeHex(sh, c[2] * 0.6));
    const cellCrevice = recessed ? mixHex(sh, crevice, 0.65) : mixHex(sh, crevice, 0.8);

    for (let y = 0; y < 30; y++) {
      for (let x = 0; x < 30; x++) {
        let best = 0;
        let d1 = 999;
        let d2 = 999;
        let bestDx = 0;
        let bestDy = 0;
        for (let i = 0; i < SEAMLESS_CRAG_CELLS.length; i++) {
          const [cx, cy] = SEAMLESS_CRAG_CELLS[i];
          let dx = x - cx;
          if (dx > 15) dx -= 30;
          else if (dx < -15) dx += 30;
          let dy = y - cy;
          if (dy > 15) dy -= 30;
          else if (dy < -15) dy += 30;
          const d = Math.hypot(dx, dy);
          if (d < d1) {
            d2 = d1;
            d1 = d;
            best = i;
            bestDx = dx;
            bestDy = dy;
          } else if (d < d2) {
            d2 = d;
          }
        }
        const edgeGap = d2 - d1;
        if (edgeGap < 0.85) {
          px(ctx, x, y, cellCrevice);
        } else if (edgeGap < 1.85) {
          px(ctx, x, y, bestDx + bestDy < 0 ? cellHis[best] : cellShs[best]);
        } else {
          px(ctx, x, y, cellBodies[best]);
        }
      }
    }

    // Subtle interior-only cleavage facets & mineral flecks per variant (never touching perimeter)
    const rand = prng(7703 + variant * 193);
    for (let i = 0; i < 6; i++) {
      const fx = 4 + Math.floor(rand() * 21);
      const fy = 4 + Math.floor(rand() * 21);
      rect(ctx, fx, fy, 2, 1, hi);
      px(ctx, fx + 1, fy + 1, sh);
      if (!recessed && rand() > 0.35) {
        px(ctx, 4 + Math.floor(rand() * 22), 4 + Math.floor(rand() * 22), fleck);
      }
    }
    if (frostDust) {
      px(ctx, 6 + variant * 2, 6, frostDust);
      px(ctx, 19 - variant, 12, frostDust);
      px(ctx, 10 + variant, 20, spec);
    }
    return;
  }

  sculptedShell30(ctx, crevice, hi, sh, out, recessed);

  // 4 hand-composed interlocking irregular stone layouts (one per variant)
  const layouts: ReadonlyArray<ReadonlyArray<readonly [number, number, number, number, number]>> = [
    [
      [1, 1, 13, 9, 0.04],
      [15, 1, 14, 11, -0.03],
      [1, 11, 10, 9, -0.05],
      [12, 13, 17, 8, 0.02],
      [1, 21, 16, 8, 0.03],
      [18, 22, 11, 7, -0.06],
    ],
    [
      [1, 1, 17, 8, -0.02],
      [19, 1, 10, 12, 0.05],
      [1, 10, 11, 10, 0.04],
      [13, 10, 5, 9, -0.06],
      [19, 14, 10, 7, -0.03],
      [1, 21, 14, 8, -0.04],
      [16, 22, 13, 7, 0.03],
    ],
    [
      [1, 1, 10, 11, 0.03],
      [12, 1, 17, 9, -0.04],
      [1, 13, 15, 8, -0.02],
      [17, 11, 12, 10, 0.05],
      [1, 22, 11, 7, 0.02],
      [13, 22, 16, 7, -0.05],
    ],
    [
      [1, 1, 15, 10, -0.04],
      [17, 1, 12, 8, 0.04],
      [1, 12, 12, 8, 0.03],
      [14, 10, 15, 10, -0.03],
      [1, 21, 18, 8, -0.02],
      [20, 21, 9, 8, 0.05],
    ],
  ];

  const stones = layouts[variant % layouts.length];
  const rand = prng(7703 + variant * 193);

  for (let i = 0; i < stones.length; i++) {
    const [sx, sy, sw, shH, shadeOff] = stones[i];
    const body = shadeHex(base, shadeOff);
    const sHi = shadeHex(hi, shadeOff * 0.5);
    const sSh = shadeHex(sh, shadeOff * 0.6);
    drawSculptedStone(ctx, sx, sy, sw, shH, body, sHi, spec, sSh, crevice, !recessed);

    // Subtle internal cleavage facet & tiny mineral fleck
    if (sw >= 8 && shH >= 6) {
      const fx = sx + 2 + Math.floor(rand() * (sw - 5));
      const fy = sy + 2 + Math.floor(rand() * (shH - 4));
      rect(ctx, fx, fy, 2, 1, sHi);
      px(ctx, fx + 1, fy + 1, sSh);
      if (!recessed && rand() > 0.42) {
        px(ctx, sx + 2 + Math.floor(rand() * (sw - 4)), sy + 2 + Math.floor(rand() * (shH - 4)), fleck);
      }
    }
    if (frostDust && sy <= 3) {
      rect(ctx, sx, sy, sw - 1, 2, frostDust);
      px(ctx, sx + 1, sy, '#ffffff');
    }
  }
}

/**
 * Brand-new running-bond ashlar/kiln brick masonry (Bricks 511, Red Bricks 529, Cave BG 503).
 */
function drawSculptedMasonry30(
  ctx: CanvasRenderingContext2D,
  palette: {
    bricks: readonly [string, string, string];
    mortar: string;
    mortarDeep: string;
    out: string;
  },
  variant: number,
  opts?: { recessed?: boolean; rows?: number; weathered?: boolean; seamless?: boolean }
): void {
  const { bricks, mortar, mortarDeep, out } = palette;
  const seamless = Boolean(opts?.seamless);
  const rows = seamless ? 5 : (opts?.rows ?? 4);
  const recessed = Boolean(opts?.recessed);
  const outLit = selectOutlineColor(bricks[0], true, out);
  const outDark = selectOutlineColor(bricks[0], false, out);

  if (seamless) {
    rect(ctx, 0, 0, 30, 30, mortar);
  } else {
    rect(ctx, 0, 0, 30, 30, outDark);
    if (!recessed) {
      rect(ctx, 0, 0, 29, 1, outLit);
      rect(ctx, 0, 0, 1, 29, outLit);
    }
    rect(ctx, 1, 1, 28, 28, mortar);
  }

  const start = seamless ? 0 : 1;
  const end = seamless ? 30 : 29;
  const rand = prng(5110 + variant * 211 + rows * 31);
  const rowH = seamless ? 6 : Math.floor(28 / rows);

  for (let r = 0; r < rows; r++) {
    const by = start + r * rowH;
    const bh = seamless ? 5 : (r === rows - 1 ? 28 - by : rowH - 1);
    if (bh <= 1) continue;

    // Locked exact-divisor running bond in seamless mode so bricks wrap continuously across tile edges
    const pitch = seamless ? 15 : (rows <= 4 ? 14 : 10);
    const baseOffset = seamless
      ? (r % 2 === 0 ? 0 : 7)
      : (r % 2 === 0 ? 0 : 7) + ((variant * 3) % 6);

    for (let bx = start - (baseOffset % pitch); bx < end; bx += pitch) {
      const x0 = Math.max(start, bx);
      const x1 = Math.min(end, bx + pitch - 1);
      const bw = x1 - x0;
      if (bw <= 0) continue;

      const base = bricks[Math.floor(rand() * bricks.length)];
      const body = hueShiftHex(base, (rand() - 0.5) * 6, 0, (rand() - 0.5) * 0.04);
      const hi = hueShiftHex(body, 8, -0.05, 0.14);
      const spec = hueShiftHex(body, 10, -0.08, 0.22);
      const sh = hueShiftHex(body, -14, 0.08, -0.14);
      const deep = hueShiftHex(body, -18, 0.1, -0.22);

      if (seamless) {
        rect(ctx, x0, by, bw, bh, body);
        rect(ctx, x0, by, bw, 1, hi);
        if (bx >= start) rect(ctx, x0, by, 1, bh, hi);
        if (bw >= 5) rect(ctx, x0 + 1, by, Math.min(4, bw - 3), 1, spec);
        rect(ctx, x0, by + bh - 1, bw, 1, sh);
        if (bx + pitch - 1 <= end) {
          rect(ctx, x0 + bw - 1, by, 1, bh, sh);
          px(ctx, x0 + bw - 1, by + bh - 1, deep);
        }
      } else {
        drawSculptedStone(ctx, x0, by, bw, bh, body, hi, spec, sh, deep, !recessed && bw >= 7);
      }

      // Cast mortar recess line below brick course
      if (by + bh < end) {
        rect(ctx, x0, by + bh, bw, 1, mortarDeep);
      }

      // Weathering pits or hairline chisel crack
      if (opts?.weathered && bw >= 6 && bh >= 4 && rand() > 0.55) {
        const cx = x0 + 2 + Math.floor(rand() * (bw - 4));
        const cy = by + 1 + Math.floor(rand() * (bh - 3));
        px(ctx, cx, cy, deep);
        px(ctx, cx + 1, cy + 1, sh);
      }
    }
  }
}

/**
 * Brand-new tongue-and-groove hand-planed wood planks (Wood 510, Wood BG 537).
 */
function drawCraftedTimber30(
  ctx: CanvasRenderingContext2D,
  palette: {
    planks: readonly [string, string, string];
    hi: string;
    spec: string;
    sh: string;
    groove: string;
    nail: string;
  },
  out: string,
  variant: number,
  opts?: { vertical?: boolean; recessed?: boolean; seamless?: boolean }
): void {
  const { planks, hi, spec, sh, groove, nail } = palette;
  const recessed = Boolean(opts?.recessed);
  const seamless = Boolean(opts?.seamless);
  sculptedShell30(ctx, planks[0], hi, sh, out, recessed, seamless);

  const rand = prng(5100 + variant * 179);

  if (opts?.vertical) {
    const splits = seamless ? [0, 6, 12, 18, 24, 30] : [1, 8, 15, 22, 29];
    for (let i = 0; i < splits.length - 1; i++) {
      const x0 = splits[i];
      const w = splits[i + 1] - x0 - 1;
      const body = planks[(seamless ? i : i + variant) % planks.length];
      const y0 = seamless ? 0 : 1;
      const spanH = seamless ? 30 : 28;
      rect(ctx, x0, y0, w, spanH, body);
      rect(ctx, x0, y0, 1, spanH, mixHex(body, hi, 0.45));
      rect(ctx, x0 + w - 1, y0, 1, spanH, mixHex(body, sh, 0.55));
      rect(ctx, x0 + w, y0, 1, spanH, groove);

      // Subtle vertical wood grain waves & knots
      for (let y = 2; y < 28; y++) {
        const g = Math.sin(y * 0.42 + i * 2.1 + variant);
        if (g > 0.65 && w >= 4) px(ctx, x0 + 2, y, mixHex(body, hi, 0.35));
        if (g < -0.65 && w >= 5) px(ctx, x0 + 3, y, mixHex(body, sh, 0.4));
      }
      // Staggered cross end-joint (kept inside 6..23)
      const jy = 6 + ((i * 9 + variant * 7) % 18);
      rect(ctx, x0, jy, w, 1, groove);
      rect(ctx, x0 + 1, jy + 1, Math.max(1, w - 2), 1, mixHex(body, hi, 0.3));
    }
  } else {
    const rows = seamless ? [0, 6, 12, 18, 24, 30] : [1, 8, 15, 22, 29];
    const x0 = seamless ? 0 : 1;
    const spanW = seamless ? 30 : 28;
    for (let i = 0; i < rows.length - 1; i++) {
      const y0 = rows[i];
      const h = rows[i + 1] - y0 - 1;
      const body = planks[(seamless ? i : i + variant) % planks.length];
      const pHi = hueShiftHex(body, 8, -0.05, 0.13);
      const pSh = hueShiftHex(body, -14, 0.08, -0.14);

      rect(ctx, x0, y0, spanW, h, body);
      rect(ctx, x0, y0, spanW, 1, pHi);
      if (!seamless) rect(ctx, 2, y0, 11, 1, mixHex(pHi, spec, 0.5));
      rect(ctx, x0, y0 + h - 1, spanW, 1, pSh);
      if (y0 + h < (seamless ? 30 : 29)) {
        rect(ctx, x0, y0 + h, spanW, 1, groove);
      }

      // Staggered plank butt-joint + forged iron brad nails (kept inside 6..23)
      const jx = 6 + ((i * 11 + variant * 5) % 18);
      rect(ctx, jx, y0, 1, h, groove);
      px(ctx, jx + 1, y0 + 1, pHi);
      if (jx - 2 >= 2) {
        px(ctx, jx - 2, y0 + 1, nail);
        px(ctx, jx - 2, y0 + Math.max(1, h - 2), nail);
      }
      if (jx + 2 <= 27) {
        px(ctx, jx + 2, y0 + 1, nail);
        px(ctx, jx + 2, y0 + Math.max(1, h - 2), nail);
      }

      // Natural sweeping wood grain streaks & occasional warm oval knot
      for (let k = 0; k < 4; k++) {
        const gx = 3 + Math.floor(rand() * 19);
        const gy = y0 + 1 + Math.floor(rand() * Math.max(1, h - 2));
        if (Math.abs(gx - jx) < 3) continue;
        rect(ctx, gx, gy, 3 + Math.floor(rand() * 4), 1, rand() > 0.5 ? pHi : pSh);
      }
      if ((i + variant) % 3 === 1 && h >= 5) {
        const kx = jx > 15 ? 5 + (variant % 4) : 20 + (variant % 4);
        rect(ctx, kx, y0 + 2, 3, 2, pSh);
        px(ctx, kx + 1, y0 + 2, groove);
        px(ctx, kx, y0 + 1, pHi);
      }
    }
  }
}

/**
 * Brand-new wind-sculpted golden silica sand / desert sand (504, 700).
 */
function drawWindRippledSand30(
  ctx: CanvasRenderingContext2D,
  base: string,
  hi: string,
  sh: string,
  out: string,
  variant: number,
  seamless = false
): void {
  const spec = hueShiftHex(hi, 6, -0.08, 0.14);
  const deep = hueShiftHex(sh, -12, 0.08, -0.14);
  sculptedShell30(ctx, base, hi, sh, out, false, seamless);

  const phase = variant * 1.45;
  const start = seamless ? 0 : 2;
  const end = seamless ? 30 : 28;
  for (let y = start; y < end; y++) {
    for (let x = start; x < end; x++) {
      const ripple = seamless
        ? Math.sin((y / 30) * Math.PI * 2 * 3 + Math.sin((x / 30) * Math.PI * 2) * 1.15)
        : Math.sin(y * 0.62 + Math.sin((x + variant * 6) * 0.22 + phase) * 1.65);
      if (ripple > 0.68) {
        px(ctx, x, y, hi);
      } else if (ripple > 0.42 && (x + y) % 3 === 0) {
        px(ctx, x, y, mixHex(base, hi, 0.55));
      } else if (ripple < -0.58) {
        px(ctx, x, y, sh);
      } else if (ripple < -0.82) {
        px(ctx, x, y, deep);
      }
    }
  }

  // Sunlit silica quartz sparkles & subtle shell/pebble grains
  const rand = prng(5040 + variant * 151);
  for (let i = 0; i < 12; i++) {
    const sx = 3 + Math.floor(rand() * 24);
    const sy = 3 + Math.floor(rand() * 24);
    px(ctx, sx, sy, i < 5 ? spec : deep);
  }
}

/**
 * Brand-new stratified sedimentary stone (Red Sandstone 701, Hardpan 702, Permafrost 723, Limestone 740, Shale 741).
 */
function drawSedimentaryStrata30(
  ctx: CanvasRenderingContext2D,
  base: string,
  hi: string,
  sh: string,
  out: string,
  variant: number,
  opts?: { iceVeins?: boolean; flaky?: boolean; seamless?: boolean }
): void {
  const seamless = Boolean(opts?.seamless);
  const spec = hueShiftHex(hi, 6, -0.05, 0.12);
  const deep = hueShiftHex(sh, -14, 0.08, -0.12);
  sculptedShell30(ctx, base, hi, sh, out, false, seamless);

  const bandHeights = seamless
    ? (opts?.flaky ? [5, 4, 5, 4, 6, 6] : [6, 5, 7, 6, 6])
    : (opts?.flaky ? [4, 3, 5, 3, 4, 4, 5] : [6, 5, 7, 5, 5]);
  const rand = prng(7010 + variant * 223);
  const xStart = seamless ? 0 : 1;
  const xEnd = seamless ? 30 : 29;
  const yMax = seamless ? 30 : 28;
  let y = seamless ? 0 : 1;
  for (let i = 0; i < bandHeights.length && y < yMax; i++) {
    const h = Math.min(bandHeights[seamless ? i : (i + variant) % bandHeights.length], yMax - y);
    const tone = i % 3 === 0 ? base : i % 3 === 1 ? mixHex(base, hi, 0.3) : mixHex(base, sh, 0.28);
    const bHi = hueShiftHex(tone, 6, -0.04, 0.12);
    const bSh = hueShiftHex(tone, -12, 0.06, -0.12);

    // Gently stepped sedimentary shelf contour (30px-periodic in seamless mode)
    for (let x = xStart; x < xEnd; x++) {
      const undul = seamless
        ? Math.round(Math.sin((x / 30) * Math.PI * 2 + i * 1.2) * 0.6)
        : Math.round(Math.sin((x + variant * 5 + i * 7) * 0.28) * 0.65);
      const ry = Math.max(seamless ? 0 : 1, Math.min(yMax - 1, y + undul));
      rect(ctx, x, ry, 1, Math.min(h, yMax - ry), tone);
      px(ctx, x, ry, bHi);
      if (ry + h - 1 < yMax) px(ctx, x, ry + h - 1, bSh);
    }

    // Vertical fracture crack inside strata bed
    const cx = 4 + Math.floor(rand() * 21);
    rect(ctx, cx, y + 1, 1, Math.max(1, h - 1), deep);
    px(ctx, cx + 1, y + 1, spec);

    if (opts?.iceVeins && i % 2 === 1) {
      const ix = 3 + ((variant * 7 + i * 5) % 14);
      rect(ctx, ix, y + 1, 8, 1, '#bae6fd');
      rect(ctx, ix + 1, y + 1, 4, 1, '#f0f9ff');
    }

    y += h;
  }
}

/**
 * Brand-new translucent faceted glacier ice (Glacier Ice 722, Blue Ice 725).
 */
function drawFacetedIce30(
  ctx: CanvasRenderingContext2D,
  base: string,
  hi: string,
  sh: string,
  out: string,
  variant: number,
  seamless = false
): void {
  const deep = hueShiftHex(sh, 10, 0.08, -0.12);
  sculptedShell30(ctx, base, hi, sh, out, false, seamless);

  if (!seamless) {
    // Sculpted crystalline internal facet wedges
    for (let y = 2; y < 28; y++) {
      for (let x = 2; x < 28; x++) {
        const d = x + y + variant * 3;
        if (d < 16) {
          px(ctx, x, y, mixHex(base, hi, 0.35));
        } else if (d > 40) {
          px(ctx, x, y, mixHex(base, sh, 0.45));
        }
      }
    }
  } else {
    // Seamless soft diagonal refraction band wrapping smoothly
    for (let y = 0; y < 30; y++) {
      for (let x = 0; x < 30; x++) {
        const w = Math.sin(((x + y) / 30) * Math.PI * 2);
        if (w > 0.62) px(ctx, x, y, mixHex(base, hi, 0.25));
        else if (w < -0.62) px(ctx, x, y, mixHex(base, sh, 0.28));
      }
    }
  }

  // Sharp internal ice fracture lines & diagonal sky refraction bands
  const shift = (variant * 3) % 8;
  line(ctx, 4 + shift, 13, 13 + shift, 4, '#ffffff', 2);
  line(ctx, 6 + shift, 15, 15 + shift, 6, hi, 1);
  line(ctx, 13, 25 - (variant % 4), 25, 13 - (variant % 4), '#e0f2fe', 2);
  line(ctx, 8, 22, 16, 17, deep, 1);
  line(ctx, 16, 17, 22, 20, sh, 1);

  // Tiny trapped glacial air bubbles
  const rand = prng(7220 + variant * 131);
  for (let i = 0; i < 6; i++) {
    const bx = 4 + Math.floor(rand() * 21);
    const by = 4 + Math.floor(rand() * 21);
    px(ctx, bx, by, '#ffffff');
    px(ctx, bx + 1, by + 1, sh);
  }
}

/**
 * Brand-new Rift Stone & 8 Canonical Ore Veins (789..798).
 */
function drawRiftBasaltHost30(
  ctx: CanvasRenderingContext2D,
  out: string,
  variant: number,
  seamless = false
): void {
  drawFracturedCragStone30(
    ctx,
    {
      base: '#333b4a',
      hi: '#566278',
      spec: '#7c8ba6',
      sh: '#1d222d',
      crevice: '#11151e',
      fleck: '#64748b',
    },
    out,
    variant,
    false,
    undefined,
    seamless
  );
}

/**
 * Brand-new Builders Mix & Wooden Platforms (517, 600..609).
 */
function drawCraftedPlatform30(
  ctx: CanvasRenderingContext2D,
  base: string,
  hi: string,
  sh: string,
  out: string,
  variant: number,
  isTimber = false,
  seamless = false
): void {
  const outLit = selectOutlineColor(base, true, out);
  const outDark = selectOutlineColor(base, false, out);
  const spec = hueShiftHex(hi, 6, -0.06, 0.14);
  const deep = hueShiftHex(sh, -16, 0.08, -0.14);
  const iron = isTimber ? '#334155' : hueShiftHex(sh, 10, -0.08, -0.18);
  const ironHi = isTimber ? '#94a3b8' : mixHex(hi, '#e2e8f0', 0.4);
  const sx = seamless ? 0 : 1;
  const sw = seamless ? 30 : 28;

  // 1. Main sculpted walkable top deck slab (y = 0..9)
  rect(ctx, 0, 0, 30, 10, outDark);
  rect(ctx, 0, 0, seamless ? 30 : 29, 1, outLit);
  if (!seamless) rect(ctx, 0, 0, 1, 9, outLit);
  rect(ctx, sx, 1, sw, 8, base);
  // Crisp sunlit top plank bevel + specular catch
  rect(ctx, sx, 1, sw, 2, hi);
  if (!seamless) rect(ctx, 2, 1, 13, 1, spec);
  // Lower deck shadow fold + underside lip
  rect(ctx, sx, 7, sw, 2, sh);
  rect(ctx, sx, 8, sw, 1, deep);

  // Individual plank/slab joints along deck (locked in seamless mode)
  const shift = seamless ? 0 : (variant * 2) % 6;
  for (let gx = (seamless ? 3 : 4) + shift; gx < (seamless ? 29 : 27); gx += (seamless ? 6 : 7)) {
    rect(ctx, gx, 1, 1, 7, deep);
    px(ctx, gx + 1, 2, spec);
    if (gx - 1 >= 0) px(ctx, gx - 1, 4, iron);
  }

  // 2. Sculpted riveted corner corbel brackets & angled knee struts (y = 10..17)
  // Left corbel bracket
  rect(ctx, 2, 9, 5, 4, outDark);
  rect(ctx, 3, 10, 3, 2, iron);
  px(ctx, 3, 10, ironHi);
  line(ctx, 4, 11, 10, 17, outDark, 4);
  line(ctx, 4, 11, 10, 17, sh, 2);
  line(ctx, 4, 10, 9, 15, hi, 1);

  // Right corbel bracket
  rect(ctx, 23, 9, 5, 4, outDark);
  rect(ctx, 24, 10, 3, 2, iron);
  px(ctx, 24, 10, ironHi);
  line(ctx, 25, 11, 19, 17, outDark, 4);
  line(ctx, 25, 11, 19, 17, deep, 2);
  line(ctx, 25, 10, 20, 15, base, 1);

  // Subtle center underside truss bar for architectural rigidity
  rect(ctx, 11, 10, 8, 2, outDark);
  rect(ctx, 12, 10, 6, 1, sh);
}

// ============================================================================
// Master Brand-New Block Dispatcher
// ============================================================================

export function drawRedesignedBlock30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def: ItemDef | undefined,
  out: string = THEME.ink.outline,
  variant = 0,
  seamless = false
): boolean {
  const v = ((variant % 4) + 4) % 4;
  const p = def?.colorPrimary ?? '#64748b';
  const s = def?.colorSecondary ?? '#334155';
  const a = def?.colorAccent ?? '#cbd5e1';

  switch (itemId) {
    // =========================================================================
    // NATURAL TERRAIN & BEDROCK
    // =========================================================================
    case 10: {
      // Abyssal Bedrock — Interlocking volcanic-obsidian tectonic armor plates with deep indigo fault lines
      drawFracturedCragStone30(
        ctx,
        {
          base: '#1e2436',
          hi: '#3b4766',
          spec: '#6375a3',
          sh: '#111524',
          crevice: '#070912',
          fleck: '#6366f1',
        },
        out,
        v,
        false,
        undefined,
        seamless
      );
      // Subtle abyssal violet mineral sparks tucked inside tectonic faults
      px(ctx, 7 + v * 3, 10, '#818cf8');
      px(ctx, 21 - v * 2, 20, '#4f46e5');
      return true;
    }

    case 500: {
      // Dirt — Brand-new layered warm loam with sculpted clods, river pebbles & root filaments
      drawLayeredLoam30(ctx, out, v, 1, seamless);
      return true;
    }

    case 501: {
      // Rock — Brand-new irregular fractured crag limestone-slate with quartz flecks
      drawFracturedCragStone30(
        ctx,
        {
          base: '#647082',
          hi: '#93a1b5',
          spec: '#cbd5e1',
          sh: '#3f4959',
          crevice: '#222834',
          fleck: '#e2e8f0',
        },
        out,
        v,
        false,
        undefined,
        seamless
      );
      return true;
    }

    case 502: {
      // Lava — Incandescent flowing magma rivers weaving between cooling dark basalt crust plates
      if (seamless) {
        rect(ctx, 0, 0, 30, 30, '#c2410c');
      } else {
        rect(ctx, 0, 0, 30, 30, '#431407');
        rect(ctx, 1, 1, 28, 28, '#c2410c');
      }
      const start = seamless ? 0 : 1;
      const end = seamless ? 30 : 29;
      const phase = v * 1.3;
      for (let y = start; y < end; y++) {
        for (let x = start; x < end; x++) {
          const flow = seamless
            ? Math.sin(((x / 30) * 2 + (y / 30)) * Math.PI * 2) +
              Math.cos(((y / 30) * 2 - (x / 30)) * Math.PI * 2)
            : Math.sin((x + v * 4) * 0.32 + y * 0.22 + phase) +
              Math.cos((y - v * 3) * 0.36 - x * 0.24);
          if (flow > 1.12) px(ctx, x, y, '#fef9c3');
          else if (flow > 0.62) px(ctx, x, y, '#facc15');
          else if (flow > 0.12) px(ctx, x, y, '#f97316');
          else if (flow > -0.65) px(ctx, x, y, '#dc2626');
          else if (flow > -1.05) px(ctx, x, y, '#7c2d12');
          else px(ctx, x, y, '#291510');
        }
      }
      // Crisp bright magma convection beads
      px(ctx, 7 + v * 3, 7, '#ffffff');
      px(ctx, 20 - v * 2, 18, '#fef08a');
      return true;
    }

    case 504: {
      // Sand — Wind-sculpted golden silica dunes
      drawWindRippledSand30(ctx, '#e2b859', '#f8df96', '#b88934', out, v, seamless);
      return true;
    }

    case 507: {
      // Grass — Brand-new lush meadow turf canopy draping organically over layered loam
      drawLayeredLoam30(ctx, out, v, 8, seamless);
      const gx0 = seamless ? 0 : 1;
      const gw = seamless ? 30 : 28;
      if (!seamless) {
        const grassOutLit = selectOutlineColor('#22c55e', true, out);
        rect(ctx, 0, 0, 29, 1, grassOutLit);
        rect(ctx, 0, 0, 1, 10, grassOutLit);
      }

      // Rich layered sunlit turf cushion (y = 0..7 in seamless, 1..7 when framed)
      rect(ctx, gx0, seamless ? 0 : 1, gw, seamless ? 7 : 6, '#1f9d4b');
      rect(ctx, gx0, seamless ? 0 : 1, gw, 3, '#46cc6b');
      rect(ctx, gx0, seamless ? 0 : 1, gw, 1, '#8ef09a');
      if (!seamless) rect(ctx, 2, 1, 14, 1, '#c7f9cc');

      // Clustered diagonal meadow grass blades & sunlit leaf tips (periodic when seamless)
      for (let x = seamless ? 0 : 2; x < (seamless ? 30 : 28); x += 2) {
        const hMod = seamless ? (x % 3) : ((x * 5 + v * 7) % 3);
        px(ctx, x, 2 + (hMod === 0 ? 0 : 1), '#a7f3d0');
        px(ctx, x + 1, 4, '#15803d');
      }

      // Organic scalloped turf lobes draping over warm earth with dark tucked root shadow
      const lobePattern = [3, 5, 2, 4, 3];
      for (let x = gx0; x < gx0 + gw; x += 2) {
        const lobeH = seamless
          ? lobePattern[Math.floor(x / 2) % lobePattern.length]
          : 2 + ((x * 11 + v * 13) % 5);
        const lobeCol = x % 4 === 0 || x % 4 === 1 ? '#2cb65c' : '#1b8a42';
        rect(ctx, x, 6, 2, lobeH, lobeCol);
        px(ctx, x, 6, '#62e082');
        rect(ctx, x, 6 + lobeH, 2, 1, '#125c2e');
        if (7 + lobeH < 28) {
          rect(ctx, x, 7 + lobeH, 2, 1, '#3b2112');
        }
      }

      // Subtle meadow accent (tiny sunlit clover or dewdrop wildflower on alternate variants)
      if (v === 1) {
        px(ctx, 9, 3, '#fef08a');
        px(ctx, 22, 4, '#ffffff');
      } else if (v === 2) {
        px(ctx, 15, 3, '#f9a8d4');
      } else if (v === 3) {
        px(ctx, 6, 4, '#bae6fd');
        px(ctx, 24, 3, '#fef08a');
      }
      return true;
    }

    case 508: {
      // Lava Rock — Fractured dark basalt scoria inlaid with recessed glowing magma fissures
      drawFracturedCragStone30(
        ctx,
        {
          base: '#2b262c',
          hi: '#4d4550',
          spec: '#6b6070',
          sh: '#18141a',
          crevice: '#0d090e',
          fleck: '#7c2d12',
        },
        out,
        v,
        false,
        undefined,
        seamless
      );
      // Glowing molten lava veins tracing stone fractures
      const ox = (v % 2) * 3;
      const oy = Math.floor(v / 2) * 2;
      line(ctx, 4 + ox, 8 + oy, 14, 14, '#c2410c', 3);
      line(ctx, 14, 14, 24 - ox, 10 + oy, '#ea580c', 2);
      line(ctx, 14, 14, 11 + ox, 24 - oy, '#ea580c', 2);
      line(ctx, 6 + ox, 9 + oy, 14, 14, '#fbbf24', 1);
      line(ctx, 14, 14, 22 - ox, 11 + oy, '#fbbf24', 1);
      rect(ctx, 13, 13, 2, 2, '#fef08a');
      px(ctx, 14, 14, '#ffffff');
      return true;
    }

    case 533: {
      // Hedge — Manicured boxwood topiary cube with sculpted botanical leaf clusters
      sculptedShell30(ctx, '#1b6e3a', '#4ade80', '#0f4725', out, false, seamless);
      const rand = prng(5330 + v * 149);
      const leafTones = ['#15803d', '#16a34a', '#22c55e', '#14532d'];
      for (let i = 0; i < 28; i++) {
        const lx = 3 + Math.floor(rand() * 22);
        const ly = 3 + Math.floor(rand() * 22);
        const col = leafTones[Math.floor(rand() * leafTones.length)];
        rect(ctx, lx, ly, 3, 2, col);
        px(ctx, lx, ly, col === '#14532d' ? '#15803d' : '#4ade80');
        px(ctx, lx + 2, ly + 1, '#0b381d');
      }
      // Sunlit upper-left leaf crown catchlights
      for (let i = 0; i < 6; i++) {
        const hx = 4 + ((i * 5 + v * 3) % 18);
        const hy = 4 + ((i * 3 + v * 2) % 8);
        px(ctx, hx, hy, '#86efac');
      }
      if (v === 2) {
        px(ctx, 10, 12, '#fde047');
        px(ctx, 21, 18, '#f9a8d4');
      }
      return true;
    }

    // =========================================================================
    // MASONRY, WOOD, PAINTED, GLASS, DOORS & PLATFORMS
    // =========================================================================
    case 510: {
      // Wood Block — Hand-planed warm honey-oak tongue-and-groove timber planks
      drawCraftedTimber30(
        ctx,
        {
          planks: ['#b5753a', '#a86932', '#be7e41'],
          hi: '#dfb074',
          spec: '#f5d49e',
          sh: '#7a4920',
          groove: '#472710',
          nail: '#334155',
        },
        out,
        v,
        { seamless }
      );
      return true;
    }

    case 511: {
      // Bricks — Weathered architectural ashlar limestone masonry
      drawSculptedMasonry30(
        ctx,
        {
          bricks: ['#8d98a8', '#7d8898', '#98a3b3'],
          mortar: '#444e5e',
          mortarDeep: '#28303d',
          out,
        },
        v,
        { rows: 4, weathered: true, seamless }
      );
      return true;
    }

    case 529: {
      // Red Bricks — Kiln-fired warm terracotta clay bricks in sand-lime mortar
      drawSculptedMasonry30(
        ctx,
        {
          bricks: ['#c44b3b', '#b33f31', '#cf5846'],
          mortar: '#cbbba6',
          mortarDeep: '#8c7a66',
          out,
        },
        v,
        { rows: 5, weathered: true, seamless }
      );
      return true;
    }

    case 517: {
      // Wooden Platform — Iron-braced sunlit oak deck bridge
      drawCraftedPlatform30(ctx, '#b5753a', '#e6b87a', '#78461e', out, v, true, seamless);
      return true;
    }

    case 532: {
      // Sculpted Meadow Berry Bush — Lush layered 2.5D foliage dome with sunlit leaf clusters & wild berries
      if (seamless) {
        rect(ctx, 0, 0, 30, 30, '#235e34');
      } else {
        const outLit = selectOutlineColor('#2d7a42', true, out);
        const outDark = selectOutlineColor('#143a22', false, out);
        rect(ctx, 0, 0, 30, 30, outDark);
        rect(ctx, 0, 0, 29, 1, outLit);
        rect(ctx, 0, 0, 1, 29, outLit);
        rect(ctx, 1, 1, 28, 28, '#235e34');
      }
      // Deep leafy shadowed interior recesses
      if (!seamless) {
        rect(ctx, 2, 18, 26, 10, '#184426');
        rect(ctx, 1, 26, 28, 3, '#10301b');
      }
      // Layered sunlit canopy leaf puffs
      const puffs: Array<[number, number, number, number, string, string]> = [
        [2, 2, 11, 9, '#398f4d', '#68c46a'],
        [13, 2, 12, 8, '#328245', '#5eb861'],
        [4, 9, 11, 9, '#2c753e', '#54ad59'],
        [15, 8, 12, 10, '#276b38', '#4ea353'],
        [2, 16, 10, 9, '#215c31', '#3f8f49'],
        [12, 17, 13, 9, '#1c502b', '#388242'],
      ];
      for (const [bx, by, bw, bh, mid, lit] of puffs) {
        const sx = seamless ? Math.min(26 - bw, Math.max(3, (bx + v * 2) % 16 + 3)) : (bx + v * 2) % 18 + 1;
        rect(ctx, sx, by, bw, bh, mid);
        rect(ctx, sx, by, bw - 1, 2, lit);
        rect(ctx, sx + 1, by, Math.max(2, bw - 5), 1, '#9be88c');
        rect(ctx, sx, by + bh - 1, bw, 1, '#12361e');
      }
      // Subtle ruby wildflower/berry accents per variant
      const berries: Array<[number, number]> = [
        [6 + v, 7],
        [21 - v, 11],
        [11 + v, 20],
        [22 - v, 22],
      ];
      for (const [rx, ry] of berries) {
        rect(ctx, rx, ry, 2, 2, '#be123c');
        px(ctx, rx, ry, '#fda4af');
      }
      return true;
    }

    case 558: {
      // Plowed Dirt Soil — Rich moist furrowed farm loam with sculpted 2.5D ridge rows
      sculptedShell30(ctx, '#5c3822', '#8f5d3b', '#341d10', out, false, seamless);
      // 4 deep sculpted horizontal planting furrows with sunlit crests & cool damp troughs
      const ridgeOffsets = seamless ? [0, 7, 15, 22] : [2, 9, 16, 23];
      const rx0 = seamless ? 0 : 2;
      const rw = seamless ? 30 : 26;
      for (let i = 0; i < ridgeOffsets.length; i++) {
        const ry = ridgeOffsets[i];
        const rh = seamless ? (i % 2 === 0 ? 7 : 8) : (i === 3 ? 5 : 6);
        rect(ctx, rx0, ry, rw, rh, '#5a3620');
        // Sunlit tilled crown ridge
        rect(ctx, rx0, ry, rw, 2, '#7d4e30');
        if (!seamless) rect(ctx, 3 + ((v + i) % 3), ry, 18, 1, '#9c6844');
        // Deep damp furrow trough shadow
        rect(ctx, rx0, ry + rh - 2, rw, 2, '#3b2112');
        rect(ctx, rx0, ry + rh - 1, rw, 1, '#26140a');
      }
      // Tilled soil clods & tiny organic humus specks (varied deterministically across v=0..3)
      const rand = prng(5580 + v * 113);
      for (let i = 0; i < 20; i++) {
        const cx = 3 + Math.floor(rand() * 23);
        const cy = 3 + Math.floor(rand() * 23);
        px(ctx, cx, cy, rand() > 0.5 ? '#a4704a' : '#2c170c');
      }
      return true;
    }

    case 518:
    case 519:
    case 520:
    case 521:
    case 522:
    case 523:
    case 524:
    case 526:
    case 534:
    case 535: {
      // Painted Architectural Enamel Tiles — Studio-grade beveled glazed blocks with subtle mitered inner tray
      const ramp = deriveColorRamp(p);
      const hi = hueShiftHex(ramp.base, 8, -0.05, 0.16);
      const spec = hueShiftHex(ramp.base, 10, -0.08, 0.25);
      const sh = hueShiftHex(ramp.base, -14, 0.08, -0.15);
      const deep = hueShiftHex(ramp.base, -18, 0.1, -0.24);
      const inner = shadeHex(ramp.base, v % 2 === 0 ? -0.03 : 0.02);

      sculptedShell30(ctx, ramp.base, hi, sh, out, false, seamless);
      if (seamless) {
        // Continuous satin enamel surface with subtle soft sheen — no dark inner miter box across merged walls
        const sx = 7 + (v % 2);
        line(ctx, sx, 13, 13, sx, mixHex(ramp.base, spec, 0.45), 1);
        line(ctx, sx + 2, 14, 14, sx + 2, mixHex(ramp.base, hi, 0.35), 1);
        return true;
      }
      // Crisp 45deg chamfer miter frame lines
      rect(ctx, 4, 4, 22, 22, inner);
      rect(ctx, 4, 4, 22, 1, sh);
      rect(ctx, 4, 4, 1, 22, sh);
      rect(ctx, 4, 25, 22, 1, hi);
      rect(ctx, 25, 4, 1, 22, hi);
      // Inner raised pillow highlight
      rect(ctx, 5, 5, 20, 1, mixHex(inner, hi, 0.55));
      rect(ctx, 5, 5, 1, 20, mixHex(inner, hi, 0.45));
      rect(ctx, 5, 24, 20, 1, mixHex(inner, sh, 0.45));
      // Subtle diagonal glaze sheen
      const sx = 7 + (v % 2);
      line(ctx, sx, 13, 13, sx, spec, 1);
      line(ctx, sx + 2, 14, 14, sx + 2, hi, 1);
      // Recessed micro corner architectural pins
      for (const [rx, ry] of [[2, 2], [26, 2], [2, 26], [26, 26]] as const) {
        px(ctx, rx, ry, deep);
        px(ctx, rx + 1, ry + 1, hi);
      }
      return true;
    }

    case 506:
    case 527: {
      // Glass Pane (506) & Glass Block (527) — Crisp translucent beveled crystal window
      if (seamless) {
        ctx.clearRect(0, 0, 30, 30);
        rect(ctx, 0, 0, 30, 30, itemId === 506 ? 'rgba(125, 211, 252, 0.24)' : 'rgba(186, 230, 253, 0.30)');
        line(ctx, 5, 11, 11, 5, 'rgba(255, 255, 255, 0.52)', 1);
        line(ctx, 18, 24, 24, 18, 'rgba(224, 242, 254, 0.40)', 1);
        return true;
      }
      const frameBase = itemId === 506 ? '#476885' : '#5882a6';
      const frameHi = '#bae6fd';
      const frameSh = '#1e3a5f';
      const outLit = selectOutlineColor(frameBase, true, out);
      const outDark = selectOutlineColor(frameSh, false, out);

      // Clean outer anodized/lead frame
      rect(ctx, 0, 0, 30, 30, outDark);
      rect(ctx, 0, 0, 29, 1, outLit);
      rect(ctx, 0, 0, 1, 29, outLit);
      rect(ctx, 1, 1, 28, 28, frameBase);
      rect(ctx, 1, 1, 28, 1, frameHi);
      rect(ctx, 1, 1, 1, 28, frameHi);
      rect(ctx, 1, 28, 28, 1, frameSh);
      rect(ctx, 28, 1, 1, 28, frameSh);

      // Clear translucent glass interior
      ctx.clearRect(3, 3, 24, 24);
      rect(ctx, 3, 3, 24, 24, itemId === 506 ? 'rgba(125, 211, 252, 0.24)' : 'rgba(186, 230, 253, 0.30)');
      // Inner recessed bevel rim on glass
      rect(ctx, 3, 3, 24, 1, 'rgba(224, 242, 254, 0.65)');
      rect(ctx, 3, 3, 1, 24, 'rgba(224, 242, 254, 0.5)');
      rect(ctx, 3, 26, 24, 1, 'rgba(14, 116, 144, 0.45)');

      if (itemId === 506) {
        // Fine sculpted cross mullions
        rect(ctx, 14, 3, 2, 24, frameBase);
        rect(ctx, 14, 3, 1, 24, frameHi);
        rect(ctx, 3, 14, 24, 2, frameBase);
        rect(ctx, 3, 14, 24, 1, frameHi);
      }

      // Crisp angled sky reflection glints
      line(ctx, 5, 11, 11, 5, 'rgba(255, 255, 255, 0.82)', 1);
      line(ctx, 6, 12, 12, 6, 'rgba(224, 242, 254, 0.45)', 1);
      line(ctx, 18, 24, 24, 18, 'rgba(224, 242, 254, 0.55)', 1);
      return true;
    }

    case 525: {
      // Window — Carved oak casement window with stepped stone/timber sill & sunlit sky panes
      const outLit = selectOutlineColor('#9c6230', true, out);
      const outDark = selectOutlineColor('#4a2810', false, out);
      rect(ctx, 1, 1, 28, 25, outDark);
      rect(ctx, 1, 1, 27, 1, outLit);
      rect(ctx, 1, 1, 1, 24, outLit);
      rect(ctx, 2, 2, 26, 23, '#9c6230');
      rect(ctx, 2, 2, 26, 1, '#dfa86a');
      rect(ctx, 2, 2, 1, 23, '#dfa86a');
      rect(ctx, 27, 2, 1, 23, '#5e3516');

      // Recessed sky-tinted glass window cavity
      rect(ctx, 4, 4, 22, 19, '#1b4965');
      rect(ctx, 5, 5, 20, 17, '#3898c8');
      rect(ctx, 5, 5, 20, 7, '#7dd3fc');
      // Timber muntin crossbars
      rect(ctx, 14, 4, 2, 19, '#854e22');
      rect(ctx, 14, 4, 1, 19, '#d69e60');
      rect(ctx, 4, 13, 22, 2, '#854e22');
      rect(ctx, 4, 13, 22, 1, '#d69e60');
      // Brass latch & crisp pane reflections
      px(ctx, 14, 13, '#fde047');
      line(ctx, 6, 10, 10, 6, '#ffffff', 1);
      line(ctx, 18, 19, 22, 15, '#e0f2fe', 1);
      // Sculpted projecting window sill
      rect(ctx, 0, 24, 30, 5, outDark);
      rect(ctx, 0, 24, 29, 1, outLit);
      rect(ctx, 1, 25, 28, 3, '#b5753a');
      rect(ctx, 1, 25, 28, 1, '#f0c48a');
      rect(ctx, 1, 27, 28, 1, '#6e3d19');
      return true;
    }

    case 505: {
      // Door — Banded oak-and-wrought-iron portal door with arched frame, barred peephole & brass ring
      const outLit = selectOutlineColor('#9c6230', true, out);
      const outDark = selectOutlineColor('#3d200d', false, out);
      // Stone/timber portal jamb
      rect(ctx, 2, 1, 26, 29, outDark);
      rect(ctx, 2, 1, 25, 1, outLit);
      rect(ctx, 3, 2, 24, 27, '#7c4a22');
      rect(ctx, 3, 2, 24, 1, '#c99155');
      // Vertical oak door planks
      for (const [px0, col] of [[5, '#965c2c'], [10, '#854e22'], [15, '#9e6230'], [20, '#824b20']] as const) {
        rect(ctx, px0, 4, 4, 24, col);
        rect(ctx, px0, 4, 1, 24, '#c78c52');
        rect(ctx, px0 + 4, 4, 1, 24, '#47250e');
      }
      // Forged wrought-iron hinge straps
      for (const hy of [8, 22]) {
        rect(ctx, 4, hy, 22, 3, '#1e293b');
        rect(ctx, 4, hy, 22, 1, '#64748b');
        for (const rx of [6, 12, 18, 23]) px(ctx, rx, hy + 1, '#cbd5e1');
      }
      // Recessed barred viewing grille
      rect(ctx, 9, 5, 12, 7, '#0f172a');
      rect(ctx, 10, 6, 10, 5, '#1e293b');
      for (const gx of [12, 15, 18]) rect(ctx, gx, 6, 1, 5, '#94a3b8');
      // Brass ring doorknob
      rect(ctx, 20, 15, 3, 4, '#b45309');
      rect(ctx, 20, 15, 2, 2, '#fde047');
      px(ctx, 20, 15, '#ffffff');
      return true;
    }

    case 531: {
      // Dungeon Door — Gothic stone archway with riveted dark iron portcullis grate
      const outLit = selectOutlineColor('#526074', true, out);
      const outDark = selectOutlineColor('#1e2633', false, out);
      rect(ctx, 1, 1, 28, 29, outDark);
      rect(ctx, 1, 1, 27, 1, outLit);
      rect(ctx, 2, 2, 26, 27, '#475569');
      rect(ctx, 2, 2, 26, 1, '#94a3b8');
      rect(ctx, 2, 2, 1, 27, '#94a3b8');
      // Stone keystone blocks
      rect(ctx, 12, 2, 6, 4, '#64748b');
      rect(ctx, 12, 2, 6, 1, '#cbd5e1');
      // Recessed dark doorway vault
      rect(ctx, 5, 6, 20, 23, '#0b101b');
      rect(ctx, 6, 7, 18, 22, '#141c2e');
      // Forged iron portcullis bars + crossbeams
      for (const gx of [8, 12, 16, 20]) {
        rect(ctx, gx, 6, 2, 23, '#475569');
        rect(ctx, gx, 6, 1, 23, '#94a3b8');
      }
      for (const gy of [10, 17, 24]) {
        rect(ctx, 5, gy, 20, 2, '#334155');
        rect(ctx, 5, gy, 20, 1, '#64748b');
        for (const rx of [8, 12, 16, 20]) px(ctx, rx, gy, '#e2e8f0');
      }
      return true;
    }

    // =========================================================================
    // CLASSIC RECESSED BACKGROUND WALLS
    // =========================================================================
    case 503: {
      // Cave Background — Deeply recessed rough subterranean slate wall
      drawFracturedCragStone30(
        ctx,
        {
          base: '#313c4f',
          hi: '#47566e',
          spec: '#5c6d87',
          sh: '#202838',
          crevice: '#141a26',
          fleck: '#475569',
        },
        out,
        v,
        true,
        undefined,
        seamless
      );
      return true;
    }

    case 537: {
      // Wooden Background — Recessed vertical walnut wainscoting planks
      drawCraftedTimber30(
        ctx,
        {
          planks: ['#6c4528', '#623e24', '#744b2c'],
          hi: '#8b5e3c',
          spec: '#a1714c',
          sh: '#4b2d18',
          groove: '#321c0e',
          nail: '#282422',
        },
        out,
        v,
        { vertical: true, recessed: true, seamless }
      );
      return true;
    }

    case 538: {
      // Rock Background — Recessed cool dry-stacked fieldstone masonry
      drawSculptedMasonry30(
        ctx,
        {
          bricks: ['#4a5568', '#414c5e', '#525e73'],
          mortar: '#262e3d',
          mortarDeep: '#1a202c',
          out,
        },
        v,
        { recessed: true, rows: 4, weathered: true, seamless }
      );
      return true;
    }

    // =========================================================================
    // BIOME PACKS: DESERT (700..707), ARCTIC (720..727), CAVE (740..748)
    // =========================================================================
    case 700: {
      // Desert Sand — Warm sunlit golden dune waves
      drawWindRippledSand30(ctx, '#e2bf72', '#f7e1a6', '#b38b42', out, v, seamless);
      return true;
    }
    case 701: {
      // Red Sandstone — Stratified terracotta canyon rock
      drawSedimentaryStrata30(ctx, '#b96942', '#e39b71', '#7d3e28', out, v, { seamless });
      return true;
    }
    case 702: {
      // Desert Hardpan — Compacted sun-cracked ochre crust
      drawSedimentaryStrata30(ctx, '#b4965f', '#dac18b', '#78613b', out, v, { seamless });
      return true;
    }
    case 703: {
      // Salt Crust — Polygonal bright evaporite crust slabs
      drawFracturedCragStone30(
        ctx,
        {
          base: '#e4dfd0',
          hi: '#f7f4ea',
          spec: '#ffffff',
          sh: '#b3aa96',
          crevice: '#877f6d',
          fleck: '#ffffff',
        },
        out,
        v,
        false,
        undefined,
        seamless
      );
      return true;
    }
    case 707: {
      // Desert Gravel — Tightly packed warm rounded desert pebbles
      sculptedShell30(ctx, '#9f8c6e', '#cdbba0', '#695c48', out, false, seamless);
      const rand = prng(7070 + v * 173);
      const stones = ['#b8a688', '#968265', '#c9b89b', '#7d6e58'];
      for (let i = 0; i < 22; i++) {
        const sx = 3 + Math.floor(rand() * 21);
        const sy = 3 + Math.floor(rand() * 21);
        const sw = 2 + Math.floor(rand() * 3);
        const shH = 2 + Math.floor(rand() * 2);
        const body = stones[Math.floor(rand() * stones.length)];
        drawClod(ctx, sx, sy, sw, shH, body, hueShiftHex(body, 6, -0.04, 0.14), hueShiftHex(body, -10, 0.06, -0.14), '#4c4234');
      }
      return true;
    }

    case 720: {
      // Powder Snow — Soft sculpted wind-drifted snow pillows with cool sky-blue troughs
      drawWindRippledSand30(ctx, '#e4f2fc', '#ffffff', '#accce3', out, v, seamless);
      return true;
    }
    case 721: {
      // Packed Snow — Wind-sheared layered glacial firn
      drawSedimentaryStrata30(ctx, '#c4e0f0', '#eff9ff', '#82aec7', out, v, { seamless });
      return true;
    }
    case 722: {
      // Glacier Ice — Faceted translucent cyan ice
      drawFacetedIce30(ctx, '#7ec4de', '#d8f8ff', '#427b9c', out, v, seamless);
      return true;
    }
    case 723: {
      // Permafrost — Frozen mineral slate soil laced with pale ice veins
      drawSedimentaryStrata30(ctx, '#7f9498', '#b7ccc9', '#4c6066', out, v, { iceVeins: true, seamless });
      return true;
    }
    case 724: {
      // Frozen Tundra Soil — Cold mineral loam topped with delicate hoarfrost pockets
      drawLayeredLoam30(ctx, out, v, 1, seamless);
      // Desaturate/cool with subtle hoarfrost dusting
      const rand = prng(7240 + v * 107);
      for (let i = 0; i < 16; i++) {
        const fx = 3 + Math.floor(rand() * 23);
        const fy = 3 + Math.floor(rand() * 23);
        rect(ctx, fx, fy, 2, 1, i < 6 ? '#dbeafe' : '#94a3b8');
      }
      return true;
    }
    case 725: {
      // Blue Ice — Dense compressed deep sapphire glacial ice
      drawFacetedIce30(ctx, '#479ac7', '#a6e8ff', '#215682', out, v, seamless);
      return true;
    }
    case 726: {
      // Frost Rock — Fractured cold arctic slate dusted with snow caps
      drawFracturedCragStone30(
        ctx,
        {
          base: '#718494',
          hi: '#a9bcc9',
          spec: '#e2f2fc',
          sh: '#435361',
          crevice: '#24303b',
          fleck: '#bae6fd',
        },
        out,
        v,
        false,
        '#e2f2fc',
        seamless
      );
      return true;
    }

    case 740: {
      // Cave Limestone — Pale warm karst limestone strata
      drawSedimentaryStrata30(ctx, '#b5ac90', '#e2dbc0', '#756e5a', out, v, { seamless });
      return true;
    }
    case 741: {
      // Cave Shale — Thin flaky dark sedimentary laminae
      drawSedimentaryStrata30(ctx, '#5e6b75', '#92a2ad', '#38424a', out, v, { flaky: true, seamless });
      return true;
    }
    case 742: {
      // Cave Gravel — Angular damp underground rock scree
      sculptedShell30(ctx, '#7d7369', '#b0a395', '#4c4540', out, false, seamless);
      const rand = prng(7420 + v * 157);
      const rocks = ['#8e8276', '#6d645c', '#a3978a', '#57504a'];
      for (let i = 0; i < 22; i++) {
        const sx = 3 + Math.floor(rand() * 21);
        const sy = 3 + Math.floor(rand() * 21);
        const body = rocks[Math.floor(rand() * rocks.length)];
        drawClod(ctx, sx, sy, 2 + (i % 3), 2, body, hueShiftHex(body, 4, -0.03, 0.14), hueShiftHex(body, -10, 0.06, -0.14), '#302b28');
      }
      return true;
    }
    case 743: {
      // Granite — Fractured igneous stone speckled with pink feldspar, quartz & dark mica
      drawFracturedCragStone30(
        ctx,
        {
          base: '#947e79',
          hi: '#c4b0a8',
          spec: '#ece0d8',
          sh: '#5e4f4f',
          crevice: '#362c2e',
          fleck: '#f8fafc',
        },
        out,
        v,
        false,
        undefined,
        seamless
      );
      const rand = prng(7430 + v * 163);
      for (let i = 0; i < 18; i++) {
        const gx = 3 + Math.floor(rand() * 24);
        const gy = 3 + Math.floor(rand() * 24);
        px(ctx, gx, gy, i % 3 === 0 ? '#e7d5cc' : i % 3 === 1 ? '#2e292b' : '#b88f84');
      }
      return true;
    }
    case 747: {
      // Cave Clay — Smooth sculpted damp subterranean clay beds
      drawWindRippledSand30(ctx, '#9c7860', '#c7a48a', '#6b4f3d', out, v, seamless);
      return true;
    }
    case 748: {
      // Rugged Cave Wall — Deeply recessed rough underground basalt backing
      drawFracturedCragStone30(
        ctx,
        {
          base: '#3d3942',
          hi: '#575260',
          spec: '#6f697a',
          sh: '#26232b',
          crevice: '#17151c',
          fleck: '#5c5766',
        },
        out,
        v,
        true,
        undefined,
        seamless
      );
      return true;
    }

    // =========================================================================
    // RIFT STONE (789) & 8 CANONICAL ORE CHUNKS (790..792, 794..798)
    // =========================================================================
    case 789: {
      drawRiftBasaltHost30(ctx, out, v, seamless);
      return true;
    }

    case 790:
    case 791:
    case 792:
    case 794:
    case 795:
    case 796:
    case 797:
    case 798: {
      // Neutral dark gunmetal Rift basalt host + vivid protruding 2.5D crystalline ore veins
      drawRiftBasaltHost30(ctx, out, v, seamless);
      const ORE_FALLBACKS: Record<number, readonly [string, string, string]> = {
        790: ['#3f4552', '#161920', '#7c8599'], // Coal
        791: ['#d97c43', '#7c3a16', '#ffbf8c'], // Copper
        792: ['#b8c7d9', '#526070', '#f8fafc'], // Iron
        794: ['#dce6f2', '#708096', '#ffffff'], // Silver
        795: ['#38bdf8', '#0369a1', '#e0f2fe'], // Diamond
        796: ['#cbd5e1', '#64748b', '#f8fafc'], // Platinum
        797: ['#a855f7', '#581c87', '#f0abfc'], // Cosmonite
        798: ['#facc15', '#a16207', '#fef9c3'], // Divinium
      };
      const fb = ORE_FALLBACKS[itemId] ?? [p, s, a];
      const oreBase = def?.colorPrimary ?? fb[0];
      const oreSec = def?.colorSecondary ?? fb[1];
      const oreAcc = def?.colorAccent ?? fb[2];
      const oreHi = hueShiftHex(oreAcc, 4, -0.05, 0.14);
      const oreSh = hueShiftHex(oreSec, -12, 0.08, -0.1);
      const socket = '#0c101a';

      // 4 distinct hand-arranged crystal pocket compositions across variants
      const pocketSets: ReadonlyArray<ReadonlyArray<readonly [number, number, number, boolean]>> = [
        [[8, 8, 3, false], [20, 12, 3, true], [12, 21, 3, false], [22, 23, 2, true]],
        [[11, 7, 3, true], [22, 10, 2, false], [7, 19, 3, false], [19, 21, 3, true]],
        [[7, 11, 3, false], [18, 8, 3, true], [22, 19, 3, false], [10, 23, 2, true]],
        [[9, 9, 2, true], [20, 9, 3, false], [14, 16, 3, false], [8, 22, 2, true], [22, 23, 2, false]],
      ];
      const pockets = pocketSets[v];
      for (const [cx, cy, sz, flip] of pockets) {
        drawCrystalPocket(ctx, cx, cy, sz, oreBase, oreHi, oreSh, socket, flip);
      }
      // Fine connecting mineral thread between main pockets
      line(ctx, pockets[0][0], pockets[0][1], pockets[1][0], pockets[1][1], oreSh, 1);
      px(ctx, Math.round((pockets[0][0] + pockets[1][0]) * 0.5), Math.round((pockets[0][1] + pockets[1][1]) * 0.5), oreHi);
      return true;
    }

    // =========================================================================
    // SCI-FI STATION PACK (1100..1114) & ORBITAL EXPANSION (1115..1125, 1131..1132)
    // =========================================================================
    case 1100: {
      // Orbital Hull Plating — Chamfered brushed titanium armor slabs with recessed cyan seam
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      sculptedShell30(ctx, '#58687d', '#9bb0c9', '#2b3647', out, false, seamless);
      rect(ctx, sx, seamless ? 0 : 1, sw, seamless ? 12 : 11, '#64758c');
      if (!seamless) rect(ctx, sx, 1, sw, 2, '#9bb0c9');
      rect(ctx, sx, 11, sw, 1, '#334155');
      // Recessed glowing cyan telemetry channel
      rect(ctx, sx, 12, sw, 5, '#0c1524');
      rect(ctx, sx, 13, sw, 3, '#0369a1');
      rect(ctx, sx, 14, sw, 1, '#67e8f9');
      // Lower brushed plate with variant panel seam
      rect(ctx, sx, 17, sw, seamless ? 13 : 12, '#516175');
      rect(ctx, sx, 17, sw, 1, '#859ab3');
      if (!seamless) rect(ctx, sx, 27, sw, 2, '#2a3545');
      const seamX = 8 + v * 4;
      rect(ctx, seamX, 2, 1, 9, '#334155');
      px(ctx, seamX + 1, 3, '#b8cadf');
      rect(ctx, 28 - seamX, 18, 1, 9, '#2a3545');
      for (const rx of [5, 15, 24]) {
        px(ctx, rx, 6, '#1e293b');
        px(ctx, rx, 5, '#cbd5e1');
        px(ctx, rx, 23, '#1e293b');
        px(ctx, rx, 22, '#94a3b8');
      }
      return true;
    }

    case 1101: {
      // Titanium Airlock Frame — Heavy industrial bulkhead with angled amber hazard bands
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      sculptedShell30(ctx, '#475569', '#94a3b8', '#1e293b', out, false, seamless);
      for (let x = sx; x < sx + sw; x++) {
        const warnShift = seamless ? 0 : v;
        const warnTop = (((x + warnShift) >> 1) & 1) === 0;
        const warnBot = (((x + 2 + warnShift) >> 1) & 1) === 0;
        rect(ctx, x, seamless ? 0 : 1, 1, seamless ? 5 : 4, warnTop ? '#ea8b16' : '#111827');
        if (warnTop && !seamless) px(ctx, x, 1, '#fde68a');
        rect(ctx, x, 25, 1, seamless ? 5 : 4, warnBot ? '#d97706' : '#111827');
      }
      rect(ctx, sx, 5, sw, 2, '#0f172a');
      rect(ctx, sx, 7, sw, 16, '#526278');
      rect(ctx, sx, 7, sw, 1, '#9fb2c9');
      rect(ctx, sx, 12, sw, 1, '#334155');
      rect(ctx, sx, 18, sw, 1, '#334155');
      rect(ctx, sx, 23, sw, 2, '#0f172a');
      // Pressurized docking indicator slit
      rect(ctx, 10, 14, 10, 3, '#0b1829');
      rect(ctx, 11, 15, 8, 1, '#38bdf8');
      px(ctx, 12, 15, '#e0f2fe');
      return true;
    }

    case 1102: {
      // Cryo-Core Panel — Pressurized vertical cryo-coolant tubes behind machined alloy collars
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      sculptedShell30(ctx, '#182436', '#64748b', '#0a101c', out, false, seamless);
      rect(ctx, sx, sy, sw, sh, '#0b2239');
      for (let cx = seamless ? 1 : 2; cx <= 26; cx += 6) {
        rect(ctx, cx, sy, 4, sh, '#0369a1');
        rect(ctx, cx + 1, sy, 2, sh, '#22d3ee');
        rect(ctx, cx + 1, sy, 1, sh, '#e0f2fe');
        px(ctx, cx + 2, 5 + ((cx + v * 4) % 18), '#ffffff');
      }
      for (const cy of [8, 19]) {
        rect(ctx, sx, cy, sw, 3, '#334155');
        rect(ctx, sx, cy, sw, 1, '#94a3b8');
        rect(ctx, sx, cy + 2, sw, 1, '#0f172a');
      }
      return true;
    }

    case 1103: {
      // Solar Relay Lattice — Faceted deep-cobalt photovoltaic wafers with gold collector busbars
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      sculptedShell30(ctx, '#101d36', '#60a5fa', '#070e1c', out, false, seamless);
      rect(ctx, sx, sy, sw, sh, '#0f1b33');
      for (let gy = sy; gy < (seamless ? 30 : 29); gy += 6) {
        for (let gx = sx; gx < (seamless ? 30 : 29); gx += 6) {
          const cw = Math.min(5, (seamless ? 30 : 29) - gx);
          const ch = Math.min(5, (seamless ? 30 : 29) - gy);
          rect(ctx, gx, gy, cw, ch, '#1e40af');
          rect(ctx, gx, gy, cw, 1, '#3b82f6');
          rect(ctx, gx, gy, 1, ch, '#2563eb');
          px(ctx, gx, gy, '#93c5fd');
        }
      }
      // Subtle specular diagonal sweep per variant
      const glint = 4 + v * 3;
      line(ctx, glint, 2, 2, glint, '#bfdbfe', 1);
      // Continuous gold photovoltaic busbars
      rect(ctx, 14, sy, 2, sh, '#ca8a04');
      rect(ctx, 14, sy, 1, sh, '#fef08a');
      rect(ctx, sx, 14, sw, 2, '#ca8a04');
      rect(ctx, sx, 14, sw, 1, '#fef08a');
      return true;
    }

    case 1105: {
      // Ion Conduit Trim — Armored dark titanium housing with central pressurized cyan plasma rail
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      sculptedShell30(ctx, '#283548', '#788ca6', '#101826', out, false, seamless);
      rect(ctx, sx, seamless ? 0 : 1, sw, seamless ? 9 : 8, '#334155');
      if (!seamless) rect(ctx, sx, 1, sw, 2, '#64748b');
      rect(ctx, sx, 21, sw, seamless ? 9 : 8, '#283548');
      if (!seamless) rect(ctx, sx, 27, sw, 2, '#0f172a');
      rect(ctx, sx, 9, sw, 12, '#06101f');
      rect(ctx, sx, 9, sw, 1, '#475569');
      rect(ctx, sx, 20, sw, 1, '#475569');
      rect(ctx, sx, 11, sw, 8, '#0c4a6e');
      rect(ctx, sx, 12, sw, 6, '#0284c7');
      rect(ctx, sx, 13, sw, 4, '#22d3ee');
      rect(ctx, sx, 14, sw, 2, '#ecfeff');
      const offset = (v % 2) * 2;
      for (const rx of [8 + offset, 19 - offset]) {
        rect(ctx, rx, 9, 2, 12, '#334155');
        rect(ctx, rx, 9, 1, 12, '#94a3b8');
        px(ctx, rx, 14, '#38bdf8');
      }
      return true;
    }

    case 1106: {
      // Starship Bulkhead Wall — Recessed brushed horizontal titanium corridor lining
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      sculptedShell30(ctx, '#39475c', '#5b6d87', '#202938', out, true, seamless);
      for (const py0 of (seamless ? [0, 10, 20] : [1, 11, 21])) {
        rect(ctx, sx, py0, sw, 1, '#586a85');
        rect(ctx, sx, py0 + 8, sw, 2, '#222c3c');
      }
      const rx = 7 + v * 3;
      for (const ry of [5, 15, 25]) {
        px(ctx, rx, ry, '#1e293b');
        px(ctx, 29 - rx, ry, '#1e293b');
      }
      return true;
    }

    case 1107: {
      // Telemetry Array Backdrop — Recessed dark orbital command grid with crisp data readouts
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      sculptedShell30(ctx, '#0d1b30', '#233b5c', '#060e1c', out, true, seamless);
      for (let y = seamless ? 0 : 5; y < (seamless ? 30 : 29); y += 6) rect(ctx, sx, y, sw, 1, '#162d4f');
      for (let x = seamless ? 0 : 5; x < (seamless ? 30 : 29); x += 6) rect(ctx, x, sy, 1, sh, '#162d4f');
      rect(ctx, sx, 9, sw, 2, '#102d52');
      rect(ctx, sx, 10, sw, 1, '#0e7490');
      rect(ctx, sx, 21, sw, 2, '#102d52');
      rect(ctx, sx, 22, sw, 1, '#0e7490');
      const shift = v * 2;
      rect(ctx, 7 + shift, 14, 4, 2, '#2dd4bf');
      rect(ctx, 14, 13, 3, 3, '#0284c7');
      rect(ctx, 20 - shift, 15, 4, 1, '#38bdf8');
      return true;
    }

    case 1108: {
      // Starfield Viewport Wall — Recessed observatory glass overlooking deep starfield
      sculptedShell30(ctx, '#060c1a', '#24344d', '#02050c', out, true, seamless);
      rect(ctx, 4 + v, 6, 13, 9, '#0e1938');
      rect(ctx, 11 - v, 13, 12, 9, '#152147');
      const rand = prng(1108 + v * 101);
      const starCols = ['#ffffff', '#bae6fd', '#fef08a', '#c4b5fd', '#7dd3fc'];
      for (let i = 0; i < 9; i++) {
        px(ctx, 3 + Math.floor(rand() * 24), 3 + Math.floor(rand() * 24), starCols[i % starCols.length]);
      }
      return true;
    }

    case 1109: {
      // Power Spine Wall — Recessed vertical conduit spine
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      sculptedShell30(ctx, '#121f33', '#2d415e', '#08101c', out, true, seamless);
      for (let y = 3; y < (seamless ? 30 : 29); y += 6) rect(ctx, sx, y, sw, 2, '#1c2f4a');
      rect(ctx, 10, sy, 10, sh, '#082f49');
      rect(ctx, 12, sy, 6, sh, '#0e7490');
      rect(ctx, 13, sy, 4, sh, '#22d3ee');
      rect(ctx, 14, sy, 2, sh, '#cffafe');
      for (const cy of [7 + (v % 2), 21 - (v % 2)]) {
        rect(ctx, 9, cy, 12, 2, '#334155');
        rect(ctx, 9, cy, 12, 1, '#64748b');
      }
      return true;
    }

    case 1110: {
      // Quarantine Bay Lining — Recessed sterile architectural ceramic lab wall
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      sculptedShell30(ctx, '#adb8c7', '#cdd6e3', '#7f8c9e', out, true, seamless);
      if (!seamless) rect(ctx, sx, 1, sw, 3, '#c5cfdb');
      rect(ctx, sx, 14, sw, 2, '#7b899c');
      rect(ctx, sx, 16, sw, 1, '#dce3ed');
      if (!seamless) rect(ctx, sx, 26, sw, 3, '#7b899c');
      rect(ctx, sx, 12, sw, 1, '#38bdf8');
      if (v % 2 === 1) {
        rect(ctx, 14, 4, 1, 8, '#8d9bae');
      }
      return true;
    }

    case 1111: {
      // Hex-Vent Reactor Wall — Recessed slotted ventilation louvers with cool cyan glow
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      sculptedShell30(ctx, '#092033', '#334155', '#04101c', out, true, seamless);
      for (let y = seamless ? 0 : 1; y < (seamless ? 30 : 29); y += 3) {
        rect(ctx, sx, y, sw, 2, '#1e293b');
        rect(ctx, sx, y, sw, 1, '#475569');
      }
      rect(ctx, 9, sy, 2, sh, '#334155');
      rect(ctx, 19, sy, 2, sh, '#334155');
      for (let y = 3 + (v % 2) * 3; y < 28; y += 6) {
        rect(ctx, 12, y, 6, 1, '#0284c7');
        rect(ctx, 13, y, 4, 1, '#38bdf8');
      }
      return true;
    }

    case 1113: {
      // Hover-Grate Platform — Sculpted orbital repulsor catwalk deck
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      drawCraftedPlatform30(ctx, '#607187', '#cbd5e1', '#283447', out, v, false, seamless);
      for (let gx = seamless ? 1 : 3; gx < (seamless ? 29 : 27); gx += 2) {
        rect(ctx, gx, 3, 1, 2, '#0f172a');
      }
      rect(ctx, sx, 7, sw, 1, '#38bdf8');
      rect(ctx, 7, 11, 3, 2, '#38bdf8');
      px(ctx, 8, 12, '#e0f2fe');
      rect(ctx, 20, 11, 3, 2, '#38bdf8');
      px(ctx, 21, 12, '#e0f2fe');
      return true;
    }

    case 1114: {
      // Holo-Beam Catwalk — Crisp hard-light cyan deck bridge with machined emitter end-caps
      const bx = seamless ? 0 : 3;
      const bw = seamless ? 30 : 24;
      if (!seamless) {
        rect(ctx, 0, 0, 3, 9, '#1e293b');
        rect(ctx, 1, 1, 1, 7, '#94a3b8');
        rect(ctx, 27, 0, 3, 9, '#1e293b');
        rect(ctx, 28, 1, 1, 7, '#475569');
      }
      rect(ctx, bx, 0, bw, 1, '#ecfeff');
      rect(ctx, bx, 1, bw, 2, '#67e8f9');
      rect(ctx, bx, 3, bw, 2, '#22d3ee');
      rect(ctx, bx, 5, bw, 2, 'rgba(6, 182, 212, 0.72)');
      rect(ctx, bx, 7, bw, 1, 'rgba(14, 116, 144, 0.45)');
      for (let gx = 4 + (v % 2); gx < 26; gx += 4) {
        px(ctx, gx, 2, '#ffffff');
        px(ctx, gx + 1, 4, '#cffafe');
      }
      return true;
    }

    case 1115: {
      // Aegis Deck Armor — Chamfered orbital deck plating with recessed cyan weld channels
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      sculptedShell30(ctx, '#4d5d73', '#9db0c7', '#212b3b', out, false, seamless);
      if (!seamless) {
        rect(ctx, sx, 1, sw, 3, '#64768f');
        rect(ctx, sx, 26, sw, 3, '#303c4f');
      }
      rect(ctx, sx, 14, sw, 2, '#0c4a6e');
      rect(ctx, sx, 14, sw, 1, '#38bdf8');
      rect(ctx, 14, sy, 2, sh, '#0c4a6e');
      rect(ctx, 14, sy, 1, sh, '#38bdf8');
      rect(ctx, 12, 12, 6, 6, '#334155');
      rect(ctx, 13, 13, 4, 4, '#64748b');
      rect(ctx, 14, 14, 2, 2, v % 2 === 0 ? '#67e8f9' : '#38bdf8');
      for (const [rx, ry] of [[6, 6], [22, 6], [6, 22], [22, 22]] as const) {
        rect(ctx, rx, ry, 2, 2, '#1e293b');
        px(ctx, rx, ry, '#cbd5e1');
      }
      return true;
    }

    case 1116: {
      // Pulse Conduit Steel — Heavy armored steel with twin parallel cyan plasma rails
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      sculptedShell30(ctx, '#223045', '#6e829e', '#0d1522', out, false, seamless);
      rect(ctx, sx, seamless ? 0 : 1, sw, seamless ? 8 : 7, '#39485e');
      if (!seamless) rect(ctx, sx, 1, sw, 2, '#6d819c');
      rect(ctx, sx, 22, sw, seamless ? 8 : 7, '#2d3b4f');
      if (!seamless) rect(ctx, sx, 27, sw, 2, '#111927');
      rect(ctx, sx, 8, sw, 14, '#06101e');
      rect(ctx, sx, 10, sw, 4, '#0284c7');
      rect(ctx, sx, 11, sw, 2, '#22d3ee');
      rect(ctx, sx, 11, sw, 1, '#e0f2fe');
      rect(ctx, sx, 16, sw, 4, '#0284c7');
      rect(ctx, sx, 17, sw, 2, '#22d3ee');
      const shift = (v % 2) * 2;
      for (const cx of [7 + shift, 20 - shift]) {
        rect(ctx, cx, 8, 2, 14, '#475569');
        rect(ctx, cx, 8, 1, 14, '#94a3b8');
        px(ctx, cx, 14, '#f59e0b');
      }
      return true;
    }

    case 1117: {
      // Amber Caution Plating — Industrial hull with crisp amber-obsidian warning stripes
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      sculptedShell30(ctx, '#475569', '#94a3b8', '#1e293b', out, false, seamless);
      const warnShift = seamless ? 0 : v;
      for (let x = sx; x < sx + sw; x++) {
        const topWarn = (((x + warnShift) >> 1) & 1) === 0;
        const botWarn = (((x + 2 + warnShift) >> 1) & 1) === 0;
        rect(ctx, x, seamless ? 0 : 1, 1, seamless ? 5 : 4, topWarn ? '#f59e0b' : '#0f172a');
        rect(ctx, x, 25, 1, seamless ? 5 : 4, botWarn ? '#f59e0b' : '#0f172a');
        if (topWarn && !seamless) px(ctx, x, 1, '#fde68a');
        if (botWarn && !seamless) px(ctx, x, 25, '#fde68a');
      }
      rect(ctx, sx, 5, sw, 2, '#0f172a');
      rect(ctx, sx, 7, sw, 16, '#506075');
      rect(ctx, sx, 7, sw, 1, '#9fb2c9');
      rect(ctx, sx, 23, sw, 2, '#0f172a');
      rect(ctx, 10, 14, 8, 2, '#b45309');
      rect(ctx, 11, 14, 6, 1, '#fbbf24');
      rect(ctx, 20, 14, 2, 2, '#38bdf8');
      return true;
    }

    case 1118: {
      // Carbon Hull Lattice — Sculpted dark carbon-weave armor with reinforced steel cross-frame
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      sculptedShell30(ctx, '#1e293b', '#52637a', '#0a101b', out, false, seamless);
      rect(ctx, sx, sy, sw, sh, '#101827');
      const phase = seamless ? 0 : v;
      for (let y = sy; y < (seamless ? 30 : 29); y++) {
        for (let x = sx; x < (seamless ? 30 : 29); x++) {
          const d1 = (x + y + phase) % 6;
          const d2 = (x - y + 30 + phase) % 6;
          if (d1 === 0 || d2 === 0) px(ctx, x, y, '#334155');
          else if (d1 === 1 || d2 === 1) px(ctx, x, y, '#475569');
        }
      }
      rect(ctx, 13, sy, 4, sh, '#334155');
      rect(ctx, sx, 13, sw, 4, '#334155');
      rect(ctx, 14, sy, 1, sh, '#7387a3');
      rect(ctx, sx, 14, sw, 1, '#7387a3');
      rect(ctx, 13, 13, 4, 4, '#0284c7');
      rect(ctx, 14, 14, 2, 2, '#67e8f9');
      return true;
    }

    case 1121:
    case 1122:
    case 1123:
    case 1124:
    case 1125: {
      // Recessed Orbital Expansion Walls (1121..1125)
      const sx = seamless ? 0 : 1;
      const sy = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      const sh = seamless ? 30 : 28;
      if (itemId === 1121) {
        sculptedShell30(ctx, '#192436', '#475569', '#0b1220', out, true, seamless);
        for (let ry = seamless ? 0 : 1; ry < (seamless ? 30 : 29); ry += 6) {
          const rh = Math.min(4, (seamless ? 30 : 29) - ry);
          rect(ctx, sx, ry, sw, rh, '#324054');
          rect(ctx, sx, ry, sw, 1, '#586a85');
          if (rh >= 4) rect(ctx, sx, ry + 3, sw, 1, '#1d2738');
        }
        rect(ctx, 14, sy, 2, sh, '#0f172a');
        rect(ctx, 14, 14, 2, 2, v % 2 === 0 ? '#38bdf8' : '#22d3ee');
      } else if (itemId === 1122) {
        sculptedShell30(ctx, '#0c1729', '#2b3e5c', '#050b14', out, true, seamless);
        rect(ctx, sx, 8, sw, 2, '#0369a1');
        rect(ctx, sx, 8, sw, 1, '#22d3ee');
        rect(ctx, sx, 20, sw, 2, '#0369a1');
        rect(ctx, sx, 20, sw, 1, '#22d3ee');
        rect(ctx, 14, sy, 2, sh, '#0369a1');
        rect(ctx, 14, sy, 1, sh, '#22d3ee');
        for (const [nx, ny] of [[7 + v, 8], [14, 8], [14, 20], [22 - v, 20]] as const) {
          rect(ctx, nx, ny, 2, 2, '#e0f2fe');
        }
      } else if (itemId === 1123) {
        sculptedShell30(ctx, '#263347', '#475569', '#141c2b', out, true, seamless);
        rect(ctx, sx, 11, sw, 8, '#0f172a');
        const warnShift = seamless ? 0 : v;
        for (let x = sx; x < sx + sw; x++) {
          const warn = (((x + warnShift) >> 1) & 1) === 0;
          rect(ctx, x, 12, 1, 6, warn ? '#c97208' : '#1e293b');
          if (warn) px(ctx, x, 12, '#fbbf24');
        }
        rect(ctx, 14, sy, 2, seamless ? 11 : 10, '#0f172a');
        rect(ctx, 14, 19, 2, seamless ? 11 : 10, '#0f172a');
      } else if (itemId === 1124) {
        sculptedShell30(ctx, '#121a28', '#475569', '#090d16', out, true, seamless);
        for (let y = seamless ? 0 : 1; y < (seamless ? 30 : 29); y += 3) {
          rect(ctx, sx, y, sw, 2, '#2e3c50');
          rect(ctx, sx, y, sw, 1, '#586a85');
        }
        rect(ctx, 9, sy, 2, sh, '#3f4f66');
        rect(ctx, 19, sy, 2, sh, '#3f4f66');
        rect(ctx, 13, 12, 4, 6, '#0c4a6e');
        rect(ctx, 14, 14, 2, 2, '#38bdf8');
      } else {
        sculptedShell30(ctx, '#182436', '#475569', '#0b1220', out, true, seamless);
        for (const px0 of [7, 18]) {
          rect(ctx, px0, sy, 5, sh, '#0c4a6e');
          rect(ctx, px0 + 1, sy, 3, sh, '#0284c7');
          rect(ctx, px0 + 2, sy, 1, sh, '#e0f2fe');
          rect(ctx, px0 - 1, 8 + (v % 2), 7, 3, '#475569');
          rect(ctx, px0 - 1, 19 - (v % 2), 7, 3, '#475569');
          px(ctx, px0 + 2, 9 + (v % 2), '#f59e0b');
        }
      }
      return true;
    }

    case 1131: {
      // Titanium Grate Decking — Horizontally-merging perforated orbital steel catwalk
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      drawCraftedPlatform30(ctx, '#53647a', '#cbd5e1', '#1e293b', out, v, false, seamless);
      for (let gx = seamless ? 1 : 3; gx < (seamless ? 29 : 28); gx += 2) {
        rect(ctx, gx, 2, 1, 3, '#0f172a');
        px(ctx, gx, 2, '#38bdf8');
      }
      rect(ctx, sx, 7, sw, 1, '#f59e0b');
      return true;
    }

    case 1132: {
      // Mag-Rail Bridge — Horizontally-merging mag-lev beam deck
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      drawCraftedPlatform30(ctx, '#39485e', '#9db0c7', '#111827', out, v, false, seamless);
      rect(ctx, sx, 3, sw, 3, '#0284c7');
      rect(ctx, sx, 4, sw, 1, '#67e8f9');
      px(ctx, 8, 1, '#f59e0b');
      px(ctx, 21, 1, '#f59e0b');
      rect(ctx, 7, 11, 3, 2, '#22d3ee');
      rect(ctx, 20, 11, 3, 2, '#22d3ee');
      return true;
    }

    default:
      return false;
  }
}
