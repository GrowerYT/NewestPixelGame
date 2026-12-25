# Breaking Animation Textures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single universal 8-stage crack overlay with a material-aware 10-stage deep-carved pixel fracture system featuring alpha-silhouette masking, locked first-hit orientation variation, and a crisp 90ms hit-flash.

**Architecture:** Extract all crack data, palettes, fracture geometry generators, deterministic transform/stage math, and offscreen canvas caching into a focused `src/game/crackTextures.ts` module. Re-export `CRACK_STAGE_COUNT` and `getCrackOverlay` from `src/game/pixelArt.ts` for backward compatibility, and update `src/game/engine.ts` to lock crack orientation/material on first hit, composite cracks masked to irregular tile silhouettes, and draw the brief 90ms hit-flash overlay.

**Tech Stack:** TypeScript, HTML5 Canvas 2D, `tsx --test` (`node:test` + `node:assert/strict`), Vite.

**Spec:** `docs/superpowers/specs/2026-12-25-breaking-animation-textures-design.md`

## Global Constraints

- `CRACK_STAGE_COUNT = 10` (stages 1 through 10).
- Native crack grid is **30×30** (`CATALOG_TEX30_SIZE`), upscaled 2× with nearest-neighbor (`imageSmoothingEnabled = false`) to **60×60** (`TILE_PX`).
- Material families reuse `SoundMaterial` / `getMaterialForItem` from `src/game/audio.ts`: `'stone' | 'wood' | 'glass' | 'dirt' | 'metal' | 'foliage'` (`'fluid'` falls back to `'stone'`).
- Fixed curated highlight/shadow palette per material family (no dynamic per-block palette derivation).
- Never use `destination-out` on the main canvas; use deep dark recessed cavity fills so background/sky never bleeds through.
- Offscreen alpha-silhouette masking (`source-atop`) for non-opaque / irregular sprites (trees, plants, furniture, lamps, props).
- Lock crack `transform` (`flipX`, `flipY`, `rotateQuarter`) on the **first hit** from deterministic `(tx, ty)` hash + first-hit `(dirX, dirY)`.
- Crisp hit-flash duration: **90ms** on each hit (`anim.kind === 'hit'`).
- Do **not** add micro-tremble, crack fade-out, or passive dust trickle.

## Review Focus

- Low-HP blocks (`maxHits` of 1, 2, or 3): `computeCrackStage(hits, maxHits)` must return a clearly visible fracture stage on hit 1 (never 0 or clamped out of bounds) and reach stage 9–10 just before breaking.
- `maxHits <= 0` or `hits <= 0`: `computeCrackStage` must safely clamp to `[1, CRACK_STAGE_COUNT]` without `NaN` or division by zero.
- `getCrackMaterial('fluid')` or unknown/missing `itemId`: must cleanly fall back to `'stone'`.
- First-hit orientation lock: hitting a tile repeatedly from opposite sides must preserve the locked `transform` until the tile breaks or expires.
- Irregular/transparent sprites (e.g. trees, crops, lamps): cracks and 90ms hit-flash must stay strictly inside opaque sprite pixels without creating rectangular dark boxes or colored halos.

---

### Task 1: Create pure crack logic & 6-material 30×30 fracture module

**Files:**
- Create: `src/game/crackTextures.ts`
- Test: `src/game/crackTextures.test.ts`

**Interfaces:**
- Consumes: `SoundMaterial`, `getMaterialForItem` from `./audio.ts`; `CATALOG_TEX30_SIZE` from `./catalogArt30.ts`; `THEME` from `./uiTheme.ts`.
- Produces:
  - `export type CrackMaterial = 'stone' | 'wood' | 'glass' | 'dirt' | 'metal' | 'foliage'`
  - `export const CRACK_STAGE_COUNT = 10`
  - `export const HIT_FLASH_DURATION_MS = 90`
  - `export interface CrackTransform { flipX: boolean; flipY: boolean; rotateQuarter: 0 | 1 | 2 | 3 }`
  - `export function resolveCrackMaterial(itemId?: number): CrackMaterial`
  - `export function mapSoundMaterialToCrackMaterial(mat: SoundMaterial): CrackMaterial`
  - `export function computeCrackStage(hits: number, maxHits: number): number`
  - `export function computeCrackTransform(tx: number, ty: number, dirX: number, dirY: number): CrackTransform`
  - `export function getCrackPalette(material: CrackMaterial): CrackMaterialPalette`
  - `export function getCrackOverlay(stage: number, material?: CrackMaterial, transform?: CrackTransform): HTMLCanvasElement`
  - `export function getMaskedCrackOverlay(itemKey: string, sprite: HTMLCanvasElement, stage: number, material: CrackMaterial, transform: CrackTransform): HTMLCanvasElement`
  - `export function getMaskedHitFlashCanvas(itemKey: string, sprite: HTMLCanvasElement): HTMLCanvasElement`

- [ ] **Step 1: Write the failing unit tests in `src/game/crackTextures.test.ts`**

Cover:
- `CRACK_STAGE_COUNT === 10` and `HIT_FLASH_DURATION_MS === 90`.
- `mapSoundMaterialToCrackMaterial` maps all 6 materials to themselves and `'fluid'` to `'stone'`.
- `computeCrackStage`:
  - `computeCrackStage(1, 2)` is between 4 and 6 (clearly visible on hit 1 of a 2-hit block).
  - `computeCrackStage(1, 3)` >= 3 and `computeCrackStage(2, 3)` >= 6.
  - `computeCrackStage(10, 10) === 10`.
  - `computeCrackStage(0, 0) === 1` and `computeCrackStage(-1, 5) === 1` (safe clamping, no `NaN`).
  - Monotonic non-decreasing across `hits = 1..10` for `maxHits = 10`.
