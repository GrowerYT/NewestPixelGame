# Logic 05: Verification Ladder & Honest Reporting

> Ensures every code/config change is verified cleanly and reported with complete honesty.

---

## 1. Universal Verification Ladder
Select the narrowest high-signal checks matching the blast radius (inspect `package.json` or project config for actual commands; always finish TypeScript/app edits with lint + build):

1. **Typecheck / Lint (`npm run lint` / `tsc --noEmit`):** Mandatory on final check of any typed code edit.
2. **Production Build (`npm run build` / `compile_applet`):** Mandatory on final check to verify bundling, asset resolution, and zero `/.agent/` leakage into runtime output.
3. **Targeted Pure-Logic Unit Tests (e.g., `node --test` / `tsx --test <file>` / `vitest`):** Fast deterministic verification of extracted rules, math, parsing, and state machines.
4. **Integration & Security Tests:** For API routes, real-time sockets, auth/RBAC, transactions, concurrency locks, and persistence hydration—always ensuring no live sessions are disrupted and no synthetic test data persists.
5. **Visual & Interactive Browser Verification (when UI/rendering changed):** Inspect rendered desktop & mobile views, console errors, interactive journeys, and asset loading.
6. **Database / Security Rules Validation (when DB schemas or rules changed):** Validate schema migrations and security rules before deployment.

---

## 2. Failure Classification Rubric
Never lump errors together or hide failures. Always classify every failure into one of four buckets:
- **Introduced:** Caused by current task edits -> MUST be fixed before declaring completion.
- **Pre-Existing:** Verified to exist before current edits (with evidence) -> disclose honestly without silently expanding scope.
- **Environment / External:** Missing live credentials, external port conflict, or sandbox limitation -> state cause and next step clearly.
- **Unverified:** Checks not executed (e.g., manual device touch testing) -> state explicitly under Section 5 of the Completion Report.

---

## 3. Completion Report Enforcement
Every completed write workflow (`BUILD{`, `INTEGRATE{`, `DEBUG{`, `REFACTOR{`, `OPTIMIZE{`, `CONTENT{`, or write-phase `AUTO{`) MUST end with the exact **6-Section Completion Report** in `/.agent/templates/all-templates.md` §2.
