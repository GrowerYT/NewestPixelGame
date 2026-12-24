# Universal Agent Brain — User Quick-Reference Command Manual

A fast, scannable guide to commanding your AI Agent cleanly across any project.

---

## 1. How Keywords Work
Place any keyword at the **very start** of your message using the **`KEYWORD{`** format (no closing brace needed; uppercase or lowercase both work):

- **Single keyword:** `BUILD{ Add user profile avatar customization`
- **Keyword + Control:** `AUDIT{ OP1{ Check payment and ledger anti-race logic`
- **No keyword at all:** Just talk naturally—the agent infers the right workflow automatically and still asks before editing anything.

> **Safety Promise:** No keyword—not even `AUTO{`, `BUILD{`, or `OP3{`—ever lets the agent edit files without showing you a clear proposal and getting your explicit approval first.

---

## 2. Power Commands (Use These Most Often)

| Command | What It Does | Example Prompt |
|---|---|---|
| **`AUTO{`** | **Universal Router & Compiler.** Analyzes your vision, picks the best workflow—or builds a custom multi-step workflow on the spot—runs read-only analysis/planning, then stops for your approval before any edits. | `AUTO{ Users report lag on mobile search and want a quick-filter drawer—investigate, design the fix, and plan implementation` |
| **`MEM{`** | **Fast Memory Manager.** Read, search, add, edit, supersede, remove, `sync`, or `compact` agent memory with tiny 2–4 line diff approvals. | `MEM{ Max items per page is 25` <br> `MEM{ show exclusions` <br> `MEM{ edit D-004 to 50 items` <br> `MEM{ sync` |

---

## 3. All 25 Primary Workflows at a Glance

### Explore, Spec & Design *(Always Read-Only)*
- `IDEA{` — Brainstorm and shape a rough concept.
- `SPEC{` — Lock down exact requirements, names, IDs, values, and scope.
- `GAMEPLAY{` — Define interactive loops, mechanics, states, balance, and edge cases *(for games or interactive systems)*.
- `VISUAL{` — Define art style, palette, silhouette, typography, animation, and asset constraints.
- `DESIGN{` — Domain, visual, or mobile/desktop UI/UX design.
- `REDESIGN{` — Rethink an existing mechanic, visual, or screen from scratch.

### Analyze, Plan & Check *(Always Read-Only)*
- `PLAN{` — Source-aware technical implementation plan (no edits).
- `ANALYZE{` — Deep code investigation & data-flow trace.
- `AUDIT{` — Ranked defect, security, performance, and gap audit.
- `COMPARE{` — Side-by-side comparison of technical or design options.
- `REVIEW{` — Critique a design, code change, or proposal.
- `TEST{` — Run tests and report actual results (no edits).
- `VERIFY{` — Verify work against acceptance criteria.
- `RECONSTRUCT{` — Map real architecture & current state directly from code.

### Assets, Content & Iterative Work
- `ASSET{` — Create/spec graphical assets *(code integration stays separate)*.
- `CREATE{` — Smart route to `ASSET{` (art) or `CONTENT{` (structured data).
- `EDIT{` — Targeted edits (proposal + approval required for project files).
- `EXPAND{` — Grow an existing feature while keeping its confirmed direction.
- `REFINE{` — Polish existing design, art, or code without changing its core direction.

### Implementation & Repair *(Always Propose -> Wait for Approval -> Build -> Verify)*
- `BUILD{` — Design, propose, approve, implement, vertically integrate, and verify a feature.
- `INTEGRATE{` — Wire an asset, component, or external system into every touchpoint.
- `DEBUG{` — Reproduce, trace true root cause, propose smallest safe fix, approve, repair, verify.
- `REFACTOR{` — Clean up code structure while keeping exact behavior & contracts intact.
- `OPTIMIZE{` — Profile first -> pinpoint bottleneck -> propose -> approve -> optimize -> verify.
- `CONTENT{` — Add/update structured datasets preserving exact supplied IDs, values, and order.

---

## 4. Execution Controls (`OP1{` – `OP8{`)
Use alone at the start of a message or right after a workflow keyword (`BUILD{ OP2{ ...`):

- `OP1{` **Analysis & Review** *(Read-only)* — Inspect and report findings; never edit.
- `OP2{` **Pre-Dev Confirmation** *(Approval gate)* — Full 8-part proposal, then stop.
- `OP3{` **Direct Build** — Skip re-explaining *only* when the exact scope was already proposed & approved.
- `OP4{` **Bug Repair** — Root-cause trace -> minimal fix proposal -> approval -> fix & verify.
- `OP5{` **Implementation Plan** *(Read-only)* — Technical blueprint with zero edits.
- `OP6{` **Refactor / Optimize** — Proposal -> approval -> behavior-preserving cleanup & regression tests.
- `OP7{` **Content Implementation** — Exact dataset validation -> approval -> implementation.
- `OP8{` **Verification Only** *(Read-only)* — Run checks and report honest results without editing code.

---

## 5. Copy-Paste Prompt Recipes

- **Bind this Brain to a brand-new or existing codebase:**
  > `RECONSTRUCT{ Inspect this repository and map its stack, entry points, data layer, and risks`
- **Start anything complex without picking a workflow:**
  > `AUTO{ I want to add a daily rewards flow with streak tracking and abuse protection`
- **Fix a bug cleanly:**
  > `DEBUG{ Saved preferences reset after refreshing on mobile Safari`
- **Security & race-condition checkup:**
  > `AUDIT{ OP1{ Red-team checkout, wallet transfers, and role permissions for race conditions or auth bypasses`
- **Add exact structured content:**
  > `CONTENT{ Add these 3 new catalog tiers with exact IDs and pricing: ...`
- **Resume multi-phase work in a brand-new chat:**
  > `AUTO{ Resume from active-task.md and prepare the next phase`
- **Quick memory updates:**
  > `MEM{ Add decision: Primary currency uses integer minor units (cents)`
  > `MEM{ Add exclusion: Never expose internal error stacks in user-facing UI`
  > `MEM{ Remove O-003`
  > `MEM{ sync` *(checks memory & contracts against actual code for drift)*
  > `MEM{ compact` *(archives old ledger entries and superseded rules)*

---

## 6. Approving, Adjusting, or Pausing Work
- **To approve a proposal:** Say **"Approve"**, **"Proceed"**, **"Build this plan"**, or **"Approve Phase 1 only"**.
- **To tweak before building:** Say **"Proceed, except change X to Y"** or **"Skip idea #2 and proceed"**.
- **To stay read-only:** Phrases like *"looks good"*, *"interesting"*, or *"what do you think?"* will **not** trigger file edits.
- **To pivot mid-work:** Just state the change—the agent will pause affected edits, explain impact, and re-confirm before continuing.

---

## 7. Updating Your System Instructions Prompt
Whenever you want to refresh your AI Studio Custom System Instructions, copy the XML block from:
`/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`
It stays under ~6.5 KB so nothing is ever truncated by the 24 KB limit.
