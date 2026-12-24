# Contract 04: High-Blast-Radius Hub Map (`/.agent/contracts/04-high-blast-radius.md`)

> `Project Status: UNCONFIGURED` | `Last-Verified: YYYY-MM-DD` | **Touch mapped hub files with surgical care and always check listed downstream consumers.**

---

| High-Blast-Radius File | Role | What Breaks If Edited Carelessly | Required Checks |
|---|---|---|---|
| `[UNSET — e.g., Leaf IDs / Constants]` | Canonical IDs & shared leaf types | Persisted data, circular imports across client & server | `lint`, unit tests |
| `[UNSET — e.g., Shared Wire / API Types]` | Client/server DTOs & message unions | Client/server contract desync, runtime validation failures | `lint`, `build`, contract tests |
| `[UNSET — e.g., Core Engine / Store]` | Main loop, authoritative state, hydration | Performance, legacy saves, race conditions | `lint`, `build`, integration tests |
| `[UNSET — e.g., DB Schema / Security Rules]` | Persistence schema & access control | Silent `PERMISSION_DENIED`, broken queries/migrations | Schema/rules audit + tests |
| `[UNSET — e.g., Bundler / Vite Config]` | Build pipeline & asset optimization | Missing production assets, broken caching/HMR | `build` + output check |
