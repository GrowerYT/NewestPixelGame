/**
 * World-Rendered 2.5D Exposed-Edge Overhang & Material Swatch Engine
 * -------------------------------------------------------------------
 * Projects crisp, pixel-stepped 2.5D depth overhangs strictly inside exposed
 * neighboring air/background cells so blocks read as sculpted architectural
 * slabs and terrain ledges with zero chunk-boundary clipping and zero per-frame
 * rendering overhead (baked into 16×16 terrain chunks).
 *
 * Design invariants:
 * - Unified top-left 45deg key light: sunlit top-cap lip, shaded right-side
 *   extrusion, deep underside thickness skirt, and 45deg corner miters.
 * - Hue-shifted selective outlines (`sel-out`) shared with `characterArtStyle.ts`.
 * - Swatches sample directly from each block's baked sprite and auto-invalidate
 *   when Texture Studio overrides change.
 * - Transparent glass, fluid sources, emissives, multi-tile generators, and
 *   non-full-width props never sprout square overhang skirts.
 * - Pure geometry & buffer samplers have zero DOM dependency for fast Node tests.
 */
import { pixelHash } from './artTheme.ts';
import { CATALOG } from './catalog.ts';
import { ITEM_IDS, type ItemDefinition } from './catalogIds.ts';
import {
  CHAR_OUTLINE_FALLBACK,
  hueShiftHex,
  mixHex,
  rgbToHex,
  selectOutlineColor,
} from './characterArtStyle.ts';
import { getBiomeVeilRgb, type DepthShadowRect } from './depthShadowPolish.ts';
import { isEnhancedGeneratorItem } from './generatorSprites.ts';
import { isEmissiveTile, type BiomeLightingTint } from './lighting/lightCatalog.ts';
import { registerTextureCacheInvalidator } from './textureOverrides.ts';

export type OverhangBlockStyle = 'none' | 'solid' | 'turf' | 'platform' | 'capsule';

export interface BlockOverhangSwatch {
  style: OverhangBlockStyle;
  topHighlight: string;
  topCap: string;
  sideFace: string;
  skirtFace: string;
  skirtDeep: string;
  outlineLit: string;
  outlineDark: string;
  turfBladeLight?: string;
  turfBladeMid?: string;
  turfBladeDark?: string;
}

export interface WorldOverhangNeighbors {
  aboveFg: number;
  belowFg: number;
  leftFg: number;
  rightFg: number;
  nwFg: number;
  neFg: number;
  swFg: number;
  seFg: number;
}

const NON_OVERHANG_IDS = new Set<number>([
  ITEM_IDS.AIR,
  ITEM_IDS.BG_SKY,
  ITEM_IDS.ENTRANCE_PORTAL,
  ITEM_IDS.WORLD_CORE,
  ITEM_IDS.LANDLORD_NPC,
  ITEM_IDS.GREENS_VENDOR_NPC,
  ITEM_IDS.RIFT_TERMINAL_NPC,
  ITEM_IDS.MANNEQUIN,
  ITEM_IDS.BOUNCE_PAD,
  ITEM_IDS.SEED_POT,
  ITEM_IDS.VENDING_MACHINE,
  ITEM_IDS.ATM_MACHINE,
  ITEM_IDS.SCENIC_MODULATOR,
  ITEM_IDS.DISPLAY_BLOCK,
  ITEM_IDS.STONE_FURNACE,
]);

