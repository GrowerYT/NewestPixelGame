# Broad-Variety Micro-Skill Library (`/.agent/skills/00-broad-library.md`)

> **125+ concise, wide-variety capabilities** designed for rapid scanning and on-demand application across any software, web app, SaaS, interactive tool, or game-dev challenge. For deep domain playbooks, load `skills/01-*.md` through `10-*.md`.

---

## 1. Product, Progression & Mechanics Design
- **Core Loop Sculpting** — Tighten action -> reward -> reinvest cadence to remove dead air and friction.
- **Finite State Machines (FSM)** — Model user flows, tools, jobs, minigames, and UI states with zero illegal transitions.
- **Progression & Curve Math** — Balance linear, polynomial, and soft-cap XP/tier formulas against runaway inflation.
- **Weighted Selection & RNG Design** — Tune weighted tables, pity timers, rarity tiers, and duplicate protection.
- **Recipe, Pricing & Dependency Graphs** — Prevent infinite-value loops, orphan dependencies, and dead-end tiers.
- **Cooldown, Buff & Quota Rules** — Define refresh vs. stack vs. override semantics for timed limits and boosts.
- **Risk-Reward & Skill Windows** — Tune skill-vs-RNG windows for fair, transparent player/user mastery.
- **Social & Collaborative Loops** — Design shared permissions, feeds, trading/sharing, leaderboards, and community spaces.
- **Onboarding & First-Minute Clarity** — Teach core flows through clear affordances and micro-cues without walls of text.
- **Milestone & Retention Pacing** — Structure early wins, mid-term mastery goals, and long-term prestige targets.

## 2. Content, Narrative & Domain Copy Craft
- **Consistent Naming & Voice** — Match the project's established tone across items, features, tiers, and badges.
- **Concise Microcopy** — Write punchy 1-line labels and tooltips that clarify function before flavor.
- **Theme & Biome Cohesion** — Align color palettes, imagery, ambient effects, and domain pools per theme.
- **Transactional & Empty-State Copy** — Give modals, onboarding cards, and empty views clear next actions.
- **Announcement & Changelog Framing** — Structure headlines, summaries, and CTAs for scannable user action.
- **Time-Boxed & Seasonal Hooks** — Design scheduled events and expiry logic cleanly without breaking permanent saves.

## 3. Visual Craft, Pixel Art & Design Systems
- **Silhouette-First Readability** — Ensure icons, sprites, and badges read clearly at 16×16 and scaled viewports.
- **Hue-Shifted Palettes & Contrast** — Shift shadows cooler and highlights warmer; avoid muddy grays or washed-out text.
- **Pixel Cluster & Banding Hygiene** — Eliminate stray orphan pixels, pillow shading, and jagged stair-stepping in pixel art.
- **Outline & Layer Separation** — Use selective contrast outlines or elevation tokens to separate foreground from busy backdrops.
- **Animation Timing & Anticipation** — Add subtle squash/stretch, anticipation, easing curves, and settle frames.
- **Modular Rig Layering & Z-Order** — Order back, base, torso, accessories, and foreground layers consistently across views.
- **Tile Seam & Auto-Tile Transitions** — Craft repeating patterns and 4-bit/8-bit edges without visible grid seams.
- **9-Slice & Tokenized Framing** — Scale windows, panels, and buttons cleanly without distorting borders or corners.
- **Sprite Atlas & Sheet Packing** — Align uniform frame cells, pivots, and transparent margins for zero bleed.
- **Colorblind-Safe Signifiers** — Pair status/rarity colors with distinct shapes, icons, labels, or badges.

## 4. 2D/3D Graphics, Simulation & Game Math
- **Nearest-Neighbor Crispness** — Enforce `imageSmoothingEnabled = false` and integer pixel snapping for pixel art across DPR scales.
- **Dirty-Chunk Offscreen Caching** — Re-render only modified canvas/grid chunks instead of redrawing static scenes per frame.
- **Camera Smoothing & Clamping** — Apply damped follow, look-ahead, deadzones, and hard boundary clamping.
- **AABB, Circle & Grid Collision** — Resolve axis-separated sweeps cleanly with anti-tunneling and corner forgiveness.
- **One-Way Platforms & Traversal** — Handle pass-through drops, jump-through undersides, and climbing transitions deterministically.
- **Cellular & Fluid Simulation** — Bound fluid/automata updates per tick within strict CPU budgets.
- **Flood-Fill & BFS Propagation** — Drive lighting, connectivity, and area tools with bounded node visits.
- **A* & Grid Pathfinding** — Route agents with bounded node budgets and obstacle caching.
- **Procedural Noise & Seeded PRNG** — Use deterministic seeds (Mulberry32/SplitMix) for reproducible generation and tests.
- **Easing, Lerping & Spring Physics** — Smooth drawers, recoil, floating feedback, and animated counters.
- **Spatial Hashing & Viewport Culling** — Skip offscreen entities, particles, and decorations cleanly.
- **Parallax & Atmospheric Layering** — Combine sky gradients, distant silhouettes, and subtle drift cheaply.

