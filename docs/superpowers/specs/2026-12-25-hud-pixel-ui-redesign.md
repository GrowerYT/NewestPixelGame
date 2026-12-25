# HUD Pixel-Art UI Redesign

## Goal
Replace the generic gradient/lucide chrome on the top-left Player Profile Plate (and its inner containers), top-right Game Menu button, top-right Admin Panel button, and bottom-right Bag button with cohesive, custom-generated crisp 16-bit pixel-art graphics.

## Scope & Decisions
- **Style:** Crisp hard-edged 16-bit pixel art — strictly stepped pixel corners, chunky dark outlines, hue-shifted shading, zero smooth CSS gradients, zero soft blur, rendered with `image-rendering: pixelated`.
- **Palette:** Deep Sapphire Slate (`#081529`, `#0e2240`, `#193763`), Cyan energy highlights (`#38bdf8`, `#7dd3fc`, `#bae6fd`), and warm Gold trim/studs (`#b45309`, `#f59e0b`, `#facc15`, `#fde68a`).
- **Pipeline:** Hybrid — `generate_image` pixel-art sprites post-processed with Python/PIL for clean transparent cutouts, nearest-neighbor scaling, and hard edges into `public/assets/ui/hud/`, paired with dynamic React text/numeric overlays and segmented fill width.
- **Footprint:** Slightly bolder (+4–6px across Profile Plate, Menu/Admin, and Bag) for breathing room around the pixel frames without crowding mobile Portrait.
- **Out of Scope:** Opened `ProfileDrawerModal.tsx` stays unchanged; all click handlers, `data-testid`s, and reactive triggers stay unchanged (only their graphics are redesigned for clearer readability).

## Components & Assets (`public/assets/ui/hud/`)
1. **Top-Left Player Profile Plate**
   - Player frame (`profile-plate-player.png`) and Admin gold-crowned frame (`profile-plate-admin.png`)
   - Inner containers: crest box (player/admin), crest emblem (`profile-crest-emblem.png`), nameplate frame, level badge (player/admin)
   - Redesigned `CompactLevelProgressRail` tucked along the bottom inside edge for clearer progress readability
2. **Top-Right Action Buttons**
   - Framed housings: `hud-btn-frame.png` (cyan/slate) and `hud-btn-frame-gold.png` (admin/active)
   - Menu icon (`hud-icon-menu.png`): 3-bar brass/cyan mechanical plaque + crisp pixel notification pip
   - Admin icon (`hud-icon-admin.png` / `hud-icon-admin-active.png`): winged golden shield / wrench-crown
3. **Bottom-Right Bag Button**
   - Framed housing (`hud-bag-frame.png` / `hud-bag-frame-active.png`)
   - Bag icon (`hud-icon-bag.png` / `hud-icon-bag-open.png`): chunky strapped adventurer satchel keeping the tiny `BAG` pixel label underneath
