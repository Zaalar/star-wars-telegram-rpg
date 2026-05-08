# Project Rules

## Working Documentation

- Record every project change in `docs/development-log.md`.
- A log entry must briefly state what changed, which files or project areas were affected, and which verification was run.
- If verification could not be run, record the blocker and the remaining risk in the log entry.
- Keep current implemented Pazaak behavior in `docs/pazaak-working.md`.
- When gameplay, Pazaak API fields, PvP matchmaking, spectators, surrender flow, or Pazaak UI behavior changes, update `docs/pazaak-working.md` in the same turn.

## Testing After Code Changes

- After any code change, run the relevant verification before handing the work back.
- Choose the smallest test set that gives confidence for the changed area:
  - frontend changes: `npm run build` from `frontend`;
  - API changes: `python -m py_compile api/app/main.py` and API health check when Docker is running;
  - Docker/config changes: `docker compose config`;
  - realtime/API proxy changes: check `/api/health` and `/socket.io` through the frontend origin.
- Pytest coverage must use explicit test data for each test and assert that the methods under test produce the expected reference values.
- Avoid pytest cases that only prove code runs without errors, unless absence of an error is the behavior being tested.
- If a test cannot be run, state the reason clearly in the final response and name the remaining risk.
- Do not describe a code change as finished until the test result is known or the blocker is documented.
