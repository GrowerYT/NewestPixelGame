# Exclusions & Locked Boundaries (`/.agent/memory/exclusions.md`)

> Atomic ID-addressable rules for what MUST NOT be changed, added, or re-suggested (`E-###`). Manage cleanly via `MEM{`.
> Statuses: `LOCKED` | `LIFTED`

---

- **[E-001]** `LOCKED` | *Build Isolation* — `/.agent/` is strictly for the AI Agent and user reference; NEVER import, serve, or bundle any file from `/.agent/` into client `src/`, server runtime, or production build output.
- **[E-002]** `LOCKED` | *Approval Gate* — No keyword (`AUTO{`, `BUILD{`, `OP3{`, `MEM{`) or skill may ever bypass the L7 Mandatory Approval Gate before writing files, registries, schemas, rules, or memory.
- **[E-003]** `LOCKED` | *Live Session & DB Hygiene* — Never kick active live user sessions during automated verification and never leave synthetic test accounts or temporary test records in local storage, disk, SQL, or cloud databases.
- **[E-004]** `LOCKED` | *Clean User UI* — Never render internal telemetry, debug logs, or system status indicators inside user-facing UI.
- **[E-005]** `LOCKED` | *Browser Popups* — Never use `window.alert`, `window.confirm`, or `window.open` (iFrame environment constraint).
