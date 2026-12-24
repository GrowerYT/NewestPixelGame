# Game Menu Screen & Internal Component Scaling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the Game Menu (`ModeSelection`) so Overview is the open landing page with a borderless default top bar, no bottom navigation bar or left rail, no World Management backup/export/reset block, a 2-button Marketplace & Profile selector grid in its place, and both Marketplace and Profile opening as full-viewport overlapping scaled pages.

**Architecture:** `ModeSelection` renders the open Overview page (`HubWorldsPage`) directly inside the viewport with a streamlined borderless header. Clicking either **Marketplace** or **Profile** in `HubWorldsPage`'s new 2-button selector grid mounts that page as a full-screen overlapping layer (`inset-0`, full width & height, never nested inside a parent rail/header/dock) with a crisp Back control returning to Overview. Backup/export/import/reset stays intact inside `HubProfilePage` Settings so no user capability is lost.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, `node:test` / `bun test`.

**Spec:** User request in session (`/plan` + `/writing-plans` on 2026-12-24).

## Global Constraints

- Do not remove `onExportBackup`, `onPreviewBackup`, `onImportBackup`, or `onResetEverything` from `HubProfilePage` Settings — only remove the duplicate **World Management** section from `HubWorldsPage`.
- Keep `HUB_PAGE_ORDER` in `src/components/hub/hubLogic.ts` backward-compatible with `src/components/hub/hubLogic.test.ts` (still `'overview' | 'marketplace' | 'profile'`).
- Remove default bordering on top bars/headers across `ModeSelection`, `HubMarketplacePage`, and `HubProfilePage`; keep borders only where interactive clarity requires them (buttons, inputs, active focus rings).
- Remove the **Gem balance indicator** (`RedGemIcon` / `gems` pill) from the Overview page header in `ModeSelection.tsx`.
- Remove Developer Tools launch buttons (`hub-topbar-dev-tools-btn` in `ModeSelection.tsx` and `hub-open-dev-tools-btn` in `HubProfilePage.tsx`) from the Game Menu so Developer Tools display **only inside worlds** (keep the Developer Mode toggle in Profile Settings).
- In `HubProfilePage.tsx`, remove **Wardrobe** and remove **Overview** as a selectable nav button (Overview is the default open state), replacing the text tab bar with **visual-only compact pixel-art icon banner buttons** for **Masteries**, **Achievements**, and **Settings**.
- Preserve all existing `data-testid` hooks used for tests where the control still exists, and add clear `data-testid` attributes for the new grid buttons, visual banners, and full-screen Profile shell.

## Review Focus

- **Empty/loading `world` state on Overview**: When `world === null`, the 2-button Marketplace & Profile selector grid must still be reachable or cleanly guarded without crashing.
- **Returning from full-screen Profile or Marketplace**: Clicking Back from either overlay must return cleanly to `overview` without losing profile/marketplace state or leaving stale scroll locks.
- **Ready achievements badge visibility**: When `readyAchievementsCount > 0`, the **Profile** button in the Overview selector grid must display the emerald badge count.
- **Compact mobile portrait vs. desktop landscape scaling**: Both overlays (`marketplace-fullscreen-shell`, `profile-fullscreen-shell`) and the 2-button grid must fill the viewport cleanly with comfortable thumb tap targets and zero overflow clipping.
- **Currency strip readability without borders**: Removing default borders from the top bar currency chips must preserve crisp spacing and text contrast against the backdrop.

---

## File Map

- **Modify:** `src/components/ModeSelection.tsx` — Remove desktop left rail & mobile bottom dock; drop Overview nav item; make both `marketplace` and `profile` render as full-viewport overlapping shells; remove default borders on the top header and currency pills.
- **Modify:** `src/components/hub/HubWorldsPage.tsx` — Remove the World Management section (Export/Import Backup, Reset World, restore confirmation); replace it with the 2-button **Marketplace** and **Profile** selector option grid (`onSelectMarketplace`, `onSelectProfile`, `readyAchievementsCount`).
- **Modify:** `src/components/hub/HubProfilePage.tsx` — Add optional `onExitProfile?: () => void` prop and a clean, borderless full-screen header bar with Back button returning to Overview so Profile fills 100% of the viewport like an overlapping overview page.
- **Modify:** `src/components/hub/HubMarketplacePage.tsx` — Remove default `border-b` on the minimal Marketplace directory top bar so borders appear only where needed.
- **Test:** `src/components/hub/hubLogic.test.ts` — Add unit coverage for any helper logic introduced for the 2-option selector metadata / navigation state.

