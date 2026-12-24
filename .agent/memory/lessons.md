# Lessons Learned & Permanent Guardrails (`/.agent/memory/lessons.md`)

> Institutional mistake & discovery memory (`L-###`). Checked automatically before planning, building, or debugging so subtle traps are never hit twice.
> Statuses: `ACTIVE` | `OBSOLETE`

---

- **[L-001]** `ACTIVE` | *System Instructions* | **Symptom:** Custom instructions exceeding 24 KB truncate mid-sentence -> **Root Cause:** Platform enforces hard 24 KB cap -> **Guardrail:** Keep System Instructions prompt as a compact Bootloader (<8 KB) and store deep files under `/.agent/`. *(Ref: `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`)*
- **[L-002]** `ACTIVE` | *Docs vs. Live Code* | **Symptom:** Relying on older static docs led to wrong paths -> **Root Cause:** Static docs drift when code evolves -> **Guardrail:** Always apply Truth Hierarchy (`Inspected Live Source Code` > `/.agent/memory/`) and run `MEM{ sync` after refactors. *(Ref: `src/game/catalogIds.ts`)*
- **[L-003]** `ACTIVE` | *Production Asset Pruning* | **Symptom:** New sprite PNGs placed in `public/assets/aistudio/` can disappear in production `dist/` -> **Root Cause:** `vite.config.ts` (`alteria-sprite-asset-pipeline`) prunes unreferenced dumps -> **Guardrail:** Always register runtime sprites in `ACTIVE_AISTUDIO_SPRITES` or reference them inside `src/`. *(Ref: `vite.config.ts`)*
- **[L-004]** `OBSOLETE` | *Firestore Field Whitelists* — Firestore security rules and backend sync are retired in favor of offline single-player IndexedDB storage (`alteria_offline_local_v1`).
