# Catalog Expansion, Crafting Station & Basic Scavenger World Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the 16 new catalog items (IDs `1225–1240`), clean up stale retired coal references, add the interactive Crafting Station with its 8 sorted baseline recipes, add `axe` tool-affinity mining penalties in Basic Scavenger Worlds, and implement the temporary 1-minute Scavenger Gateway leading to an on-demand horizontally streaming Basic Scavenger World with a 2-minute timeout from first join.

**Architecture:** Cleanly separate pure catalog/recipe definitions (`catalogIds.ts`, `catalog.ts`, `catalogRecipes.ts`), deterministic on-demand column streaming and Scavenger World mining/drop rules (`scavengerWorld.ts`), pixel art (`catalogArt30.ts`, `wearableHandItemArt.ts`), host-authoritative crafting/gateway/session state (`localVirtualServer.ts`), and client engine/HUD wiring (`engine.ts`, `CraftingStationModal.tsx`, `GameHud.tsx`). Default 100×60 worlds and previously retired items (`130..143`, `200`, `790`, `830`) stay isolated and untouched.

**Tech Stack:** TypeScript, React 19, Vite, Express (`server.ts`), Node `tsx --test` runner.

**Spec:** [docs/superpowers/specs/2026-12-24-scavenger-world-and-catalog-design.md](../specs/2026-12-24-scavenger-world-and-catalog-design.md)

## Global Constraints

- New item IDs start at `1225` and run sequentially through `1240` in `src/game/catalogIds.ts`.
- Legacy coal IDs (`200`, `790`, `830`) and legacy pickaxes (`130..143`) stay in `RETIRED_ITEM_IDS` (`src/game/catalogRecipes.ts`).
- Clean up stale retired coal references in `src/game/worldGen.ts`, `src/game/catalog.ts`, and `src/components/hud/inventoryItemMeta.ts`.
- Target the solo offline host (`src/game/offline/localVirtualServer.ts`); no new multiplayer wire protocol.
- `maxDurability: 40` on `CRAPPY_AXE` and `CRAPPY_PICKAXE` is display-only (no durability depletion/repair system).
- **Basic Scavenger World** dimensions: `height = 30` (`y = 0..29`, bedrock at `y = 29`), ground height clamped to **`10–17`** blocks above `y = 29`, horizontal `x` unbounded (`-∞..+∞`), `BUFFER_MARGIN = 24` columns past each visible camera edge.
- **Gateway timer:** expires `60_000` ms (`1 minute`) after creation.
- **World session timer:** expires `120_000` ms (`2 minutes`) after **first join**; re-entering before the gateway expires never resets `sessionExpiresAt`.
- **Drop override in Basic Scavenger World:** only `GP_ROCK` (→ `STONE_PEBBLE`), `RAW_TREE` (→ `TREE_LOGS`), and `COAL_ORE` (→ `COAL`) have a **50% chance** to drop `1` resource; every other block drops nothing.
- **Proper-tool rule in Basic Scavenger World:** `RAW_TREE` & `FOLIAGE` require `toolKind === 'axe'`; `GP_ROCK` & `COAL_ORE` require `toolKind === 'pickaxe'`. Mining a yieldable block without its proper tool is **4×–5× slower**.
- **Coal** (`1232`) is designated as a **fuel source** for Furnaces (`STONE_FURNACE`, etc.).
- Run `npm run test:fast` and `npm run lint` to verify after changes; install dependencies first if `node_modules` is absent.

## Review Focus

1. **Re-entering an active Scavenger Gateway** — must reuse the original `sessionExpiresAt` from first join instead of resetting the 2-minute countdown, and must be blocked once `now >= gatewayExpiresAt` (Task 4).
2. **Crafting with insufficient ingredients or unknown recipe ID** — `craft_recipe` in `localVirtualServer.ts` must reject atomically without consuming partial ingredients or mutating inventory (Task 4).
3. **Using `BASIC_SCAVENGER_SCROLL` inside a Scavenger World** — must be rejected without consuming the scroll so players cannot nest temporary gateways (Task 4).
4. **Negative and large horizontal coordinates in `scavengerWorld.ts`** — `getTile(x, y)` / `ensureColumns(minX, maxX)` must produce deterministic, non-overlapping heights and tree placements for both negative and positive `x`, and clip tree canopies safely to `y >= 0` (Task 3).
5. **Mining edits persisting within a session** — when a player mines a block in a Scavenger World, walks far past `BUFFER_MARGIN`, and walks back, the mined tile must remain `AIR` rather than regenerating (Task 3).

