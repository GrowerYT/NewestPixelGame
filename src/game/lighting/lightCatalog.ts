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
  [ITEM_IDS.POND_LILY_PAD]: {
    r: 96,
    g: 230,
    b: 168,
    radius: 4,
    flickerAmp: 0.06,
    flickerSpeed: 1.9,
  },
  [ITEM_IDS.BIO_INFUSER]: {
    r: 64,
    g: 224,
    b: 208,
    radius: 4,
    flickerAmp: 0.05,
    flickerSpeed: 2.3,
  },
  [ITEM_IDS.AQUARIUM_TANK]: {
    r: 72,
    g: 196,
    b: 255,
    radius: 5,
    flickerAmp: 0.04,
    flickerSpeed: 1.5,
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
  if (def.transparent || def.collision !== 'solid') return 24;
  // Solid block: attenuates sharply so light bleeds softly into outer rock rim
  return 72;
}

/**
 * Biome- and scenery-tinted sunlight, cave ambient floor, and subtle post-FX color grade.
 * Covers all 16 Background Shifter Orb sceneries plus NEXUS and baseline world families.
 */
export function getBiomeLightingTint(
  worldName: string,
  sceneryTheme: string,
  worldFamily: string
): BiomeLightingTint {
  const upperName = (worldName || '').toUpperCase();
  const theme = (sceneryTheme || '').toLowerCase();
  const family = (worldFamily || '').toLowerCase();

  // Explicit per-Shifter-Orb scenery lighting presets
  switch (theme) {
    case 'deep_space_station':
      return {
        sunRgb: [204, 232, 255],
        ambientRgb: [38, 52, 86],
        gradeLift: [-0.012, 0.0, 0.026],
        gradeGain: [0.95, 1.0, 1.07],
        vignetteStrength: 0.3,
      };
    case 'apocalyptic_asteroid_rain':
      return {
        sunRgb: [255, 206, 168],
        ambientRgb: [72, 34, 28],
        gradeLift: [0.028, -0.004, -0.014],
        gradeGain: [1.08, 0.96, 0.9],
        vignetteStrength: 0.34,
      };
    case 'event_horizon':
      return {
        sunRgb: [248, 214, 186],
        ambientRgb: [52, 34, 72],
        gradeLift: [0.012, -0.006, 0.02],
        gradeGain: [1.04, 0.96, 1.05],
        vignetteStrength: 0.36,
      };
    case 'abyssal_bioluminescent_trench':
      // Crystal Geode Cavern: luminous amethyst-rose & cyan-beryl ambient glow
      return {
        sunRgb: [236, 208, 255],
        ambientRgb: [58, 34, 84],
        gradeLift: [0.014, -0.008, 0.026],
        gradeGain: [1.04, 0.96, 1.07],
        vignetteStrength: 0.34,
      };
    case 'cyber_synth_grid':
      // Crimson Blood-Moon Eclipse: crimson moonlight & obsidian-scarlet shadows
      return {
        sunRgb: [255, 194, 206],
        ambientRgb: [72, 26, 40],
        gradeLift: [0.026, -0.012, -0.004],
        gradeGain: [1.08, 0.93, 0.96],
        vignetteStrength: 0.35,
      };
    case 'celestial_divinium_sanctuary':
      // Spirit Blossom Twilight Valley: warm rose-lantern twilight & indigo shadows
      return {
        sunRgb: [255, 224, 232],
        ambientRgb: [56, 42, 80],
        gradeLift: [0.016, 0.002, 0.014],
        gradeGain: [1.04, 0.99, 1.03],
        vignetteStrength: 0.24,
      };
    case 'aurora_horizon':
      return {
        sunRgb: [204, 252, 236],
        ambientRgb: [32, 62, 76],
        gradeLift: [-0.01, 0.018, 0.016],
        gradeGain: [0.95, 1.05, 1.04],
        vignetteStrength: 0.28,
      };
    case 'solar_flare':
      return {
        sunRgb: [255, 228, 178],
        ambientRgb: [74, 42, 28],
        gradeLift: [0.028, 0.006, -0.014],
        gradeGain: [1.08, 1.01, 0.91],
        vignetteStrength: 0.28,
      };
    case 'nebula_drift':
      return {
        sunRgb: [232, 212, 255],
        ambientRgb: [52, 36, 82],
        gradeLift: [0.014, -0.004, 0.024],
        gradeGain: [1.03, 0.98, 1.07],
        vignetteStrength: 0.3,
      };
    case 'frozen_expanse':
      return {
        sunRgb: [222, 244, 255],
        ambientRgb: [48, 68, 96],
        gradeLift: [-0.012, 0.006, 0.022],
        gradeGain: [0.95, 1.01, 1.06],
        vignetteStrength: 0.26,
      };
    case 'autumn_valley':
      return {
        sunRgb: [255, 232, 196],
        ambientRgb: [68, 48, 38],
        gradeLift: [0.02, 0.006, -0.012],
        gradeGain: [1.05, 1.01, 0.93],
        vignetteStrength: 0.23,
      };
    case 'cherry_blossom':
      return {
        sunRgb: [255, 226, 242],
        ambientRgb: [64, 42, 68],
        gradeLift: [0.016, -0.002, 0.012],
        gradeGain: [1.04, 0.98, 1.03],
        vignetteStrength: 0.22,
      };
    case 'industrial_skyline':
      return {
        sunRgb: [236, 226, 210],
        ambientRgb: [48, 52, 62],
        gradeLift: [0.004, 0.0, -0.008],
        gradeGain: [1.0, 0.99, 0.96],
        vignetteStrength: 0.3,
      };
    case 'radiation_zone':
      return {
        sunRgb: [228, 252, 188],
        ambientRgb: [44, 62, 32],
        gradeLift: [0.006, 0.02, -0.014],
        gradeGain: [1.01, 1.06, 0.91],
        vignetteStrength: 0.32,
      };
    case 'red_giant_dyson_sphere':
      return {
        sunRgb: [255, 204, 184],
        ambientRgb: [76, 30, 30],
        gradeLift: [0.03, -0.008, -0.014],
        gradeGain: [1.09, 0.95, 0.91],
        vignetteStrength: 0.31,
      };
    default:
      break;
  }

  // NEXUS / sci-fi / tech worlds: cool cyan-indigo
  if (upperName === 'NEXUS' || theme.includes('neon') || theme.includes('cyber') || theme.includes('space') || family === 'tech') {
    return {
      sunRgb: [210, 232, 255],
      ambientRgb: [46, 56, 86],
      gradeLift: [-0.01, 0.0, 0.025],
      gradeGain: [0.96, 1.0, 1.06],
      vignetteStrength: 0.28,
    };
  }

  // Volcanic / solar / desert embers: warm amber-red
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

  // Default temperate / baseline starter: warm golden daylight
  return {
    sunRgb: [255, 246, 226],
    ambientRgb: [54, 58, 72],
    gradeLift: [0.005, 0.002, -0.005],
    gradeGain: [1.02, 1.01, 0.98],
    vignetteStrength: 0.22,
  };
}
