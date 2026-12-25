import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_IDS } from './catalog.ts';
import {
  CRACK_GRID_SIZE,
  CRACK_MATERIALS,
  CRACK_STAGE_COUNT,
  HIT_FLASH_DURATION_MS,
  computeCrackStage,
  computeCrackTransform,
  getCrackFeatures,
  getCrackPalette,
  mapSoundMaterialToCrackMaterial,
  resolveCrackMaterial,
  type CrackMaterial,
} from './crackTextures.ts';

test('crack system uses 10 stages and a 90ms hit flash', () => {
  assert.equal(CRACK_STAGE_COUNT, 10);
  assert.equal(HIT_FLASH_DURATION_MS, 90);
  assert.equal(CRACK_GRID_SIZE, 30);
});

test('sound materials map to crack families with fluid falling back to stone', () => {
  for (const mat of ['stone', 'wood', 'glass', 'dirt', 'metal', 'foliage'] as const) {
    assert.equal(mapSoundMaterialToCrackMaterial(mat), mat);
  }
  assert.equal(mapSoundMaterialToCrackMaterial('fluid'), 'stone');
});

test('resolveCrackMaterial never returns fluid for unknown, air, or missing items', () => {
  const valid = new Set<string>(CRACK_MATERIALS);
  assert.ok(valid.has(resolveCrackMaterial(undefined)));
  assert.ok(valid.has(resolveCrackMaterial(ITEM_IDS.AIR)));
  assert.equal(resolveCrackMaterial(987654321), 'stone');
});

test('computeCrackStage makes low-HP blocks read clearly on the first hit', () => {
  const s12 = computeCrackStage(1, 2);
  assert.ok(s12 >= 4 && s12 <= 6, `1/2 -> ${s12}`);
  assert.ok(computeCrackStage(1, 3) >= 3);
  assert.ok(computeCrackStage(2, 3) >= 6);
  assert.equal(computeCrackStage(10, 10), 10);
  assert.ok(computeCrackStage(9, 10) >= 9);
});

test('computeCrackStage clamps invalid input without NaN', () => {
  assert.equal(computeCrackStage(0, 0), 1);
  assert.equal(computeCrackStage(-1, 5), 1);
  assert.equal(computeCrackStage(Number.NaN, 5), 1);
  assert.equal(computeCrackStage(50, 5), 10);
});

test('computeCrackStage is monotonic non-decreasing', () => {
  let prev = 0;
  for (let h = 1; h <= 10; h++) {
    const s = computeCrackStage(h, 10);
    assert.ok(s >= prev, `hit ${h}: ${s} < ${prev}`);
    prev = s;
  }
});

test('computeCrackTransform is deterministic and well-formed', () => {
  const a = computeCrackTransform(12, 7, 1, -1);
  const b = computeCrackTransform(12, 7, 1, -1);
  assert.deepEqual(a, b);
  assert.ok([0, 1, 2, 3].includes(a.rotateQuarter));
  assert.equal(typeof a.flipX, 'boolean');
  assert.equal(typeof a.flipY, 'boolean');
});

test('computeCrackTransform varies across tile coordinates', () => {
  const seen = new Set<string>();
  for (let x = 0; x < 16; x++) {
    seen.add(JSON.stringify(computeCrackTransform(x, 3, 1, 1)));
  }
  assert.ok(seen.size >= 2, 'expected seeded variation across tiles');
});

test('computeCrackTransform points the impact corner toward the struck side', () => {
  // Epicenter is authored in the upper-left; mapping it through the transform must land
  // on the side facing the player (opposite of the tile's offset from the player).
  const mapCorner = (dirX: number, dirY: number, tx: number) => {
    const t = computeCrackTransform(tx, 4, dirX, dirY);
    let x = -1;
    let y = -1; // upper-left quadrant, centered coordinates
    for (let i = 0; i < t.rotateQuarter; i++) [x, y] = [-y, x];
    if (t.flipX) x = -x;
    if (t.flipY) y = -y;
    return [x, y];
  };
  for (let tx = 0; tx < 8; tx++) {
    assert.deepEqual(mapCorner(1, 1, tx), [-1, -1]);
    assert.deepEqual(mapCorner(-1, 1, tx), [1, -1]);
    assert.deepEqual(mapCorner(1, -1, tx), [-1, 1]);
    assert.deepEqual(mapCorner(-1, -1, tx), [1, 1]);
  }
});

test('each crack material has a distinct full palette', () => {
  const cores = new Set<string>();
  for (const mat of CRACK_MATERIALS) {
    const p = getCrackPalette(mat);
    for (const key of ['core', 'trench', 'halo', 'innerEdge', 'specular', 'cavity'] as const) {
      assert.match(p[key], /^rgba\(/, `${mat}.${key}`);
    }
    cores.add(`${p.core}|${p.innerEdge}|${p.specular}`);
  }
  assert.equal(cores.size, CRACK_MATERIALS.length);
});

test('crack features stay in bounds, grow every stage, and differ per material', () => {
  const signatures = new Set<string>();
  for (const mat of CRACK_MATERIALS as readonly CrackMaterial[]) {
    const features = getCrackFeatures(mat);
    let prevCount = -1;
    for (let s = 1; s <= CRACK_STAGE_COUNT; s++) {
      const count = features
        .filter((f) => f.stage <= s)
        .reduce((n, f) => n + f.pixels.length, 0);
      assert.ok(count > prevCount, `${mat} stage ${s} did not grow (${count} <= ${prevCount})`);
      prevCount = count;
    }
    for (const f of features) {
      assert.ok(f.stage >= 1 && f.stage <= CRACK_STAGE_COUNT);
      for (const [x, y] of f.pixels) {
        assert.ok(x >= 0 && x < CRACK_GRID_SIZE && y >= 0 && y < CRACK_GRID_SIZE, `${mat} ${x},${y}`);
      }
    }
    const stage10 = features
      .flatMap((f) => f.pixels.map(([x, y]) => `${x},${y}`))
      .sort()
      .join(';');
    signatures.add(stage10);
  }
  assert.equal(signatures.size, CRACK_MATERIALS.length);
});
