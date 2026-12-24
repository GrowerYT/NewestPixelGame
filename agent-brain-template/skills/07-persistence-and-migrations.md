# Deep Skill 07: Persistence, Databases, Caching & Save Compatibility

> Covers: Public/Private Data Split, Security Rules/ORMs, Quota-Aware Caching, Backward-Compatible Hydration.

---

## 1. Data Modeling & Boundary Enforcement
- **Public vs. Private Split:** Separate public non-PII profiles/feeds from private PII, credentials, wallets, and sensitive account docs cleanly.
- **NoSQL / Security Rules (if used):** Enforce default-deny at root, strict authentication, ownership checks, field type/size bounds, and explicit field whitelists (`hasOnly(...)` / `affectedKeys().hasOnly(...)`). Update rules and schema blueprints in lockstep with code changes.
- **Relational SQL / ORM (if used):** Use typed schemas, parameterized queries, and explicit migrations.
- **Write-Behind Caching:** Batch/coalesce high-frequency state writes on timers and shutdown hooks rather than writing to the database on every tick or frame.

## 2. Backward-Compatible Lazy Hydration (Zero Migration Crashes)
- Existing user accounts and saved records exist across older schema versions.
- Whenever adding a new field to a persisted model:
  1. Mark it optional or defaulted in shared DTO types.
  2. Populate explicit safe fallback defaults inside read/hydration helpers (`hydrateDefaults`).
  3. Map any retired/renamed IDs or enum values non-destructively on load.

## 3. Cleanup & Live Data Hygiene
- Never store PII (emails, tokens, private balances) in public collections or leaderboards.
- Never leave synthetic test accounts or temporary test records in local storage, disk, SQL, or cloud databases.