---

### File Structure

| File | Responsibility |
| --- | --- |
| `src/game/catalogIds.ts` | Extend `ToolKind` with `'axe'`; add `ITEM_IDS` `1225–1240`. |
| `src/game/catalogRecipes.ts` | Add `CraftingRecipeCategory`, `CraftingStationRecipe`, `CRAFTING_STATION_RECIPES` (8 baseline recipes sorted by category), and helper `getSortedCraftingRecipes()`. |
| `src/game/catalog.ts` | Add `ItemDefinition` entries for `1225–1240`; replace stale coal reference around line `5938`. |
| `src/game/worldGen.ts` | Replace `COAL_VEIN` / `ORE_CHUNK_COAL` with `ITEM_IDS.COAL_ORE`. |
| `src/components/hud/inventoryItemMeta.ts` | Update `COAL_FUEL` check to `ITEM_IDS.COAL` with Furnace fuel role label/badges. |
| `src/game/catalogArt30.ts` | Add pixel art renderers for all new blocks/materials/scroll/station (`RAW_TREE` non-full-tile trunk, `FOLIAGE` leaf gaps, `COAL_ORE`, `STONE_PEBBLE`, `TREE_LOGS`, `COAL`, `BASIC_SCAVENGER_SCROLL`, `CRAFTING_STATION`, `PROCESSED_WOOD`, `WOODEN_STICKS`, `SHARP_STONE`, `CRAPPY_AXHEAD`, `CRAPPY_PICKHEAD`, `WOODEN_TOOL_HANDLE`). |
| `src/game/wearableHandItemArt.ts` | Add hand-wearable sprites for `CRAPPY_AXE` and `CRAPPY_PICKAXE`. |
| `src/game/scavengerWorld.ts` | New pure module: deterministic streaming column generator (`height = 30`, ground `10–17`, rare `RAW_TREE` + `FOLIAGE` trees, `BUFFER_MARGIN = 24`), `ensureColumns`, `getTile`, `setTile`, `getMiningMultiplier`, `rollScavengerDrop`, and gateway/session timer helpers. |
| `src/game/offline/localVirtualServer.ts` | Add `craft_recipe`, `use_scavenger_scroll`, `enter_scavenger_gateway`, `exit_scavenger_world`, and `scavenger_punch_tile` host actions with atomic inventory checks and Homeworld return state. |
| `src/game/engine.ts` | Recognize `toolKind === 'axe'` as break tool; render temporary Scavenger Gateway + live countdown badge; switch render/physics lookups to `ScavengerWorld` when active and call `ensureColumns(minVisibleX - 24, maxVisibleX + 24)` every tick; trigger exit on `sessionExpiresAt`. |
| `src/components/hud/CraftingStationModal.tsx` | New modal rendering sorted recipe groups (`Processed Materials`, `Tool Parts`, `Tools`), owned/required counts, and Craft buttons wired to `craft_recipe`. |
| `src/components/GameHud.tsx` | Wire `CraftingStationModal` when interacting with `CRAFTING_STATION`, show Scavenger World 2-minute countdown pill & expiry toast, and treat `toolKind === 'axe'` like `pickaxe` for tool HUD labels. |
| `tests/scavengerCatalog.test.ts` | Tests for IDs `1225–1240`, retired coal cleanup, `CRAFTING_STATION_RECIPES` order/math, and art registration. |
| `tests/scavengerWorld.test.ts` | Tests for deterministic streaming, negative coordinates, ground bounds `10–17`, max height `30`, tree clipping, persistent edits, proper-tool penalties, 50% drop rules, and gateway/session timers. |
| `tests/scavengerServer.test.ts` | Tests for `craft_recipe` atomicity, scroll blocking inside Scavenger World, first-join timer non-reset, gateway expiry, and Homeworld return keeping loot. |

