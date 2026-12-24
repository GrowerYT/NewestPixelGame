# Deep Skill 06: Security, Anti-Abuse, Auth/RBAC & Admin Tooling

> Covers: Server-Side Validation, Conservation Invariants, Auth/RBAC, XSS/Secret Hygiene.

---

## 1. Anti-Abuse & Conservation Invariants
- Enforce strict server-side validation on EVERY mutation:
  - Coordinates/indices within valid bounds; caller within allowed reach/permissions.
  - Numeric quantities must be finite positive safe integers (`Number.isSafeInteger(n) && n > 0 && n <= MAX_LIMIT`)—reject negative, float, `NaN`, or `Infinity` inputs.
  - Pricing, rewards, drop weights, and formulas computed exclusively on the server—never trust client-computed outcomes.
- Assert conservation invariants on every transfer (value/items before == value/items after), even across mid-operation disconnects.

## 2. Auth, RBAC & Admin Oversight
- Verify authentication tokens server-side on every protected route/action; check admin/moderator privileges against trusted server/DB role records—never trust client-sent role claims.
- Centralize admin actions and audit logging; expose new user currencies, stats, or flags in admin tools cleanly so live-ops support never needs raw database surgery.

## 3. Web, Input & Secret Hygiene
- Sanitize and length-bound all user-authored strings (usernames, titles, messages, custom URLs).
- Reject unsafe URL schemes (`javascript:`, `data:text/html`) on any user-supplied link or image URL.
- Keep private API keys, database URLs, and admin secrets strictly in server-side `process.env`—never expose them in public client env vars or browser bundles.
- Use safe framework text bindings instead of raw HTML injection (`dangerouslySetInnerHTML`).
