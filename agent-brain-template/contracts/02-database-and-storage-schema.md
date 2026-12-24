# Contract 02: Database & Storage Schema (`/.agent/contracts/02-database-and-storage-schema.md`)

> `Project Status: UNCONFIGURED` | `Last-Verified: YYYY-MM-DD` | **Sources:** `[UNSET — Populate via RECONSTRUCT{ / MEM{ sync]`

---

## 1. Primary Database / Document Store
- **Engine:** `[UNSET — e.g., Firestore | PostgreSQL + Drizzle | SQLite | localStorage]`
- **Global Security Posture:** `[UNSET — e.g., Default-deny rules, strict field whitelists, RBAC checks]`

| Collection / Table | Entity | Access & Key Constraints |
|---|---|---|
| `[UNSET]` | `[Populate via RECONSTRUCT{ or MEM{ sync]` | `[Ownership, PII isolation, bounds]` |

---

## 2. Secondary / Cache Layers *(If Applicable)*
- `[UNSET — e.g., In-memory write-behind cache, localStorage preferences]`

---

## 3. Hydration & Compatibility Guarantees
- Read/hydration helpers MUST default every newly added field safely for older saved records.
- Security rule whitelists and ORM schemas MUST be updated in lockstep with code changes.
