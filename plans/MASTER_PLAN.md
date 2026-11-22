# MASTER PLAN

## Goal
Make Attendify safe to run with real school data, correct for its core workflow (taking and reading attendance), and maintainable under automated quality gates, without rewriting the architecture.

## Phases
| Phase | Outcome | State |
|---|---|---|
| 0. Foundations | Docs, Graphify, agent rules, git safeguards, test runner, `npm run verify` | **Done** 2026-11-22 |
| 1. Stop the bleeding (P0) | No plaintext passwords written; versioned and tested Firestore rules; guest-account exposure resolved | Code done. **Owner actions pending:** B-01 (guest accounts), B-02 (deploy rules, scrub data) |
| 2. Core workflow correctness (P1) | Teachers see their classes; attendance saves to the right class and day; no infinite loaders; logout really signs out; type-safe build | **Done** in code, verified by unit tests. E2E still pending (B-06) |
| 3. Trust boundary hardening | Storage behind auth (B-03); server-side roles and custom claims (B-04); rules follow-ups T-046 | Blocked on owner decisions |
| 4. Data efficiency | Scoped queries instead of whole-collection reads (T-028); atomic relationship updates (T-029); attendance backfill (T-045) | Backlog |
| 5. UX and theme consistency | Shared status palette, theme-token migration, charts (T-031, T-032); remove or label mock data (T-033, B-05) | Backlog |
| 6. Test depth | Emulator-backed E2E with Playwright (T-030) | Blocked (B-06) |

## Principles
- Fix by risk and impact, not audit order. Owner decisions are never guessed; they go to `BLOCKERS.md`.
- Every change ships with a regression test and passes `npm run verify`.
- Production data, rules deploys and credentials are only touched by the owner.
