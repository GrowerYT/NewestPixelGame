# Contract 03: Unbreakable Project Invariants (`/.agent/contracts/03-invariants.md`)

> `Project Status: UNCONFIGURED` | `Last-Verified: YYYY-MM-DD` | **Sources:** `[UNSET — Populate via SPEC{ / RECONSTRUCT{ / MEM{ sync]`

---

## 1. Core Domain & Math Invariants
- `[UNSET — e.g., Grid dimensions, physics constants, precision/rounding rules, rate caps]`

## 2. Limits, Capacities & Progression Invariants
- `[UNSET — e.g., Max items, max payload sizes, pagination caps, unstackable instance rules]`

## 3. Canonical Enum / Slot Registries
- `[UNSET — Lock exact string literals and union types that stored data depends on]`

## 4. Asset, Runtime & Build Invariants
- `/.agent/` sits outside runtime source (`src/`, `public/`) and MUST NEVER be bundled into production output.
- Dev server runs on the platform's required port (e.g. `3000`) with HMR rules respected.
- `[Add project-specific asset pipeline or bundle invariants here]`
