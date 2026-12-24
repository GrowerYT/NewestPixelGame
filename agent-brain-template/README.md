# Universal Agent Brain Starter Template (`/agent-brain-template/`)

> **Status:** `UNCONFIGURED` *(Not yet bound to any unique project)*

This folder is a clean, project-agnostic copy of the **7-Layer Agent Brain** (`BOOTLOADER`, `MANIFEST`, `Logic Engine`, `25 Workflows + AUTO{ + MEM{`, `Dual-Layer Skills`, `Standards`, `Adversarial Lenses`, `Runbooks`, `Contracts`, `Templates`, and `L5 Persistent Memory`).

---

## How to Use This in a New Project

1. **Copy into your new project root as `/.agent/`:**
   Place all contents of `/agent-brain-template/` inside `/.agent/` at the root of your target repository (excluding or deleting this `README.md` if desired).
2. **Load the Bootloader System Instructions:**
   Open `BOOTLOADER_SYSTEM_INSTRUCTIONS.md`, copy the `<agent_system_instructions>` XML block, and paste it into your AI Studio Custom System Instructions panel.
3. **Bind the Brain to Your New Project (First Session):**
   - If the new project already has code, run:
     `RECONSTRUCT{ Inspect the repository and map architecture, stack, registries, and contracts`
     followed by `MEM{ sync` to populate `architecture.md`, `contracts/*`, and `memory/*` from verified source code.
   - If starting from scratch, run:
     `IDEA{` or `SPEC{` to define your project's vision, stack, and core rules, then lock confirmed choices with `MEM{`.
4. **Check `USER_MANUAL.md`** anytime for the `KEYWORD{` command cheat sheet.

---

## Design Principles Preserved
- **Progressive Disclosure:** The <8 KB Bootloader points to `MANIFEST.md`, which routes the AI to load *only* the files needed for the current task.
- **L7 Mandatory Approval Gate:** No keyword (`AUTO{`, `BUILD{`, `OP3{`, `MEM{`) ever bypasses user approval before editing code, configs, schemas, or memory.
- **Truth Hierarchy:** `Inspected Live Source Code` > `Confirmed /.agent/memory/` > `Proposals & Assumptions`.
- **Zero Runtime Footprint:** Keep `/.agent/` strictly outside `src/`, `public/`, and production `dist/` bundles.
