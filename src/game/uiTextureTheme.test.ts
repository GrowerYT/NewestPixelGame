import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getUiTextureSpec,
  normalizeHudCounter,
  resolvePixelSlotStateClass,
} from './uiTextureTheme.ts';

test('getUiTextureSpec returns valid accent texture tokens for every accent and falls back to cyan', () => {
  const cyan = getUiTextureSpec('cyan');
  assert.equal(cyan.accent, 'cyan');
  assert.equal(cyan.headerBgClass, 'alteria-header-weave');
  assert.equal(cyan.surfaceClass, 'alteria-card-textured');

  const gold = getUiTextureSpec('gold');
  assert.equal(gold.borderHex, '#f5b942');
  assert.match(gold.headerBgClass, /alteria-header-weave--gold/);
  assert.match(gold.surfaceClass, /alteria-card-textured--gold/);

  const emerald = getUiTextureSpec('emerald');
  assert.match(emerald.surfaceClass, /alteria-card-textured--emerald/);

  const teal = getUiTextureSpec('teal');
  assert.match(teal.headerBgClass, /alteria-header-weave--teal/);

  const ruby = getUiTextureSpec('ruby');
  assert.match(ruby.surfaceClass, /alteria-card-textured--ruby/);
});

test('normalizeHudCounter clamps invalid, negative, and fractional counters to non-negative integers', () => {
  assert.equal(normalizeHudCounter(1234.89), 1234);
  assert.equal(normalizeHudCounter(-50), 0);
  assert.equal(normalizeHudCounter(Number.NaN), 0);
  assert.equal(normalizeHudCounter(Number.POSITIVE_INFINITY), 0);
});

test('resolvePixelSlotStateClass prioritizes active states, then equipped, then empty', () => {
  assert.equal(
    resolvePixelSlotStateClass({ isActive: true, isWrench: true, isEquipped: true }),
    'alteria-slot-active-cyan'
  );
  assert.equal(
    resolvePixelSlotStateClass({ isActive: true, isWrench: false, isEmpty: true }),
    'alteria-slot-active-gold'
  );
  assert.equal(
    resolvePixelSlotStateClass({ isEquipped: true, isEmpty: false }),
    'alteria-slot-equipped'
  );
  assert.equal(
    resolvePixelSlotStateClass({ isEmpty: true }),
    'alteria-empty-slot'
  );
  assert.equal(resolvePixelSlotStateClass({}), '');
});
