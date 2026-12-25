# Breaking Animation Textures Redesign

**Date:** 2026-12-25
**Status:** Approved (from `/grill-me` design interview)

## Goal

Replace the single universal 8-stage crack overlay in [pixelArt.ts](file:///home/antigravity/GrowerYT/NewestPixelGame/src/game/pixelArt.ts) with a refined, material-aware 10-stage breaking texture system that looks deep-carved, matches each tile's material and silhouette, reacts to the side struck, and adds a crisp hit-flash on impact.

## Decided Design

1. **Material-Specific Crack Families (reusing `getMaterialForItem`)**
   - Reuse [`SoundMaterial`](file:///home/antigravity/GrowerYT/NewestPixelGame/src/game/audio.ts#L3-L10) and [`getMaterialForItem`](file:///home/antigravity/GrowerYT/NewestPixelGame/src/game/audio.ts#L12) from `src/game/audio.ts` (`stone`, `wood`, `glass`, `dirt`, `metal`, `foliage`; `fluid` falls back to `stone`).
   - Six distinct curated fracture geometries, each authored on the native **30×30** grid (`CATALOG_TEX30_SIZE`) and upscaled 2× with nearest-neighbor to **60×60** (`TILE_PX`):
     - **Stone:** Jagged branching fissures, stepped fault trenches, chipped pits, corner spall chips.
     - **Wood:** Horizontal/vertical grain splinters, plank seam splits, splintered edge notches.
     - **Glass:** Sharp radial spiderweb fractures, angular pane breaks, crisp cyan/white edge catch-lights.
     - **Dirt:** Crumbling cellular clumps, soft dark soil pockets, scattered loose grit flecks.
     - **Metal:** Clean bent stress-seams, angular riveted/dented plate crease, bright steel bevel lip.
     - **Foliage:** Torn leafy rips, bruised dark-green veins, ragged edge shreds.

2. **Visual Style: Deep-Carved Pixel Fractures**
   - Multi-pass pixel rendering per frame:
     1. Soft ambient-occlusion shadow halo on the shadow side of the fracture.
     2. Fixed curated inner-edge tint + crisp specular catch-light lip per material family (no dynamic per-block palette derivation).
     3. Thickened secondary fault trench on later stages.
     4. High-contrast recessed dark primary fracture core.
     5. Progressive epicenter cavity darkening & micro-spall chips / corner notches.

3. **10 Progressive Stages (`CRACK_STAGE_COUNT = 10`)**
   - Smooth progressive ramp from hairline stage 1 to critical edge-to-edge shatter stage 10.
   - Smart stage mapping helper so low-HP blocks (e.g., 2–3 hits) still show unmistakable cracks on hit 1 and escalate cleanly to near-shatter on the final hit before breaking.

4. **Alpha-Silhouette Masking**
   - Offscreen composite cache keyed by `(itemId, material, stage, transform)` (or sprite silhouette mask when rendering irregular/non-opaque foreground items).
   - For fully opaque square tiles, draw the pre-rendered crack canvas directly (fast path).
   - For transparent/irregular sprites (trees, plants, furniture, lamps, props), clip cracks using `source-atop` against the tile's sprite canvas on an offscreen scratch canvas so cracks never float over empty transparent pixels.
   - Cavity pixels use deep dark recessed fills (never `destination-out` on the main canvas) so background/sky never bleeds through.

5. **Per-Tile Seeded Variation & Directional Impact Origin**
   - On the **first hit** on a tile (when `this.cracks.get(key)` does not yet exist), compute and lock a `transform` (`flipX`, `flipY`, `rotateQuarter`: 0 | 1 | 2 | 3) from a deterministic hash of `(tx, ty)` combined with the first-hit direction `(dirX, dirY)`.
   - Subsequent hits on the same damaged tile keep that locked orientation so fractures grow naturally without jumping around mid-break.

6. **Hit-Impact Polish**
   - **Crisp hit-flash:** On each hit (`anim.kind === 'hit'`), render a brief (~90ms) lightened/tinted flash overlay masked to the tile silhouette (using `source-atop` on the offscreen tile buffer or additive/screen subtle flash).
   - Keep existing hit-kick (`sin(t * PI) * 2.2`), shard/spark particles, and 4s expiry behavior. (No micro-tremble, no crack fade-out, and no passive dust trickle — intentionally excluded per design interview.)

## Out of Scope / Non-Goals

- Changing block HP, hit counts, drop tables, or server damage protocol.
- Changing sound effects (`soundEngine.hitBlock`).
- Changing the reticle crack-progress bar in `engineOverlay.ts`.
- Adding micro-tremble, fade-out, or passive dust trickle.

## Files to Create / Modify

- **New:** `src/game/crackTextures.ts` — Material palettes, 6 procedural/authored 30×30 fracture generators for stages 1–10, stage mapping helper, deterministic transform helper, and alpha-masked offscreen caching (`getCrackOverlay`, `getMaskedCrackOverlay`).
- **New:** `src/game/crackTextures.test.ts` — Unit tests for stage count (10), smart hit-to-stage mapping, material mapping, deterministic first-hit transform lock.
- **Modify:** `src/game/pixelArt.ts` — Re-export `CRACK_STAGE_COUNT` and `getCrackOverlay` from `crackTextures.ts` (preserving backward compatibility while removing the old hardcoded `HIGH_DEF_CRACK_SEGMENTS_30` implementation).
- **Modify:** `src/game/engine.ts` — Extend `TileCrackVisual` with locked `transform`, `material`, and `targetId`; lock orientation on first hit in `applyTileDamaged`; render alpha-masked cracks + 90ms crisp hit-flash in the crack render pass.
