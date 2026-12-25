# Catalog Expansion, Crafting Station & Basic Scavenger World Design

**Date:** 2026-12-24  
**Status:** Ready for Approval  
**Scope:** Project (catalog expansion, retired coal cleanup, Crafting Station + baseline crafting recipes, pixel art, tool-affinity mining penalty, temporary scavenger gateway, and on-demand streaming Basic Scavenger World)

## Intent & Why

Expand the *Alterbit Realms* item catalog with a complete starter gathering-and-crafting loop: players consume a **Basic Scavenger Scroll** to open a short-lived gateway into a procedurally streamed **Basic Scavenger World**, harvest **Stone**, **Raw Trees**, and **Coal Ore** (with a steep penalty when not using the proper tool) to gather **Stone Pebble**, **Tree Logs**, and **Coal**, then refine and assemble **Crappy Axe** and **Crappy Pickaxe** at a placeable **Crafting Station**.

## Goals, Non-Goals & Anti-Goals

### Goals
- Add two wearable hand tools: **Crappy Axe** and **Crappy Pickaxe**.
- Add **Raw Tree** (non-full-tile trunk/bark design) and **Foliage** (leaf block) so rare, logical trees generate naturally.
- Add **Coal Ore** (block) and **Coal** (material), and clean up stale references to already-retired coal items (`COAL_FUEL` `200`, `ORE_CHUNK_COAL`/`COAL_VEIN` `790`, `RAW_COAL_ORE` `830`).
- Add raw/processed materials and tool parts: **Stone Pebble**, **Tree Logs**, **Processed Wood**, **Wooden Sticks**, **Sharp Stone**, **Crappy Axhead**, **Crappy Pickhead**, **Wooden Tool Handle**.
- Add an interactive world-placeable **Crafting Station** block that opens a UI showing **sorted types of available recipes** with the exact baseline recipes listed below.
- Add **Basic Scavenger Scroll** (consumable) that spawns a **temporary gateway** in the current world lasting **1 minute** from creation.
- Add the **Basic Scavenger World**:
  - **2-minute** lifetime starting from **first join**.
  - **Max height `30`**, **ground level `10–17`**.
  - **On-demand horizontal column streaming** with a render-distance + margin buffer so the player never sees terrain generation popping in.
  - **Many decorative/visual blocks**, but **only** Stone (`Stone Pebble`), Raw Trees (`Tree Logs`), and Coal Ore (`Coal`) have a **50% chance** to drop `1` resource when mined.
  - **Proper-tool penalty**: mining without the proper tool in a Scavenger World takes **far longer** than in default worlds; even basic tools (`Crappy Axe`, `Crappy Pickaxe`) are noticeably faster.

### Non-Goals
- The earlier **Resource Printer** and **PrintChips** idea was dropped and is **out of scope**.
- Higher-tier Scavenger Scrolls / Scavenger Worlds are **out of scope** for this pass (keep the module structured cleanly so tiers can be added later).
- Persistent saving of temporary Scavenger World terrain (worlds are ephemeral and expire after 2 minutes from first join).
- Reworking the existing 50×50 Rift system or default 100×60 world generation beyond updating stale retired coal references.
- Un-retiring previously retired pickaxes (`130..143`) or implementing tool durability depletion/repair.
- Building a new multiplayer wire protocol (targets the solo offline host `localVirtualServer.ts`).

### Anti-Goals
- Visible blank void, chunk pop-in, or jitter while walking horizontally in a Basic Scavenger World.
- Allowing players to bypass the 1-minute gateway expiry or 2-minute session timeout (e.g., re-entering after expiry to reset timers).
- Leaving dangling references to retired coal IDs (`200`, `790`, `830`) in `worldGen.ts`, `catalog.ts`, or `inventoryItemMeta.ts`.
- Breaking default-world mining behavior or existing tests.

