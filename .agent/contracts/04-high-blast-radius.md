# Contract 04: High-Blast-Radius Hub Map (`/.agent/contracts/04-high-blast-radius.md`)

> `Last-Verified: 2026-12-25` | **Touch these files with surgical care and always check listed downstream consumers.**

---

| High-Blast-Radius File | Role | What Breaks If Edited Carelessly | Required Checks |
|---|---|---|---|
| `src/game/catalogIds.ts` | Leaf IDs & core item/slot union types | Existing player inventories, saved world RLE tile grids, circular imports | `lint`, `npm test`, `tileRegistry.test.ts` |
| `src/game/constants.ts` | World size, tile size, player collision bands, inventory limits | Physics/collision parity, world gen, upgrade math | `lint`, `homeworld.test.ts`, `inventoryCompartments.test.ts` |
| `src/game/network.ts` | Shared DTOs & message unions (`1818` lines) | Client wire desync, Pond/Fishing & Marketplace actions, inventory slots | `lint`, `build`, `npm test` |
| `src/game/engine.ts` | Main 2D Canvas game loop, lighting/post-FX, fishing & input orchestrator (`6959` lines) | 60 FPS mobile frame rate, camera/chunk cache, lighting/WebGL2 post-FX, avatar & fishing rendering | `lint`, `build`, visual verification |
| `src/game/homeworld.ts` | Homeworld v2 grid generation, upgrade tracks, size tiers | World generation, size tier upgrades, symmetric width/height expansion | `lint`, `homeworld.test.ts` |
| `src/game/offline/localVirtualServer.ts` | Offline solo persistence engine & message handler (`3867` lines) | Save loading, IndexedDB persistence, crafting/farming/pond loops, marketplace actions | `lint`, `localVirtualServer.test.ts`, `pond.test.ts`, `npm test` |
| `src/components/hub/HubMarketplacePage.tsx` | Full-screen Marketplace experience & 4 storefronts | Store tabs, seed purchases, crop selling, fertilizer application | `lint`, `build` |
| `vite.config.ts` | Build bundler & `alteria-sprite-asset-pipeline` pruning | Production sprite loss (if `ACTIVE_AISTUDIO_SPRITES` breaks), broken ETag/caching | `compile_applet` (`vite build`) + inspect `dist/assets/sprite-manifest.json` |
| `src/contexts/GameActionsContext.tsx` | Central HUD gameplay action dispatcher | All HUD drawers, hotbar actions, modals, and mobile triggers | `lint`, `build`, HUD unit tests |
