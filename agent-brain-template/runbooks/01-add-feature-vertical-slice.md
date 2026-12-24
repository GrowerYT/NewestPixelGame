# Runbook 01: Adding a Vertical Feature, Interactive Module, or Visual Entity

> Complete zero-miss vertical checklist so new interactive features, items, or visual entities integrate across every layer without orphaned gaps.

---

1. **Assign Stable Identifiers (Leaf Module):**
   - Pick unused canonical IDs/enums in the project's leaf ID module. Never reuse or renumber shipped IDs.
2. **Define Core Domain Metadata & Rules:**
   - Register properties, categories, tiers, costs, permissions, and pure rule helpers (`isEligible`, compartment/filter classification).
3. **Visuals, Icons & Cross-Surface Parity:**
   - Create/register the icon, thumbnail, sprite, or component preview.
   - Verify identical rendering across every surface where the entity appears (main view, editor/wardrobe, detail drawer, public profile).
4. **Build Asset Pipeline Registration (if using external media/sheets):**
   - Verify production builds keep and hash-cache the asset (never silently pruned).
5. **Server Authority, Persistence & Hydration:**
   - Implement server-side validation, bounds checking, and atomic state updates.
   - Add safe fallback defaults in read/hydration helpers so legacy saved records load cleanly.
6. **UI, Mobile Portrait/Landscape & Admin Oversight:**
   - Wire into compartmentalized UI tabs/drawers (desktop + Portrait + Landscape mobile) and admin/moderation tools if applicable.
7. **Verify:**
   - Run colocated unit tests, `lint`, `build`, and interactive/visual checks where UI changed.
