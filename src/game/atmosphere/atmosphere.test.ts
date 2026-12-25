import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorldSceneryTheme } from '../catalogIds.ts';
import { getBiomeLightingTint } from '../lighting/lightCatalog.ts';
import {
  AtmosphereEngine,
  MAX_ATMO_SPLASHES,
  THEME_MORPH_DURATION_SEC,
} from './atmosphereEngine.ts';
import {
  ATMOSPHERE_PROFILES,
  getAtmosphereProfile,
  lerpAtmosphereGrade,
  resolveAtmosphereKey,
} from './atmosphereProfiles.ts';
import {
  renderForegroundAtmosphere,
  renderMidgroundAtmosphere,
  renderScenicPreviewAtmosphere,
} from './atmosphereRenderer.ts';

const ALL_SCENERY_THEMES: Exclude<WorldSceneryTheme, 'baseline'>[] = [
  'aurora_horizon',
  'solar_flare',
  'nebula_drift',
  'frozen_expanse',
  'autumn_valley',
  'cherry_blossom',
  'industrial_skyline',
  'radiation_zone',
  'red_giant_dyson_sphere',
  'deep_space_station',
  'apocalyptic_asteroid_rain',
  'event_horizon',
  'abyssal_bioluminescent_trench',
  'cyber_synth_grid',
  'celestial_divinium_sanctuary',
];

function createMockCtx() {
  let fillOps = 0;
  let radialGrads = 0;
  const mockGrad = { addColorStop: () => {} };
  const ctx = {
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: false,
    save: () => {},
    restore: () => {},
    scale: () => {},
    translate: () => {},
    rotate: () => {},
    createLinearGradient: () => mockGrad,
    createRadialGradient: () => {
      radialGrads++;
      return mockGrad;
    },
    fillRect: () => {
      fillOps++;
    },
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    getFillOps: () => fillOps,
    getRadialGrads: () => radialGrads,
  };
}

describe('AtmosphereProfiles', () => {
  it('defines calm, lens-light-free profiles for all 15 custom scenery themes, 4 baseline biomes, nexus, and title', () => {
    for (const theme of ALL_SCENERY_THEMES) {
      const key = resolveAtmosphereKey('TEST', theme, 'temperate', 'standard');
      assert.equal(key, theme);
      const profile = getAtmosphereProfile(key);
      assert.ok(ATMOSPHERE_PROFILES[key]);
      assert.equal(profile.key, theme);
      assert.notEqual(profile.volumetric.kind, 'none', `Expected volumetric FX for ${theme}`);
      assert.ok(
        profile.volumetric.alpha > 0 && profile.volumetric.alpha <= 0.08,
        `Expected restrained volumetric alpha <= 0.08 for ${theme}, got ${profile.volumetric.alpha}`
      );
      assert.equal(profile.grade.ambientAlpha, 0, `Expected zero colored ambient tint wash for ${theme}`);
      assert.equal(profile.signatureEvent.gradePulseAlpha, 0, `Expected zero colored radial pulse for ${theme}`);
      assert.equal(profile.lightShafts.enabled, false, `Expected disabled light shafts for ${theme}`);
    }
    assert.equal(resolveAtmosphereKey('NEXUS', 'baseline', 'temperate', 'standard'), 'nexus');
    assert.equal(resolveAtmosphereKey('MINE', 'baseline', 'temperate', 'mine_shaft'), 'cave');
    assert.equal(resolveAtmosphereKey('ICE', 'baseline', 'arctic', 'standard'), 'arctic');
    assert.equal(resolveAtmosphereKey('SAND', 'baseline', 'desert', 'standard'), 'desert');
    assert.equal(resolveAtmosphereKey('HOME', 'baseline', 'temperate', 'standard'), 'temperate');
    assert.equal(ATMOSPHERE_PROFILES.title.key, 'title');
    assert.equal(ATMOSPHERE_PROFILES.temperate.volumetric.kind, 'sun_haze');
    assert.equal(ATMOSPHERE_PROFILES.temperate.grade.ambientAlpha, 0);
  });

  it('aligns Crystal Geode, Crimson Blood-Moon Eclipse, and Spirit Blossom FX with their actual in-game themes', () => {
    const geode = getAtmosphereProfile('abyssal_bioluminescent_trench');
    assert.equal(geode.particles.species, 'crystal_wisp');
    assert.equal(geode.volumetric.kind, 'crystal_caustics');

    const eclipse = getAtmosphereProfile('cyber_synth_grid');
    assert.equal(eclipse.particles.species, 'ember');
    assert.equal(eclipse.volumetric.kind, 'crimson_eclipse');
    const eclipseTint = getBiomeLightingTint('TEST', 'cyber_synth_grid', 'temperate');
    assert.ok(eclipseTint.sunRgb[0] > eclipseTint.sunRgb[2], 'Blood-Moon Eclipse sunlight should lean warm crimson');

    const spirit = getAtmosphereProfile('celestial_divinium_sanctuary');
    assert.equal(spirit.particles.species, 'lantern_mote');
    assert.equal(spirit.volumetric.kind, 'sakura_mist');
  });

  it('provides distinct lighting tints across all 16 scenery themes', () => {
    const baselineTint = getBiomeLightingTint('TEST', 'baseline', 'temperate');
    for (const theme of ALL_SCENERY_THEMES) {
      const tint = getBiomeLightingTint('TEST', theme, 'temperate');
      assert.notDeepEqual(tint, baselineTint, `Expected custom lighting tint for ${theme}`);
      assert.ok(tint.vignetteStrength >= 0.2 && tint.vignetteStrength <= 0.4);
    }
  });

  it('interpolates grades cleanly', () => {
    const a = getAtmosphereProfile('temperate').grade;
    const b = getAtmosphereProfile('radiation_zone').grade;
    const mid = lerpAtmosphereGrade(a, b, 0.5);
    assert.ok(Math.abs(mid.ambientAlpha - (a.ambientAlpha + b.ambientAlpha) * 0.5) < 1e-4);
    assert.ok(Math.abs(mid.vignetteAlpha - (a.vignetteAlpha + b.vignetteAlpha) * 0.5) < 1e-4);
  });
});

