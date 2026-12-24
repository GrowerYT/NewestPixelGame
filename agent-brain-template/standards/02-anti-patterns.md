# Standards 02: Engineering Anti-Patterns ("Never Do This")

> Universal engineering guardrails. Add project-specific anti-patterns here as your project evolves.

---

1. **NEVER re-bloat core hubs:** Do not dump new domain logic, renderers, or endpoints into central god-files when dedicated domain/UI/utility modules belong there.
2. **NEVER push per-frame loop state into declarative UI state:** Keep 60 FPS animation/physics/camera inside imperative refs; publish only throttled, value-changed snapshots to UI components.
3. **NEVER trust client payloads for authoritative truth:** Never accept client-computed prices, rewards, drops, balances, permissions, reach bypasses, or client-claimed `role: 'admin'`.
4. **NEVER break legacy saved data:** Adding a field to a persisted user/entity/state model without explicit fallback hydration defaults on read is forbidden.
5. **NEVER reuse or renumber shipped canonical IDs:** Existing user records and stored grids/documents depend on stable IDs; map retired IDs explicitly instead.
6. **NEVER let asset build pipelines silently drop runtime files:** Ensure dynamic/static assets are explicitly referenced or registered in build manifests.
7. **NEVER hammer databases on every animation frame or tick:** Batch/coalesce frequent updates and respect field whitelists and quota/size caps.
8. **NEVER render blurry pixel art (if pixel-art project):** Enforce `imageSmoothingEnabled = false` and integer-snapped coordinates.
9. **NEVER build Portrait-only or Desktop-only modals:** Long vertically scrolling walls break Landscape mobile play—use clean compartmentalized tabs/sub-views across all viewports.
10. **NEVER disrupt live sessions or leave test residue:** Automated checks must never kick active users or leave synthetic test accounts/records in local storage, disk, SQL, or cloud DBs.
11. **NEVER ship internal telemetry/debug chrome in user UI:** Keep diagnostic logs strictly server-side or in test output.
12. **NEVER mix unrelated refactoring into bug fixes or scoped features:** Keep diffs localized and reviewable.