---

### Task 1: Catalog IDs, Definitions, Crafting Recipes & Stale Coal Cleanup

**Files:**
- Modify: `src/game/catalogIds.ts`
- Modify: `src/game/catalogRecipes.ts`
- Modify: `src/game/catalog.ts`
- Modify: `src/game/worldGen.ts:897-914`
- Modify: `src/components/hud/inventoryItemMeta.ts:532-540`
- Test: `tests/scavengerCatalog.test.ts`

**Interfaces:**
- Produces:
  - `ToolKind` includes `'axe'`
  - `ITEM_IDS.CRAPPY_AXE` (`1225`), `CRAPPY_PICKAXE` (`1226`), `RAW_TREE` (`1227`), `FOLIAGE` (`1228`), `COAL_ORE` (`1229`), `STONE_PEBBLE` (`1230`), `TREE_LOGS` (`1231`), `COAL` (`1232`), `BASIC_SCAVENGER_SCROLL` (`1233`), `CRAFTING_STATION` (`1234`), `PROCESSED_WOOD` (`1235`), `WOODEN_STICKS` (`1236`), `SHARP_STONE` (`1237`), `CRAPPY_AXHEAD` (`1238`), `CRAPPY_PICKHEAD` (`1239`), `WOODEN_TOOL_HANDLE` (`1240`)
  - `CraftingRecipeCategory = 'processed_materials' | 'tool_parts' | 'tools'`
  - `CraftingStationRecipe { id: string; category: CraftingRecipeCategory; name: string; inputs: { itemId: number; qty: number }[]; outputItemId: number; outputQty: number }`
  - `CRAFTING_STATION_RECIPES: readonly CraftingStationRecipe[]`
  - `getSortedCraftingRecipes(): { category: CraftingRecipeCategory; label: string; recipes: CraftingStationRecipe[] }[]`

- [ ] **Step 1: Write the failing test `tests/scavengerCatalog.test.ts`**

