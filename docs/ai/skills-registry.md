# Skills registry

What each AI capability is, why it was chosen, and how to use it here. Researched 2026-11-22. "Installed" means available in this environment today.

## In use (installed)
| Skill / tool | Source | Use here | Invoke |
|---|---|---|---|
| **graphify** 0.9.48 | `~/.claude/skills/graphify` + Python CLI | Graph-first navigation and change-impact analysis (mandatory, see `AGENTS.md`) | `graphify query/explain/path/affected`, `/graphify` |
| **/security-review** | Built into Claude Code (Anthropic) | Review security-sensitive diffs (auth, rules, uploads) before handing work back | `/security-review` |
| **/code-review** | Built into Claude Code | Correctness review of the working-tree diff | `/code-review` |
| **/simplify** | Built into Claude Code | Reuse and simplification pass after a fix lands | `/simplify` |
| **emil-design-eng** | User skill `~/.claude/skills/emil-design-eng` | Interaction polish (focus, hover, transitions) when touching UI components | Skill tool |
| **run** | Built into Claude Code | Launch the app to check UI changes | `/run` |
| **Vitest 3 + Testing Library + jsdom** | npm (devDependencies) | Unit and component tests. Chosen because it reuses `vite.config.ts` aliases with no extra build config. | `npm test` |
| **@firebase/rules-unit-testing 5.x + Firebase emulator** | npm (Google, Apache-2.0) | Firestore rules tests. v5 is used because v6 needs firebase 13 and this app pins firebase ^12. | `npm run test:rules` |
| **Git guard** | This repo (`.claude/hooks/git-guard.mjs`, `scripts/git-hooks/`) | Enforces the git restrictions | `npm run test:git-guard` |

## Applied as guidance (not installed as files)
The audits in `docs/audits/` were run against these rule sets:
- **Vercel `react-best-practices` and `composition-patterns`**: github.com/vercel-labs/agent-skills, MIT, text-only `SKILL.md` and rule files. About 10–13 % of the rules are Next.js/RSC-specific (`server-*`, `React.cache`, `next/dynamic`); ignore those for this Vite SPA on React 18.
- **OWASP ASVS 5.0.0** (asvs.owasp.org). Relevant chapters: V1–V9, V13, V14, V16. V10–V12 only partly apply, and V17 does not apply.

## Recommended for the user to install (not installed by the agent)
These change the global Claude Code configuration or execute third-party scripts, so the user should install them deliberately:
| Candidate | Install | Notes |
|---|---|---|
| Vercel agent-skills | Copy `skills/react-best-practices` and `skills/composition-patterns` into `.claude/skills/` (text only), or `npx skills add vercel-labs/agent-skills` | Best fit for ongoing React work |
| Trail of Bits skills (CC-BY-SA-4.0) | `/plugin marketplace add trailofbits/skills` | Use `differential-review` and `insecure-defaults`. `static-analysis` runs `run-scans.sh` (semgrep, clones rule repos), so review its scripts first. Skip `firebase-apk-scanner` (Android). |
| Anthropic `security-guidance` plugin | `/plugin install security-guidance@claude-plugins-official` | Runs Python hooks and reviews every turn and commit, which costs tokens; evaluate before enabling |
| `anthropics/claude-code-security-review` GitHub Action | Workflow + `CLAUDE_API_KEY` secret | Only for trusted PRs; the repo says it is not hardened against prompt injection |

Unverified: the exact per-plugin licences inside `claude-plugins-official`, and whether the Vercel rules assume React 19 APIs.
