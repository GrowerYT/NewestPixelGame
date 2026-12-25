import { CATALOG, type ItemDefinition } from './catalog.ts';
import { hueShiftHex, selectOutlineColor } from './characterArtStyle.ts';
import { applyItem25DPolishToCanvas } from './itemTexture25D.ts';

/**
 * Ground-Up 32x32 Crisp Native Pixel-Art 2.5D Engine for all 25 Raw Gem Energy Fuel Cells (IDs 1200..1224).
 *
 * Each of the 5 Matteragen Tiers features a BESPOKE sculpted containment silhouette & material language:
 *   Tier 1 (1200..1204) Botanical   — Organic conservatory glass dome + sculpted bronze botanical ribs (Emerald)
 *   Tier 2 (1205..1209) Geomineral  — Forged octagonal basalt-and-bronze chamber with stepped flanges (Amber)
 *   Tier 3 (1210..1214) Luminescent — Aerospace cryo-fin containment vessel with lateral heat-sink vanes (Cryo Sky)
 *   Tier 4 (1215..1219) Arcane      — Sculpted obsidian-amethyst gothic reliquary with crown apex & rings (Amethyst)
 *   Tier 5 (1220..1224) Cosmic      — Sovereign astral prism chassis with golden winged crown spires (Starlight Gold)
 *
 * Composition Rules:
 * - Unified 45deg top-left warm sunlit key light + cool deep-indigo shadow occlusion.
 * - Hue-shifted selective outer contours (`sel-out`) matching characters & redesigned blocks.
 * - Strict 60-30-10 luminance hierarchy, crisp V1..V5 internal crystal growth, Roman crest (I..V), and 5-pip charge gauge.
 */

export interface FuelCellTierPalette {
  outline: string;
  casingDark: string;
  casingMid: string;
  frameMid: string;
  frameLight: string;
  tierTrim: string;
  gemDeep: string;
  gemCore: string;
  gemHighlight: string;
  gemSpecular: string;
  crestColor: string;
}

