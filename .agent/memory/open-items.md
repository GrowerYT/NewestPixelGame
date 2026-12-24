# Open Items, Assumptions, Known Issues & Tech Debt (`/.agent/memory/open-items.md`)

> Atomic ID-addressable tracker (`O-###`). Manage cleanly via `MEM{`.
> Statuses: `OPEN` | `ASSUMPTION` | `KNOWN_BUG` | `RESOLVED`

---

- **[O-001]** `RESOLVED` | *Security / Admin API* — Legacy multi-player admin REST routes removed in favor of offline single-player architecture.
- **[O-002]** `OPEN` | *Docs Drift* — `docs/SYSTEM_INSTRUCTIONS.md` contains minor outdated references to legacy multi-player modules. Left untouched per `[E-007]`. *(Ref: `docs/SYSTEM_INSTRUCTIONS.md`)*
- **[O-003]** `OPEN` | *User Custom Prompt* — Copy the v5.0 Bootloader XML block from `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md` into your AI Studio Custom System Instructions settings to eliminate the 24 KB truncation and activate `KEYWORD{` syntax permanently. *(Ref: `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`)*
