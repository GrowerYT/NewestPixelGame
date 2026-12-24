# Deep Skill 09: Root-Cause Debugging, Performance Profiling & Resilience

> Covers: Systematic Root-Cause Isolation, Evidence-Based Optimization, Clean Error Recovery.

---

## 1. Systematic Root-Cause Debugging
1. Reproduce or trace the exact symptom cleanly across layers (`Client UI/Engine -> Transport/Wire -> Server Domain -> Persistence`).
2. Check `/.agent/memory/lessons.md` first to see if a similar failure pattern has occurred before.
3. Follow data mutations step-by-step until the exact invariant breaks—never mask symptoms with empty `try/catch` blocks or arbitrary `setTimeout` hacks.
4. Check `/.agent/contracts/04-high-blast-radius.md` before patching shared hub files.
5. Add or update a targeted deterministic regression test locking the fix in place.

## 2. Evidence-Based Performance Engineering
Measure or verify bottleneck sources before touching hot paths:
- **Client Render Budget:** Check draw calls, chunk/memo cache hit rates, per-frame object allocations, asset scaling, and accidental UI re-renders.
- **Server & Network Budget:** Check broadcast fan-out (room-scoped), payload compression/deltas, tick/query cost, and DB write batching.
- **Bundle & Asset Budget:** Keep heavy workspaces code-split and ensure build asset pipelines minify/cache runtime media cleanly.

## 3. Resilience & User-Facing Error Hygiene
- Handle transient network drops, reconnects, and failed asset loads gracefully without freezing the app or losing unsaved state.
- Keep diagnostics in structured server logs—never render raw stack traces, telemetry banners, or debug status pills in user-facing UI.
