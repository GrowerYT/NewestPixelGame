# Runbook 02: Adding a Data Entity, Catalog Item, Recipe, or Content Pack

> Complete zero-miss vertical checklist for structured content, items, schemas, transformations, and store/catalog additions.

---

1. **Assign Stable IDs (Zero Circular Imports):**
   - Place canonical IDs in the leaf ID registry matching existing numeric/string conventions. Never renumber shipped IDs.
2. **Register Core Definition:**
   - Populate exact user-supplied names, descriptions, categories, rarities/tiers, costs, outputs, and constraints verbatim.
3. **Transformations, Store & Legacy Migrations:**
   - Register crafting/conversion recipes, store packs, or achievements in their dedicated catalog modules.
   - Add retired/renamed ID mappings if replacing older entries.
4. **Interactive Behavior & Filtering:**
   - Register context actions/interactions and verify filter tabs/compartments classify the new entry into the expected UI bucket.
5. **Visual Icon / Asset:**
   - Add crisp icon/thumbnail rendering and confirm fallback handling.
6. **Server Authority & Config:**
   - Ensure server handlers read authoritative prices/drops/recipes from server catalogs (never client payloads).
   - Expose tunable constants in validated config if live tuning is desired.
7. **Verify:**
   - Validate ID uniqueness, zero circular imports, hydration defaults, unit tests, `lint`, and `build`.