Test assertions:
- All 16 new IDs (`1225–1240`) exist in `ITEM_IDS` and resolve to active entries in `CATALOG`.
- `CRAPPY_AXE` has `category: 'tool'`, `wearableSlot: 'hand'`, `toolKind: 'axe'`, `maxDurability: 40`, `stackLimit: 1`.
- `CRAPPY_PICKAXE` has `category: 'tool'`, `wearableSlot: 'hand'`, `toolKind: 'pickaxe'`, `maxDurability: 40`, `stackLimit: 1`.
- `RAW_TREE` has `collision: 'none'`, `transparent: true`; `FOLIAGE` has `transparent: true`.
- `COAL` is `category: 'material'` and its description references fuel / Furnace.
- Retired IDs (`130`, `200`, `790`, `830`) remain in `RETIRED_ITEM_IDS` and absent from `CATALOG`.
- `CRAFTING_STATION_RECIPES` has exact length `8` matching the spec's input/output counts (`1 TREE_LOGS → 1 PROCESSED_WOOD`, `1 PROCESSED_WOOD → 3 WOODEN_STICKS`, `4 STONE_PEBBLE → 1 SHARP_STONE`, `3 SHARP_STONE → 1 CRAPPY_AXHEAD`, `4 SHARP_STONE → 1 CRAPPY_PICKHEAD`, `2 WOODEN_STICKS → 1 WOODEN_TOOL_HANDLE`, `1 CRAPPY_PICKHEAD + 1 WOODEN_TOOL_HANDLE → 1 CRAPPY_PICKAXE`, `1 CRAPPY_AXHEAD + 1 WOODEN_TOOL_HANDLE → 1 CRAPPY_AXE`).
- `getSortedCraftingRecipes()` returns groups in order: `Processed Materials`, `Tool Parts`, `Tools`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/scavengerCatalog.test.ts`  
Expected: FAIL (missing `ITEM_IDS` / `CRAFTING_STATION_RECIPES`).

- [ ] **Step 3: Extend `ToolKind` and add `ITEM_IDS` `1225–1240` in `src/game/catalogIds.ts`**

Add `'axe'` to `ToolKind` (line `23`). Append the 16 new IDs under a clear comment block after `1224`.

- [ ] **Step 4: Add `CraftingStationRecipe`, `CRAFTING_STATION_RECIPES`, and `getSortedCraftingRecipes()` in `src/game/catalogRecipes.ts`**

Keep `RETIRED_ITEM_IDS` unchanged. Define the 8 exact recipes and sort groups by `['processed_materials', 'tool_parts', 'tools']` with labels `'Processed Materials'`, `'Tool Parts'`, `'Tools'`.

- [ ] **Step 5: Add the 16 `ItemDefinition` entries in `src/game/catalog.ts` and replace stale coal references**

Add all 16 entries to `CATALOG` (tools, `RAW_TREE`, `FOLIAGE`, `COAL_ORE`, materials including `COAL` described as Furnace fuel, `BASIC_SCAVENGER_SCROLL`, `CRAFTING_STATION`). Update `catalog.ts:5938` (`ORE_CHUNK_COAL` → `COAL_ORE`), `worldGen.ts:899,904,910` (`COAL_VEIN` / `ORE_CHUNK_COAL` → `ITEM_IDS.COAL_ORE`), and `inventoryItemMeta.ts:532` (`COAL_FUEL` → `ITEM_IDS.COAL` with role `'Furnace Fuel'` and badge `'Fuel for Furnaces'`).

- [ ] **Step 6: Run tests and typecheck**

Run: `npx tsx --test tests/scavengerCatalog.test.ts && npm run lint`  
Expected: PASS and 0 TS errors.

- [ ] **Step 7: Commit**

```bash
git add src/game/catalogIds.ts src/game/catalogRecipes.ts src/game/catalog.ts src/game/worldGen.ts src/components/hud/inventoryItemMeta.ts tests/scavengerCatalog.test.ts
git commit -m "feat(catalog): add scavenger tools, blocks, materials, crafting recipes, and clean stale coal refs"
```

---

### Task 2: Visual Assets, 30×30 Pixel Art & Hand-Wearable Tool Sprites

**Files:**
- Modify: `src/game/catalogArt30.ts`
- Modify: `src/game/wearableHandItemArt.ts`
- Test: `tests/catalogArt30.test.ts`
- Test: `src/game/wearableHandItemArt.test.ts`

**Interfaces:**
- Consumes: `ITEM_IDS` (`1225–1240`), `CATALOG` from `src/game/catalog.ts`
- Produces:
  - `drawCatalogItemRaw30`, `drawCatalogItem30`, and `drawCatalogItemRaw48` coverage for all 16 new IDs (`1225–1240`), each emitting `>= 10` in-bounds `fillRect` ops and `>= 3` distinct shading colors.
  - `WornHandItemVisualSpec`, `WornHandToolSlashVfxProfile`, and `getWornHandItemCanvas` registrations in `src/game/wearableHandItemArt.ts` for both `CRAPPY_AXE` and `CRAPPY_PICKAXE` (so equipped tools render on the player's front hand and play swing/slash arcs matching existing pickaxes).
  - Non-full-tile `RAW_TREE` trunk sprite (transparent side columns) and `FOLIAGE` leaf-cluster canopy sprite (transparent edge gaps) so logical trees layer cleanly over the sky backdrop.

- [ ] **Step 1: Extend `tests/catalogArt30.test.ts` and `src/game/wearableHandItemArt.test.ts` with assertions for `1225–1240`**

Add targeted assertions verifying:
- `CATALOG[ITEM_IDS.RAW_TREE]` emits ops strictly inside an inner vertical trunk band (transparent outer columns, i.e., `minX > 0` and `maxX < CATALOG_TEX30_SIZE`).
- `CATALOG[ITEM_IDS.FOLIAGE]` leaves at least one corner pixel transparent (non-solid square silhouette).
- `getWornHandItemSpec`, `isWornHandSwingTool`, and `getWornHandToolSlashVfxProfile` return valid non-null entries for both `CRAPPY_AXE` and `CRAPPY_PICKAXE`.
- Existing global loop in `tests/catalogArt30.test.ts` checks all 16 IDs (`>= 10` ops, `>= 3` unique colors, strictly inside `0..30` bounds, and `drawCatalogItemRaw48` succeeds).

- [ ] **Step 2: Run art tests to verify they fail**

Run: `npx tsx --test tests/catalogArt30.test.ts src/game/wearableHandItemArt.test.ts`  
Expected: FAIL on missing handlers for `1225–1240` and missing worn hand specs for `CRAPPY_AXE` / `CRAPPY_PICKAXE`.

- [ ] **Step 3: Implement 30×30 / 48×48 pixel art in `src/game/catalogArt30.ts`**

Follow existing palette & helper conventions, giving every item a crisp multi-tone silhouette with highlights, midtones, and shadows (`>= 3` colors, `>= 10` ops):
- **Tools:**
  - `CRAPPY_AXE` (`1225`): rough angled timber handle (`#8a5a32` / `#5c391d`), frayed twine wrap (`#cbb389`), crude single-bit chipped stone blade (`#8e99a4` / `#59636d` / `#b9c3cc`).
  - `CRAPPY_PICKAXE` (`1226`): rough angled timber handle, twine lashing, uneven twin-prong chipped stone pick head.
