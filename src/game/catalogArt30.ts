import {
  BLOCKGROVE_ART_THEME as THEME,
  deriveColorRamp,
  mixHex,
  shadeHex,
} from './artTheme.ts';
import { CATALOG, type ItemDefinition as ItemDef } from './catalog.ts';
import {
  getWingSpriteSheetImage,
} from './playerSpriteHD.ts';
import { notifyExternalSpriteReady } from './textureOverrides.ts';
import { drawCrop30Sprite } from './cropArt.ts';
import { drawKnightAuraCatalogIcon30 } from './wearableKnightAuraArt.ts';
import { drawSciFiArmorCatalogIcon30 } from './wearableSciFiArmorArt.ts';
import { drawModernStructuralTile30 } from './modernStructuralArt30.ts';
import { drawRedesignedBlock30 } from './blockTextures30.ts';
import { drawPondItem30 } from './pondArt.ts';
import { applyItem25DPolishToCanvas } from './itemTexture25D.ts';
import { hueShiftHex, selectOutlineColor } from './characterArtStyle.ts';

/**
 * 30-Bit Resolution (30x30 Native Pixel Grid) Artwork Engine for Non-Farmable Catalogue Items.
 *
 * Excludes Farmable Blocks (900..939) and Farmable Seeds (950..989), which use farmableArt.ts.
 * Every remaining item in CATALOG is rendered onto a native 30x30 ("30-bit") pixel canvas
 * with tailored shading, bevels, dithering, and material detailing suited to its name and theme.
 * Because THEME.tileTextureSize is 60, a 30x30 texture scales by an exact 2x integer factor
 * onto world tiles and icons with zero sub-pixel distortion.
 */

export const CATALOG_TEX30_SIZE = 30;

const tex30Cache = new Map<number, HTMLCanvasElement>();

function isFarmableExcluded(itemId: number): boolean {
  return (itemId >= 900 && itemId <= 939) || (itemId >= 950 && itemId <= 989);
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

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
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
) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(30, Math.round(x + w));
  const y1 = Math.min(30, Math.round(y + h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function bevel30(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  hi: string,
  sh: string,
  out: string = THEME.ink.outline
) {
  const isDefaultInk = out.toLowerCase() === THEME.ink.outline;
  const outLit = isDefaultInk ? selectOutlineColor(base, true, out) : out;
  const outDark = isDefaultInk ? selectOutlineColor(base, false, out) : out;
  rect(ctx, x, y, w, h, outDark);
  if (w > 2 && h > 2) {
    // Hue-shifted selective lit top-left outer contour
    rect(ctx, x, y, w - 1, 1, outLit);
    rect(ctx, x, y, 1, h - 1, outLit);
  }
  if (w <= 2 || h <= 2) {
    rect(ctx, x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), base);
    return;
  }
  const deepSh = hueShiftHex(sh, -12, 0.06, -0.09);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, base);
  // Crisp sunlit top-left chamfer
  rect(ctx, x + 1, y + 1, w - 2, 1, hi);
  rect(ctx, x + 1, y + 1, 1, h - 2, hi);
  // Sculpted 2.5D lower-right lip + corner anchor
  rect(ctx, x + 1, y + h - 2, w - 2, 1, sh);
  rect(ctx, x + w - 2, y + 1, 1, h - 2, sh);
  px(ctx, x + w - 2, y + h - 2, deepSh);
  if (w >= 8 && h >= 8) {
    // Secondary subtle inner depth shelf along bottom lip
    rect(ctx, x + 2, y + h - 3, w - 4, 1, mixHex(base, sh, 0.35));
    // Soft upper shoulder highlight
    rect(ctx, x + 2, y + 2, w - 4, 1, mixHex(base, hi, 0.25));
  }
  // Specular glint on top-left inner rim
  const rim = hueShiftHex(hi, 6, -0.06, 0.14);
  rect(ctx, x + 2, y + 1, Math.max(2, Math.floor((w - 4) * 0.45)), 1, rim);
  px(ctx, x + 1, y + 2, rim);
}

function dither30(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cA: string,
  cB: string,
  density = 0.5
) {
  for (let py = y; py < y + h; py++) {
    for (let px0 = x; px0 < x + w; px0++) {
      const bayer = ((px0 & 1) * 2 + (py & 1)) / 4;
      px(ctx, px0, py, bayer < density ? cA : cB);
    }
  }
}

function drawDisc30(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  base: string,
  hi: string,
  sh: string,
  out: string = THEME.ink.outline
) {
  const rOut = r + 0.8;
  for (let y = Math.floor(cy - rOut - 1); y <= Math.ceil(cy + rOut + 1); y++) {
    for (let x = Math.floor(cx - rOut - 1); x <= Math.ceil(cx + rOut + 1); x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d <= rOut && d > r - 0.25) {
        px(ctx, x, y, out);
      } else if (d <= r - 0.25) {
        if (dx + dy < -r * 0.45) px(ctx, x, y, hi);
        else if (dx + dy > r * 0.55) px(ctx, x, y, sh);
        else px(ctx, x, y, base);
      }
    }
  }
  px(ctx, Math.round(cx - r * 0.35), Math.round(cy - r * 0.35), '#ffffff');
}

function drawDiamond30(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  base: string,
  hi: string,
  sh: string,
  out: string = THEME.ink.outline
) {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const m = Math.abs(dx) + Math.abs(dy);
      if (m <= 1.18 && m > 0.94) {
        px(ctx, x, y, out);
      } else if (m <= 0.94) {
        if (dx + dy < -0.25) px(ctx, x, y, hi);
        else if (dx + dy > 0.3) px(ctx, x, y, sh);
        else px(ctx, x, y, base);
      }
    }
  }
  px(ctx, Math.round(cx - rx * 0.25), Math.round(cy - ry * 0.25), '#ffffff');
}

function drawLine30(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1
) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const r = Math.floor(thickness / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    rect(ctx, cx - r, cy - r, thickness, thickness, color);
  }
}

function drawBricks30(
  ctx: CanvasRenderingContext2D,
  baseHex: string,
  mortarHex: string,
  seed: number,
  opts?: { recessed?: boolean; rows?: number; cracked?: boolean }
) {
  const ramp = deriveColorRamp(baseHex);
  const effectiveBase = opts?.recessed ? shadeHex(ramp.base, -0.18) : ramp.base;
  const outDark = selectOutlineColor(effectiveBase, false, ramp.outline);
  const outLit = selectOutlineColor(effectiveBase, true, ramp.outline);
  const mortarDeep = hueShiftHex(mortarHex, -10, 0.05, -0.08);
  const rows = opts?.rows ?? 5;
  const rowH = Math.floor(28 / rows);
  const rand = prng(seed);

  rect(ctx, 0, 0, 30, 30, outDark);
  if (!opts?.recessed) {
    rect(ctx, 0, 0, 29, 1, outLit);
    rect(ctx, 0, 0, 1, 29, outLit);
  }
  rect(ctx, 1, 1, 28, 28, mortarHex);

  for (let r = 0; r < rows; r++) {
    const by = 1 + r * rowH;
    const bh = r === rows - 1 ? 29 - by - 1 : rowH - 1;
    const offset = r % 2 === 1 ? 5 : 0;
    for (let bx = 1 - offset; bx < 29; bx += 10) {
      const x0 = Math.max(1, bx);
      const x1 = Math.min(29, bx + 9);
      const bw = x1 - x0;
      if (bw <= 1) continue;
      const v = (rand() - 0.5) * 0.14;
      const hueJitter = (rand() - 0.5) * 8;
      const bFill = hueShiftHex(shadeHex(effectiveBase, v), hueJitter, 0.02, 0);
      const bHi = hueShiftHex(bFill, 8, -0.04, 0.14);
      const bRim = hueShiftHex(bFill, 10, -0.06, 0.22);
      const bSh = hueShiftHex(bFill, -14, 0.08, -0.14);
      const bDeep = hueShiftHex(bFill, -18, 0.1, -0.22);
      rect(ctx, x0, by, bw, bh, bFill);
      // 2.5D brick top-left lit face
      rect(ctx, x0, by, bw, 1, bHi);
      rect(ctx, x0, by, 1, bh, bHi);
      // 2.5D brick underside lip & right bevel
      rect(ctx, x0, by + bh - 1, bw, 1, bSh);
      rect(ctx, x0 + bw - 1, by, 1, bh, bSh);
      px(ctx, x0 + bw - 1, by + bh - 1, bDeep);
      // Deep mortar recess shadow immediately below each brick course
      if (by + bh < 29) {
        rect(ctx, x0, by + bh, bw, 1, mortarDeep);
      }
      if (bw >= 4 && bh >= 3) {
        px(ctx, x0 + 1, by, bRim);
        px(ctx, x0 + 1, by + 1, bHi);
        if (opts?.cracked && rand() > 0.62) {
          px(ctx, x0 + Math.floor(bw / 2), by + 1, bDeep);
          px(ctx, x0 + Math.floor(bw / 2) + 1, by + 2, bSh);
        }
      }
    }
  }
}

function drawWoodPlanks30(
  ctx: CanvasRenderingContext2D,
  baseHex: string,
  seed: number,
  opts?: { recessed?: boolean; vertical?: boolean }
) {
  const ramp = deriveColorRamp(baseHex);
  const base = opts?.recessed ? shadeHex(ramp.base, -0.2) : ramp.base;
  const hi = hueShiftHex(base, 10, -0.04, 0.13);
  const rim = hueShiftHex(base, 12, -0.06, 0.21);
  const sh = hueShiftHex(base, -14, 0.08, -0.13);
  const seam = hueShiftHex(base, -20, 0.1, -0.28);
  const rand = prng(seed);

  bevel30(ctx, 0, 0, 30, 30, base, hi, sh, ramp.outline);

  if (opts?.vertical) {
    for (const pxCol of [7, 15, 22]) {
      rect(ctx, pxCol - 1, 1, 1, 28, sh);
      rect(ctx, pxCol, 1, 1, 28, seam);
      rect(ctx, pxCol + 1, 1, 1, 28, hi);
    }
    for (let y = 2; y < 28; y++) {
      for (let x = 2; x < 28; x++) {
        if (x === 7 || x === 15 || x === 22) continue;
        const wave = Math.sin(y * 0.45 + x * 0.9);
        if (wave > 0.72) px(ctx, x, y, hi);
        else if (wave < -0.72) px(ctx, x, y, sh);
      }
    }
  } else {
    for (const pyRow of [7, 15, 22]) {
      // Sculpted lower bevel on plank above + recessed groove + sunlit upper edge on plank below
      rect(ctx, 1, pyRow - 1, 28, 1, sh);
      rect(ctx, 1, pyRow, 28, 1, seam);
      rect(ctx, 1, pyRow + 1, 28, 1, hi);
      rect(ctx, 2, pyRow + 1, 10, 1, rim);
    }
    for (let y = 2; y < 28; y++) {
      if (y === 7 || y === 15 || y === 22 || y === 6 || y === 14 || y === 21) continue;
      for (let x = 2; x < 28; x++) {
        const wave = Math.sin(x * 0.38 + y * 1.15);
        if (wave > 0.72) px(ctx, x, y, hi);
        else if (wave < -0.72) px(ctx, x, y, sh);
      }
    }
    // Wood knots with top-left lip & recessed dimple
    for (const [kx, ky] of [
      [8, 4],
      [21, 11],
      [12, 19],
      [23, 25],
    ]) {
      px(ctx, kx, ky, seam);
      px(ctx, kx + 1, ky, sh);
      if (rand() > 0.25) px(ctx, kx - 1, ky, rim);
    }
    // Forged iron nail heads with subtle catchlights
    for (const [nx, ny] of [
      [3, 3],
      [26, 3],
      [3, 10],
      [26, 10],
      [3, 18],
      [26, 18],
      [3, 25],
      [26, 25],
    ]) {
      px(ctx, nx, ny, seam);
      if (nx > 2 && ny > 2) px(ctx, nx - 1, ny, hi);
    }
  }
}

function drawStoneMatrix30(
  ctx: CanvasRenderingContext2D,
  baseHex: string,
  secondaryHex: string,
  accentHex: string,
  seed: number,
  style: 'cobble' | 'strata' | 'granular' | 'crystalline' = 'cobble'
) {
  const ramp = deriveColorRamp(baseHex);
  const secRamp = deriveColorRamp(secondaryHex);
  const hi = hueShiftHex(baseHex, 8, -0.04, 0.14);
  const sh = hueShiftHex(baseHex, -14, 0.08, -0.14);
  const deep = hueShiftHex(baseHex, -20, 0.1, -0.24);
  const rand = prng(seed);

  bevel30(ctx, 0, 0, 30, 30, ramp.base, hi, sh, ramp.outline);

  for (let y = 2; y < 28; y++) {
    for (let x = 2; x < 28; x++) {
      const r = rand();
      if (style === 'strata') {
        const bandVal = (y + Math.sin(x * 0.35) * 1.8);
        const band = Math.floor(bandVal / 3) % 3;
        const ridge = Math.floor(bandVal) % 3 === 0;
        if (band === 0) px(ctx, x, y, ridge ? accentHex : (r > 0.3 ? hi : accentHex));
        else if (band === 1) px(ctx, x, y, r > 0.5 ? ramp.base : secRamp.base);
        else px(ctx, x, y, r > 0.35 ? sh : deep);
      } else if (style === 'granular') {
        if (r < 0.2) px(ctx, x, y, hi);
        else if (r < 0.42) px(ctx, x, y, sh);
        else if (r < 0.54) px(ctx, x, y, secRamp.base);
        else if (r < 0.6) px(ctx, x, y, accentHex);
      } else if (style === 'crystalline') {
        const diag = (x + y * 2) % 9;
        if (diag === 0) px(ctx, x, y, accentHex);
        else if (diag === 1) px(ctx, x, y, hi);
        else if (diag === 5) px(ctx, x, y, sh);
        else if (diag === 6) px(ctx, x, y, deep);
        else if (r < 0.15) px(ctx, x, y, secRamp.highlight);
      } else {
        // Cobble fractures with lit upper faces & carved shadow crevices
        const cell = ((x * 5 + y * 7) ^ Math.floor(r * 13)) % 11;
        if (cell === 0) px(ctx, x, y, deep);
        else if (cell === 1) px(ctx, x, y, hi);
        else if (cell === 2) px(ctx, x, y, secRamp.base);
        else if (cell === 3) px(ctx, x, y, sh);
        else if (r < 0.08) px(ctx, x, y, accentHex);
      }
    }
  }

  // Sculpted 2.5D pebble/nodule clusters (paired lit top + shaded underside = tactile relief)
  const noduleCount = style === 'granular' ? 6 : style === 'cobble' ? 5 : 3;
  for (let i = 0; i < noduleCount; i++) {
    const nx = 4 + Math.floor(rand() * 20);
    const ny = 4 + Math.floor(rand() * 19);
    const nw = 2 + Math.floor(rand() * 2);
    rect(ctx, nx, ny, nw, 1, style === 'crystalline' ? accentHex : hi);
    rect(ctx, nx, ny + 1, nw, 1, style === 'granular' ? secRamp.base : ramp.base);
    rect(ctx, nx, ny + 2, nw, 1, deep);
  }
}

function drawPickaxe30(
  ctx: CanvasRenderingContext2D,
  headPrimary: string,
  headSecondary: string,
  headAccent: string,
  shaftColor = '#8b5a2b',
  crystalGlow = false
) {
  const out = THEME.ink.outline;
  const shaftHi = shadeHex(shaftColor, 0.22);
  const shaftSh = shadeHex(shaftColor, -0.25);

  // Diagonal wooden shaft from bottom-left (4,25) to top-right (22,7)
  for (let i = 0; i <= 18; i++) {
    const sx = 4 + i;
    const sy = 25 - i;
    rect(ctx, sx - 1, sy - 1, 4, 4, out);
  }
  for (let i = 0; i <= 18; i++) {
    const sx = 4 + i;
    const sy = 25 - i;
    px(ctx, sx, sy, shaftHi);
    px(ctx, sx + 1, sy, shaftColor);
    px(ctx, sx, sy + 1, shaftColor);
    px(ctx, sx + 1, sy + 1, shaftSh);
  }
  // Pommel cap at bottom-left
  bevel30(ctx, 2, 24, 5, 5, headSecondary, headAccent, shadeHex(headSecondary, -0.25), out);

  // Curved twin-fluke pickaxe head centered at (19, 10)
  // Upper-left prong arching from (8, 4) to (19, 10)
  // Lower-right prong arching from (19, 10) to (26, 21)
  const headPixels: Array<[number, number, 'hi' | 'base' | 'sh' | 'spark']> = [
    // Left fluke
    [8, 5, 'spark'], [9, 4, 'hi'], [10, 4, 'hi'], [11, 4, 'hi'], [12, 5, 'hi'],
    [13, 5, 'hi'], [14, 6, 'hi'], [15, 6, 'hi'], [16, 7, 'hi'], [17, 8, 'hi'],
    [9, 5, 'base'], [10, 5, 'base'], [11, 5, 'base'], [12, 6, 'base'], [13, 6, 'base'],
    [14, 7, 'base'], [15, 7, 'base'], [16, 8, 'base'], [17, 9, 'base'],
    [10, 6, 'sh'], [11, 6, 'sh'], [12, 7, 'sh'], [13, 7, 'sh'], [14, 8, 'sh'],
    [15, 8, 'sh'], [16, 9, 'sh'],
    // Center collar
    [18, 8, 'hi'], [19, 8, 'spark'], [20, 9, 'hi'], [21, 10, 'hi'],
    [18, 9, 'base'], [19, 9, 'base'], [20, 10, 'base'], [19, 10, 'base'], [20, 11, 'sh'],
    // Right fluke
    [21, 11, 'hi'], [22, 12, 'hi'], [23, 13, 'hi'], [24, 14, 'hi'], [25, 15, 'hi'],
    [25, 16, 'hi'], [25, 17, 'hi'], [25, 18, 'hi'], [24, 19, 'spark'],
    [20, 12, 'base'], [21, 12, 'base'], [22, 13, 'base'], [23, 14, 'base'],
    [24, 15, 'base'], [24, 16, 'base'], [24, 17, 'base'], [24, 18, 'base'],
    [20, 13, 'sh'], [21, 13, 'sh'], [22, 14, 'sh'], [23, 15, 'sh'], [23, 16, 'sh'], [23, 17, 'sh'],
  ];

  for (const [hx, hy] of headPixels) {
    rect(ctx, hx - 1, hy - 1, 3, 3, out);
  }
  for (const [hx, hy, tone] of headPixels) {
    const col =
      tone === 'spark'
        ? '#ffffff'
        : tone === 'hi'
          ? headAccent
          : tone === 'base'
            ? headPrimary
            : headSecondary;
    px(ctx, hx, hy, col);
  }
  if (crystalGlow) {
    for (const [gx, gy] of [
      [7, 3],
      [14, 3],
      [26, 12],
      [26, 20],
    ]) {
      px(ctx, gx, gy, headAccent);
      px(ctx, gx + 1, gy, '#ffffff');
    }
  }
}

function drawFishingRod30(
  ctx: CanvasRenderingContext2D,
  rodPrimary: string,
  rodSecondary: string,
  rodAccent: string,
  tier: number
) {
  const out = THEME.ink.outline;
  // Diagonal rod blank from bottom-left (3, 26) to top-right (23, 4)
  for (let i = 0; i <= 20; i++) {
    const rx = 3 + i;
    const ry = 26 - Math.round(i * 1.1);
    const w = i < 6 ? 3 : 2;
    rect(ctx, rx - 1, ry - 1, w + 1, w + 1, out);
  }
  for (let i = 0; i <= 20; i++) {
    const rx = 3 + i;
    const ry = 26 - Math.round(i * 1.1);
    if (i < 6) {
      // Cork/wrapped grip
      px(ctx, rx, ry, i % 2 === 0 ? '#d97706' : '#f59e0b');
      px(ctx, rx + 1, ry, rodSecondary);
    } else {
      px(ctx, rx, ry, i % 3 === 0 ? rodAccent : rodPrimary);
      if (i < 14) px(ctx, rx + 1, ry, rodSecondary);
    }
  }

  // Spinning Reel mounted near (9, 20)
  drawDisc30(ctx, 10, 20, 3.2, rodSecondary, rodAccent, shadeHex(rodSecondary, -0.3), out);
  px(ctx, 10, 20, '#ffffff');

  // Fishing line dropping from tip (23, 4) down to bobber/lure at (24, 21)
  for (let ly = 5; ly <= 17; ly++) {
    px(ctx, 24, ly, tier >= 4 ? rodAccent : '#cbd5e1');
  }

  // Tiered Lure / Bobber at (24, 20)
  drawDisc30(
    ctx,
    24,
    20,
    tier >= 4 ? 3.5 : 2.8,
    tier >= 5 ? rodAccent : '#ef4444',
    '#ffffff',
    rodSecondary,
    out
  );
  // Hook below bobber
  px(ctx, 24, 24, out);
  px(ctx, 24, 25, '#e2e8f0');
  px(ctx, 23, 26, '#e2e8f0');
  px(ctx, 22, 25, '#ffffff');

  if (tier >= 3) {
    // Aura sparkles for higher-tier rods
    for (let s = 0; s < tier - 1; s++) {
      const sx = 6 + ((s * 7) % 14);
      const sy = 4 + ((s * 5) % 10);
      px(ctx, sx, sy, rodAccent);
      px(ctx, sx + 1, sy, '#ffffff');
    }
  }
}

function drawOreVeinTile30(
  ctx: CanvasRenderingContext2D,
  orePrimary: string,
  oreSecondary: string,
  oreAccent: string,
  rockBase: string,
  seed: number
) {
  drawStoneMatrix30(ctx, rockBase, shadeHex(rockBase, -0.18), shadeHex(rockBase, 0.14), seed, 'cobble');
  const out = THEME.ink.outline;
  const clusters: Array<[number, number, number, number]> = [
    [6, 6, 4, 3],
    [19, 7, 5, 4],
    [12, 14, 6, 4],
    [6, 21, 5, 4],
    [20, 20, 5, 4],
  ];
  for (const [cx, cy, rx, ry] of clusters) {
    drawDiamond30(ctx, cx, cy, rx * 0.7, ry * 0.7, orePrimary, oreAccent, oreSecondary, out);
  }
}

function drawRawOreChunk30(
  ctx: CanvasRenderingContext2D,
  def: ItemDef,
  tierIndex: number
) {
  const out = THEME.ink.outline;
  const p = def.colorPrimary;
  const s = def.colorSecondary;
  const a = def.colorAccent;

  // Dark matrix pedestal base at bottom
  bevel30(ctx, 5, 19, 20, 7, '#334155', '#64748b', '#1e293b', out);

  // Multi-spired crystalline / metallic raw ore cluster rising from matrix
  const spires: Array<[number, number, number, number]> = [
    [15, 13, 6, 9],
    [9, 15, 4.5, 6.5],
    [21, 15, 4.5, 6.5],
  ];
  if (tierIndex >= 5) {
    spires.push([12, 10, 4, 7], [18, 10, 4, 7]);
  }
  for (const [cx, cy, rx, ry] of spires) {
    drawDiamond30(ctx, cx, cy, rx, ry, p, a, s, out);
  }
  // Extra specular facet lines & sparkles for high-tier ores
  drawLine30(ctx, 15, 6, 15, 18, a, 1);
  px(ctx, 14, 7, '#ffffff');
  px(ctx, 15, 7, '#ffffff');
  if (tierIndex >= 4) {
    for (const [gx, gy] of [
      [5, 6],
      [24, 6],
      [4, 13],
      [25, 13],
    ]) {
      px(ctx, gx, gy, a);
      px(ctx, gx + 1, gy, '#ffffff');
    }
  }
}

function drawFragment30(
  ctx: CanvasRenderingContext2D,
  p: string,
  s: string,
  a: string,
  itemId = 201
) {
  const out = THEME.ink.outline;
  const deep = shadeHex(s, -0.32);
  // Dark mineral shadow cradle underneath shards
  rect(ctx, 6, 23, 18, 2, out);
  rect(ctx, 8, 22, 14, 2, deep);

  // Back-left & back-right secondary crushed shards
  drawDiamond30(ctx, 8.5, 17.5, 4.2, 5.5, s, p, deep, out);
  drawDiamond30(ctx, 21, 17, 4.8, 5.8, p, a, s, out);

  // Dominant center fractured crystal / ore fragment
  drawDiamond30(ctx, 14.5, 13.5, 6.2, 8.2, p, a, s, out);
  drawLine30(ctx, 14, 7, 13, 18, a, 1);
  px(ctx, 13, 8, '#ffffff');
  px(ctx, 14, 9, '#ffffff');
  px(ctx, 20, 14, '#ffffff');

  // Tier-distinctive surface accents for Silver..Divinium
  if (itemId === 206) {
    // Diamond Fragment prism gleam
    px(ctx, 16, 12, '#ffffff');
    px(ctx, 15, 13, '#e0f2fe');
    px(ctx, 9, 15, '#ffffff');
  } else if (itemId === 207 || itemId === 205) {
    // Silver & Platinum mirror glint
    drawLine30(ctx, 11, 11, 16, 11, '#ffffff', 1);
  } else if (itemId === 208) {
    // Cosmonite astral flecks
    px(ctx, 7, 9, '#f0abfc');
    px(ctx, 22, 10, '#67e8f9');
    px(ctx, 16, 16, '#fef08a');
  } else if (itemId === 209) {
    // Divinium solar halo specks
    px(ctx, 7, 8, '#fef08a');
    px(ctx, 22, 8, '#ffffff');
    px(ctx, 15, 4, '#fef08a');
  }
}

function drawIngot30(
  ctx: CanvasRenderingContext2D,
  p: string,
  s: string,
  a: string,
  itemId = 210
) {
  const out = THEME.ink.outline;
  const deep = shadeHex(s, -0.34);
  // Bottom foundry bullion bar
  bevel30(ctx, 3, 16, 24, 9, s, p, deep, out);
  rect(ctx, 5, 18, 20, 2, p);
  // Top stacked chamfered bullion bar
  bevel30(ctx, 6, 8, 18, 10, p, a, s, out);
  // Top reflective crown plate
  rect(ctx, 9, 10, 12, 4, mixHex(p, a, 0.55));
  rect(ctx, 9, 10, 7, 1, '#ffffff');
  px(ctx, 16, 10, '#ffffff');
  // Foundry hallmark stamp
  rect(ctx, 13, 12, 4, 2, s);
  px(ctx, 14, 12, deep);

  if (itemId === 215 || itemId === 216) {
    // Diamond & Platinum razor sheen
    drawLine30(ctx, 20, 9, 22, 12, '#ffffff', 1);
  } else if (itemId === 217) {
    // Cosmonite stellar core dots
    px(ctx, 7, 6, '#e879f9');
    px(ctx, 22, 6, '#67e8f9');
    px(ctx, 15, 11, '#fef08a');
  } else if (itemId === 218) {
    // Divinium royal brilliance
    px(ctx, 14, 5, '#fef08a');
    px(ctx, 15, 5, '#ffffff');
    px(ctx, 7, 7, '#fef08a');
    px(ctx, 22, 7, '#fef08a');
  }
}

function drawFish30(
  ctx: CanvasRenderingContext2D,
  bodyPrimary: string,
  bodySecondary: string,
  finAccent: string,
  variant: 'minnow' | 'carp' | 'trout' | 'slimefin'
) {
  const out = THEME.ink.outline;
  const bodyRx = variant === 'carp' ? 9 : variant === 'minnow' ? 7.5 : 8.5;
  const bodyRy = variant === 'carp' ? 6.5 : variant === 'minnow' ? 4.2 : 5.2;

  // Forked caudal tail fin at right (21..27, 9..21)
  for (let ty = 9; ty <= 21; ty++) {
    const dist = Math.abs(ty - 15);
    const txStart = 20 + Math.floor(dist * 0.4);
    const txEnd = 25 + Math.floor(dist * 0.35);
    rect(ctx, txStart - 1, ty - 1, txEnd - txStart + 3, 3, out);
  }
  for (let ty = 9; ty <= 21; ty++) {
    const dist = Math.abs(ty - 15);
    const txStart = 20 + Math.floor(dist * 0.4);
    const txEnd = 25 + Math.floor(dist * 0.35);
    rect(ctx, txStart, ty, Math.max(1, txEnd - txStart + 1), 1, dist % 2 === 0 ? finAccent : bodySecondary);
  }

  // Dorsal fin on top (11..18, 6..10) & ventral fin on bottom
  bevel30(ctx, 11, 6, 7, 5, bodySecondary, finAccent, shadeHex(bodySecondary, -0.25), out);
  bevel30(ctx, 12, 19, 6, 4, bodySecondary, finAccent, shadeHex(bodySecondary, -0.25), out);

  // Elliptical fish body centered at (13, 15)
  for (let y = 7; y <= 23; y++) {
    for (let x = 3; x <= 22; x++) {
      const dx = (x - 13) / bodyRx;
      const dy = (y - 15) / bodyRy;
      const d = Math.hypot(dx, dy);
      if (d <= 1.14 && d > 0.94) {
        px(ctx, x, y, out);
      } else if (d <= 0.94) {
        if (dy < -0.3) px(ctx, x, y, bodySecondary);
        else if (dy > 0.35) px(ctx, x, y, finAccent);
        else {
          // Scale pattern
          const scale = (x + y) % 3 === 0;
          px(ctx, x, y, scale ? mixHex(bodyPrimary, finAccent, 0.35) : bodyPrimary);
        }
      }
    }
  }

  // Gill arch & eye at left (7..9, 13..16)
  px(ctx, 10, 13, out);
  px(ctx, 10, 14, out);
  px(ctx, 10, 15, out);
  px(ctx, 10, 16, out);
  rect(ctx, 6, 13, 3, 3, '#ffffff');
  rect(ctx, 6, 14, 2, 2, out);
  px(ctx, 7, 13, '#ffffff');

  if (variant === 'slimefin') {
    // Glowing toxic slime droplets & dorsal spines
    for (const [gx, gy] of [
      [8, 6],
      [15, 4],
      [10, 24],
      [18, 24],
    ]) {
      px(ctx, gx, gy, '#a3e635');
      px(ctx, gx, gy + 1, '#4ade80');
    }
  } else if (variant === 'trout') {
    // Rainbow lateral stripe & ice sparkles
    rect(ctx, 8, 15, 11, 1, '#f472b6');
    px(ctx, 7, 8, '#ffffff');
    px(ctx, 19, 7, '#bae6fd');
  }
}

