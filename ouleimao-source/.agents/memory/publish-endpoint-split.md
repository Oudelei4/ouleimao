---
name: Publish endpoint split
description: The publish form uses /api/submissions, not /api/tasks; their task-insert field lists can silently drift.
---

# Publish goes through /api/submissions, not /api/tasks

The 发布需求 form (`artifacts/ai-jie-dan/src/pages/publish.tsx`) POSTs to
**`POST /api/submissions`** (submissions.ts), which inserts into `tasksTable`
inside a transaction (submission + task double-write). There is ALSO a
`POST /api/tasks` handler (tasks.ts) that inserts into `tasksTable`, but the
publish UI does NOT use it.

**Why this matters:** the two handlers each maintain their own
`tx.insert(tasksTable).values({...})` field list. A new task column added to the
`/api/tasks` insert will silently NOT be saved on real publishes unless also
added to `/api/submissions`. This exact bug shipped: `needDeposit` /
`depositAmount` were handled only in `/api/tasks`, so every published task saved
deposit as null and the 需求大厅 showed nothing.

**How to apply:** whenever you add/persist a new task field, update BOTH inserts
(submissions.ts AND tasks.ts) and keep their validation in sync. Ideally factor
the shared deposit/validation logic into a helper to prevent drift.

## Fields confirmed missing from /api/submissions (now fixed)

Fields that were in `POST /api/tasks` but NOT in `POST /api/submissions` and have since been patched in:
- `needDeposit` / `depositAmount` — added in V8.3-C5.1
- `matchTags` / `recommendedProviderTypes` — added in V8.3-E1

**Pattern**: whenever a new column is added to the `tasksTable` insert in `tasks.ts`, check `submissions.ts` too.
