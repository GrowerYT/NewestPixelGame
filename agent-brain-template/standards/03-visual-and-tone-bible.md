# Standards 03: Visual, Asset & Tone Bible (`/.agent/standards/03-visual-and-tone-bible.md`)

> `Project Status: UNCONFIGURED` — Lock your project's visual identity, typography, palette, scale, and copy tone via `VISUAL{` and `MEM{`.

---

## 1. Visual Identity & Scale *(Template Slots)*
- **Art Medium / Aesthetic:** `[UNSET — e.g., Crisp 16x16 pixel art | Editorial minimal UI | Tactical dark HUD | 3D spatial]`
- **Palette & Contrast Tokens:** `[UNSET — Define surface, accent, semantic status, and rarity/tier colors with accessible contrast]`
- **Typography Scale:** `[UNSET — Define display, UI body, and monospace/tabular numeral fonts]`
- **Asset & Rendering Rules:** `[UNSET — e.g., nearest-neighbor vs. SVG/vector, sprite frame dimensions, silhouette rules]`

## 2. Shared Entity / Preview Parity *(If Applicable)*
- Whenever entities, avatars, cards, or items appear in multiple screens (main canvas, lobby, inventory, profile, showcase), render them through **one canonical visual pipeline** so appearances stay identical everywhere.

## 3. UI Chrome & Mobile Polish
- Frame windows, drawers, and dialogs consistently using shared UI primitives.
- Prefer crisp compartmentalized docks, filter tabs, and compact status badges over bloated walls of text.
- Keep touch controls clear of the primary viewport and respect safe-area insets in both Portrait and Landscape.

## 4. User-Facing Copy & Naming Tone
- **Entity / Feature Names:** `[UNSET — Define voice: punchy, clear, domain-authentic]`
- **Descriptions:** Concise 1–2 lines explaining practical utility first, flavor second.
- **Error & Feedback Messages:** Plain, helpful, user-safe wording (never expose internal stack traces, UIDs, or raw DB error codes).