function rgba(rgb: readonly [number, number, number], a: number): string {
  const clamped = Math.max(0, Math.min(1, a));
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamped.toFixed(3)})`;
}

export function resolveOverhangBlockStyle(
  itemId: number,
  def: ItemDefinition | undefined = CATALOG[itemId]
): OverhangBlockStyle {
  if (!itemId || itemId <= 0 || !def || NON_OVERHANG_IDS.has(itemId)) {
    return 'none';
  }
  if (isEnhancedGeneratorItem(itemId)) return 'none';
  if (def.category === 'fluid' || Boolean(def.fluidKind)) return 'none';

  // 32x32 cylindrical Fuel Cell Farmablocks get a centered pedestal skirt (no square ears)
  if (itemId >= 1200 && itemId <= 1224) {
    return 'capsule';
  }

  // Jump-through platforms project a crisp underside deck thickness lip
  if (def.collision === 'platform') {
    return 'platform';
  }

  // Skip transparent glass, emissive blocks, locks, and non-solid props
  if (def.transparent || def.collision !== 'solid') return 'none';
  if (def.category !== 'foreground' && def.category !== 'farmable') return 'none';
  if (isEmissiveTile(itemId)) return 'none';

  // Grass & mossy turf blocks get organic overhanging grass tufts above their top edge
  if (
    itemId === ITEM_IDS.GP_GRASS ||
    /\b(grass|turf|mossy)\b/i.test(def.name)
  ) {
    return 'turf';
  }

  return 'solid';
}

export function buildOverhangSwatchFromHex(
  topHex: string,
  sideHex: string,
  bottomHex: string,
  style: OverhangBlockStyle
): BlockOverhangSwatch {
  if (style === 'turf') {
    const grassTop = '#4ade80';
    return {
      style,
      topHighlight: '#bbf7d0',
      topCap: '#4ade80',
      sideFace: hueShiftHex(sideHex, -12, 0.06, -0.13),
      skirtFace: hueShiftHex(bottomHex, -16, 0.08, -0.19),
      skirtDeep: hueShiftHex(bottomHex, -22, 0.1, -0.29),
      outlineLit: selectOutlineColor(grassTop, true, CHAR_OUTLINE_FALLBACK),
      outlineDark: selectOutlineColor(bottomHex, false, CHAR_OUTLINE_FALLBACK),
      turfBladeLight: '#86efac',
      turfBladeMid: '#22c55e',
      turfBladeDark: '#15803d',
    };
  }

  return {
    style,
    topHighlight: hueShiftHex(topHex, 8, -0.05, 0.15),
    topCap: hueShiftHex(topHex, 4, -0.02, 0.06),
    sideFace: hueShiftHex(sideHex, -12, 0.06, -0.14),
    skirtFace: hueShiftHex(bottomHex, -16, 0.08, -0.2),
    skirtDeep: hueShiftHex(bottomHex, -22, 0.1, -0.31),
    outlineLit: selectOutlineColor(topHex, true, CHAR_OUTLINE_FALLBACK),
    outlineDark: selectOutlineColor(bottomHex, false, CHAR_OUTLINE_FALLBACK),
  };
}

function sampleRegionAverageHex(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  fallbackHex: string
): { hex: string; opaqueRatio: number } {
  const rx0 = Math.max(0, Math.min(width - 1, Math.floor(x0)));
  const ry0 = Math.max(0, Math.min(height - 1, Math.floor(y0)));
  const rx1 = Math.max(rx0 + 1, Math.min(width, Math.ceil(x1)));
  const ry1 = Math.max(ry0 + 1, Math.min(height, Math.ceil(y1)));

  let total = 0;
  let opaque = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let colorSamples = 0;

  for (let y = ry0; y < ry1; y++) {
    for (let x = rx0; x < rx1; x++) {
      total++;
      const off = (y * width + x) * 4;
      const a = data[off + 3];
      if (a < 24) continue;
      opaque++;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // Ignore dark ink outlines when sampling material interior color
      if (lum > 34) {
        rSum += r;
        gSum += g;
        bSum += b;
        colorSamples++;
      }
    }
  }

  const opaqueRatio = total > 0 ? opaque / total : 0;
  if (colorSamples === 0) {
    return { hex: fallbackHex, opaqueRatio };
  }
  return {
    hex: rgbToHex(rSum / colorSamples, gSum / colorSamples, bSum / colorSamples),
    opaqueRatio,
  };
}

/**
 * Pure RGBA buffer sampler that extracts authentic material-matched overhang colors
 * and verifies edge opacity coverage so shaped silhouettes never sprout square ears.
 */
export function extractOverhangSwatchFromBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  itemId: number,
  def: ItemDefinition | undefined = CATALOG[itemId]
): BlockOverhangSwatch | null {
  const style = resolveOverhangBlockStyle(itemId, def);
  if (style === 'none') return null;

  const fallback =
    def?.colorPrimary && /^#[0-9a-f]{3,6}$/i.test(def.colorPrimary)
      ? def.colorPrimary
      : '#64748b';
  if (width < 8 || height < 8 || data.length < width * height * 4) {
    return buildOverhangSwatchFromHex(fallback, fallback, fallback, style);
  }

  const pad = Math.max(2, Math.round(width * 0.08));
  const band = Math.max(3, Math.round(width * 0.14));

  const topSample = sampleRegionAverageHex(
    data,
    width,
    height,
    pad,
    pad,
    width - pad,
    pad + band,
    fallback
  );
  const sideSample = sampleRegionAverageHex(
    data,
    width,
    height,
    width - pad - band,
    pad,
    width - pad,
    height - pad,
    fallback
  );
  const bottomSample = sampleRegionAverageHex(
    data,
    width,
    height,
    pad,
    height - pad - band,
    width - pad,
    height - pad,
    fallback
  );

  // Guard: if a supposed solid block is actually a small non-full-tile shape, skip square overhangs
  if ((style === 'solid' || style === 'turf') && bottomSample.opaqueRatio < 0.72) {
    return null;
  }

  if (style === 'platform') {
    const platBase = topSample.opaqueRatio >= 0.4 ? topSample.hex : fallback;
    return buildOverhangSwatchFromHex(platBase, platBase, platBase, 'platform');
  }

  if (style === 'capsule') {
    // Sample central lower titanium base of the 32x32 cylindrical Fuel Cell
    const baseSample = sampleRegionAverageHex(
      data,
      width,
      height,
      Math.round(width * 0.24),
      Math.round(height * 0.78),
      Math.round(width * 0.76),
      Math.round(height * 0.94),
      '#263244'
    );
    return buildOverhangSwatchFromHex('#475569', baseSample.hex, baseSample.hex, 'capsule');
  }

  return buildOverhangSwatchFromHex(
    topSample.hex,
    sideSample.hex,
    bottomSample.hex,
    style
  );
}

// ============================================================================
// Swatch Cache (auto-invalidated on Texture Studio overrides & sprite reloads)
// ============================================================================

const swatchCache = new Map<number, BlockOverhangSwatch | null>();

export function invalidateBlockOverhangSwatches(itemIds?: number[]): void {
  if (!itemIds || itemIds.length === 0) {
    swatchCache.clear();
    return;
  }
  for (const id of itemIds) {
    swatchCache.delete(id);
  }
}

registerTextureCacheInvalidator(invalidateBlockOverhangSwatches);

export function getCachedBlockOverhangSwatch(
  itemId: number,
  getSourceSprite?: (id: number) => HTMLCanvasElement | null
): BlockOverhangSwatch | null {
  if (!itemId || itemId <= 0) return null;
  if (swatchCache.has(itemId)) {
    return swatchCache.get(itemId) ?? null;
  }

  const def = CATALOG[itemId];
  const style = resolveOverhangBlockStyle(itemId, def);
  if (style === 'none') {
    swatchCache.set(itemId, null);
    return null;
  }

  let swatch: BlockOverhangSwatch | null = null;
  if (getSourceSprite && typeof document !== 'undefined') {
    try {
      const sprite = getSourceSprite(itemId);
      if (sprite && sprite.width >= 8 && sprite.height >= 8) {
        const ctx = sprite.getContext('2d');
        if (ctx && typeof ctx.getImageData === 'function') {
          const img = ctx.getImageData(0, 0, sprite.width, sprite.height);
          swatch = extractOverhangSwatchFromBuffer(
            img.data,
            sprite.width,
            sprite.height,
            itemId,
            def
          );
        }
      }
    } catch {
      // Fallback to catalog base color below
    }
  }

  if (!swatch) {
    const baseHex =
      def?.colorPrimary && /^#[0-9a-f]{3,6}$/i.test(def.colorPrimary)
        ? def.colorPrimary
        : '#64748b';
    swatch = buildOverhangSwatchFromHex(baseHex, baseHex, baseHex, style);
  }

  swatchCache.set(itemId, swatch);
  return swatch;
}

// ============================================================================
// Chunk-Safe Exposed-Edge 2.5D Overhang Geometry
// ============================================================================

function isFullSolidOverhang(swatch: BlockOverhangSwatch | null): boolean {
  return swatch !== null && (swatch.style === 'solid' || swatch.style === 'turf');
}

/**
 * Computes pixel-stepped 2.5D overhang rects rendered strictly inside an exposed
 * non-opaque cell `[px, px + tileSize] × [py, py + tileSize]` from its immediate
 * 8 neighbors. Guarantees zero chunk-border overflow and deterministic visual polish.
 */
export function computeWorldOverhang25DRects(
  px: number,
  py: number,
  tileSize: number,
  tx: number,
  ty: number,
  neighbors: WorldOverhangNeighbors,
  tint: BiomeLightingTint,
  getSwatch: (itemId: number) => BlockOverhangSwatch | null,
  hasBgWall = false
): DepthShadowRect[] {
  const rects: DepthShadowRect[] = [];
  const u = Math.max(2, Math.round(tileSize / 30)); // 2px on 60px tiles = 1 native 30-bit texel
  const veilRgb = getBiomeVeilRgb(tint);

  const aboveSw = getSwatch(neighbors.aboveFg);
  const belowSw = getSwatch(neighbors.belowFg);
  const leftSw = getSwatch(neighbors.leftFg);
  const nwSw = getSwatch(neighbors.nwFg);
  const neSw = getSwatch(neighbors.neFg);
  const swSw = getSwatch(neighbors.swFg);
  const seSw = getSwatch(neighbors.seFg);

  const aboveSolid = isFullSolidOverhang(aboveSw);
  const leftSolid = isFullSolidOverhang(leftSw);
  const nwSolid = isFullSolidOverhang(nwSw);
  const neSolid = isFullSolidOverhang(neSw);
  const swSolid = isFullSolidOverhang(swSw);
  const seSolid = isFullSolidOverhang(seSw);

  // 1. Underside 2.5D thickness skirt from solid block ABOVE
  if (aboveSw && aboveSolid) {
    const skirtH = u * 3; // 6px on 60px tiles
    const insetL = !nwSolid && !leftSolid ? u : 0;
    const insetR = !neSolid ? u : 0;
    const skirtX = px + insetL;
    const skirtW = Math.max(u * 2, tileSize - insetL - insetR);

    // Subtle cast drop shadow beneath the 2.5D thickness lip
    rects.push({
      x: skirtX,
      y: py + skirtH,
      w: skirtW,
      h: u * 2,
      fillStyle: rgba(veilRgb, hasBgWall ? 0.3 : 0.16),
    });
    // Underside face + deeper bevel + hue-shifted selective bottom rim
    rects.push({ x: px, y: py, w: tileSize, h: u, fillStyle: aboveSw.skirtFace });
    rects.push({ x: skirtX, y: py + u, w: skirtW, h: u, fillStyle: aboveSw.skirtDeep });
    rects.push({ x: skirtX, y: py + u * 2, w: skirtW, h: u, fillStyle: aboveSw.outlineDark });
  } else if (aboveSw?.style === 'platform') {
    // Sleek 2.5D underside shadow ledge under jump-through platforms
    rects.push({
      x: px,
      y: py,
      w: tileSize,
      h: u,
      fillStyle: rgba(veilRgb, hasBgWall ? 0.34 : 0.2),
    });
    rects.push({
      x: px,
      y: py + u,
      w: tileSize,
      h: u,
      fillStyle: rgba(veilRgb, hasBgWall ? 0.16 : 0.09),
    });
  } else if (aboveSw?.style === 'capsule') {
    // Grounded cylindrical pedestal contact lip centered under 32x32 Fuel Cell
    const padX = Math.round(tileSize * 0.2);
    const capW = tileSize - padX * 2;
    rects.push({
      x: px + padX,
      y: py,
      w: capW,
      h: u,
      fillStyle: aboveSw.skirtDeep,
    });
    rects.push({
      x: px + padX + u,
      y: py + u,
      w: Math.max(u * 2, capW - u * 2),
      h: u,
      fillStyle: rgba(veilRgb, hasBgWall ? 0.34 : 0.18),
    });
  }

  // 2. Right-side 2.5D extruded thickness flank from solid block to the LEFT (top-left key light)
  if (leftSw && leftSolid) {
    const lipW = u * 2; // 4px on 60px tiles
    const topOff = !nwSolid && !aboveSolid ? u : 0;
    const botTrim = !swSolid && !isFullSolidOverhang(belowSw) ? u : 0;
    const lipY = py + topOff;
    const lipH = Math.max(u * 2, tileSize - topOff - botTrim);

    // Subtle vertical ambient cast shadow right of the extruded lip
    rects.push({
      x: px + lipW,
      y: lipY,
      w: u,
      h: lipH,
      fillStyle: rgba(veilRgb, hasBgWall ? 0.26 : 0.12),
    });
    // Shaded side thickness face + selective dark outer rim
    rects.push({ x: px, y: lipY, w: u, h: lipH, fillStyle: leftSw.sideFace });
    rects.push({ x: px + u, y: lipY, w: u, h: lipH, fillStyle: leftSw.outlineDark });
  }

  // 3. Bottom-right isometric corner miter cap when a solid block sits diagonally at NW
  if (nwSw && nwSolid && !aboveSolid && !leftSolid) {
    rects.push({ x: px, y: py, w: u * 2, h: u * 2, fillStyle: rgba(veilRgb, hasBgWall ? 0.24 : 0.12) });
    rects.push({ x: px, y: py, w: u, h: u, fillStyle: nwSw.skirtDeep });
    rects.push({ x: px + u, y: py, w: u, h: u, fillStyle: nwSw.outlineDark });
    rects.push({ x: px, y: py + u, w: u, h: u, fillStyle: nwSw.outlineDark });
  }

  // 4. Top-cap bevel shelf or organic overhanging grass tufts from solid block BELOW
  if (belowSw?.style === 'turf') {
    const cols = Math.max(4, Math.floor(tileSize / (u * 2)));
    const stepW = tileSize / cols;
    const bladeLight = belowSw.turfBladeLight ?? '#86efac';
    const bladeMid = belowSw.turfBladeMid ?? '#22c55e';
    const bladeDark = belowSw.turfBladeDark ?? '#15803d';

    for (let i = 0; i < cols; i++) {
      const hRoll = pixelHash(tx * 17 + i, ty * 13 + 7, 507);
      const bx = Math.round(px + i * stepW);
      const bw = Math.max(u, Math.round(px + (i + 1) * stepW) - bx);
      // Skip edge tufts slightly on exposed corners for organic silhouette
      if (i === 0 && !swSolid && hRoll < 0.5) continue;
      if (i === cols - 1 && !seSolid && hRoll < 0.5) continue;

      const bladeH = hRoll > 0.62 ? u * 2 : u;
      const topY = py + tileSize - bladeH;
      // Selective forest outline cap above tallest tufts
      if (bladeH >= u * 2 && topY - u >= py) {
        rects.push({ x: bx, y: topY - u, w: Math.max(u, bw - u), h: u, fillStyle: belowSw.outlineLit });
      }
      rects.push({
        x: bx,
        y: topY,
        w: bw,
        h: bladeH,
        fillStyle: hRoll > 0.66 ? bladeLight : hRoll > 0.28 ? bladeMid : bladeDark,
      });
      if (bladeH >= u * 2) {
        // Warm sunlit pixel glint on left tip of tall blade
        rects.push({ x: bx, y: topY, w: u, h: u, fillStyle: belowSw.topHighlight });
      }
    }
  } else if (belowSw?.style === 'solid') {
    // Crisp 2.5D sunlit top-cap shelf projecting slightly above exposed horizontal ledges
    const insetL = !swSolid && !leftSolid ? u : 0;
    const insetR = !seSolid ? u : 0;
    const capX = px + insetL;
    const capW = Math.max(u * 2, tileSize - insetL - insetR);
    const capY = py + tileSize - u * 2;

    // Hue-shifted selective lit top rim + bright sunlit chamfer face
    rects.push({ x: capX, y: capY, w: capW, h: u, fillStyle: belowSw.outlineLit });
    rects.push({ x: capX, y: capY + u, w: capW, h: u, fillStyle: belowSw.topCap });
    // Sunlit top-left specular catchlight along left portion of ledge
    const glintW = Math.max(u, Math.floor(capW * 0.42));
    rects.push({
      x: capX,
      y: capY + u,
      w: glintW,
      h: u,
      fillStyle: mixHex(belowSw.topCap, belowSw.topHighlight, 0.72),
    });
  }

  return rects;
}
