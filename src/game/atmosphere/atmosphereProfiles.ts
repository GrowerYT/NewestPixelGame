import type { WorldSceneryTheme } from '../catalogIds.ts';

export type AtmosphereKey =
  | Exclude<WorldSceneryTheme, 'baseline'>
  | 'temperate'
  | 'desert'
  | 'arctic'
  | 'cave'
  | 'nexus'
  | 'title';

export type AtmosphereParticleSpecies =
  | 'petal'
  | 'snow'
  | 'rain'
  | 'ash'
  | 'ember'
  | 'spore'
  | 'dust'
  | 'spark'
  | 'bubble'
  | 'star_mote'
  | 'rad_mote'
  | 'data_bit'
  | 'crystal_wisp'
  | 'lantern_mote';

export type AtmosphereSplashKind = 'droplet' | 'spark' | 'poof' | 'none';

export type AtmosphereVolumetricKind =
  | 'none'
  | 'sun_haze'
  | 'aurora_curtain'
  | 'solar_corona'
  | 'nebula_veil'
  | 'spindrift'
  | 'sakura_mist'
  | 'smog_plumes'
  | 'toxic_vapor'
  | 'dyson_pulse'
  | 'dome_glint'
  | 'inferno_heat'
  | 'lensing_arc'
  | 'crystal_caustics'
  | 'crimson_eclipse';

export interface AtmosphereVolumetricSpec {
  kind: AtmosphereVolumetricKind;
  primaryColor: [number, number, number];
  secondaryColor: [number, number, number];
  alpha: number;
  speed: number;
  bandCount: number;
}

export interface AtmosphereParticleSpec {
  species: AtmosphereParticleSpecies;
  baseCount: number;
  sizeMin: number;
  sizeMax: number;
  speedX: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  color: string;
  accentColor: string;
  glowColor?: string;
  glowAlpha?: number;
  collidesWithSolidTiles: boolean;
  splashKind: AtmosphereSplashKind;
  wakeSensitivity: number;
}

export interface AtmosphereLightShaftSpec {
  enabled: boolean;
  color: string;
  alpha: number;
  angleRad: number;
  count: number;
  widthMin: number;
  widthMax: number;
  driftSpeed: number;
}

export interface AtmosphereGradeSpec {
  ambientTint: [number, number, number];
  ambientAlpha: number;
  blendMode: 'screen' | 'multiply' | 'source-over';
  vignetteColor: [number, number, number];
  vignetteAlpha: number;
  midgroundHazeColor: [number, number, number];
  midgroundHazeAlpha: number;
  horizonGlowColor: [number, number, number];
  horizonGlowAlpha: number;
}

export interface AtmosphereEventModSpec {
  periodSec: number;
  durationSec: number;
  particleBurstMultiplier: number;
  windBoostX: number;
  gradePulseColor: [number, number, number];
  gradePulseAlpha: number;
  shaftBoost: number;
}

export interface AtmosphereProfile {
  key: AtmosphereKey;
  particles: AtmosphereParticleSpec;
  lightShafts: AtmosphereLightShaftSpec;
  volumetric: AtmosphereVolumetricSpec;
  grade: AtmosphereGradeSpec;
  subterraneanGrade: AtmosphereGradeSpec;
  signatureEvent: AtmosphereEventModSpec;
}

const DISABLED_LIGHT_SHAFTS: AtmosphereLightShaftSpec = {
  enabled: false,
  color: '#ffffff',
  alpha: 0,
  angleRad: -0.25,
  count: 0,
  widthMin: 36,
  widthMax: 72,
  driftSpeed: 0.08,
};

export const DEFAULT_SUBTERRANEAN_GRADE: AtmosphereGradeSpec = {
  ambientTint: [10, 14, 24],
  ambientAlpha: 0,
  blendMode: 'source-over',
  vignetteColor: [6, 9, 16],
  vignetteAlpha: 0.28,
  midgroundHazeColor: [16, 22, 36],
  midgroundHazeAlpha: 0.09,
  horizonGlowColor: [24, 38, 56],
  horizonGlowAlpha: 0.03,
};

