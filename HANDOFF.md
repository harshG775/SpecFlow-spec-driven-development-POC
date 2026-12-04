# SpecFlow handoff

`SPEC.md` is the full specification. Follow its process rules.

## State
Milestones 1-3 are committed. Milestones 4-7 are not started.
At handoff, `pnpm typecheck`, `pnpm test` (44 tests) and `pnpm lint` passed.
The real server has never been started on a port; tests call the Hono app in-process.

## What exists
- `packages/core`: zod schemas, parser, vault/graph builder, validators, `traceChain` and `coverage`.
  `@specflow/core/client` is the browser-safe entry point (use it from the web app).
- `apps/server`: config, `GET /api/graph`, `GET|PUT /api/nodes/:id`, `GET /api/events`,
  chokidar watcher, local-only Host/Origin guard.
- `apps/web`: dependencies installed, only `src/lib/utils.ts`. `pnpm dev` and `pnpm build` do not work yet.
- No `specflow.config.json`, example vault or target repo yet.

## Decisions to keep
- Markdown without frontmatter is ignored, as are dot folders and `node_modules`.
- A link to the wrong node type is a broken reference. Unresolved wikilinks are ignored.
- Constraint, plan and test `status` is any non-empty string.
- A requirement is "covered" when it has at least one criterion.
- The no-plan warning applies only to status `approved`.
- `PUT` body is `{ raw, baseRaw? }`; id changes are refused, stale writes get 409, line endings are kept.
- Port 4317 on 127.0.0.1; `SPECFLOW_PORT` and `SPECFLOW_CONFIG` override.
- TypeScript 6.0 (typescript-eslint did not support 7), chokidar 5 (6 needs Node 22.22).

## Notes for the remaining milestones
Check current docs before relying on these.
- Web: `apps/web/tsconfig.json` already maps `@/*` and includes `vite.config.ts`; Vite needs the same alias
  and an `/api` proxy to port 4317. React Flow 13 replaced the `colorMode` prop with automatic detection.
- Never import `@specflow/core` (the root entry) in the web app: it pulls in gray-matter.
- SSE currently emits only `graph` and `ping`; add run and log events to `serverEventSchema` with the runner.
  Run logs must also reach clients that connect mid-run.
- A run can outlast a browser request timeout, so the UI should take the result from SSE, not only the POST.
- Write-back should edit frontmatter in place (the `yaml` package's document API keeps comments;
  it is not installed yet). Re-read the task file just before writing.
- Headless agent: add `--permission-mode acceptEdits` to the `claude -p ... --output-format json` arguments,
  and ignore stdin. Checked in the docs only, not with a real run.
- `examples/target-repo` needs its own `pnpm-workspace.yaml`, or pnpm treats it as part of the root workspace.
