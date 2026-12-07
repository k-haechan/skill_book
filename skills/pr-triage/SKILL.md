---
name: pr-triage
description: >-
  Classify git diffs into Ship / Show / Ask PR review tracks (review:ship,
  review:show, review:ask), detect oversized diffs (>400 lines, size:xl), run
  pre-code spec checks for high-risk changes, and prepare PRs with the right
  labels. Use before creating a PR, when deciding review strictness, or when
  planning how to split a large AI-generated change.
---

# PR Triage (Ship / Show / Ask)

Use this skill to remove subjectivity from PR reviews by deterministically
mapping changes to a review track based on **reversibility** and **project
stage**, before opening or reviewing a PR.

## Workflow

### 1. Detect Project Stage & Local Rules

Check the target repository's `AGENTS.md` (if present) for:
- `PROJECT_STAGE`: `explore` | `build` | `harden` (default: `build`)
- Repository-specific sensitive paths (extra `review:ask` globs) or custom size threshold (default: `400` lines).

### 2. Run Deterministic Diff Classification

Execute the bundled classifier against the current branch or staged changes:

```bash
# Against base branch (default: origin/main)
node <skill-dir>/scripts/classify-diff.mjs --base origin/main --stage <stage> --json

# Or against staged changes before committing
node <skill-dir>/scripts/classify-diff.mjs --staged --stage <stage> --json
```

The classifier returns:
- `track`: `"review:ship"` | `"review:show"` | `"review:ask"`
- `labels`: Recommended labels (track label + `"size:xl"` if >400 non-generated lines)
- `countedLines` / `ignoredLines`: Line counts excluding lockfiles, snapshots, and generated files
- `askMatches` / `shipMatches` / `defaultMatches`: Matched files per risk bucket
- `splitRecommended`: `true` when `countedLines > maxLines`

### 3. Handle Oversized PRs (`size:xl`)

If `splitRecommended` is `true` (over 400 non-generated lines):
1. Do **not** push straight to review unless the user confirms an intentional exception (e.g., mechanical bulk codemod or generated artifact).
2. Propose a **Stacked PR** vertical split in this order:
   - PR 1: Schema / Types / Interface contracts (`review:ask` or `review:show`)
   - PR 2: Core business logic + unit tests (`review:show` or `review:ask`)
   - PR 3: UI / Integration / Docs wiring (`review:show` or `review:ship`)
3. If the user keeps it as one PR, record the justification in the PR body's `size:xl` exception field.

### 4. Enforce Pre-Code Spec Check for `review:ask`

When `track === "review:ask"` (DB migrations, auth/security, payments/billing, infra, external API contracts, or `harden` stage logic):
- Read [spec-check-template.md](./references/spec-check-template.md).
- Verify the 10–15 minute spec summary (API/schema contract, business invariants, failure modes, rollback plan) **before** writing or finalizing large code changes.

### 5. Draft PR & Apply Labels

1. Populate the PR description using `.github/pull_request_template.md` (if present in the repo) with the track, stage, summary, and verification evidence.
2. Recommend opening as **Draft** for `review:show` and `review:ask` so AI self-review (`pr-review`) runs before requesting human attention:

```bash
# Example for review:show (Draft first for AI self-review)
gh pr create --draft --title "<concise title>" --label "review:show" --body-file <body.md>

# Example for review:ship (ready once CI passes)
gh pr create --title "<concise title>" --label "review:ship" --body-file <body.md>
```

3. Hand off to the **`pr-review`** skill (in a separate review session) for Draft self-review when the track is `review:show` or `review:ask`.
