# Graphify guide

Graphify builds a code knowledge graph (functions, components, imports, calls) that agents query before searching files.

## Setup in this repo
- Installed CLI: `graphify 0.9.48` (Python, on PATH). The Claude skill lives at `~/.claude/skills/graphify/`.
- Graph: `graphify-out/graph.json` (with `GRAPH_REPORT.md`, `graph.html`, `manifest.json`, `cache/`). It is gitignored and fully regenerable.
- Build or refresh with `graphify update .`. This is AST-only, needs no LLM or API key, and takes about 30 s. Use `--force` after deleting code.
- The first build (2026-11-22, commit `fbe9249`) had 131 files, 781 nodes, 2084 edges and 56 communities.

## Queries that work well here
```bash
graphify affected "getCachedUser" --depth 1   # who breaks if this changes (9 pages + sidebar/navbar)
graphify query "which components write attendance records"
graphify explain "markAttendanceForMultipleStudents"
graphify path "LoginPage" "getTeacherById"
graphify god-nodes --top 10                   # hubs: cn(), Button, Card, Teacher, Student, getTeacherById
```

## Limitations
- Static AST only: it doesn't resolve Firestore collection strings, so "who reads `attendance`" needs `graphify affected` on the util functions, not the collection name.
- Community labels are placeholders because no labelling LLM is configured. Ignore the names and use the hub list.
- It goes stale as soon as code changes. Compare "Built from commit" in `GRAPH_REPORT.md` with `git rev-parse HEAD`, and treat any uncommitted edits as unknown to the graph.
- Its TSX parser reports a syntax error on `src/pages/LoginPage.test.tsx` (generic type arguments inside a test), although `tsc` and Vitest compile the file fine. Only test-file symbols are affected.
- Always confirm in source before editing.

## Refresh procedure
After a meaningful change (new or renamed modules, moved functions), run `graphify update .`. `graphify watch .` rebuilds continuously during long sessions.
