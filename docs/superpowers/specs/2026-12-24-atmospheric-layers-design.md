# Comprehensive Atmospheric Layers, FX & Animations Design

## Intent & Why
Elevate the visual quality, depth, and liveliness of every world in NewestPixelGame by upgrading the existing backdrop parallax and introducing a unified, hybrid pixel-art Atmospheric Layers subsystem across all 15 Scenery Themes, 4 Baseline Biomes, Title, and Nexus.

## Goals
- Upgrade all 15 Scenery Themes + 4 Baseline Biomes with deeper multi-layer parallax and vertical altitude response.
- Add a zero-allocation, 60fps-budgeted foreground/midground atmospheric pass with automatic frame-time throttling (no extra settings UI).
- Support smooth depth/enclosure blending from sky weather & god-rays into subterranean cave haze, floating dust motes, and deeper vignette.
- Support smart lightweight reactivity: precipitation/petals/sparks collide & splash on visible solid tiles, and player movement/dashes stir nearby floating particles.
- Coordinate full-stack signature events (backdrop + foreground particle burst + gameplay-readable lighting/color pulse).
- Cross-fade theme switches smoothly over ~1s and showcase live foreground/lighting previews in `ScenicModulatorModal`.

## Non-Goals
- Dynamic time-of-day cycle (each theme/biome stays true to its identity).
- Extra quality/motion settings UI (handled via automatic frame-time throttling).
- Full per-tile pixel-accurate shadow casting for rain/light shafts.

## Visual Style
Hybrid pixel-art: crisp pixel-snapped particles & dithered bands combined with soft additive glows and smooth lighting/haze gradients.

## Render Sandwich Order
1. Upgraded sky & multi-layer parallax backdrop (far sky → distant silhouettes → midground horizon haze → near parallax accents, with altitude response).
2. Midground atmosphere haze band (behind tiles).
3. World tiles, fluids, crops, and entities.
4. Foreground atmospheric pass: reactive pixel particles + tile splashes, angled soft light shafts/god-rays, subtle ambient color grade wash, signature-event pulse, and depth-responsive vignette.
5. Crisp, un-tinted selection reticles, floating damage popups, and HUD on top.

## Architecture (Approach A)
Dedicated `src/game/atmosphere/` subsystem:
- `atmosphereProfiles.ts`: Data-driven `AtmosphereProfile` registry covering all 21 keys (15 scenery themes, 4 baseline biomes, `nexus`, `title`), with `resolveAtmosphereKey`, `getAtmosphereProfile`, and `lerpAtmosphereGrade`.
- `atmosphereEngine.ts`: Zero-allocation pooled particle/splash runner (`MAX_ATMO_PARTICLES = 140`, `MAX_ATMO_SPLASHES = 48`), depth/enclosure smoothing, ~1s theme cross-fade morpher, tile-collision splashes, player-wake turbulence, signature-event envelope reuse (`computeSignatureEventEnvelope`), and exponential frame-time auto-throttler (`qualityScale` in `[0.4, 1.0]`).
- `atmosphereRenderer.ts`: `renderMidgroundAtmosphere`, `renderForegroundAtmosphere`, and `renderScenicPreviewAtmosphere` (reused by `ScenicModulatorModal`).

## Verification Criteria
- Unit tests in `src/game/atmosphere/atmosphere.test.ts` pass.
- Existing test suite (`npm test`) passes.
- Production build (`npm run build`) completes cleanly.
