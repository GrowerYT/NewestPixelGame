# Logic 02: Cross-System Impact & Dependency Matrix

> **Rule:** Before proposing or finalizing any change to a core system pillar, trace EVERY applicable row below so no vertical layer falls out of sync. Customize file paths to match the active repository via `MEM{ sync`.

---

## Vertical Touchpoint Matrix ("If You Modify X -> You MUST Check Y")

| Change Surface | Mandatory Vertical Touchpoints to Inspect & Wire |
|---|---|
| **New / Modified Domain Entity or Content Item** | 1. Canonical IDs / enums / leaf types (check circular-import safety)<br>2. Domain catalog / metadata / validation / drop or pricing rules<br>3. UI list, filter tabs, search, sorting, and detail views<br>4. Visual icon / sprite / thumbnail / asset pipeline registration<br>5. Server/API handlers & authoritative validation<br>6. Database schema / security rules / legacy record hydration<br>7. Admin / moderation / management tooling (if applicable)<br>8. Unit & integration tests |
| **New / Modified User Stat, Balance, Currency, or Profile Field** | 1. Shared client/server DTOs & public vs. private profile split (no PII leaks)<br>2. Legacy save/record hydration defaults on read<br>3. Database schema, ORM definitions & security rule field whitelists<br>4. Atomic server mutations (guard negative/zero/NaN/race conditions)<br>5. Admin / support inspection panels<br>6. Reactive HUD / dashboard / profile display components |
| **New / Modified Shared State, Workspace, or Persistence Record** | 1. Shared state interfaces & default hydration helpers<br>2. Cache, dirty-write flush, and real-time sync layer<br>3. Database schemas & access-control rules<br>4. Ownership / RBAC / permission checks<br>5. Browser / integration tests covering concurrent edits |
| **New / Modified Screen, Modal, Drawer, or Navigation Flow** | 1. Central action/state routing (avoid prop-drilling bloat)<br>2. Compartmentalized layout (avoid endless scroll traps)<br>3. Mobile **Portrait** AND **Landscape** + Desktop responsive behavior, safe-area insets, and >=44px touch targets<br>4. Shared window/dialog chrome, overlay z-index stacking, and keyboard/ESC dismissal<br>5. Render isolation (never push 60 FPS loop state into UI state)<br>6. Preserve existing test selectors (`data-testid`, accessible labels) |
| **New / Modified API Endpoint or Real-Time Event** | 1. Shared client/server request/response & message union types<br>2. Transport routing + domain service handler separation<br>3. Authentication, RBAC, rate-limiting, bounds checking, and atomic state guards<br>4. Error handling & reconnect/timeout resilience<br>5. Contract & hardening tests |
| **New / Modified Scheduled Job, Feed, Leaderboard, or Notification** | 1. Pure formatting/sorting/ranking math module<br>2. Server-side aggregation & write-coalescing/caching<br>3. Public vs. private field filtering & security rules<br>4. Admin publishing/moderation studio & user-facing feed UI |
