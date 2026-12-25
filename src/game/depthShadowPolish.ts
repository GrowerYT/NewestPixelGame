import type { BiomeLightingTint } from './lighting/lightCatalog.ts';

export interface SolidNeighborMask8 {
  n: boolean;
  ne: boolean;
  e: boolean;
  se: boolean;
  s: boolean;
  sw: boolean;
  w: boolean;
  nw: boolean;
}

export interface DepthShadowRect {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
}

function rgba(rgb: readonly [number, number, number], a: number): string {
  const clamped = Math.max(0, Math.min(1, a));
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamped.toFixed(3)})`;
}

/**
 * Computes a dark biome-tinted shadow base color from the biome's ambient RGB.
 * Keeping it dark and desaturated preserves tile readability while unifying world mood.
 */
export function getBiomeVeilRgb(tint: BiomeLightingTint): [number, number, number] {
  const [ar, ag, ab] = tint.ambientRgb;
  return [
    Math.max(4, Math.min(36, Math.round(ar * 0.28))),
    Math.max(6, Math.min(36, Math.round(ag * 0.28))),
    Math.max(10, Math.min(44, Math.round(ab * 0.30))),
  ];
}

/**
 * Auto-balances the background wall depth veil alpha based on whether
 * Dynamic 2D Lighting is active so caves never crush to black.
 */
export function getDepthVeilAlpha(dynamicLightingActive: boolean): number {
  return dynamicLightingActive ? 0.28 : 0.42;
}

/**
 * Computes pixel-stepped depth veil, angled top-left-sun cast drop shadows,
 * and 8-neighbor corner AO rects for recessed background walls.
 */
export function computeBackgroundDepthShadowRects(
  px: number,
  py: number,
  tileSize: number,
  neighbors: SolidNeighborMask8,
  tint: BiomeLightingTint,
  dynamicLightingActive: boolean
): DepthShadowRect[] {
  const rects: DepthShadowRect[] = [];
  const shadowRgb = getBiomeVeilRgb(tint);
  const veilAlpha = getDepthVeilAlpha(dynamicLightingActive);

  // 1. Biome-tinted recessed atmospheric depth veil
  rects.push({
    x: px,
    y: py,
    w: tileSize,
    h: tileSize,
    fillStyle: rgba(shadowRgb, veilAlpha),
  });

  // Scale shadow strength proportionally when dynamic lighting is active
  const sScale = dynamicLightingActive ? 0.92 : 1.0;

  // Pixel-stepped band widths proportional to tileSize (default 60px -> 5, 10, 15px)
  const unit = Math.max(3, Math.round(tileSize / 12));
  const step1 = unit;
  const step2 = unit * 2;
  const step3 = unit * 3;
  const cornerSz = unit * 2;

  // 2. Angled top-left sun: deeper 3-band cast shadow below overhangs (n)
  if (neighbors.n) {
    rects.push({
      x: px,
      y: py,
      w: tileSize,
      h: step1,
      fillStyle: rgba(shadowRgb, 0.58 * sScale),
    });
    rects.push({
      x: px,
      y: py + step1,
      w: tileSize,
      h: step1,
      fillStyle: rgba(shadowRgb, 0.36 * sScale),
    });
    rects.push({
      x: px,
      y: py + step2,
      w: tileSize,
      h: step1,
      fillStyle: rgba(shadowRgb, 0.18 * sScale),
    });
  }

  // 3. Deeper 3-band cast shadow to the right of left-side blocks (w) — sun from top-left
  if (neighbors.w) {
    rects.push({
      x: px,
      y: py,
      w: step1,
      h: tileSize,
      fillStyle: rgba(shadowRgb, 0.52 * sScale),
    });
    rects.push({
      x: px + step1,
      y: py,
      w: step1,
      h: tileSize,
      fillStyle: rgba(shadowRgb, 0.30 * sScale),
    });
    rects.push({
      x: px + step2,
      y: py,
      w: step1,
      h: tileSize,
      fillStyle: rgba(shadowRgb, 0.15 * sScale),
    });
  }

  // 4. Lighter contact shadow on the right edge (e) from adjacent solid wall
  if (neighbors.e) {
    rects.push({
      x: px + tileSize - step1,
      y: py,
      w: step1,
      h: tileSize,
      fillStyle: rgba(shadowRgb, 0.30 * sScale),
    });
    rects.push({
      x: px + tileSize - step2,
      y: py,
      w: step1,
      h: tileSize,
      fillStyle: rgba(shadowRgb, 0.14 * sScale),
    });
  }

  // 5. Subtle floor contact shadow along bottom (s)
  if (neighbors.s) {
    rects.push({
      x: px,
      y: py + tileSize - step1,
      w: tileSize,
      h: step1,
      fillStyle: rgba(shadowRgb, 0.24 * sScale),
    });
  }

  // 6. 8-neighbor diagonal / L-corner pixel-stepped ambient occlusion
  if (neighbors.nw && !neighbors.n && !neighbors.w) {
    rects.push({ x: px, y: py, w: cornerSz, h: cornerSz, fillStyle: rgba(shadowRgb, 0.28 * sScale) });
    rects.push({ x: px, y: py, w: step1, h: step1, fillStyle: rgba(shadowRgb, 0.36 * sScale) });
  }
  if (neighbors.ne && !neighbors.n && !neighbors.e) {
    rects.push({ x: px + tileSize - cornerSz, y: py, w: cornerSz, h: cornerSz, fillStyle: rgba(shadowRgb, 0.22 * sScale) });
    rects.push({ x: px + tileSize - step1, y: py, w: step1, h: step1, fillStyle: rgba(shadowRgb, 0.30 * sScale) });
  }
  if (neighbors.sw && !neighbors.s && !neighbors.w) {
    rects.push({ x: px, y: py + tileSize - cornerSz, w: cornerSz, h: cornerSz, fillStyle: rgba(shadowRgb, 0.22 * sScale) });
    rects.push({ x: px, y: py + tileSize - step1, w: step1, h: step1, fillStyle: rgba(shadowRgb, 0.30 * sScale) });
  }
  if (neighbors.se && !neighbors.s && !neighbors.e) {
    rects.push({ x: px + tileSize - cornerSz, y: py + tileSize - cornerSz, w: cornerSz, h: cornerSz, fillStyle: rgba(shadowRgb, 0.20 * sScale) });
    rects.push({ x: px + tileSize - step1, y: py + tileSize - step1, w: step1, h: step1, fillStyle: rgba(shadowRgb, 0.26 * sScale) });
  }

  // Extra crease darkening in inner L-corners (both cardinal neighbors solid)
  if (neighbors.n && neighbors.w) {
    rects.push({ x: px, y: py, w: step3, h: step3, fillStyle: rgba(shadowRgb, 0.24 * sScale) });
  }
  if (neighbors.n && neighbors.e) {
    rects.push({ x: px + tileSize - step2, y: py, w: step2, h: step2, fillStyle: rgba(shadowRgb, 0.20 * sScale) });
  }

  return rects;
}

/**
 * Computes crisp pixel-stepped foreground edge polish:
 * - Biome-tinted top rim highlight on exposed open-air edges
 * - Subtle underside darkening on ceilings/overhangs
 * - Subtle 8-neighbor inner-corner AO seams inside solid terrain
 */
export function computeForegroundDepthPolishRects(
  px: number,
  py: number,
  tileSize: number,
  neighbors: SolidNeighborMask8,
  tint: BiomeLightingTint
): DepthShadowRect[] {
  const rects: DepthShadowRect[] = [];
  const shadowRgb = getBiomeVeilRgb(tint);
  const rimRgb = tint.sunRgb;
  const edge = Math.max(3, Math.round(tileSize / 16)); // ~4px on 60px tiles
  const innerCorner = Math.max(4, Math.round(tileSize / 10)); // ~6px on 60px tiles

  // Exposed top rim highlight (biome-tinted sunlight)
  if (!neighbors.n) {
    rects.push({
      x: px,
      y: py,
      w: tileSize,
      h: edge,
      fillStyle: rgba(rimRgb, 0.28),
    });
  }

  // Exposed left rim catch-light (subtle top-left sun)
  if (!neighbors.w) {
    rects.push({
      x: px,
      y: py,
      w: Math.max(2, edge - 1),
      h: tileSize,
      fillStyle: rgba(rimRgb, 0.14),
    });
  }

  // Exposed bottom underside darkening (overhang shadow / 2.5D thickness cue)
  if (!neighbors.s) {
    rects.push({
      x: px,
      y: py + tileSize - edge - 2,
      w: tileSize,
      h: edge + 2,
      fillStyle: rgba(shadowRgb, 0.42),
    });
  }

  // Exposed right side shade (away from top-left sun)
  if (!neighbors.e) {
    rects.push({
      x: px + tileSize - edge,
      y: py,
      w: edge,
      h: tileSize,
      fillStyle: rgba(shadowRgb, 0.22),
    });
  }

  // Subtle inner-corner AO where solid tiles meet diagonally around an air gap
  if (neighbors.n && neighbors.w && !neighbors.nw) {
    rects.push({
      x: px,
      y: py,
      w: innerCorner,
      h: innerCorner,
      fillStyle: rgba(shadowRgb, 0.20),
    });
  }
  if (neighbors.n && neighbors.e && !neighbors.ne) {
    rects.push({
      x: px + tileSize - innerCorner,
      y: py,
      w: innerCorner,
      h: innerCorner,
      fillStyle: rgba(shadowRgb, 0.16),
    });
  }
  if (neighbors.s && neighbors.w && !neighbors.sw) {
    rects.push({
      x: px,
      y: py + tileSize - innerCorner,
      w: innerCorner,
      h: innerCorner,
      fillStyle: rgba(shadowRgb, 0.16),
    });
  }
  if (neighbors.s && neighbors.e && !neighbors.se) {
    rects.push({
      x: px + tileSize - innerCorner,
      y: py + tileSize - innerCorner,
      w: innerCorner,
      h: innerCorner,
      fillStyle: rgba(shadowRgb, 0.14),
    });
  }

  return rects;
}

export function drawDepthShadowRects(
  ctx: CanvasRenderingContext2D,
  rects: readonly DepthShadowRect[]
): void {
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    ctx.fillStyle = r.fillStyle;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
}
