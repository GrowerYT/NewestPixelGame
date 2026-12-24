# Runbook 03: Adding an API Endpoint, Real-Time Event, or Persistent Field

> Complete zero-miss checklist for wire contracts, server domain services, security rules, and database/hydration schemas.

---

1. **Declare Shared Contract Types First:**
   - Add new client request / message payload and server response / broadcast types in the shared contract module.
   - Add optional/defaulted fields to shared user/entity/state DTOs.
2. **Implement Server Authority (Domain Service):**
   - Place business logic inside the appropriate modular domain service—keep the HTTP/WS entry file focused on transport & auth routing.
   - Enforce authentication, RBAC (if privileged), bounds/range/quantity checks, rate limits, and atomic state mutations.
3. **Backward-Compatible Hydration:**
   - Add explicit safe fallback defaults in read/hydration helpers so legacy JSON, SQL, NoSQL, or `localStorage` records never fail.
4. **Update Persistence Schemas & Security Rules (if persisted):**
   - Update ORM/SQL schemas or NoSQL blueprints & security rules (including field whitelists and size caps).
5. **Client Wiring & Admin Oversight:**
   - Wire client dispatchers/contexts and UI handlers (ignoring stale responses across route/room transitions).
   - Expose new user/entity fields in admin oversight panels if appropriate.
6. **Verify:**
   - Run contract/security/hardening tests, `lint`, and `build`, ensuring zero live sessions are disrupted and zero test records persist.
