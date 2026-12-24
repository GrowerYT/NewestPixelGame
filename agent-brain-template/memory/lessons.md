# Lessons Learned & Permanent Guardrails (`/.agent/memory/lessons.md`)

> Institutional mistake & discovery memory (`L-###`). Checked automatically before planning, building, or debugging so subtle traps are never hit twice.
> Statuses: `ACTIVE` | `OBSOLETE`

---

- **[L-001]** `ACTIVE` | *System Instructions* | **Symptom:** Oversized custom system instructions exceeding ~24 KB truncate silently mid-rule -> **Root Cause:** Platform enforces a strict size cap on custom instructions -> **Guardrail:** Keep the System Instructions prompt as a compact Bootloader (<8 KB) and store all deep workflows, skills, logic, contracts, and memory under `/.agent/`. *(Ref: `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`)*
- **[L-002]** `ACTIVE` | *Docs vs. Live Code* | **Symptom:** Relying on static/older docs can mislead paths, enum literals, and service names after refactors -> **Root Cause:** Static docs drift when code evolves -> **Guardrail:** Always apply the Truth Hierarchy (`Inspected Live Source Code` > `/.agent/memory/`) and run `MEM{ sync` periodically after refactors. *(Ref: `/.agent/logic/04-memory-and-truth-protocol.md`)*