- **World blocks & trees:**
  - `RAW_TREE` (`1227`): **non-full-tile** vertical bark trunk spanning roughly `x = 8..21` (`y = 0..29` tileable vertically) with dark bark grooves, knot ring, and sunlit left highlight; transparent sides so sky shows behind it.
  - `FOLIAGE` (`1228`): rounded/layered leaf cluster (`#2e7d32` shadow, `#43a047` mid, `#76c442` highlight, `#1b5e20` deep underside) with small transparent edge gaps for natural canopies.
  - `COAL_ORE` (`1229`): dark grey-slate host rock (`#596068` / `#3e444b`) studded with glossy obsidian-charcoal coal seams (`#181b20` / `#2c323b` / `#505a68` specular flecks).
  - `CRAFTING_STATION` (`1234`): sturdy wooden workbench with dark legs, recessed plank apron, top 3×3 crafting grid inlay, mini mallet & saw silhouette on the corner.
- **Raw & processed materials / tool parts:**
  - `STONE_PEBBLE` (`1230`): cluster of 2–3 rounded river/quarry pebbles in cool grey tones with crisp top specular pixels.
  - `TREE_LOGS` (`1231`): stacked pair of cut timber logs showing warm bark sides and ringed end-grain faces.
  - `COAL` (`1232`): faceted jagged black-charcoal fuel lump with subtle slate-blue edge glint and tiny warm ember/fuel highlight motif.
  - `PROCESSED_WOOD` (`1235`): clean beveled stack of planed light-oak lumber planks.
  - `WOODEN_STICKS` (`1236`): neat diagonal bundle of 3 tapered wooden sticks tied with a cord band.
  - `SHARP_STONE` (`1237`): triangular knapped flint/stone shard with bright beveled cutting edge.
  - `CRAPPY_AXHEAD` (`1238`): detached chipped stone axe head with central socket hole and rough bevel.
  - `CRAPPY_PICKHEAD` (`1239`): detached twin-tipped chipped stone pick head with central lashing groove.
  - `WOODEN_TOOL_HANDLE` (`1240`): shaped ergonomic timber shaft with wrapped grip band and top socket notch.
- **Consumable:**
  - `BASIC_SCAVENGER_SCROLL` (`1233`): rolled parchment scroll tied with a weathered moss-green ribbon and glowing teal wax seal/glyph.

- [ ] **Step 4: Register `CRAPPY_AXE` and `CRAPPY_PICKAXE` in `src/game/wearableHandItemArt.ts`**

Following the exact 3-table pattern used by `WOODEN_BRANCHAXE` (lines `107`, `371`, `889`):
1. Add `WornHandItemVisualSpec` entries with natural grip pivot positions and hand-tool dimensions.
2. Add `WornHandToolSlashVfxProfile` entries (muted stone/dust slash arc tint so they feel appropriately starter-tier).
3. Add pixel-canvas drawing routines for `getWornHandItemCanvas` matching the `catalogArt30.ts` silhouettes.

- [ ] **Step 5: Run art tests and typecheck**

Run: `npx tsx --test tests/catalogArt30.test.ts src/game/wearableHandItemArt.test.ts && npm run lint`  
Expected: PASS and 0 TS errors.