/**
 * Draws the native 30x30 (30-bit) pixel art for any non-farmable item in CATALOG.
 * Returns true if handled, false if the itemId is a farmable block/seed (900..939, 950..989) or Empty Air (0).
 */
export function drawCatalogItemRaw30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def: ItemDef | undefined = CATALOG[itemId],
  variant = 0,
  seamless = false
): boolean {
  if (itemId === 0 || isFarmableExcluded(itemId)) return false;

  const out = THEME.ink.outline;
  if (drawCrop30Sprite(ctx, itemId, out)) return true;
  if (itemId >= 414 && itemId <= 453 && drawKnightAuraCatalogIcon30(ctx, itemId, out)) {
    return true;
  }
  if (itemId >= 454 && itemId <= 473 && drawSciFiArmorCatalogIcon30(ctx, itemId, out)) {
    return true;
  }
  if (itemId >= 1140 && itemId <= 1169 && drawModernStructuralTile30(ctx, itemId, out, variant, seamless)) {
    return true;
  }
  if (itemId >= 1300 && itemId <= 1328 && drawPondItem30(ctx, itemId)) {
    return true;
  }
  if (drawRedesignedBlock30(ctx, itemId, def, out, variant, seamless)) {
    return true;
  }
  const p = def?.colorPrimary ?? '#64748b';
  const s = def?.colorSecondary ?? '#334155';
  const a = def?.colorAccent ?? '#cbd5e1';

  switch (itemId) {
    // =========================================================================
    // 1. CORE TOOLS, PRIMITIVES, LOCKS, FLUIDS, MACHINES & SCROLL (1..157)
    // =========================================================================
    case 1: {
      // Builder Fist — Armored leather builder gauntlet with brass knuckle plates
      bevel30(ctx, 6, 9, 18, 14, '#d97706', '#fbbf24', '#92400e', out);
      // Four articulated fingers across top
      for (let f = 0; f < 4; f++) {
        bevel30(ctx, 6 + f * 4, 6, 5, 6, '#f59e0b', '#fde68a', '#b45309', out);
      }
      // Thumb tucked across front
      bevel30(ctx, 4, 13, 8, 5, '#f59e0b', '#fde68a', '#b45309', out);
      // Studded leather wrist cuff
      bevel30(ctx, 7, 21, 16, 6, '#78350f', '#a16207', '#451a03', out);
      for (const rx of [10, 15, 20]) {
        px(ctx, rx, 23, '#fde047');
        px(ctx, rx, 12, '#fef08a');
      }
      return true;
    }

    case 2: {
      // Tinker Wrench — Forged chrome-vanadium S-spanner with calibration dial
      drawLine30(ctx, 7, 23, 22, 8, out, 7);
      drawLine30(ctx, 7, 23, 22, 8, '#64748b', 5);
      drawLine30(ctx, 7, 22, 21, 8, '#cbd5e1', 2);
      // Upper open jaw at (21, 8)
      bevel30(ctx, 17, 3, 10, 9, '#94a3b8', '#f8fafc', '#475569', out);
      rect(ctx, 21, 3, 5, 5, 'rgba(0,0,0,0)');
      rect(ctx, 21, 4, 4, 4, out);
      // Worm-gear adjustment dial
      rect(ctx, 17, 10, 4, 2, '#38bdf8');
      // Lower ring-spanner eye at (7, 23)
      drawDisc30(ctx, 7, 23, 4.5, '#94a3b8', '#f8fafc', '#475569', out);
      drawDisc30(ctx, 7, 23, 1.8, '#0f172a', '#38bdf8', '#0f172a', out);
      return true;
    }

    case 3: {
      // Sky background — Stratospheric azure gradient with fluffy cumulus cloud
      for (let y = 0; y < 30; y++) {
        const t = y / 29;
        rect(ctx, 0, y, 30, 1, mixHex('#38bdf8', '#bae6fd', t));
      }
      drawDisc30(ctx, 11, 15, 4.5, '#f8fafc', '#ffffff', '#cbd5e1', '#94a3b8');
      drawDisc30(ctx, 16, 14, 5.2, '#ffffff', '#ffffff', '#cbd5e1', '#94a3b8');
      drawDisc30(ctx, 21, 16, 3.8, '#f8fafc', '#ffffff', '#cbd5e1', '#94a3b8');
      return true;
    }

    case 10: {
      // Abyssal Bedrock — Indestructible dark tectonic plates with void-violet seams
      drawStoneMatrix30(ctx, '#1e293b', '#0f172a', '#475569', 10, 'cobble');
      // Deep interlocking obsidian plates & abyssal runes
      for (const [bx, by, bw, bh] of [
        [2, 2, 12, 11],
        [15, 2, 13, 12],
        [2, 14, 14, 14],
        [17, 15, 11, 13],
      ]) {
        bevel30(ctx, bx, by, bw, bh, '#1e293b', '#475569', '#090d16', out);
        px(ctx, bx + 2, by + 2, '#6366f1');
        px(ctx, bx + bw - 3, by + bh - 3, '#312e81');
      }
      return true;
    }

    case 100: {
      // World Gate (Entrance Portal) — Tapered 2.5D astral-basalt & brass archway matching 1×2 world sprite
      // Stepped crown apex & arch crest
      rect(ctx, 12, 0, 6, 2, out);
      rect(ctx, 13, 1, 4, 1, '#fef08a');
      rect(ctx, 7, 2, 16, 3, out);
      rect(ctx, 8, 3, 14, 2, '#64748b');
      rect(ctx, 8, 3, 8, 1, '#94a3b8');
      rect(ctx, 3, 4, 24, 4, out);
      rect(ctx, 4, 5, 22, 3, '#3b4760');
      rect(ctx, 4, 5, 11, 1, '#64748b');
      rect(ctx, 22, 5, 4, 3, '#1e293b');

      // Twin fluted basalt pillars with sunlit left bevel, brass trim rails, and cyan conduit runes
      rect(ctx, 2, 8, 6, 18, out);
      rect(ctx, 3, 8, 4, 18, '#3b4760');
      rect(ctx, 3, 8, 1, 18, '#94a3b8');
      rect(ctx, 6, 8, 1, 18, '#f59e0b');
      rect(ctx, 6, 10, 1, 4, '#fef08a');

      rect(ctx, 22, 8, 6, 18, out);
      rect(ctx, 23, 8, 4, 18, '#3b4760');
      rect(ctx, 26, 8, 1, 18, '#1e293b');
      rect(ctx, 23, 8, 1, 18, '#eab308');

      // Waist bracket flanges + pillar rune gems
      rect(ctx, 1, 15, 2, 4, out);
      rect(ctx, 2, 16, 1, 2, '#94a3b8');
      rect(ctx, 27, 15, 2, 4, out);
      rect(ctx, 27, 16, 1, 2, '#64748b');
      for (const ry of [11, 16, 21]) {
        rect(ctx, 4, ry, 1, 2, '#38bdf8');
        px(ctx, 4, ry, '#e0f2fe');
        rect(ctx, 25, ry, 1, 2, '#38bdf8');
        px(ctx, 25, ry, '#e0f2fe');
      }

      // Inner gilded brass vault arch rim
      rect(ctx, 8, 6, 14, 1, '#fef08a');
      rect(ctx, 7, 7, 2, 2, '#f59e0b');
      rect(ctx, 21, 7, 2, 2, '#eab308');

      // Crown diamond keystone gem
      rect(ctx, 12, 1, 6, 6, out);
      rect(ctx, 13, 2, 4, 4, '#eab308');
      px(ctx, 13, 2, '#fef08a');
      rect(ctx, 14, 3, 2, 2, '#38bdf8');
      px(ctx, 14, 3, '#ffffff');

      // Swirling cyan-indigo dimensional membrane inside aperture (x = 7..22, y = 8..25)
      for (let y = 8; y < 26; y++) {
        for (let x = 7; x < 23; x++) {
          if (y === 8 && (x < 9 || x > 20)) continue;
          const dx = x - 14.5;
          const dy = (y - 16.5) * 0.72;
          const r = Math.hypot(dx, dy);
          const angle = Math.atan2(dy, dx) + r * 0.52;
          const swirl = Math.sin(angle * 2);
          if (r < 2.0) px(ctx, x, y, '#ffffff');
          else if (swirl > 0.35) px(ctx, x, y, '#7dd3fc');
          else if (swirl > -0.25) px(ctx, x, y, '#0284c7');
          else px(ctx, x, y, '#312e81');
        }
      }

      // Grounded threshold plinth with brass corner brackets & glowing cyan rail
      rect(ctx, 0, 25, 30, 5, out);
      rect(ctx, 1, 26, 28, 3, '#3b4760');
      rect(ctx, 1, 26, 28, 1, '#cbd5e1');
      rect(ctx, 1, 25, 5, 4, out);
      rect(ctx, 2, 26, 3, 2, '#eab308');
      px(ctx, 2, 26, '#fef08a');
      rect(ctx, 24, 25, 5, 4, out);
      rect(ctx, 25, 26, 3, 2, '#eab308');
      rect(ctx, 7, 27, 16, 2, out);
      rect(ctx, 9, 27, 12, 1, '#38bdf8');
      rect(ctx, 13, 27, 4, 1, '#ffffff');
      return true;
    }

    case 101: {
      // World Lock — Royal sunforged gold vault lock with ruby crown crest
      // Heavy steel shackle at top
      bevel30(ctx, 7, 1, 16, 10, '#cbd5e1', '#ffffff', '#64748b', out);
      rect(ctx, 11, 4, 8, 7, '#0f172a');
      // Ornate gold lock body
      bevel30(ctx, 2, 9, 26, 20, '#eab308', '#fef08a', '#a16207', out);
      bevel30(ctx, 4, 11, 22, 16, '#f59e0b', '#fde047', '#b45309', out);
      // Royal ruby & emerald corner gems
      for (const [gx, gy, col] of [
        [6, 13, '#ef4444'],
        [22, 13, '#ef4444'],
        [6, 23, '#10b981'],
        [22, 23, '#10b981'],
      ] as const) {
        rect(ctx, gx, gy, 2, 2, col);
        px(ctx, gx, gy, '#ffffff');
      }
      // Center crown emblem & glowing keyhole
      rect(ctx, 11, 13, 8, 3, '#dc2626');
      px(ctx, 11, 12, '#fef08a');
      px(ctx, 14, 12, '#fef08a');
      px(ctx, 18, 12, '#fef08a');
      drawDisc30(ctx, 15, 20, 2.5, '#0f172a', '#38bdf8', '#0f172a', '#fef08a');
      rect(ctx, 14, 21, 2, 4, '#0f172a');
      return true;
    }

    case 102: {
      // Builder Area Lock (Small Lock) — Burnished bronze padlock with emerald indicator
      bevel30(ctx, 8, 2, 14, 10, '#94a3b8', '#f8fafc', '#475569', out);
      rect(ctx, 11, 5, 8, 7, '#0f172a');
      bevel30(ctx, 4, 10, 22, 18, '#d97706', '#fcd34d', '#78350f', out);
      bevel30(ctx, 6, 12, 18, 14, '#b45309', '#f59e0b', '#451a03', out);
      // Keyhole & emerald status gem
      drawDisc30(ctx, 15, 18, 2.2, '#0f172a', '#4ade80', '#0f172a', '#fcd34d');
      rect(ctx, 14, 19, 2, 4, '#0f172a');
      rect(ctx, 8, 14, 2, 2, '#22c55e');
      px(ctx, 8, 14, '#ffffff');
      return true;
    }

    case 103: {
      // Personal Vending Machine — Lit display cabinet with shelves, price screen & chute
      bevel30(ctx, 2, 1, 26, 28, '#0284c7', '#7dd3fc', '#0c4a6e', out);
      // Top illuminated header banner
      bevel30(ctx, 4, 3, 22, 5, '#0f172a', '#38bdf8', '#020617', out);
      rect(ctx, 6, 5, 18, 1, '#fde047');
      // Glass display window (left) with 2 merchandise shelves
      bevel30(ctx, 4, 9, 15, 13, '#082f49', '#38bdf8', '#041e30', out);
      rect(ctx, 5, 14, 13, 1, '#94a3b8');
      rect(ctx, 5, 19, 13, 1, '#94a3b8');
      // Merchandise items on shelves
      rect(ctx, 6, 11, 3, 3, '#f43f5e');
      rect(ctx, 10, 11, 3, 3, '#22c55e');
      rect(ctx, 14, 11, 3, 3, '#eab308');
      rect(ctx, 6, 16, 3, 3, '#a855f7');
      rect(ctx, 10, 16, 3, 3, '#38bdf8');
      rect(ctx, 14, 16, 3, 3, '#f97316');
      // Right control strip: coin slot & keypad
      bevel30(ctx, 20, 9, 6, 13, '#1e293b', '#64748b', '#0f172a', out);
      rect(ctx, 22, 11, 2, 2, '#facc15');
      rect(ctx, 21, 15, 4, 4, '#38bdf8');
      // Bottom pickup flap
      bevel30(ctx, 4, 23, 22, 5, '#0f172a', '#475569', '#020617', out);
      rect(ctx, 8, 25, 14, 1, '#38bdf8');
      return true;
    }

    case 110: {
      // Shallow Water Block — Cascading crystalline spring with whitecap foam & caustics
      bevel30(ctx, 0, 0, 30, 30, '#0284c7', '#7dd3fc', '#0369a1', '#0c4a6e');
      for (let y = 2; y < 28; y++) {
        for (let x = 2; x < 28; x++) {
          const wave = Math.sin(x * 0.45 + y * 0.3) + Math.cos(y * 0.55 - x * 0.25);
          if (y <= 5) px(ctx, x, y, y <= 3 ? '#ffffff' : '#bae6fd');
          else if (wave > 1.15) px(ctx, x, y, '#e0f2fe');
          else if (wave > 0.45) px(ctx, x, y, '#38bdf8');
          else if (wave < -0.65) px(ctx, x, y, '#0369a1');
        }
      }
      return true;
    }

    case 113: {
      // Ocean Water Block — Rolling deep-cobalt oceanic current with sapphire swells & sea-spray crest
      bevel30(ctx, 0, 0, 30, 30, '#1d4ed8', '#60a5fa', '#1e3a8a', '#172554');
      for (let y = 2; y < 28; y++) {
        for (let x = 2; x < 28; x++) {
          const swell = Math.sin(x * 0.38 + y * 0.42) + Math.cos(y * 0.48 - x * 0.3);
          if (y <= 5) px(ctx, x, y, y <= 3 ? '#e0f2fe' : '#93c5fd');
          else if (swell > 1.1) px(ctx, x, y, '#bfdbfe');
          else if (swell > 0.4) px(ctx, x, y, '#3b82f6');
          else if (swell < -0.6) px(ctx, x, y, '#172554');
        }
      }
      return true;
    }

    case 114: {
      // Darkdepth Water Block — High-pressure abyssal trench water with bioluminescent violet-cyan currents
      bevel30(ctx, 0, 0, 30, 30, '#312e81', '#818cf8', '#1e1b4b', '#090d16');
      for (let y = 2; y < 28; y++) {
        for (let x = 2; x < 28; x++) {
          const abyss = Math.sin(x * 0.42 + y * 0.36) + Math.cos(y * 0.52 - x * 0.28);
          if (y <= 5) px(ctx, x, y, y <= 3 ? '#c7d2fe' : '#6366f1');
          else if (abyss > 1.2) px(ctx, x, y, '#38bdf8');
          else if (abyss > 0.45) px(ctx, x, y, '#4f46e5');
          else if (abyss < -0.6) px(ctx, x, y, '#0f0e26');
        }
      }
      return true;
    }

    case 111: {
      // Acid Vat — Industrial hazard tank brimming with bubbling neon-lime acid
      bevel30(ctx, 0, 0, 30, 30, '#166534', '#4ade80', '#052e16', out);
      // Hazard stripe top & bottom rims
      for (let x = 1; x < 29; x++) {
        const stripe = ((x + 1) >> 1) % 2 === 0 ? '#facc15' : '#1e293b';
        px(ctx, x, 1, stripe);
        px(ctx, x, 2, stripe);
        px(ctx, x, 27, stripe);
        px(ctx, x, 28, stripe);
      }
      // Bubbling corrosive fluid interior
      rect(ctx, 2, 4, 26, 22, '#15803d');
      rect(ctx, 2, 4, 26, 4, '#bef264');
      rect(ctx, 2, 8, 26, 5, '#4ade80');
      for (const [bx, by, br] of [
        [7, 12, 2.2],
        [15, 16, 2.8],
        [22, 11, 2.0],
        [11, 21, 1.8],
        [20, 20, 2.2],
      ]) {
        drawDisc30(ctx, bx, by, br, '#86efac', '#ecfccb', '#16a34a', '#14532d');
      }
      return true;
    }

    case 112: {
      // Bounce Pad — Coiled spring-steel launcher with crimson-gold chevron cushion
      rect(ctx, 0, 0, 30, 30, 'rgba(0,0,0,0)');
      // Heavy steel baseplate
      bevel30(ctx, 2, 23, 26, 6, '#475569', '#94a3b8', '#1e293b', out);
      // Twin coiled steel springs
      for (let sy = 12; sy <= 22; sy += 3) {
        bevel30(ctx, 6, sy, 18, 3, '#cbd5e1', '#ffffff', '#64748b', out);
      }
      // High-visibility launcher cushion pad on top
      bevel30(ctx, 1, 5, 28, 8, '#e11d48', '#fda4af', '#881337', out);
      // Upward launch chevrons
      for (const cx of [8, 15, 22]) {
        px(ctx, cx, 7, '#fef08a');
        px(ctx, cx - 1, 8, '#fef08a');
        px(ctx, cx + 1, 8, '#fef08a');
        px(ctx, cx - 2, 9, '#facc15');
        px(ctx, cx + 2, 9, '#facc15');
      }
      return true;
    }

    case 120: {
      // Stone Furnace (Redesigned) — Basalt & riveted iron foundry with chimney cap, heat gauge & blazing hearth
      drawBricks30(ctx, '#475569', '#1e293b', 120, { rows: 5 });
      // Flared chimney stack & dark iron collar at top
      bevel30(ctx, 8, 0, 14, 4, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 2, 3, 26, 5, '#334155', '#cbd5e1', '#0f172a', out);
      // Corner brass rivets & thermal dial gauge
      px(ctx, 4, 5, '#f59e0b');
      px(ctx, 25, 5, '#f59e0b');
      drawDisc30(ctx, 15, 5, 2.3, '#fde047', '#ffffff', '#ea580c', out);
      // Heavy iron arch frame around firebox
      bevel30(ctx, 5, 9, 20, 16, '#1e293b', '#64748b', '#020617', out);
      // Roaring multi-layer coal/magma hearth
      rect(ctx, 7, 11, 16, 12, '#7c2d12');
      rect(ctx, 8, 13, 14, 10, '#ea580c');
      rect(ctx, 9, 15, 12, 8, '#f59e0b');
      rect(ctx, 11, 18, 8, 5, '#fef08a');
      rect(ctx, 13, 20, 4, 3, '#ffffff');
      // Forged iron grate bars
      for (const gx of [10, 14, 18, 21]) {
        rect(ctx, gx, 11, 1, 12, '#0f172a');
      }
      // Ash tray base plate
      bevel30(ctx, 4, 25, 22, 4, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 12, 26, 6, 2, '#f59e0b');
      return true;
    }

    case 121: {
      // BFG Auto-Collector — Magnetic vacuum harvester with glowing cyan vortex turbine
      bevel30(ctx, 1, 1, 28, 28, '#0f172a', '#38bdf8', '#020617', out);
      bevel30(ctx, 3, 3, 24, 24, '#1e293b', '#64748b', '#090d16', out);
      // Gold magnetic bus coils on all 4 sides
      rect(ctx, 12, 1, 6, 3, '#facc15');
      rect(ctx, 12, 26, 6, 3, '#facc15');
      rect(ctx, 1, 12, 3, 6, '#facc15');
      rect(ctx, 26, 12, 3, 6, '#facc15');
      // Central cyan plasma turbine core
      drawDisc30(ctx, 15, 15, 8.5, '#0284c7', '#7dd3fc', '#0c4a6e', out);
      drawDisc30(ctx, 15, 15, 5.2, '#22d3ee', '#cffafe', '#0284c7', out);
      drawDisc30(ctx, 15, 15, 2.2, '#ffffff', '#ffffff', '#67e8f9', '#0284c7');
      return true;
    }

    case 122: {
      // Exchange Terminal — Financial brokerage console with live candlestick chart & keypad
      bevel30(ctx, 1, 1, 28, 28, '#1e293b', '#64748b', '#0f172a', out);
      // Gold marquee header
      bevel30(ctx, 3, 2, 24, 5, '#b45309', '#fde047', '#78350f', out);
      // Dark green CRT trading screen
      bevel30(ctx, 3, 7, 24, 14, '#052e16', '#22c55e', '#022c22', out);
      // Grid lines & rising green/gold candlestick bars
      for (const [cx, cy, ch, col] of [
        [6, 16, 3, '#ef4444'],
        [9, 14, 4, '#22c55e'],
        [12, 13, 5, '#4ade80'],
        [15, 15, 3, '#ef4444'],
        [18, 11, 6, '#4ade80'],
        [21, 9, 7, '#facc15'],
        [24, 8, 8, '#fde047'],
      ] as const) {
        rect(ctx, cx, cy, 2, ch, col);
        px(ctx, cx, cy - 1, '#ffffff');
      }
      // Brass keyboard deck at bottom
      bevel30(ctx, 3, 22, 24, 6, '#334155', '#94a3b8', '#0f172a', out);
      for (let kx = 5; kx <= 23; kx += 3) {
        rect(ctx, kx, 24, 2, 2, kx === 23 ? '#22c55e' : '#eab308');
      }
      return true;
    }

    case 123: {
      // Mining Shaft Scroll — Rolled expedition vellum with gilded dowels & crimson wax seal
      // Top & bottom wooden scroll rollers with gold finials
      bevel30(ctx, 3, 3, 24, 4, '#92400e', '#f59e0b', '#451a03', out);
      bevel30(ctx, 3, 23, 24, 4, '#92400e', '#f59e0b', '#451a03', out);
      rect(ctx, 2, 4, 2, 2, '#fde047');
      rect(ctx, 26, 4, 2, 2, '#fde047');
      rect(ctx, 2, 24, 2, 2, '#fde047');
      rect(ctx, 26, 24, 2, 2, '#fde047');
      // Parchment body
      bevel30(ctx, 5, 6, 20, 18, '#fde68a', '#fef9c3', '#d97706', out);
      // Map contour lines & shaft diagram
      rect(ctx, 8, 9, 14, 1, '#92400e');
      rect(ctx, 8, 12, 10, 1, '#b45309');
      rect(ctx, 8, 15, 12, 1, '#b45309');
      // Crimson wax seal with gold ribbon at bottom-right
      drawDisc30(ctx, 19, 19, 3.2, '#dc2626', '#fca5a5', '#7f1d1d', out);
      px(ctx, 19, 19, '#fde047');
      return true;
    }

    case 124: {
      // Ore Crusher — Slate-steel industrial pulverizer with funnel hopper, serrated crushing jaws & cyan conduits
      // Wide top steel hopper
      bevel30(ctx, 3, 1, 24, 6, '#475569', '#cbd5e1', '#1e293b', out);
      rect(ctx, 6, 2, 18, 3, '#0f172a');
      // Ore pellets sitting inside hopper throat
      px(ctx, 10, 3, '#f59e0b');
      px(ctx, 15, 2, '#38bdf8');
      px(ctx, 19, 3, '#e2e8f0');
      // Armored chassis housing
      bevel30(ctx, 2, 7, 26, 18, '#1e293b', '#64748b', '#090d16', out);
      // Twin glowing cyan hydro-core side conduits
      rect(ctx, 4, 9, 2, 13, '#0284c7');
      rect(ctx, 4, 11, 2, 9, '#67e8f9');
      rect(ctx, 24, 9, 2, 13, '#0284c7');
      rect(ctx, 24, 11, 2, 9, '#67e8f9');
      // Recessed crushing bay
      bevel30(ctx, 7, 9, 16, 12, '#020617', '#334155', '#020617', out);
      // Opposing serrated steel crusher teeth
      for (const ty of [11, 14, 17]) {
        rect(ctx, 8, ty, 5, 2, '#94a3b8');
        px(ctx, 13, ty + 1, '#e2e8f0');
        rect(ctx, 17, ty, 5, 2, '#94a3b8');
        px(ctx, 16, ty, '#e2e8f0');
      }
      // Mineral spark between crushing jaws
      px(ctx, 14, 14, '#67e8f9');
      px(ctx, 15, 15, '#ffffff');
      // Bottom output extraction chute & bolts
      bevel30(ctx, 5, 25, 20, 4, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 10, 26, 10, 2, '#020617');
      rect(ctx, 12, 26, 6, 1, '#38bdf8');
      return true;
    }

    // =========================================================================
    // 2. 7 TIERED PICKAXES, FARMING HOE & 6 TIERED FISHING RODS (130..143)
    // =========================================================================
    case 130: {
      // 1. Wooden Branchaxe — Gnarled timber branchaxe with twine lashings & leaf sprout
      drawPickaxe30(ctx, '#9c6b3b', '#5c3c1e', '#cfa36e', '#784820', false);
      // Twine cross-lashing around collar (18..20, 8..10)
      px(ctx, 18, 9, '#fde68a');
      px(ctx, 19, 10, '#d97706');
      px(ctx, 20, 9, '#fde68a');
      // Tiny green leaf sprout on the wooden branch head
      px(ctx, 12, 3, '#166534');
      px(ctx, 13, 3, '#4ade80');
      px(ctx, 13, 2, '#86efac');
      return true;
    }
    case 131: {
      // 2. Stonetip Pickaxe — Chipped flint & quarry stone head lashed to ash handle
      drawPickaxe30(ctx, '#94a3b8', '#475569', '#e2e8f0', '#8b5a2b', false);
      // Rawhide cord lashing at collar
      px(ctx, 18, 9, '#b45309');
      px(ctx, 19, 9, '#f59e0b');
      px(ctx, 20, 10, '#b45309');
      return true;
    }
    case 132: {
      // 3. Cooper Pickaxe — Hammered burnished copper pickaxe with warm metallic sheen
      drawPickaxe30(ctx, '#e07a3c', '#7c3818', '#fdba74', '#6b4222', false);
      px(ctx, 19, 9, '#fef08a');
      return true;
    }
    case 133: {
      // Farming Hoe — Curved steel cultivator blade on long timber handle
      drawLine30(ctx, 4, 25, 22, 7, out, 5);
      drawLine30(ctx, 4, 25, 22, 7, '#a16207', 3);
      drawLine30(ctx, 4, 24, 21, 7, '#f59e0b', 1);
      // Single curved cultivator blade sweeping down-right from (20, 6) to (26, 15)
      bevel30(ctx, 18, 4, 9, 5, '#cbd5e1', '#ffffff', '#475569', out);
      bevel30(ctx, 22, 8, 5, 8, '#94a3b8', '#f8fafc', '#334155', out);
      rect(ctx, 23, 14, 3, 2, '#facc15');
      return true;
    }
    case 134: {
      // 4. Iron Pickaxe — Tempered forged-iron pickaxe with polished steel bevels
      drawPickaxe30(ctx, '#cbd5e1', '#475569', '#ffffff', '#78350f', false);
      px(ctx, 19, 9, '#38bdf8');
      return true;
    }
    case 141: {
      // 5. Titanium Pickaxe — Orbital aerospace titanium with cyan diamond-beveled tips
      drawPickaxe30(ctx, '#7dd3fc', '#334155', '#f0f9ff', '#1e293b', false);
      px(ctx, 8, 5, '#38bdf8');
      px(ctx, 24, 19, '#38bdf8');
      px(ctx, 19, 9, '#f59e0b');
      return true;
    }
    case 142: {
      // 6. Crstalic Pickaxe — Resonant prism-crystal pickaxe pulsing with arcane lattice energy
      drawPickaxe30(ctx, '#c084fc', '#4c1d95', '#38bdf8', '#1e1b4b', true);
      px(ctx, 19, 9, '#f0abfc');
      return true;
    }
    case 143: {
      // 7. Universium Pickaxe — Cosmic singularity pickaxe in stellar gold & dark-matter violet
      drawPickaxe30(ctx, '#fbbf24', '#581c87', '#fef08a', '#311042', true);
      // Singularity star core at collar
      drawDiamond30(ctx, 19, 9, 2.5, 2.5, '#38bdf8', '#ffffff', '#7e22ce', out);
      px(ctx, 6, 8, '#e879f9');
      px(ctx, 21, 3, '#38bdf8');
      px(ctx, 27, 16, '#fde047');
      return true;
    }
    case 135: {
      // 1. Toy of a Rod — Bright playful red/yellow/blue plastic novelty rod
      drawFishingRod30(ctx, '#ef4444', '#1d4ed8', '#fde047', 1);
      // Extra playful yellow star sticker on reel
      px(ctx, 10, 20, '#fde047');
      return true;
    }
    case 136: {
      // 2. Rusty&Dusty Rod — Weathered oxidized scrap-iron & patina rod
      drawFishingRod30(ctx, '#b45309', '#57534e', '#a8a29e', 2);
      // Patina verdigris flecks
      px(ctx, 13, 15, '#5eead4');
      px(ctx, 17, 11, '#5eead4');
      return true;
    }
    case 137: {
      // 3. Hobbyist Fishing Rod — Balanced emerald fiberglass rod with brass reel
      drawFishingRod30(ctx, '#10b981', '#065f46', '#fcd34d', 3);
      return true;
    }
    case 138: {
      // 4. Competitive Fishing Rod — Tournament carbon-cyan rod with precision drag
      drawFishingRod30(ctx, '#38bdf8', '#1e3a8a', '#f0f9ff', 4);
      return true;
    }
    case 139: {
      // 5. Reinforced Strongman Rod — Heavy-duty steel & amber-gold braced winch rod
      drawFishingRod30(ctx, '#f59e0b', '#334155', '#fef08a', 5);
      // Reinforced steel cross-brace between reel and mid-blank
      drawLine30(ctx, 10, 17, 14, 14, '#94a3b8', 1);
      return true;
    }
    case 140: {
      // 6. Universal Master Rod — Apex celestial magenta-gold-cyan angler rod
      drawFishingRod30(ctx, '#e879f9', '#311042', '#38bdf8', 6);
      drawDiamond30(ctx, 10, 20, 2.5, 2.5, '#fbbf24', '#ffffff', '#7e22ce', out);
      return true;
    }

    // =========================================================================
    // 3. SHARE LOCKS, WORLDCORE, NPCS, WORLD BLAST & LOOTBOX (150..157)
    // =========================================================================
    case 150:
    case 151:
    case 152: {
      // Micro / Small / Cover Share Locks — Co-op guild locks with linked dual keyholes
      const tier = itemId - 150; // 0, 1, 2
      bevel30(ctx, 7, 2, 16, 9, '#cbd5e1', '#ffffff', '#475569', out);
      rect(ctx, 10, 5, 10, 6, '#0f172a');
      bevel30(ctx, 3, 9, 24, 19, p, a, s, out);
      bevel30(ctx, 5, 11, 20, 15, s, p, shadeHex(s, -0.25), out);
      // Linked twin keyholes symbolizing shared access
      drawDisc30(ctx, 11, 17, 2.0, '#0f172a', a, '#0f172a', '#ffffff');
      drawDisc30(ctx, 19, 17, 2.0, '#0f172a', a, '#0f172a', '#ffffff');
      rect(ctx, 13, 17, 4, 1, '#fef08a');
      rect(ctx, 10, 19, 2, 4, '#0f172a');
      rect(ctx, 18, 19, 2, 4, '#0f172a');
      // Tier pips along top of lock body
      for (let i = 0; i <= tier; i++) {
        rect(ctx, 11 + i * 3, 12, 2, 2, '#fef08a');
      }
      return true;
    }

    case 153: {
      // WorldCore — Celestial golden-cyan reactor orb inside an obsidian astrolabe frame
      bevel30(ctx, 1, 1, 28, 28, '#1e293b', '#64748b', '#090d16', out);
      // Golden corner astrolabe brackets
      for (const [cx, cy] of [
        [2, 2],
        [22, 2],
        [2, 22],
        [22, 22],
      ]) {
        bevel30(ctx, cx, cy, 6, 6, '#eab308', '#fef08a', '#a16207', out);
      }
      // Outer golden gyro ring & inner radiant cyan core
      drawDisc30(ctx, 15, 15, 9.5, '#f59e0b', '#fef08a', '#92400e', out);
      drawDisc30(ctx, 15, 15, 6.5, '#0284c7', '#7dd3fc', '#0c4a6e', out);
      drawDisc30(ctx, 15, 15, 3.2, '#e0f2fe', '#ffffff', '#38bdf8', '#0284c7');
      return true;
    }

    case 154: {
      return false;
    }

    case 155: {
      // World Blast — Bundled plasma demolition charges with digital countdown timer
      bevel30(ctx, 2, 2, 26, 26, '#1e293b', '#64748b', '#090d16', out);
      // Three vertical crimson dynamite/plasma cylinders
      for (const cx of [5, 12, 19]) {
        bevel30(ctx, cx, 4, 6, 22, '#dc2626', '#fca5a5', '#7f1d1d', out);
      }
      // Steel binding straps & central digital detonator display
      bevel30(ctx, 3, 11, 24, 8, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 9, 12, 12, 6, '#052e16', '#4ade80', '#022c22', out);
      rect(ctx, 11, 14, 8, 2, '#fef08a');
      return true;
    }

    case 156: {
      return false;
    }

    case 157: {
      // Starter Supply Lootbox — Iron-bound oak treasure chest with glowing golden star clasp
      bevel30(ctx, 2, 4, 26, 23, '#b45309', '#f59e0b', '#78350f', out);
      drawWoodPlanks30(ctx, '#b45309', 157);
      // Gold reinforcement corner brackets & vertical straps
      for (const sx of [5, 21]) {
        bevel30(ctx, sx, 2, 4, 26, '#eab308', '#fef08a', '#a16207', out);
      }
      // Horizontal lid seam with glowing cyan-gold loot seam
      rect(ctx, 1, 12, 28, 3, out);
      rect(ctx, 2, 13, 26, 1, '#38bdf8');
      // Center golden shield clasp
      bevel30(ctx, 11, 10, 8, 8, '#facc15', '#ffffff', '#b45309', out);
      rect(ctx, 14, 13, 2, 3, '#0f172a');
      return true;
    }

    case 158: {
      // Pixobyte Digichange — Cryptographic digital Bytomerge terminal with cyan/violet stock waveform
      bevel30(ctx, 0, 0, 30, 30, '#0f172a', '#06b6d4', '#020617', out);
      bevel30(ctx, 2, 2, 26, 17, '#042f2e', '#22d3ee', '#020617', out);
      // Cryptic stock ticker waveform & Pixobyte node
      drawLine30(ctx, 5, 14, 10, 10, '#10b981', 1);
      drawLine30(ctx, 10, 10, 15, 13, '#06b6d4', 1);
      drawLine30(ctx, 15, 13, 23, 6, '#a855f7', 2);
      drawDisc30(ctx, 23, 6, 2.2, '#67e8f9', '#ffffff', '#0891b2', out);
      // Lower cryptic keypad & wallet reader deck
      bevel30(ctx, 3, 20, 24, 8, '#1e1b4b', '#818cf8', '#090d16', out);
      for (const kx of [6, 11, 16, 21]) {
        rect(ctx, kx, 22, 3, 2, '#22d3ee');
        rect(ctx, kx, 25, 3, 1, '#a855f7');
      }
      return true;
    }

    case 159: {
      // Rift Gate Terminal (Icon) — Hollow arched portal ring on pedestal + circular keyslot
      // Pedestal
      bevel30(ctx, 2, 23, 26, 6, '#334155', '#64748b', '#0f172a', out);
      rect(ctx, 5, 25, 20, 2, '#0ea5e9');
      // Hollow portal arch silhouette
      drawDisc30(ctx, 15, 13, 11, '#3b4760', '#94a3b8', '#1e293b', out);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(15, 13, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Keyslot medallion at lower center
      drawDisc30(ctx, 15, 21, 4.2, '#f59e0b', '#fef08a', '#92400e', out);
      drawDisc30(ctx, 15, 21, 2.0, '#090d16', '#38bdf8', '#090d16', '#38bdf8');
      px(ctx, 15, 3, '#c084fc');
      px(ctx, 6, 10, '#38bdf8');
      px(ctx, 24, 10, '#38bdf8');
      return true;
    }

    // =========================================================================
    // 4. MINING FUEL, FRAGMENTS, INGOTS, FISH, BAIT & CULINARY DISHES (200..232)
    // =========================================================================
    case 200: {
      // Coal Fuel — Pressed glossy anthracite fuel briquettes with warm ember fissures
      drawDiamond30(ctx, 11, 17, 7, 6.5, '#1e293b', '#64748b', '#090d16', out);
      drawDiamond30(ctx, 20, 17, 6.5, 6, '#334155', '#94a3b8', '#0f172a', out);
      drawDiamond30(ctx, 15, 10.5, 6, 5.5, '#1e293b', '#94a3b8', '#090d16', out);
      // Crisp specular carbon edge
      px(ctx, 14, 7, '#cbd5e1');
      px(ctx, 15, 8, '#94a3b8');
      // Glowing ember veins
      for (const [ex, ey] of [
        [10, 16],
        [11, 17],
        [19, 17],
        [15, 11],
      ]) {
        px(ctx, ex, ey, '#f97316');
        px(ctx, ex + 1, ey, '#fef08a');
      }
      return true;
    }
    case 201:
    case 202:
    case 203:
    case 204:
    case 205:
    case 206:
    case 207:
    case 208:
    case 209:
      drawFragment30(ctx, p, s, a, itemId);
      return true;

    case 210:
    case 211:
    case 212:
    case 213:
    case 214:
    case 215:
    case 216:
    case 217:
    case 218:
      drawIngot30(ctx, p, s, a, itemId);
      return true;

    case 220:
      drawFish30(ctx, p, s, a, 'minnow');
      return true;
    case 221:
      drawFish30(ctx, p, s, a, 'carp');
      return true;
    case 222:
      drawFish30(ctx, p, s, a, 'trout');
      return true;
    case 223:
      drawFish30(ctx, p, s, a, 'slimefin');
      return true;

    case 224: {
      // Starter Earthworm Bait — Tackle tin of rich soil with wriggling pink earthworms
      bevel30(ctx, 4, 13, 22, 13, '#64748b', '#cbd5e1', '#334155', out);
      bevel30(ctx, 6, 11, 18, 6, '#451a03', '#78350f', '#270e02', out);
      // Segmented wriggling worms emerging from soil
      drawLine30(ctx, 9, 13, 12, 6, out, 4);
      drawLine30(ctx, 9, 13, 12, 6, '#f472b6', 2);
      drawLine30(ctx, 16, 13, 21, 7, out, 4);
      drawLine30(ctx, 16, 13, 21, 7, '#fb7185', 2);
      px(ctx, 12, 6, '#fbcfe8');
      px(ctx, 21, 7, '#fbcfe8');
      return true;
    }

    case 230: {
      // Glacier Fillet — Plated seared arctic trout fillet with lemon & frost sparkles
      bevel30(ctx, 2, 16, 26, 9, '#e2e8f0', '#ffffff', '#94a3b8', out);
      bevel30(ctx, 5, 10, 20, 9, '#38bdf8', '#bae6fd', '#0284c7', out);
      // Grill sear marks & salmon-pink glaze
      for (const gx of [8, 13, 18]) {
        drawLine30(ctx, gx, 11, gx + 2, 17, '#0c4a6e', 1);
      }
      // Lemon wedge & herb sprig
      drawDisc30(ctx, 21, 12, 2.5, '#facc15', '#fef9c3', '#ca8a04', out);
      rect(ctx, 7, 11, 3, 2, '#4ade80');
      return true;
    }

    case 231: {
      // Miner's Chowder — Cast-iron pot brimming with golden seafood & potato chowder
      bevel30(ctx, 3, 11, 24, 15, '#334155', '#64748b', '#0f172a', out);
      bevel30(ctx, 5, 9, 20, 6, '#f59e0b', '#fef08a', '#b45309', out);
      // Herbs & potato cubes floating in broth
      rect(ctx, 9, 11, 3, 2, '#fef9c3');
      rect(ctx, 16, 11, 3, 2, '#fde047');
      rect(ctx, 13, 10, 2, 2, '#22c55e');
      // Rising steam wisps
      px(ctx, 10, 5, '#ffffff');
      px(ctx, 15, 4, '#ffffff');
      px(ctx, 20, 6, '#ffffff');
      return true;
    }

    case 232: {
      // Abyssal Luck Broth — Ornate bowl of shimmering violet-emerald broth with golden egg
      bevel30(ctx, 3, 12, 24, 14, '#4c1d95', '#c084fc', '#2e1065', out);
      rect(ctx, 5, 18, 20, 2, '#facc15');
      bevel30(ctx, 5, 9, 20, 6, '#10b981', '#a7f3d0', '#047857', out);
      drawDisc30(ctx, 12, 11, 2.2, '#fef08a', '#ffffff', '#f59e0b', out);
      // Lucky star sparkles above bowl
      px(ctx, 9, 5, '#fde047');
      px(ctx, 15, 3, '#a7f3d0');
      px(ctx, 21, 5, '#f472b6');
      return true;
    }

    // =========================================================================
    // 5. WEARABLES (401..404)
    // =========================================================================
    case 401: {
      // Sunforged Monarch Crown — Five-spired imperial gold crown with rubies & sapphires
      bevel30(ctx, 3, 15, 24, 9, '#eab308', '#fef08a', '#a16207', out);
      // Five royal spires
      for (const [sx, sh] of [
        [4, 8],
        [9, 6],
        [13, 10],
        [18, 6],
        [22, 8],
      ]) {
        bevel30(ctx, sx, 16 - sh, 4, sh, '#facc15', '#ffffff', '#b45309', out);
        px(ctx, sx + 1, 15 - sh, '#fef08a');
      }
      // Crown jewels along circlet band
      rect(ctx, 6, 18, 3, 3, '#ef4444');
      rect(ctx, 13, 17, 4, 4, '#38bdf8');
      rect(ctx, 21, 18, 3, 3, '#ef4444');
      px(ctx, 14, 18, '#ffffff');
      return true;
    }

    case 402: {
      // Frontier Ranger Hat — Saddle-leather wide-brim outback hat with scarlet feather
      bevel30(ctx, 7, 7, 16, 11, '#92400e', '#d97706', '#451a03', out);
      // Hatband & gold buckle
      rect(ctx, 8, 15, 14, 2, '#451a03');
      rect(ctx, 13, 14, 4, 3, '#facc15');
      // Wide curved brim
      bevel30(ctx, 1, 17, 28, 5, '#78350f', '#b45309', '#270e02', out);
      // Scarlet plume feather on right
      drawLine30(ctx, 19, 14, 24, 6, '#dc2626', 3);
      drawLine30(ctx, 20, 13, 24, 6, '#fca5a5', 1);
      return true;
    }

    case 403: {
      // Crystal Sight Visor — Titanium cyber-visor with glowing cyan-magenta HUD lens
      bevel30(ctx, 2, 10, 26, 11, '#334155', '#94a3b8', '#0f172a', out);
      // Panoramic wrap-around neon lens
      bevel30(ctx, 4, 12, 22, 7, '#0284c7', '#67e8f9', '#0c4a6e', out);
      rect(ctx, 6, 13, 9, 2, '#e0f2fe');
      // Targeting reticle on right side of lens
      rect(ctx, 19, 14, 3, 3, '#f43f5e');
      px(ctx, 20, 15, '#ffffff');
      return true;
    }

    case 404: {
      // Aether Feather Wings (30-bit sculpted pixel art matching 410..413) — Layered sky-cyan & alabaster pinions with golden winged harness
      const palette: Record<string, string> = {
        K: '#151b26', // Selective crisp dark outline
        W: '#ffffff', // Pure sunlit feather specular
        A: '#e0f2fe', // Alabaster-sky upper feather
        B: '#bae6fd', // Mid sky-cyan covert
        C: '#38bdf8', // Crisp cyan shadow vane
        D: '#0284c7', // Deep recess quill shadow
        G: '#fef08a', // Harness gold highlight
        M: '#eab308', // Harness gold mid
        S: '#a16207', // Harness gold shade
        J: '#67e8f9', // Central sky gem
      };
      const leftWingRows = [
        '.......KKKK...', // y=2:  golden harness wing-mount top
        '......KGGMMK..', // y=3:  sculpted crest arch
        '.....KKGMJMK..', // y=4:  sky gem socket
        '....KWWAAWWSK.', // y=5:  upper alabaster crest
        '...KWWAABBGMK.', // y=6:  gilded hinge & primary ridge
        '..KWWAC1KWAAK.', // y=7:  outer pinion & layered coverts
        '.KWWAC1KWABKWK', // y=8:  sweeping wing shoulder
        '.KWAB22KWBCKWK', // y=9:  curved covert arch
        '.KWAB2KWBC22KK', // y=10: primary vane span
        'KKAB3KABC2KWAC', // y=11: broad alabaster mid-tier
        'KWAB4KABC3KWAB', // y=12: glowing cyan trailing vanes
        'KWACKKABC3KWBC', // y=13: stepped feather tips
        'KABK.KABC4KAKK', // y=14: outer pinion notch
        'KABK.KWAC4KWK.', // y=15: scalloped secondary fringe
        'KCK..KWACKWAK.', // y=16: luminous sky outer feather
        'KWK.KWWKKWWK..', // y=17: three cascading flight plumes
        'KAK.KWAKKWAK..', // y=18: crisp sunlit shafts
        'KBK.KABKKABK..', // y=19: cyan-shaded inner vanes
        '.KK.KWBKKWBK..', // y=20: outer tip finished
        '.K..KABKKABK..', // y=21: tapering lower feathers
        '....KBCKKBCK..', // y=22: sky-cyan plume tips
        '....KBCK.KK...', // y=23: inner plume tip closed
        '....KCCK......', // y=24: trailing longest pinion
        '.....KK.......', // y=25: apex tip
      ].map((r) =>
        r
          .replace(/1/g, 'D')
          .replace(/2/g, 'C')
          .replace(/3/g, 'B')
          .replace(/4/g, 'A')
      );
      for (let ry = 0; ry < leftWingRows.length; ry++) {
        const row = leftWingRows[ry];
        const y = 2 + ry;
        for (let lx = 0; lx < row.length; lx++) {
          const ch = row[lx];
          if (ch === '.') continue;
          const color = palette[ch];
          if (!color) continue;
          px(ctx, lx, y, color);
          const mirrorColor =
            ch === 'W' && lx >= 8 ? '#e0f2fe' : ch === 'C' && lx <= 4 ? '#bae6fd' : color;
          px(ctx, 29 - lx, y, mirrorColor);
        }
      }
      // Crisp central gold harness bridge linking both wings
      bevel30(ctx, 13, 6, 4, 8, '#eab308', '#fef08a', '#a16207', out);
      rect(ctx, 14, 8, 2, 3, '#38bdf8');
      px(ctx, 14, 8, '#ffffff');
      return true;
    }

    case 405: {
      // Space Helmet (30-bit) — Pressurized white dome, cyan top beacon & comms ear-pods, slightly see-through visor
      // Outer dark ink silhouette dome
      rect(ctx, 6, 3, 18, 2, out);
      rect(ctx, 4, 5, 22, 19, out);
      rect(ctx, 6, 24, 18, 3, out);
      // White pearl dome shell shading
      rect(ctx, 7, 4, 16, 2, '#f8fafc');
      rect(ctx, 5, 6, 20, 17, '#e2e8f0');
      rect(ctx, 5, 6, 6, 15, '#ffffff');
      rect(ctx, 21, 7, 4, 15, '#94a3b8');
      rect(ctx, 7, 23, 16, 3, '#cbd5e1');
      rect(ctx, 8, 25, 14, 1, '#64748b');
      // Top glowing cyan beacon block
      bevel30(ctx, 11, 2, 8, 5, '#06b6d4', '#cffafe', '#0e7490', out);
      rect(ctx, 13, 3, 4, 2, '#67e8f9');
      // Left & Right side comms ear pods with glowing cyan vertical indicators
      bevel30(ctx, 1, 10, 5, 9, '#64748b', '#cbd5e1', '#334155', out);
      rect(ctx, 2, 12, 2, 5, '#22d3ee');
      px(ctx, 2, 12, '#cffafe');
      bevel30(ctx, 24, 10, 5, 9, '#64748b', '#cbd5e1', '#334155', out);
      rect(ctx, 26, 12, 2, 5, '#22d3ee');
      px(ctx, 26, 12, '#cffafe');
      // Visor bezel & slightly see-through tinted dark-navy viewport glass
      bevel30(ctx, 7, 8, 16, 14, '#334155', '#64748b', '#0f172a', out);
      rect(ctx, 8, 9, 14, 12, 'rgba(18, 32, 62, 0.72)');
      rect(ctx, 9, 10, 12, 10, 'rgba(30, 52, 92, 0.54)');
      // Subtle translucent visor inner tint gradient & crisp diagonal reflection streaks
      rect(ctx, 10, 11, 3, 1, '#ffffff');
      rect(ctx, 9, 12, 2, 2, '#e0f2fe');
      px(ctx, 12, 10, '#cffafe');
      px(ctx, 19, 19, '#38bdf8');
      return true;
    }

    case 406: {
      // Astro Suit (30-bit) — Pressurized torso cuirass with chest computer + linked gauntlet sleeves & EVA gloves
      // Linked left & right suit arm sleeves overlapping torso shoulder sockets
      for (const side of ['left', 'right'] as const) {
        const ax = side === 'left' ? 1 : 23;
        // Curved shoulder pauldron & segmented sleeve
        bevel30(ctx, ax, 6, 6, 13, '#e2e8f0', '#ffffff', '#94a3b8', out);
        rect(ctx, ax + 1, 11, 4, 1, '#64748b');
        // Glowing cyan wrist telemetry ring
        rect(ctx, ax, 17, 6, 3, out);
        rect(ctx, ax + 1, 18, 4, 1, '#22d3ee');
        // Dark charcoal EVA gloved hand
        bevel30(ctx, ax, 19, 6, 6, '#334155', '#64748b', '#1e293b', out);
      }
      // Central pressurized torso plate
      bevel30(ctx, 7, 3, 16, 23, '#e2e8f0', '#ffffff', '#94a3b8', out);
      // Raised circular neck seal collar + chin mic light
      bevel30(ctx, 9, 2, 12, 6, '#cbd5e1', '#ffffff', '#64748b', out);
      rect(ctx, 11, 3, 8, 3, '#1e293b');
      rect(ctx, 13, 6, 4, 2, '#06b6d4');
      px(ctx, 14, 6, '#cffafe');
      // Dark charcoal shoulder harness straps
      rect(ctx, 7, 5, 3, 6, '#334155');
      rect(ctx, 20, 5, 3, 6, '#334155');
      // Center chest life-support computer box
      bevel30(ctx, 10, 9, 10, 9, '#cbd5e1', '#ffffff', '#64748b', out);
      rect(ctx, 12, 11, 6, 2, '#22d3ee');
      rect(ctx, 12, 11, 3, 1, '#cffafe');
      rect(ctx, 12, 15, 2, 2, '#06b6d4');
      rect(ctx, 16, 15, 2, 2, '#06b6d4');
      // Lower utility waist belt & side pouches
      rect(ctx, 7, 19, 16, 5, '#334155');
      bevel30(ctx, 6, 19, 5, 6, '#475569', '#94a3b8', '#1e293b', out);
      bevel30(ctx, 19, 19, 5, 6, '#475569', '#94a3b8', '#1e293b', out);
      bevel30(ctx, 12, 20, 6, 4, '#64748b', '#cbd5e1', '#334155', out);
      px(ctx, 7, 23, '#22d3ee');
      px(ctx, 22, 23, '#22d3ee');
      return true;
    }

    case 407: {
      // Astro Pants (30-bit) — Utility belt waist, thigh plating, armored kneepads & cyan knee lights
      // Top utility belt waistband
      bevel30(ctx, 6, 2, 18, 5, '#334155', '#64748b', '#1e293b', out);
      bevel30(ctx, 12, 2, 6, 5, '#64748b', '#cbd5e1', '#334155', out);
      // Pelvic saddle & split trouser legs
      bevel30(ctx, 6, 6, 18, 8, '#e2e8f0', '#ffffff', '#94a3b8', out);
      rect(ctx, 14, 13, 2, 14, '#ffffff00');
      // Left leg
      bevel30(ctx, 6, 11, 8, 16, '#e2e8f0', '#ffffff', '#94a3b8', out);
      // Right leg
      bevel30(ctx, 16, 11, 8, 16, '#cbd5e1', '#f8fafc', '#64748b', out);
      // Clear inner crotch gap outline cleanly
      rect(ctx, 14, 14, 2, 13, 'rgba(0,0,0,0)');
      ctx.clearRect(14, 14, 2, 16);
      rect(ctx, 13, 13, 1, 14, out);
      rect(ctx, 16, 13, 1, 14, out);
      // Cyan hip pocket indicators
      rect(ctx, 7, 8, 2, 2, '#22d3ee');
      rect(ctx, 21, 8, 2, 2, '#22d3ee');
      // Rounded slate armored kneepads + cyan outer joint lights
      bevel30(ctx, 7, 15, 6, 6, '#94a3b8', '#e2e8f0', '#475569', out);
      bevel30(ctx, 17, 15, 6, 6, '#94a3b8', '#e2e8f0', '#475569', out);
      rect(ctx, 6, 17, 1, 2, '#22d3ee');
      rect(ctx, 23, 17, 1, 2, '#22d3ee');
      // Lower shin cuff rim
      rect(ctx, 7, 24, 6, 2, '#cbd5e1');
      rect(ctx, 17, 24, 6, 2, '#94a3b8');
      return true;
    }

    case 408: {
      // Astro Boots (30-bit) — Paired chunky lunar EVA boots with ankle collars & cyan thruster soles
      for (const [bx, dir] of [
        [2, -1],
        [15, 1],
      ] as const) {
        // Cushioned ankle cuff collar
        bevel30(ctx, bx + 2, 8, 9, 5, '#e2e8f0', '#ffffff', '#94a3b8', out);
        // Boot shin & stepped toe box
        bevel30(ctx, bx + 1, 12, 11, 10, '#cbd5e1', '#f8fafc', '#64748b', out);
        if (dir === -1) {
          bevel30(ctx, bx, 17, 12, 6, '#e2e8f0', '#ffffff', '#94a3b8', out);
        } else {
          bevel30(ctx, bx + 1, 17, 12, 6, '#e2e8f0', '#ffffff', '#94a3b8', out);
        }
        // Dark charcoal heavy sole + glowing cyan mag-thruster sole strip
        rect(ctx, bx, 22, 13, 5, out);
        rect(ctx, bx + 1, 23, 11, 1, '#334155');
        rect(ctx, bx + 1, 24, 11, 2, '#06b6d4');
        rect(ctx, bx + 3, 24, 7, 1, '#cffafe');
      }
      return true;
    }

    case 409: {
      // Lifesup Backpack (30-bit) — Twin top curved air hoses, glowing cyan core console & side thruster pods
      // Curved upper twin oxygen conduit pipes
      bevel30(ctx, 4, 2, 8, 7, '#cbd5e1', '#ffffff', '#64748b', out);
      bevel30(ctx, 18, 2, 8, 7, '#cbd5e1', '#ffffff', '#64748b', out);
      // Left & right side pressurized canister pods with glowing cyan status lights
      bevel30(ctx, 2, 11, 6, 13, '#cbd5e1', '#f8fafc', '#64748b', out);
      rect(ctx, 3, 15, 3, 5, '#22d3ee');
      px(ctx, 4, 16, '#cffafe');
      bevel30(ctx, 22, 11, 6, 13, '#cbd5e1', '#f8fafc', '#64748b', out);
      rect(ctx, 24, 15, 3, 5, '#22d3ee');
      px(ctx, 25, 16, '#cffafe');
      // Main central PLSS backpack housing
      bevel30(ctx, 6, 6, 18, 19, '#e2e8f0', '#ffffff', '#94a3b8', out);
      rect(ctx, 9, 6, 12, 2, '#94a3b8');
      // Central glowing cyan telemetry screen & horizontal cooling louvers
      bevel30(ctx, 10, 10, 10, 5, '#334155', '#64748b', '#0f172a', out);
      rect(ctx, 11, 11, 8, 3, '#22d3ee');
      rect(ctx, 12, 11, 4, 1, '#cffafe');
      rect(ctx, 11, 17, 8, 1, '#64748b');
      rect(ctx, 11, 19, 8, 1, '#64748b');
      // Bottom dual dark exhaust thrusters
      bevel30(ctx, 7, 24, 6, 4, '#334155', '#64748b', '#0f172a', out);
      bevel30(ctx, 17, 24, 6, 4, '#334155', '#64748b', '#0f172a', out);
      return true;
    }

    case 410: {
      // Dragon Bone Wings (30-bit sculpted pixel art) — Paired skeletal drake wings with shoulder ball joints & 3-tier phalange claws
      const palette: Record<string, string> = {
        K: '#151b26', // Crisp dark pixel outline
        H: '#fff7ea', // Cream bone specular highlight
        B: '#f3dec0', // Ivory bone midtone
        S: '#d4b089', // Warm tan bone shadow
        C: '#a37b56', // Deep socket/joint crevice
        '1': '#4a3c3c', // Deep smoky umber webbing shadow
        '2': '#70584e', // Mid smoky taupe webbing
        '3': '#9c7e6a', // Light dusty taupe webbing
        '4': '#c3a488', // Pale tattered webbing rim
      };
      const leftWingRows = [
        '.......KKKK...', // y=2:  shoulder ball socket top
        '......KHHBBK..', // y=3:  shoulder ball cream/ivory
        '.....KKHBBSK..', // y=4:  shoulder ball + upper wing arm
        '....KHHBBSBK..', // y=5:  upper arch + inner spur joint
        '...KHHBSCCBK..', // y=6:  joint crevice + splayed phalanges
        '..KHHB1KHBBSK.', // y=7:  outer bay 1 + mid bones + inner spur
        '.KHHBS1KBB1KBK', // y=8:  elbow crest + webbing bays
        '.KBBC22KB1KBBK', // y=9:  wrist crease + scalloped membrane depth
        '.KHB22KHB12KBK', // y=10: sweeping outer bone + central phalanges
        'KKB23KBS2KB1KK', // y=11: upper wing span
        'KHB34KBS2KB1BK', // y=12: tattered bay 1 + inner spur bone cap
        'KHB4KKBS3KB2BK', // y=13: bay 1 rim + bay 2/3 mid webbing
        'KBSK.KBS4KBKKK', // y=14: bay 1 finished + inner spur tip cap
        'KBSK.KB34KBK..', // y=15: bay 2 pale lower fringe
        'KBK..KB4KHBK..', // y=16: bay 2 concave edge closing
        'KBK.KHHKKHHK..', // y=17: protruding lower knuckle spheres
        'KBK.KHBKKHBK..', // y=18: bulbous knuckle joints
        'KBK.KBSKKBSK..', // y=19: outer claw & knuckle undersides
        '.KK.KHBKKHBK..', // y=20: outer wingtip + twin downward claws
        '.K..KBSKKBSK..', // y=21: outer tip + inner-mid claw tapering
        '....KBSKKBSK..', // y=22: outer-mid & inner-mid claw shafts
        '....KBSK.KK...', // y=23: inner-mid claw tip closed
        '....KBSK......', // y=24: longest outer-mid claw shaft
        '.....KK.......', // y=25: outer-mid claw tip
      ];
      for (let ry = 0; ry < leftWingRows.length; ry++) {
        const row = leftWingRows[ry];
        const y = 2 + ry;
        for (let lx = 0; lx < row.length; lx++) {
          const ch = row[lx];
          if (ch === '.') continue;
          const color = palette[ch];
          if (!color) continue;
          // Left wing (x = 0..13)
          px(ctx, lx, y, color);
          // Mirrored right wing (x = 16..29), keeping crisp top-left bone lighting on specular pixels
          const mirrorColor =
            ch === 'H' && lx >= 8 ? '#f3dec0' : ch === 'S' && lx <= 4 ? '#f3dec0' : color;
          px(ctx, 29 - lx, y, mirrorColor);
        }
      }
      return true;
    }

    case 411: {
      // Angel Wings (30-bit sculpted pixel art matching 410) — Paired celestial seraphim wings with gilded halo shoulder ball joints & 3-tier primary plumes
      const palette: Record<string, string> = {
        K: '#151b26', // Crisp dark pixel outline
        G: '#fef08a', // Halo gold highlight
        M: '#eab308', // Halo gold midtone
        D: '#a16207', // Halo gold deep shadow
        J: '#38bdf8', // Celestial sapphire shoulder gem
        W: '#ffffff', // Pure alabaster primary feather highlight
        I: '#fffbeb', // Warm ivory covert feather
        P: '#e0f2fe', // Celestial pearl mid-tier feather
        S: '#7dd3fc', // Sky-blue feather recess shadow
        T: '#fde047', // Golden feather tip accent
      };
      const leftWingRows = [
        '.......KKKK...', // y=2:  gilded halo shoulder ball socket top
        '......KGGMMK..', // y=3:  sculpted gold shoulder crest
        '.....KKGMJMK..', // y=4:  sapphire shoulder gem + upper arch
        '....KWWIIWWDK.', // y=5:  upper seraphim covert ridge
        '...KWWIIPPGMK.', // y=6:  gilded joint + splayed feather tiers
        '..KWWI1KWIIPK.', // y=7:  outer primary pinion + mid coverts
        '.KWWIS1KWP1KWK', // y=8:  sculpted primary crest + pearl bays
        '.KWIP22KWP1KWK', // y=9:  wrist covert arch + layered plumage
        '.KWIP2KWIP12KK', // y=10: sweeping outer primary + central tiers
        'KKWP3KIPS2KWP1', // y=11: full 30-bit seraphim wing span
        'KWIP4KIPS2KWPI', // y=12: layered primary, secondary & tertial bays
        'KWPTKKIPS3KWPS', // y=13: outer feather step + inner sky shading
        'KIPK.KIPS4KPKK', // y=14: outer pinion lock + inner covert cap
        'KIPK.KWP34KWK.', // y=15: scalloped mid-tier feather fringe
        'KTK..KWPTKWIK.', // y=16: golden-tipped outer pinion + mid shaft
        'KWK.KWWKKWWK..', // y=17: 3 distinct trailing seraphim plume crests
        'KIK.KWIKKWIK..', // y=18: pure alabaster & warm ivory plume shafts
        'KPK.KIPKKIPK..', // y=19: celestial pearl shaded feather vanes
        '.KK.KWPKKWPK..', // y=20: outer wingtip + twin descending plumes
        '.K..KIPKKIPK..', // y=21: tapering seraphim tail feathers
        '....KPTKKPTK..', // y=22: golden-tipped lower primary plumes
        '....KPTK.KK...', // y=23: inner-mid plume tip closed
        '....KPTK......', // y=24: longest outer-mid golden plume shaft
        '.....KK.......', // y=25: crisp dark outline apex
      ].map((r) =>
        r
          .replace(/1/g, 'S')
          .replace(/2/g, 'P')
          .replace(/3/g, 'I')
          .replace(/4/g, 'T')
      );
      for (let ry = 0; ry < leftWingRows.length; ry++) {
        const row = leftWingRows[ry];
        const y = 2 + ry;
        for (let lx = 0; lx < row.length; lx++) {
          const ch = row[lx];
          if (ch === '.') continue;
          const color = palette[ch];
          if (!color) continue;
          px(ctx, lx, y, color);
          const mirrorColor =
            ch === 'W' && lx >= 8 ? '#fffbeb' : ch === 'S' && lx <= 4 ? '#e0f2fe' : color;
          px(ctx, 29 - lx, y, mirrorColor);
        }
      }
      return true;
    }

    case 412: {
      // Devil Wings (30-bit sculpted pixel art matching 410) — Paired abyssal archfiend bat wings with horned obsidian shoulder joints & crimson magma membranes
      const palette: Record<string, string> = {
        K: '#151b26', // Crisp dark pixel outline
        H: '#a78bfa', // Obsidian horn specular highlight
        O: '#5b4670', // Lit obsidian-iron horn & bone strut
        B: '#2e233a', // Deep charred obsidian strut
        C: '#1a1423', // Abyssal joint crevice
        F: '#fde047', // Hellfire molten core highlight
        L: '#f97316', // Glowing magma vein / horn ember
        '1': '#450a0a', // Deep abyssal blood-membrane shadow
        '2': '#7f1d1d', // Dark crimson leathery membrane
        '3': '#991b1b', // Mid crimson bat membrane
        '4': '#ef4444', // Lit scarlet magma-rimmed webbing
      };
      const leftWingRows = [
        '.......KKKK...', // y=2:  horned obsidian shoulder ball socket top
        '......KHOOBK..', // y=3:  obsidian ball joint + archfiend horn
        '.....KKFLOBK..', // y=4:  molten hellfire core + upper wing arm
        '....KHOOBBBK..', // y=5:  upper bat ridge + inner spur joint
        '...KHOBCCCBK..', // y=6:  abyssal joint crevice + splayed struts
        '..KHOO1KHOOBK.', // y=7:  outer bay 1 + mid struts + inner spur
        '.KHOBL1KOB1KBK', // y=8:  horned elbow crest + crimson webbing bays
        '.KOBC22KB1KOBK', // y=9:  wrist crease + deep blood-membrane depth
        '.KHO23KHO12KBK', // y=10: sweeping outer strut + central phalanges
        'KKO23KOB2KB1KK', // y=11: full 30-bit archfiend wing span
        'KHO34KOB3KB1BK', // y=12: scarlet bay 1 + inner spur obsidian cap
        'KHO4KKOB3KB2BK', // y=13: bay 1 magma rim + bay 2/3 crimson webbing
        'KOBK.KOB4KBKKK', // y=14: bay 1 finished + inner spur tip cap
        'KOBK.KB34KBK..', // y=15: bay 2 scarlet lower membrane arch
        'KLK..KB4KHOK..', // y=16: ember outer claw + bay 2 concave edge
        'KBK.KHFKKHFK..', // y=17: protruding molten-cored knuckle spheres
        'KBK.KHOKKHOK..', // y=18: bulbous obsidian knuckle joints
        'KBK.KOBKKOBK..', // y=19: outer talon & charred bone shafts
        '.KK.KHOKKHOK..', // y=20: outer wingtip + twin downward demon claws
        '.K..KOBKKOBK..', // y=21: outer tip + inner-mid talon tapering
        '....KBLKKBLK..', // y=22: ember-streaked outer-mid & inner-mid claws
        '....KBLK.KK...', // y=23: inner-mid talon tip closed
        '....KBLK......', // y=24: longest outer-mid demon claw shaft
        '.....KK.......', // y=25: outer-mid claw apex
      ];
      for (let ry = 0; ry < leftWingRows.length; ry++) {
        const row = leftWingRows[ry];
        const y = 2 + ry;
        for (let lx = 0; lx < row.length; lx++) {
          const ch = row[lx];
          if (ch === '.') continue;
          const color = palette[ch];
          if (!color) continue;
          px(ctx, lx, y, color);
          const mirrorColor =
            ch === 'H' && lx >= 8 ? '#5b4670' : ch === 'B' && lx <= 4 ? '#5b4670' : color;
          px(ctx, 29 - lx, y, mirrorColor);
        }
      }
      return true;
    }

    case 413: {
      // Legendary Stellar Wings (30-bit sculpted pixel art matching 410) — Paired cosmic constellation wings with astral gold ball joints, nebula bays & pulsar pinions
      const palette: Record<string, string> = {
        K: '#151b26', // Crisp dark pixel outline
        W: '#ffffff', // Brilliant star-core white
        G: '#fef08a', // Astral starlight gold highlight
        A: '#f59e0b', // Gilded astrolabe strut midtone
        D: '#b45309', // Deep bronze-gold socket shadow
        C: '#67e8f9', // Luminous cyan pulsar prism
        '1': '#1e1b4b', // Deep cosmic void indigo
        '2': '#312e81', // Dark nebula indigo
        '3': '#7e22ce', // Vibrant cosmic violet plasma
        '4': '#e879f9', // Radiant neon supercluster rim
      };
      const leftWingRows = [
        '.......KKKK...', // y=2:  astral astrolabe shoulder socket top
        '......KGGAAD..', // y=3:  golden astrolabe ball joint
        '.....KKGWCWD..', // y=4:  blazing pulsar star-core + upper arm
        '....KGGAAADK..', // y=5:  upper astrolabe arch + inner spur joint
        '...KGGADDDDK..', // y=6:  socket crevice + splayed golden struts
        '..KGGA1KGAAAK.', // y=7:  outer nebula bay 1 + mid struts + spur
        '.KGGAC1KAA1KAK', // y=8:  pulsar elbow crest + deep indigo bays
        '.KADD22KA1KAAK', // y=9:  wrist filigree + cosmic plasma depth
        '.KGA23KGA12KAK', // y=10: sweeping golden pinion + central struts
        'KKA23KAD2KA1KK', // y=11: full 30-bit cosmic nebula wing span
        'KGA34KAD3KA1AK', // y=12: violet-magenta bay 1 + inner spur cap
        'KGA4KKAD3KA2AK', // y=13: bay 1 supercluster rim + bay 2/3 plasma
        'KADK.KAD4KAKKK', // y=14: bay 1 finished + inner spur tip cap
        'KADK.KA34KAK..', // y=15: bay 2 radiant magenta lower fringe
        'KCK..KA4KGAK..', // y=16: cyan pulsar wingtip + bay 2 closing
        'KAK.KGWKKGWK..', // y=17: protruding blazing star-core knuckles
        'KAK.KGAKKGAK..', // y=18: gilded astrolabe knuckle spheres
        'KAK.KACKKACK..', // y=19: outer prism & cyan pulsar crystal shafts
        '.KK.KGWKKGWK..', // y=20: outer wingtip + twin downward star spurs
        '.K..KACKKACK..', // y=21: outer tip + inner-mid prism tapering
        '....KACKKACK..', // y=22: outer-mid & inner-mid pulsar crystal tails
        '....KACK.KK...', // y=23: inner-mid pulsar tail tip closed
        '....KACK......', // y=24: longest outer-mid stellar prism shaft
        '.....KK.......', // y=25: outer-mid stellar apex
      ];
      for (let ry = 0; ry < leftWingRows.length; ry++) {
        const row = leftWingRows[ry];
        const y = 2 + ry;
        for (let lx = 0; lx < row.length; lx++) {
          const ch = row[lx];
          if (ch === '.') continue;
          const color = palette[ch];
          if (!color) continue;
          px(ctx, lx, y, color);
          const mirrorColor =
            ch === 'G' && lx >= 8 ? '#f59e0b' : ch === 'D' && lx <= 4 ? '#f59e0b' : color;
          px(ctx, 29 - lx, y, mirrorColor);
        }
      }
      return true;
    }

    // =========================================================================
    // 6. GROWPIXEL CLASSIC TERRAIN, ARCHITECTURE, FLORA & PROPS (500..541)
    // =========================================================================
    case 500: {
      // Dirt — Rich loamy earth with pebbles & root flecks
      drawStoneMatrix30(ctx, '#8b5a2b', '#5c3a21', '#c68b59', 500, 'granular');
      return true;
    }
    case 501: {
      // Rock — Fractured crag stone with quartz flecks
      drawStoneMatrix30(ctx, '#64748b', '#334155', '#cbd5e1', 501, 'cobble');
      return true;
    }
    case 502: {
      // Lava — Incandescent magma currents with dark cooling crust islands
      bevel30(ctx, 0, 0, 30, 30, '#ea580c', '#fde047', '#9a3412', '#451a03');
      for (let y = 2; y < 28; y++) {
        for (let x = 2; x < 28; x++) {
          const v = Math.sin(x * 0.38 + y * 0.25) + Math.cos(y * 0.42 - x * 0.3);
          if (v > 1.05) px(ctx, x, y, '#fef08a');
          else if (v > 0.35) px(ctx, x, y, '#f97316');
          else if (v < -0.75) px(ctx, x, y, '#451a03');
          else px(ctx, x, y, '#dc2626');
        }
      }
      return true;
    }
    case 503: {
      // Cave Background — Recessed dark subterranean masonry
      drawBricks30(ctx, '#334155', '#0f172a', 503, { recessed: true, rows: 5 });
      return true;
    }
    case 504: {
      // Sand — Wind-rippled golden silica dunes
      drawStoneMatrix30(ctx, '#eab308', '#ca8a04', '#fef08a', 504, 'strata');
      return true;
    }
    case 505: {
      // Door — Arched oak-and-iron portal door with viewing grille & brass ring
      bevel30(ctx, 3, 1, 24, 28, '#78350f', '#d97706', '#451a03', out);
      drawWoodPlanks30(ctx, '#92400e', 505, { vertical: true });
      // Iron barred window grille in upper door
      bevel30(ctx, 8, 5, 14, 9, '#0f172a', '#64748b', '#020617', out);
      for (const gx of [11, 15, 18]) {
        rect(ctx, gx, 6, 1, 7, '#94a3b8');
      }
      // Golden doorknob on right
      drawDisc30(ctx, 21, 18, 2.0, '#facc15', '#ffffff', '#b45309', out);
      return true;
    }
    case 506:
    case 527: {
      // Glass Pane (506) & Glass Block (527) — Crystalline framed window with sky reflections
      const rim = itemId === 506 ? '#38bdf8' : '#7dd3fc';
      bevel30(ctx, 0, 0, 30, 30, '#0284c7', '#e0f2fe', '#0369a1', out);
      rect(ctx, 3, 3, 24, 24, '#0c4a6e');
      if (itemId === 506) {
        // Cross mullions
        rect(ctx, 14, 2, 2, 26, rim);
        rect(ctx, 2, 14, 26, 2, rim);
      }
      // Crisp diagonal specular reflection streaks
      drawLine30(ctx, 5, 11, 11, 5, '#ffffff', 2);
      drawLine30(ctx, 17, 23, 23, 17, '#bae6fd', 2);
      return true;
    }
    case 507: {
      // Grass — Sculpted 2.5D emerald turf canopy overhanging rich loamy soil
      drawStoneMatrix30(ctx, '#8b5a2b', '#5c3a21', '#c68b59', 507, 'granular');
      // Hue-shifted selective forest outline along sunlit top edge
      rect(ctx, 0, 0, 29, 1, selectOutlineColor('#22c55e', true, out));
      rect(ctx, 0, 0, 1, 9, selectOutlineColor('#22c55e', true, out));
      // Layered sunlit 2.5D turf cap
      rect(ctx, 1, 1, 28, 7, '#16a34a');
      rect(ctx, 1, 1, 28, 3, '#4ade80');
      rect(ctx, 1, 1, 28, 1, '#86efac');
      rect(ctx, 2, 1, 13, 1, '#bbf7d0');
      // Subtle blade texture variation across top turf cap
      for (let x = 2; x < 28; x += 3) {
        px(ctx, x, 3, '#22c55e');
        px(ctx, x + 1, 2, '#86efac');
      }
      // Sculpted overhanging grass blades with cast shadow tucked onto soil
      for (let x = 1; x < 29; x += 2) {
        const drop = 2 + ((x * 7) % 4);
        rect(ctx, x, 7, 2, drop, x % 4 === 1 ? '#22c55e' : '#15803d');
        px(ctx, x, 7, '#4ade80');
        rect(ctx, x, 7 + drop, 2, 1, '#14532d');
        // Cast soil shadow directly beneath overhanging grass lobe
        if (8 + drop < 28) {
          rect(ctx, x, 8 + drop, 2, 1, '#3d2213');
        }
      }
      return true;
    }
    case 508: {
      // Lava Rock — Charred basalt scoria with glowing magma fissures
      drawStoneMatrix30(ctx, '#27272a', '#09090b', '#52525b', 508, 'cobble');
      drawLine30(ctx, 5, 7, 16, 15, '#ea580c', 2);
      drawLine30(ctx, 16, 15, 24, 10, '#f97316', 2);
      drawLine30(ctx, 13, 15, 10, 24, '#facc15', 1);
      px(ctx, 16, 15, '#fef08a');
      return true;
    }
    case 509: {
      // Sign — Framed wooden noticeboard on post with inscribed lines
      bevel30(ctx, 13, 17, 4, 12, '#78350f', '#b45309', '#451a03', out);
      bevel30(ctx, 2, 4, 26, 15, '#b45309', '#fbbf24', '#78350f', out);
      bevel30(ctx, 4, 6, 22, 11, '#fde68a', '#fef9c3', '#d97706', out);
      rect(ctx, 7, 9, 16, 1, '#78350f');
      rect(ctx, 7, 12, 12, 1, '#78350f');
      rect(ctx, 7, 14, 14, 1, '#92400e');
      return true;
    }
    case 510: {
      // Wood Block — Planed oak timber planks
      drawWoodPlanks30(ctx, '#b45309', 510);
      return true;
    }
    case 511: {
      // Bricks — Classic masonry brickwork
      drawBricks30(ctx, '#94a3b8', '#334155', 511, { rows: 5, cracked: true });
      return true;
    }
    case 512: {
      // Crappy Sign — Crooked driftwood sign nailed askew
      bevel30(ctx, 13, 16, 4, 13, '#5c3a21', '#8b5a2b', '#271509', out);
      bevel30(ctx, 3, 6, 24, 11, '#8b5a2b', '#c68b59', '#451a03', out);
      drawLine30(ctx, 6, 10, 22, 12, '#271509', 1);
      drawLine30(ctx, 7, 13, 19, 14, '#271509', 1);
      px(ctx, 5, 8, '#94a3b8');
      px(ctx, 24, 14, '#94a3b8');
      return true;
    }
    case 513:
    case 515:
    case 536: {
      // Daisy (513), Rose (515), Poppy (536) — Botanical flower clusters with stems & leaves
      const petalCol = itemId === 513 ? '#f8fafc' : itemId === 515 ? '#e11d48' : '#ef4444';
      const petalSh = itemId === 513 ? '#cbd5e1' : itemId === 515 ? '#881337' : '#991b1b';
      const eyeCol = itemId === 513 ? '#facc15' : itemId === 515 ? '#fecdd3' : '#1e293b';
      // Leafy stems
      drawLine30(ctx, 15, 28, 15, 12, '#15803d', 3);
      drawLine30(ctx, 15, 24, 9, 17, '#16a34a', 2);
      drawLine30(ctx, 15, 22, 21, 16, '#22c55e', 2);
      // Main blossom head
      for (const [px0, py0] of [
        [15, 7],
        [15, 15],
        [11, 11],
        [19, 11],
        [12, 8],
        [18, 8],
        [12, 14],
        [18, 14],
      ]) {
        drawDisc30(ctx, px0, py0, 2.6, petalCol, '#ffffff', petalSh, out);
      }
      drawDisc30(ctx, 15, 11, 2.5, eyeCol, '#ffffff', petalSh, out);
      return true;
    }
    case 514: {
      // Mushroom — Spotted red Amanita toadstool with cream stalk & mossy turf
      rect(ctx, 5, 25, 20, 4, '#15803d');
      bevel30(ctx, 11, 14, 8, 12, '#fef3c7', '#ffffff', '#d97706', out);
      // Rounded spotted cap
      bevel30(ctx, 4, 6, 22, 10, '#dc2626', '#fca5a5', '#7f1d1d', out);
      for (const [sx, sy] of [
        [8, 9],
        [14, 8],
        [20, 10],
        [11, 12],
      ]) {
        rect(ctx, sx, sy, 3, 2, '#ffffff');
      }
      return true;
    }
    case 516: {
      // Wheat — Golden bearded wheat stalks heavy with grain
      for (const sx of [6, 12, 18, 23]) {
        drawLine30(ctx, sx, 28, sx, 6, '#ca8a04', 2);
        bevel30(ctx, sx - 2, 4, 5, 11, '#eab308', '#fef08a', '#a16207', out);
        px(ctx, sx, 2, '#fef08a');
      }
      // Red harvest ribbon tying sheaf together
      bevel30(ctx, 5, 20, 20, 4, '#dc2626', '#fca5a5', '#7f1d1d', out);
      return true;
    }
    case 517: {
      // Wooden Platform — Sculpted 2.5D timber scaffold deck with beveled knee braces
      bevel30(ctx, 0, 0, 30, 8, '#b45309', '#fcd34d', '#78350f', out);
      // Warm top walkable deck highlight + underside lip
      rect(ctx, 1, 1, 28, 1, '#fde68a');
      rect(ctx, 1, 6, 28, 1, '#5c280b');
      for (const pxCol of [6, 12, 18, 24]) {
        rect(ctx, pxCol, 1, 1, 6, '#451a03');
        px(ctx, pxCol + 1, 2, '#fbbf24');
      }
      const braceOut = selectOutlineColor('#92400e', false, out);
      drawLine30(ctx, 3, 8, 9, 17, braceOut, 4);
      drawLine30(ctx, 3, 8, 9, 17, '#92400e', 2);
      drawLine30(ctx, 3, 8, 8, 15, '#d97706', 1);
      drawLine30(ctx, 26, 8, 20, 17, braceOut, 4);
      drawLine30(ctx, 26, 8, 20, 17, '#78350f', 2);
      drawLine30(ctx, 25, 8, 20, 15, '#b45309', 1);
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
      // Painted Architectural Color Blocks — High-gloss enameled bevel tiles with inner facet & rivets
      const ramp = deriveColorRamp(p);
      bevel30(ctx, 0, 0, 30, 30, ramp.base, ramp.highlight, ramp.shadow, ramp.outline);
      bevel30(ctx, 4, 4, 22, 22, ramp.base, shadeHex(ramp.highlight, 0.12), ramp.shadow, ramp.shadow);
      // Glossy diagonal specular sheen
      drawLine30(ctx, 7, 13, 13, 7, shadeHex(ramp.highlight, 0.25), 2);
      for (const [rx, ry] of [
        [2, 2],
        [26, 2],
        [2, 26],
        [26, 26],
      ]) {
        rect(ctx, rx, ry, 2, 2, ramp.highlight);
      }
      return true;
    }
    case 525: {
      // Window — Four-pane wooden casement window with sill box
      bevel30(ctx, 1, 1, 28, 28, '#92400e', '#f59e0b', '#451a03', out);
      bevel30(ctx, 4, 4, 22, 20, '#0284c7', '#bae6fd', '#0c4a6e', out);
      // Wooden muntin crossbars
      rect(ctx, 14, 4, 2, 20, '#92400e');
      rect(ctx, 4, 13, 22, 2, '#92400e');
      // Reflections & bottom sill ledge
      drawLine30(ctx, 6, 10, 10, 6, '#ffffff', 1);
      drawLine30(ctx, 18, 20, 22, 16, '#ffffff', 1);
      bevel30(ctx, 0, 24, 30, 5, '#b45309', '#fde68a', '#78350f', out);
      return true;
    }
    case 528: {
      // Toilet — Porcelain cistern tank, hinged seat & pedestal bowl
      bevel30(ctx, 6, 2, 14, 11, '#f8fafc', '#ffffff', '#cbd5e1', out);
      rect(ctx, 18, 5, 3, 2, '#facc15'); // Flush handle
      bevel30(ctx, 5, 13, 19, 5, '#e2e8f0', '#ffffff', '#94a3b8', out);
      bevel30(ctx, 7, 18, 15, 6, '#f8fafc', '#ffffff', '#cbd5e1', out);
      bevel30(ctx, 9, 23, 11, 6, '#cbd5e1', '#f8fafc', '#64748b', out);
      return true;
    }
    case 529: {
      // Red Bricks — Kiln-fired crimson terracotta masonry
      drawBricks30(ctx, '#dc2626', '#450a0a', 529, { rows: 5 });
      return true;
    }
    case 530: {
      // Death Spikes — Serrated steel floor spikes on hazard baseplate
      bevel30(ctx, 1, 23, 28, 6, '#334155', '#94a3b8', '#0f172a', out);
      for (const sx of [5, 12, 19, 25]) {
        drawDiamond30(ctx, sx, 15, 3.2, 8.5, '#cbd5e1', '#ffffff', '#475569', out);
        px(ctx, sx, 7, '#ef4444');
      }
      return true;
    }
    case 531: {
      // Dungeon Door — Heavy gothic iron-barred portcullis with stone arch
      bevel30(ctx, 1, 1, 28, 28, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 5, 5, 20, 23, '#090d16');
      for (const gx of [8, 12, 16, 20]) {
        rect(ctx, gx, 5, 2, 23, '#64748b');
        px(ctx, gx, 6, '#cbd5e1');
      }
      for (const gy of [10, 17, 23]) {
        rect(ctx, 5, gy, 20, 2, '#475569');
      }
      return true;
    }
    case 532: {
      // Bush — Rounded woodland foliage shrub
      drawDisc30(ctx, 10, 18, 7, '#16a34a', '#4ade80', '#14532d', out);
      drawDisc30(ctx, 20, 18, 7, '#15803d', '#4ade80', '#052e16', out);
      drawDisc30(ctx, 15, 12, 8, '#22c55e', '#86efac', '#15803d', out);
      return true;
    }
    case 533: {
      // Hedge — Manicured boxwood topiary block with dense leaf texture
      drawStoneMatrix30(ctx, '#16a34a', '#14532d', '#4ade80', 533, 'granular');
      return true;
    }
    case 537: {
      // Wooden Background — Recessed tongue-and-groove timber wall
      drawWoodPlanks30(ctx, '#78350f', 537, { recessed: true, vertical: true });
      return true;
    }
    case 538: {
      // Rock Background — Recessed fieldstone wall
      drawStoneMatrix30(ctx, '#475569', '#1e293b', '#64748b', 538, 'cobble');
      return true;
    }
    case 539: {
      // Pointy Sign — Arrow signpost pointing right
      bevel30(ctx, 12, 16, 4, 13, '#78350f', '#b45309', '#451a03', out);
      bevel30(ctx, 2, 7, 21, 10, '#d97706', '#fde68a', '#78350f', out);
      drawDiamond30(ctx, 22, 12, 5, 5, '#d97706', '#fde68a', '#78350f', out);
      rect(ctx, 6, 11, 14, 2, '#451a03');
      return true;
    }
    case 540: {
      // Danger Sign — Yellow & black hazard sign with exclamation emblem
      bevel30(ctx, 13, 19, 4, 10, '#475569', '#94a3b8', '#1e293b', out);
      drawDiamond30(ctx, 15, 11, 10, 9, '#facc15', '#fef9c3', '#ca8a04', out);
      rect(ctx, 14, 7, 2, 5, '#0f172a');
      rect(ctx, 14, 14, 2, 2, '#0f172a');
      return true;
    }
    case 541: {
      // Blueberry — Fruiting shrub laden with plump indigo-blue berries
      drawDisc30(ctx, 15, 15, 11, '#15803d', '#4ade80', '#052e16', out);
      for (const [bx, by] of [
        [10, 11],
        [18, 10],
        [14, 15],
        [9, 18],
        [20, 17],
        [15, 21],
      ]) {
        drawDisc30(ctx, bx, by, 2.4, '#3b82f6', '#93c5fd', '#1d4ed8', out);
      }
      return true;
    }

    // =========================================================================
    // 7. AGRICULTURAL OVERHAUL: SEED POT, MATTERAGEN ENGINES, ATM, VAULT, SOIL (550..558)
    // =========================================================================
    case 550: {
      // Seed Pot / Growbox — Glazed terracotta & brass planter box with rich soil
      bevel30(ctx, 2, 8, 26, 7, '#c2410c', '#fb923c', '#7c2d12', out);
      bevel30(ctx, 4, 14, 22, 14, '#9a3412', '#ea580c', '#431407', out);
      // Rich dark soil bed & sprouting seedling
      rect(ctx, 4, 6, 22, 3, '#451a03');
      drawDisc30(ctx, 13, 5, 2.2, '#22c55e', '#86efac', '#15803d', out);
      drawDisc30(ctx, 17, 5, 2.2, '#22c55e', '#86efac', '#15803d', out);
      // Brass moisture badge on front
      bevel30(ctx, 12, 18, 6, 6, '#eab308', '#fef08a', '#a16207', out);
      px(ctx, 14, 20, '#38bdf8');
      px(ctx, 15, 20, '#38bdf8');
      return true;
    }

    case 551:
    case 552:
    case 553:
    case 554:
    case 555: {
      // Tier I–V Luxury Crystal-Reactor Matteragen Pedestals
      // Matching cylindrical Raw Gem Fuel Cell aesthetic with clear recessed chamber
      // aligned to engine.ts 3-state particle window (x=10..19, y=12..19 -> 20..40, 24..38 in 60px).
      const mOut = '#151b26';
      const tierCfg =
        itemId === 551
          ? {
              trim: '#d97706',
              trimHi: '#fde68a',
              trimLo: '#78350f',
              body: '#1e293b',
              bodyHi: '#334155',
              core: '#10b981',
              hi: '#4ade80',
              roman: 1 as const,
            }
          : itemId === 552
            ? {
                trim: '#ea580c',
                trimHi: '#fdba74',
                trimLo: '#7c2d12',
                body: '#1e293b',
                bodyHi: '#3f2e26',
                core: '#f59e0b',
                hi: '#fbbf24',
                roman: 2 as const,
              }
            : itemId === 553
              ? {
                  trim: '#94a3b8',
                  trimHi: '#f1f5f9',
                  trimLo: '#475569',
                  body: '#1e293b',
                  bodyHi: '#263244',
                  core: '#0ea5e9',
                  hi: '#67e8f9',
                  roman: 3 as const,
                }
              : itemId === 554
                ? {
                    trim: '#eab308',
                    trimHi: '#fef08a',
                    trimLo: '#854d0e',
                    body: '#221b38',
                    bodyHi: '#3b2d5e',
                    core: '#a855f7',
                    hi: '#f0abfc',
                    roman: 4 as const,
                  }
                : {
                    trim: '#facc15',
                    trimHi: '#ffffff',
                    trimLo: '#a16207',
                    body: '#1e1b4b',
                    bodyHi: '#312e81',
                    core: '#facc15',
                    hi: '#ffffff',
                    roman: 5 as const,
                  };

      // Sleek architectural crystal-reactor crown & pedestal contour (#151b26)
      rect(ctx, 7, 1, 16, 2, mOut);
      rect(ctx, 4, 3, 22, 25, mOut);
      rect(ctx, 2, 24, 26, 5, mOut);

      // Stepped luxury crown cap (y=2..9)
      rect(ctx, 8, 2, 14, 2, tierCfg.trim);
      rect(ctx, 9, 2, 10, 1, tierCfg.trimHi);
      rect(ctx, 5, 4, 20, 6, tierCfg.body);
      rect(ctx, 6, 4, 18, 2, tierCfg.bodyHi);
      rect(ctx, 6, 9, 18, 1, tierCfg.trim);

      // Upper tier crystal crown emitter
      rect(ctx, 14, 2, 2, 2, tierCfg.core);
      px(ctx, 14, 2, tierCfg.hi);

      // Roman numeral tier emblem (y=5..7)
      if (tierCfg.roman === 1) {
        rect(ctx, 14, 5, 2, 3, tierCfg.hi);
      } else if (tierCfg.roman === 2) {
        rect(ctx, 12, 5, 2, 3, tierCfg.hi);
        rect(ctx, 16, 5, 2, 3, tierCfg.hi);
      } else if (tierCfg.roman === 3) {
        rect(ctx, 11, 5, 2, 3, tierCfg.hi);
        rect(ctx, 14, 5, 2, 3, tierCfg.hi);
        rect(ctx, 17, 5, 2, 3, tierCfg.hi);
      } else if (tierCfg.roman === 4) {
        rect(ctx, 11, 5, 2, 3, tierCfg.hi);
        rect(ctx, 14, 5, 1, 2, tierCfg.hi);
        rect(ctx, 18, 5, 1, 2, tierCfg.hi);
        rect(ctx, 15, 7, 3, 1, tierCfg.hi);
      } else {
        rect(ctx, 12, 5, 1, 2, tierCfg.hi);
        rect(ctx, 17, 5, 1, 2, tierCfg.hi);
        rect(ctx, 13, 7, 4, 1, tierCfg.hi);
      }

      // Flanking obsidian & metallic trim support pillars (x=5..8 & 21..24, y=10..21)
      rect(ctx, 5, 10, 4, 12, tierCfg.body);
      rect(ctx, 6, 10, 1, 12, tierCfg.trim);
      rect(ctx, 21, 10, 4, 12, tierCfg.body);
      rect(ctx, 23, 10, 1, 12, tierCfg.trimLo);
      // Glowing side conduit accent pips
      rect(ctx, 7, 14, 1, 4, tierCfg.core);
      rect(ctx, 22, 14, 1, 4, tierCfg.core);

      // Open cylindrical crystal synthesis chamber window (x=9..20, y=11..20)
      rect(ctx, 9, 10, 12, 1, tierCfg.trimLo);
      rect(ctx, 9, 21, 12, 1, tierCfg.trimLo);
      // Subtle translucent crystal glass tint + vertical specular sheen (clean & unobstructed)
      rect(ctx, 9, 11, 12, 10, 'rgba(9, 14, 24, 0.38)');
      rect(ctx, 10, 12, 1, 8, 'rgba(255, 255, 255, 0.22)');
      rect(ctx, 19, 12, 1, 8, 'rgba(255, 255, 255, 0.08)');
      px(ctx, 11, 12, tierCfg.hi);
      px(ctx, 18, 19, tierCfg.core);

      // Stepped luxury lower pedestal & stabilizer feet (y=22..28)
      rect(ctx, 5, 22, 20, 3, tierCfg.body);
      rect(ctx, 6, 22, 18, 1, tierCfg.trim);
      rect(ctx, 3, 25, 24, 3, tierCfg.bodyHi);
      rect(ctx, 4, 25, 22, 1, tierCfg.trimHi);
      rect(ctx, 11, 26, 8, 1, tierCfg.core);
      rect(ctx, 13, 26, 4, 1, tierCfg.hi);
      rect(ctx, 4, 28, 5, 1, tierCfg.trimLo);
      rect(ctx, 21, 28, 5, 1, tierCfg.trimLo);
      return true;
    }

    case 556: {
      // ATM Machine — Chiseled dark-steel banking kiosk matching reference sprite:
      // Golden "ATM" marquee header, emerald bank-temple screen, 3x3 keypad, striped card slot & cash dispenser
      // Stepped upper crown & outer steel cabinet
      rect(ctx, 7, 0, 16, 2, out);
      rect(ctx, 8, 1, 14, 1, '#dbe6f7');
      bevel30(ctx, 4, 2, 22, 26, '#262b3c', '#94a3b8', '#141824', out);
      // Left & right silver side pillars
      rect(ctx, 5, 4, 2, 22, '#8b9bb4');
      rect(ctx, 5, 4, 1, 22, '#cbd5e1');
      rect(ctx, 23, 4, 2, 22, '#64748b');
      // Yellow marquee frame & "ATM" header (y = 3..8)
      bevel30(ctx, 8, 3, 14, 6, '#141824', '#facc15', '#ca8a04', '#facc15');
      px(ctx, 6, 5, '#facc15');
      px(ctx, 23, 5, '#facc15');
      // Crisp pixel "A T M" letters inside header
      rect(ctx, 10, 5, 2, 3, '#facc15');
      rect(ctx, 14, 5, 2, 3, '#facc15');
      rect(ctx, 13, 5, 4, 1, '#fde047');
      rect(ctx, 18, 5, 3, 3, '#facc15');
      px(ctx, 19, 6, '#141824');
      // Recessed emerald screen (y = 9..16) with white bank-temple icon & lime corner brackets
      bevel30(ctx, 8, 9, 14, 8, '#056028', '#16a34a', '#033a18', out);
      // Yellow side status LED bars flanking screen
      rect(ctx, 6, 11, 1, 4, '#facc15');
      rect(ctx, 23, 11, 1, 4, '#facc15');
      // Lime corner brackets inside screen
      px(ctx, 9, 10, '#4ade80');
      px(ctx, 20, 10, '#4ade80');
      px(ctx, 9, 15, '#4ade80');
      px(ctx, 20, 15, '#4ade80');
      // White bank temple roof + 3 columns + base inside screen
      rect(ctx, 13, 10, 4, 1, '#ffffff');
      rect(ctx, 11, 11, 8, 1, '#ffffff');
      rect(ctx, 11, 12, 1, 2, '#ffffff');
      rect(ctx, 14, 12, 2, 2, '#ffffff');
      rect(ctx, 18, 12, 1, 2, '#ffffff');
      rect(ctx, 11, 14, 8, 1, '#ffffff');
      // Control deck (y = 17..21): 3x3 silver keypad (left), green/yellow buttons (mid), gold card slot + green/white card (right)
      for (let ky = 17; ky <= 19; ky++) {
        for (let kx = 8; kx <= 12; kx += 2) {
          px(ctx, kx, ky, '#cbd5e1');
        }
      }
      px(ctx, 14, 17, '#22c55e');
      px(ctx, 14, 19, '#facc15');
      // Gold card slot bezel & green-white-green striped bank card
      rect(ctx, 17, 17, 5, 2, '#facc15');
      rect(ctx, 18, 18, 3, 3, '#16a34a');
      rect(ctx, 19, 18, 1, 3, '#ffffff');
      // Lower cash dispenser slot (y = 22..26) with emerging green bill
      bevel30(ctx, 8, 22, 14, 4, '#141824', '#94a3b8', '#475569', out);
      rect(ctx, 11, 24, 8, 2, '#22c55e');
      rect(ctx, 12, 24, 6, 1, '#4ade80');
      rect(ctx, 14, 24, 2, 1, '#dcfce7');
      // Twin golden bottom stabilizer feet (y = 27..28)
      bevel30(ctx, 5, 27, 5, 3, '#eab308', '#fde047', '#a16207', out);
      bevel30(ctx, 20, 27, 5, 3, '#eab308', '#fde047', '#a16207', out);
      return true;
    }

    case 557: {
      // Vaultbox — Titanium-and-gold bank safe with 4-spoke combination wheel
      bevel30(ctx, 1, 1, 28, 28, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 4, 4, 22, 22, '#475569', '#cbd5e1', '#1e293b', out);
      // Heavy hinges on right
      rect(ctx, 25, 6, 3, 5, '#eab308');
      rect(ctx, 25, 19, 3, 5, '#eab308');
      // Golden combination wheel in center
      drawDisc30(ctx, 14, 15, 6.5, '#eab308', '#fef08a', '#a16207', out);
      drawDisc30(ctx, 14, 15, 2.5, '#f8fafc', '#ffffff', '#64748b', out);
      return true;
    }

    case 558: {
      // Plowed Dirt Soil — Deeply furrowed agricultural topsoil ridges
      drawStoneMatrix30(ctx, '#5c3a21', '#3b2313', '#8b5a2b', 558, 'granular');
      // Furrowed top ridges
      for (let x = 1; x < 29; x += 6) {
        bevel30(ctx, x, 1, 5, 6, '#8b5a2b', '#c68b59', '#3b2313', out);
      }
      for (const ry of [10, 16, 22]) {
        rect(ctx, 2, ry, 26, 2, '#3b2313');
        rect(ctx, 2, ry + 2, 26, 1, '#8b5a2b');
      }
      return true;
    }

    case 560: {
      // Scenic Modulator — 2.5D Astral-Titanium Reality Projector with Levitating Prism Sphere
      // Weighted tiered pedestal with hue-shifted selective outlines & bevels
      bevel30(ctx, 3, 22, 24, 7, '#1e293b', '#64748b', '#090d16', out);
      bevel30(ctx, 6, 17, 18, 6, '#334155', '#94a3b8', '#0f172a', out);
      // Recessed glowing astral telemetry console strip
      rect(ctx, 8, 24, 14, 3, '#0b1324');
      rect(ctx, 9, 25, 12, 1, '#38bdf8');
      rect(ctx, 11, 25, 4, 1, '#e0f2fe');
      px(ctx, 18, 25, '#c084fc');
      px(ctx, 20, 25, '#34d399');
      // Sculpted brass-rimmed containment collar & twin focusing emitter arms
      bevel30(ctx, 3, 8, 4, 11, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 23, 8, 4, 11, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 4, 7, 2, 1, '#f59e0b');
      rect(ctx, 24, 7, 2, 1, '#d97706');
      // Emitter energy arcs converging on the floating prism orb
      rect(ctx, 7, 10, 2, 2, '#38bdf8');
      px(ctx, 8, 10, '#e0f2fe');
      rect(ctx, 21, 10, 2, 2, '#c084fc');
      px(ctx, 21, 10, '#f5d0fe');
      // Levitating multi-tone Scenic Prism Core Orb with glass glare
      const orbOutLit = selectOutlineColor('#4f46e5', true, out);
      const orbOutDark = selectOutlineColor('#1e1b4b', false, out);
      drawDisc30(ctx, 15, 10, 5.8, '#3730a3', '#67e8f9', '#1e1b4b', orbOutDark);
      for (let ox = 11; ox <= 19; ox++) {
        for (let oy = 4; oy <= 16; oy++) {
          const d = Math.hypot(ox - 15, oy - 10);
          if (d > 5.4 && d <= 6.5 && ox + oy < 25) {
            px(ctx, ox, oy, orbOutLit);
          }
        }
      }
      drawDisc30(ctx, 15, 10, 3.1, '#a855f7', '#f5d0fe', '#581c87', '#312e81');
      // Curved top-left specular crescent & floating apex spark
      px(ctx, 12, 7, '#ffffff');
      px(ctx, 13, 6, '#e0f2fe');
      px(ctx, 11, 8, '#bae6fd');
      rect(ctx, 14, 1, 2, 2, '#fde047');
      px(ctx, 14, 1, '#ffffff');
      return true;
    }

    case 561:
    case 562:
    case 563:
    case 564:
    case 568:
    case 569:
    case 570:
    case 572:
    case 573:
    case 574:
    case 575:
    case 576:
    case 577:
    case 578:
    case 579:
    case 580: {
      // 2.5D Sculpted Crystalline Background Shifter Orbs (All 16 Scenery Themes)
      // Unified silhouette: hue-shifted selective contour, themed metallic cradle pedestal + crown finial,
      // circularly clipped miniature world diorama, and curved glass specular glare + caustic rim.
      const id = itemId;
      const cx = 15;
      const cy = 13.5;
      const rIn = 8.45;
      const rRim = 9.55;
      const rOut = 10.45;

      const inAperture = (x: number, y: number) => Math.hypot(x - cx, y - cy) <= rIn;
      const orbPx = (c: CanvasRenderingContext2D, x: number, y: number, color: string) => {
        const ix = Math.round(x);
        const iy = Math.round(y);
        if (inAperture(ix, iy)) px(c, ix, iy, color);
      };
      const orbRect = (
        c: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        color: string
      ) => {
        const x0 = Math.round(x);
        const y0 = Math.round(y);
        const x1 = Math.round(x + w);
        const y1 = Math.round(y + h);
        for (let py = y0; py < y1; py++) {
          for (let px0 = x0; px0 < x1; px0++) {
            if (inAperture(px0, py)) px(c, px0, py, color);
          }
        }
      };
      const orbLine = (
        c: CanvasRenderingContext2D,
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        color: string,
        thickness = 1
      ) => {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        const rad = Math.floor(thickness / 2);
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const lx = Math.round(x0 + (x1 - x0) * frac);
          const ly = Math.round(y0 + (y1 - y0) * frac);
          orbRect(c, lx - rad, ly - rad, thickness, thickness, color);
        }
      };
      const orbDisc = (
        c: CanvasRenderingContext2D,
        dcx: number,
        dcy: number,
        dr: number,
        baseCol: string,
        hiCol?: string,
        shCol?: string
      ) => {
        for (let y = Math.floor(dcy - dr - 1); y <= Math.ceil(dcy + dr + 1); y++) {
          for (let x = Math.floor(dcx - dr - 1); x <= Math.ceil(dcx + dr + 1); x++) {
            const dx = x - dcx;
            const dy = y - dcy;
            const d = Math.hypot(dx, dy);
            if (d <= dr && inAperture(x, y)) {
              if (hiCol && dx + dy < -dr * 0.35) px(c, x, y, hiCol);
              else if (shCol && dx + dy > dr * 0.4) px(c, x, y, shCol);
              else px(c, x, y, baseCol);
            }
          }
        }
      };

      interface OrbShellSpec {
        metalBase: string;
        metalHi: string;
        metalSh: string;
        gemCore: string;
        gemHi: string;
        rimLit: string;
        rimDark: string;
        caustic: string;
        skyTop: string;
        skyMid: string;
        skyLow: string;
      }

      const ORB_SPECS: Record<number, OrbShellSpec> = {
        // 561: Baseline — sunlit sky & emerald ridge in brushed astral gold
        561: {
          metalBase: '#d97706', metalHi: '#fde047', metalSh: '#78350f',
          gemCore: '#38bdf8', gemHi: '#e0f2fe',
          rimLit: '#bae6fd', rimDark: '#0c4a6e', caustic: '#7dd3fc',
          skyTop: '#0369a1', skyMid: '#0ea5e9', skyLow: '#bae6fd',
        },
        // 562: Deep Space Station — brushed orbital titanium & cyan telemetry
        562: {
          metalBase: '#475569', metalHi: '#cbd5e1', metalSh: '#1e293b',
          gemCore: '#22d3ee', gemHi: '#ecfeff',
          rimLit: '#67e8f9', rimDark: '#0f172a', caustic: '#818cf8',
          skyTop: '#06071a', skyMid: '#111538', skyLow: '#1e1b4b',
        },
        // 563: Apocalyptic Asteroid Rain — scorched ember-bronze housing
        563: {
          metalBase: '#7c2d12', metalHi: '#fb923c', metalSh: '#290d07',
          gemCore: '#f97316', gemHi: '#fef08a',
          rimLit: '#fdba74', rimDark: '#450a0a', caustic: '#f97316',
          skyTop: '#1c0408', skyMid: '#6b1212', skyLow: '#c2410c',
        },
        // 564: Event Horizon — obsidian-gold relativistic stabilizer ring
        564: {
          metalBase: '#3b2654', metalHi: '#e9d5ff', metalSh: '#12081f',
          gemCore: '#f59e0b', gemHi: '#fef9c3',
          rimLit: '#f59e0b', rimDark: '#140521', caustic: '#c084fc',
          skyTop: '#05010a', skyMid: '#170626', skyLow: '#2e1065',
        },
        // 568: Crystal Geode Cavern — faceted amethyst-silver housing
        568: {
          metalBase: '#6b21a8', metalHi: '#e9d5ff', metalSh: '#2e1065',
          gemCore: '#e879f9', gemHi: '#ffffff',
          rimLit: '#f0abfc', rimDark: '#1c0638', caustic: '#22d3ee',
          skyTop: '#0d0420', skyMid: '#1f0b42', skyLow: '#3b0764',
        },
        // 569: Crimson Blood-Moon Eclipse — gothic obsidian-blood-iron housing
        569: {
          metalBase: '#3f1520', metalHi: '#fb7185', metalSh: '#140408',
          gemCore: '#e11d48', gemHi: '#ffe4e6',
          rimLit: '#fda4af', rimDark: '#1f0309', caustic: '#e11d48',
          skyTop: '#090104', skyMid: '#2a050f', skyLow: '#6b0f26',
        },
        // 570: Spirit Blossom Twilight Valley — lacquered rose-gold & indigo
        570: {
          metalBase: '#9d174d', metalHi: '#fbcfe8', metalSh: '#3b0724',
          gemCore: '#fbbf24', gemHi: '#fffbeb',
          rimLit: '#fbcfe8', rimDark: '#171338', caustic: '#f472b6',
          skyTop: '#0e0c29', skyMid: '#3d2870', skyLow: '#ad5191',
        },
        // 572: Aurora Horizon — frosted cryo-silver arctic frame
        572: {
          metalBase: '#334155', metalHi: '#a7f3d0', metalSh: '#0f172a',
          gemCore: '#10b981', gemHi: '#d1fae5',
          rimLit: '#6ee7b7', rimDark: '#06132b', caustic: '#34d399',
          skyTop: '#040b1c', skyMid: '#091c3a', skyLow: '#0f2d4a',
        },
        // 573: Solar Flare — incandescent solar-gold bronze housing
        573: {
          metalBase: '#b45309', metalHi: '#fef08a', metalSh: '#451a03',
          gemCore: '#fde047', gemHi: '#ffffff',
          rimLit: '#fde047', rimDark: '#431407', caustic: '#fb923c',
          skyTop: '#2b0904', skyMid: '#6b1d0b', skyLow: '#b45309',
        },
        // 574: Nebula Drift — astral cosmic violet-silver frame
        574: {
          metalBase: '#4c1d95', metalHi: '#c4b5fd', metalSh: '#1e1b4b',
          gemCore: '#d946ef', gemHi: '#fae8ff',
          rimLit: '#e879f9', rimDark: '#0a0721', caustic: '#38bdf8',
          skyTop: '#060414', skyMid: '#150c33', skyLow: '#1e1042',
        },
        // 575: Frozen Expanse — polished glacial steel & frost rim
        575: {
          metalBase: '#0369a1', metalHi: '#e0f2fe', metalSh: '#082f49',
          gemCore: '#7dd3fc', gemHi: '#ffffff',
          rimLit: '#e0f2fe', rimDark: '#0c2340', caustic: '#38bdf8',
          skyTop: '#0c4a6e', skyMid: '#38bdf8', skyLow: '#bae6fd',
        },
        // 576: Autumn Valley — burnished warm copper-bronze housing
        576: {
          metalBase: '#9a3412', metalHi: '#fdba74', metalSh: '#431407',
          gemCore: '#f59e0b', gemHi: '#fef3c7',
          rimLit: '#fde68a', rimDark: '#3b1206', caustic: '#fb923c',
          skyTop: '#7c2d12', skyMid: '#d97706', skyLow: '#fcd34d',
        },
        // 577: Cherry Blossom — delicate rose-gold filigree cradle
        577: {
          metalBase: '#be185d', metalHi: '#fce7f3', metalSh: '#4c0519',
          gemCore: '#f472b6', gemHi: '#ffffff',
          rimLit: '#fbcfe8', rimDark: '#260a24', caustic: '#f9a8d4',
          skyTop: '#220d26', skyMid: '#4a1d46', skyLow: '#83326b',
        },
        // 578: Industrial Skyline — riveted gunmetal-iron housing
        578: {
          metalBase: '#475569', metalHi: '#94a3b8', metalSh: '#0f172a',
          gemCore: '#f59e0b', gemHi: '#fef08a',
          rimLit: '#cbd5e1', rimDark: '#0f172a', caustic: '#f59e0b',
          skyTop: '#1e293b', skyMid: '#334155', skyLow: '#64748b',
        },
        // 579: Radiation Zone — weathered hazard-steel containment ring
        579: {
          metalBase: '#3f4f28', metalHi: '#bef264', metalSh: '#141c09',
          gemCore: '#a3e635', gemHi: '#ecfccb',
          rimLit: '#bef264', rimDark: '#0d1a04', caustic: '#84cc16',
          skyTop: '#0c1704', skyMid: '#1f3609', skyLow: '#3f6212',
        },
        // 580: Red Giant Dyson Sphere — dark Dyson-alloy megastructure cradle
        580: {
          metalBase: '#334155', metalHi: '#fca5a5', metalSh: '#0f172a',
          gemCore: '#ef4444', gemHi: '#fef08a',
          rimLit: '#fca5a5', rimDark: '#240505', caustic: '#f97316',
          skyTop: '#1f0404', skyMid: '#5c0c0c', skyLow: '#991b1b',
        },
      };

      const spec = ORB_SPECS[id] ?? ORB_SPECS[561];
      const shellOutLit = selectOutlineColor(spec.metalBase, true, out);
      const shellOutDark = selectOutlineColor(spec.metalSh, false, out);

      // 1. Sculpted 2.5D Metallic Pedestal Cradle & Crown Clasp (drawn behind & framing the sphere)
      // Bottom tiered pedestal base (y = 22..28)
      rect(ctx, 8, 26, 14, 3, shellOutDark);
      rect(ctx, 9, 25, 12, 1, shellOutLit);
      rect(ctx, 9, 26, 12, 2, spec.metalBase);
      rect(ctx, 9, 26, 11, 1, spec.metalHi);
      rect(ctx, 10, 27, 11, 1, spec.metalSh);
      // Tapered upper neck cradle hugging orb underside (y = 22..25)
      rect(ctx, 10, 22, 10, 4, shellOutDark);
      rect(ctx, 11, 23, 8, 2, spec.metalBase);
      rect(ctx, 11, 23, 7, 1, spec.metalHi);
      rect(ctx, 12, 24, 7, 1, spec.metalSh);
      // Glowing keystone gem embedded in pedestal center
      rect(ctx, 14, 24, 2, 3, spec.gemCore);
      px(ctx, 14, 24, spec.gemHi);

      // Side equatorial stabilizer prongs hugging the glass sphere
      rect(ctx, 3, 12, 3, 4, shellOutDark);
      px(ctx, 3, 12, shellOutLit);
      rect(ctx, 4, 13, 2, 2, spec.metalBase);
      px(ctx, 4, 13, spec.metalHi);
      rect(ctx, 24, 12, 3, 4, shellOutDark);
      rect(ctx, 24, 13, 2, 2, spec.metalSh);
      px(ctx, 24, 13, spec.metalBase);

      // Top astral finial crown clasp (y = 1..4)
      rect(ctx, 12, 2, 6, 3, shellOutDark);
      rect(ctx, 12, 2, 5, 1, shellOutLit);
      rect(ctx, 13, 3, 4, 1, spec.metalHi);
      rect(ctx, 14, 1, 2, 2, spec.gemCore);
      px(ctx, 14, 1, spec.gemHi);

      // 2. Spherical Glass Containment Ring & Dithered 3-Band Interior Sky Canvas
      const rimMid = mixHex(spec.rimLit, spec.rimDark, 0.45);
      for (let y = Math.floor(cy - rOut - 1); y <= Math.ceil(cy + rOut + 1); y++) {
        for (let x = Math.floor(cx - rOut - 1); x <= Math.ceil(cx + rOut + 1); x++) {
          const dx = x - cx;
          const dy = y - cy;
          const d = Math.hypot(dx, dy);
          if (d <= rOut && d > rRim) {
            // Hue-shifted selective outer contour (warmer lit top-left, cool deep bottom-right)
            px(ctx, x, y, dx + dy < -1.5 ? shellOutLit : shellOutDark);
          } else if (d <= rRim && d > rIn) {
            // 2.5D curved crystal-glass thickness rim
            if (dx + dy < -3.5) px(ctx, x, y, spec.rimLit);
            else if (dx + dy > 4.2) px(ctx, x, y, spec.rimDark);
            else px(ctx, x, y, rimMid);
          } else if (d <= rIn) {
            // Smooth 3-band dithered interior sky backdrop
            const normY = (y - (cy - rIn)) / (rIn * 2);
            const bayer = ((x & 1) * 2 + (y & 1)) / 4;
            let skyCol = spec.skyMid;
            if (normY < 0.32) skyCol = spec.skyTop;
            else if (normY < 0.44) skyCol = bayer < (normY - 0.32) / 0.12 ? spec.skyMid : spec.skyTop;
            else if (normY < 0.64) skyCol = spec.skyMid;
            else if (normY < 0.78) skyCol = bayer < (normY - 0.64) / 0.14 ? spec.skyLow : spec.skyMid;
            else skyCol = spec.skyLow;
            px(ctx, x, y, skyCol);
          }
        }
      }

      // 3. Bespoke Circularly-Clipped Miniature World Diorama per Shifter Orb
      if (id === 561) {
        // Baseline: Radiant sun, fluffy cloud, layered azure mountain peak & lush sunlit meadow
        orbDisc(ctx, 19, 9, 2.2, '#fde047', '#ffffff', '#f59e0b');
        orbRect(ctx, 9, 9, 5, 2, '#f8fafc');
        orbRect(ctx, 10, 8, 3, 1, '#ffffff');
        // Distant sunlit blue mountain ridge
        for (let row = 0; row < 6; row++) {
          orbRect(ctx, 12 - row, 12 + row, 1 + row * 2, 1, row < 2 ? '#e0f2fe' : '#3b82f6');
          orbRect(ctx, 13, 12 + row, Math.max(1, row), 1, '#1d4ed8');
        }
        // Lush emerald terraced rolling hills
        orbRect(ctx, 6, 16, 18, 3, '#22c55e');
        orbRect(ctx, 8, 15, 9, 2, '#4ade80');
        orbRect(ctx, 15, 16, 8, 2, '#16a34a');
        orbRect(ctx, 6, 19, 18, 4, '#15803d');
        orbPx(ctx, 10, 16, '#86efac');
        orbPx(ctx, 17, 17, '#4ade80');
      } else if (id === 562) {
        // Deep Space Station: Banded cyan ringed gas giant, golden nebula spiral, stars & dome rib
        orbLine(ctx, 7, 17, 16, 9, '#4f46e5', 3);
        orbLine(ctx, 9, 15, 15, 10, '#c084fc', 2);
        orbPx(ctx, 11, 13, '#fef08a');
        // Banded ringed cyan planet on upper right
        orbLine(ctx, 13, 15, 23, 11, '#38bdf8', 1);
        orbDisc(ctx, 18, 13, 3.2, '#2563eb', '#7dd3fc', '#1e3a8a');
        orbRect(ctx, 16, 12, 4, 1, '#bae6fd');
        orbLine(ctx, 13, 15, 23, 11, '#e0f2fe', 1);
        // Subtle station bridge deck sill & dome arch
        orbRect(ctx, 7, 19, 16, 3, '#0f172a');
        orbRect(ctx, 8, 19, 14, 1, '#38bdf8');
        orbPx(ctx, 12, 20, '#22d3ee');
        orbPx(ctx, 17, 20, '#a855f7');
        orbPx(ctx, 9, 8, '#ffffff');
        orbPx(ctx, 14, 7, '#fef08a');
        orbPx(ctx, 21, 17, '#67e8f9');
      } else if (id === 563) {
        // Apocalyptic Asteroid Rain: Blazing magma crags & 3 incandescent diagonal flaming meteors
        // Jagged dark volcanic horizon with glowing lava fissures
        orbRect(ctx, 6, 18, 18, 5, '#450a0a');
        orbRect(ctx, 8, 17, 14, 2, '#ea580c');
        orbRect(ctx, 10, 18, 10, 2, '#facc15');
        orbRect(ctx, 7, 16, 4, 5, '#1c0408');
        orbRect(ctx, 19, 15, 4, 6, '#1c0408');
        // Blazing diagonal meteors with orange tails & white-hot leading heads
        orbLine(ctx, 8, 7, 14, 13, '#f97316', 2);
        orbLine(ctx, 10, 9, 14, 13, '#fde047', 1);
        orbRect(ctx, 13, 12, 2, 2, '#ffffff');
        orbLine(ctx, 14, 6, 20, 12, '#ea580c', 2);
        orbRect(ctx, 19, 11, 2, 2, '#fef08a');
        orbPx(ctx, 20, 12, '#ffffff');
        orbLine(ctx, 8, 12, 12, 16, '#fb923c', 1);
        orbPx(ctx, 12, 16, '#fef08a');
      } else if (id === 564) {
        // Event Horizon: Relativistic Supermassive Black Hole with Einstein lensing halo & accretion disk
        // Outer violet-amber relativistic distortion ring
        orbDisc(ctx, 15, 13.5, 6.2, '#581c87', '#f59e0b', '#3b0764');
        orbDisc(ctx, 15, 13.5, 5.1, '#f97316', '#fde047', '#b45309');
        // Tilted blazing outer accretion disk wings
        orbLine(ctx, 7, 16, 23, 11, '#c084fc', 3);
        orbLine(ctx, 7, 15, 23, 12, '#fb923c', 2);
        // Pitch-black singularity event horizon core
        orbDisc(ctx, 15, 13.5, 3.6, '#000000', '#020105', '#000000');
        // Razor-sharp white-gold photon ring & front accretion belt crossing over core
        orbLine(ctx, 8, 15, 22, 12, '#fef08a', 1);
        orbPx(ctx, 14, 14, '#ffffff');
        orbPx(ctx, 16, 13, '#ffffff');
        orbPx(ctx, 15, 9, '#fef08a');
        orbPx(ctx, 15, 18, '#fb923c');
      } else if (id === 568) {
        // Crystal Geode Cavern: Faceted Amethyst, Rose-Quartz & Cyan-Beryl spires + mirror lake
        // Hanging ceiling stalactite tips
        orbRect(ctx, 11, 5, 2, 3, '#c026d3');
        orbRect(ctx, 18, 6, 2, 2, '#22d3ee');
        // Mirror lake base with colorful shimmering reflections
        orbRect(ctx, 6, 18, 18, 4, '#140529');
        orbRect(ctx, 9, 19, 4, 1, '#d946ef');
        orbRect(ctx, 15, 19, 5, 1, '#22d3ee');
        orbRect(ctx, 11, 21, 7, 1, '#fb7185');
        // Colossal central Amethyst spire (faceted dark/mid/rim)
        orbRect(ctx, 13, 9, 4, 9, '#9333ea');
        orbRect(ctx, 14, 7, 2, 11, '#d946ef');
        orbRect(ctx, 14, 8, 1, 9, '#fae8ff');
        // Left Rose-Quartz crystal spire
        orbRect(ctx, 9, 12, 3, 6, '#be123c');
        orbRect(ctx, 10, 11, 1, 7, '#fda4af');
        // Right Cyan-Beryl crystal spire
        orbRect(ctx, 18, 11, 3, 7, '#0891b2');
        orbRect(ctx, 19, 10, 1, 8, '#a5f3fc');
        // Floating crystal firefly wisps
        orbPx(ctx, 10, 9, '#ffffff');
        orbPx(ctx, 20, 8, '#67e8f9');
        orbPx(ctx, 17, 13, '#f0abfc');
      } else if (id === 569) {
        // Crimson Blood-Moon Eclipse: Total crimson eclipse corona, diamond-ring flare & obsidian obelisks
        // Blazing crimson eclipse corona & occluded obsidian lunar disc
        orbDisc(ctx, 15, 11.5, 4.9, '#be123c', '#fda4af', '#881337');
        orbDisc(ctx, 15.5, 11, 3.6, '#090104', '#1a0308', '#000000');
        // Diamond-ring solar prominence flare at lower-left moon limb
        orbRect(ctx, 11, 13, 2, 2, '#fff1f2');
        orbPx(ctx, 11, 13, '#ffffff');
        orbPx(ctx, 10, 14, '#fda4af');
        // Shattered gothic obsidian spires & floating runic obelisks
        orbRect(ctx, 7, 17, 16, 5, '#0c0205');
        orbRect(ctx, 9, 14, 2, 6, '#18181b');
        orbPx(ctx, 9, 15, '#f43f5e');
        orbPx(ctx, 9, 17, '#fb7185');
        orbRect(ctx, 19, 13, 2, 7, '#18181b');
        orbPx(ctx, 19, 14, '#f43f5e');
        orbPx(ctx, 19, 16, '#fb7185');
        orbRect(ctx, 14, 16, 2, 5, '#18181b');
        orbPx(ctx, 14, 17, '#fda4af');
        // Rising scarlet mist & ember sparks
        orbPx(ctx, 13, 18, '#fb7185');
        orbPx(ctx, 17, 17, '#ffe4e6');
      } else if (id === 570) {
        // Spirit Blossom Twilight Valley: Crescent moon, glowing Sakura Spirit tree, pagoda & sky-lantern
        // Pearl crescent moon upper-right
        orbDisc(ctx, 19, 8.5, 2.0, '#fef9c3', '#ffffff', '#fde68a');
        orbPx(ctx, 18, 8, '#3d2870');
        // Dark mountain plateau base
        orbRect(ctx, 6, 18, 18, 4, '#181136');
        // Giant glowing Sakura Spirit tree on left
        orbRect(ctx, 10, 14, 2, 5, '#2e1018');
        orbDisc(ctx, 11, 11.5, 3.4, '#ec4899', '#fce7f3', '#be185d');
        orbRect(ctx, 9, 10, 3, 2, '#fbcfe8');
        // Silhouette tiered twilight pagoda on right
        orbRect(ctx, 16, 16, 5, 3, '#0f172a');
        orbRect(ctx, 15, 15, 7, 1, '#f472b6');
        orbRect(ctx, 17, 13, 3, 2, '#0f172a');
        orbRect(ctx, 16, 12, 5, 1, '#f472b6');
        orbPx(ctx, 18, 17, '#fbbf24');
        orbPx(ctx, 18, 14, '#fef08a');
        // Ascending glowing paper sky-lantern & fluttering sakura petals
        orbRect(ctx, 15, 8, 2, 2, '#fb923c');
        orbPx(ctx, 15, 8, '#fef08a');
        orbPx(ctx, 14, 14, '#fbcfe8');
        orbPx(ctx, 21, 11, '#f9a8d4');
      } else if (id === 572) {
        // Aurora Horizon: Sweeping multi-ribbon emerald/teal/violet aurora curtains & snow peaks
        orbLine(ctx, 7, 13, 13, 8, '#10b981', 3);
        orbLine(ctx, 13, 8, 22, 11, '#34d399', 3);
        orbLine(ctx, 8, 10, 15, 7, '#a855f7', 2);
        orbLine(ctx, 15, 7, 21, 9, '#6ee7b7', 2);
        // Vertical glowing aurora ray pillars
        orbRect(ctx, 11, 6, 1, 6, '#a7f3d0');
        orbRect(ctx, 15, 6, 1, 5, '#e9d5ff');
        orbRect(ctx, 18, 7, 1, 5, '#6ee7b7');
        // Arctic snow-capped mountain ridgeline & midnight fjord
        orbRect(ctx, 6, 18, 18, 4, '#0f2947');
        for (let r = 0; r < 5; r++) {
          orbRect(ctx, 11 - r, 14 + r, 1 + r * 2, 1, r < 2 ? '#e0f2fe' : '#1e3a5f');
          orbRect(ctx, 18 - r, 13 + r, 1 + r * 2, 1, r < 2 ? '#ffffff' : '#1e40af');
        }
        orbPx(ctx, 8, 19, '#34d399');
        orbPx(ctx, 16, 20, '#38bdf8');
      } else if (id === 573) {
        // Solar Flare: Blazing granular photosphere & arching magnetic plasma prominence
        orbDisc(ctx, 13, 16, 5.8, '#f97316', '#fef08a', '#c2410c');
        // Convection granulation cells & blinding solar hotspot
        orbRect(ctx, 10, 14, 3, 2, '#fde047');
        orbRect(ctx, 11, 12, 3, 2, '#fffbeb');
        orbRect(ctx, 14, 16, 2, 2, '#ea580c');
        // Curling magnetic plasma prominence loop erupting upper-right
        orbLine(ctx, 16, 11, 20, 7, '#fb923c', 2);
        orbLine(ctx, 20, 7, 22, 11, '#fde047', 2);
        orbLine(ctx, 22, 11, 19, 14, '#f97316', 1);
        orbPx(ctx, 19, 7, '#ffffff');
        orbPx(ctx, 22, 9, '#fef08a');
        orbPx(ctx, 15, 7, '#fb923c');
      } else if (id === 574) {
        // Nebula Drift: Swirling violet, magenta & cyan cosmic gas clouds + newborn star core
        orbDisc(ctx, 12, 13, 4.8, '#7e22ce', '#d8b4fe', '#3b0764');
        orbDisc(ctx, 18, 15, 4.4, '#0e7490', '#67e8f9', '#164e63');
        orbLine(ctx, 8, 17, 21, 10, '#e879f9', 2);
        orbLine(ctx, 10, 16, 19, 11, '#f0abfc', 1);
        // Incandescent ionized nebula pocket
        orbRect(ctx, 13, 12, 4, 3, '#f5d0fe');
        orbRect(ctx, 14, 13, 2, 1, '#ffffff');
        // Deep-field stars in dark cosmic dust lanes
        orbPx(ctx, 9, 8, '#ffffff');
        orbPx(ctx, 20, 8, '#67e8f9');
        orbPx(ctx, 10, 19, '#f0abfc');
        orbPx(ctx, 21, 18, '#fef08a');
      } else if (id === 575) {
        // Frozen Expanse: Towering faceted glacier cliff, deep cobalt fracture & drifting snow
        // Left sunlit glacier wall
        orbRect(ctx, 7, 10, 7, 9, '#e0f2fe');
        orbRect(ctx, 8, 9, 4, 9, '#ffffff');
        // Right shaded ice face & deep calving fracture fissure
        orbRect(ctx, 14, 12, 7, 7, '#7dd3fc');
        orbRect(ctx, 17, 13, 5, 6, '#38bdf8');
        orbLine(ctx, 13, 10, 14, 18, '#0369a1', 1);
        orbLine(ctx, 14, 13, 16, 17, '#0284c7', 1);
        // Frozen snowfield shelf
        orbRect(ctx, 6, 18, 18, 4, '#f8fafc');
        orbRect(ctx, 7, 20, 16, 2, '#bae6fd');
        // Crisp falling arctic snow flecks
        orbPx(ctx, 17, 8, '#ffffff');
        orbPx(ctx, 20, 10, '#e0f2fe');
        orbPx(ctx, 15, 7, '#ffffff');
      } else if (id === 576) {
        // Autumn Valley: Warm golden harvest hills, russet/crimson maple trees & swirling leaf gust
        orbRect(ctx, 6, 16, 18, 6, '#7c2d12');
        orbRect(ctx, 7, 15, 16, 2, '#b45309');
        // Dark tree trunks
        orbRect(ctx, 10, 15, 2, 5, '#451a03');
        orbRect(ctx, 18, 16, 2, 4, '#451a03');
        // Multi-shade autumn maple crowns
        orbDisc(ctx, 11, 12.5, 3.4, '#ea580c', '#fde047', '#9a3412');
        orbDisc(ctx, 19, 13.5, 3.1, '#dc2626', '#fb923c', '#7f1d1d');
        // Diagonal golden wind-swept autumn leaf wave
        orbPx(ctx, 14, 9, '#fef08a');
        orbPx(ctx, 16, 8, '#fb923c');
        orbPx(ctx, 18, 9, '#ef4444');
        orbPx(ctx, 15, 12, '#fde047');
        orbPx(ctx, 21, 10, '#fbbf24');
      } else if (id === 577) {
        // Cherry Blossom: Gnarled dark sakura bough, lush pink blossom canopy & spiraling petals
        orbRect(ctx, 6, 18, 18, 4, '#270c24');
        // Layered 4-shade flowering Sakura crown
        orbDisc(ctx, 12.5, 11.5, 4.4, '#ec4899', '#fce7f3', '#be185d');
        orbDisc(ctx, 17, 10.5, 3.2, '#f472b6', '#ffffff', '#db2777');
        // Gnarled dark cherry trunk & spreading branch fork
        orbRect(ctx, 11, 14, 2, 7, '#27120b');
        orbLine(ctx, 12, 14, 17, 11, '#27120b', 1);
        orbLine(ctx, 12, 15, 8, 12, '#27120b', 1);
        // Delicate fluttering twilight petals
        orbPx(ctx, 19, 14, '#fce7f3');
        orbPx(ctx, 21, 16, '#fbcfe8');
        orbPx(ctx, 16, 17, '#f472b6');
        orbPx(ctx, 8, 16, '#fbcfe8');
      } else if (id === 578) {
        // Industrial Skyline: Moody smoggy sunset, factory silhouettes, smokestacks, plumes & beacons
        orbRect(ctx, 6, 15, 18, 7, '#0f172a');
        // Twin industrial smokestacks & factory roofline
        orbRect(ctx, 9, 9, 2, 7, '#1e293b');
        orbRect(ctx, 15, 8, 2, 8, '#1e293b');
        orbRect(ctx, 19, 12, 4, 8, '#1e293b');
        // Bending billowing steam/smoke plumes
        orbLine(ctx, 10, 8, 13, 6, '#94a3b8', 2);
        orbLine(ctx, 16, 7, 20, 5, '#cbd5e1', 2);
        // Aviation red/amber warning beacons & warm lit factory windows
        orbPx(ctx, 10, 9, '#ef4444');
        orbPx(ctx, 16, 8, '#f59e0b');
        orbRect(ctx, 11, 16, 2, 2, '#fbbf24');
        orbRect(ctx, 14, 17, 2, 1, '#fde047');
        orbRect(ctx, 20, 15, 2, 2, '#f59e0b');
      } else if (id === 579) {
        // Radiation Zone: Toxic chartreuse wasteland, creeping ground vapor, plume & hazard pylon
        orbRect(ctx, 6, 17, 18, 5, '#111c06');
        // Low creeping toxic lime ground vapor & glowing vent plume
        orbRect(ctx, 7, 15, 16, 3, '#65a30d');
        orbRect(ctx, 9, 16, 12, 2, '#a3e635');
        orbDisc(ctx, 16, 12.5, 3.0, '#84cc16', '#ecfccb', '#4d7c0f');
        // Striped yellow-black hazard barrier pylon on left
        orbRect(ctx, 9, 12, 2, 6, '#facc15');
        orbPx(ctx, 9, 13, '#090d16');
        orbPx(ctx, 10, 15, '#090d16');
        orbPx(ctx, 9, 17, '#090d16');
        // Glowing Geiger bio-motes rising
        orbPx(ctx, 19, 9, '#bef264');
        orbPx(ctx, 13, 8, '#ecfccb');
        orbPx(ctx, 20, 14, '#a3e635');
      } else if (id === 580) {
        // Red Giant — Dyson Sphere: Overwhelming crimson star encased in Dyson collector rings
        orbDisc(ctx, 15, 13.5, 6.8, '#dc2626', '#fb923c', '#991b1b');
        orbDisc(ctx, 14.5, 13, 3.4, '#f97316', '#fef08a', '#ea580c');
        orbRect(ctx, 13, 12, 3, 2, '#fffbeb');
        // Artificial dark metallic Dyson Sphere equatorial & meridian megastructure bands
        orbLine(ctx, 6, 14, 24, 13, '#0f172a', 3);
        orbLine(ctx, 15, 5, 15, 22, '#1e293b', 2);
        orbLine(ctx, 8, 8, 22, 19, '#334155', 1);
        // Glowing plasma energy collector conduits along the Dyson bands
        orbRect(ctx, 14, 13, 2, 2, '#fef08a');
        orbPx(ctx, 9, 14, '#fb923c');
        orbPx(ctx, 21, 13, '#fb923c');
        orbPx(ctx, 15, 8, '#f97316');
        orbPx(ctx, 15, 19, '#f97316');
      }

      // 4. Curved 2.5D Crystal Glass Specular Glare & Caustic Rim Bounce (layered OVER diorama)
      // Subtle lower-right caustic bounce crescent inside glass rim
      orbPx(ctx, 19, 19, spec.caustic);
      orbPx(ctx, 20, 18, spec.caustic);
      orbPx(ctx, 21, 16, spec.caustic);
      // Crisp curved top-left specular reflection arc (unmistakable 2.5D glass dome feel)
      orbPx(ctx, 11, 7, '#ffffff');
      orbPx(ctx, 12, 7, '#ffffff');
      orbPx(ctx, 10, 8, '#ffffff');
      orbPx(ctx, 9, 9, spec.rimLit);
      orbPx(ctx, 9, 10, spec.rimLit);
      orbPx(ctx, 13, 6, spec.rimLit);
      // Secondary pinpoint glint
      orbPx(ctx, 10, 12, '#ffffff');
      return true;
    }

    // =========================================================================
    // 8. BUILDERS MIX PLATFORMS (600..609) & BIOME BLOCKS (700..748)
    // =========================================================================
    case 600:
    case 601:
    case 602:
    case 603:
    case 604:
    case 605:
    case 606:
    case 607:
    case 608:
    case 609: {
      bevel30(ctx, 0, 0, 30, 9, p, a, s, out);
      drawLine30(ctx, 3, 9, 9, 17, s, 3);
      drawLine30(ctx, 26, 9, 20, 17, s, 3);
      return true;
    }

    case 700:
    case 703:
    case 707:
    case 720:
    case 721:
    case 724:
    case 742:
    case 747: {
      // Granular biome soils, sands, gravels, snows & clays
      drawStoneMatrix30(ctx, p, s, a, itemId, 'granular');
      return true;
    }

    case 701:
    case 702:
    case 723:
    case 740:
    case 741: {
      // Stratified sedimentary biome rocks (Red Sandstone, Hardpan, Permafrost, Limestone, Shale)
      drawStoneMatrix30(ctx, p, s, a, itemId, 'strata');
      return true;
    }

    case 722:
    case 725: {
      // Glacier Ice & Blue Ice — Translucent crystalline ice with diagonal refraction bands
      drawStoneMatrix30(ctx, p, s, a, itemId, 'crystalline');
      drawLine30(ctx, 5, 14, 14, 5, '#ffffff', 2);
      drawLine30(ctx, 14, 24, 24, 14, '#e0f2fe', 2);
      return true;
    }

    case 726:
    case 743:
    case 748: {
      // Frost Rock, Granite & Rugged Cave Wall
      drawStoneMatrix30(ctx, p, s, a, itemId, 'cobble');
      return true;
    }

    case 704: {
      // Dune Grass — Wind-swept golden-olive desert grass blades with sandy base tuft
      bevel30(ctx, 4, 25, 22, 4, s, p, shadeHex(s, -0.25), out);
      for (const [gx, gh] of [
        [5, 16],
        [9, 21],
        [14, 24],
        [19, 20],
        [24, 15],
      ]) {
        drawLine30(ctx, gx, 27, gx + 2, 28 - gh, out, 3);
        drawLine30(ctx, gx, 27, gx + 2, 28 - gh, p, 1);
        px(ctx, gx + 2, 28 - gh, a);
        px(ctx, gx, 26, s);
      }
      return true;
    }

    case 705: {
      // Desert Cactus — Ribbed saguaro cactus with twin arms & pink blossom
      bevel30(ctx, 10, 4, 10, 25, p, a, s, out);
      bevel30(ctx, 3, 11, 8, 6, p, a, s, out);
      bevel30(ctx, 3, 6, 5, 7, p, a, s, out);
      bevel30(ctx, 19, 13, 8, 6, p, a, s, out);
      bevel30(ctx, 22, 8, 5, 7, p, a, s, out);
      drawDisc30(ctx, 15, 3, 2.2, '#f43f5e', '#fecdd3', '#be123c', out);
      return true;
    }

    case 706: {
      // Dry Root — Gnarled sun-bleached desert root tangle
      drawLine30(ctx, 15, 2, 14, 27, out, 5);
      drawLine30(ctx, 15, 2, 14, 27, p, 3);
      drawLine30(ctx, 14, 12, 5, 22, out, 4);
      drawLine30(ctx, 14, 12, 5, 22, s, 2);
      drawLine30(ctx, 15, 15, 24, 24, out, 4);
      drawLine30(ctx, 15, 15, 24, 24, a, 2);
      return true;
    }

    case 727:
    case 744: {
      // Icicle (727) & Stalactite (744) — Hanging mineral/ice spears from ceiling
      bevel30(ctx, 1, 0, 28, 6, s, p, shadeHex(s, -0.25), out);
      drawDiamond30(ctx, 8, 12, 3.5, 9, p, a, s, out);
      drawDiamond30(ctx, 15, 16, 4.5, 12, p, a, s, out);
      drawDiamond30(ctx, 22, 11, 3.5, 8, p, a, s, out);
      return true;
    }

    case 745: {
      // Stalagmite — Rising mineral spears from cavern floor
      bevel30(ctx, 1, 24, 28, 6, s, p, shadeHex(s, -0.25), out);
      drawDiamond30(ctx, 8, 18, 3.5, 8, p, a, s, out);
      drawDiamond30(ctx, 15, 14, 4.5, 12, p, a, s, out);
      drawDiamond30(ctx, 22, 19, 3.5, 7, p, a, s, out);
      return true;
    }

    // =========================================================================
    // 9. RIFT STONE (789), 8 CANONICAL ORE CHUNKS (790..792, 794..798), RIFT KEYS (810..814), 8 CANONICAL ORES
    // =========================================================================
    case 789: {
      // Rift Stone — Fractured dropless basalt-slate filler rock with dark mineral cracks
      bevel30(ctx, 0, 0, 30, 30, '#3b4352', '#5b667a', '#1d232e', out);
      rect(ctx, 3, 3, 24, 24, '#323a47');
      // Stratified stone fractures
      rect(ctx, 4, 8, 9, 2, '#1f2530');
      rect(ctx, 15, 14, 11, 2, '#1f2530');
      rect(ctx, 6, 21, 12, 2, '#1f2530');
      rect(ctx, 12, 5, 2, 8, '#1f2530');
      rect(ctx, 20, 16, 2, 9, '#1f2530');
      // Subtle chipped rock facets
      rect(ctx, 5, 5, 6, 2, '#647085');
      rect(ctx, 17, 10, 7, 2, '#546073');
      rect(ctx, 8, 17, 6, 2, '#546073');
      px(ctx, 10, 12, '#7c889c');
      px(ctx, 23, 22, '#7c889c');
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
      // Tougher Ore Chunk Blocks embedded in dense Rift rock
      drawOreVeinTile30(ctx, p, s, a, '#262d3a', itemId);
      // Heavy reinforced crystal/mineral border glint so Ore Chunks pop unmistakably against Rift Stone
      px(ctx, 3, 3, a);
      px(ctx, 26, 4, a);
      px(ctx, 5, 25, a);
      px(ctx, 24, 24, a);
      return true;
    }

    case 810:
    case 811:
    case 812:
    case 813:
    case 814: {
      // Rift Keys T-1..T-5 — Ornate circular-bow Rift keys with glowing tier runes
      const rank = itemId - 810; // 0..4
      drawDisc30(ctx, 8, 15, 6.2, p, a, s, out);
      drawDisc30(ctx, 8, 15, 2.2, '#0f172a', a, '#0f172a', '#ffffff');
      bevel30(ctx, 13, 13, 15, 5, p, a, s, out);
      bevel30(ctx, 19, 17, 3, 6, p, a, s, out);
      bevel30(ctx, 24, 17, 3, 5 + (rank % 2), p, a, s, out);
      for (let r = 0; r <= rank; r++) {
        rect(ctx, 14 + r * 3, 9, 2, 2, '#fef08a');
      }
      return true;
    }

    case 830:
    case 831:
    case 832:
    case 833:
    case 835:
    case 839:
    case 842:
    case 843: {
      drawRawOreChunk30(ctx, def!, itemId - 830);
      return true;
    }

    // (All 20 Fresh Greens Vendor crops 1000..1083 are rendered via cropArt.ts above.)

    // =========================================================================
    // 11. SCI-FI INFUSION SPACE STATION PACK (1100..1114)
    // =========================================================================
    case 1100: {
      // Orbital Hull Plating — Seamless brushed titanium hull plates with continuous cyan telemetry seam
      bevel30(ctx, 0, 0, 30, 30, p, a, s, out);
      // Clean brushed metal bands running edge-to-edge behind 1px outer rim
      rect(ctx, 1, 1, 28, 12, p);
      rect(ctx, 1, 2, 28, 2, a);
      rect(ctx, 1, 12, 28, 1, s);
      // Continuous horizontal recessed cyan seam
      rect(ctx, 1, 13, 28, 4, '#0f172a');
      rect(ctx, 1, 14, 28, 2, '#0284c7');
      rect(ctx, 1, 14, 28, 1, '#38bdf8');
      // Lower hull plate band
      rect(ctx, 1, 17, 28, 12, shadeHex(p, -0.06));
      rect(ctx, 1, 17, 28, 1, a);
      rect(ctx, 1, 27, 28, 2, s);
      // Periodic micro-rivets away from border strip (x=2..3 & 26..27 stay clean)
      for (const rx of [7, 15, 22]) {
        px(ctx, rx, 6, s);
        px(ctx, rx, 5, a);
        px(ctx, rx, 23, '#0f172a');
        px(ctx, rx, 22, a);
      }
      return true;
    }
    case 1101: {
      // Titanium Airlock Frame — Seamless industrial bulkhead plating with continuous top/bottom hazard bands
      bevel30(ctx, 0, 0, 30, 30, p, a, s, out);
      rect(ctx, 1, 1, 28, 28, s);
      // Continuous periodic amber-slate hazard strips (period 4 aligns seamlessly across tile boundaries)
      for (let x = 1; x < 29; x++) {
        const isWarn = ((x >> 1) & 1) === 0;
        const cTop = isWarn ? '#f97316' : '#0f172a';
        const cBot = isWarn ? '#ea580c' : '#0f172a';
        rect(ctx, x, 1, 1, 3, cTop);
        if (isWarn) px(ctx, x, 1, '#fdba74');
        rect(ctx, x, 26, 1, 3, cBot);
      }
      // Continuous recessed dark titanium core with horizontal structural ribs
      rect(ctx, 1, 4, 28, 2, '#0f172a');
      rect(ctx, 1, 6, 28, 18, p);
      rect(ctx, 1, 6, 28, 1, '#94a3b8');
      rect(ctx, 1, 11, 28, 2, s);
      rect(ctx, 1, 17, 28, 2, s);
      rect(ctx, 1, 24, 28, 2, '#0f172a');
      // Subtle cyan docking chevron accents centered inside the plate
      rect(ctx, 11, 14, 8, 2, '#0c4a6e');
      rect(ctx, 12, 14, 6, 1, '#38e8d8');
      return true;
    }
    case 1102: {
      // Cryo-Core Panel — Continuous pressurized vertical cryo-flute manifold
      bevel30(ctx, 0, 0, 30, 30, '#0f172a', '#64748b', '#020617', out);
      rect(ctx, 1, 1, 28, 28, '#082f49');
      // Continuous vertical coolant tubes running full height (period 6 aligns horizontally & stacks vertically)
      for (let cx = 2; cx <= 26; cx += 6) {
        rect(ctx, cx, 1, 4, 28, '#0284c7');
        rect(ctx, cx + 1, 1, 2, 28, '#38bdf8');
        rect(ctx, cx + 1, 1, 1, 28, '#e0f2fe');
      }
      // Subtle horizontal coolant stabilizer collars
      rect(ctx, 1, 9, 28, 2, '#1e293b');
      rect(ctx, 1, 9, 28, 1, '#64748b');
      rect(ctx, 1, 19, 28, 2, '#1e293b');
      rect(ctx, 1, 19, 28, 1, '#64748b');
      return true;
    }
    case 1103: {
      // Solar Relay Lattice — Seamless periodic cobalt-gold photovoltaic wafer grid
      bevel30(ctx, 0, 0, 30, 30, '#0f172a', '#60a5fa', '#020617', out);
      rect(ctx, 1, 1, 28, 28, '#0f172a');
      // Exact period-6 photovoltaic cell matrix across full interior
      for (let gy = 1; gy < 29; gy += 6) {
        for (let gx = 1; gx < 29; gx += 6) {
          const cw = Math.min(5, 29 - gx);
          const ch = Math.min(5, 29 - gy);
          rect(ctx, gx, gy, cw, ch, '#1d4ed8');
          rect(ctx, gx, gy, cw, 1, '#3b82f6');
          px(ctx, gx, gy, '#93c5fd');
        }
      }
      // Continuous gold busbars aligned to exact midlines (join seamlessly across adjacent tiles)
      rect(ctx, 14, 1, 2, 28, '#eab308');
      rect(ctx, 14, 1, 1, 28, '#fef08a');
      rect(ctx, 1, 14, 28, 2, '#eab308');
      rect(ctx, 1, 14, 28, 1, '#fef08a');
      return true;
    }
    case 1104: {
      // Reinforced Viewglass — Translucent panoramic aerospace glass that merges 4-way seamlessly
      // Translucent cyan glass interior across the full 26x26 interior
      rect(ctx, 2, 2, 26, 26, 'rgba(14, 116, 144, 0.24)');
      rect(ctx, 2, 2, 26, 26, 'rgba(125, 211, 252, 0.16)');
      // Clean subtle diagonal specular glare inside center (away from 2px join strips)
      drawLine30(ctx, 7, 13, 13, 7, 'rgba(224, 242, 254, 0.62)', 1);
      drawLine30(ctx, 9, 14, 14, 9, 'rgba(255, 255, 255, 0.35)', 1);
      drawLine30(ctx, 17, 22, 22, 17, 'rgba(125, 211, 252, 0.42)', 1);
      // Crisp 2-texel outer armored alloy frame (erased cleanly on shared edges by seamless join!)
      rect(ctx, 0, 0, 30, 2, '#334155');
      rect(ctx, 0, 28, 30, 2, '#1e293b');
      rect(ctx, 0, 0, 2, 30, '#334155');
      rect(ctx, 28, 0, 2, 30, '#1e293b');
      rect(ctx, 0, 0, 30, 1, '#94a3b8');
      rect(ctx, 0, 0, 1, 30, '#94a3b8');
      rect(ctx, 0, 29, 30, 1, out);
      rect(ctx, 29, 0, 1, 30, out);
      // Corner alloy bolts on outer perimeter
      px(ctx, 1, 1, '#e2e8f0');
      px(ctx, 28, 1, '#cbd5e1');
      px(ctx, 1, 28, '#cbd5e1');
      px(ctx, 28, 28, '#64748b');
      return true;
    }
    case 1105: {
      // Ion Conduit Trim — Continuous dark hull casing with edge-to-edge luminous plasma rail
      bevel30(ctx, 0, 0, 30, 30, s, p, '#090d16', out);
      rect(ctx, 1, 1, 28, 8, s);
      rect(ctx, 1, 2, 28, 2, p);
      rect(ctx, 1, 21, 28, 8, s);
      rect(ctx, 1, 26, 28, 2, '#0f172a');
      // Continuous edge-to-edge recessed conduit trench (no vertical end-caps!)
      rect(ctx, 1, 9, 28, 12, '#020617');
      rect(ctx, 1, 9, 28, 1, '#475569');
      rect(ctx, 1, 20, 28, 1, '#475569');
      // Continuous luminous cyan ion core beam
      rect(ctx, 1, 11, 28, 8, '#0c4a6e');
      rect(ctx, 1, 12, 28, 6, '#0284c7');
      rect(ctx, 1, 13, 28, 4, '#22d3ee');
      rect(ctx, 1, 14, 28, 2, '#ecfeff');
      // Periodic alloy containment rings spaced away from tile seams
      for (const rx of [9, 19]) {
        rect(ctx, rx, 9, 2, 12, '#334155');
        rect(ctx, rx, 9, 1, 12, '#94a3b8');
        px(ctx, rx, 14, '#38bdf8');
      }
      return true;
    }
    case 1106: {
      // Starship Bulkhead Wall — Seamless horizontal matte-steel corridor cladding
      bevel30(ctx, 0, 0, 30, 30, p, a, s, out);
      rect(ctx, 1, 1, 28, 28, p);
      // Continuous horizontal brushed bulkhead panels (period 10)
      for (const py0 of [1, 11, 21]) {
        rect(ctx, 1, py0, 28, 1, a);
        rect(ctx, 1, py0 + 8, 28, 2, s);
      }
      // Subtle flush rivet accents
      for (const rx of [8, 21]) {
        px(ctx, rx, 5, s);
        px(ctx, rx, 15, s);
        px(ctx, rx, 25, s);
      }
      return true;
    }
    case 1107: {
      // Telemetry Array Backdrop — Seamless dark orbital command wall with continuous diagnostic grid
      bevel30(ctx, 0, 0, 30, 30, s, p, '#020617', out);
      rect(ctx, 1, 1, 28, 28, '#0b182d');
      // Subtle periodic telemetry grid lines
      for (let y = 5; y < 29; y += 6) {
        rect(ctx, 1, y, 28, 1, '#142b4c');
      }
      for (let x = 5; x < 29; x += 6) {
        rect(ctx, x, 1, 1, 28, '#142b4c');
      }
      // Continuous horizontal data bus tracks
      rect(ctx, 1, 9, 28, 2, '#0f294a');
      rect(ctx, 1, 10, 28, 1, '#0e7490');
      rect(ctx, 1, 21, 28, 2, '#0f294a');
      rect(ctx, 1, 22, 28, 1, '#0e7490');
      // Quiet cyan diagnostic pulses centered inside cells
      rect(ctx, 8, 14, 4, 2, '#38e8d8');
      rect(ctx, 14, 13, 3, 3, '#0284c7');
      rect(ctx, 19, 15, 4, 1, '#38bdf8');
      px(ctx, 20, 10, '#67e8f9');
      px(ctx, 9, 22, '#67e8f9');
      return true;
    }
    case 1108: {
      // Starfield Viewport Wall — Seamless deep-space observatory backdrop
      bevel30(ctx, 0, 0, 30, 30, '#0f172a', '#334155', '#020617', out);
      rect(ctx, 1, 1, 28, 28, '#030712');
      // Soft indigo-teal nebula wash inside center
      rect(ctx, 5, 7, 14, 10, '#0c1633');
      rect(ctx, 11, 12, 12, 9, '#131d42');
      // Multi-depth crisp stars
      for (const [sx, sy, col] of [
        [5, 5, '#ffffff'],
        [18, 4, '#38bdf8'],
        [25, 8, '#bae6fd'],
        [11, 12, '#fef08a'],
        [23, 16, '#ffffff'],
        [6, 21, '#c084fc'],
        [16, 23, '#e0f2fe'],
        [24, 25, '#93c5fd'],
      ] as const) {
        px(ctx, sx, sy, col);
      }
      return true;
    }
    case 1109: {
      // Power Spine Wall — Continuous vertical energy & coolant spine running top-to-bottom
      bevel30(ctx, 0, 0, 30, 30, s, '#334155', '#020617', out);
      rect(ctx, 1, 1, 28, 28, '#101b2e');
      // Subtle horizontal backing ribs
      for (let y = 3; y < 29; y += 6) {
        rect(ctx, 1, y, 28, 2, '#1b2b42');
      }
      // Continuous vertical energy conduit spine (runs full height y=1..28 so stacked tiles fuse cleanly)
      rect(ctx, 10, 1, 10, 28, '#082f49');
      rect(ctx, 12, 1, 6, 28, '#0e7490');
      rect(ctx, 13, 1, 4, 28, '#22d3ee');
      rect(ctx, 14, 1, 2, 28, '#cffafe');
      // Periodic spine coupler bands
      for (const cy of [7, 21]) {
        rect(ctx, 9, cy, 12, 2, '#334155');
        rect(ctx, 9, cy, 12, 1, '#64748b');
      }
      return true;
    }
    case 1110: {
      // Quarantine Bay Lining — Seamless clean ceramic-slate laboratory wall
      bevel30(ctx, 0, 0, 30, 30, p, a, s, out);
      rect(ctx, 1, 1, 28, 28, '#cbd5e1');
      // Clean horizontal ceramic wall bands edge-to-edge
      rect(ctx, 1, 1, 28, 3, '#e2e8f0');
      rect(ctx, 1, 14, 28, 2, '#94a3b8');
      rect(ctx, 1, 16, 28, 1, '#f8fafc');
      rect(ctx, 1, 26, 28, 3, '#94a3b8');
      // Subtle sterile cyan accent strip along mid-rail
      rect(ctx, 1, 12, 28, 1, '#38bdf8');
      return true;
    }
    case 1111: {
      // Hex-Vent Reactor Wall — Continuous slotted louver vents over cyan reactor underglow
      bevel30(ctx, 0, 0, 30, 30, p, '#64748b', s, out);
      rect(ctx, 1, 1, 28, 28, '#082032');
      // Continuous thermal louver bars (exact period 3 aligns seamlessly across tiles)
      for (let y = 1; y < 29; y += 3) {
        rect(ctx, 1, y, 28, 2, '#1e293b');
        rect(ctx, 1, y, 28, 1, '#475569');
      }
      // Subtle vertical structural ribs & cyan exhaust sheen
      rect(ctx, 9, 1, 2, 28, '#334155');
      rect(ctx, 19, 1, 2, 28, '#334155');
      for (let y = 3; y < 28; y += 6) {
        rect(ctx, 12, y, 6, 1, '#0284c7');
        rect(ctx, 13, y, 4, 1, '#38bdf8');
      }
      return true;
    }
    case 1112: {
      // Airlock Bulkhead Door — Twin-leaf sliding pressure door with cyan biometric scanner
      bevel30(ctx, 2, 1, 26, 28, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 5, 3, 10, 24, '#475569', '#cbd5e1', '#1e293b', out);
      bevel30(ctx, 15, 3, 10, 24, '#475569', '#cbd5e1', '#1e293b', out);
      drawDisc30(ctx, 15, 15, 3.2, '#0284c7', '#67e8f9', '#0c4a6e', out);
      return true;
    }
    case 1113: {
      // Hover-Grate Platform — Horizontally mergable alloy repulsor deck
      // Continuous top deck slab (x=2..27 uniform so left/right seamless joins fuse cleanly!)
      bevel30(ctx, 0, 0, 30, 8, p, '#cbd5e1', s, out);
      rect(ctx, 1, 1, 28, 1, '#e2e8f0');
      rect(ctx, 1, 2, 28, 4, p);
      // Exact period-2 perforated grate pattern across full interior
      for (let gx = 2; gx < 28; gx += 2) {
        rect(ctx, gx, 3, 1, 2, '#0f172a');
      }
      // Continuous cyan hover-rail trim along lower deck edge
      rect(ctx, 1, 6, 28, 1, '#38bdf8');
      // Underside repulsor emitters positioned cleanly inside (x=6..10 & x=19..23, clear of 2px edge strips)
      rect(ctx, 6, 8, 5, 2, '#1e293b');
      rect(ctx, 7, 9, 3, 2, '#38bdf8');
      rect(ctx, 8, 10, 1, 2, '#e0f2fe');
      rect(ctx, 19, 8, 5, 2, '#1e293b');
      rect(ctx, 20, 9, 3, 2, '#38bdf8');
      rect(ctx, 21, 10, 1, 2, '#e0f2fe');
      return true;
    }
    case 1114: {
      // Holo-Beam Catwalk — Horizontally mergable translucent hard-light cyan bridge
      // Outer emitter end-caps at x=0..1 and x=28..29 (automatically replaced by continuous beam on connected edges!)
      rect(ctx, 0, 0, 2, 8, '#334155');
      rect(ctx, 0, 1, 1, 6, '#94a3b8');
      rect(ctx, 28, 0, 2, 8, '#334155');
      rect(ctx, 29, 1, 1, 6, '#0f172a');
      // Continuous luminous hard-light deck across x=2..27
      rect(ctx, 2, 0, 26, 1, '#ecfeff');
      rect(ctx, 2, 1, 26, 2, '#67e8f9');
      rect(ctx, 2, 3, 26, 2, '#22d3ee');
      rect(ctx, 2, 5, 26, 2, 'rgba(6, 182, 212, 0.72)');
      rect(ctx, 2, 7, 26, 1, 'rgba(14, 116, 144, 0.45)');
      // Periodic holographic phase ticks (period 4)
      for (let gx = 4; gx < 26; gx += 4) {
        px(ctx, gx, 2, '#ffffff');
        px(ctx, gx + 1, 4, '#cffafe');
      }
      return true;
    }

    // =========================================================================
    // SCI-FI ORBITAL SPACE STATION EXPANSION (1115..1135)
    // =========================================================================

    // --- 4 Mergable Solid Blocks (1115..1118) ---
    case 1115: {
      // Aegis Deck Armor — Seamless brushed orbital steel armor plating with continuous weld grooves
      bevel30(ctx, 0, 0, 30, 30, '#475569', '#94a3b8', '#1e293b', out);
      rect(ctx, 1, 1, 28, 28, '#475569');
      // Subtle brushed steel horizontal tone shifts
      rect(ctx, 1, 1, 28, 3, '#64748b');
      rect(ctx, 1, 26, 28, 3, '#334155');
      // Continuous recessed cyan weld grooves running completely edge-to-edge
      rect(ctx, 1, 14, 28, 2, '#0c4a6e');
      rect(ctx, 1, 14, 28, 1, '#38bdf8');
      rect(ctx, 14, 1, 2, 28, '#0c4a6e');
      rect(ctx, 14, 1, 1, 28, '#38bdf8');
      // Sleek flush titanium junction cap at center
      rect(ctx, 12, 12, 6, 6, '#334155');
      rect(ctx, 13, 13, 4, 4, '#64748b');
      rect(ctx, 14, 14, 2, 2, '#67e8f9');
      // Flush corner rivets positioned away from 2px border strips
      for (const [rx, ry] of [[6, 6], [22, 6], [6, 22], [22, 22]] as const) {
        rect(ctx, rx, ry, 2, 2, '#1e293b');
        px(ctx, rx, ry, '#cbd5e1');
      }
      return true;
    }
    case 1116: {
      // Pulse Conduit Steel — Seamless armored bulkhead with continuous twin cyan plasma rails
      bevel30(ctx, 0, 0, 30, 30, '#1e293b', '#64748b', '#090d16', out);
      // Continuous upper and lower steel deck flanges (edge-to-edge, zero vertical end-caps!)
      rect(ctx, 1, 1, 28, 7, '#334155');
      rect(ctx, 1, 1, 28, 2, '#64748b');
      rect(ctx, 1, 7, 28, 1, '#0f172a');
      rect(ctx, 1, 22, 28, 7, '#334155');
      rect(ctx, 1, 22, 28, 1, '#64748b');
      rect(ctx, 1, 27, 28, 2, '#0f172a');
      // Recessed energy bay
      rect(ctx, 1, 8, 28, 14, '#020617');
      // Twin continuous cyan plasma rails running edge-to-edge
      rect(ctx, 1, 10, 28, 4, '#0284c7');
      rect(ctx, 1, 11, 28, 2, '#22d3ee');
      rect(ctx, 1, 11, 28, 1, '#e0f2fe');
      rect(ctx, 1, 16, 28, 4, '#0284c7');
      rect(ctx, 1, 17, 28, 2, '#22d3ee');
      // Vertical clamp ribs placed cleanly inside (away from 2px edge strips)
      for (const cx of [8, 20]) {
        rect(ctx, cx, 8, 2, 14, '#475569');
        rect(ctx, cx, 8, 1, 14, '#94a3b8');
        px(ctx, cx, 14, '#f59e0b');
      }
      return true;
    }
    case 1117: {
      // Amber Caution Plating — Seamless industrial orbital hull with periodic amber hazard bands
      bevel30(ctx, 0, 0, 30, 30, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 1, 1, 28, 28, '#475569');
      // Continuous top & bottom amber-black chevron hazard stripes (exact period 4 aligns across tile seams)
      for (let x = 1; x < 29; x++) {
        const stripeTop = ((x >> 1) & 1) === 0 ? '#f59e0b' : '#0f172a';
        const stripeBot = (((x + 2) >> 1) & 1) === 0 ? '#f59e0b' : '#0f172a';
        rect(ctx, x, 1, 1, 4, stripeTop);
        rect(ctx, x, 25, 1, 4, stripeBot);
        if (stripeTop === '#f59e0b') px(ctx, x, 1, '#fde68a');
        if (stripeBot === '#f59e0b') px(ctx, x, 25, '#fde68a');
      }
      // Continuous brushed steel center band (no side vertical seams!)
      rect(ctx, 1, 5, 28, 2, '#0f172a');
      rect(ctx, 1, 7, 28, 16, '#475569');
      rect(ctx, 1, 7, 28, 1, '#94a3b8');
      rect(ctx, 1, 11, 28, 1, '#334155');
      rect(ctx, 1, 18, 28, 1, '#334155');
      rect(ctx, 1, 23, 28, 2, '#0f172a');
      // Centered amber status slit + cyan telemetry dot
      rect(ctx, 10, 14, 8, 2, '#b45309');
      rect(ctx, 11, 14, 6, 1, '#fbbf24');
      rect(ctx, 20, 14, 2, 2, '#38bdf8');
      return true;
    }
    case 1118: {
      // Carbon Hull Lattice — Seamless reinforced carbon-steel diamond mesh & continuous cross-ribs
      bevel30(ctx, 0, 0, 30, 30, '#1e293b', '#475569', '#090d16', out);
      rect(ctx, 1, 1, 28, 28, '#0f172a');
      // Exact period-6 carbon diamond weave across full interior (divides 30 evenly -> seamless!)
      for (let y = 1; y < 29; y++) {
        for (let x = 1; x < 29; x++) {
          const d1 = (x + y) % 6;
          const d2 = (x - y + 30) % 6;
          if (d1 === 0 || d2 === 0) {
            px(ctx, x, y, '#334155');
          } else if (d1 === 1 || d2 === 1) {
            px(ctx, x, y, '#475569');
          }
        }
      }
      // Continuous structural steel cross-frame running edge-to-edge
      rect(ctx, 13, 1, 4, 28, '#334155');
      rect(ctx, 1, 13, 28, 4, '#334155');
      rect(ctx, 14, 1, 1, 28, '#64748b');
      rect(ctx, 1, 14, 28, 1, '#64748b');
      // Glowing cyan center node & amber micro-bolts
      drawDisc30(ctx, 15, 15, 2.5, '#0284c7', '#67e8f9', '#0c4a6e', out);
      px(ctx, 6, 6, '#f59e0b');
      px(ctx, 23, 6, '#f59e0b');
      px(ctx, 6, 23, '#f59e0b');
      px(ctx, 23, 23, '#f59e0b');
      return true;
    }

    // --- 2 Single-Chunk Solid Blocks (1119..1120) ---
    case 1119: {
      // Reactor Containment Cube — Standalone armored cyan energy core module with corner clamps
      bevel30(ctx, 0, 0, 30, 30, '#334155', '#94a3b8', '#0f172a', out);
      // Heavy corner armor bumpers
      for (const [bx, by] of [[1, 1], [21, 1], [1, 21], [21, 21]] as const) {
        bevel30(ctx, bx, by, 8, 8, '#64748b', '#e2e8f0', '#1e293b', out);
      }
      // Dark containment cavity
      bevel30(ctx, 6, 6, 18, 18, '#082f49', '#38bdf8', '#020617', out);
      // Inner cyan plasma core orb
      drawDisc30(ctx, 15, 15, 5.5, '#06b6d4', '#cffafe', '#0369a1', out);
      rect(ctx, 13, 13, 3, 3, '#ffffff');
      // Amber safety lock tabs on cardinal midpoints
      rect(ctx, 12, 2, 6, 3, '#f59e0b');
      rect(ctx, 12, 25, 6, 3, '#f59e0b');
      rect(ctx, 2, 12, 3, 6, '#f59e0b');
      rect(ctx, 25, 12, 3, 6, '#f59e0b');
      px(ctx, 13, 2, '#fef08a');
      px(ctx, 2, 13, '#fef08a');
      return true;
    }
    case 1120: {
      // Orbital Supply Crate — Standalone reinforced cargo container with amber latches & stencil
      bevel30(ctx, 0, 0, 30, 30, '#475569', '#94a3b8', '#1e293b', out);
      // Chamfered corner guards
      for (const [cx, cy] of [[1, 1], [23, 1], [1, 23], [23, 23]] as const) {
        bevel30(ctx, cx, cy, 6, 6, '#334155', '#cbd5e1', '#0f172a', out);
      }
      // Recessed cargo lid bay
      bevel30(ctx, 5, 5, 20, 20, '#3b4a5e', '#64748b', '#1e293b', out);
      // Horizontal reinforcement ribs
      rect(ctx, 6, 9, 18, 2, '#1e293b');
      rect(ctx, 6, 19, 18, 2, '#1e293b');
      // Amber cargo lock clasp & security seal
      bevel30(ctx, 11, 11, 8, 8, '#d97706', '#fde68a', '#78350f', out);
      rect(ctx, 14, 13, 2, 4, '#0f172a');
      // Cyan manifest telemetry strip
      rect(ctx, 7, 6, 6, 2, '#0284c7');
      rect(ctx, 8, 6, 4, 1, '#67e8f9');
      rect(ctx, 17, 22, 6, 1, '#f59e0b');
      return true;
    }

    // --- 5 Recessed Background Walls (1121..1125) ---
    case 1121: {
      // Orbital Ribbing Wall — Seamless horizontal ribbed station bulkhead backing
      bevel30(ctx, 0, 0, 30, 30, '#1e293b', '#475569', '#090d16', out);
      rect(ctx, 1, 1, 28, 28, '#0f172a');
      // Exact period-6 continuous horizontal steel ribs (no side end-caps!)
      for (let ry = 1; ry < 29; ry += 6) {
        const rh = Math.min(4, 29 - ry);
        rect(ctx, 1, ry, 28, rh, '#334155');
        rect(ctx, 1, ry, 28, 1, '#64748b');
        if (rh >= 4) rect(ctx, 1, ry + 3, 28, 1, '#1e293b');
      }
      // Continuous vertical tie spine & muted cyan status pin
      rect(ctx, 14, 1, 2, 28, '#0f172a');
      rect(ctx, 14, 14, 2, 2, '#38bdf8');
      return true;
    }
    case 1122: {
      // Cyan Circuit Backing — Seamless telemetry wall with edge-connecting cyan circuit traces
      bevel30(ctx, 0, 0, 30, 30, '#0f172a', '#334155', '#020617', out);
      rect(ctx, 1, 1, 28, 28, '#0a1628');
      // Continuous horizontal & vertical circuit trunks connecting seamlessly across tile borders
      rect(ctx, 1, 8, 28, 2, '#0369a1');
      rect(ctx, 1, 8, 28, 1, '#22d3ee');
      rect(ctx, 1, 20, 28, 2, '#0369a1');
      rect(ctx, 1, 20, 28, 1, '#22d3ee');
      rect(ctx, 14, 1, 2, 28, '#0369a1');
      rect(ctx, 14, 1, 1, 28, '#22d3ee');
      // Circuit solder nodes & quiet amber diagnostic chip
      for (const [nx, ny] of [[7, 8], [14, 8], [14, 20], [22, 20]] as const) {
        rect(ctx, nx, ny, 2, 2, '#e0f2fe');
      }
      rect(ctx, 19, 12, 5, 5, '#1e293b');
      rect(ctx, 20, 13, 3, 3, '#0f172a');
      rect(ctx, 21, 14, 1, 1, '#f59e0b');
      return true;
    }
    case 1123: {
      // Amber Bay Warning Wall — Seamless hangar bay wall with continuous mid-height amber caution stripe
      bevel30(ctx, 0, 0, 30, 30, '#1e293b', '#475569', '#090d16', out);
      rect(ctx, 1, 1, 28, 28, '#273449');
      // Continuous mid-height amber hangar stripe (exact period 4 aligns cleanly across tiles)
      rect(ctx, 1, 11, 28, 8, '#0f172a');
      for (let x = 1; x < 29; x++) {
        const c = ((x >> 1) & 1) === 0 ? '#d97706' : '#1e293b';
        rect(ctx, x, 12, 1, 6, c);
        if (c === '#d97706') px(ctx, x, 12, '#fbbf24');
      }
      // Subtle continuous vertical seam above & below
      rect(ctx, 14, 1, 2, 10, '#0f172a');
      rect(ctx, 14, 19, 2, 10, '#0f172a');
      px(ctx, 6, 5, '#64748b');
      px(ctx, 23, 5, '#64748b');
      px(ctx, 6, 24, '#64748b');
      px(ctx, 23, 24, '#64748b');
      return true;
    }
    case 1124: {
      // Reinforced Grate Wall — Seamless perforated steel ventilation backing
      bevel30(ctx, 0, 0, 30, 30, '#334155', '#64748b', '#0f172a', out);
      rect(ctx, 1, 1, 28, 28, '#090d16');
      // Continuous metallic ventilation louver bars (exact period 3 aligns across tiles)
      for (let y = 1; y < 29; y += 3) {
        rect(ctx, 1, y, 28, 2, '#334155');
        rect(ctx, 1, y, 28, 1, '#64748b');
      }
      // Continuous vertical steel cross-braces
      rect(ctx, 9, 1, 2, 28, '#475569');
      rect(ctx, 19, 1, 2, 28, '#475569');
      // Subtle cyan airflow core glow
      rect(ctx, 13, 12, 4, 6, '#0c4a6e');
      rect(ctx, 14, 14, 2, 2, '#38bdf8');
      return true;
    }
    case 1125: {
      // Cryo Coolant Conduit Wall — Seamless twin vertical cryo pipes along steel backing
      bevel30(ctx, 0, 0, 30, 30, '#1e293b', '#475569', '#090d16', out);
      rect(ctx, 1, 1, 28, 28, '#172334');
      // Twin continuous vertical cryo coolant pipes running full height
      for (const px0 of [7, 18]) {
        rect(ctx, px0, 1, 5, 28, '#0c4a6e');
        rect(ctx, px0 + 1, 1, 3, 28, '#0284c7');
        rect(ctx, px0 + 2, 1, 1, 28, '#e0f2fe');
        // Pipe collar clamps
        rect(ctx, px0 - 1, 8, 7, 3, '#475569');
        rect(ctx, px0 - 1, 19, 7, 3, '#475569');
        px(ctx, px0 + 2, 9, '#f59e0b');
        px(ctx, px0 + 2, 20, '#f59e0b');
      }
      return true;
    }

    // --- 5 Walkthrough Decorative Props (1126..1130) ---
    case 1126: {
      // Holo-Globe Projector — Steel pedestal projecting a glowing cyan orbital hologram
      // Pedestal base
      bevel30(ctx, 5, 22, 20, 7, '#475569', '#94a3b8', '#1e293b', out);
      bevel30(ctx, 8, 19, 14, 4, '#334155', '#cbd5e1', '#0f172a', out);
      rect(ctx, 10, 24, 10, 2, '#f59e0b');
      // Emitter lens & vertical holo cone
      rect(ctx, 11, 18, 8, 2, '#38bdf8');
      rect(ctx, 12, 15, 6, 3, 'rgba(34,211,238,0.45)');
      // Floating holographic orbital globe + ring
      drawDisc30(ctx, 15, 9, 5.5, '#0891b2', '#a5f3fc', '#0e7490', '#06b6d4');
      rect(ctx, 12, 7, 6, 1, '#ecfeff');
      rect(ctx, 11, 10, 8, 1, '#67e8f9');
      // Tilted orbital ring
      drawLine30(ctx, 6, 11, 24, 7, '#67e8f9', 1);
      px(ctx, 23, 7, '#ffffff');
      return true;
    }
    case 1127: {
      // Diagnostic Relay Console — Angled station terminal with glowing cyan telemetry screen
      // Floor base & support column
      bevel30(ctx, 5, 24, 20, 5, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 10, 16, 10, 9, '#475569', '#94a3b8', '#1e293b', out);
      // Angled keyboard deck
      bevel30(ctx, 4, 14, 22, 5, '#64748b', '#cbd5e1', '#1e293b', out);
      rect(ctx, 6, 16, 5, 1, '#38bdf8');
      rect(ctx, 13, 16, 5, 1, '#f59e0b');
      rect(ctx, 20, 16, 3, 1, '#38bdf8');
      // Monitor housing & glowing cyan telemetry display
      bevel30(ctx, 4, 3, 22, 12, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 6, 5, 18, 8, '#082f49');
      // Telemetry waveform bars
      rect(ctx, 8, 9, 2, 3, '#22d3ee');
      rect(ctx, 11, 7, 2, 5, '#38bdf8');
      rect(ctx, 14, 8, 2, 4, '#67e8f9');
      rect(ctx, 17, 6, 2, 6, '#22d3ee');
      rect(ctx, 20, 10, 2, 2, '#f59e0b');
      px(ctx, 8, 6, '#e0f2fe');
      return true;
    }
    case 1128: {
      // Stasis Specimen Pod — Vertical cryo glass chamber with steel endcaps & floating cyan orb
      // Bottom & top steel endcaps
      bevel30(ctx, 5, 23, 20, 6, '#475569', '#cbd5e1', '#1e293b', out);
      bevel30(ctx, 5, 1, 20, 6, '#475569', '#cbd5e1', '#1e293b', out);
      rect(ctx, 10, 25, 10, 2, '#f59e0b');
      rect(ctx, 10, 3, 10, 2, '#38bdf8');
      // Glass cylinder frame
      rect(ctx, 7, 7, 16, 16, '#0c4a6e');
      rect(ctx, 8, 7, 14, 16, '#0891b2');
      // Side steel struts
      rect(ctx, 6, 7, 2, 16, '#334155');
      rect(ctx, 22, 7, 2, 16, '#334155');
      // Floating stasis core & glass sheen
      drawDisc30(ctx, 15, 15, 3.5, '#67e8f9', '#ffffff', '#0284c7', '#0e7490');
      rect(ctx, 9, 8, 1, 14, '#e0f2fe');
      px(ctx, 19, 10, '#cffafe');
      px(ctx, 18, 18, '#cffafe');
      return true;
    }
    case 1129: {
      // Orbital Beacon Lamp — Sleek steel stanchion topped with glowing amber-cyan beacon housing
      // Weighted base & tapered post
      bevel30(ctx, 8, 25, 14, 4, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 12, 13, 6, 13, '#475569', '#cbd5e1', '#1e293b', out);
      rect(ctx, 14, 16, 2, 7, '#0f172a');
      // Lantern cage & glowing beacon core
      bevel30(ctx, 9, 3, 12, 11, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 11, 5, 8, 7, '#fbbf24');
      rect(ctx, 12, 6, 6, 5, '#fef08a');
      rect(ctx, 13, 7, 4, 3, '#ffffff');
      // Top cyan cap antenna & collar glow
      rect(ctx, 13, 1, 4, 2, '#38bdf8');
      rect(ctx, 10, 12, 10, 1, '#38bdf8');
      return true;
    }
    case 1130: {
      // Comm-Dish Antenna — Orbital telemetry dish mounted on a braced steel tripod
      // Base mount & tripod legs
      bevel30(ctx, 7, 25, 16, 4, '#334155', '#94a3b8', '#0f172a', out);
      drawLine30(ctx, 10, 25, 15, 15, '#64748b', 2);
      drawLine30(ctx, 20, 25, 15, 15, '#475569', 2);
      rect(ctx, 13, 15, 4, 10, '#475569');
      // Parabolic dish arc facing upper-right
      drawDisc30(ctx, 14, 11, 7, '#94a3b8', '#e2e8f0', '#334155', out);
      drawDisc30(ctx, 17, 9, 5.2, '#0f172a', '#1e293b', '#020617', '#475569');
      // Feed horn boom & glowing cyan/amber signal emitter
      drawLine30(ctx, 14, 11, 22, 5, '#cbd5e1', 1);
      rect(ctx, 21, 4, 3, 3, '#38bdf8');
      px(ctx, 22, 5, '#ffffff');
      // Signal arcs
      px(ctx, 25, 3, '#67e8f9');
      px(ctx, 26, 5, '#67e8f9');
      px(ctx, 24, 2, '#f59e0b');
      return true;
    }

    // --- 2 Horizontally Mergable Platforms (1131..1132) ---
    case 1131: {
      // Titanium Grate Decking — Seamless horizontally-merging steel catwalk deck with amber safety lip
      bevel30(ctx, 0, 0, 30, 8, '#475569', '#cbd5e1', '#1e293b', out);
      rect(ctx, 1, 1, 28, 1, '#cbd5e1');
      rect(ctx, 1, 2, 28, 4, '#475569');
      // Exact period-2 perforated grate slots so stamping 2-texel edge strips tiles seamlessly
      for (let gx = 3; gx < 28; gx += 2) {
        rect(ctx, gx, 2, 1, 3, '#0f172a');
        px(ctx, gx, 2, '#38bdf8');
      }
      // Continuous amber trim underside lip
      rect(ctx, 1, 6, 28, 1, '#f59e0b');
      // Under-deck support trusses positioned clear of 2-texel join edges
      rect(ctx, 6, 8, 3, 3, '#334155');
      rect(ctx, 21, 8, 3, 3, '#334155');
      rect(ctx, 7, 8, 1, 2, '#94a3b8');
      rect(ctx, 22, 8, 1, 2, '#94a3b8');
      return true;
    }
    case 1132: {
      // Mag-Rail Bridge — Seamless horizontally-merging steel bridge beam with continuous cyan mag-lev core
      bevel30(ctx, 0, 0, 30, 9, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 1, 1, 28, 2, '#475569');
      rect(ctx, 1, 1, 28, 1, '#94a3b8');
      // Continuous glowing cyan magnetic core channel (fuses seamlessly edge-to-edge)
      rect(ctx, 1, 3, 28, 3, '#0284c7');
      rect(ctx, 1, 4, 28, 1, '#67e8f9');
      rect(ctx, 1, 6, 28, 2, '#1e293b');
      // Mag-lev clamp emitters positioned cleanly inside (clear of 2-texel join edges)
      bevel30(ctx, 6, 8, 5, 4, '#475569', '#cbd5e1', '#1e293b', out);
      bevel30(ctx, 19, 8, 5, 4, '#475569', '#cbd5e1', '#1e293b', out);
      rect(ctx, 7, 11, 3, 2, '#22d3ee');
      rect(ctx, 20, 11, 3, 2, '#22d3ee');
      // Amber safety studs on top deck
      px(ctx, 8, 1, '#f59e0b');
      px(ctx, 21, 1, '#f59e0b');
      return true;
    }

    // --- 3 Wrench-Editable Sci-Fi Signs (1133..1135) ---
    case 1133: {
      // Holo-Text Display Sign — Steel floor emitter projecting a glowing cyan holo-message screen
      // Emitter base pedestal
      bevel30(ctx, 8, 23, 14, 6, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 10, 21, 10, 2, '#0284c7');
      rect(ctx, 11, 21, 8, 1, '#67e8f9');
      // Floating holographic text panel
      bevel30(ctx, 3, 4, 24, 15, '#0c4a6e', '#67e8f9', '#0369a1', '#22d3ee');
      rect(ctx, 5, 6, 20, 11, '#082f49');
      // Glowing cyan text glyph lines
      rect(ctx, 7, 8, 14, 2, '#67e8f9');
      rect(ctx, 7, 11, 16, 1, '#38bdf8');
      rect(ctx, 7, 14, 11, 1, '#38bdf8');
      // Amber status corner pip
      rect(ctx, 22, 8, 2, 2, '#f59e0b');
      // Projection beams
      drawLine30(ctx, 11, 21, 6, 19, '#22d3ee', 1);
      drawLine30(ctx, 19, 21, 24, 19, '#22d3ee', 1);
      return true;
    }
    case 1134: {
      // Orbital Hazard Sign — Steel stanchion holding an amber-and-charcoal warning placard
      // Support post & base
      bevel30(ctx, 9, 25, 12, 4, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 13, 18, 4, 8, '#475569', '#cbd5e1', '#1e293b', out);
      // Warning placard board with amber border
      bevel30(ctx, 3, 4, 24, 15, '#d97706', '#fde68a', '#92400e', out);
      rect(ctx, 5, 6, 20, 11, '#1e293b');
      // Hazard stripe top bar
      for (let x = 5; x < 25; x++) {
        px(ctx, x, 6, ((x >> 1) & 1) === 0 ? '#f59e0b' : '#0f172a');
        px(ctx, x, 7, ((x >> 1) & 1) === 0 ? '#f59e0b' : '#0f172a');
      }
      // Exclamation icon + caption lines
      rect(ctx, 8, 9, 2, 4, '#fbbf24');
      rect(ctx, 8, 14, 2, 2, '#fbbf24');
      rect(ctx, 12, 10, 11, 2, '#e2e8f0');
      rect(ctx, 12, 13, 8, 1, '#94a3b8');
      return true;
    }
    case 1135: {
      // Wayfinder Arrow Sign — Illuminated orbital directional board with cyan chevron & sector label
      // Mounting pole & flange
      bevel30(ctx, 9, 25, 12, 4, '#334155', '#94a3b8', '#0f172a', out);
      bevel30(ctx, 13, 18, 4, 8, '#475569', '#cbd5e1', '#1e293b', out);
      // Directional dark-steel display board
      bevel30(ctx, 2, 5, 26, 14, '#334155', '#94a3b8', '#0f172a', out);
      rect(ctx, 4, 7, 22, 10, '#090d16');
      // Glowing cyan directional arrow pointing right
      rect(ctx, 6, 11, 11, 2, '#22d3ee');
      drawLine30(ctx, 14, 8, 18, 12, '#67e8f9', 1);
      drawLine30(ctx, 14, 15, 18, 11, '#67e8f9', 1);
      rect(ctx, 17, 11, 2, 2, '#ffffff');
      // Amber sector number readout dots on right
      rect(ctx, 21, 9, 3, 2, '#f59e0b');
      rect(ctx, 21, 13, 3, 2, '#38bdf8');
      return true;
    }

    case 565: {
      // Display Block — Empty Crystalline Glass Showcase Cube with steel/obsidian corner frame
      bevel30(ctx, 1, 1, 28, 28, '#1e293b', '#64748b', '#0f172a', out);
      // Translucent crystal glass interior
      ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
      ctx.fillRect(3, 3, 24, 24);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(5, 5, 20, 20);
      // Inner showcase pedestal lip & top rim
      rect(ctx, 3, 25, 24, 2, '#475569');
      rect(ctx, 4, 25, 22, 1, '#94a3b8');
      rect(ctx, 3, 3, 24, 1, '#bae6fd');
      // Corner brass/alloy showcase rivets
      rect(ctx, 2, 2, 3, 3, '#94a3b8');
      rect(ctx, 25, 2, 3, 3, '#94a3b8');
      rect(ctx, 2, 25, 3, 3, '#94a3b8');
      rect(ctx, 25, 25, 3, 3, '#94a3b8');
      px(ctx, 3, 3, '#e0f2fe');
      px(ctx, 26, 3, '#e0f2fe');
      // Glass diagonal specular glint streaks
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      drawLine30(ctx, 5, 11, 11, 5, 'rgba(255, 255, 255, 0.55)', 1);
      drawLine30(ctx, 6, 15, 15, 6, 'rgba(224, 242, 254, 0.35)', 1);
      return true;
    }

    case 566: {
      // Guestbook — Walkthroughable framed cork/bulletin Message Board with pinned public notes
      bevel30(ctx, 2, 3, 26, 24, '#78350f', '#b45309', '#451a03', out);
      // Cork surface
      rect(ctx, 4, 5, 22, 20, '#92400e');
      rect(ctx, 5, 6, 20, 18, '#a16207');
      // Top header nameplate bar
      rect(ctx, 8, 2, 14, 4, '#1e293b');
      rect(ctx, 9, 3, 12, 2, '#fde68a');
      // Pinned visitor note cards (yellow, cyan, rose, emerald)
      rect(ctx, 6, 8, 8, 7, '#fef08a');
      rect(ctx, 7, 10, 5, 1, '#78350f');
      rect(ctx, 7, 12, 6, 1, '#92400e');
      px(ctx, 10, 8, '#ef4444'); // pin

      rect(ctx, 16, 7, 8, 7, '#bae6fd');
      rect(ctx, 17, 9, 6, 1, '#0369a1');
      rect(ctx, 17, 11, 4, 1, '#0c4a6e');
      px(ctx, 20, 7, '#22c55e'); // pin

      rect(ctx, 7, 17, 9, 6, '#fbcfe8');
      rect(ctx, 8, 19, 6, 1, '#9d174d');
      rect(ctx, 8, 21, 5, 1, '#be185d');
      px(ctx, 11, 17, '#38bdf8'); // pin

      rect(ctx, 18, 16, 6, 7, '#bbf7d0');
      rect(ctx, 19, 18, 4, 1, '#166534');
      px(ctx, 21, 16, '#f59e0b'); // pin
      return true;
    }

    case 567: {
      // WorldCore Fish Archive — Sculpted backgroundless-corner aqua specimen vault with brass & aether dome
      // Top crowned brass/slate canopy (tapered, leaving upper outer corners transparent)
      rect(ctx, 6, 1, 18, 2, out);
      rect(ctx, 7, 2, 16, 2, '#f59e0b');
      rect(ctx, 9, 2, 12, 1, '#fef08a');
      rect(ctx, 4, 3, 22, 3, out);
      rect(ctx, 5, 4, 20, 2, '#334155');
      rect(ctx, 7, 4, 16, 1, '#94a3b8');
      px(ctx, 14, 4, '#38bdf8');
      px(ctx, 15, 4, '#e0f2fe');

      // Outer glass tank columns (leaving 2px outer margins clean)
      rect(ctx, 2, 6, 26, 19, out);
      rect(ctx, 3, 7, 2, 17, '#475569');
      rect(ctx, 3, 7, 1, 17, '#94a3b8');
      rect(ctx, 25, 7, 2, 17, '#334155');
      rect(ctx, 26, 7, 1, 17, '#1e293b');
      // Brass side clamp brackets
      rect(ctx, 2, 10, 3, 2, '#f59e0b');
      rect(ctx, 2, 19, 3, 2, '#f59e0b');
      rect(ctx, 25, 10, 3, 2, '#d97706');
      rect(ctx, 25, 19, 3, 2, '#d97706');

      // Deep layered illuminated water basin inside crystal tank
      rect(ctx, 5, 7, 20, 17, '#032942');
      rect(ctx, 5, 7, 20, 4, '#0c4a6e');
      rect(ctx, 5, 7, 20, 2, '#0ea5e9');
      rect(ctx, 5, 11, 20, 6, '#075985');
      // Seabed coral pebbles & aquatic kelp fronds
      rect(ctx, 5, 22, 20, 2, '#1e3a5f');
      rect(ctx, 7, 21, 3, 2, '#0f766e');
      rect(ctx, 8, 19, 1, 3, '#10b981');
      rect(ctx, 20, 20, 2, 3, '#059669');
      rect(ctx, 21, 18, 1, 3, '#34d399');

      // Detailed multi-tone trophy fish specimen suspended in stasis light
      rect(ctx, 10, 12, 8, 5, '#f59e0b');
      rect(ctx, 11, 13, 6, 3, '#fde047');
      rect(ctx, 12, 11, 4, 1, '#fb923c'); // dorsal fin
      rect(ctx, 12, 17, 3, 1, '#ea580c'); // ventral fin
      rect(ctx, 8, 13, 2, 3, '#fb923c');  // snout
      rect(ctx, 18, 13, 2, 3, '#ea580c'); // tail stem
      rect(ctx, 20, 11, 2, 2, '#f59e0b'); // upper tail lobe
      rect(ctx, 20, 16, 2, 2, '#f59e0b'); // lower tail lobe
      px(ctx, 10, 14, '#090d16'); // dark eye
      px(ctx, 11, 13, '#ffffff'); // specular scale

      // Rising stasis micro-bubbles & crisp diagonal glass shine
      px(ctx, 7, 11, '#bae6fd');
      px(ctx, 9, 9, '#e0f2fe');
      px(ctx, 17, 9, '#7dd3fc');
      px(ctx, 22, 16, '#bae6fd');
      rect(ctx, 6, 8, 1, 12, 'rgba(224, 242, 254, 0.55)');
      rect(ctx, 7, 8, 1, 5, 'rgba(255, 255, 255, 0.45)');

      // Stepped grounded pedestal base with aether trim
      rect(ctx, 1, 25, 28, 5, out);
      rect(ctx, 2, 26, 26, 3, '#334155');
      rect(ctx, 2, 26, 26, 1, '#64748b');
      rect(ctx, 6, 27, 18, 1, '#38bdf8');
      rect(ctx, 11, 27, 8, 1, '#e0f2fe');
      return true;
    }

    case 571: {
      // Wearable Mannequin — Grey still idle Default Player statue on a stepped stone pedestal
      // 1. Stepped stone pedestal base (x = 3..26, y = 24..29)
      rect(ctx, 5, 24, 20, 3, out);
      rect(ctx, 6, 25, 18, 1, '#cbd5e1');
      rect(ctx, 6, 26, 18, 1, '#64748b');
      rect(ctx, 3, 26, 24, 4, out);
      rect(ctx, 4, 27, 22, 2, '#475569');
      rect(ctx, 5, 27, 20, 1, '#94a3b8');
      rect(ctx, 11, 28, 8, 1, '#cbd5e1');

      // 2. Compact legs & flat feet planted on the pedestal (y = 19..24)
      rect(ctx, 9, 19, 5, 6, out);
      rect(ctx, 10, 20, 3, 4, '#94a3b8');
      rect(ctx, 10, 22, 4, 2, '#cbd5e1');
      rect(ctx, 16, 19, 5, 6, out);
      rect(ctx, 17, 20, 3, 4, '#64748b');
      rect(ctx, 17, 22, 4, 2, '#94a3b8');

      // 3.Resting arms at sides (left arm x = 5..9, right arm x = 21..25, y = 11..20)
      rect(ctx, 5, 11, 4, 9, out);
      rect(ctx, 6, 12, 2, 7, '#cbd5e1');
      rect(ctx, 6, 12, 2, 2, '#e2e8f0');
      rect(ctx, 21, 11, 4, 9, out);
      rect(ctx, 22, 12, 2, 7, '#64748b');
      rect(ctx, 22, 12, 2, 2, '#94a3b8');

      // 4. Athletic contoured Default Player torso (x = 8..22, y = 10..20)
      rect(ctx, 8, 10, 14, 7, out);
      rect(ctx, 9, 11, 12, 5, '#94a3b8');
      rect(ctx, 9, 11, 6, 3, '#cbd5e1');
      rect(ctx, 10, 11, 3, 1, '#e2e8f0');
      rect(ctx, 15, 14, 1, 5, '#64748b');
      rect(ctx, 9, 16, 12, 4, out);
      rect(ctx, 10, 16, 10, 3, '#94a3b8');
      rect(ctx, 10, 18, 10, 1, '#64748b');

      // 5. Sculpted Default Player head with ear tab & neutral face eyes (x = 8..22, y = 1..11)
      rect(ctx, 9, 1, 12, 2, out);
      rect(ctx, 8, 2, 14, 8, out);
      rect(ctx, 9, 9, 12, 2, out);
      rect(ctx, 7, 5, 2, 3, out); // ear tab
      rect(ctx, 8, 6, 1, 1, '#cbd5e1');
      rect(ctx, 9, 2, 12, 8, '#94a3b8');
      rect(ctx, 10, 2, 10, 2, '#e2e8f0');
      rect(ctx, 9, 3, 5, 5, '#cbd5e1');
      rect(ctx, 18, 3, 3, 6, '#64748b');
      rect(ctx, 10, 9, 10, 1, '#64748b');
      // Sculpted brows, dual-tone stone eyes & neutral mouth
      rect(ctx, 10, 4, 3, 1, '#334155');
      rect(ctx, 16, 4, 3, 1, '#334155');
      rect(ctx, 10, 5, 3, 2, '#e2e8f0');
      rect(ctx, 11, 5, 2, 2, out);
      px(ctx, 11, 5, '#64748b');
      rect(ctx, 16, 5, 3, 2, '#e2e8f0');
      rect(ctx, 17, 5, 2, 2, out);
      px(ctx, 17, 5, '#64748b');
      rect(ctx, 13, 8, 3, 1, '#334155');
      return true;
    }

    case 581: {
      // Rapid-Bloom Fertilizer — Sealed emerald botanical nutrient pouch with sprout wing emblem
      rect(ctx, 6, 2, 18, 4, out);
      for (let cx = 7; cx < 23; cx += 2) {
        rect(ctx, cx, 3, 1, 2, '#a7f3d0');
        rect(ctx, cx + 1, 3, 1, 2, '#059669');
      }
      bevel30(ctx, 4, 5, 22, 23, '#065f46', '#34d399', '#022c22', out);
      bevel30(ctx, 6, 8, 18, 17, '#064e3b', '#10b981', '#022c22', out);
      // Framed bright emblem patch
      bevel30(ctx, 8, 10, 14, 13, '#ecfdf5', '#ffffff', '#a7f3d0', out);
      // Rising sprout & fast chevron lightning leaf inside patch
      rect(ctx, 14, 13, 2, 8, '#059669');
      rect(ctx, 10, 14, 4, 3, '#10b981');
      rect(ctx, 16, 12, 4, 3, '#34d399');
      px(ctx, 15, 11, '#38bdf8');
      px(ctx, 11, 21, '#22c55e');
      px(ctx, 18, 21, '#22c55e');
      return true;
    }

    case 582: {
      // Bountiful Harvest Fertilizer — Rich amber-gold mineral nutrient sack with triple-harvest crown emblem
      rect(ctx, 6, 2, 18, 4, out);
      for (let cx = 7; cx < 23; cx += 2) {
        rect(ctx, cx, 3, 1, 2, '#fef08a');
        rect(ctx, cx + 1, 3, 1, 2, '#d97706');
      }
      bevel30(ctx, 4, 5, 22, 23, '#b45309', '#fbbf24', '#78350f', out);
      bevel30(ctx, 6, 8, 18, 17, '#92400e', '#f59e0b', '#451a03', out);
      // Cream harvest crest patch
      bevel30(ctx, 8, 10, 14, 13, '#fffbeb', '#ffffff', '#fde68a', out);
      // Three plump golden harvest fruits / leaves
      drawDisc30(ctx, 11, 18, 2.3, '#f59e0b', '#fef08a', '#b45309', out);
      drawDisc30(ctx, 19, 18, 2.3, '#f59e0b', '#fef08a', '#b45309', out);
      drawDisc30(ctx, 15, 14, 2.5, '#10b981', '#a7f3d0', '#065f46', out);
      px(ctx, 15, 10, '#fef08a');
      return true;
    }

    case 3: {
      // BG_SKY — Cosmic Aether Starfield & Twilight Nebula Backdrop
      rect(ctx, 0, 0, 30, 30, '#071428');
      rect(ctx, 0, 0, 30, 10, '#0a1e3c');
      rect(ctx, 0, 10, 30, 10, '#0e2952');
      rect(ctx, 0, 20, 30, 10, '#133668');
      // Nebula cloud wisps
      rect(ctx, 3, 6, 10, 3, '#1e40af');
      rect(ctx, 6, 5, 6, 2, '#3b82f6');
      rect(ctx, 16, 15, 11, 3, '#1d4ed8');
      rect(ctx, 18, 14, 7, 2, '#38bdf8');
      // Twinkling starlight pixels
      px(ctx, 5, 3, '#e0f2fe');
      px(ctx, 23, 4, '#fde047');
      px(ctx, 22, 4, '#fef08a');
      px(ctx, 23, 3, '#fef08a');
      px(ctx, 24, 4, '#fef08a');
      px(ctx, 23, 5, '#fef08a');
      px(ctx, 12, 11, '#bae6fd');
      px(ctx, 26, 12, '#e0f2fe');
      px(ctx, 4, 19, '#7dd3fc');
      px(ctx, 14, 24, '#fef08a');
      px(ctx, 25, 25, '#bae6fd');
      return true;
    }

    default: {
      // Ornate Alteria Cosmic Aether Relic Core (for any dynamic or custom item ID)
      const ramp = deriveColorRamp(p);
      bevel30(ctx, 0, 0, 30, 30, ramp.base, ramp.highlight, ramp.shadow, ramp.outline);
      // Recessed inner runic frame
      bevel30(ctx, 3, 3, 24, 24, shadeHex(ramp.base, -0.22), ramp.shadow, ramp.highlight, ramp.outline);
      // Corner golden Aether clasps
      for (const [cx, cy] of [
        [2, 2],
        [25, 2],
        [2, 25],
        [25, 25],
      ]) {
        rect(ctx, cx, cy, 3, 3, '#f5b942');
        px(ctx, cx, cy, '#fef08a');
        px(ctx, cx + 2, cy + 2, '#92400e');
      }
      // Cardinal starlight conduits
      rect(ctx, 14, 5, 2, 20, '#38bdf8');
      rect(ctx, 5, 14, 20, 2, '#38bdf8');
      // Central multi-layered Aether Crystal Core
      drawDiamond30(ctx, 15, 15, 7, 7, a, '#ffffff', s, ramp.outline);
      drawDiamond30(ctx, 15, 15, 3, 3, '#e0f2fe', '#ffffff', '#38bdf8', '#0284c7');
      return true;
    }
  }
}

