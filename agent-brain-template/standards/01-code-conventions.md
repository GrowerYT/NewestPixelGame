# Standards 01: Project Code Conventions (`/.agent/standards/01-code-conventions.md`)

> `Project Status: UNCONFIGURED` — Populate exact repository paths once bound via `RECONSTRUCT{` + `MEM{ sync`. Universal conventions below apply out of the box.

---

## 1. Directory & Module Placement *(Template Slots)*
- **Core Domain / Pure Logic (`[UNSET — e.g., src/core/ or src/game/]`):** Pure constants, registries, rules, math, and state machines decoupled from UI components.
- **Colocated Unit Tests:** Pair pure logic modules with sibling `*.test.ts` files (`node:test` via `tsx --test` or project test runner).
- **Integration & E2E Suites (`[UNSET — e.g., tests/]`):** API, socket, concurrency, and persistence suites.
- **UI Architecture (`[UNSET — e.g., src/components/, src/contexts/]`):** Modular screens, drawers, shared primitives, and memoized context dispatchers.
- **Authoritative Server (`[UNSET — e.g., server.ts, server/domains/]`):** Transport/auth routing separated from domain business services.
- **Persistence & Auth (`[UNSET — e.g., src/db/, firestore.rules, src/middleware/]`):** Schemas, rules, sync helpers, and server-side auth middleware.

## 2. TypeScript & Styling Conventions
- **Imports:** Top-level ESM imports; adhere strictly to the project's `tsconfig.json` module resolution.
- **Zero Circular Imports:** Leaf files (canonical IDs, constants, base types) NEVER import renderers, UI, or server modules.
- **Styling:** Tailwind CSS (`@import "tailwindcss";` in global CSS); avoid ad-hoc inline style sprawl or separate per-component CSS files.
- **Test & Accessibility Selectors:** Use native accessible HTML elements (`<button>`, `<input>` + `<label>`, `<dialog>`) and preserve existing `data-testid` attributes.
- **No Browser Popups:** Never use `window.alert`, `window.confirm`, or `window.open` (iFrame runtime constraint).
