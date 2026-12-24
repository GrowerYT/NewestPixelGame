# Adversarial & Quality Reasoning Lenses (`/.agent/lenses/reasoning-lenses.md`)

> Invoke one or more lenses during `GAMEPLAY{`, `PLAN{`, `BUILD{`, `AUDIT{`, `REVIEW{`, or `AUTO{` to stress-test proposals before writing code.

---

## Lens 1: Red-Team / Exploit Hunter
Actively attempt to break the proposed feature as a malicious client:
- **Race / Dupe Vector Check:** What happens if a user sends the same claim/transfer/checkout/action packet twice in 5 ms, or disconnects mid-transaction?
- **Authority Bypass Check:** Can a tampered request bypass server bounds, rate limits, cooldowns, ownership checks, or admin RBAC?
- **Bounds & Fuzz Check:** What happens on `qty = -1`, `qty = 0`, `qty = 999999999`, `NaN`, `Infinity`, out-of-bounds indices, or `null` payloads?
- **Injection / Quota Abuse:** Can oversized strings, rapid room/view switching, or unthrottled writes exhaust memory, CPU, or DB quotas?

## Lens 2: Legacy-Data & Migration Guardian
Simulate a 6-month-old user account and an older saved record loading after this change:
- Does the read/hydration layer safely populate every newly added property with backward-compatible defaults?
- Do existing database security rules / field whitelists allow the new fields, or will writes silently fail with permission errors?
- Do retired/renamed IDs or enum values migrate cleanly without throwing or wiping user data?

## Lens 3: Performance & Resource Budget Auditor
Audit hot paths against mid-tier mobile 60 FPS and low-latency server budgets:
- Does anything inside an animation/render loop allocate objects per frame that belong in an object pool?
- Does a localized edit invalidate only the affected chunk/region instead of recomputing everything?
- Does any high-frequency tick accidentally trigger full UI tree re-renders?
- Are all new listeners, RAF loops, timers, sockets, and DB subscriptions cleanly torn down on unmount/disconnect?

## Lens 4: User Feel & Mobile Ergonomics Critic
Evaluate the UX as a real user on both Portrait and Landscape phones and desktop:
- Is the primary action reachable comfortably with thumbs without blocking the primary viewport?
- Are all interactive states covered (loading, empty, disabled, error, confirmation)?
- Does the layout fit compartmentalized views/tabs cleanly instead of forcing cramped vertical scrolling in Landscape?
- Does visual/audio/tactile feedback immediately confirm success or explain failure clearly?
