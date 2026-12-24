# Contract 01: Wire Protocol & Local In-Process Messaging (`/.agent/contracts/01-wire-protocol.md`)

> `Last-Verified: 2026-12-24` | **Sources:** `src/game/offline/localVirtualServer.ts`, `src/game/network.ts`, `server.ts`

---

## 1. Transport & Local Host (`server.ts`, `LocalVirtualServer`)
- **Port:** `PORT = Number(process.env.PORT || 3000)` (Express static/Vite dev host).
- **Architecture:** Fully self-contained offline single-player game. Network messages are processed locally in-process by `LocalVirtualServer` (`src/game/offline/localVirtualServer.ts`) and persisted to IndexedDB (`alteria_offline_local_v1`).

---

## 2. In-Process Client -> Server Messages (`ClientMessage` in `src/game/network.ts`)
Core verified message types processed by `LocalVirtualServer`:
- **Session & World:** `hello`, `ping`, `join_world`, `create_world`, `list_worlds`, `rename_world`, `rename_profile`, `reset_world`, `reset_everything`, `export_backup`, `import_backup`
- **Tiles & Action:** `punch_tile`, `place_tile`, `plow_tile`, `use_consumable`, `pickup_drop`, `apply_shifter_orb`, `use_door`
- **Marketplace & Store:** `vendor_action` (`buy_seed`, `buy_fertilizer`, `sell_crop`, `sell_all_crops`, `buy_hoe`, `reclaim_hoe`), `buy_gem_store`, `upgrade_inventory_slots`, `equip_wearual`, `claim_achievement`
- **Homeworld v2 & Generators:** `homeworld_upgrade` (`world_size`, `fertility`, `power_capacity`), `toggle_generator_active`, `upgrade_matteragen_track`, `relocate_matteragen`, `claim_matteragen`, `tile_action`

---

## 3. Server -> Client Messages (`ServerMessage` in `src/game/network.ts`)
Core server responses and broadcasts:
- `welcome`, `pong`, `auth_error`, `worlds_list`, `world_joined`, `world_error`, `action_ack`, `profile_updated`, `homeworld_state_updated`, `tile_updated`, `tile_damaged`, `drop_spawned`, `drop_removed`, `world_scenery_updated`, `world_resized`, `player_teleported`
