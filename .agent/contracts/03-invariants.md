# Contract 03: Unbreakable Alteria Invariants (`/.agent/contracts/03-invariants.md`)

> `Last-Verified: 2026-12-24` | **Sources:** `src/game/constants.ts`, `src/game/catalogIds.ts`, `src/game/homeworld.ts`, `vite.config.ts`

---

## 1. World & Physics Constants (`src/game/constants.ts`)
- **Tile & View Scale:** `TILE_SIZE = 60` px | `DEFAULT_VIEW_SCALE = 1.5` | Zoom range `0.75..2.25`.
- **Player Model & Contoured Outline:**
  - `PLAYER_MODEL_SCALE = 1.15`, outer frame `55×119` px (`PLAYER_WIDTH = 55`, `PLAYER_HEIGHT = 119`).
  - `yOffset 0..35` (`PLAYER_VISUAL_TOP_OFFSET = 35`) is overhead Nameplate air space and **NEVER collides**.
  - `yOffset 35..119` (`84px` rendered character height) uses 4 contoured half-width bands: `head_crown` (`13`), `head` (`16`), `torso_arms` (`18`), `legs_feet` (`18`).
- **Physics:** `MOVE_ACCEL = 1280`, `MOVE_DECEL = 1480`, `MAX_RUN_SPEED = 228`, `GRAVITY = 1480`, `MAX_FALL_SPEED = 820`, `JUMP_VELOCITY = -769`, `COYOTE_TIME = 0.1`, `JUMP_BUFFER_TIME = 0.12`.

## 2. Homeworld v2 Invariants (`src/game/homeworld.ts`)
- **Starter Layout:** Centered `28×26` T1 starter layout (`21` build width + `7`-wide system strip).
- **Core Plaza:** Entrance Portal (`1×2`) stands directly on floor-mounted `WORLD_CORE` at `y = 10`. Tapping or wrenching the World Core opens the Homeworld Overview console directly.
- **Expansion:** Size upgrades (`1` to `25`) expand buildable land symmetrically left/right (`deltaX`) and downward toward bedrock (`GP_LAVA` row above 6 bedrock rows).

## 3. Inventory & Progression Constants (`src/game/constants.ts`)
- **Backpack:** Base `MAX_INVENTORY_SLOTS = 20`, upgradable in steps of `5` up to `MAX_UPGRADED_INVENTORY_SLOTS = 50`.
- **Wardrobe:** `MAX_WARDROBE_SLOTS = 50` | `MAX_INVENTORY_STACK = 500`.

## 4. Asset & Build Invariants (`vite.config.ts`)
- Active PNG sprite sheets in `public/assets/aistudio/` MUST be listed in `ACTIVE_AISTUDIO_SPRITES` or referenced via `/assets/aistudio/<file>` in `src/` so `alteria-sprite-asset-pipeline` preserves them in `dist/`.
- `/.agent/` sits outside `src/` and `public/` and MUST NEVER be bundled into `dist/`.
- Dev server runs on port `3000` with HMR controlled by `DISABLE_HMR`.
