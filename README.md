# SpecFlow

A local-first proof of concept for spec-driven development. Specs are typed markdown files in a folder (the
*vault*). SpecFlow shows them as a linked graph, checks that the spec is complete and consistent, hands a task to a
coding agent, runs the tests, and writes the result back into the spec files.

The loop it proves:

```
typed specs -> traceability graph -> coverage checks -> run a task with an agent -> run tests -> results written back
```

## Setup

You need Node 22.18 or newer (22.18+, 24.11+ or 26+) and pnpm. Use WSL (Debian) or any POSIX shell. The `claude` CLI has to be installed and
logged in, and on the `PATH` of the shell that runs the server.

```sh
pnpm install
pnpm --dir examples/target-repo install   # the repo the agent works in has its own dependencies
pnpm dev                                  # API on 127.0.0.1:4317, web app on http://localhost:5173
```

The workspace uses [Vite+](https://viteplus.dev). The `vite-plus` dev dependency provides the `vp` CLI, so the
scripts below work without a global install; with the global `vp` you can also call `vp check`, `vp test` and so on
directly.

Other commands: `pnpm typecheck`, `pnpm test` (Vitest), `pnpm lint` (Oxlint, type-aware), `pnpm fmt` (Oxfmt),
`pnpm check` (format, lint and types in one go), `pnpm build` (web app). Tool settings live in the root
`vite.config.ts`. `examples/` is left out of lint and format because it is a separate project.

`SPECFLOW_PORT` changes the API port (the web dev server proxy reads it too) and `SPECFLOW_CONFIG` points at a
different config file.

### Configuration

`specflow.config.json` in the project root. Paths are relative to the file.

| Key | Meaning |
| --- | --- |
| `vaultDir` | Folder of spec markdown files. By convention this is `.specflow/` at the root of the project the specs describe, as in the example |
| `repoDir` | Repository the agent works in and the tests run in |
| `agentCommand` | Executable started as `<agentCommand> -p --output-format json --permission-mode acceptEdits --allowedTools …`, with the prompt on stdin |
| `defaultTestCommand` | Used when a task has no linked tests |
| `allowedTools` | Shell commands the agent may run itself, in Claude Code permission syntax, passed as `--allowedTools` (default `Bash(pnpm test*)`, `Bash(pnpm typecheck*)`). Without this, headless mode denies every shell command and the agent works blind |
| `timeoutSeconds` | The agent and each test command are killed after this long (default 900) |
| `protectedPaths` | Folders in `repoDir` the agent must not change (default `["tests"]`). The vault is always protected as well. See the tamper guard below |

## Layout

| Path | Contents |
| --- | --- |
| `packages/core` | Zod schemas, parser, graph builder, validators, trace and coverage. No I/O framework. `@specflow/core/client` is the browser-safe entry point |
| `apps/server` | Hono API, file watching, SSE, task runner |
| `apps/web` | Vite, React, Tailwind and shadcn/ui, React Flow canvas |
| `examples/target-repo` | A small TypeScript project whose tests fail until the agent implements the tasks. Its `.specflow/` folder is the password-reset vault, so specs and code live together |

## Data model

Every node is one markdown file with frontmatter. The `id` is the identity, not the path, so files can live in any
folder. Markdown without frontmatter, dot folders and `node_modules` are ignored.

| Type | Id prefix | Fields |
| --- | --- | --- |
| `requirement` | `R-` | `status`: draft, approved, implemented, verified |
| `criterion` | `AC-` | `requirement: [R-…]` (exactly one), `status`: pending, passing, failing |
| `constraint` | `C-` | `applies_to: [R-…]`, free-form `status` |
| `plan` | `P-` | `covers: [R-…]`, free-form `status` |
| `task` | `T-` | `implements`, `criteria`, `depends_on`, `constraints`, `status`: todo, running, done, failed, optional `lastRun` |
| `test` | `TS-` | `verifies: [AC-…]`, `command` (a shell command that exits 0 on success), free-form `status` |

All nodes also have `id`, `type`, `title` and `status`. `[[wikilinks]]` in the body are soft references and show up as
dashed edges. Unresolved wikilinks are ignored.

`lastRun` holds `timestamp`, `agentExitCode`, `testExitCode` and `summary`.

### Validation

Errors: duplicate id, unknown type, schema violation (including malformed frontmatter), broken reference (missing
node or a link to the wrong node type), dependency cycle in tasks.

Warnings: requirement with no criterion, criterion with no test, criterion with no task covering it, task with no
requirement, approved requirement with no plan.

A bad file becomes an issue. It never stops the server.

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/graph` | Nodes, edges and issues |
| `GET /api/nodes/:id` | Raw markdown and parsed frontmatter |
| `PUT /api/nodes/:id` | Body `{ raw, baseRaw? }`. Refused with 422 on schema errors or an id change, and with 409 if the file changed since `baseRaw`. Line endings are kept |
| `GET /api/events` | SSE: `graph`, `run_state`, `run_log`, `ping`. A new client gets the current run and its log so far |
| `POST /api/tasks/:id/run` | Runs a task and answers when it has finished |

The API only accepts requests whose Host and Origin are local, because it runs commands on your machine.

### What a task run does

1. Refuses if a `depends_on` task is not `done`, or if another run is in progress.
2. Builds a context document from the task and only its requirements, criteria, constraints (its own, plus those that
   apply to its requirements), the plan covering its requirements, and the tests that verify its criteria.
3. Sets the task to `running`.
4. Hashes every file under the vault and under each `protectedPaths` folder (SHA-256, `node_modules` skipped).
5. Starts the agent in `repoDir` with an argument array, no shell, and the prompt on stdin. Its output streams to the log. After `timeoutSeconds` it is killed and the run fails without running tests.
6. Hashes the same files again. If any file was modified, added or removed, the run **fails**: the tests are not run,
   no criterion status changes, and the task gets `failed` with the list of changed files in its run log. SpecFlow does
   not revert anything, so review the changes (for example with `git diff`), restore them and run the task again.
7. Otherwise runs the linked test commands (or `defaultTestCommand`) through the shell in `repoDir`, streaming their output.
8. Writes back: task `status` (`done` only if the agent exited 0, did not report `is_error`, and every test passed), `lastRun`, the status of each
   criterion verified by a test that ran (`passing` only if every such test passed), and a dated entry under
   `## Run log` in the task body. Comments and formatting in the frontmatter are preserved.
9. If tests fail, the result says to decide whether the code or the spec is wrong. SpecFlow never edits requirements,
   criteria or tests.

The guard checks the result, not the agent: it cannot stop an edit, only detect it afterwards, and it only covers the
folders you list. Test config outside those folders (for example `vitest.config.ts` or `package.json` scripts) is not
covered. Saving a spec from the web UI while a run is in progress also counts as a change and fails that run.

## Demo script

1. Start the app and open http://localhost:5173. The header shows 2 of 3 requirements covered, 4 of 5 criteria with
   tests, 0 of 4 tasks done. The issues panel lists two warnings: `R-3` has no criterion and `AC-5` has no test.
2. Click a warning. The node is selected, and its upstream and downstream chain stay bright while the rest fades.
   Click `AC-4` to see `R-2`, its two tests and the tasks that satisfy it.
3. Click `R-3`, add a criterion in a new file (for example `examples/target-repo/.specflow/criteria/AC-6.md` with `requirement: [R-3]`)
   in your editor. The graph updates on its own. Or edit an existing file in the right panel and press Save.
4. Select `T-2`. **Run task** is disabled because it waits for `T-1`. Select `T-1` and run it. The node pulses while
   the agent works, the log streams in the panel, and then the tests run.
5. On success `T-1` turns `done`, `AC-4` turns `passing`, and `T-1.md` has a `lastRun` block and a `## Run log` entry.
   `T-2` and `T-3` can now run.
6. Run `T-2`, `T-3`, then `T-4`. `T-4`'s criterion has no test, so it runs the whole suite instead. If the agent
   leaves something broken, the panel tells you to decide whether the code or the spec is wrong, and the task
   shows `failed`.
7. To reset the demo, set the tasks back to `todo` and delete the files the agent added under
   `examples/target-repo/src`, except `users.ts`.

## Assumptions

- The six node types share five `--chart-*` tokens: plans and constraints both use `--chart-5`.
- A requirement is covered when it has at least one criterion. The no-plan warning applies only to approved requirements.
- Link fields that point at a node of the wrong type are broken references.
- The context sent to the agent also lists the tests that will check the work, so it knows what has to pass.
- `--permission-mode acceptEdits` lets the agent edit files but not run shell commands; the tests run from the server.
- A task is `done` only when the agent exits 0 without `is_error` and the tests pass. If the agent cannot start, no tests run.
- With the vault inside `repoDir`, the agent can see and edit the specs and tests. The prompt tells it not to; the
  tamper guard detects it after the run and fails the run (it does not prevent it or undo it).
- The agent is started with the executable name from the config and no shell, so on Windows run SpecFlow from WSL.
- On startup, any task still `running` (the server stopped mid-run) is set to `failed` with a note in its run log.
- The agent's JSON `result` message is added to the run log entry (cut to 240 characters).

## Next steps

Deliberately left out of the POC:

- Preventing edits to the specs and tests instead of only detecting them, for example with a permission rule that denies
  edits to `.specflow/` and `tests/`, or by reverting protected files after a failed guard check.
- A Cancel button for runs. A run can only end by finishing or hitting `timeoutSeconds`.
- Making `POST /api/tasks/:id/run` answer `202` at once instead of when the run ends (the UI already follows progress over SSE).
- Running each task on a git branch or worktree with an approve or reject step, instead of editing the working tree directly.
- Streaming the agent's activity: `--output-format json` only prints once, at the end. `stream-json` would show progress.
- Updating requirement statuses (`implemented`, `verified`) and test statuses from run results.
- Running independent tasks in parallel.
- A real code editor with frontmatter-aware forms instead of a textarea.
- Choosing the web proxy target without an environment variable, and serving the built web app from the API.
- Rate limiting, auth and multi-user use. SpecFlow assumes a single trusted local user.
