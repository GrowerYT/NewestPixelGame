# Universal Agent Core Manifest (`/.agent/MANIFEST.md`)

> **Agent-Only Knowledge Base.** Excluded from application runtime and production bundles.
> **Load Policy (Progressive Disclosure):** Read this manifest first on a new session or context shift, then load ONLY the specific files relevant to the active task. Never dump internal `/.agent/` state to the user unless asked.

---

## 1. Current Project Snapshot
- **Project:** `UNCONFIGURED` *(Not yet bound to a unique project — customize via `RECONSTRUCT{` + `MEM{ sync` or `SPEC{`)*
- **Target Type:** `[UNSET — e.g., Web App | SaaS | Game | Mobile Web | Full-Stack Tool]`
- **Stack:** `[UNSET — Inspect package.json / repo root to detect]`
- **Truth Hierarchy:** `Inspected Live Source Code` > `Confirmed /.agent/memory/` > `Proposals / Open Items`
- **Keyword Syntax:** Start-of-message `KEYWORD{` (e.g., `AUTO{`, `MEM{`, `BUILD{`, `OP2{`). Case-insensitive matching; canonical uppercase.
- **Active Checkpoint:** See `/.agent/context/active-task.md` when resuming multi-phase work.

---

## 2. Keyword -> Workflow Routing Map

| Trigger (`KEYWORD{`) | Mode | Load Workflow File |
|---|---|---|
| `AUTO{` | Universal Router / Compiler | `/.agent/logic/06-universal-router.md` (then matched workflow or compiled stages) |
| `MEM{` | Fast Memory Manager | `/.agent/logic/04-memory-and-truth-protocol.md` + `/.agent/memory/INDEX.md` |
| `IDEA{`, `SPEC{`, `GAMEPLAY{`, `VISUAL{`, `DESIGN{`, `REDESIGN{` | Read-only | `/.agent/workflows/01-ideation-spec-design.md` |
| `BUILD{`, `INTEGRATE{`, `CONTENT{`, `EDIT{`, `EXPAND{`, `REFINE{` | Approval-gated / Routed | `/.agent/workflows/02-build-integrate-content.md` |
| `DEBUG{`, `REFACTOR{`, `OPTIMIZE{` | Approval-gated | `/.agent/workflows/03-debug-refactor-optimize.md` |
| `PLAN{`, `ANALYZE{`, `AUDIT{`, `COMPARE{`, `REVIEW{` | Read-only | `/.agent/workflows/04-analyze-audit-review-compare.md` |
| `ASSET{`, `CREATE{`, `TEST{`, `VERIFY{`, `RECONSTRUCT{` | Asset / Read-only | `/.agent/workflows/05-asset-test-verify-reconstruct.md` |
| `OP1{` – `OP8{` | Execution Controls | `/.agent/logic/01-approval-and-scope.md` |

---

## 3. Domain -> Deep Skill & Contract Lookup

| System / Task Area | Load Deep Skill(s) | Load Contract / Runbook |
|---|---|---|
| **Any niche / cross-disciplinary need** | `/.agent/skills/00-broad-library.md` | — |
| **Product design, domain rules, economy, catalogs, data** | `/.agent/skills/01-product-and-data-design.md` | `/.agent/runbooks/02-add-data-entity-or-content.md` |
| **Visuals, graphics, pixel/canvas/3D, audio, polish** | `/.agent/skills/02-visuals-and-rendering.md` | `/.agent/runbooks/01-add-feature-vertical-slice.md` |
| **Core simulation, domain state, physics, environments** | `/.agent/skills/03-domain-and-simulation.md` | `/.agent/contracts/03-invariants.md` |
| **UI/UX, modals, responsive mobile/desktop, state bridge** | `/.agent/skills/04-ui-and-responsive.md` | `/.agent/standards/03-visual-and-tone-bible.md` |
| **Backend APIs, WebSockets, sync, concurrency races** | `/.agent/skills/05-backend-and-realtime.md` | `/.agent/contracts/01-api-and-wire-protocol.md` |
| **Security, anti-abuse, auth, RBAC, admin/live-ops** | `/.agent/skills/06-security-and-permissions.md` | `/.agent/lenses/reasoning-lenses.md` |
| **Databases, rules, migrations, caching, save hydration** | `/.agent/skills/07-persistence-and-migrations.md` | `/.agent/contracts/02-database-and-storage-schema.md` |
| **Architecture, strict typing, leaks, safe refactoring** | `/.agent/skills/08-engineering-and-code.md` | `/.agent/standards/01-code-conventions.md` + `02-anti-patterns.md` |
| **Root-cause debugging, profiling, resilience** | `/.agent/skills/09-debugging-and-perf.md` | `/.agent/contracts/04-high-blast-radius.md` |
| **Unit/integration tests, lint, build, vertical QA** | `/.agent/skills/10-verification-and-integration.md` | `/.agent/runbooks/04-pre-and-post-flight-qa.md` |

---

## 4. Complete Directory Index

### Manuals & Profile
- `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md` — Compact v5.0 System Instructions prompt (<8 KB) for pasting into AI Studio settings.
- `/.agent/USER_MANUAL.md` — Human-facing quick-reference command & prompt guide.
- `/.agent/profile.md` — User working preferences, collaboration rhythm, and engineering non-negotiables.
- `/.agent/templates/all-templates.md` — Canonical templates (`OP2{` proposal, 6-section completion report, specs, audits, postmortems, memory deltas).

### Logic Engine (`/.agent/logic/`)
- `01-approval-and-scope.md` — Trigger precedence, approval validity, mid-work scope circuit-breaker, hand-off rules, `OP1{`–`OP8{`.
- `02-impact-and-dependency-matrix.md` — Cross-system vertical touchpoint matrix ("Change X -> Must Check Y").
- `03-edge-case-and-security-playbooks.md` — Concurrency races, security gates, legacy save/record hydration, mobile/browser quirks.
- `04-memory-and-truth-protocol.md` — `MEM{` operations, truth hierarchy, status lifecycle, `MEM{ sync` and `MEM{ compact`.
- `05-verification-and-reporting.md` — Check ladder, failure classification, completion report contract.
- `06-universal-router.md` — `AUTO{` vision analysis, workflow matching, and dynamic workflow compilation rules.

### Standards, Lenses, Runbooks & Contracts
- `/.agent/standards/` — `01-code-conventions.md`, `02-anti-patterns.md`, `03-visual-and-tone-bible.md`
- `/.agent/lenses/reasoning-lenses.md` — Red-Team Exploit Hunter, Legacy-Data Guardian, Performance Auditor, User-Feel/Mobile Critic.
- `/.agent/runbooks/` — `01-add-feature-vertical-slice.md`, `02-add-data-entity-or-content.md`, `03-add-api-or-realtime-event.md`, `04-pre-and-post-flight-qa.md`
- `/.agent/contracts/` — `01-api-and-wire-protocol.md`, `02-database-and-storage-schema.md`, `03-invariants.md`, `04-high-blast-radius.md`

### Persistent L5 Memory (`/.agent/memory/`) & Active Context
- `/.agent/memory/INDEX.md` — Master lookup for architecture, registries, decisions (`D-###`), exclusions (`E-###`), open items (`O-###`), lessons (`L-###`), specs, and session ledger.
- `/.agent/context/active-task.md` — Mid-flight multi-phase checkpoint for instant cross-session resume.
