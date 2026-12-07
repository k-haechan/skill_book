# Pre-Code Spec Check Template (`review:ask`)

For high-risk changes (`review:ask`), spend **10–15 minutes** filling out this short check *before* generating large diffs with AI. Catching a wrong direction here eliminates multi-round PR rework.

## 1. Change Boundary
- **Goal**: What problem does this solve in 1–2 sentences?
- **Out of scope**: What must NOT be touched in this PR?
- **Stacked PR plan (if >400 lines)**:
  1. PR 1 (Schema / Contract):
  2. PR 2 (Core logic + tests):
  3. PR 3 (Integration / UI):

## 2. External Contracts & Data Schema
- **API / Event contract changes**: Breaking or backward-compatible?
- **DB schema / migration impact**: Expand-and-contract safe? Lock duration / backfill needed?
- **Auth / Permission / Billing impact**: Which actors, roles, or monetary states are affected?

## 3. Core Business Invariants
List 2–4 invariants that must *never* be violated:
1. e.g., No duplicate charge on idempotent retry.
2. e.g., Unauthorized tenant cannot read or mutate another tenant's records.

## 4. Failure Modes & Rollback
- **What happens if an external dependency fails halfway?** (retry, idempotency, compensating action)
- **Concurrency / race conditions**: Double submit, parallel workers, stale reads?
- **Rollback strategy**: Can this be reverted safely with `git revert` or feature flag, or does it require a down-migration?