## 5. Audio, Haptics & Tactile Feel
- **Web Audio Node Pooling** — Reuse/cleanly stop audio nodes to avoid browser audio-context exhaustion.
- **Pitch & Gain Micro-Randomization** — Slightly jitter repeated sound effects to prevent listener fatigue.
- **Hitstop & Impact Framing** — Add crisp micro-shakes, overlays, and burst particles on meaningful impacts.
- **Spatial Audio Attenuation** — Scale volume/pan by distance from camera or focal point.
- **Mobile Audio Unlock & Focus Hygiene** — Resume `AudioContext` on first gesture; mute cleanly on tab visibility loss.
- **Tactile Haptics Restraint** — Trigger light, guarded vibration bursts for meaningful actions with graceful fallback.

## 6. UI/UX, Responsive Design & Accessibility
- **Compartmentalized Information Architecture** — Replace endless vertical scroll with clean tabs, docks, and sub-views.
- **Portrait & Landscape Ergonomics** — Adapt anchors, drawers, and touch zones cleanly across both mobile orientations and desktop.
- **Fitts's Law Touch Targets** — Maintain generous tap hitboxes (`>=44px` logical) separated cleanly from accidental taps.
- **Multi-Touch Conflict Isolation** — Prevent drag gestures, hotbar/nav taps, and canvas interactions from stealing focus.
- **Safe-Area Inset Discipline** — Respect notch, dynamic island, and home-indicator margins on mobile devices.
- **Complete Interactive State Design** — Cover default, hover, focus, active, selected, disabled, loading, empty, error, confirmation.
- **Drag, Long-Press & Quick Actions** — Provide fast assignment, keyboard shortcuts, and intuitive cancel/undo affordances.
- **Modal & Overlay Stack Discipline** — Guarantee deterministic ESC/close ordering, backdrop dimming, and zero z-index collisions.
- **Keyboard & Desktop Parity** — Support full keyboard navigation, shortcuts, focus rings, and crisp hover states.
- **Zero-Clutter Visual Restraint** — Keep primary sightlines open; never leak debug telemetry or developer logs into user UI.

## 7. Frontend, React & TypeScript Mastery
- **Imperative-Engine / Declarative-React Isolation** — Keep 60 FPS loops in refs/classes; push only throttled snapshots to React.
- **Discriminated Unions & Exhaustive Checks** — Model packets, item/entity types, and UI states with compiler-checked exhaustiveness.
- **Custom Hooks & Context Hygiene** — Memoize context values to avoid cascading tree re-renders.
- **Lazy Code Splitting & Suspense Fallbacks** — Defer heavy modals/workspaces cleanly without jarring layout shifts.
- **DOM/Canvas Event Cleanup** — Pair every `addEventListener`, `ResizeObserver`, `RAF`, and timer with deterministic cleanup.
- **Design-Token & Utility Consistency** — Use Tailwind / design tokens cleanly without ad-hoc inline style sprawl.
- **Strict Type Narrowing & Runtime Guards** — Replace unsafe `as` casts with type predicates and boundary sanitizers.
- **Zero-Circular-Import Module Graphs** — Keep shared IDs/constants/leaf types in zero-dependency leaf modules.

## 8. Backend, APIs & Real-Time Networking
- **Server-Authoritative State Machine** — Treat client input as intent; server owns truth for balances, permissions, and outcomes.
- **Client Prediction & Reconciliation** — Predict local responsiveness smoothly while reconciling cleanly on authoritative responses.
- **Remote Entity Interpolation** — Buffer remote snapshots slightly to render smooth movement over jittery networks.
- **Room & Session Lifecycle** — Load workspaces/rooms lazily, track active sockets, flush dirty state, and evict idle rooms cleanly.
- **Delta & Run-Length Compression** — Encode large grids/states compactly and broadcast minimal deltas during active sessions.
- **Per-Client Rate Limiting & Token Buckets** — Throttle writes, chat, queries, and mutations per connection/user.
- **Heartbeat, Timeout & Reconnect Recovery** — Detect half-open sockets and re-hydrate state cleanly on reconnect.
- **Idempotent Action Design** — Ensure retried claims, purchases, submissions, and transfers never execute twice.
- **Backpressure & Slow-Consumer Protection** — Avoid unbounded send queues when a client stalls on poor networks.

