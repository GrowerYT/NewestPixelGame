/**
 * Shared 2.5D Crisp Pixel-Art Surface, Hue-Shifted Bevel & Selective Outline Engine
 * ---------------------------------------------------------------------------------
 * Applies a deterministic, zero-blur, bake-time 2.5D texturing & selective-outline pass
 * directly on native 30x30 (standard catalog items) and 32x32 (Fuel Cell farmables) grids.
 *
 * Design invariants:
 * - Shares perceptual HSL hue-shifting and selective-outline (`sel-out`) conventions with
 *   `characterArtStyle.ts` so blocks, platforms, Fuel Cells, and characters live in one
 *   cohesive lighting world (top-left 45deg sunlit key light, bottom-right cool occlusion).
 * - Solid blocks gain a refined 2.5D top-left sunlit chamfer and a subtle 2px raised
 *   isometric lower-right thickness lip carved strictly inside 0..W-1.
 * - Block contours convert flat midnight-ink borders into hue-shifted selective outlines:
 *   warmer material-tinted rims on top-left lit faces, deeper cool-shifted ink on
 *   bottom-right shadow faces, and sculpted material-tinted internal seams.
 * - Recessed background walls stay subdued/inset so foreground blocks always read in front.
 * - Alpha channel is strictly preserved (zero bleed for masked cracks & hit-flash).
 * - Pure Uint8ClampedArray core has zero DOM dependency for fast Node unit testing.
 */
import { pixelHash } from './artTheme.ts';
import { getMaterialForItem, type SoundMaterial } from './audio.ts';
import { ITEM_IDS, type ItemDefinition } from './catalogIds.ts';
import {
  CHAR_OUTLINE_FALLBACK,
  hexToRgb,
  hslToRgb,
  hueShiftHex,
  mixHex,
  rgbToHex,
  rgbToHsl,
  selectOutlineColor,
} from './characterArtStyle.ts';
import { getTileJoinMode, isRecessedBackgroundWall } from './textureOverrides.ts';

export type Item25DProfileKind =
  | 'skip'
  | 'solid_block'
  | 'platform'
  | 'fuel_cell'
  | 'recessed_wall'
  | 'glass_fluid'
  | 'prop_25d'
  | 'gear_25d'
  | 'organic_25d';

export interface Item25DProfile {
  kind: Item25DProfileKind;
  material: SoundMaterial;
  /** Subtle 4-way seamless join softens left/right edge lips so tiled walls merge cleanly */
  seamlessJoin: boolean;
  /** Warm highlight mix strength on top-left sunlit cap / rim (0..0.4) */
  topHighlight: number;
  /** Cool occlusion mix strength on bottom-right extruded lip / underside (0..0.45) */
  bottomShade: number;
  /** Extruded isometric thickness lip depth in native pixels (0..3) */
  lipDepth: number;
  /** Deterministic micro-grain luminance modulation amplitude (0..0.08) */
  grainAmp: number;
  /** Whether to add a crisp diagonal specular glint across glossy/glass/metallic interiors */
  glossySheen: boolean;
  /** Whether dark ink borders adopt hue-shifted selective outlines matching character art */
  selectiveOutline: boolean;
}

// External HD sprite sheets (wings) keep their hand-painted high-bit sheets untouched
const EXTERNAL_HD_SKIP_IDS = new Set<number>([
  ITEM_IDS.WEAR_DRAGON_BONE_WINGS,
  ITEM_IDS.WEAR_ANGEL_WINGS,
  ITEM_IDS.WEAR_DEMONIC_WINGS,
  ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS,
]);

// Warm sunlight target (#fff9eb) and cool occlusion target (#141828)
const SUN_R = 255;
const SUN_G = 249;
const SUN_B = 235;
const SHADE_R = 20;
const SHADE_G = 24;
const SHADE_B = 40;

