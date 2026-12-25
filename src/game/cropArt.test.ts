import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CROP_SPECS } from './catalog.ts';
import {
  computeContinuousCropScale,
  drawCrop30Sprite,
  drawPlantedCropStage,
  type CropGrowthStageName,
} from './cropArt.ts';
import type { PlantedTree } from './worldGen.ts';

function createMockCtx() {
  let fillRectCount = 0;
  let drawImageCount = 0;
  const ctx = {
    fillStyle: '#000000',
    globalAlpha: 1,
    font: '',
    save() {},
    restore() {},
    fillRect() {
      fillRectCount++;
    },
    drawImage() {
      drawImageCount++;
    },
    measureText(text: string) {
      return { width: text.length * 6 };
    },
    fillText() {},
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    get fillRectCount() {
      return fillRectCount;
    },
    get drawImageCount() {
      return drawImageCount;
    },
  };
}

describe('computeContinuousCropScale', () => {
  it('monotonically grows across stages and keeps growing stages strictly static', () => {
    const samples: [CropGrowthStageName, number][] = [
      ['planted', 0.0],
      ['planted', 0.08],
      ['sprout', 0.12],
      ['sprout', 0.25],
      ['young', 0.35],
      ['young', 0.55],
      ['developing', 0.65],
      ['developing', 0.9],
      ['mature', 1.0],
    ];
    let prev = 0;
    for (const [stage, progress] of samples) {
      const res = computeContinuousCropScale(stage, progress, 1234, 1.5);
      assert.ok(res.stageScale >= prev, `Expected ${res.stageScale} >= ${prev} at ${stage}/${progress}`);
      prev = res.stageScale;
      if (stage !== 'mature') {
        assert.equal(res.sway, 0);
        assert.equal(res.bob, 0);
      }
    }
    assert.equal(prev, 1.0);
  });
});

describe('drawPlantedCropStage', () => {
  it('renders all 6 crop archetypes across all 5 stages and fertilizer kinds without calling getTileSprite on planted crops', () => {
    const archetypes = new Set<string>();
    const samples = CROP_SPECS.filter((s) => {
      if (archetypes.has(s.archetype)) return false;
      archetypes.add(s.archetype);
      return true;
    });
    assert.ok(samples.length >= 6);

    const progressByStage: [CropGrowthStageName, number][] = [
      ['planted', 0.05],
      ['sprout', 0.2],
      ['young', 0.45],
      ['developing', 0.75],
      ['mature', 1.0],
    ];

    for (const spec of samples) {
      for (const [stage, progress] of progressByStage) {
        for (const fertilizerKind of [undefined, 'speed', 'yield'] as const) {
          const mock = createMockCtx();
          let spriteCalls = 0;
          const plant: PlantedTree = {
            x: 5,
            y: 10,
            seedId: spec.seedId,
            plantedAt: 0,
            maturityAt: 10000,
            fertilizerKind,
            ownerId: 'test',
          };
          drawPlantedCropStage(
            mock.ctx,
            plant,
            48,
            96,
            1500,
            Math.round(progress * 10000),
            () => {
              spriteCalls++;
              return {} as HTMLCanvasElement;
            }
          );
          assert.ok(mock.fillRectCount > 0, `Expected drawing calls for ${spec.archetype}/${stage}`);
          if (stage === 'planted') {
            assert.equal(spriteCalls, 0, 'Planted crops should render tilled furrow + seeds, not raw inventory icon');
          }
        }
      }
    }
  });
});

describe('drawCrop30Sprite', () => {
  it('renders all 20 crops across seed, block, and harvested produce variants', () => {
    for (const spec of CROP_SPECS) {
      for (const itemId of [spec.seedId, spec.blockId, spec.cropItemId]) {
        const mock = createMockCtx();
        const handled = drawCrop30Sprite(mock.ctx, itemId);
        assert.equal(handled, true, `Expected drawCrop30Sprite to handle itemId ${itemId} (${spec.name})`);
        assert.ok(mock.fillRectCount > 20, `Expected rich pixel output for ${spec.name} itemId ${itemId}`);
      }
    }
  });
});