- `computeCrackTransform`:
  - Deterministic for identical `(tx, ty, dirX, dirY)`.
  - Varies across different `(tx, ty)` coordinates.
  - Always produces `rotateQuarter` in `{0, 1, 2, 3}` and boolean `flipX`, `flipY`.
- `getCrackPalette`: returns distinct `core`, `trench`, `halo`, `innerEdge`, `specular`, `cavity` RGBA strings for each of the 6 `CrackMaterial` values.

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npx tsx --test src/game/crackTextures.test.ts`
Expected: FAIL (module `./crackTextures.ts` does not exist yet).

- [ ] **Step 3: Implement `src/game/crackTextures.ts`**

- Implement the pure exported types, constants, palettes (curated deep-carved RGBA palettes per material family), `mapSoundMaterialToCrackMaterial`, `resolveCrackMaterial`, `computeCrackStage`, `computeCrackTransform`.
- Author 6 distinct progressive 10-stage 30×30 fracture segment/chip generators (`stone`, `wood`, `glass`, `dirt`, `metal`, `foliage`) using multi-pass rendering:
  1. Soft AO shadow halo
  2. Curated material-tinted inner edge + crisp specular catch-light lip
  3. Thickened secondary fault trench on later stages
  4. High-contrast recessed dark primary fracture core
  5. Progressive epicenter cavity darkening & micro-spall chips / corner notches
- Upscale each native 30×30 canvas 2× with `imageSmoothingEnabled = false` to `TILE_PX` (60×60).
- Cache base crack canvases by `${material}:${stage}:${rot}:${fx}:${fy}`.
- Implement `getMaskedCrackOverlay` using an offscreen canvas with `sprite` drawn first, then `globalCompositeOperation = 'source-atop'` with the transformed crack canvas (bounded LRU/Map cache so memory stays small).
- Implement `getMaskedHitFlashCanvas` using `sprite` + `source-atop` warm-white flash fill (`rgba(255, 252, 240, 0.72)`) cached by `itemKey`.
- Keep all DOM/Canvas calls lazy so importing pure helpers in Node tests works without a browser DOM.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx tsx --test src/game/crackTextures.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/crackTextures.ts src/game/crackTextures.test.ts
git commit -m "feat: add material-specific 10-stage crack texture generator"
```

---

### Task 2: Re-export from `pixelArt.ts` & wire into `engine.ts`

**Files:**
- Modify: `src/game/pixelArt.ts`
- Modify: `src/game/engine.ts`

**Interfaces:**
- Consumes: `CRACK_STAGE_COUNT`, `HIT_FLASH_DURATION_MS`, `CrackMaterial`, `CrackTransform`, `computeCrackStage`, `computeCrackTransform`, `getCrackOverlay`, `getMaskedCrackOverlay`, `getMaskedHitFlashCanvas`, `resolveCrackMaterial` from `./crackTextures.ts`.
- Produces: Backward-compatible exports `CRACK_STAGE_COUNT` and `getCrackOverlay` from `src/game/pixelArt.ts`.

- [ ] **Step 1: Update `src/game/pixelArt.ts`**

Remove the old `crackFrames`, `CRACK_STAGE_COUNT`, `HIGH_DEF_CRACK_SEGMENTS_30`, `MICRO_SPALL_CHIPS_30`, and old `getCrackOverlay` body. Re-export `CRACK_STAGE_COUNT` and `getCrackOverlay` from `./crackTextures.ts`.

- [ ] **Step 2: Update `TileCrackVisual`, `applyTileDamaged`, and crack render pass in `src/game/engine.ts`**

- Extend `TileCrackVisual` with:
  - `material: CrackMaterial`
  - `transform: CrackTransform`
  - `targetId: number`
- In `applyTileDamaged`:
  - Check `const existing = this.cracks.get(key);`
  - Compute `dirX`/`dirY` (already computed right below — move it above `this.cracks.set`).
  - If `existing` exists and `existing.targetId === targetId`, preserve `existing.material` and `existing.transform` so cracks stay locked on the first-hit orientation.
  - Otherwise compute `material = resolveCrackMaterial(targetId)` and `transform = computeCrackTransform(tx, ty, dirX, dirY)`.
- In the crack render pass (`for (const [key, crack] of this.cracks.entries())`):
  - Compute `const stage = computeCrackStage(crack.hits, crack.maxHits);`
  - Look up `sprite = getTileSprite(crack.targetId)` (or fall back to `getCrackOverlay(stage, crack.material, crack.transform)` if `targetId` is air/invalid).
  - Draw the masked crack overlay via `getMaskedCrackOverlay(String(crack.targetId), sprite, stage, crack.material, crack.transform)` at `sx, sy, TILE_SIZE, TILE_SIZE`.
  - When `anim && anim.kind === 'hit'`, if elapsed `nowMs - anim.startedAt < HIT_FLASH_DURATION_MS`, draw `getMaskedHitFlashCanvas(String(crack.targetId), sprite)` with `globalAlpha = 1 - elapsed / HIT_FLASH_DURATION_MS` over `sx, sy, TILE_SIZE, TILE_SIZE`, restoring `globalAlpha = 1`.
- Preserve existing `tileAnims` hit-kick, shard/spark particles, and 4000ms `expiresAt`.

- [ ] **Step 3: Type-check, run tests, and build**

Run:
- `npx tsx --test src/game/crackTextures.test.ts`
- `npm run lint`
- `npm run test:fast`
- `npm run build`

Expected: All pass with 0 errors.

- [ ] **Step 4: Commit**

```bash
git add src/game/pixelArt.ts src/game/engine.ts
git commit -m "feat: integrate material-aware masked cracks and 90ms hit-flash"
```