---

### Task 1: Replace World Management with the 2-Button Selector Grid in `HubWorldsPage`

**Files:**
- Modify: `src/components/hub/HubWorldsPage.tsx`
- Test: `src/components/hub/hubLogic.test.ts`

**Interfaces:**
- Consumes: `world: WorldState | null`, `playerName: string`, `readyAchievementsCount?: number`, `onEnterWorld`, `onRenameWorld`, `onSelectMarketplace: () => void`, `onSelectProfile: () => void`, `onUiClick: () => void`
- Produces: `HubWorldsPage` with the Spotlight Homeworld card and a 2-column selector option grid containing **Marketplace** (`data-testid="hub-grid-marketplace"`) and **Profile** (`data-testid="hub-grid-profile"`).

- [ ] **Step 1: Update `HubWorldsPageProps` and remove World Management state/handlers**

In `src/components/hub/HubWorldsPage.tsx`:
- Remove `Download`, `RotateCcw`, `Upload` icon imports and `BackupPreviewSummary` import.
- Remove `onResetWorld`, `onExportBackup`, `onPreviewBackup`, `onImportBackup` props and unused backup/reset state (`confirmReset`, `pendingBackupJson`, `pendingPreview`, `backupNotice`, `backupError`, `fileInputRef`, `handleReset`, `handleFileChange`, `handleConfirmRestore`).
- Add `readyAchievementsCount?: number`, `onSelectMarketplace: () => void`, and `onSelectProfile: () => void`.

- [ ] **Step 2: Replace the World Management `<section>` with the 2-button Marketplace & Profile selector grid**

Render a responsive `grid grid-cols-1 sm:grid-cols-2 gap-3` section directly beneath the Spotlight Homeworld card:
- **Marketplace** button (`data-testid="hub-grid-marketplace"`): `Store` icon, title `Marketplace`, short subtitle `Seeds, tools, upgrades & wardrobe`.
- **Profile** button (`data-testid="hub-grid-profile"`): `User` icon, title `Profile`, short subtitle `Stats, masteries, wardrobe & settings`, and emerald count badge when `readyAchievementsCount > 0`.

- [ ] **Step 3: Keep the 2-button grid accessible when `world === null`**

Ensure the loading placeholder renders the world loading card plus the 2-button selector grid below it so players can still open Marketplace or Profile while a world loads.

- [ ] **Step 4: Run tests to verify no regressions**

Run: `bun test src/components/hub/hubLogic.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/hub/HubWorldsPage.tsx
git commit -m "refactor(hub): replace World Management with Marketplace & Profile selector grid"
```

---

### Task 2: Add Full-Screen Back Header & Borderless Top Chrome to `HubProfilePage`

**Files:**
- Modify: `src/components/hub/HubProfilePage.tsx`

**Interfaces:**
- Consumes: existing `HubProfilePageProps` + optional `onExitProfile?: () => void`
- Produces: Full-viewport `HubProfilePage` with a clean borderless top header (`Back` button returning to Overview + `Profile` title).

- [ ] **Step 1: Add `onExitProfile?: () => void` to `HubProfilePageProps`**

Import `ArrowLeft` from `lucide-react` and destructure `onExitProfile` in `HubProfilePage`.

- [ ] **Step 2: Add a minimal borderless top bar inside `HubProfilePage`**

Render a `shrink-0 h-14 px-3 sm:px-5 bg-[#040c1b]/88 flex items-center justify-between gap-3` header (no default `border-b`) with:
- Back button (`data-testid="profile-exit-hub"`) calling `onUiClick()` and `onExitProfile()`.
- Compact `Profile` heading.

