---
name: pr-review
description: >-
  Perform track-calibrated AI PR reviews using Ship / Show / Ask labels
  (review:ship, review:show, review:ask) with mandatory session isolation,
  strict [BLOCK]/[DEFER] severity tagging, and zero [NIT] output. Use when
  reviewing a GitHub PR, running Draft self-review before asking a human, or
  verifying a local branch diff.
---

# Track-Calibrated PR Review (Ship / Show / Ask)

Review diffs according to **reversibility and track strictness**, eliminating
nitpick noise and preventing early-stage over-engineering.

## Mandatory Guardrails

1. **Session Isolation (Do Not Review Your Own Generation Context)**:
   - If this conversation **authored the code** being reviewed, you share the author's blind spots.
   - Spawn an independent read-only subagent (e.g., `research` / isolated reviewer) passing **only**:
     - The diff (`git diff` or `gh pr diff <num>`)
     - The PR description / requirements
     - The target repo's `AGENTS.md`
     - The detected review track (`review:ship` | `review:show` | `review:ask`) and [track-rubrics.md](./references/track-rubrics.md)
   - If subagent delegation is unavailable, explicitly inform the user and output a self-contained copy-paste prompt for a fresh review session.

2. **No Mechanical / Linter Comments**:
   - Formatting, import order, lint, and type checks belong to deterministic CI. Never comment on issues CI catches.

3. **Forced Tagging & Hard Ban on `[NIT]`**:
   - Every finding MUST start with `[BLOCK]` or `[DEFER]`.
   - **`[NIT]` is strictly forbidden.** Never output naming preferences, minor stylistic tweaks, speculative abstractions, or redundant defensive checks already guaranteed by upstream layers.

## Procedure

### 1. Resolve Track, Labels, and Diff

- **For a GitHub PR**:
  ```bash
  gh pr view <PR_NUMBER> --json number,title,body,isDraft,labels,baseRefName,headRefName
  gh pr diff <PR_NUMBER>
  ```
- **For a local branch** (no PR yet):
  Run `node <pr-triage-dir>/scripts/classify-diff.mjs --base <base> --stage <stage> --json` to infer the track and check for `size:xl`.

Check these conditions immediately:
- **Duplicate review check**: If `ai-reviewed` is already attached and no new commits were pushed since the last AI review, tell the user and stop unless they explicitly ask for a re-review.
- **Oversized PR check (`size:xl`)**: If `size:xl` is present (or non-generated diff > 400 lines) and the PR body has **no explicit split-exception justification**, output `SPLIT_RECOMMENDED` with a Stacked PR proposal instead of a line-by-line review.

### 2. Lock Review Mode to Track Rubric

Read [track-rubrics.md](./references/track-rubrics.md) and apply the exact mode:

- **`review:ship`** (Explore / Low Risk):
  - Check **P0 only**: broken build/runtime crash, critical security vulnerability, or data loss.
  - **Forbidden**: `[DEFER]`, refactoring, abstractions, style, naming. Max 3 `[BLOCK]` items. If no P0 issues exist, immediately approve for merge once CI passes.
- **`review:show`** (Build / Standard Feature):
  - Check **P0–P1**: requirement gaps, API contract breaks, DB schema conflicts, core domain rule violations, broken error paths.
  - Output `[BLOCK]` for P0–P1; cap `[DEFER]` at 3 high-value backlog items (architecture debt, duplication). Zero `[NIT]`.
- **`review:ask`** (High Risk / Harden):
  - Check **P0–P2**: everything in `review:show` plus security/auth boundaries, concurrency/idempotency, partial-failure recovery, rollback safety, performance cliffs, and business invariants.
  - Always highlight what the **human reviewer (Human-on-the-loop)** must personally verify within a 15-minute timebox.

### 3. Produce Structured Output

Format the review strictly using [review-output-template.md](./references/review-output-template.md).

Every `[BLOCK]` item must include:
- Exact file path and line range
- Concrete failure scenario (not hypothetical hand-waving)
- Minimal fix needed to unblock merge

### 4. Close Out Draft Self-Review (`ai-reviewed`)

When reviewing a **Draft PR** (`review:show` or `review:ask`):
- If **`[BLOCK]` count is 0**:
  - Offer (or execute if explicitly instructed) to mark the PR as self-reviewed:
    ```bash
    gh pr edit <PR_NUMBER> --add-label "ai-reviewed"
    ```
  - State the next track action:
    - `review:ship` → Merge immediately once CI passes.
    - `review:show` → Mark Ready and merge first; track any `[DEFER]` items asynchronously.
    - `review:ask` → Mark Ready and request human approval focusing on the listed Human-on-the-loop checkpoints.
- If **`[BLOCK]` count > 0**:
  - Keep the PR in Draft until every `[BLOCK]` is resolved, then re-verify only the touched blocks.
