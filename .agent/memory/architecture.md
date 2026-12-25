# Verified Project Architecture (`/.agent/memory/architecture.md`)

> `Last-Verified: 2026-12-25` | Reconstructed strictly from live repository inspection.

---

## 1. Runtime & Build Stack
- **Client:** React `19.0.1` + TypeScript `7.0.2` + Tailwind CSS v4 (`@tailwindcss/vite`) + Vite `8.3.0` (`index.html`, `src/main.tsx`, `src/App.tsx`).
- **Server / Host (`server.ts`):** Express `4.21.2` running via `tsx server.ts` on **port `3000`** (`vite.middlewares` mounted in dev; static `dist/` served in production). No backend DB or multi-player server required; the game is a fully self-contained single-player offline sandbox.
- **Build Pipeline (`vite.config.ts`):** Custom `alteria-sprite-asset-pipeline` plugin adds ETag/304 headers in dev/preview, prunes unreferenced `public/assets/aistudio/` dumps from `dist/`, losslessly re-compresses PNGs (cached in `node_modules/.vite/sprite-opt-cache`), minifies SVGs, and emits `dist/assets/sprite-manifest.json`.
- **Persistence:**
  - **IndexedDB (`alteria_offline_local_v1`) via `src/game/offline/indexedDbStore.ts` & `localVirtualServer.ts`:** Stores solo profile (`solo_profile_v1`), world state (`solo_world_v1`), and game config (`game_config_v1`) with fallback to `localStorage` / memory, legacy multi-account save migration, retired-item sanitization, and portable JSON backup/restore.
  - **Visual Settings (`localStorage` key `alterbit_visual_settings`):** Persists `VisualSettings` (`quality`, `retroCrt`, `reducedMotion`) via `src/game/postfx/qualityConfig.ts`.

---

## 2. Client Architecture (`src/`)
- **Game Engine & Logic (`src/game/` — 78 files):**
  - Core Loop & Canvas: `engine.ts`, `engineBackdrops.ts`, `engineChunkCache.ts`, `engineDecor.ts`, `engineOverlay.ts`, `enginePool.ts`, `openingFrameTick.ts`, `motionSmoothing.ts`.
  - Lighting, Atmosphere & Post-FX: `lighting/lightCatalog.ts`, `lighting/lightingEngine.ts`, `postfx/qualityConfig.ts`, `postfx/shaders.ts`, `postfx/webglPostFx.ts`, `atmosphere/atmosphereEngine.ts`, `atmosphere/atmosphereProfiles.ts`, `atmosphere/atmosphereRenderer.ts`, `depthShadowPolish.ts`, `crackTextures.ts`.
  - Catalogs & Rules: `catalogIds.ts`, `catalog.ts`, `catalogIndex.ts`, `catalogRecipes.ts`, `catalogStore.ts`, `pondCatalog.ts`, `tileRegistry.ts`, `config.ts`, `constants.ts`, `rules.ts`, `network.ts`, `version.ts`.
  - Gameplay Subsystems: `physics.ts`, `fluids.ts`, `worldGen.ts`, `homeworld.ts`, `gems.ts`, `offline/localVirtualServer.ts`, `offline/indexedDbStore.ts`.
  - Art & Avatars: `playerSpriteHD.ts`, `pixelArt.ts`, `tileAtlas.ts`, `wearableHandItemArt.ts`, `wearableKnightAuraArt.ts`, `wearableSciFiArmorArt.ts`, `cropArt.ts`, `pondArt.ts`, `farmableArt.ts`, `generatorSprites.ts`, `catalogArt30.ts`, `modernStructuralArt30.ts`, `sceneryThemeRenderers.ts`, `sceneryThemeRenderersPart2.ts`, `textureOverrides.ts`, `artTheme.ts`, `uiTheme.ts`, `uiTextureTheme.ts`.
  - UX / Device Helpers: `audio.ts`, `haptics.ts`, `orientation.ts`, `format.ts`, `authTransitionController.ts`, `worldTransitionController.ts`.
- **UI & Contexts (`src/components/`, `src/contexts/`):**
  - `src/contexts/GameActionsContext.tsx` — Centralized HUD action router.
  - `src/components/hub/` — `HubWorldsPage`, `HubProfilePage`, `HubMarketplacePage`, `HubAvatarStage`, `hubLogic`, `hubProfileBanners`, `useHubViewport`.
  - `src/components/hud/` (41 files) — Inventory/Wardrobe drawers, Hotbar dock, Profile, DisplayBlock, Mannequin, HomeworldOverviewModal, HomeworldPondTab, AquariumTankModal, BioInfuserModal, FishingCatchCard, ProviderManagementModal, ScenicModulator, TileInspect, VisualFxSettingsPanel, PauseMenu, DeveloperToolPanelModal, `hudPixelIcons.tsx`, reactive top HUD values (paired with 11 crisp pixel-art HUD PNG assets in `public/assets/ui/hud/`).
  - Top-Level Modals/Screens: `TitleScreen`, `ModeSelection`, `LoadingScreen`, `GameHud`, `AlteriaWindow`, `MachinePanels`, `PlayExploreBackdrop`.
