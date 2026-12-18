<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Working in this repo — EDITING lock

This repo is shared by András, Petra and their agents (Hermes, kanban workers,
and any other assistant). Only one writer at a time.

## Rule: check `EDITING` before you touch anything

The root file `EDITING` exists **only while someone is editing the repo**. Its
contents say who has it, since when, and what they are doing:

```
EDITING
owner: webdesigner
since: 2026-12-18T12:00:00+01:00
task: Media overlay mobile spacing
```

Before editing, writing, committing or running a generator:

```bash
python3 tools/edit_lock.py status      # FREE (exit 0) or LOCKED (exit 2)
```

- **FREE** → take the lock first, then edit:
  `python3 tools/edit_lock.py acquire <owner> "<short task>"` (atomic; exit 2
  if someone got there first).
- **Guard before writing — the pushback.** Run
  `python3 tools/edit_lock.py guard <owner>` before the first write of any
  batch. It exits 0 only when the repo is free or the lock is yours; exit 2
  means **somebody else is editing**: stop, do not touch a file, do not
  commit, do not remove the lock. The lock stays until its owner releases it.
- **LOCKED by someone else** → **do not edit, do not commit, do not remove the
  lock.** Post a note in the thread, and continue when it is released
  (`python3 tools/edit_lock.py wait <owner> "<task>"` where the environment
  allows it). A request that lands while someone is already editing waits for
  the running edit to finish, then starts from the new HEAD.
- **Release when done** — end of turn, end of your job, or when the kanban card
  finishes (whichever comes last): `python3 tools/edit_lock.py release <owner>`.
  If you abort, release it too. Never leave a lock behind after your turn.
- If the lock looks stale (older than ~2 hours, or the owner is clearly gone),
  confirm with that owner or András before
  `python3 tools/edit_lock.py release <owner> --force`; do not force-release
  someone else's active work.
- Re-entering as the same owner is allowed (`acquire` refreshes the timestamp
  and task).

## What the lock does not do

It is a convention, not an OS mutex: it does not stop anyone who ignores it.
Release the lock **after** committing so the next writer starts from your
commit. Petra's `/admin` publishes directly to GitHub, so the lock covers
local writers only.

The lock file is local only: it is in `.gitignore`, so it is never committed
or deployed. `tools/edit_lock.py` is the helper.
