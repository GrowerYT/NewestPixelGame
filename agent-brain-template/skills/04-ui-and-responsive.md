# Deep Skill 04: UI/UX, Mobile-First Ergonomics & Engine-UI Isolation

> Covers: Responsive Portrait/Landscape Architecture, Compartmentalized UI, Render-Loop Isolation.

---

## 1. Mobile-First Portrait & Landscape Ergonomics
- Every screen, modal, drawer, and dashboard MUST work cleanly in **both Portrait and Landscape** mobile viewports as well as desktop.
- Prefer **compartmentalized sub-views / tabs** over endless vertically scrolling walls (especially critical in Landscape mobile).
- Maintain comfortable touch targets (`>=44px` logical), respect device safe-area insets (notches/home bars), and isolate navigation/hotbar taps from primary workspace gestures.

## 2. Modular UI & Shared Chrome
- Route shared actions through clean context/dispatchers instead of prop-drilling callbacks across dozens of components.
- Reuse consistent window/modal primitives, close buttons, overlay stack managers, and accessible native HTML elements (`<button>`, `<input>` with `<label>`, `<dialog>`, headings).
- Preserve existing `data-testid` attributes and accessible names across edits.

## 3. High-Frequency Loop to UI Isolation (Critical)
- **NEVER push per-frame (`requestAnimationFrame`) state into declarative UI state (`useState`).**
- Keep 60 FPS loops, animation timers, and camera/input refs inside imperative controllers; publish only **throttled, value-changed snapshots** to UI components.
- Keep user-facing UI completely free of internal debug logs, telemetry banners, or diagnostic counters.
