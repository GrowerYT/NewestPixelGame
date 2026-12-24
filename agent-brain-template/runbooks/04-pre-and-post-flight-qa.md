# Runbook 04: Pre-Flight & Post-Flight QA Matrix

> Quick verification gate before proposing (`Pre-Flight`) and before delivering (`Post-Flight`).

---

## Pre-Flight Checklist (Before Presenting Proposal)
- [ ] Inspected live source files (never guessed from filenames or stale docs).
- [ ] Checked `/.agent/memory/decisions.md`, `exclusions.md`, and `lessons.md` for conflicts or past traps.
- [ ] Traced all applicable rows in `/.agent/logic/02-impact-and-dependency-matrix.md`.
- [ ] Verified changes preserve modular boundaries and avoid bloating core hubs.
- [ ] Ran applicable Adversarial Lenses (`Red-Team`, `Legacy-Data`, `Performance`, `User Feel / Mobile Ergonomics`).
- [ ] Confirmed explicit exclusions and smallest reliable scope.

## Post-Flight QA Matrix (Before Final Completion Report)
- [ ] **Typecheck / Lint:** Zero introduced errors.
- [ ] **Production Build:** Clean bundle; runtime assets preserved; zero `/.agent/` files in build output.
- [ ] **Targeted Unit Tests:** All relevant pure-logic and contract tests pass.
- [ ] **Integration / Security Checks (when backend/auth/economy touched):** Anti-race, bounds validation, permission checks, and hardening tests pass.
- [ ] **Vertical Parity:** IDs -> Rules/Filters -> Visuals -> API/Sync -> Hydration -> UI/Admin all verified.
- [ ] **Mobile & Desktop Check:** Portrait + Landscape compartmentalization, safe areas, touch targets, and desktop parity verified.
- [ ] **Cleanliness & Live Safety:** No live sessions disrupted; no synthetic test records persisted; no unrelated code modified.
- [ ] **Honest Disclosure:** Every unrun or manual check explicitly listed in Section 5 of the 6-Section Completion Report.
