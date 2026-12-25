# Living Spec: Homeworld v2 & IndexedDB Solo Persistence (`/.agent/memory/specs/world-and-persistence.md`)

> `Last-Verified: 2026-12-25` | **Sources:** `src/game/constants.ts`, `src/game/homeworld.ts`, `src/game/offline/localVirtualServer.ts`, `src/game/offline/indexedDbStore.ts`, `src/game/postfx/qualityConfig.ts`

---

## 1. Homeworld v2 Generation & Expansion (`src/game/homeworld.ts`)
- **Starter Layout:** Centered `28×26` T1 starter world (`21` build width + `7`-wide system strip).
- **Core Plaza & World Core:** Entrance Portal (`1×2`) stands centered at `y = 8..9`, resting directly atop the floor-mounted `WORLD_CORE` at `(13, 10)`. Interacting with the World Core opens the Homeworld Overview console directly.
- **Stratified Terrain:** Grass topsoil (`GP_GRASS`), dirt subsoil, progressive stone, and bottom `GP_LAVA` row above 6 bedrock rows.
- **Symmetrical Expansion:** Size upgrades (`1` to `25`) expand buildable land symmetrically left/right (`deltaX`) and downward while preserving player poses, drops, and infrastructure.

## 2. IndexedDB Solo Persistence (`src/game/offline/`)
- Authoritative local state stored in IndexedDB (`alteria_offline_local_v1`) via `IndexedDbOfflineStore` and `LocalVirtualServer`.
- Persists solo profile (`solo_profile_v1`), unique Homeworld state (`solo_world_v1`), and game config (`game_config_v1`).
- Includes automatic legacy multi-account migration, retired-item sanitization (`RETIRED_ITEM_IDS`), and portable JSON backup/restore.
- Client rendering preferences (`VisualSettings`: `quality`, `retroCrt`, `reducedMotion`) persist separately in `localStorage['alterbit_visual_settings']`.