export const FUEL_CELL_ART_PALETTES: Readonly<Record<1 | 2 | 3 | 4 | 5, FuelCellTierPalette>> = {
  // Tier I: Botanical (Aged Conservatory Bronze & Forest-Slate + Emerald Core)
  1: {
    outline: '#141d1a',
    casingDark: '#1c2b26',
    casingMid: '#273c35',
    frameMid: '#6f5c43',
    frameLight: '#a68b63',
    tierTrim: '#14532d',
    gemDeep: '#047857',
    gemCore: '#10b981',
    gemHighlight: '#4ade80',
    gemSpecular: '#dcfce7',
    crestColor: '#6ee7b7',
  },
  // Tier II: Geomineral (Forged Basalt & Hammered Bronze + Molten Amber Core)
  2: {
    outline: '#1a1615',
    casingDark: '#262120',
    casingMid: '#38302d',
    frameMid: '#785032',
    frameLight: '#b57b4a',
    tierTrim: '#78350f',
    gemDeep: '#d97706',
    gemCore: '#f59e0b',
    gemHighlight: '#fbbf24',
    gemSpecular: '#fef3c7',
    crestColor: '#fcd34d',
  },
  // Tier III: Luminescent (Cryo-Aerospace Titanium Slate + Cryo Sky Core)
  3: {
    outline: '#111926',
    casingDark: '#1b273a',
    casingMid: '#273850',
    frameMid: '#465d78',
    frameLight: '#7b97b8',
    tierTrim: '#0c4a6e',
    gemDeep: '#0284c7',
    gemCore: '#0ea5e9',
    gemHighlight: '#67e8f9',
    gemSpecular: '#e0f2fe',
    crestColor: '#7dd3fc',
  },
  // Tier IV: Arcane (Sculpted Obsidian & Violet-Silver Reliquary + Amethyst Core)
  4: {
    outline: '#161124',
    casingDark: '#211936',
    casingMid: '#31254e',
    frameMid: '#5b437a',
    frameLight: '#9677bf',
    tierTrim: '#581c87',
    gemDeep: '#7e22ce',
    gemCore: '#a855f7',
    gemHighlight: '#f0abfc',
    gemSpecular: '#fae8ff',
    crestColor: '#f5d0fe',
  },
  // Tier V: Cosmic (Deep Astral Starsteel & Burnished Gold Spires + Starlight Core)
  5: {
    outline: '#121326',
    casingDark: '#1b1d38',
    casingMid: '#282c52',
    frameMid: '#8a6b28',
    frameLight: '#e0b84c',
    tierTrim: '#312e81',
    gemDeep: '#ca8a04',
    gemCore: '#facc15',
    gemHighlight: '#fef08a',
    gemSpecular: '#ffffff',
    crestColor: '#ffffff',
  },
};

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(32, Math.floor(x + w));
  const y1 = Math.min(32, Math.floor(y + h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  rect(ctx, x, y, 1, 1, color);
}

function drawRomanTierCrest32(
  ctx: CanvasRenderingContext2D,
  tier: 1 | 2 | 3 | 4 | 5,
  color: string,
  shadow: string,
  baseY = 3
): void {
  const drawGlyph = (oy: number, col: string) => {
    const p = (x: number, y: number, w = 1, h = 1) => rect(ctx, x, oy + y, w, h, col);
    if (tier === 1) {
      p(15, 0, 2, 3);
    } else if (tier === 2) {
      p(13, 0, 2, 3);
      p(17, 0, 2, 3);
    } else if (tier === 3) {
      p(12, 0, 2, 3);
      p(15, 0, 2, 3);
      p(18, 0, 2, 3);
    } else if (tier === 4) {
      p(12, 0, 2, 3);
      p(15, 0, 1, 2);
      p(19, 0, 1, 2);
      p(16, 2, 3, 1);
    } else {
      p(13, 0, 1, 2);
      p(18, 0, 1, 2);
      p(14, 2, 1, 1);
      p(17, 2, 1, 1);
      p(15, 2, 2, 1);
    }
  };
  drawGlyph(baseY + 1, shadow);
  drawGlyph(baseY, color);
}

/**
 * Draws the faceted internal Raw Gem Energy crystal core inside the viewing aperture
 * (x=11..20, y=9..22), scaling crisply across V1..V5 with subtle tier-specific facets.
 */
function drawGemCoreVolume32(
  ctx: CanvasRenderingContext2D,
  tier: 1 | 2 | 3 | 4 | 5,
  volume: 1 | 2 | 3 | 4 | 5,
  pal: FuelCellTierPalette
): void {
  const rimGlow = hueShiftHex(pal.gemCore, -6, 0.08, -0.18);

  if (volume === 1) {
    // V1: Compact hovering crystal mote
    rect(ctx, 15, 14, 2, 4, pal.gemDeep);
    rect(ctx, 15, 15, 2, 2, pal.gemCore);
    px(ctx, 15, 15, pal.gemHighlight);
    px(ctx, 15, 14, pal.gemSpecular);
  } else if (volume === 2) {
    // V2: Dual stacked faceted gem shards
    rect(ctx, 15, 11, 2, 3, pal.gemCore);
    px(ctx, 15, 11, pal.gemSpecular);
    px(ctx, 15, 12, pal.gemHighlight);
    rect(ctx, 14, 15, 4, 4, pal.gemDeep);
    rect(ctx, 15, 16, 2, 2, pal.gemCore);
    px(ctx, 15, 16, pal.gemHighlight);
  } else if (volume === 3) {
    // V3: Sculpted diamond-cut Raw Gem Energy crystal
    rect(ctx, 15, 11, 2, 10, pal.gemDeep);
    rect(ctx, 14, 12, 4, 8, pal.gemCore);
    rect(ctx, 13, 14, 6, 4, pal.gemCore);
    rect(ctx, 14, 13, 2, 5, pal.gemHighlight);
    rect(ctx, 15, 13, 1, 6, pal.gemHighlight);
    px(ctx, 15, 13, pal.gemSpecular);
    px(ctx, 14, 15, pal.gemSpecular);
  } else if (volume === 4) {
    // V4: Tall multi-faceted energized gem column with lateral prisms
    rect(ctx, 15, 10, 2, 12, pal.gemDeep);
    rect(ctx, 14, 11, 4, 10, pal.gemCore);
    rect(ctx, 13, 12, 6, 8, pal.gemCore);
    rect(ctx, 12, 15, 1, 3, rimGlow);
    rect(ctx, 19, 15, 1, 3, rimGlow);
    rect(ctx, 15, 12, 2, 8, pal.gemHighlight);
    rect(ctx, 14, 13, 1, 5, pal.gemHighlight);
    px(ctx, 15, 12, pal.gemSpecular);
    px(ctx, 16, 17, pal.gemSpecular);
  } else {
    // V5: Full-chamber sovereign Raw Gem monolith with corner refraction glints
    rect(ctx, 14, 9, 4, 14, pal.gemDeep);
    rect(ctx, 13, 10, 6, 12, pal.gemCore);
    rect(ctx, 12, 12, 8, 8, pal.gemCore);
    rect(ctx, 14, 11, 4, 10, pal.gemHighlight);
    rect(ctx, 15, 10, 2, 12, pal.gemSpecular);
    px(ctx, 12, 10, pal.gemHighlight);
    px(ctx, 19, 10, pal.gemHighlight);
    px(ctx, 12, 21, pal.gemHighlight);
    px(ctx, 19, 21, pal.gemHighlight);
    if (tier === 5) {
      // Cosmic cross-star sparkle at apex
      px(ctx, 15, 9, '#ffffff');
      px(ctx, 16, 9, '#ffffff');
    }
  }
}

/**
 * Draws the bespoke 2.5D sculpted Raw Gem Energy Fuel Cell directly onto a 32x32 pixel grid.
 */
function drawFuelCellRaw32(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def?: ItemDefinition
): boolean {
  if (itemId < 1200 || itemId > 1224) return false;
  const offset = itemId - 1200;
  const tier = (Math.floor(offset / 5) + 1) as 1 | 2 | 3 | 4 | 5;
  const volume = ((offset % 5) + 1) as 1 | 2 | 3 | 4 | 5;
  const pal = FUEL_CELL_ART_PALETTES[tier];

  ctx.imageSmoothingEnabled = false;

  const outLit = selectOutlineColor(pal.frameLight, true, pal.outline);
  const outDark = selectOutlineColor(pal.casingDark, false, pal.outline);
  const frameSpec = hueShiftHex(pal.frameLight, 6, -0.06, 0.16);
  const casingShadow = hueShiftHex(pal.casingDark, -12, 0.08, -0.08);
  const casingAbyss = hueShiftHex(pal.casingDark, -16, 0.1, -0.14);
  const trimLit = hueShiftHex(pal.tierTrim, 6, 0.06, 0.16);
  const trimDeep = hueShiftHex(pal.tierTrim, -12, 0.08, -0.12);

  // ============================================================================
  // 1. TIER-BESPOKE SCULPTED 2.5D SILHOUETTE & METALWORK CHASSIS
  // ============================================================================
  if (tier === 1) {
    // TIER 1 BOTANICAL: Domed greenhouse conservatory capsule with bronze botanical rib brackets
    rect(ctx, 10, 1, 12, 1, outLit);
    rect(ctx, 7, 2, 18, 1, outDark);
    rect(ctx, 7, 2, 7, 1, outLit);
    rect(ctx, 5, 3, 22, 25, outDark);
    rect(ctx, 5, 3, 1, 22, outLit);
    rect(ctx, 6, 28, 20, 2, outDark);
    rect(ctx, 8, 30, 16, 1, outDark);

    // Sculpted botanical bronze-slate dome & barrel
    rect(ctx, 10, 2, 12, 1, pal.frameLight);
    rect(ctx, 11, 2, 5, 1, frameSpec);
    rect(ctx, 7, 3, 18, 4, pal.casingMid);
    rect(ctx, 7, 3, 4, 4, pal.frameMid);
    rect(ctx, 8, 3, 1, 3, pal.frameLight);
    rect(ctx, 21, 3, 4, 4, casingShadow);

    // Curved conservatory side ribs hugging the glass cylinder
    rect(ctx, 6, 7, 20, 21, pal.casingDark);
    rect(ctx, 6, 8, 3, 18, pal.frameMid);
    rect(ctx, 7, 8, 1, 17, pal.frameLight);
    rect(ctx, 23, 8, 3, 18, casingShadow);
    rect(ctx, 25, 9, 1, 16, casingAbyss);
    // Decorative organic leaf-shoulder fillets at corners
    px(ctx, 6, 7, pal.gemDeep);
    px(ctx, 7, 7, pal.gemCore);
    px(ctx, 25, 7, pal.tierTrim);
    px(ctx, 6, 25, pal.gemDeep);
    px(ctx, 25, 25, pal.tierTrim);

    // Sculpted bronze collars & rounded base pedestal
    rect(ctx, 6, 6, 20, 2, pal.frameMid);
    rect(ctx, 7, 6, 9, 1, pal.frameLight);
    rect(ctx, 8, 6, 4, 1, frameSpec);
    rect(ctx, 6, 7, 20, 1, pal.tierTrim);
    rect(ctx, 7, 7, 6, 1, trimLit);
    rect(ctx, 6, 24, 20, 2, pal.frameMid);
    rect(ctx, 6, 24, 20, 1, pal.tierTrim);
    rect(ctx, 7, 25, 8, 1, pal.frameLight);
    rect(ctx, 7, 28, 18, 1, casingShadow);
    rect(ctx, 8, 29, 16, 1, casingAbyss);
  } else if (tier === 2) {
    // TIER 2 GEOMINERAL: Heavy forged octagonal basalt-and-bronze chamber with stepped shoulders
    rect(ctx, 7, 1, 18, 1, outDark);
    rect(ctx, 7, 1, 13, 1, outLit);
    rect(ctx, 5, 2, 22, 3, outDark);
    rect(ctx, 5, 2, 1, 3, outLit);
    rect(ctx, 4, 5, 24, 21, outDark);
    rect(ctx, 4, 5, 1, 18, outLit);
    rect(ctx, 5, 26, 22, 3, outDark);
    rect(ctx, 7, 29, 18, 2, outDark);

    // Heavy armored basalt casing with stepped bronze bevel flanges
    rect(ctx, 7, 2, 18, 3, pal.casingMid);
    rect(ctx, 7, 2, 9, 1, pal.frameLight);
    rect(ctx, 8, 2, 4, 1, frameSpec);
    rect(ctx, 5, 5, 22, 21, pal.casingDark);
    // Broad chamfered forged flanks
    rect(ctx, 5, 6, 4, 19, pal.casingMid);
    rect(ctx, 6, 6, 2, 19, pal.frameMid);
    rect(ctx, 6, 6, 1, 17, pal.frameLight);
    rect(ctx, 23, 6, 4, 19, casingShadow);
    rect(ctx, 25, 7, 2, 17, casingAbyss);
    // Heavy upper & lower forged bronze collar flanges (protruding 1px wider)
    rect(ctx, 5, 6, 22, 2, pal.frameMid);
    rect(ctx, 6, 6, 10, 1, pal.frameLight);
    rect(ctx, 7, 6, 4, 1, frameSpec);
    rect(ctx, 5, 7, 22, 1, pal.tierTrim);
    rect(ctx, 6, 7, 7, 1, trimLit);
    rect(ctx, 5, 23, 22, 3, pal.frameMid);
    rect(ctx, 5, 23, 22, 1, pal.tierTrim);
    rect(ctx, 6, 24, 9, 1, pal.frameLight);
    rect(ctx, 5, 25, 22, 1, casingAbyss);
    // Mid-flank glowing amber seam vents
    rect(ctx, 6, 14, 3, 2, pal.tierTrim);
    px(ctx, 7, 14, pal.gemCore);
    rect(ctx, 23, 14, 3, 2, trimDeep);
    px(ctx, 24, 14, pal.gemDeep);
    // Heavy trapezoidal stone plinth
    rect(ctx, 6, 26, 20, 3, pal.casingDark);
    rect(ctx, 7, 29, 18, 1, casingAbyss);
  } else if (tier === 3) {
    // TIER 3 LUMINESCENT: Precision cryo-aerospace core with sculpted lateral heat-sink radiator fins
    rect(ctx, 8, 1, 16, 1, outDark);
    rect(ctx, 8, 1, 12, 1, outLit);
    rect(ctx, 6, 2, 20, 27, outDark);
    rect(ctx, 6, 2, 1, 24, outLit);
    rect(ctx, 8, 29, 16, 2, outDark);
    // Three protruding lateral cryo radiator fins per side (x=4..5 and x=26..27)
    for (const fy of [9, 14, 19]) {
      rect(ctx, 4, fy, 2, 3, outDark);
      px(ctx, 4, fy, outLit);
      rect(ctx, 5, fy, 2, 2, pal.frameLight);
      px(ctx, 5, fy, frameSpec);
      px(ctx, 5, fy + 2, casingAbyss);

      rect(ctx, 26, fy, 2, 3, outDark);
      rect(ctx, 25, fy, 2, 2, pal.frameMid);
      px(ctx, 26, fy, pal.frameLight);
      px(ctx, 26, fy + 2, casingAbyss);
    }

    // Precision titanium-slate barrel
    rect(ctx, 8, 2, 16, 1, pal.frameLight);
    rect(ctx, 9, 2, 6, 1, frameSpec);
    rect(ctx, 7, 3, 18, 25, pal.casingDark);
    rect(ctx, 7, 3, 3, 25, pal.casingMid);
    rect(ctx, 8, 3, 1, 23, pal.frameLight);
    rect(ctx, 22, 3, 3, 25, casingShadow);
    rect(ctx, 24, 4, 1, 23, casingAbyss);

    // Cryo-collar manifold bands
    rect(ctx, 7, 6, 18, 2, pal.frameMid);
    rect(ctx, 8, 6, 8, 1, pal.frameLight);
    rect(ctx, 9, 6, 4, 1, frameSpec);
    rect(ctx, 7, 7, 18, 1, pal.tierTrim);
    rect(ctx, 8, 7, 7, 1, trimLit);
    rect(ctx, 7, 24, 18, 2, pal.frameMid);
    rect(ctx, 7, 24, 18, 1, pal.tierTrim);
    rect(ctx, 8, 25, 8, 1, pal.frameLight);
    rect(ctx, 8, 29, 16, 1, casingAbyss);
  } else if (tier === 4) {
    // TIER 4 ARCANE: Sculpted gothic obsidian reliquary with pointed crown apex & floating containment rings
    // Pointed arcane crown finial at top center
    rect(ctx, 13, 0, 6, 1, outLit);
    rect(ctx, 10, 1, 12, 1, outDark);
    rect(ctx, 10, 1, 7, 1, outLit);
    rect(ctx, 6, 2, 20, 4, outDark);
    rect(ctx, 6, 2, 1, 4, outLit);
    // Pinched hourglass waist + flared arcane containment rings
    rect(ctx, 5, 6, 22, 3, outDark);
    rect(ctx, 6, 9, 20, 14, outDark);
    rect(ctx, 5, 23, 22, 4, outDark);
    rect(ctx, 6, 27, 20, 3, outDark);
    rect(ctx, 8, 30, 16, 1, outDark);
    rect(ctx, 5, 6, 1, 3, outLit);
    rect(ctx, 6, 9, 1, 14, outLit);

    // Pointed crown jewel & obsidian body
    rect(ctx, 13, 1, 6, 1, pal.frameLight);
    rect(ctx, 14, 1, 3, 1, frameSpec);
    rect(ctx, 10, 2, 12, 4, pal.casingMid);
    rect(ctx, 7, 3, 18, 24, pal.casingDark);
    rect(ctx, 7, 3, 3, 24, pal.casingMid);
    rect(ctx, 8, 4, 1, 21, pal.frameLight);
    rect(ctx, 22, 3, 3, 24, casingShadow);

    // Flared runic silver-violet containment rings (upper & lower)
    rect(ctx, 6, 6, 20, 2, pal.frameMid);
    rect(ctx, 6, 6, 10, 1, pal.frameLight);
    rect(ctx, 8, 6, 4, 1, frameSpec);
    rect(ctx, 6, 7, 20, 1, pal.tierTrim);
    rect(ctx, 7, 7, 7, 1, trimLit);
    rect(ctx, 6, 24, 20, 2, pal.frameMid);
    rect(ctx, 6, 24, 20, 1, pal.tierTrim);
    rect(ctx, 7, 25, 9, 1, pal.frameLight);
    // Floating mid-chamber arcane energy chevrons on flanks
    px(ctx, 7, 15, pal.gemHighlight);
    px(ctx, 8, 14, pal.gemCore);
    px(ctx, 8, 16, pal.gemCore);
    px(ctx, 24, 15, pal.gemCore);
    px(ctx, 23, 14, pal.gemDeep);
    px(ctx, 23, 16, pal.gemDeep);
    rect(ctx, 8, 29, 16, 1, casingAbyss);
  } else {
    // TIER 5 COSMIC: Sovereign astral prism reliquary with winged golden crown spires & diamond facets
    // Winged starlight crown horns (left & right upper spires)
    rect(ctx, 5, 1, 5, 3, outDark);
    rect(ctx, 5, 1, 4, 1, outLit);
    rect(ctx, 22, 1, 5, 3, outDark);
    rect(ctx, 10, 0, 12, 2, outDark);
    rect(ctx, 10, 0, 9, 1, outLit);
    rect(ctx, 5, 4, 22, 24, outDark);
    rect(ctx, 5, 4, 1, 22, outLit);
    rect(ctx, 7, 28, 18, 2, outDark);
    rect(ctx, 9, 30, 14, 1, outDark);

    // Golden winged crown tips
    rect(ctx, 6, 2, 3, 2, pal.frameLight);
    px(ctx, 6, 2, frameSpec);
    rect(ctx, 23, 2, 3, 2, pal.frameMid);
    px(ctx, 23, 2, pal.frameLight);
    rect(ctx, 10, 1, 12, 2, pal.frameLight);
    rect(ctx, 11, 1, 6, 1, frameSpec);

    // Deep astral indigo starsteel body with gilded vertical rails
    rect(ctx, 6, 3, 20, 25, pal.casingDark);
    rect(ctx, 6, 4, 3, 23, pal.casingMid);
    rect(ctx, 7, 4, 2, 22, pal.frameMid);
    rect(ctx, 7, 4, 1, 21, pal.frameLight);
    rect(ctx, 23, 4, 3, 23, casingShadow);
    rect(ctx, 24, 5, 1, 21, pal.frameMid);

    // Burnished gold sovereign collars + astral indigo trim
    rect(ctx, 6, 6, 20, 2, pal.frameLight);
    rect(ctx, 7, 6, 8, 1, frameSpec);
    rect(ctx, 21, 6, 5, 1, pal.frameMid);
    rect(ctx, 6, 7, 20, 1, pal.tierTrim);
    rect(ctx, 7, 7, 7, 1, trimLit);
    rect(ctx, 6, 24, 20, 2, pal.frameMid);
    rect(ctx, 6, 24, 20, 1, pal.tierTrim);
    rect(ctx, 7, 25, 10, 1, pal.frameLight);
    rect(ctx, 8, 25, 4, 1, frameSpec);
    // Starlight micro-studs along gilded rails
    px(ctx, 7, 11, '#ffffff');
    px(ctx, 7, 19, '#fef08a');
    px(ctx, 24, 11, '#fef08a');
    px(ctx, 24, 19, '#facc15');
    rect(ctx, 8, 28, 16, 1, casingShadow);
    rect(ctx, 9, 29, 14, 1, casingAbyss);
  }

  // ============================================================================
  // 2. RECESSED CRYSTAL CONTAINMENT VACUUM APERTURE (x=10..21, y=8..23)
  // ============================================================================
  rect(ctx, 10, 8, 12, 16, outDark);
  rect(ctx, 10, 9, 1, 14, pal.casingDark);
  rect(ctx, 11, 9, 10, 14, '#070d18');
  rect(ctx, 12, 9, 6, 14, '#0b1426');
  rect(ctx, 19, 9, 2, 14, '#050912');
  // Subtle upper & lower emission meniscus tint
  rect(ctx, 12, 9, 8, 1, trimLit);
  rect(ctx, 12, 22, 8, 1, pal.tierTrim);

  // ============================================================================
  // 3. COMPACT MATERIALIZED RAW GEM ENERGY CRYSTAL CORE (V1..V5)
  // ============================================================================
  drawGemCoreVolume32(ctx, tier, volume, pal);

  // Crisp cylindrical glass specular reflections (bright sunlit left glare + right rim bounce)
  rect(ctx, 11, 10, 1, 12, 'rgba(255, 255, 255, 0.30)');
  px(ctx, 12, 10, 'rgba(255, 255, 255, 0.44)');
  px(ctx, 12, 11, 'rgba(255, 255, 255, 0.22)');
  rect(ctx, 20, 12, 1, 8, 'rgba(255, 255, 255, 0.14)');

  // ============================================================================
  // 4. ROMAN TIER CREST (I..V) & 5-PIP VOLUME CHARGE GAUGE
  // ============================================================================
  drawRomanTierCrest32(ctx, tier, pal.crestColor, outDark, tier === 5 ? 3 : 3);

  rect(ctx, 10, 26, 12, 3, outDark);
  rect(ctx, 10, 28, 12, 1, casingShadow);
  for (let i = 0; i < 5; i++) {
    const pxX = 11 + i * 2;
    const active = i < volume;
    rect(
      ctx,
      pxX,
      27,
      1,
      1,
      active ? (volume === 5 ? pal.gemHighlight : pal.gemCore) : '#1f2937'
    );
  }

  void def;
  return true;
}

// ============================================================================
// CRISP NATIVE PIXEL-ART RESOLUTION PIPELINE & CACHE (NO SMOOTH BLURRING)
// ============================================================================

const farmable32TextureCache = new Map<number, HTMLCanvasElement>();

export function getFarmableTexture32(
  itemId: number,
  def?: ItemDefinition
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = farmable32TextureCache.get(itemId);
  if (cached) return cached;

  if (itemId < 1200 || itemId > 1224) return null;

  const c32 = document.createElement('canvas');
  c32.width = 32;
  c32.height = 32;
  const ctx32 = c32.getContext('2d');
  if (!ctx32) return null;
  ctx32.imageSmoothingEnabled = false;

  const itemDef = def ?? (CATALOG[itemId] as ItemDefinition | undefined);
  if (!drawFuelCellRaw32(ctx32, itemId, itemDef)) return null;
  applyItem25DPolishToCanvas(ctx32, 32, 32, itemId, itemDef);

  farmable32TextureCache.set(itemId, c32);
  return c32;
}

export function drawFarmableBlock32(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def: ItemDefinition,
  targetWidth?: number,
  targetHeight?: number
): boolean {
  if (itemId < 1200 || itemId > 1224) return false;
  const w = targetWidth ?? (ctx.canvas ? ctx.canvas.width : 32);
  const h = targetHeight ?? (ctx.canvas ? ctx.canvas.height : 32);
  if (typeof document !== 'undefined') {
    const tex32 = getFarmableTexture32(itemId, def);
    if (tex32) {
      const prevSmoothing = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tex32, 0, 0, 32, 32, 0, 0, w, h);
      ctx.imageSmoothingEnabled = prevSmoothing;
      return true;
    }
  }
  ctx.imageSmoothingEnabled = false;
  return drawFuelCellRaw32(ctx, itemId, def);
}

export function drawFarmableSeed32(
  _ctx: CanvasRenderingContext2D,
  _seedId: number,
  _def: ItemDefinition,
  _targetWidth?: number,
  _targetHeight?: number
): boolean {
  return false;
}

export const drawFarmableBlock48 = drawFarmableBlock32;
export const drawFarmableSeed48 = drawFarmableSeed32;
