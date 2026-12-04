# Build a POC: "SpecFlow", a spec-driven development tool

## Goal
Build a local-first proof of concept for a spec-driven development (SDD) tool. Specs live as typed markdown files in a folder (an "vault"). The app reads them, shows them as a linked graph, checks that the spec is complete and consistent, and can hand a task to a coding agent and report pass/fail back into the spec files.

The POC must prove one loop end to end:
write typed specs -> see the traceability graph -> validate coverage -> run a task with an agent -> run tests -> results written back to the spec files.

## Tech stack (fixed)
- TypeScript everywhere, strict mode. No Python.
- pnpm only. Use `pnpm`, `pnpm dlx`, `pnpm exec`. Never npm or npx.
- pnpm workspace with three packages:
  - `packages/core`: parsing, schemas, graph building, validation (no I/O framework dependencies)
  - `apps/server`: Node + Hono API, file watching, agent runner
  - `apps/web`: Vite + React + Tailwind + shadcn/ui
- Libraries: `gray-matter` (frontmatter), `zod` (schemas), `chokidar` (watch), `@xyflow/react` (graph canvas), `vitest` (tests), `@hono/node-server`.
- UI must use shadcn design tokens (`bg-background`, `text-foreground`, `border-border`, `bg-card`, `text-muted-foreground`, `bg-destructive`, etc.). No hardcoded Tailwind color classes like `bg-blue-500`. For node-type colors, use the `--chart-1` to `--chart-5` CSS variables.
- Environment: VS Code on Windows with WSL (Debian). Use POSIX paths and `node:path`.

## Data model
Every node is one markdown file with zod-validated frontmatter. The vault is a plain folder of `.md` files, organized however the user likes. The `id` is the identity, not the path.

Common frontmatter: `id`, `type`, `title`, `status`.

Node types and their link fields (all link fields are arrays of node ids):
- `requirement` (id prefix `R-`): status `draft | approved | implemented | verified`
- `criterion` (`AC-`): `requirement: [R-...]` (exactly one), status `pending | passing | failing`
- `constraint` (`C-`): `applies_to: [R-...]`
- `plan` (`P-`): `covers: [R-...]`
- `task` (`T-`): `implements: [R-...]`, `criteria: [AC-...]`, `depends_on: [T-...]`, `constraints: [C-...]`, status `todo | running | done | failed`, optional `lastRun` object (timestamp, agent exit code, test exit code, summary)
- `test` (`TS-`): `verifies: [AC-...]`, `command: string` (shell command that exits 0 on success)

Also parse `[[wikilinks]]` in the markdown body as soft references that appear as dashed edges in the graph.

## Validation rules (in `packages/core`, pure functions, unit tested)
Return a list of issues with `severity` (error | warning), `code`, `nodeId`, `message`:
- error: duplicate id, unknown type, schema violation, broken reference, dependency cycle in tasks
- warning: requirement with no criterion, criterion with no test, criterion with no task covering it, task with no requirement, approved requirement with no plan

## Server (`apps/server`)
Config file `specflow.config.json` in the project root:
`{ "vaultDir": "...", "repoDir": "...", "agentCommand": "claude", "defaultTestCommand": "pnpm test" }`

Endpoints:
- `GET /api/graph`: nodes, edges, issues
- `GET /api/nodes/:id`: raw markdown plus parsed frontmatter
- `PUT /api/nodes/:id`: write the markdown back to disk, preserving frontmatter formatting where possible; reject if validation produces schema errors for that node
- `GET /api/events`: SSE stream that pushes graph updates when files change on disk (chokidar) and streams agent run logs
- `POST /api/tasks/:id/run`: runs the task (details below)

Task run flow:
1. Refuse if any `depends_on` task is not `done`.
2. Build a focused context document from the task plus only its linked requirements, criteria, constraints, and covering plan (not the whole vault).
3. Set the task status to `running`.
4. Spawn the agent headlessly in `repoDir`: `claude -p "<prompt>" --output-format json`, where the prompt contains the context document and the instruction: implement this task only, do not change the spec files, do not work on other tasks. Stream stdout and stderr to the SSE log.
5. After the agent exits, run the linked test commands (or `defaultTestCommand` if none), in `repoDir`, and stream the output.
6. Write results back into the vault: task `status` (done or failed), `lastRun` frontmatter, and criterion statuses (passing or failing) for the criteria verified by tests that ran. Append a dated `## Run log` entry to the task body with a short summary.
7. If the tests fail, the response must clearly tell the user to decide whether the code or the spec is wrong. Do not auto-modify specs.

Run only one task at a time. Use `child_process.spawn` with an argument array, never string-interpolated shell commands, except for user-configured test commands which run through the shell.

## Web UI (`apps/web`)
- Left: file/node list grouped by type with status badges, plus a search box.
- Center: graph canvas (React Flow). Custom node component per type using chart tokens. Edges labeled by relation (`implements`, `verifies`, etc.). Auto layout with dagre or a simple layered layout. Node border or badge shows status (running, passing, failing). Clicking a node selects it.
- Right panel for the selected node: frontmatter summary, a markdown editor (a plain textarea with save is fine for the POC), a "Run task" button on task nodes, and a live log view that follows the SSE stream.
- Bottom or top bar: Issues panel listing validation errors and warnings. Clicking an issue selects the node.
- Traceability highlighting: selecting a node highlights its full upstream and downstream chain (requirement -> criterion -> test -> task) and dims everything else.
- Show a header badge with the counts: requirements covered, criteria with tests, tasks done.

## Example vault
Create `examples/vault/` with a realistic "password reset" feature: 3 requirements, 5 criteria, 2 constraints, 1 plan, 4 tasks with dependencies, and 5 tests. Intentionally leave one requirement without a criterion and one criterion without a test so the warnings are visible on first launch. Create `examples/target-repo/` as a minimal TypeScript project (pnpm, vitest) the agent can work in, with the test command wired up.

## Build process
Work in these milestones. Commit after each with a clear message, and make sure `pnpm typecheck` and `pnpm test` pass before moving on.
1. Workspace scaffold, tsconfig, lint, vitest
2. `core`: schemas, parser, graph builder, validators, with unit tests for every validation rule
3. `server`: config, graph endpoints, file watching, SSE
4. `web`: shadcn setup, graph canvas, node list, node panel with editing
5. Issues panel and traceability highlighting
6. Task runner end to end, using the example vault and target repo
7. README with setup, the data model, and a short demo script

## Code quality rules
- Production-quality code. No placeholders, no TODO stubs, no fake data in application code, no commented-out code.
- Small, focused modules. Explicit types, no `any`. Validate all external input with zod.
- Handle errors properly: malformed frontmatter must produce an issue, not crash the server.
- Do not add features beyond this spec (no auth, no database, no multi-user, no drag-to-connect editing). If you think something is missing, note it in the README under "Next steps" instead of building it.

## Process rules
- Do NOT start long-running processes (dev servers, watchers, slow builds) with your shell tool. When something needs to run, print the exact command for me to run in my own terminal. Quick commands (typecheck, unit tests, installs) are fine to run.
- Do not ask me questions. If something is ambiguous, pick the simplest reasonable option, and list your assumptions at the end.
- When you finish, give me a short summary: what works, how to run it, the assumptions you made, and what you deliberately left out.