import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorldSceneryTheme } from '../catalogIds.ts';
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

describe('AtmosphereProfiles', () => {
  it('defines bespoke profiles for all 15 scenery themes, 4 baseline biomes, nexus, and title', () => {
    for (const theme of ALL_SCENERY_THEMES) {
      const key = resolveAtmosphereKey('TEST', theme, 'temperate', 'standard');
      assert.equal(key, theme);
      assert.ok(ATMOSPHERE_PROFILES[key]);
      assert.equal(getAtmosphereProfile(key).key, theme);
    }
    assert.equal(resolveAtmosphereKey('NEXUS', 'baseline', 'temperate', 'standard'), 'nexus');
    assert.equal(resolveAtmosphereKey('MINE', 'baseline', 'temperate', 'mine_shaft'), 'cave');
    assert.equal(resolveAtmosphereKey('ICE', 'baseline', 'arctic', 'standard'), 'arctic');
    assert.equal(resolveAtmosphereKey('SAND', 'baseline', 'desert', 'standard'), 'desert');
    assert.equal(resolveAtmosphereKey('HOME', 'baseline', 'temperate', 'standard'), 'temperate');
    assert.equal(ATMOSPHERE_PROFILES.title.key, 'title');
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
});