## Constraints
- Existing catalog IDs go up to `1224` in `src/game/catalogIds.ts`. New IDs start at `1225+`.
- Legacy coal IDs (`200`, `790`, `830`) and legacy pickaxes (`130..143`) are already in `RETIRED_ITEM_IDS` (`src/game/catalogRecipes.ts:66`) and purged from `CATALOG` at runtime (`src/game/catalog.ts:5997-5999`).
- `localVirtualServer.ts` is currently a single-player offline host (`solo_profile_v1` / `solo_world_v1`). `Homeworld` is the origin/return world.
- `punch_tile` in `localVirtualServer.ts` does not decrement tool durability (`maxDurability` is UI display only).
- Default worlds (`worldGen.ts`, `constants.ts`) use fixed `WORLD_WIDTH = 100`, `WORLD_HEIGHT = 60` flat arrays (`fg[y * width + x]`, `bg[y * width + x]`).
- `ToolKind` in `src/game/catalogIds.ts` is currently `'fist' | 'wrench' | 'pickaxe' | 'rod' | 'hoe'`. Adding `'axe'` requires updating type-checked sites cleanly.
- Existing `catalogArt30.ts` / `wearableHandItemArt.ts` tests enforce art coverage and structure.

## Approaches Considered

1. **Option A — On-demand column streaming (`src/game/scavengerWorld.ts`) *(Selected)***
   - Generates vertical columns (`height: 30`, ground `10–17`) deterministically from `(seed, columnX)` on demand, storing generated/modified columns in a `Map<number, ScavengerColumn>`.
   - Automatically ensures columns are generated across `[cameraMinX - bufferMargin, cameraMaxX + bufferMargin]` before rendering/physics step.
   - **Why selected:** Directly delivers unbounded horizontal exploration with zero visible generation pop-in, keeps memory tiny, and leaves default 100×60 worlds cleanly isolated.

2. **Option B — Wide lazy-populated fixed world (e.g. `500×30`)**
   - Reuses the existing flat `fg`/`bg` array format in `worldGen.ts` with `height = 30` and populates columns lazily.
   - **Trade-off:** Less coordinate adapter work in `engine.ts` / `physics.ts`, but imposes an artificial world border if a player sprints straight in one direction.

3. **Fixed `100×30` world generated upfront *(Dropped)***
   - Does not stream as the player navigates and is too small for a 2-minute scavenging run.

## Design Decisions

### 1. New Catalog Items (starting at ID `1225`)

| Constant | ID | Category | Slot / Kind / Notes | Summary |
| --- | --- | --- | --- | --- |
| `CRAPPY_AXE` | `1225` | `tool` | `wearableSlot: 'hand'`, `toolKind: 'axe'` | Starter wearable axe; proper tool for **Raw Tree** (and **Foliage**) in Scavenger Worlds. |
| `CRAPPY_PICKAXE` | `1226` | `tool` | `wearableSlot: 'hand'`, `toolKind: 'pickaxe'` | Starter wearable pickaxe; proper tool for **Stone** and **Coal Ore** in Scavenger Worlds. |
| `RAW_TREE` | `1227` | `foreground` | Non-solid trunk visual (`collision: 'none'`) | Non-full-tile bark/trunk texture used in rare logical trees. |
| `FOLIAGE` | `1228` | `foreground` | Semi-transparent leaf block | Leaf cluster block generated around `RAW_TREE` crowns. |
| `COAL_ORE` | `1229` | `foreground` | Solid ore block | Replaces stale `ORE_CHUNK_COAL`/`COAL_VEIN` (790) references. |
| `STONE_PEBBLE` | `1230` | `material` | Stackable (`200`) | Dropped from Stone in Basic Scavenger World (50% chance for 1). |
| `TREE_LOGS` | `1231` | `material` | Stackable (`200`) | Dropped from Raw Tree in Basic Scavenger World (50% chance for 1). |
| `COAL` | `1232` | `material` | Stackable (`200`), fuel source | Dropped from Coal Ore in Basic Scavenger World (50% chance for 1). Designated as fuel for **Furnaces** (`STONE_FURNACE`, etc.). |
| `BASIC_SCAVENGER_SCROLL` | `1233` | `consumable` | Stackable (`50`) | Consuming spawns a temporary Scavenger Gateway for **60 seconds**. |
| `CRAFTING_STATION` | `1234` | `interactive` | Solid/placeable facility block | Opens the Crafting Station modal showing sorted recipe types. |
| `PROCESSED_WOOD` | `1235` | `material` | Stackable (`200`) | Refined from `TREE_LOGS`. |
| `WOODEN_STICKS` | `1236` | `material` | Stackable (`200`) | Refined from `PROCESSED_WOOD`. |
| `SHARP_STONE` | `1237` | `material` | Stackable (`200`) | Refined from `STONE_PEBBLE`. |
| `CRAPPY_AXHEAD` | `1238` | `material` | Stackable (`200`) | Tool head crafted from `SHARP_STONE`. |
| `CRAPPY_PICKHEAD` | `1239` | `material` | Stackable (`200`) | Tool head crafted from `SHARP_STONE`. |
| `WOODEN_TOOL_HANDLE` | `1240` | `material` | Stackable (`200`) | Tool handle crafted from `WOODEN_STICKS`. |