export function resolveItem25DProfile(
  itemId: number,
  def?: ItemDefinition
): Item25DProfile {
  if (
    itemId <= 0 ||
    itemId === ITEM_IDS.BG_SKY ||
    !def ||
    EXTERNAL_HD_SKIP_IDS.has(itemId)
  ) {
    return {
      kind: 'skip',
      material: 'stone',
      seamlessJoin: false,
      topHighlight: 0,
      bottomShade: 0,
      lipDepth: 0,
      grainAmp: 0,
      glossySheen: false,
      selectiveOutline: false,
    };
  }

  const material = getMaterialForItem(itemId);

  // 1. 32x32 Fuel Cell Farmablocks (1200..1224)
  if (itemId >= 1200 && itemId <= 1224) {
    return {
      kind: 'fuel_cell',
      material: 'metal',
      seamlessJoin: false,
      topHighlight: 0.22,
      bottomShade: 0.3,
      lipDepth: 2,
      grainAmp: 0.028,
      glossySheen: true,
      selectiveOutline: true,
    };
  }

  // 2. Recessed Background Walls (softer, inset, slightly desaturated so foreground pops ahead)
  if (def.category === 'background' || isRecessedBackgroundWall(itemId)) {
    return {
      kind: 'recessed_wall',
      material,
      seamlessJoin: getTileJoinMode(itemId, 'bg') === '4-way',
      topHighlight: 0.06,
      bottomShade: 0.16,
      lipDepth: 0,
      grainAmp: 0.036,
      glossySheen: material === 'glass',
      selectiveOutline: true,
    };
  }

  // 3. Fluids & Transparent Solid Glass Blocks
  if (
    def.category === 'fluid' ||
    Boolean(def.fluidKind) ||
    (def.transparent && def.collision === 'solid')
  ) {
    return {
      kind: 'glass_fluid',
      material: def.fluidKind ? 'fluid' : 'glass',
      seamlessJoin: getTileJoinMode(itemId, 'fg') === '4-way',
      topHighlight: 0.24,
      bottomShade: 0.17,
      lipDepth: 1,
      grainAmp: 0.018,
      glossySheen: true,
      selectiveOutline: !def.fluidKind,
    };
  }

  // 4. Platforms (crisp top deck cap + underside shelf thickness lip + selective contours)
  if (def.collision === 'platform') {
    return {
      kind: 'platform',
      material,
      seamlessJoin: getTileJoinMode(itemId, 'fg') === 'horizontal',
      topHighlight: 0.23,
      bottomShade: 0.32,
      lipDepth: 2,
      grainAmp: 0.036,
      glossySheen: material === 'metal',
      selectiveOutline: true,
    };
  }

  // 5. Solid Foreground Blocks & World Locks (signature beveled 2.5D + raised thickness lip + sel-out)
  if (
    (def.category === 'foreground' || def.category === 'lock') &&
    def.collision === 'solid' &&
    !def.transparent
  ) {
    const grainByMat: Record<SoundMaterial, number> = {
      stone: 0.05,
      dirt: 0.054,
      wood: 0.046,
      metal: 0.034,
      glass: 0.02,
      foliage: 0.048,
      fluid: 0.02,
    };
    return {
      kind: 'solid_block',
      material,
      seamlessJoin: getTileJoinMode(itemId, 'fg') === '4-way',
      topHighlight: material === 'metal' ? 0.25 : 0.22,
      bottomShade: 0.34,
      lipDepth: 2,
      grainAmp: grainByMat[material] ?? 0.044,
      glossySheen: material === 'metal',
      selectiveOutline: true,
    };
  }

  // 6. Tools, Rods, Swords & Wearables
  if (def.category === 'tool' || def.category === 'wearable') {
    return {
      kind: 'gear_25d',
      material,
      seamlessJoin: false,
      topHighlight: 0.23,
      bottomShade: 0.25,
      lipDepth: 1,
      grainAmp: 0.028,
      glossySheen: material === 'metal' || def.category === 'tool',
      selectiveOutline: false,
    };
  }

  // 7. Interactive Placeables & Walkthrough Props
  if (def.category === 'interactive' || def.placeable) {
    return {
      kind: 'prop_25d',
      material,
      seamlessJoin: false,
      topHighlight: 0.2,
      bottomShade: 0.26,
      lipDepth: 2,
      grainAmp: 0.034,
      glossySheen: material === 'metal' || material === 'glass',
      selectiveOutline: false,
    };
  }

  // 8. Organic & Collectible Items (seeds, harvested crops, fish, baits, consumables, materials)
  return {
    kind: 'organic_25d',
    material,
    seamlessJoin: false,
    topHighlight: 0.18,
    bottomShade: 0.23,
    lipDepth: 1,
    grainAmp: 0.03,
    glossySheen: false,
    selectiveOutline: false,
  };
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

function computeLuminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Perceptual hue-shifted 2.5D shading tint.
 * Warm materials shift toward golden sunlight on highlights and rich plum/indigo in shadow;
 * cool metallic/crystalline materials shift toward crisp sky speculars and deep sapphire shade.
 */
function applyPerceptual25DTintInPlace(
  data: Uint8ClampedArray,
  offset: number,
  amount: number,
  material: SoundMaterial
): void {
  if (amount === 0) return;
  const r = data[offset];
  const g = data[offset + 1];
  const b = data[offset + 2];

  const hsl = rgbToHsl(r, g, b);
  const isCoolMaterial = material === 'metal' || material === 'glass' || material === 'fluid';

  if (amount > 0) {
    const t = amount > 0.65 ? 0.65 : amount;
    // Hue shift direction: warm materials lift toward sunlit gold (+hue for reds/browns, -hue for greens),
    // cool metals/glass crisp slightly toward sky-cyan (-hue)
    let hueDelta = 0;
    if (hsl.s > 0.06) {
      if (isCoolMaterial) {
        hueDelta = -10 * t;
      } else if (hsl.h >= 60 && hsl.h <= 170) {
        // Greens / foliage warm toward yellow-lime in sunlight
        hueDelta = -14 * t;
      } else {
        // Earth, wood, terracotta, gold warm toward sunlit amber/cream
        hueDelta = 12 * t;
      }
    }
    const lifted = hslToRgb(
      hsl.h + hueDelta,
      Math.max(0, hsl.s - 0.06 * t),
      Math.min(0.96, hsl.l + t * 0.44)
    );
    // Subtle sunlit warmth mix keeps neutral grays cohesive with warm-pixel world lighting
    const sunMix = t * 0.34;
    data[offset] = clampByte(lifted.r + (SUN_R - lifted.r) * sunMix);
    data[offset + 1] = clampByte(lifted.g + (SUN_G - lifted.g) * sunMix);
    data[offset + 2] = clampByte(lifted.b + (SUN_B - lifted.b) * sunMix);
  } else {
    const t = -amount > 0.65 ? 0.65 : -amount;
    let hueDelta = 0;
    if (hsl.s > 0.06) {
      if (isCoolMaterial) {
        hueDelta = 18 * t;
      } else if (hsl.h >= 70 && hsl.h <= 185) {
        // Greens shift cooler toward deep forest-teal
        hueDelta = 22 * t;
      } else {
        // Wood, brick, dirt, gold shift toward rich plum/mahogany
        hueDelta = -18 * t;
      }
    }
    const shaded = hslToRgb(
      hsl.h + hueDelta,
      Math.min(1, hsl.s + (hsl.s > 0.05 ? 0.09 * t : 0)),
      Math.max(0.04, hsl.l - t * 0.4)
    );
    const coolMix = t * 0.36;
    data[offset] = clampByte(shaded.r + (SHADE_R - shaded.r) * coolMix);
    data[offset + 1] = clampByte(shaded.g + (SHADE_G - shaded.g) * coolMix);
    data[offset + 2] = clampByte(shaded.b + (SHADE_B - shaded.b) * coolMix);
  }
}

/**
 * Computes a hue-shifted selective outline RGB matching `characterArtStyle.ts` conventions
 * for a dark block border or internal seam adjacent to a material fill pixel.
 */
export function computeSelectiveBlockOutlineRgb(
  neighborR: number,
  neighborG: number,
  neighborB: number,
  orientation: 'lit' | 'shadow' | 'seam'
): [number, number, number] {
  const nHsl = rgbToHsl(neighborR, neighborG, neighborB);
  const neighborHex = rgbToHex(neighborR, neighborG, neighborB);

  // For near-achromatic neutral fills, keep a crisp cool-slate contour without washing out
  if (nHsl.s < 0.05) {
    if (orientation === 'lit') return [28, 34, 46];
    if (orientation === 'seam') return [24, 30, 42];
    return [16, 20, 30];
  }

  let outHex: string;
  if (orientation === 'lit') {
    outHex = selectOutlineColor(neighborHex, true, CHAR_OUTLINE_FALLBACK);
  } else if (orientation === 'shadow') {
    outHex = selectOutlineColor(neighborHex, false, CHAR_OUTLINE_FALLBACK);
  } else {
    outHex = mixHex(hueShiftHex(neighborHex, -16, 0.08, -0.36), CHAR_OUTLINE_FALLBACK, 0.26);
  }

  const rgb = hexToRgb(outHex);
  if (!rgb) return [21, 27, 38];

  // Clamp maximum outline luminance so contours always stay dark and crisp on bright skies
  const maxLum = orientation === 'lit' ? 62 : orientation === 'seam' ? 52 : 34;
  const lum = computeLuminance(rgb.r, rgb.g, rgb.b);
  if (lum > maxLum && lum > 1) {
    const scale = maxLum / lum;
    return [clampByte(rgb.r * scale), clampByte(rgb.g * scale), clampByte(rgb.b * scale)];
  }
  return [clampByte(rgb.r), clampByte(rgb.g), clampByte(rgb.b)];
}

function computeMaterialMicroGrain(
  x: number,
  y: number,
  itemId: number,
  material: SoundMaterial,
  amp: number
): number {
  if (amp <= 0) return 0;
  if (material === 'wood') {
    // Subtle horizontal wood-fiber bands with tiny per-pixel variation
    const rowWave = (pixelHash(x >> 2, y, itemId + 17) - 0.5) * 1.45;
    const fine = (pixelHash(x, y, itemId + 53) - 0.5) * 0.6;
    return (rowWave + fine) * amp;
  }
  if (material === 'metal') {
    // Crisp 45deg brushed metallic sheen modulation
    const diag = (pixelHash((x + y) >> 1, (x - y) >> 2, itemId + 31) - 0.5) * 1.35;
    return diag * amp;
  }
  if (material === 'foliage') {
    // Soft clustered botanical dapple
    const cluster = (pixelHash(x >> 1, y >> 1, itemId + 71) - 0.5) * 1.25;
    const speck = (pixelHash(x, y, itemId + 97) - 0.5) * 0.6;
    return (cluster + speck) * amp;
  }
  // Stone / dirt / organic mineral speckle
  return (pixelHash(x, y, itemId + 11) - 0.5) * 1.8 * amp;
}

/**
 * Pure pixel-buffer 2.5D texturing & selective-outline pass.
 * Mutates `data` (RGBA Uint8ClampedArray of length `width * height * 4`) in place while
 * strictly preserving every pixel's alpha value.
 */
export function applyItem25DTextureBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  itemId: number,
  def?: ItemDefinition,
  seamlessMode = false
): boolean {
  if (width <= 2 || height <= 2 || data.length < width * height * 4) return false;
  const profile = resolveItem25DProfile(itemId, def);
  if (profile.kind === 'skip') return false;

  const pixelCount = width * height;
  // Snapshot original RGBA & opacity mask so neighbor sampling & silhouette checks stay deterministic
  const orig = new Uint8ClampedArray(data);
  const opaque = new Uint8Array(pixelCount);
  let opaqueCount = 0;
  for (let i = 0; i < pixelCount; i++) {
    if (orig[i * 4 + 3] >= 24) {
      opaque[i] = 1;
      opaqueCount++;
    }
  }
  if (opaqueCount === 0) return false;

  const coverage = opaqueCount / pixelCount;
  const isFullTile = coverage >= 0.82;
  const maxX = width - 1;
  const maxY = height - 1;

  const isOpaqueAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return opaque[y * width + x] === 1;
  };

  const sampleFillNeighbor = (x: number, y: number): [number, number, number] | null => {
    // Inward priority: south, east, north, west, then diagonals (handles tile corners cleanly)
    const dirs: ReadonlyArray<readonly [number, number]> = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    for (let i = 0; i < dirs.length; i++) {
      const nx = x + dirs[i][0];
      const ny = y + dirs[i][1];
      if (!isOpaqueAt(nx, ny)) continue;
      const nOff = (ny * width + nx) * 4;
      const nr = orig[nOff];
      const ng = orig[nOff + 1];
      const nb = orig[nOff + 2];
      if (computeLuminance(nr, ng, nb) > 38) {
        return [nr, ng, nb];
      }
    }
    return null;
  };

  // Detect whether full-tile block has an explicit 1px dark outer ink border on top/bottom
  const hasTopInkBorder =
    isFullTile &&
    computeLuminance(orig[(0 * width + Math.floor(width / 2)) * 4], orig[(0 * width + Math.floor(width / 2)) * 4 + 1], orig[(0 * width + Math.floor(width / 2)) * 4 + 2]) <= 36;
  const hasBottomInkBorder =
    isFullTile &&
    computeLuminance(orig[(maxY * width + Math.floor(width / 2)) * 4], orig[(maxY * width + Math.floor(width / 2)) * 4 + 1], orig[(maxY * width + Math.floor(width / 2)) * 4 + 2]) <= 36;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (opaque[idx] === 0) continue;

      const off = idx * 4;
      const r = orig[off];
      const g = orig[off + 1];
      const b = orig[off + 2];
      const lum = computeLuminance(r, g, b);

      const isInkOutline = lum <= 34;
      const isBrightCore = lum >= 240;

      // Seamless interior mode skips ALL per-tile outlines, chamfers, bevels, and thickness lips
      // so merged neighboring tiles form one unbroken continuous surface with zero faint grid lines.
      if (seamlessMode) {
        if (!isInkOutline && !isBrightCore && profile.grainAmp > 0) {
          const grainDelta = computeMaterialMicroGrain(x, y, itemId, profile.material, profile.grainAmp * 0.65);
          if (grainDelta !== 0) {
            applyPerceptual25DTintInPlace(data, off, grainDelta, profile.material);
          }
        }
        continue;
      }

      // 1. Hue-shifted Selective Outlines (`sel-out`) for block contours & internal masonry seams
      if (isInkOutline && profile.selectiveOutline) {
        const nb = sampleFillNeighbor(x, y);
        if (nb) {
          const openTop = y === 0 || !isOpaqueAt(x, y - 1);
          const openLeft = x === 0 || !isOpaqueAt(x - 1, y);
          const openBottom = y === maxY || !isOpaqueAt(x, y + 1);
          const openRight = x === maxX || !isOpaqueAt(x + 1, y);
          const isOuter = openTop || openLeft || openBottom || openRight;

          let orientation: 'lit' | 'shadow' | 'seam';
          if (!isOuter) {
            orientation = 'seam';
          } else if (openBottom || openRight) {
            orientation = 'shadow';
          } else {
            orientation = 'lit';
          }

          // For neutral/achromatic fills on sunlit outer borders, keep outline dark (<= orig lum)
          const nbHsl = rgbToHsl(nb[0], nb[1], nb[2]);
          if (nbHsl.s >= 0.06 || orientation === 'shadow') {
            const [sr, sg, sb] = computeSelectiveBlockOutlineRgb(nb[0], nb[1], nb[2], orientation);
            data[off] = sr;
            data[off + 1] = sg;
            data[off + 2] = sb;
          } else if (orientation === 'seam') {
            // Subtle cool slate tint on internal seams
            applyPerceptual25DTintInPlace(data, off, -0.05, profile.material);
          }
          continue;
        }
      }

      let delta = 0;

      if (profile.kind === 'solid_block' || profile.kind === 'fuel_cell') {
        if (isFullTile) {
          const sideScale = profile.seamlessJoin ? 0.58 : 1.0;
          const topCapY = hasTopInkBorder ? 1 : 0;
          const bottomLipOuterY = hasBottomInkBorder ? maxY - 1 : maxY;
          const bottomLipInnerY = bottomLipOuterY - 1;
          const rightLipOuterX = hasBottomInkBorder ? maxX - 1 : maxX;
          const rightLipInnerX = rightLipOuterX - 1;
          const leftCapX = hasTopInkBorder ? 1 : 0;

          // --- Top-Left Sunlit 2.5D Chamfer Cap ---
          if (y === topCapY && x <= rightLipInnerX) {
            delta += profile.topHighlight * (x <= leftCapX + 2 ? 1.28 : 1.02);
          } else if (y === topCapY + 1 && x >= leftCapX + 1 && x <= rightLipInnerX) {
            // Crisp secondary chamfer shelf
            delta += profile.topHighlight * 0.44;
          }

          if (x === leftCapX && y >= topCapY + 1 && y <= bottomLipInnerY) {
            delta += profile.topHighlight * 0.72 * sideScale;
          } else if (x === leftCapX + 1 && y >= topCapY + 2 && y <= bottomLipInnerY - 1 && !profile.seamlessJoin) {
            delta += profile.topHighlight * 0.24;
          }

          // --- Raised Isometric Lower-Right Thickness Lip ---
          const lip = profile.lipDepth;
          const isBottomLipOuter = y === bottomLipOuterY && x >= leftCapX;
          const isBottomLipInner = lip >= 2 && y === bottomLipInnerY && x >= leftCapX + 1;
          const isLipCrease = y === bottomLipOuterY - lip && x >= leftCapX + 1 && x <= rightLipOuterX - lip;

          const isRightLipOuter = x === rightLipOuterX && y >= topCapY + 1;
          const isRightLipInner = lip >= 2 && x === rightLipInnerX && y >= topCapY + 2 && y <= bottomLipOuterY;

          if (isBottomLipOuter) {
            delta -= profile.bottomShade * (x >= rightLipInnerX ? 1.16 : 0.96);
          } else if (isBottomLipInner) {
            delta -= profile.bottomShade * (x >= rightLipInnerX ? 0.92 : 0.62);
          } else if (isRightLipOuter) {
            delta -= profile.bottomShade * 0.84 * sideScale;
          } else if (isRightLipInner) {
            delta -= profile.bottomShade * 0.44 * sideScale;
          } else if (isLipCrease) {
            // Crisp hairline catch-edge along top fold of the raised bottom thickness lip
            delta += profile.topHighlight * 0.26;
          }

          // Also ensure outermost border pixels on borderless tiles receive full bevel
          if (hasTopInkBorder && y === 0 && !isInkOutline) {
            delta += profile.topHighlight * 0.9;
          }
          if (hasBottomInkBorder && y === maxY && !isInkOutline) {
            delta -= profile.bottomShade * 0.95;
          }

          // Subtle diagonal metallic / stasis-glass specular glint across interior
          if (
            profile.glossySheen &&
            x >= 4 &&
            x <= maxX - 5 &&
            y >= 4 &&
            y <= maxY - 5 &&
            !isInkOutline
          ) {
            const diagSum = x + y;
            if (diagSum === Math.floor(width * 0.5) || diagSum === Math.floor(width * 0.5) + 1) {
              delta += 0.11;
            }
          }
        } else {
          // Non-full solid block / cylindrical Fuel Cell silhouette: silhouette-aware bevel + 2px base lip
          const openTop = !isOpaqueAt(x, y - 1);
          const openLeft = !isOpaqueAt(x - 1, y);
          const openBottom = !isOpaqueAt(x, y + 1);
          const openRight = !isOpaqueAt(x + 1, y);
          const nearTop = !openTop && !isOpaqueAt(x, y - 2);
          const openBottom2 = !openBottom && !isOpaqueAt(x, y + 2);
          const nearRight = !openRight && !isOpaqueAt(x + 2, y);

          if (openTop) delta += profile.topHighlight;
          else if (nearTop && !openBottom) delta += profile.topHighlight * 0.4;

          if (openLeft && !openBottom) delta += profile.topHighlight * 0.68;

          if (openBottom) delta -= profile.bottomShade;
          else if (openBottom2) delta -= profile.bottomShade * 0.58;

          if (openRight && !openTop) delta -= profile.bottomShade * 0.74;
          else if (nearRight && !openTop && !openLeft) delta -= profile.bottomShade * 0.34;
        }
      } else if (profile.kind === 'recessed_wall') {
        // Recessed inset shadow at top & left inner border so background clearly sits behind solids
        const sideScale = profile.seamlessJoin ? 0.58 : 1.0;
        if (y === 0) {
          delta -= profile.bottomShade * 0.95;
        } else if (y === 1) {
          delta -= profile.bottomShade * 0.58;
        } else if (y === 2) {
          delta -= profile.bottomShade * 0.24;
        }
        if (x === 0 && y > 0) {
          delta -= profile.bottomShade * 0.75 * sideScale;
        } else if (x === 1 && y > 1) {
          delta -= profile.bottomShade * 0.32 * sideScale;
        }
        // Subtle reflected bounce along lower-right inside recess
        if ((y === maxY || x === maxX) && y > 1 && x > 1) {
          delta += profile.topHighlight * 0.65;
        }
      } else if (profile.kind === 'glass_fluid') {
        // Crisp specular rim + double diagonal glossy reflection streak; zero opaque lip
        if (y === 0 && x < maxX) {
          delta += profile.topHighlight * 0.88;
        } else if (y === 1 && x >= 1 && x < maxX - 1) {
          delta += profile.topHighlight * 0.36;
        } else if (x === 0 && y < maxY) {
          delta += profile.topHighlight * 0.55;
        } else if (y === maxY || x === maxX) {
          delta -= profile.bottomShade * 0.75;
        }
        const diag = x + y;
        if (
          x >= 3 &&
          y >= 3 &&
          x <= maxX - 4 &&
          y <= maxY - 4 &&
          (diag === 11 || diag === 12 || diag === 21)
        ) {
          delta += 0.15;
        }
      } else if (profile.kind === 'platform') {
        const openTop = !isOpaqueAt(x, y - 1);
        const nearTop = !openTop && !isOpaqueAt(x, y - 2);
        const openBottom = !isOpaqueAt(x, y + 1);
        const openBottom2 = !openBottom && !isOpaqueAt(x, y + 2);
        const openLeft = !isOpaqueAt(x - 1, y);
        const openRight = !isOpaqueAt(x + 1, y);

        if (openTop) {
          delta += profile.topHighlight * 1.05;
        } else if (nearTop) {
          delta += profile.topHighlight * 0.44;
        }
        if (openBottom) {
          delta -= profile.bottomShade;
        } else if (openBottom2) {
          delta -= profile.bottomShade * 0.62;
        }
        if (openLeft && !profile.seamlessJoin) delta += profile.topHighlight * 0.45;
        if (openRight && !profile.seamlessJoin) delta -= profile.bottomShade * 0.52;
      } else {
        // Silhouette-aware 2.5D shading for props, tools, wearables, crops, fish, baits, consumables
        const openTop = !isOpaqueAt(x, y - 1);
        const openLeft = !isOpaqueAt(x - 1, y);
        const openBottom = !isOpaqueAt(x, y + 1);
        const openRight = !isOpaqueAt(x + 1, y);
        const nearTop = !openTop && !isOpaqueAt(x, y - 2);
        const nearBottom = !openBottom && !isOpaqueAt(x, y + 2);

        if (openTop && openLeft) {
          delta += profile.topHighlight * 1.15;
        } else if (openTop) {
          delta += profile.topHighlight * 0.9;
        } else if (openLeft && !openBottom) {
          delta += profile.topHighlight * 0.6;
        } else if (nearTop && !openBottom) {
          delta += profile.topHighlight * 0.28;
        }

        if (openBottom && openRight) {
          delta -= profile.bottomShade * 1.1;
        } else if (openBottom) {
          delta -= profile.bottomShade * 0.92;
        } else if (openRight && !openTop) {
          delta -= profile.bottomShade * 0.68;
        } else if (nearBottom && profile.lipDepth >= 2 && !openTop) {
          delta -= profile.bottomShade * 0.42;
        }

        // Crisp metallic gleam on tools/swords/rods along upper-left interior diagonal
        if (
          profile.glossySheen &&
          !openTop &&
          !openLeft &&
          !openBottom &&
          !openRight &&
          (x + y) % 9 === 0 &&
          y < height * 0.62
        ) {
          delta += 0.08;
        }
      }

      // Add restrained material-specific micro-grain on interior pixels only
      if (!isInkOutline && !isBrightCore && profile.grainAmp > 0) {
        const isInterior =
          x > 0 &&
          y > 0 &&
          x < maxX &&
          y < maxY &&
          isOpaqueAt(x - 1, y) &&
          isOpaqueAt(x + 1, y) &&
          isOpaqueAt(x, y - 1) &&
          isOpaqueAt(x, y + 1);
        if (isInterior) {
          delta += computeMaterialMicroGrain(x, y, itemId, profile.material, profile.grainAmp);
        }
      }

      // Keep unprotected dark contours crisp (never brighten), and protect bright specular cores
      if (isInkOutline) {
        if (delta > 0) delta = 0;
        else delta *= 0.35;
      } else if (isBrightCore && delta < 0) {
        delta *= 0.35;
      }

      applyPerceptual25DTintInPlace(data, off, delta, profile.material);
    }
  }

  return true;
}

/**
 * Applies the shared 2.5D texturing & selective-outline pass directly onto an HTML5 2D canvas
 * right after native 30x30 or 32x32 procedural drawing (baked once into texture caches).
 */
export function applyItem25DPolishToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  itemId: number,
  def?: ItemDefinition,
  seamlessMode = false
): boolean {
  if (
    !ctx ||
    typeof ctx.getImageData !== 'function' ||
    typeof ctx.putImageData !== 'function'
  ) {
    return false;
  }
  const profile = resolveItem25DProfile(itemId, def);
  if (profile.kind === 'skip') return false;

  try {
    const img = ctx.getImageData(0, 0, width, height);
    const modified = applyItem25DTextureBuffer(img.data, width, height, itemId, def, seamlessMode);
    if (modified) {
      ctx.putImageData(img, 0, 0);
    }
    return modified;
  } catch {
    return false;
  }
}
