# Deep Skill 08: Engineering, Modular Architecture, Strict Typing & Hygiene

> Covers: Evidence-First Analysis, Modular Boundaries, Strict TypeScript, Lifecycle/Leak Prevention.

---

## 1. Evidence-First Codebase Analysis
- Never infer behavior from filenames, old docs, or assumptions—always inspect actual implementations, imports, call sites, and tests.
- Trace full end-to-end call chains before designing edits (`UI Component -> Context/Controller -> Transport/API -> Server Domain Service -> Persistence`).

## 2. Module Boundaries & Zero-Circular-Imports
- Keep leaf constants, canonical IDs, and base types free of imports from renderers, UI components, or server domains.
- Delegate specialized rendering, domain services, and catalog/recipe subsets to dedicated modules rather than bloating core entry points.

## 3. Strict TypeScript & Defensive Coding
- Model messages, modal states, entity categories, and actions with discriminated unions and exhaustive checks.
- Validate untrusted JSON, wire payloads, query params, and config objects at boundaries with runtime sanitizers instead of blind `as` casts.
- Guard array/grid indexing (`index < 0 || index >= length`) and nullable values explicitly.

## 4. Lifecycle, Memory & Minimal-Diff Discipline
- Pair every `requestAnimationFrame`, `setInterval`, `setTimeout`, socket listener, `ResizeObserver`, DOM listener, and DB subscription with deterministic teardown on disconnect, route change, or unmount.
- Keep every edit localized to approved scope—never mix unrelated formatting or opportunistic refactors into a feature build or bug fix.
