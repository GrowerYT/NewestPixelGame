import { ITEM_IDS } from '../catalogIds.ts';
import { getItemDef } from '../catalog.ts';

export interface LightEmission {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  /** Approximate reach in tiles (used for metadata/flicker/scaling). */
  radius: number;
  flickerAmp?: number;
  flickerSpeed?: number;
}

export interface BiomeLightingTint {
  /** Sunlight color injected at open-sky tiles (0..255 RGB). */
  sunRgb: [number, number, number];
  /** Minimum ambient light floor in enclosed caves (0..255 RGB). */
  ambientRgb: [number, number, number];
  /** Subtle post-FX lift (shadow tint, -0.1..0.1). */
  gradeLift: [number, number, number];
  /** Subtle post-FX gain (highlight tint, 0.85..1.15). */
  gradeGain: [number, number, number];
  /** Soft vignette darkness strength (0..0.6). */
  vignetteStrength: number;
}

/**
 * Tile-level light emission registry.
 * Maps foreground/background item IDs to RGB emission values and flicker params.
 */
const TILE_LIGHT_EMISSIONS: Record<number, LightEmission> = {
  [ITEM_IDS.ENTRANCE_PORTAL]: {
    r: 96,
    g: 224,
    b: 255,
    radius: 7,
    flickerAmp: 0.08,
    flickerSpeed: 2.8,
  },
  [ITEM_IDS.WORLD_CORE]: {
    r: 168,
    g: 120,
    b: 255,
    radius: 8,
    flickerAmp: 0.1,
    flickerSpeed: 2.2,
  },
  [ITEM_IDS.ACID_SOURCE]: {
    r: 92,
    g: 255,
    b: 112,
    radius: 5,
    flickerAmp: 0.06,
    flickerSpeed: 3.1,
  },
  [ITEM_IDS.GP_LAVA]: {
    r: 255,
    g: 128,
    b: 38,
    radius: 7,
    flickerAmp: 0.12,
    flickerSpeed: 4.0,
  },
  [ITEM_IDS.GP_LAVA_ROCK]: {
    r: 185,
    g: 74,
    b: 24,
    radius: 4,
    flickerAmp: 0.05,
    flickerSpeed: 2.0,
  },
  [ITEM_IDS.ATM_MACHINE]: {
    r: 72,
    g: 215,
    b: 255,
    radius: 5,
    flickerAmp: 0.04,
    flickerSpeed: 1.8,
  },
  [ITEM_IDS.SCIFI_SOLAR_LATTICE]: {
    r: 255,
    g: 212,
    b: 108,
    radius: 5,
  },
  [ITEM_IDS.SCIFI_BEACON_LAMP]: {
    r: 110,
    g: 240,
    b: 255,
    radius: 7,
    flickerAmp: 0.07,
    flickerSpeed: 3.5,
  },
  [ITEM_IDS.KOI_LANTERN]: {
    r: 255,
    g: 192,
    b: 96,
    radius: 7,
    flickerAmp: 0.09,
    flickerSpeed: 3.2,
  },
};

/**
 * Default personal visibility aura around the player so underground caves
 * remain moody without blinding the player.
 */
export const PLAYER_AURA_LIGHT: LightEmission = {
  r: 195,
  g: 210,
  b: 230,
  radius: 6,
  flickerAmp: 0.03,
  flickerSpeed: 1.6,
};

export function getTileLightEmission(fgId: number, bgId = 0): LightEmission | null {
  if (fgId !== 0) {
    const fgEmit = TILE_LIGHT_EMISSIONS[fgId];
    if (fgEmit) return fgEmit;
  }
  if (bgId !== 0) {
    const bgEmit = TILE_LIGHT_EMISSIONS[bgId];
    if (bgEmit) return bgEmit;
  }
  return null;
}

/**
 * Returns true if the tile should also render into the selective emissive bloom mask.
 */
export function isEmissiveTile(fgId: number, bgId = 0): boolean {
  return getTileLightEmission(fgId, bgId) !== null;
}

/**
 * Light attenuation per tile step during BFS flood-fill (out of 0..255).
 * Lower values let light travel farther; solid blocks still allow soft 1-2 tile edge bleed.
 */
export function getTileLightAttenuation(fgId: number, _bgId = 0): number {
  if (fgId === 0) return 18; // Open air: ~14 tiles reach from full 255
  const def = getItemDef(fgId);
  if (!def) return 32;
  if (def.fluidKind === 'water' || def.fluidKind === 'acid') return 26;
  if (def.transparent || !def.solid) return 24;
  // Solid block: attenuates sharply so light bleeds softly into outer rock rim
  return 72;
}

/**
 * Biome-tinted sunlight, cave ambient floor, and subtle post-FX color grade.
 */
export function getBiomeLightingTint(
  worldName: string,
  sceneryTheme: string,
  worldFamily: string
): BiomeLightingTint {
  const upperName = (worldName || '').toUpperCase();
  const theme = (sceneryTheme || '').toLowerCase();
  const family = (worldFamily || '').toLowerCase();

  // NEXUS / sci-fi / cyber worlds: cool cyan-indigo
  if (upperName === 'NEXUS' || theme.includes('neon') || theme.includes('cyber') || theme.includes('space') || family === 'tech') {
    return {
      sunRgb: [210, 232, 255],
      ambientRgb: [46, 56, 86],
      gradeLift: [-0.01, 0.0, 0.025],
      gradeGain: [0.96, 1.0, 1.06],
      vignetteStrength: 0.28,
    };
  }

  // Volcanic / solar flare / desert embers: warm amber-red
  if (theme.includes('lava') || theme.includes('volcan') || theme.includes('solar') || theme.includes('ember')) {
    return {
      sunRgb: [255, 224, 190],
      ambientRgb: [68, 42, 36],
      gradeLift: [0.025, 0.0, -0.01],
      gradeGain: [1.06, 0.98, 0.93],
      vignetteStrength: 0.3,
    };
  }

  // Arctic / ice worlds: crisp pale cyan
  if (family === 'arctic' || theme.includes('ice') || theme.includes('snow') || theme.includes('frost')) {
    return {
      sunRgb: [224, 244, 255],
      ambientRgb: [52, 68, 92],
      gradeLift: [-0.01, 0.005, 0.02],
      gradeGain: [0.96, 1.01, 1.05],
      vignetteStrength: 0.24,
    };
  }

  // Cave / deep underground worlds: moody violet-slate
  if (family === 'cave' || theme.includes('cavern') || theme.includes('abyss')) {
    return {
      sunRgb: [195, 210, 235],
      ambientRgb: [40, 44, 64],
      gradeLift: [-0.01, -0.005, 0.015],
      gradeGain: [0.95, 0.97, 1.02],
      vignetteStrength: 0.36,
    };
  }

  // Default temperate / starter: warm golden daylight
  return {
    sunRgb: [255, 246, 226],
    ambientRgb: [54, 58, 72],
    gradeLift: [0.005, 0.002, -0.005],
    gradeGain: [1.02, 1.01, 0.98],
    vignetteStrength: 0.22,
  };
}
