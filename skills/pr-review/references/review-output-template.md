# PR Review Output Template

Always emit reviews in this exact structure. Omit empty `[DEFER]` sections for `review:ship`. Never emit a `[NIT]` section.

```markdown
## AI Review Summary

- **Track**: `review:ship` | `review:show` | `review:ask`
- **Project Stage**: `explore` | `build` | `harden`
- **Review Session**: Isolated (separate from code generation)
- **Diff Size**: `<N>` non-generated lines (`size:xl` if >400)
- **Verdict**: `APPROVE` | `CHANGES_REQUESTED` | `SPLIT_RECOMMENDED`

---

### [BLOCK] Must Fix Before Merge
*(Write `None.` if 0 blocking issues.)*

1. **[BLOCK] `<short title>`** — `<file_path>:<start-end>`
   - **Why it blocks (P0/P1/P2)**: <concrete failure or invariant violation>
   - **Minimal fix**: <smallest change required to unblock>

---

### [DEFER] Non-Blocking Backlog Items
*(Omit entirely for `review:ship`. Max 3 for `review:show`, max 5 for `review:ask`.)*

1. **[DEFER] `<short title>`** — `<file_path>:<start-end>`
   - **Why defer**: <future risk or tech debt worth tracking in a follow-up issue, does not block this PR>

---

### Human-on-the-Loop Checkpoints (<= 15 min)
- [ ] <1–3 concrete questions the human should verify (intent, invariant, migration/rollback)>

### Next Action
- <Exact next step: e.g., "Fix 1 [BLOCK] item in Draft, then re-check and add `ai-reviewed`." or "0 [BLOCK] items — add `ai-reviewed` and proceed with track merge policy.">
```
