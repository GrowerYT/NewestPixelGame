# Deep Skill 05: Backend APIs, Real-Time Sync & Concurrency Safety

> Covers: Server-Authoritative Architecture, Wire Contracts, Room/Session Lifecycle, Race-Condition Defense.

---

## 1. Authoritative Server & Modular Domain Services
- Keep the transport layer (HTTP routes, WebSocket server, session/heartbeat lifecycle) separate from domain business logic (`server/domains/*` or dedicated service modules).
- Pass explicit service dependencies via a typed context interface rather than growing a single monolithic store/controller file.

## 2. Wire Contracts & Sync Discipline
- Declare shared request/response DTOs and WebSocket message unions in one shared contract module so client and server never drift.
- Broadcast real-time edits only to relevant rooms/subscribers (interest management).
- Handle transitions/warps cleanly with transition tokens or epoch IDs so stale packets from a previous view/room are ignored.

## 3. Concurrency, Race Conditions & Disconnect Resilience
- Serialize or transactionally wrap mutations to shared resources (inventory stacks, balances, shared storage, listings, locks).
- Guard against:
  - Two actors claiming or modifying the same item/resource simultaneously
  - Double-spend on rapid clicks or concurrent requests
  - Mid-transaction disconnects (use atomic commits, idempotency keys, or safe recovery buckets so value never vanishes or duplicates).
- Harden endpoints and sockets against malformed JSON, unknown opcodes, out-of-range inputs, and unauthenticated calls.