- [ ] **Step 6: Commit**

```bash
git add src/game/catalogArt30.ts src/game/wearableHandItemArt.ts tests/catalogArt30.test.ts src/game/wearableHandItemArt.test.ts
git commit -m "feat(art): add 30x30/48x48 pixel art and worn hand tool sprites for scavenger catalog"
```

---

### Task 3: Streaming Basic Scavenger World Module (`src/game/scavengerWorld.ts`)

**Files:**
- Create: `src/game/scavengerWorld.ts`
- Test: `tests/scavengerWorld.test.ts`

**Interfaces:**
- Consumes: `ITEM_IDS`, `CATALOG` from `src/game/catalog.ts`
- Produces:
  - Constants: `SCAVENGER_WORLD_HEIGHT = 30`, `SCAVENGER_MIN_GROUND_HEIGHT = 10`, `SCAVENGER_MAX_GROUND_HEIGHT = 17`, `SCAVENGER_BUFFER_MARGIN = 24`, `SCAVENGER_GATEWAY_TTL_MS = 60_000`, `SCAVENGER_SESSION_TTL_MS = 120_000`, `SCAVENGER_WRONG_TOOL_MULTIPLIER = 4.5`
  - Types:
    - `ScavengerColumn { fg: Uint16Array; bg: Uint16Array }` (length `30`)
    - `ScavengerGateway { sessionId: string; seed: number; tileX: number; tileY: number; createdAt: number; gatewayExpiresAt: number; sessionExpiresAt: number | null; originX: number; originY: number }`
  - Functions:
    - `createScavengerWorld(seed: number): ScavengerWorld`
    - `ensureColumns(world: ScavengerWorld, minX: number, maxX: number): void`
    - `getScavengerTile(world: ScavengerWorld, x: number, y: number): { fg: number; bg: number }`
    - `setScavengerTile(world: ScavengerWorld, x: number, y: number, fg: number, bg?: number): void`
    - `getScavengerGroundY(world: ScavengerWorld, x: number): number`
    - `getScavengerMiningMultiplier(tileId: number, toolItemId: number): number`
    - `rollScavengerDrop(tileId: number, rng?: () => number): { itemId: number; qty: number } | null`
    - `isGatewayActive(gateway: ScavengerGateway, now: number): boolean`
    - `isSessionActive(gateway: ScavengerGateway, now: number): boolean`

- [ ] **Step 1: Write failing tests in `tests/scavengerWorld.test.ts`**

Test assertions:
- Determinism: two `createScavengerWorld(42)` instances generate identical columns for `x` in `[-100, 100]`.
- Ground bounds: across `x` in `[-200, 200]`, terrain height above `y = 29` is strictly within `10..17` and `y = 29` is always `ITEM_IDS.BEDROCK`.
- Tree validity & clipping: every `RAW_TREE` tile sits on ground or another `RAW_TREE`, never spawns out of `0..29`, and crowns use `FOLIAGE` clipped to `y >= 0`.
- Persistent edits: `setScavengerTile(world, 50, 15, ITEM_IDS.AIR)` persists after calling `ensureColumns(world, -50, 100)`.
- `ensureColumns` generates all columns in `[minX, maxX]` without gaps.
- `getScavengerMiningMultiplier`:
  - `RAW_TREE` with `CRAPPY_AXE` → `1`; with `FIST` or `CRAPPY_PICKAXE` → `4.5` (`>= 4`).
  - `GP_ROCK` / `COAL_ORE` with `CRAPPY_PICKAXE` → `1`; with `FIST` or `CRAPPY_AXE` → `4.5` (`>= 4`).
  - Decorative block (e.g. `GP_DIRT`, `GP_GRASS`) with `FIST` → `1`.
- `rollScavengerDrop`:
  - `GP_ROCK` returns `{ itemId: STONE_PEBBLE, qty: 1 }` when `rng() < 0.5`, else `null`.
  - `RAW_TREE` returns `{ itemId: TREE_LOGS, qty: 1 }` when `rng() < 0.5`, else `null`.
  - `COAL_ORE` returns `{ itemId: COAL, qty: 1 }` when `rng() < 0.5`, else `null`.
  - Any other tile (e.g. `GP_DIRT`, `FOLIAGE`) always returns `null` even when `rng() === 0`.
