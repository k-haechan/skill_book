# Ship / Show / Ask Review Rubrics

Use this rubric table to lock review strictness before reading a single line of diff.

## Track Comparison Matrix

| Dimension | `review:ship` | `review:show` | `review:ask` |
| :--- | :--- | :--- | :--- |
| **Typical Scope** | Docs, tests, simple UI/copy, Explore/MVP prototypes | Standard features, CRUD, internal refactors (Build) | DB migrations, auth/RBAC, payments/billing, infra, external API contracts, Harden stage |
| **Severity Scope** | **P0 only** | **P0 – P1** | **P0 – P2** |
| **Allowed Tags** | `[BLOCK]` only | `[BLOCK]`, `[DEFER]` | `[BLOCK]`, `[DEFER]` |
| **Hard Banned** | `[DEFER]`, `[NIT]`, refactoring, style, abstractions | `[NIT]`, formatting, naming preferences, speculative checks | `[NIT]`, formatting, lintable style issues |
| **Comment Budget** | Max 3 `[BLOCK]` | Unlimited `[BLOCK]` (only real P0/P1), max 3 `[DEFER]` | Focused `[BLOCK]`, max 5 `[DEFER]` |
| **Merge Policy** | Merge immediately once CI is green | Resolve `[BLOCK]` in Draft -> `ai-reviewed` -> merge & refine async | Resolve `[BLOCK]` -> `ai-reviewed` -> explicit human approval before merge |

---

## Severity Definitions

### P0 — Critical Failure (`[BLOCK]` in ALL tracks)
- Code cannot compile, boot, or execute the primary path.
- Hardcoded secrets, credential leaks, auth bypass, SQL/command injection, XSS.
- Irreversible data loss or corruption (destructive query without scope/guard).

### P1 — Contract & Requirement Defect (`[BLOCK]` in `review:show` and `review:ask`)
- Missing or contradicted acceptance criteria ("almost right" logic that solves the wrong requirement).
- Breaking public API request/response schema or DB migration conflict.
- Violation of explicit domain invariants or unhandled error path that silently drops state.

### P2 — Operational Resilience & High-Risk Edge Cases (`[BLOCK]` in `review:ask` only; `[DEFER]` in `review:show`)
- Race conditions, missing idempotency keys, non-atomic multi-step writes.
- Partial failure without rollback/compensation.
- Severe performance cliffs (unbounded queries, N+1 on hot path, missing index on migration).
- Architectural boundary violations that will be expensive to unwind later.

### Explicitly Banned (`[NIT]` — NEVER OUTPUT)
- Variable/function naming opinions when intent is already clear.
- Whitespace, quotes, semicolons, import sorting, or anything a linter/formatter handles.
- "Consider extracting a helper" or "nice to have" abstractions for single-use code.
- Defensive null/type checks that are already guaranteed by TypeScript types, schema validators, or upstream callers.

---

## Human-on-the-Loop Verification Guide (15-Minute Timebox)

The human reviewer focuses on **"almost right" code** that passes CI yet breaks intent:
- **`review:ship`**: Confirm CI green + 1 quick smoke check of the core user flow.
- **`review:show`**: Confirm the right problem was solved + all `[BLOCK]` items resolved.
- **`review:ask`**: Personally read the critical diff hunks for:
  1. Business invariants & state transitions
  2. Data integrity & migration reversibility
  3. Authorization boundary & concurrency safety
  4. Rollback / failure recovery path
- **Timebox rule**: If the PR cannot be understood within 15 minutes, stop reviewing and ask the author to split or clarify the PR.
