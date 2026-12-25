# Contract 02: IndexedDB Solo Persistence Schema (`/.agent/contracts/02-firestore-and-db-schema.md`)

> `Last-Verified: 2026-12-25` | **Sources:** `src/game/offline/indexedDbStore.ts`, `src/game/offline/localVirtualServer.ts`, `src/game/postfx/qualityConfig.ts`

---

## 1. IndexedDB Solo Store (`alteria_offline_local_v1`)
All player progress, world layout, and game settings are persisted locally in IndexedDB (with localStorage and memory fallbacks):

| Key | Schema Entity | Purpose |
|---|---|---|
| `solo_profile_v1` | `SoloProfileRecord` | Player currency (Gems, Digibits, Pixobytes), XP, level, inventory slots, equipped wearables, and stats. |
| `solo_world_v1` | `WorldState` | Player's unique Homeworld v2 state (`width`, `height`, `buildWidth`, `buildHeight`, `sizeTier`, `fg`, `bg`, `plants`, `worldLock`, `matteragenEngines`, `atmMachines`, etc.). |
| `game_config_v1` | `GameConfig` | Active gameplay configuration and multiplier settings. |
| `localStorage['alterbit_visual_settings']` | `VisualSettings` | Client visual quality tier (`off|low|medium|high|ultra`), `retroCrt`, and `reducedMotion` preferences. |

---

## 2. Legacy Save Migration & Sanitization
- `LocalVirtualServer.ensureInitialized()` automatically detects legacy multi-account saves if present, migrates the primary account and preferred world into solo format, clears deprecated keys, and sanitizes inventory slots against `RETIRED_ITEM_IDS`.
- Portable JSON backup and restore functions allow exporting and importing encrypted/plain solo save snapshots without loss of currency or world structures.
