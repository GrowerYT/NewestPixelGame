# Deep Skill 10: Deterministic Testing, Verification & Vertical Integration

> Covers: Pure-Logic Extraction, Build/Lint/Runtime Verification, Vertical Integration Sign-Off.

---

## 1. Pure-Logic Extraction & Fast Deterministic Tests
- Extract math, sorting, filtering, validation, routing, state machines, and layout calculations into pure `.ts` modules paired with colocated `*.test.ts` unit tests (`node:test` / `tsx --test` or the project's test runner).
- Use deterministic seeds or injected clocks for procedural generation, loot/RNG, and time-dependent logic—never rely on flaky wall-clock sleeps when pure inputs can be injected.

## 2. Final Verification Protocol
- Run typecheck/lint (`tsc --noEmit`) and production build (`vite build` / project build) on final verification of code changes.
- Run targeted unit tests and relevant integration suites when API, socket, permission, or economy behavior changed.
- When UI or visual rendering changed, inspect the running app in a real browser across desktop and mobile viewports (checking console errors, DOM state, and screenshots).
- Confirm zero live user sessions are disrupted and zero synthetic test records remain.
- Classify every result honestly: **Passed**, **Failed (Introduced vs. Pre-Existing vs. Environment)**, **Skipped**, and **Unverified**.

## 3. Vertical Integration Sign-Off
Before marking any feature complete, cross-check `/.agent/logic/02-impact-and-dependency-matrix.md` and `/.agent/runbooks/04-pre-and-post-flight-qa.md` to confirm zero disconnected layers.
