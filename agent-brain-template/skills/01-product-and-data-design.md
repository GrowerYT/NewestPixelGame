# Deep Skill 01: Product, Domain Design, Economy & Data Catalog Architecture

> Covers: Requirements Precision, Core Interactive Loops, Economy/Resource Balance, Modular Catalog & Rule Architecture.

---

## 1. Requirements & Scope Precision
- Preserve **verbatim** every user-supplied entity name, numeric/string ID, rarity/tier, price, formula ratio, ordering, and exclusion.
- Maintain a clear wall between **Confirmed Requirements**, **Labeled Assumptions**, and **Optional Ideas**.
- Never silently invent economy prices, drop probabilities, caps, or irreversible consequences—ask one focused question when missing values are material.

## 2. Core Loop & State Machine Discipline
- Every interactive mechanic or workflow must define:
  - **Entry trigger** (context action, navigation route, hotbar/toolbar equip, or UI command)
  - **Explicit state machine** (idle -> active -> resolving -> reward/outcome or fail -> cooldown)
  - **Feedback triad** (visual cue + audio/haptic cue if applicable + clear UI state)
  - **Failure & interrupt paths** (out of range, insufficient balance/storage, permission revoked, network disconnect).

## 3. Economy, Pricing & Anti-Exploit Balance
When the project includes currencies, credits, points, stores, or exchanges:
- Check **faucet vs. sink**: Can a craft/recycle/buy/sell/refund cycle create net positive currency or infinite progression?
- Guard every purchase, transfer, exchange, and redemption against negative amounts, `0` quantities, overflow, and rounding exploits.
- Route tunable rates, limits, and probabilities through centralized validated config (`sanitizeConfig`) so live balance adjustments stay safe.

## 4. Modular Catalog & Registry Design (Zero-Bloat Split)
Keep core data definitions cleanly layered with zero circular imports:
- **Leaf IDs & Types** — Canonical IDs, enums, and base interfaces (zero imports from renderers, UI, or servers).
- **Catalog Definitions** — Core entity metadata & re-exports.
- **Index & Lookup Helpers** — Fast maps and filtered views.
- **Recipes / Transformations / Migrations** — Rules plus retired-ID migration maps.
- **Rules & Compartments** — Pure classification/eligibility helpers shared cleanly between client and server.