/**
 * Compatibility helper that draws the 30-bit item texture onto a 48x48 or arbitrary canvas context.
 */
export function drawCatalogItemRaw48(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def: ItemDef | undefined = CATALOG[itemId]
): boolean {
  if (itemId === 0 || isFarmableExcluded(itemId)) return false;
  return drawCatalogItemRaw30(ctx, itemId, def);
}

/**
 * Returns a cached native 30x30 (30-bit) HTMLCanvasElement for the given non-farmable itemId.
 */
export function getCatalogItemTexture30(
  itemId: number,
  def: ItemDef | undefined = CATALOG[itemId],
  variant = 0,
  seamless = false
): HTMLCanvasElement | null {
  if (itemId === 0 || isFarmableExcluded(itemId)) return null;
  const v = ((variant % 4) + 4) % 4;
  const cacheKey = itemId * 8 + v + (seamless ? 1_000_000 : 0);
  const cached = tex30Cache.get(cacheKey);
  if (cached) return cached;

  if (typeof document === 'undefined') return null;

  const c30 = document.createElement('canvas');
  c30.width = CATALOG_TEX30_SIZE;
  c30.height = CATALOG_TEX30_SIZE;
  const ctx30 = c30.getContext('2d')!;
  ctx30.imageSmoothingEnabled = false;

  if (!drawCatalogItemRaw30(ctx30, itemId, def, v, seamless)) return null;
  applyItem25DPolishToCanvas(ctx30, CATALOG_TEX30_SIZE, CATALOG_TEX30_SIZE, itemId, def, seamless);

  if (itemId === 410 || itemId === 411 || itemId === 412 || itemId === 413) {
    const imgAsset = getWingSpriteSheetImage(itemId);
    if (imgAsset && (!imgAsset.complete || imgAsset.naturalWidth === 0)) {
      imgAsset.addEventListener(
        'load',
        () => {
          tex30Cache.delete(cacheKey);
          notifyExternalSpriteReady([itemId]);
        },
        { once: true }
      );
      return c30;
    }
  }

  tex30Cache.set(cacheKey, c30);
  return c30;
}

/**
 * Renders the 30-bit (30x30) item texture onto a target canvas context (e.g. 60x60 tile or 48x48 icon)
 * using crisp nearest-neighbor scaling.
 */
export function drawCatalogItem30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def: ItemDef | undefined = CATALOG[itemId],
  targetWidth = 60,
  targetHeight = 60,
  variant = 0,
  seamless = false
): boolean {
  if (itemId === 0 || isFarmableExcluded(itemId)) return false;
  const tex30 = getCatalogItemTexture30(itemId, def, variant, seamless);
  if (!tex30) {
    // Headless Node test environment fallback
    return drawCatalogItemRaw30(ctx, itemId, def, variant, seamless);
  }
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tex30, 0, 0, CATALOG_TEX30_SIZE, CATALOG_TEX30_SIZE, 0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}