- Timers: `isGatewayActive` flips `false` at `createdAt + 60_000`; `isSessionActive` returns `false` when `sessionExpiresAt !== null && now >= sessionExpiresAt`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/scavengerWorld.test.ts`  
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/game/scavengerWorld.ts`**

Use a deterministic hash PRNG keyed on `(seed, columnX)` for column height, strata (grass/dirt/soil surface, stone/gravel/cobble visual variety, occasional `COAL_ORE` veins and `GP_ROCK` outcrops), and rare trees (~6% eligible columns with spacing rule) placing `RAW_TREE` trunk (3–5 tiles) + `FOLIAGE` crown.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/scavengerWorld.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/scavengerWorld.ts tests/scavengerWorld.test.ts
git commit -m "feat(scavenger): add streaming column world generator, mining penalty, drop rules, and timers"
```

---

### Task 4: Solo Host Actions (Crafting, Scroll Gateway, Session Timer & Mining)

**Files:**
- Modify: `src/game/offline/localVirtualServer.ts`
- Test: `tests/scavengerServer.test.ts`

**Interfaces:**
- Consumes: `CRAFTING_STATION_RECIPES` (`src/game/catalogRecipes.ts`), `scavengerWorld.ts` helpers
- Produces host action handlers / methods on `LocalVirtualServer`:
  - `craftRecipe(recipeId: string)`: validates recipe & all ingredient counts atomically, deducts inputs, grants output.
  - `useScavengerScroll(tileX: number, tileY: number, now?: number)`: rejects if already in Scavenger World (no scroll consumed), consumes `1 × BASIC_SCAVENGER_SCROLL`, creates `ScavengerGateway` with `gatewayExpiresAt = now + 60_000`.
  - `enterScavengerGateway(sessionId: string, now?: number)`: rejects if missing/expired gateway; sets `sessionExpiresAt = now + 120_000` on **first join only**; returns active `ScavengerWorld` & spawn coords.
  - `exitScavengerWorld(reason: 'timeout' | 'manual')`: returns player to Homeworld `(originX, originY)` keeping all collected loot.
  - `scavengerPunchTile(x: number, y: number, toolItemId: number, now?: number)`: checks `isSessionActive`, applies `getScavengerMiningMultiplier` to break hits, clears tile and rolls `rollScavengerDrop` on break.

- [ ] **Step 1: Write failing tests in `tests/scavengerServer.test.ts`**

Test assertions (covering Review Focus #1, #2, #3):
- `craftRecipe('processed_wood')` consumes `1 TREE_LOGS` and grants `1 PROCESSED_WOOD`.
- `craftRecipe('crappy_axe')` fails atomically when missing `CRAPPY_AXHEAD` or `WOODEN_TOOL_HANDLE` (inventory unchanged).
- `craftRecipe('unknown')` fails cleanly.
- `useScavengerScroll` consumes `1` scroll and creates a gateway expiring in `60_000` ms.
- Calling `useScavengerScroll` while inside a Scavenger World fails without consuming a scroll.
- `enterScavengerGateway` sets `sessionExpiresAt = firstJoin + 120_000`; exiting and re-entering 10s later before gateway expiry preserves the exact original `sessionExpiresAt`.
- `enterScavengerGateway` fails once `now >= gatewayExpiresAt`.
- Mining `COAL_ORE` with `CRAPPY_PICKAXE` breaks faster than with `FIST`, grants `COAL` on 50% roll, and keeps all loot in inventory when `exitScavengerWorld('timeout')` returns to Homeworld.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/scavengerServer.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Implement host actions in `src/game/offline/localVirtualServer.ts`**

Add ephemeral in-memory `activeScavengerGateway` / `activeScavengerWorld` state alongside existing `solo_profile_v1` / `solo_world_v1` inventory persistence. Keep default `punch_tile` untouched.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/scavengerServer.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/offline/localVirtualServer.ts tests/scavengerServer.test.ts
git commit -m "feat(server): add crafting station, scavenger scroll gateway, and session lifecycle actions"
```

