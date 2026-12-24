# Deep Skill 02: Visual Craft, Rendering Pipelines, Modular Entities & Audio

> Covers: Visual Direction, Crisp 2D/UI Rendering, Modular Entity/Avatar Parity, Game Feel & Procedural Audio.

---

## 1. Crisp Visuals & Asset Pipeline Discipline
- Match the project's visual medium (e.g., nearest-neighbor `imageSmoothingEnabled = false` + integer pixel snapping for pixel art, or crisp vector/typographic precision for modern UI).
- Ensure generated/imported assets are explicitly registered or referenced in source so production asset-pruning plugins never strip them from build output.
- Always provide graceful fallback rendering if an external image or sprite sheet fails or is still loading.

## 2. Rendering Engine Modularity
Never bloat a single renderer or canvas file—split responsibilities into focused modules:
- **Backdrops / Environments** — Sky, gradients, parallax, and ambient theme rendering.
- **Chunk / Layer Caching** — Offscreen dirty-region caching so static scenes aren't redrawn every frame.
- **Decor & Overlays** — Labels, reticles, selection highlights, progress indicators, and floating popups.
- **Object Pooling** — Pooled particles/effects to eliminate per-frame GC stutter.

## 3. Modular Entity / Avatar Parity (If Applicable)
When customizable characters, cards, or previews appear in multiple screens (e.g., main canvas, lobby/hub, editor/wardrobe, profile, showcase):
- Drive every surface from **one canonical layering/rigging renderer** so items, accessories, and states look identical everywhere.
- Lock frame geometry, anchor pivots, z-order layers, and fallback silhouettes explicitly.

## 4. Audio & Haptics Hygiene
- Pool or cleanly dispose Web Audio nodes; apply slight pitch/gain variation on repetitive cues to prevent ear fatigue.
- Unlock `AudioContext` only after a user gesture and mute/pause cleanly when the tab loses focus.
- Guard `navigator.vibrate` calls for browsers without haptic API support (e.g., iOS Safari).
