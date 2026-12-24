# Logic 03: Edge-Case, Concurrency & Security Playbooks

> Applied automatically during `GAMEPLAY{`, `PLAN{`, `BUILD{`, `DEBUG{`, and `AUDIT{`.

---

## 1. Server-Authoritative / Boundary Security Gate (Zero Client Trust)
Never trust client-supplied values for:
- **Quantities, Balances & Ownership:** Always verify inventory/balance/quota counts and ownership on the server before deducting, transferring, or crediting.
- **Bounds, Cooldowns & Permissions:** Enforce spatial/range limits, rate limits, cooldowns, and resource access permissions server-side.
- **Formulas, Pricing & Outcomes:** Compute prices, discounts, recipes, loot/RNG rolls, scores, and rewards exclusively on the server (or trusted boundary).
- **Role & Admin Privileges:** Always verify auth tokens + server-side role records before executing privileged mutations. Never rely on client UI hiding buttons.
- **User-Authored Inputs:** Sanitize and length/format-bound names, titles, descriptions, comments, links, and uploads against XSS, control characters, unsafe URL schemes (`javascript:`, `data:text/html`), and payload overflows.

---

## 2. Concurrency, Race-Condition & Anti-Abuse Playbook
Explicitly verify every shared-state or transactional interaction against these race conditions:
1. **Simultaneous Resource Mutation:** Two actors modify or claim the same shared resource in the same tick/window -> serialize or wrap in an atomic transaction so only one succeeds cleanly.
2. **Double-Spend / Contention:** Two concurrent withdrawals, transfers, or purchases against one balance/stock -> mutate atomically (check-and-deduct inside a single transaction/lock), rejecting the second cleanly.
3. **Disconnect Mid-Operation:** Actor drops mid-transfer, mid-checkout, or mid-session -> ensure funds/items never duplicate or vanish (use atomic commit, idempotency keys, or safe pending/unclaimed recovery buckets).
4. **Double-Click / Packet Replay:** Guard create, purchase, claim, redeem, and submit endpoints with idempotency keys, cooldowns, or server state locks against rapid duplicate requests.

---

## 3. Legacy Data & Backward-Compatible Hydration Playbook
Production databases and saved records evolve across schema versions:
- Always make newly added fields optional or safely defaulted on shared DTOs and persistent models.
- Always implement explicit fallback hydration on read (`hydrateDefaults`) for older JSON, SQL, NoSQL, or `localStorage` records.
- Handle retired/renamed IDs or enum values via non-destructive migration maps instead of throwing or wiping user data.
- Never assume compressed payloads or nested sub-objects include newly added layers—default missing segments gracefully.

---

## 4. Mobile, Canvas & Browser Quirks Playbook
- **Pixel / Media Crispness (when applicable):** Enforce `imageSmoothingEnabled = false` and integer-snapped coordinates for pixel art; handle DPR cleanly.
- **Audio & Haptics:** Unlock Web Audio only after user gesture; guard `navigator.vibrate` for unsupported browsers (iOS Safari); silence/pause cleanly on tab blur.
- **Orientation, Safe Areas & iFrame Rules:** Verify Portrait, Landscape, and Desktop viewports; respect notch/home-indicator safe areas; avoid `window.alert`, `window.confirm`, and `window.open` when running inside sandboxed iFrames.
- **Live Session & DB Safety:** Automated tests and verification MUST NEVER disrupt active live user sessions or leave synthetic test accounts or temporary test records in persistent storage.
