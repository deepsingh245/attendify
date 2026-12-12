# CLAUDE.md

@AGENTS.md

## Claude Code specifics
- Project hooks and permissions live in `.claude/settings.json` (shared). Personal allowances go in `.claude/settings.local.json`.
- Skills to use here are listed in `docs/ai/skills-registry.md`. Use `/security-review` for security-sensitive diffs and `/code-review` before handing work back.
- When delegating to subagents, give each one exclusive file ownership (see `docs/ai/agent-responsibilities.md`) and restate the git rules above. They apply to subagents too.
