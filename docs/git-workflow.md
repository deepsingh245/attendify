# Git workflow

## Branch hierarchy
`main` is the only long-lived branch (the trunk). There is no `develop` or `release` branch. Every feature or fix branch is cut from `main` and merged back into `main` through a GitHub pull request.

```
main ─┬─ folder-structure ─────────── PR #1 ──┐
      ├─ ui ───────────────────────── merged ─┤
      ├─ feature/admin-dashboard ──── PR #2, #4
      ├─ feature/teacher ──────────── PR #3 ──┤
      ├─ fixes/march ──────────────── PR #5 ──┤
      ├─ fixes/23-may ─────────────── PR #6 ──┤  (origin/main = 40c1794)
      └─ fixes/audit-hardening ────── open, PR into main
```

State on 2026-11-22:
- **All older branches are fully merged into `origin/main`.** None has unmerged work (`git branch -a --no-merged origin/main` is empty).
- **Local `main` was 5 commits behind `origin/main`.** Fast-forward it with `git switch main && git pull --ff-only`.
- **`fixes/audit-hardening` was created from `origin/main` with `--no-track`.** Push it with `git push -u origin fixes/audit-hardening`, which creates a matching remote branch and never targets `main`, then open a PR into `main`.

## Day-to-day flow
1. `git switch main && git pull --ff-only`
2. `git switch -c fixes/<topic>` (or `feature/<topic>`)
3. Commit (you), `npm run verify`, then `git push -u origin <branch>`
4. Open a PR into `main`, review it, and merge on GitHub
5. `git switch main && git pull --ff-only`, then delete the merged branch locally and remotely

## Cleanup you can do (optional)
- Delete the merged branches: `folder-structure`, `ui`, `feature/admin-dashboard`, `feature/teacher`, `fixes/march`, `fixes/23-may`.
  - Locally: `git branch -d <name>`.
  - Remote: `git push origin --delete <name>`, or use GitHub's "delete branch" button.
- Two old stashes exist: `stash@{0}` "WIP on main" (from `95f7ae4`), and `stash@{1}` "j" on `feature/admin-dashboard`. Inspect each with `git stash show -p stash@{N}` before dropping it with `git stash drop stash@{N}`.

## AI agents and commits
- Agents never push, and they never commit unless you explicitly ask. The guards are in `AGENTS.md`.
- **Authorized commits:** Claude Code reads the `env` block of `.claude/settings*.json` only at session start, so a mid-session override has no effect. When you want an agent's work committed:
  - either the agent prepares a commit script that you run in your own terminal (this is what was used on 2026-11-22),
  - or you start Claude Code with `ALLOW_AI_GIT_COMMIT=1` in the environment for that session and remove it afterwards.
- Commit messages carry no AI attribution. The `commit-msg` hook rejects `Co-Authored-By`/"Generated with" lines naming an AI, for everyone.