describe('AtmosphereEngine', () => {
  it('blends subterraneanFactor smoothly toward 1 underground and 0 in open sky', () => {
    const engine = new AtmosphereEngine();
    for (let i = 0; i < 60; i++) {
      engine.updateDepthFactor(45, 20, true, 0.05);
    }
    assert.ok(engine.subterraneanFactor > 0.95);

    for (let i = 0; i < 80; i++) {
      engine.updateDepthFactor(10, 20, false, 0.05);
    }
    assert.ok(engine.subterraneanFactor < 0.05);
  });

  it('morphs theme grades over ~1 second on key switch', () => {
    const engine = new AtmosphereEngine();
    engine.setKey('temperate');
    engine.setKey('solar_flare');
    assert.equal(engine.morphProgress, 0);

    for (let i = 0; i < 30; i++) {
      engine.update({
        dtSec: THEME_MORPH_DURATION_SEC / 20,
        nowMs: i * 50,
        key: 'solar_flare',
        camX: 0,
        camY: 0,
        viewW: 640,
        viewH: 360,
        playerX: 100,
        playerY: 100,
        playerVx: 0,
        playerVy: 0,
        playerTileY: 10,
        surfaceTileY: 20,
        isEnclosedUnderRoof: false,
      });
    }
    assert.equal(engine.morphProgress, 1);
    assert.equal(engine.currentKey, 'solar_flare');
  });

  it('throttles quality down on slow frames and recovers on fast frames', () => {
    const engine = new AtmosphereEngine();
    for (let i = 0; i < 120; i++) {
      engine.updateQualityThrottle(0.04); // 40ms frame
    }
    assert.ok(engine.qualityScale < 0.85);
    const lowScale = engine.qualityScale;

    for (let i = 0; i < 200; i++) {
      engine.updateQualityThrottle(0.012); // 12ms frame
    }
    assert.ok(engine.qualityScale > lowScale);
  });

  it('spawns tile-impact splashes within fixed pool bounds', () => {
    const engine = new AtmosphereEngine();
    for (let i = 0; i < MAX_ATMO_SPLASHES * 2; i++) {
      engine.spawnSplash(i, 50, '#ffffff', 'droplet');
    }
    assert.equal(engine.splashes.length, MAX_ATMO_SPLASHES);
    assert.ok(engine.splashes.some((s) => s.active));
  });

  it('renders midground, foreground, and scenic preview FX cleanly for all 16 scenery themes', () => {
    const all16: WorldSceneryTheme[] = ['baseline', ...ALL_SCENERY_THEMES];
    for (const theme of all16) {
      const engine = new AtmosphereEngine();
      const key = resolveAtmosphereKey('TEST', theme, 'temperate', 'standard');
      engine.update({
        dtSec: 0.016,
        nowMs: 4200,
        key,
        camX: 60,
        camY: 20,
        viewW: 640,
        viewH: 360,
        playerX: 200,
        playerY: 160,
        playerVx: 24,
        playerVy: 0,
        playerTileY: 12,
        surfaceTileY: 20,
        isEnclosedUnderRoof: false,
      });

      const mid = createMockCtx();
      renderMidgroundAtmosphere(mid.ctx, 640, 360, engine, 60, 20, 4200);
      assert.ok(mid.getFillOps() > 0, `Expected midground FX ops for ${theme}`);
      assert.equal(mid.getRadialGrads(), 0, `Expected zero radial colored lens flares in midground for ${theme}`);

      const fg = createMockCtx();
      renderForegroundAtmosphere(fg.ctx, 640, 360, engine, 60, 20, 1, 4200);
      assert.ok(fg.getFillOps() > 10, `Expected foreground FX ops for ${theme}`);

      const prev = createMockCtx();
      renderScenicPreviewAtmosphere(prev.ctx, 320, 112, theme, 4200);
      assert.ok(prev.getFillOps() > 10, `Expected scenic preview FX ops for ${theme}`);
    }
  });
});
