# Shared by the git hooks in this folder. Returns 0 when git is being driven by
# an AI coding agent (Claude Code, Codex, or anything exporting AI_AGENT).
is_ai_agent() {
  [ -n "$CLAUDECODE" ] || [ -n "$CLAUDE_CODE_ENTRYPOINT" ] || [ -n "$AI_AGENT" ] \
    || [ -n "$CODEX_SANDBOX" ] || [ -n "$CODEX_THREAD_ID" ] || [ -n "$CODEX_MANAGED_BY_NPM" ]
}
