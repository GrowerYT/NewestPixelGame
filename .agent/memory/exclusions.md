# Exclusions & Locked Boundaries (`/.agent/memory/exclusions.md`)

> Atomic ID-addressable rules for what MUST NOT be changed, added, or re-suggested (`E-###`). Manage cleanly via `MEM{`.
> Statuses: `LOCKED` | `LIFTED`

---

- **[E-001]** `LOCKED` | *Build Isolation* — `/.agent/` is strictly for the AI Agent and user reference; NEVER import, serve, or bundle any file from `/.agent/` into client `src/`, server runtime, or production `dist/`.
- **[E-002]** `LOCKED` | *Approval Gate* — No keyword or skill may ever bypass the L7 Mandatory Approval Gate before writing files, registries, schemas, rules, or memory.
- **[E-003]** `LOCKED` | *Catalog ID Stability* — Never renumber or reuse shipped numeric `ITEM_IDS` in `src/game/catalogIds.ts` (breaks existing player inventories and saved RLE worlds).
- **[E-004]** `LOCKED` | *IndexedDB Solo Save Integrity* — Never corrupt or wipe local offline saves (`alteria_offline_local_v1`) during automated verification; preserve user profile and Homeworld progress.
- **[E-005]** `LOCKED` | *Clean Player UI* — Never render internal telemetry, debug logs, or system status indicators inside player-facing UI.
- **[E-006]** `LOCKED` | *Browser Popups* — Never use `window.alert`, `window.confirm`, or `window.open` (iFrame environment constraint).
- **[E-007]** `LOCKED` | *Runtime Docs Untouched* — Do not modify `docs/SYSTEM_INSTRUCTIONS.md` unless explicitly requested by the user.
