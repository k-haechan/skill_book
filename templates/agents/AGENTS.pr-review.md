<!--
  Copy this section into your target repository's root AGENTS.md.
  Update PROJECT_STAGE as your repository matures: explore -> build -> harden.
-->

## PR Review & Quality Gates (Ship / Show / Ask)

- **PROJECT_STAGE**: `build` <!-- options: explore | build | harden -->
- **SIZE_LIMIT**: `400` non-generated lines (exceeding triggers `size:xl` and Stacked PR split)
- **SENSITIVE_PATHS (`review:ask`)**: `**/migrations/**`, `**/auth/**`, `**/payment/**`, `infra/**`, `.github/workflows/**`

### 1. Shift-Left Generation Rules (Never Leave These to PR Review)
- Formatting, lint, type checks, and unit tests are deterministic CI responsibilities. Fix them before opening a PR; reviewers must **never** spend comments on them.
- Before modifying sensitive (`review:ask`) paths, write a 10–15 minute spec check covering API/schema contracts, invariants, failure modes, and rollback strategy.
- Keep PRs vertically sliced under 400 lines (schema -> core logic -> integration).

### 2. Track-Calibrated Review Strictness (Reversibility Principle)
- **`review:ship`** (`explore` / low-risk): Check **P0 only** (broken build/crash, critical security, data loss). Do **not** output `[DEFER]`, refactoring ideas, or style feedback.
- **`review:show`** (`build` / standard features): Run Draft AI self-review checking **P0–P1** (missing requirements, API/schema breaks, domain rule violations). Emit `[BLOCK]` and at most 3 `[DEFER]` items. Resolve `[BLOCK]` -> add `ai-reviewed` -> merge first, refine asynchronously.
- **`review:ask`** (`harden` / high-risk paths): Full **P0–P2** review (security boundaries, concurrency, idempotency, partial-failure recovery, performance cliffs). Require explicit human approval before merge.

### 3. Mandatory Output Contract & Session Isolation
- **Separate Generation and Review Sessions**: Never perform final PR review inside the same conversation context that generated the code. Use an isolated read-only subagent or a fresh session given only the diff, requirements, and this `AGENTS.md`.
- **Allowed Finding Tags Only**:
  - `[BLOCK]` — Must fix before merge (within the active track's severity scope).
  - `[DEFER]` — Log for a follow-up issue; does not block merge (omitted in `review:ship`).
- **Hard Ban on `[NIT]`**: Never output nitpicks (naming taste, formatting, speculative abstractions, or defensive checks already guaranteed by types/upstream callers).
