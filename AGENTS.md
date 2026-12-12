# AGENTS.md — rules for every AI agent in this repo

Applies to Claude Code, Codex, Cursor and any other agent, including subagents. `CLAUDE.md` imports this file.

## Start of every session
1. Read `AI_CONTEXT.md` (current state, priorities, blockers) and `plans/CURRENT_SPRINT.md`.
2. Read `AGENT.md` for the codebase map (routes, collections, Firebase utilities, conventions).
3. Pick work from `plans/TASKS.md`; update its status and `AI_CONTEXT.md` when you finish.

## Git restrictions (absolute)
- **Never push** (no `git push`, no tags, no remote uploads). Never create or merge PRs.
- **Never commit** unless the user explicitly asks in that moment. Make changes and stage them with `git add`; the user commits.
- **No AI attribution**: no `Co-Authored-By` for Claude/Codex/GPT/Copilot/Gemini, no "Generated with" lines, anywhere. If the user authorizes a commit, use the existing git identity only; never set or change `user.name`/`user.email`.
- **Protect existing work**: never run `reset --hard`, `clean -f`, `checkout -- <path>`, `restore` (other than `--staged`), `rebase`, `--amend`, `stash drop/clear`, `branch -D`, or history rewrites without explicit authorization.

Enforcement (do not disable or bypass):
- `.claude/settings.json` → PreToolUse hook `.claude/hooks/git-guard.mjs` blocks the above for Bash/PowerShell tool calls; `permissions.deny` blocks `git push`.
- `git config core.hooksPath scripts/git-hooks` → `pre-commit`/`pre-push` refuse when run from an agent environment (`CLAUDECODE`, `AI_AGENT`, `CODEX_*`); `commit-msg` rejects AI attribution for everyone.
- Self-test: `npm run test:git-guard`.

Authorized commit procedure (only when the user explicitly asks for a commit):
- Do **not** try to relax the guard mid-session. A settings `env` override is only read at session start, and leaving one in place disables the guard for the next session.
- Prepare the commits as a script (group files, plain messages, no trailers, refuse to run on the wrong branch) and have the user run it in their own terminal. Alternatively, the user starts the session with `ALLOW_AI_GIT_COMMIT=1` and removes it afterwards.
- Branching and PR flow: `docs/git-workflow.md`. Work goes on a branch cut from `main` and reaches `main` by PR.

## Code navigation: Graphify first
Before grepping or reading files cold to answer "where is X / what calls Y / what breaks if I change Z":
- `graphify query "<question>"`, `graphify explain "<node>"`, `graphify path "A" "B"`, `graphify affected "<fn>"`.
- Overview: `graphify-out/GRAPH_REPORT.md`. Details: `docs/architecture/graphify-guide.md`.
- The graph can be stale. Verify in source before editing, and run `graphify update .` after meaningful changes.

## Engineering rules
- Understand existing code before changing it; follow the conventions in `AGENT.md`.
- Make minimal, targeted changes; no speculative abstractions, no comment noise.
- No new dependencies without a stated reason (record it in `AI_CONTEXT.md` decisions).
- Never read, print or commit secrets (`.env`, `functions/.env`, service accounts). Firebase web config is public, but keep it out of docs anyway.
- Never touch production data or deploy (`firebase deploy`, rules, functions) unless the user asks. Use emulators with a `demo-*` project id for tests.
- Dates: attendance keys are local `YYYY-MM-DD`. Use `src/lib/date.ts`, never `toISOString()` or `new Date("YYYY-MM-DD")`.
- A task is DONE only when its tests pass, `npm run verify` has no new failures, the diff has been reviewed, and `plans/TASKS.md` and `AI_CONTEXT.md` are updated. Never skip tests or weaken assertions; record `NOT RUN` with the reason instead.

## Quality gates
`npm run verify` runs typecheck, lint, unit tests and build in that order. Individually: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:rules` (Firestore emulator, needs Java 21+), `npm run test:git-guard`. Results are logged in `docs/testing/verification-results.md`.
