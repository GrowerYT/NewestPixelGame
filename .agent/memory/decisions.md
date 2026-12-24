# Confirmed Decisions Log (`/.agent/memory/decisions.md`)

> Atomic ID-addressable decisions (`D-###`). Manage cleanly via `MEM{`.
> Statuses: `CONFIRMED` | `SUPERSEDED by D-###`

---

- **[D-001]** `CONFIRMED` | *Agent Architecture* — Agent-only brain lives in `/.agent/`, isolated from game runtime/builds, paired with a compact v5.0 Bootloader System Instructions prompt (`/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`). *(Ref: `/.agent/MANIFEST.md`)*
- **[D-002]** `CONFIRMED` | *Keyword Syntax* — All workflow and execution control triggers use start-of-message `KEYWORD{` syntax. *(Ref: `/.agent/logic/01-approval-and-scope.md`)*
- **[D-003]** `CONFIRMED` | *Universal Router* — `AUTO{` analyzes user prompt & vision, routes to best workflow or compiles custom steps, strictly enforcing the L7 Mandatory Approval Gate. *(Ref: `/.agent/logic/06-universal-router.md`)*
- **[D-004]** `CONFIRMED` | *Memory Ergonomics* — `MEM{` provides fast read-only memory lookup and compact diff confirmation. *(Ref: `/.agent/logic/04-memory-and-truth-protocol.md`)*
- **[D-005]** `CONFIRMED` | *Dual-Layer Skills* — Pairs wide-variety 125+ micro-skills (`00-broad-library.md`) with 10 deep Alteria domain playbooks. *(Ref: `/.agent/skills/00-broad-library.md`)*
- **[D-006]** `SUPERSEDED by D-011` | *Modular Server Domains* — Previously server domains; now offline single-player architecture (`LocalVirtualServer` + IndexedDB).
- **[D-007]** `CONFIRMED` | *Mobile-First UI* — All HUD, Hub, and Marketplace panels support both Portrait and Landscape orientations. *(Ref: `docs/SYSTEM_INSTRUCTIONS.md`)*
- **[D-008]** `SUPERSEDED by D-011` | *Legacy Save Hydration* — Replaced by `LocalVirtualServer` legacy save migration and sanitization in `src/game/offline/localVirtualServer.ts`.
- **[D-009]** `CONFIRMED` | *Live Modular Character Avatar Parity* — Wearables and auras render consistently across live canvas and UI avatar stages. *(Ref: `src/game/playerSpriteHD.ts`)*
- **[D-010]** `CONFIRMED` | *User Manual* — Maintain human-facing quick-reference command manual at `/.agent/USER_MANUAL.md`. *(Ref: `/.agent/USER_MANUAL.md`)*
- **[D-011]** `CONFIRMED` | *Offline Single-Player Solo Engine* — Alteria runs as an offline single-player sandbox with zero server/NPC dependency, backed by IndexedDB (`alteria_offline_local_v1`) and `LocalVirtualServer`. *(Ref: `src/game/offline/localVirtualServer.ts`)*
- **[D-012]** `CONFIRMED` | *Homeworld v2 Redesign* — Centered `28×26` T1 starter layout expanding symmetrically outward and downward across 25 tiers; Entrance Portal stands directly on floor-mounted `WORLD_CORE` (opening the Homeworld Overview console on tap/wrench); flat starter terrain (grass top, dirt subsoil, stone, bottom lava). *(Ref: `src/game/homeworld.ts`)*
- **[D-013]** `CONFIRMED` | *20 Custom Crops & Fertilizers* — Shipped 20 progressive Farmer's Market crops (`1000..1083`) with upgraded botanical artwork and 2 active fertilizers (`FERTILIZER_RAPID_BLOOM`, `FERTILIZER_BOUNTIFUL`). *(Ref: `src/game/catalog.ts`, `src/game/cropArt.ts`)*
- **[D-014]** `CONFIRMED` | *Hub Marketplace* — Full-screen visual experience interface with 4 storefronts (Farmer's Market, World Utilities, Equipment Smithy, Adventure Tradesman) wired to real persisted state. *(Ref: `src/components/hub/HubMarketplacePage.tsx`)*
