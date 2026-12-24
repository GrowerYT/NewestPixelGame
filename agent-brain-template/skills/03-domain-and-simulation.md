# Deep Skill 03: Domain Simulation, Spatial Grids, Physics & World State

> Covers: Spatial/World State Encoding, Deterministic Simulation & Physics, Timers/Growth/Ticks, Access Locks.

---

## 1. Compact State & Dirty-Region Updates
- Use compact representations (such as RLE or sparse delta maps) for large grids or multi-layer environments, and transmit full snapshots only on initial load or resync.
- Mark only affected regions/chunks dirty on mutation—never invalidate or re-render the entire world unnecessarily.

## 2. Physics, Bounds & Client/Server Parity
- Keep core movement/simulation math in pure, testable modules.
- Clamp frame delta (`dt`) so tab-switching or CPU spikes never cause collision tunneling or physics explosions.
- Keep client movement bounds, speed modifiers, and interaction reach aligned with server-side validation so legitimate users never rubber-band while tampered inputs are rejected.

## 3. Deterministic Timers, Ticks & Access Permissions
- **Bounded Tick Work:** Cap per-tick propagation (fluids, particles, background jobs) so cascading updates cannot stall the event loop.
- **Timestamp-Based Progression:** Prefer storing `startedAt` / `readyAt` timestamps and computing progress on demand rather than mutating thousands of dormant entities every tick.
- **Access & Ownership Checks:** Enforce ownership, shared access lists, and lock flags server-side before allowing destructive or state-changing mutations.
