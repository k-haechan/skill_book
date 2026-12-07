---
name: pr-workflow-bootstrap
description: >-
  Bootstrap a target GitHub repository with the Ship / Show / Ask PR review
  system: sync the 5 standard labels via gh CLI, install GitHub Actions
  auto-labeling and size:xl detection, add the PR template, and merge AGENTS.md
  review rules. Use when onboarding a new or existing repo to this workflow.
---

# PR Workflow Bootstrap (Ship / Show / Ask)

Use this skill to transplant the complete Ship / Show / Ask PR review kit from
`skill_book` into any target GitHub repository in minutes.

## Prerequisites

Verify `node` (>= 20) and `gh` CLI authentication before modifying a remote repo:

```bash
node -v
gh auth status
```

## Steps

### 1. Inspect the Target Repository

Explore the target repo root to identify:
- Existing `.github/` files (`labeler.yml`, `pull_request_template.md`, workflows) so nothing is overwritten without user confirmation.
- Actual project-specific sensitive paths (e.g., `prisma/`, `supabase/migrations/`, `src/modules/auth/`, `src/billing/`, `terraform/`).
- Current project stage (`explore`, `build`, or `harden`) — ask the user if unclear.

### 2. Copy & Customize GitHub Templates

From `<skill_book>/templates/github/`, copy into `<target-repo>/.github/`:
1. `labeler.yml` → `<target-repo>/.github/labeler.yml`
   - Update `review:ask` and `review:ship` globs to match the target repo's real folder structure.
2. `workflows/pr-triage.yml` → `<target-repo>/.github/workflows/pr-triage.yml`
   - Verify default threshold (`400` lines) and ignored lockfile/generated patterns.
3. `pull_request_template.md` → `<target-repo>/.github/pull_request_template.md`

### 3. Add Codebase Review Rules to `AGENTS.md`

Read `<skill_book>/templates/agents/AGENTS.pr-review.md` and merge it into
`<target-repo>/AGENTS.md` (create the file if absent):
- Set `PROJECT_STAGE` to the repo's current stage (`explore` | `build` | `harden`).
- List any repo-specific CI commands (`lint`, `typecheck`, `test`) so reviewers never comment on mechanical checks.

### 4. Sync GitHub Labels (Dry-Run First)

Run the idempotent label sync script against the target repository:

```bash
# Preview changes first
node <skill_book>/scripts/sync-github-labels.mjs --repo <owner/repo> --dry-run

# Apply labels (creates or updates color/description idempotently)
node <skill_book>/scripts/sync-github-labels.mjs --repo <owner/repo>
```

Confirm all 5 labels exist: `review:ship`, `review:show`, `review:ask`, `size:xl`, `ai-reviewed`.

### 5. Install Agent Skills (Optional)

If the user wants project-scoped or global skill installation:

```bash
# Project-local (.agents/skills/)
node <skill_book>/scripts/install-skills.mjs --target <target-repo> --dry-run

# Or machine-global (~/.agents/skills/)
node <skill_book>/scripts/install-skills.mjs --target global-agents --dry-run
```

Re-run without `--dry-run` (add `--force` to overwrite existing copies) once confirmed.

### 6. Verification Checklist

- [ ] `.github/labeler.yml`, `.github/workflows/pr-triage.yml`, `.github/pull_request_template.md` exist and match repo paths.
- [ ] `AGENTS.md` declares `PROJECT_STAGE` and session-isolation / `[NIT]`-ban rules.
- [ ] `gh label list --repo <owner/repo>` shows all 5 standard labels.
- [ ] Local dry-run of `classify-diff.mjs` executes cleanly in the target repo.
