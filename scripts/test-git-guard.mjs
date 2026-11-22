// Self-test for .claude/hooks/git-guard.mjs and scripts/git-hooks/*.
// Run: node scripts/test-git-guard.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const guard = join(root, '.claude', 'hooks', 'git-guard.mjs');
let failures = 0;

function runGuard(command, env = {}) {
  const res = spawnSync(process.execPath, [guard], {
    input: JSON.stringify({ tool_input: { command } }),
    env: { ...process.env, ALLOW_AI_GIT_COMMIT: '', ...env },
  });
  return res.status;
}

function expect(label, actual, expected) {
  const ok = actual === expected;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} (exit ${actual}, expected ${expected})`);
}

const blocked = [
  'git push origin main',
  'cd foo && git -C . push',
  'git push --tags',
  'git commit -m "x"',
  'git reset --hard HEAD',
  'git clean -fd',
  'git checkout -- src/App.tsx',
  'git restore .',
  'git restore src/App.tsx',
  'git restore --staged --worktree .',
  'git rebase main',
  'git commit --amend --no-edit',
  'git stash drop',
  'git branch -D feature',
  'gh pr create --fill',
  'gh pr merge 5',
  'echo "Co-Authored-By: Claude <noreply@anthropic.com>"',
];
const allowed = [
  'git status',
  'git add -A',
  'git diff --stat',
  'git restore --staged src/App.tsx',
  'git restore --staged .',
  'git checkout main',
  'git checkout -b fixes/new',
  'git log --oneline -5',
  'git stash list',
  'npm run build',
  '',
];

for (const c of blocked) expect(`guard blocks: ${c}`, runGuard(c), 2);
for (const c of allowed) expect(`guard allows: ${c || '<empty>'}`, runGuard(c), 0);
expect('guard allows commit with ALLOW_AI_GIT_COMMIT=1', runGuard('git commit -m x', { ALLOW_AI_GIT_COMMIT: '1' }), 0);
expect('guard still blocks push with ALLOW_AI_GIT_COMMIT=1', runGuard('git push', { ALLOW_AI_GIT_COMMIT: '1' }), 2);

// Git-level hooks, exercised in a throwaway repo so this repo is never touched.
const tmp = mkdtempSync(join(tmpdir(), 'git-guard-'));
const git = (args, env = {}) =>
  spawnSync('git', args, { cwd: tmp, env: { ...process.env, ...env }, encoding: 'utf8' });
try {
  git(['init', '-q']);
  git(['config', 'user.name', 'hook-test']);
  git(['config', 'user.email', 'hook-test@example.invalid']);
  git(['config', 'core.hooksPath', join(root, 'scripts', 'git-hooks').replace(/\\/g, '/')]);
  writeFileSync(join(tmp, 'a.txt'), 'a');
  git(['add', 'a.txt']);

  const agentEnv = { CLAUDECODE: '1', ALLOW_AI_GIT_COMMIT: '' };
  const humanEnv = { CLAUDECODE: '', CLAUDE_CODE_ENTRYPOINT: '', AI_AGENT: '', CODEX_SANDBOX: '', CODEX_THREAD_ID: '', CODEX_MANAGED_BY_NPM: '' };

  expect('pre-commit blocks agent commit', git(['commit', '-q', '-m', 'x'], agentEnv).status !== 0, true);
  expect('commit-msg blocks AI trailer even for humans',
    git(['commit', '-q', '-m', 'x\n\nCo-Authored-By: Claude <noreply@anthropic.com>'], humanEnv).status !== 0, true);
  expect('human commit with clean message succeeds', git(['commit', '-q', '-m', 'clean'], humanEnv).status, 0);

  git(['init', '-q', '--bare', join(tmp, 'remote.git')]);
  git(['remote', 'add', 'origin', join(tmp, 'remote.git')]);
  expect('pre-push blocks agent push (to a local temp bare repo)', git(['push', '-q', 'origin', 'HEAD'], agentEnv).status !== 0, true);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll git-guard checks passed');
process.exit(failures ? 1 : 0);