### 2. Crafting Station & Baseline Recipes
Interacting with a placed `CRAFTING_STATION` (wrench or interact) opens a modal/panel (`CraftingStationModal.tsx`) that groups and sorts available recipes by type (`Processed Materials`, `Tool Parts`, `Tools`), shows required vs. owned ingredient counts, and executes server-side/host-side atomic crafting via `localVirtualServer.ts` (never client-only inventory mutation):

| Output | Qty | Recipe Type | Ingredients |
| --- | --- | --- | --- |
| `PROCESSED_WOOD` | `1` | Processed Materials | `1 × TREE_LOGS` |
| `WOODEN_STICKS` | `3` | Processed Materials | `1 × PROCESSED_WOOD` |
| `SHARP_STONE` | `1` | Processed Materials | `4 × STONE_PEBBLE` |
| `CRAPPY_AXHEAD` | `1` | Tool Parts | `3 × SHARP_STONE` |
| `CRAPPY_PICKHEAD` | `1` | Tool Parts | `4 × SHARP_STONE` |
| `WOODEN_TOOL_HANDLE` | `1` | Tool Parts | `2 × WOODEN_STICKS` |
| `CRAPPY_PICKAXE` | `1` | Tools | `1 × CRAPPY_PICKHEAD` + `1 × WOODEN_TOOL_HANDLE` |
| `CRAPPY_AXE` | `1` | Tools | `1 × CRAPPY_AXHEAD` + `1 × WOODEN_TOOL_HANDLE` |

### 3. Stale Retired Coal Cleanup
- Keep legacy coal IDs (`200`, `790`, `830`) and legacy pickaxes (`130..143`) in `RETIRED_ITEM_IDS`.
- Update `src/game/worldGen.ts` (lines ~899–910) to place `ITEM_IDS.COAL_ORE` instead of `COAL_VEIN` / `ORE_CHUNK_COAL`.
- Update `src/game/catalog.ts` (line ~5938) and `src/components/hud/inventoryItemMeta.ts` (line ~532) to reference `COAL_ORE` / `COAL` cleanly.

### 4. Proper-Tool Rule & Mining Speed
- **Default worlds:** `Crappy Axe` and `Crappy Pickaxe` act as basic starter break tools without altering default-world mining behavior.
- **Basic Scavenger World:**
  - `RAW_TREE` (and `FOLIAGE`): proper tool is `toolKind === 'axe'` (`Crappy Axe`).
  - `STONE` (existing `GP_ROCK` / stone block) and `COAL_ORE`: proper tool is `toolKind === 'pickaxe'` (`Crappy Pickaxe`).
  - Visual/decorative blocks: breakable at normal decorative speed and yield nothing.
  - **Mismatch penalty:** Mining `Stone`, `Raw Tree`, or `Coal Ore` in a Scavenger World **without** its proper tool (e.g., `FIST` or wrong tool kind) applies a steep hit/hardness multiplier (**4×–5× slower** than proper basic tool).
- **Drop override in Basic Scavenger World:**
  - Breaking **Stone** (`GP_ROCK` / world stone) → **50% chance** for `1 × STONE_PEBBLE`, else nothing.
  - Breaking **Raw Tree** → **50% chance** for `1 × TREE_LOGS`, else nothing.
  - Breaking **Coal Ore** → **50% chance** for `1 × COAL`, else nothing.
  - Breaking **any other block** → drops **nothing**.