---

### Task 5: Crafting Station Modal, HUD & Engine Integration

**Files:**
- Create: `src/components/hud/CraftingStationModal.tsx`
- Modify: `src/components/GameHud.tsx`
- Modify: `src/game/engine.ts`
- Test: `tests/scavengerCatalog.test.ts` (smoke/logic) + `npm run test:fast` + `npm run lint`

**Interfaces:**
- Consumes: `getSortedCraftingRecipes()`, `LocalVirtualServer` actions, `ensureColumns`, `getScavengerTile`, `isGatewayActive`, `isSessionActive`
- Produces:
  - `CraftingStationModal` displaying grouped/sorted recipe tabs or sections (`Processed Materials`, `Tool Parts`, `Tools`), ingredient counts (`owned / required`), disabled state when missing ingredients, and Craft button calling `onCraft(recipeId)`.
  - `engine.ts` recognizes `toolKind === 'axe'` as break tool alongside `FIST` and `pickaxe`; renders temporary Scavenger Gateway portal + remaining seconds badge; switches tile lookups/physics bounds to `ScavengerWorld` when active and calls `ensureColumns(minVisibleX - 24, maxVisibleX + 24)` every frame; auto-exits when `sessionExpiresAt` is reached.
  - `GameHud.tsx` opens `CraftingStationModal` when interacting with `CRAFTING_STATION`, displays a compact 2-minute countdown pill while inside a Scavenger World, and shows a brief expiry toast on return.

- [ ] **Step 1: Create `src/components/hud/CraftingStationModal.tsx`**

Use existing modal styling (`AlteriaWindow` / `WindowCloseButton` pattern) so it visually matches the game HUD. Render recipes grouped by `getSortedCraftingRecipes()`.

- [ ] **Step 2: Wire `toolKind === 'axe'`, gateway portal visuals/countdown, and Scavenger column streaming in `src/game/engine.ts`**

Update the `toolKind === 'pickaxe'` checks (lines ~789, 798, 2537, 3025, 3166, 5109, 5873) to include `toolKind === 'axe'`. Render the temporary Scavenger Gateway as an animated swirling emerald/teal rift archway on the ground at `(tileX, tileY)` with a subtle floating pixel countdown pill above it (`Xs` remaining, warning amber under `15s`). When inside a Scavenger World, call `ensureColumns(camMinX - SCAVENGER_BUFFER_MARGIN, camMaxX + SCAVENGER_BUFFER_MARGIN)` each frame and auto-exit when `sessionExpiresAt` is reached.

- [ ] **Step 3: Wire `CraftingStationModal`, scroll consumption, and Scavenger countdown HUD in `src/components/GameHud.tsx`**

Connect `CRAFTING_STATION` interaction to `CraftingStationModal`, `BASIC_SCAVENGER_SCROLL` use to `useScavengerScroll`, and gateway interaction to `enterScavengerGateway`.

- [ ] **Step 4: Run full verification**

Run: `npm run lint && npm run test:fast`  
Expected: 0 TypeScript errors and all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/hud/CraftingStationModal.tsx src/components/GameHud.tsx src/game/engine.ts
git commit -m "feat(ui): add Crafting Station modal, scavenger gateway rendering, and streaming world integration"
```

---

## Self-Review Check
- **Spec coverage:** All 16 items (`1225–1240`), stale retired coal cleanup, `Raw Tree` non-full-tile & `Foliage` textures, `Coal` as Furnace fuel, Crafting Station with all 8 exact sorted recipes, `Basic Scavenger Scroll` 1-min gateway, 2-min first-join timeout, `height: 30` / ground `10–17`, `BUFFER_MARGIN = 24` streaming, 4–5× wrong-tool penalty, 50% drops for Stone/Raw Tree/Coal Ore only, and solo offline host scope are all mapped to Tasks 1–5.
- **Type consistency:** `ITEM_IDS`, `ToolKind`, `CraftingStationRecipe`, `ScavengerWorld`, `ScavengerGateway`, and `LocalVirtualServer` methods match identically across Tasks 1–5.
- **Review Focus:** All 5 failure modes have explicit assertions in Tasks 3–4.