export const ATMOSPHERE_PROFILES: Record<AtmosphereKey, AtmosphereProfile> = {
  // === 4 BASELINE BIOMES ===
  temperate: {
    key: 'temperate',
    particles: {
      species: 'dust',
      baseCount: 28,
      sizeMin: 1.4,
      sizeMax: 2.6,
      speedX: 10,
      speedY: 12,
      swayAmp: 12,
      swayFreq: 0.85,
      color: '#ecfccb',
      accentColor: '#fef08a',
      glowColor: '#bbf7d0',
      glowAlpha: 0.08,
      collidesWithSolidTiles: true,
      splashKind: 'poof',
      wakeSensitivity: 1.0,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'sun_haze',
      primaryColor: [236, 244, 252],
      secondaryColor: [198, 228, 246],
      alpha: 0.04,
      speed: 0.16,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [10, 16, 24],
      vignetteAlpha: 0.11,
      midgroundHazeColor: [190, 222, 242],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [220, 238, 250],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 40,
      durationSec: 6,
      particleBurstMultiplier: 1.35,
      windBoostX: 20,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  desert: {
    key: 'desert',
    particles: {
      species: 'dust',
      baseCount: 38,
      sizeMin: 1.4,
      sizeMax: 3.0,
      speedX: 38,
      speedY: 8,
      swayAmp: 9,
      swayFreq: 1.25,
      color: '#fcd34d',
      accentColor: '#fef3c7',
      glowColor: '#f59e0b',
      glowAlpha: 0.06,
      collidesWithSolidTiles: true,
      splashKind: 'poof',
      wakeSensitivity: 1.1,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'sun_haze',
      primaryColor: [242, 206, 164],
      secondaryColor: [248, 226, 184],
      alpha: 0.05,
      speed: 0.3,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [24, 16, 10],
      vignetteAlpha: 0.13,
      midgroundHazeColor: [238, 198, 152],
      midgroundHazeAlpha: 0.07,
      horizonGlowColor: [246, 218, 178],
      horizonGlowAlpha: 0.07,
    },
    subterraneanGrade: {
      ...DEFAULT_SUBTERRANEAN_GRADE,
      midgroundHazeColor: [46, 30, 18],
    },
    signatureEvent: {
      periodSec: 36,
      durationSec: 7,
      particleBurstMultiplier: 1.55,
      windBoostX: 64,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  arctic: {
    key: 'arctic',
    particles: {
      species: 'snow',
      baseCount: 46,
      sizeMin: 1.4,
      sizeMax: 3.2,
      speedX: -12,
      speedY: 36,
      swayAmp: 18,
      swayFreq: 1.0,
      color: '#f0f9ff',
      accentColor: '#bae6fd',
      glowColor: '#7dd3fc',
      glowAlpha: 0.07,
      collidesWithSolidTiles: true,
      splashKind: 'poof',
      wakeSensitivity: 1.15,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'spindrift',
      primaryColor: [216, 236, 248],
      secondaryColor: [164, 212, 238],
      alpha: 0.055,
      speed: 0.42,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [10, 18, 30],
      vignetteAlpha: 0.14,
      midgroundHazeColor: [210, 232, 246],
      midgroundHazeAlpha: 0.08,
      horizonGlowColor: [190, 224, 244],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: {
      ...DEFAULT_SUBTERRANEAN_GRADE,
      midgroundHazeColor: [20, 38, 58],
    },
    signatureEvent: {
      periodSec: 36,
      durationSec: 7,
      particleBurstMultiplier: 1.55,
      windBoostX: -46,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  cave: {
    key: 'cave',
    particles: {
      species: 'dust',
      baseCount: 28,
      sizeMin: 1,
      sizeMax: 2.2,
      speedX: 4,
      speedY: 10,
      swayAmp: 10,
      swayFreq: 0.6,
      color: '#94a3b8',
      accentColor: '#7dd3fc',
      glowColor: '#38bdf8',
      glowAlpha: 0.06,
      collidesWithSolidTiles: true,
      splashKind: 'none',
      wakeSensitivity: 1.0,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'none',
      primaryColor: [56, 189, 248],
      secondaryColor: [30, 58, 138],
      alpha: 0,
      speed: 0.1,
      bandCount: 1,
    },
    grade: DEFAULT_SUBTERRANEAN_GRADE,
    subterraneanGrade: {
      ...DEFAULT_SUBTERRANEAN_GRADE,
      vignetteAlpha: 0.3,
    },
    signatureEvent: {
      periodSec: 42,
      durationSec: 6,
      particleBurstMultiplier: 1.3,
      windBoostX: 12,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },

  // === TITLE & NEXUS ===
  title: {
    key: 'title',
    particles: {
      species: 'star_mote',
      baseCount: 32,
      sizeMin: 1.4,
      sizeMax: 2.8,
      speedX: 4,
      speedY: -7,
      swayAmp: 9,
      swayFreq: 0.65,
      color: '#e0f2fe',
      accentColor: '#fde047',
      glowColor: '#38bdf8',
      glowAlpha: 0.1,
      collidesWithSolidTiles: false,
      splashKind: 'none',
      wakeSensitivity: 0.4,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'dome_glint',
      primaryColor: [110, 178, 224],
      secondaryColor: [148, 132, 212],
      alpha: 0.04,
      speed: 0.14,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [6, 10, 20],
      vignetteAlpha: 0.18,
      midgroundHazeColor: [30, 50, 96],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [74, 152, 208],
      horizonGlowAlpha: 0.05,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.35,
      windBoostX: 14,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  nexus: {
    key: 'nexus',
    particles: {
      species: 'data_bit',
      baseCount: 36,
      sizeMin: 1.4,
      sizeMax: 3.0,
      speedX: 14,
      speedY: -18,
      swayAmp: 10,
      swayFreq: 1.3,
      color: '#38bdf8',
      accentColor: '#e879f9',
      glowColor: '#38bdf8',
      glowAlpha: 0.11,
      collidesWithSolidTiles: false,
      splashKind: 'spark',
      wakeSensitivity: 1.2,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'dome_glint',
      primaryColor: [92, 168, 220],
      secondaryColor: [164, 132, 218],
      alpha: 0.045,
      speed: 0.24,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [8, 10, 22],
      vignetteAlpha: 0.16,
      midgroundHazeColor: [44, 104, 152],
      midgroundHazeAlpha: 0.05,
      horizonGlowColor: [132, 118, 198],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 30,
      durationSec: 6,
      particleBurstMultiplier: 1.45,
      windBoostX: 30,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },

  // === 15 CUSTOM SCENERY SHIFTER ORB THEMES ===
  aurora_horizon: {
    key: 'aurora_horizon',
    particles: {
      species: 'snow',
      baseCount: 44,
      sizeMin: 1.4,
      sizeMax: 3.0,
      speedX: -9,
      speedY: 22,
      swayAmp: 18,
      swayFreq: 0.85,
      color: '#ecfeff',
      accentColor: '#6ee7b7',
      glowColor: '#2dd4bf',
      glowAlpha: 0.1,
      collidesWithSolidTiles: true,
      splashKind: 'poof',
      wakeSensitivity: 1.15,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'aurora_curtain',
      primaryColor: [52, 200, 150],
      secondaryColor: [148, 96, 218],
      alpha: 0.065,
      speed: 0.28,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [6, 14, 24],
      vignetteAlpha: 0.16,
      midgroundHazeColor: [30, 118, 102],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [52, 184, 146],
      horizonGlowAlpha: 0.07,
    },
    subterraneanGrade: {
      ...DEFAULT_SUBTERRANEAN_GRADE,
      horizonGlowColor: [24, 104, 88],
    },
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.45,
      windBoostX: 22,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  solar_flare: {
    key: 'solar_flare',
    particles: {
      species: 'ember',
      baseCount: 44,
      sizeMin: 1.4,
      sizeMax: 3.2,
      speedX: 20,
      speedY: -30,
      swayAmp: 16,
      swayFreq: 1.35,
      color: '#fde047',
      accentColor: '#fb923c',
      glowColor: '#f97316',
      glowAlpha: 0.12,
      collidesWithSolidTiles: false,
      splashKind: 'spark',
      wakeSensitivity: 1.2,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'solar_corona',
      primaryColor: [236, 164, 72],
      secondaryColor: [244, 208, 116],
      alpha: 0.055,
      speed: 0.3,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [22, 10, 6],
      vignetteAlpha: 0.16,
      midgroundHazeColor: [188, 112, 54],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [236, 188, 96],
      horizonGlowAlpha: 0.07,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 30,
      durationSec: 6,
      particleBurstMultiplier: 1.6,
      windBoostX: 44,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  nebula_drift: {
    key: 'nebula_drift',
    particles: {
      species: 'star_mote',
      baseCount: 40,
      sizeMin: 1.4,
      sizeMax: 3.0,
      speedX: 9,
      speedY: -10,
      swayAmp: 14,
      swayFreq: 0.72,
      color: '#f0abfc',
      accentColor: '#67e8f9',
      glowColor: '#c084fc',
      glowAlpha: 0.12,
      collidesWithSolidTiles: false,
      splashKind: 'none',
      wakeSensitivity: 1.05,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'nebula_veil',
      primaryColor: [168, 86, 204],
      secondaryColor: [74, 162, 214],
      alpha: 0.055,
      speed: 0.18,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [12, 6, 24],
      vignetteAlpha: 0.18,
      midgroundHazeColor: [118, 76, 168],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [76, 152, 206],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 34,
      durationSec: 6,
      particleBurstMultiplier: 1.45,
      windBoostX: 22,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  frozen_expanse: {
    key: 'frozen_expanse',
    particles: {
      species: 'snow',
      baseCount: 54,
      sizeMin: 1.4,
      sizeMax: 3.2,
      speedX: -22,
      speedY: 38,
      swayAmp: 22,
      swayFreq: 1.15,
      color: '#ffffff',
      accentColor: '#7dd3fc',
      glowColor: '#bae6fd',
      glowAlpha: 0.08,
      collidesWithSolidTiles: true,
      splashKind: 'poof',
      wakeSensitivity: 1.25,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'spindrift',
      primaryColor: [216, 236, 248],
      secondaryColor: [120, 194, 232],
      alpha: 0.065,
      speed: 0.52,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [8, 18, 34],
      vignetteAlpha: 0.16,
      midgroundHazeColor: [204, 228, 244],
      midgroundHazeAlpha: 0.08,
      horizonGlowColor: [182, 222, 244],
      horizonGlowAlpha: 0.07,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 32,
      durationSec: 7,
      particleBurstMultiplier: 1.6,
      windBoostX: -56,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  autumn_valley: {
    key: 'autumn_valley',
    particles: {
      species: 'petal',
      baseCount: 38,
      sizeMin: 2.2,
      sizeMax: 4.0,
      speedX: 24,
      speedY: 26,
      swayAmp: 24,
      swayFreq: 1.2,
      color: '#f97316',
      accentColor: '#facc15',
      glowColor: '#fb923c',
      glowAlpha: 0.06,
      collidesWithSolidTiles: true,
      splashKind: 'poof',
      wakeSensitivity: 1.3,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'sun_haze',
      primaryColor: [236, 192, 142],
      secondaryColor: [244, 218, 168],
      alpha: 0.05,
      speed: 0.22,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [24, 14, 8],
      vignetteAlpha: 0.13,
      midgroundHazeColor: [228, 190, 152],
      midgroundHazeAlpha: 0.07,
      horizonGlowColor: [236, 194, 144],
      horizonGlowAlpha: 0.07,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.55,
      windBoostX: 48,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  cherry_blossom: {
    key: 'cherry_blossom',
    particles: {
      species: 'petal',
      baseCount: 44,
      sizeMin: 2.2,
      sizeMax: 4.0,
      speedX: 20,
      speedY: 22,
      swayAmp: 24,
      swayFreq: 1.15,
      color: '#fbcfe8',
      accentColor: '#f472b6',
      glowColor: '#f9a8d4',
      glowAlpha: 0.08,
      collidesWithSolidTiles: true,
      splashKind: 'poof',
      wakeSensitivity: 1.35,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'sakura_mist',
      primaryColor: [226, 174, 204],
      secondaryColor: [204, 182, 224],
      alpha: 0.055,
      speed: 0.2,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [22, 10, 20],
      vignetteAlpha: 0.12,
      midgroundHazeColor: [228, 198, 218],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [232, 184, 212],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 30,
      durationSec: 6,
      particleBurstMultiplier: 1.65,
      windBoostX: 44,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  industrial_skyline: {
    key: 'industrial_skyline',
    particles: {
      species: 'rain',
      baseCount: 54,
      sizeMin: 1.4,
      sizeMax: 2.2,
      speedX: -30,
      speedY: 155,
      swayAmp: 3,
      swayFreq: 0.8,
      color: '#cbd5e1',
      accentColor: '#fbbf24',
      glowColor: '#94a3b8',
      glowAlpha: 0.05,
      collidesWithSolidTiles: true,
      splashKind: 'droplet',
      wakeSensitivity: 0.7,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'smog_plumes',
      primaryColor: [128, 140, 158],
      secondaryColor: [188, 148, 92],
      alpha: 0.065,
      speed: 0.26,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [10, 14, 20],
      vignetteAlpha: 0.18,
      midgroundHazeColor: [122, 134, 152],
      midgroundHazeAlpha: 0.08,
      horizonGlowColor: [192, 146, 84],
      horizonGlowAlpha: 0.05,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 34,
      durationSec: 6,
      particleBurstMultiplier: 1.45,
      windBoostX: -40,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  radiation_zone: {
    key: 'radiation_zone',
    particles: {
      species: 'rad_mote',
      baseCount: 42,
      sizeMin: 1.4,
      sizeMax: 3.0,
      speedX: 14,
      speedY: -16,
      swayAmp: 16,
      swayFreq: 1.1,
      color: '#a3e635',
      accentColor: '#ecfccb',
      glowColor: '#84cc16',
      glowAlpha: 0.12,
      collidesWithSolidTiles: false,
      splashKind: 'none',
      wakeSensitivity: 1.15,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'toxic_vapor',
      primaryColor: [132, 184, 62],
      secondaryColor: [92, 136, 42],
      alpha: 0.065,
      speed: 0.24,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [12, 20, 8],
      vignetteAlpha: 0.19,
      midgroundHazeColor: [112, 154, 58],
      midgroundHazeAlpha: 0.07,
      horizonGlowColor: [148, 192, 82],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.5,
      windBoostX: 28,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  red_giant_dyson_sphere: {
    key: 'red_giant_dyson_sphere',
    particles: {
      species: 'ember',
      baseCount: 44,
      sizeMin: 1.4,
      sizeMax: 3.2,
      speedX: 18,
      speedY: -24,
      swayAmp: 14,
      swayFreq: 1.15,
      color: '#f87171',
      accentColor: '#fde047',
      glowColor: '#ef4444',
      glowAlpha: 0.12,
      collidesWithSolidTiles: false,
      splashKind: 'spark',
      wakeSensitivity: 1.1,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'dyson_pulse',
      primaryColor: [198, 76, 68],
      secondaryColor: [226, 174, 86],
      alpha: 0.055,
      speed: 0.28,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [22, 8, 8],
      vignetteAlpha: 0.18,
      midgroundHazeColor: [176, 86, 78],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [216, 134, 84],
      horizonGlowAlpha: 0.07,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.55,
      windBoostX: 36,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  deep_space_station: {
    key: 'deep_space_station',
    particles: {
      species: 'star_mote',
      baseCount: 34,
      sizeMin: 1.2,
      sizeMax: 2.6,
      speedX: 7,
      speedY: -6,
      swayAmp: 8,
      swayFreq: 0.6,
      color: '#e2e8f0',
      accentColor: '#67e8f9',
      glowColor: '#38bdf8',
      glowAlpha: 0.1,
      collidesWithSolidTiles: false,
      splashKind: 'none',
      wakeSensitivity: 0.65,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'dome_glint',
      primaryColor: [84, 158, 208],
      secondaryColor: [120, 132, 206],
      alpha: 0.045,
      speed: 0.16,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [6, 10, 20],
      vignetteAlpha: 0.18,
      midgroundHazeColor: [38, 66, 132],
      midgroundHazeAlpha: 0.05,
      horizonGlowColor: [74, 152, 206],
      horizonGlowAlpha: 0.05,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 36,
      durationSec: 6,
      particleBurstMultiplier: 1.4,
      windBoostX: 16,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  apocalyptic_asteroid_rain: {
    key: 'apocalyptic_asteroid_rain',
    particles: {
      species: 'ash',
      baseCount: 48,
      sizeMin: 1.4,
      sizeMax: 3.2,
      speedX: -32,
      speedY: 38,
      swayAmp: 14,
      swayFreq: 1.1,
      color: '#9ca3af',
      accentColor: '#fb923c',
      glowColor: '#ea580c',
      glowAlpha: 0.1,
      collidesWithSolidTiles: true,
      splashKind: 'spark',
      wakeSensitivity: 1.1,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'inferno_heat',
      primaryColor: [192, 88, 38],
      secondaryColor: [218, 166, 62],
      alpha: 0.06,
      speed: 0.36,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [18, 8, 6],
      vignetteAlpha: 0.2,
      midgroundHazeColor: [104, 52, 24],
      midgroundHazeAlpha: 0.08,
      horizonGlowColor: [204, 110, 52],
      horizonGlowAlpha: 0.07,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 30,
      durationSec: 6,
      particleBurstMultiplier: 1.6,
      windBoostX: -50,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  event_horizon: {
    key: 'event_horizon',
    particles: {
      species: 'star_mote',
      baseCount: 42,
      sizeMin: 1.4,
      sizeMax: 2.8,
      speedX: 24,
      speedY: -8,
      swayAmp: 16,
      swayFreq: 0.95,
      color: '#fde68a',
      accentColor: '#d8b4fe',
      glowColor: '#f59e0b',
      glowAlpha: 0.11,
      collidesWithSolidTiles: false,
      splashKind: 'none',
      wakeSensitivity: 1.1,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'lensing_arc',
      primaryColor: [206, 146, 56],
      secondaryColor: [134, 84, 188],
      alpha: 0.05,
      speed: 0.22,
      bandCount: 2,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [10, 6, 18],
      vignetteAlpha: 0.22,
      midgroundHazeColor: [94, 44, 148],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [204, 142, 56],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.5,
      windBoostX: 40,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  // In-Game Scenery: Crystal Geode Cavern (Amethyst, Rose-Quartz & Cyan-Beryl Spires)
  abyssal_bioluminescent_trench: {
    key: 'abyssal_bioluminescent_trench',
    particles: {
      species: 'crystal_wisp',
      baseCount: 40,
      sizeMin: 1.6,
      sizeMax: 3.2,
      speedX: 5,
      speedY: -18,
      swayAmp: 16,
      swayFreq: 1.05,
      color: '#f0abfc',
      accentColor: '#67e8f9',
      glowColor: '#d946ef',
      glowAlpha: 0.12,
      collidesWithSolidTiles: false,
      splashKind: 'spark',
      wakeSensitivity: 1.2,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'crystal_caustics',
      primaryColor: [168, 76, 194],
      secondaryColor: [64, 174, 198],
      alpha: 0.055,
      speed: 0.22,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [14, 6, 26],
      vignetteAlpha: 0.2,
      midgroundHazeColor: [110, 52, 166],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [64, 174, 198],
      horizonGlowAlpha: 0.05,
    },
    subterraneanGrade: {
      ...DEFAULT_SUBTERRANEAN_GRADE,
      midgroundHazeColor: [64, 26, 98],
    },
    signatureEvent: {
      periodSec: 34,
      durationSec: 6,
      particleBurstMultiplier: 1.45,
      windBoostX: 14,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  // In-Game Scenery: Crimson Blood-Moon Eclipse (Runic Obelisks & Scarlet Mist)
  cyber_synth_grid: {
    key: 'cyber_synth_grid',
    particles: {
      species: 'ember',
      baseCount: 40,
      sizeMin: 1.4,
      sizeMax: 3.0,
      speedX: 12,
      speedY: -22,
      swayAmp: 14,
      swayFreq: 1.2,
      color: '#fb7185',
      accentColor: '#fff1f2',
      glowColor: '#e11d48',
      glowAlpha: 0.12,
      collidesWithSolidTiles: false,
      splashKind: 'spark',
      wakeSensitivity: 1.15,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'crimson_eclipse',
      primaryColor: [176, 46, 74],
      secondaryColor: [212, 128, 146],
      alpha: 0.06,
      speed: 0.24,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [18, 6, 10],
      vignetteAlpha: 0.2,
      midgroundHazeColor: [108, 30, 52],
      midgroundHazeAlpha: 0.07,
      horizonGlowColor: [192, 68, 92],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: {
      ...DEFAULT_SUBTERRANEAN_GRADE,
      midgroundHazeColor: [62, 12, 26],
    },
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.5,
      windBoostX: 26,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
  // In-Game Scenery: Spirit Blossom Twilight Valley (Sakura Trees, Pagodas & Paper Sky-Lanterns)
  celestial_divinium_sanctuary: {
    key: 'celestial_divinium_sanctuary',
    particles: {
      species: 'lantern_mote',
      baseCount: 42,
      sizeMin: 2.0,
      sizeMax: 3.8,
      speedX: 14,
      speedY: -12,
      swayAmp: 20,
      swayFreq: 0.95,
      color: '#fbcfe8',
      accentColor: '#fde047',
      glowColor: '#f472b6',
      glowAlpha: 0.11,
      collidesWithSolidTiles: false,
      splashKind: 'none',
      wakeSensitivity: 1.2,
    },
    lightShafts: DISABLED_LIGHT_SHAFTS,
    volumetric: {
      kind: 'sakura_mist',
      primaryColor: [198, 118, 162],
      secondaryColor: [224, 178, 96],
      alpha: 0.055,
      speed: 0.18,
      bandCount: 3,
    },
    grade: {
      ambientTint: [255, 255, 255],
      ambientAlpha: 0,
      blendMode: 'source-over',
      vignetteColor: [18, 12, 32],
      vignetteAlpha: 0.14,
      midgroundHazeColor: [140, 80, 128],
      midgroundHazeAlpha: 0.06,
      horizonGlowColor: [216, 168, 86],
      horizonGlowAlpha: 0.06,
    },
    subterraneanGrade: DEFAULT_SUBTERRANEAN_GRADE,
    signatureEvent: {
      periodSec: 32,
      durationSec: 6,
      particleBurstMultiplier: 1.5,
      windBoostX: 22,
      gradePulseColor: [255, 255, 255],
      gradePulseAlpha: 0,
      shaftBoost: 1.0,
    },
  },
};

export function resolveAtmosphereKey(
  worldName?: string,
  sceneryTheme?: WorldSceneryTheme,
  worldFamily?: string,
  worldKind?: string
): AtmosphereKey {
  if (worldName === 'NEXUS') return 'nexus';
  if (sceneryTheme && sceneryTheme !== 'baseline' && sceneryTheme in ATMOSPHERE_PROFILES) {
    return sceneryTheme as AtmosphereKey;
  }
  if (worldKind === 'mine_shaft' || worldFamily === 'cave_blast') return 'cave';
  if (worldFamily === 'arctic') return 'arctic';
  if (worldFamily === 'desert') return 'desert';
  return 'temperate';
}

export function getAtmosphereProfile(key: AtmosphereKey): AtmosphereProfile {
  return ATMOSPHERE_PROFILES[key] ?? ATMOSPHERE_PROFILES.temperate;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerpNum(a[0], b[0], t)),
    Math.round(lerpNum(a[1], b[1], t)),
    Math.round(lerpNum(a[2], b[2], t)),
  ];
}

export function lerpAtmosphereGrade(
  from: AtmosphereGradeSpec,
  to: AtmosphereGradeSpec,
  t: number
): AtmosphereGradeSpec {
  const k = Math.max(0, Math.min(1, t));
  return {
    ambientTint: lerpRgb(from.ambientTint, to.ambientTint, k),
    ambientAlpha: lerpNum(from.ambientAlpha, to.ambientAlpha, k),
    blendMode: k < 0.5 ? from.blendMode : to.blendMode,
    vignetteColor: lerpRgb(from.vignetteColor, to.vignetteColor, k),
    vignetteAlpha: lerpNum(from.vignetteAlpha, to.vignetteAlpha, k),
    midgroundHazeColor: lerpRgb(from.midgroundHazeColor, to.midgroundHazeColor, k),
    midgroundHazeAlpha: lerpNum(from.midgroundHazeAlpha, to.midgroundHazeAlpha, k),
    horizonGlowColor: lerpRgb(from.horizonGlowColor, to.horizonGlowColor, k),
    horizonGlowAlpha: lerpNum(from.horizonGlowAlpha, to.horizonGlowAlpha, k),
  };
}
