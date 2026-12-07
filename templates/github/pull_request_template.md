## Summary
<!-- 1–3 sentences describing what problem this PR solves and why. -->

## Review Track & Stage
<!-- Auto-labeled by .github/workflows/pr-triage.yml (priority: review:ask > review:show > review:ship). Check the intended track. -->
- [ ] `review:ship` — Low risk (docs, tests, simple UI, Explore/MVP). Merge once CI passes.
- [ ] `review:show` — Standard feature / CRUD (Build). AI self-review in Draft, merge first, refine async.
- [ ] `review:ask` — High risk (DB migration, auth/security, payment, infra, core contract, Harden). Pre-merge human approval required.

**Project Stage**: `explore` | `build` | `harden` *(keep one)*

## Core Invariants & Verification
<!-- What must NOT break? How did you verify it (tests, smoke check)? -->
- [ ] Automated checks pass (lint, typecheck, unit/integration tests)
- [ ] Core scenario verified:

## `review:ask` Spec & Rollback Summary *(fill only for `review:ask`)*
- **API / Schema / Auth Impact**:
- **Failure Mode & Idempotency**:
- **Rollback Plan**:

## Draft Self-Review & Size Check
- [ ] AI self-review completed in an isolated session (`[BLOCK]` items resolved -> attach `ai-reviewed`)
- [ ] Diff is <= 400 non-generated lines (or `size:xl` exception justified below)

**`size:xl` Exception Justification *(only if >400 lines)***:
<!-- Explain why this PR cannot be split into stacked PRs (e.g., mechanical rename/codemod). -->