- [ ] **Step 3: Verify internal spacing & scroll containers scale cleanly**

Ensure the outer container uses `flex-1 min-h-0 flex flex-col overflow-hidden bg-[#040a17]` so Profile occupies the full viewport with no nested parent shell padding.

- [ ] **Step 4: Run build check**

Run: `npm run build`
Expected: Exit code 0

- [ ] **Step 5: Commit**

```bash
git add src/components/hub/HubProfilePage.tsx
git commit -m "feat(hub): make HubProfilePage full-screen with borderless header and Back button"
```

---

### Task 3: Full-Screen Overlapping Scaling & Borderless Top Bar in `ModeSelection` and `HubMarketplacePage`

**Files:**
- Modify: `src/components/ModeSelection.tsx`
- Modify: `src/components/hub/HubMarketplacePage.tsx`

**Interfaces:**
- Consumes: `HubWorldsPage`, `HubMarketplacePage`, `HubProfilePage`
- Produces: Open Overview landing page with borderless header, zero bottom dock, zero left nav rail, and full-viewport overlapping Marketplace & Profile shells.

- [ ] **Step 1: Remove `border-b` from `HubMarketplacePage` directory header**

In `src/components/hub/HubMarketplacePage.tsx`, line 622: remove `border-b border-white/10` from the minimal Marketplace directory `<header>` so bordering is only applied where needed (e.g., interactive buttons).

- [ ] **Step 2: Refactor `ModeSelection.tsx` shell layout**

In `src/components/ModeSelection.tsx`:
- Remove the desktop left navigation rail (`<aside>`).
- Remove the mobile 3-tab bottom dock (`<nav aria-label="Main Menu Navigation">`).
- Remove `navItems` array and `Globe` icon import (Overview is now the open landing page, not a nav button).
- When `activeTab === 'marketplace'`, render `HubMarketplacePage` inside the full-viewport `fixed inset-0 z-30` overlapping shell (`data-testid="marketplace-fullscreen-shell"`).
- When `activeTab === 'profile'`, render `HubProfilePage` inside a matching full-viewport `fixed inset-0 z-30` overlapping shell (`data-testid="profile-fullscreen-shell"`) with `onExitProfile={() => selectTab('overview')}`.
- On the Overview landing page:
  - Remove default borders from the `<header>` (`alteria-header-weave` without outer border), emblem box, and currency display pills (`bg-transparent` / subtle spacing without card borders). Keep borders only on interactive buttons like `Dev Tools`.
  - Pass `readyAchievementsCount={readyCount}`, `onSelectMarketplace={() => selectTab('marketplace')}`, and `onSelectProfile={() => selectTab('profile')}` into `HubWorldsPage`.

- [ ] **Step 3: Run tests and production build**

Run: `bun test src/components/hub/hubLogic.test.ts && npm run build`
Expected: All unit tests PASS, `vite build` exits 0.

- [ ] **Step 4: Commit**

```bash
git add src/components/ModeSelection.tsx src/components/hub/HubMarketplacePage.tsx
git commit -m "feat(hub): use full-screen overlapping Profile/Marketplace shells and borderless Overview header"
```

---

## Verification Plan

### Automated Tests
```bash
bun test src/components/hub/hubLogic.test.ts
npm run build
```

### Manual Verification
1. Open the Game Menu (`ModeSelection`) on both **mobile portrait** and **desktop landscape**.
2. Confirm **Overview** is the open landing page with:
   - No bottom navigation bar and no left rail.
   - No World Management (Export/Import Backup, Reset World) block.
   - A clean **2-button selector grid** for **Marketplace** and **Profile** (with ready achievement badge when applicable).
   - A **borderless default top bar** (no unnecessary borders on the header bar, emblem box, or currency pills).
3. Tap **Marketplace** → confirm it opens as a **full-viewport overlapping page** (never a smaller window nested inside the parent) and **Back** returns to Overview.
4. Tap **Profile** → confirm it opens as a **full-viewport overlapping page** with a borderless top bar, **Back** returns to Overview, and Settings still contains Backup/Export/Import/Reset.