## 9. Persistence, Databases & Caching
- **Public vs. Private Data Modeling** — Separate public non-PII profiles from private PII/financial/account documents cleanly.
- **Least-Privilege Security Rules** — Enforce auth, ownership, field whitelists, types/sizes, and role checks at the DB boundary.
- **Write Coalescing & Quota Budgeting** — Debounce/batch high-frequency updates to stay lean on database write quotas.
- **Relational Schema & Parameterized Queries** — Model typed tables cleanly and always parameterize SQL queries.
- **Dirty-Cache Write-Behind Flushing** — Keep hot state in RAM only when paired with reliable periodic & shutdown flushes.
- **Backward-Compatible Lazy Hydration** — Default missing fields (`hydrateDefaults`) on read without destructive migrations.
- **Atomic Transactions & Lock Ordering** — Wrap multi-entity transfers and balance changes in atomic transactions.
- **Data-Corruption Defenses** — Validate/clamp corrupted stacks, NaN numbers, and retired IDs safely on load.

## 10. Security, Anti-Abuse & Moderation
- **Conservation Invariant Checking** — Assert conservation of value/items across every transfer, craft, refund, and disconnect path.
- **Range, Reach & Bounds Validation** — Reject impossible coordinates, out-of-range inputs, and cooldown-skipping requests.
- **RBAC & Privilege Boundary Hardening** — Verify auth tokens and admin/moderator roles server-side on every privileged route.
- **XSS & Injection Neutralization** — Escape/validate user-authored text, identifiers, and URLs (reject `javascript:` / `data:text/html`).
- **Payload Fuzzing Resilience** — Safely reject `null`, wrong types, `NaN`, negative counts, `Infinity`, and oversized payloads.
- **Tamper-Resistant Audit Trails** — Log sensitive admin/moderation mutations with actor, target, delta, and timestamp.
- **Secret & Credential Hygiene** — Keep private keys and secrets strictly in server-side env vars; never leak to client bundles.
- **Blast-Radius Guards for Destructive Ops** — Require explicit confirmation and bounded targets for wipes, resets, or bans.

## 11. Debugging, Profiling & Resilience
- **Binary-Search Defect Isolation** — Narrow client vs. wire vs. server vs. persistence rapidly before guessing causes.
- **Frame-Budget & Draw-Call Profiling** — Stay under 16.6 ms/frame by measuring canvas, layout, and GC hotspots.
- **Object Pooling & Zero-Alloc Hot Loops** — Reuse particle/vector/popup objects in hot loops to prevent GC stutter.
- **Render-Count Auditing** — Catch accidental UI re-renders triggered by ticking timers or noisy broadcasts.
- **Graceful Asset & Network Fallbacks** — Render clean fallback visuals/states if an asset or request fails to load.
- **Structured Diagnostic Logging** — Emit concise, contextual server logs without noisy console spam.

## 12. Testing, QA & Verification Craft
- **Pure-Function Extraction** — Isolate math, sorting, filtering, validation, and rules into pure modules for sub-second unit tests.
- **Contract & Schema Regression Testing** — Lock down wire payloads, IDs, and hydration defaults with deterministic tests.
- **Concurrency & Race Test Scenarios** — Simulate simultaneous claims, transfers, and permission changes in integration tests.
- **Live-Session & DB Hygiene** — Never disconnect real users or leave synthetic test accounts/records behind.
- **Honest Failure Triage** — Separate introduced defects from pre-existing or environment issues with clear evidence.

## 13. Build, Asset Pipeline & DevOps
- **Bundle & Chunk Hygiene** — Code-split heavy modals and prevent accidental server/admin imports in client bundles.
- **Asset Pipeline & Pruning Awareness** — Register/reference active runtime assets cleanly so production builds never drop them.
- **Immutable Cache-Busting Discipline** — Pair content-hashed assets with ETag and immutable caching headers.
- **Zero-Downtime Schema Rollouts** — Ship additive fields + hydration defaults before depending on them.
- **Cross-Browser & iOS Safari Hardening** — Handle `dvh`/safe-area quirks, passive touch listeners, and background disconnects.
