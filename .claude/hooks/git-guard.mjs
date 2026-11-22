#!/usr/bin/env node
// PreToolUse guard for Bash/PowerShell tool calls. Blocks git operations that
// agents must never run on their own (see AGENTS.md "Git restrictions").
// Exit code 2 blocks the tool call and shows stderr to the agent.
// Commit override: the user sets ALLOW_AI_GIT_COMMIT=1 in the environment
// Claude Code was started from, only when they explicitly want an agent commit.

import { readFileSync } from 'node:fs';

const RULES = [
  { re: /\bgit\b[^\n;&|]*\spush\b/i, why: 'git push is forbidden for agents.' },
  { re: /\bgh\s+pr\s+(create|merge)\b/i, why: 'creating or merging pull requests is forbidden for agents.' },
  { re: /\bgit\b[^\n;&|]*\sreset\s[^\n;&|]*--hard\b/i, why: 'git reset --hard discards work.' },
  { re: /\bgit\b[^\n;&|]*\sclean\s[^\n;&|]*-[a-z]*f/i, why: 'git clean -f deletes untracked work.' },
  { re: /\bgit\b[^\n;&|]*\scheckout\b[^\n;&|]*\s(--|\.)(\s|$)/i, why: 'discarding working-tree changes with checkout is forbidden.' },
  { re: /\bgit\b[^\n;&|]*\srestore\b(?![^\n;&|]*--staged)/i, why: 'discarding working-tree changes with restore is forbidden (only --staged is allowed).' },
  { re: /\bgit\b[^\n;&|]*\srestore\b[^\n;&|]*--worktree\b/i, why: 'discarding working-tree changes with restore is forbidden (only --staged is allowed).' },
  { re: /\bgit\b[^\n;&|]*\srebase\b/i, why: 'git rebase rewrites history.' },
  { re: /\bgit\b[^\n;&|]*--amend\b/i, why: 'amending commits rewrites history.' },
  { re: /\bgit\b[^\n;&|]*\sstash\s+(drop|clear)\b/i, why: 'dropping stashes discards work.' },
  { re: /\bgit\b[^\n;&|]*\sbranch\s[^\n;&|]*-D\b/, why: 'force-deleting branches discards work.' },
  { re: /\bgit\b[^\n;&|]*\sfilter-(branch|repo)\b/i, why: 'history rewrites are forbidden.' },
  { re: /co-authored-by:[^\n]*(claude|anthropic|codex|openai|chatgpt|gpt|copilot|gemini)/i, why: 'AI co-author attribution is forbidden.' },
  { re: /generated with[^\n]*(claude|codex|chatgpt|copilot)/i, why: 'AI attribution lines are forbidden.' },
];

const COMMIT_RE = /\bgit\b[^\n;&|]*\scommit\b/i;

function readCommand() {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
    return String(input?.tool_input?.command ?? '');
  } catch {
    return '';
  }
}

const command = readCommand();
if (!command) process.exit(0);

for (const { re, why } of RULES) {
  if (re.test(command)) {
    process.stderr.write(`Blocked by .claude/hooks/git-guard.mjs: ${why} Ask the user to run it themselves.\n`);
    process.exit(2);
  }
}

if (COMMIT_RE.test(command) && process.env.ALLOW_AI_GIT_COMMIT !== '1') {
  process.stderr.write(
    'Blocked by .claude/hooks/git-guard.mjs: agents must not commit. Stage changes with `git add` and let the user commit.\n'
  );
  process.exit(2);
}

process.exit(0);