### 5. Temporary Gateway & Session Timers (Solo Offline Host)
- Using `BASIC_SCAVENGER_SCROLL`:
  - Blocked while already inside a Scavenger World (no nested gateways).
  - Consumes `1` scroll and spawns a **Temporary Scavenger Gateway** at the player's current position in Homeworld with `createdAt = now`, `gatewayExpiresAt = now + 60_000` (1 minute), and a unique `sessionId` + `seed`.
  - Renders a distinct portal/gateway with a live countdown badge.
  - Despawns once `now >= gatewayExpiresAt`.
- Entering the gateway:
  - On **first join** for that `sessionId`, sets `sessionExpiresAt = now + 120_000` (2 minutes). Re-entering before the gateway closes reuses the same `sessionExpiresAt` (never resets the timer).
  - Transitions into the **Basic Scavenger World** at spawn `x = 0` on top of the surface ground height.
  - When `now >= sessionExpiresAt`, cleanly returns the player to their saved Homeworld position, keeping all collected inventory items and showing a brief expiry notice.

### 6. Streaming Generation (`src/game/scavengerWorld.ts`)
- World dimensions: `height = 30` (`y = 0..29`, with `y = 29` as bedrock/bottom floor), horizontal `x` unbounded (`-∞..+∞`) stored in `Map<number, ScavengerColumn>`.
- Deterministic PRNG keyed on `(seed, columnX)` so revisiting columns preserves terrain (and any mined edits for the session).
- **Ground level:** smooth 1D height curve clamped strictly to **10–17 blocks** of terrain height above the bottom (`y = 29`).
- **Strata & visual variety:** grass/dirt/soil surface with stone/gravel/cobble/decorative blocks below ground, plus occasional **Coal Ore** veins and **Stone** outcrops.
- **Rare logical trees:** low probability (~5–8% per eligible column with spacing check) spawning a 3–5 tile `RAW_TREE` trunk topped by a small `FOLIAGE` canopy (clipped within `y >= 0`).
- **Render-distance + margin buffer:** every tick, compute visible camera span `[minVisibleX, maxVisibleX]` and call `ensureColumns(minVisibleX - BUFFER_MARGIN, maxVisibleX + BUFFER_MARGIN)` (`BUFFER_MARGIN = 24` columns).

### 7. Pixel Art & Textures
- **Raw Tree:** non-full-tile vertical bark/trunk sprite with subtle knots/ridges and transparent sides.
- **Foliage:** textured green leaf cluster with small transparent edge gaps.
- **Crappy Axe & Crappy Pickaxe:** worn timber handles with crude chipped stone heads bound with twine (`wearableHandItemArt.ts` / `catalogArt30.ts`).
- **Crafting Station:** distinct wooden workbench with tools/grid top in `catalogArt30.ts`.
- **Materials & Scroll:** clean pixel icons for `COAL_ORE`, `STONE_PEBBLE`, `TREE_LOGS`, `COAL`, `PROCESSED_WOOD`, `WOODEN_STICKS`, `SHARP_STONE`, `CRAPPY_AXHEAD`, `CRAPPY_PICKHEAD`, `WOODEN_TOOL_HANDLE`, and `BASIC_SCAVENGER_SCROLL`.

## Calls Made (for user review)
- **Retired items & durability:** Left previously retired pickaxes (`130..143`) and legacy coal (`200`, `790`, `830`) retired; kept `maxDurability: 40` display-only on `Crappy Axe`/`Crappy Pickaxe` (no wear/break system added).
- **Solo offline host:** Scoped the temporary gateway and Scavenger World to `localVirtualServer.ts` (returning to Homeworld on timeout) with no new multiplayer wire protocol.
- **Exact numeric IDs:** Assigned `1225–1240` sequentially above current max `1224`.
- **How Crafting Station & Basic Scavenger Scroll are obtained initially:** Registered in catalog & available via Developer Tool Panel / starter testing; store pricing or drop tables can be wired later.
- **Sharp Stone output quantity:** Treated `4 Stone Pebbles-=` as `4 × Stone Pebble → 1 × Sharp Stone`.
- **Tuning numbers:** `BUFFER_MARGIN = 24` columns, `4×–5×` wrong-tool mining penalty in Scavenger World, ~5–8% rare tree spawn rate with spacing check.
