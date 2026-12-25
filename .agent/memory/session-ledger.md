# Session Ledger (`/.agent/memory/session-ledger.md`)

> Rolling chronological record of completed work for instant cross-session hand-off. Periodically archive older entries via `MEM{ compact`.

---

## 2026-12-24 — Built Offline Single-Player Alteria Remix, Homeworld v2 Redesign, 20 Crops & Hub Marketplace
- **Scope:** Stripped out legacy multi-player server modules, databases, and NPCs; built offline single-player offline engine backed by IndexedDB (`alteria_offline_local_v1`) and `LocalVirtualServer`.
- **Highlights:**
  - **Homeworld v2 Redesign:** Centered `28×26` T1 starter layout with Entrance Portal atop floor-mounted `WORLD_CORE` (opening the Homeworld Overview console on tap/wrench), flat starter terrain (grass top, dirt subsoil, stone, bottom lava), and symmetric outward/downward expansion across size upgrades (`deltaX` tracking).
  - **20 Crops & Fertilizers:** Replaced all crops with 20 custom Farmer's Market species (`1000..1083`) with upgraded botanical artwork and 2 active fertilizers (`FERTILIZER_RAPID_BLOOM`, `FERTILIZER_BOUNTIFUL`).
  - **Hub Marketplace:** Added `'marketplace'` Hub tab routing to `HubMarketplacePage.tsx` with 4 storefronts (Farmer's Market, World Utilities, Equipment Smithy, Adventure Tradesman) wired to real persisted state.
  - **Testing & Verification:** All unit tests (`npm test` — 30/30 suites passing), type checks (`tsc --noEmit`), and production builds (`vite build`) pass cleanly.
- **Next Recommended User Action:** Copy the XML block in `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md` into your AI Studio Custom System Instructions settings.

## 2026-12-25 — Player Polish, Continuous Crops, Pond & Classic Fishing Core, Hybrid HD-2D Lighting/Post-FX, 10-Stage Cracks & Dark-Glass Pixel HUD (`MEM{ sync`)
- **Scope:** Synchronized L5 memory, specs, and contracts with live codebase after multi-system feature and visual upgrades.
- **Highlights:**
  - **Avatar & Crops:** Bumped `PLAYER_MODEL_SCALE` to `1.18` with ground contact shadow/wake pass; added `computeContinuousCropScale` (static until mature) and `drawHarvestReadyAura` (`src/game/cropArt.ts`).
  - **Homeworld Pond & Classic Fishing Core (`1300..1327`):** Added 28 Pond/Aquaponics items, Tackle Box/Bio-Infuser/Aquarium Tank modals, wired Pond Baits (`1312..1317`) into Wardrobe `bait` slot & auto-unequip on depletion, and restored classic engine-native fishing with `FishingCatchCard`.
  - **Hybrid HD-2D Rendering & Cracks:** Added 2D RGB flood-fill lighting (`src/game/lighting/`), 8-neighbor depth shadows (`src/game/depthShadowPolish.ts`), WebGL2 post-FX (`src/game/postfx/` + `VisualFxSettingsPanel.tsx`), and 10-stage material-aware masked breaking cracks + 90ms hit-flash (`src/game/crackTextures.ts`).
  - **Live HUD Redesign:** Unified Dark-Glass Pixel Hybrid HUD surfaces with 11 crisp 16-bit PNG icons in `public/assets/ui/hud/` and `hudPixelIcons.tsx`.
- **Open Follow-Ups Tracked:** `[O-004]` orphaned `FishingMiniGameOverlay.tsx`; `[O-005]` wiring newer subsystem `*.test.ts` suites into `package.json` `npm test`.
