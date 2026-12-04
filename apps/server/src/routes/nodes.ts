import { nodeUpdateSchema, parseSpecFile, type NodeDetail, type ParsedFile } from "@specflow/core";
import { Hono } from "hono";
import type { VaultStore } from "../store";

const SCHEMA_ERRORS = new Set(["parse_error", "unknown_type", "schema_violation"]);

const detail = (id: string, file: ParsedFile): NodeDetail => ({
    id,
    path: file.path,
    raw: file.raw,
    frontmatter: file.frontmatter,
});

/** Browsers normalise textarea content to LF; keep the file's own line endings. */
function matchLineEndings(next: string, previous: string): string {
    return previous.includes("\r\n") ? next.replace(/\r?\n/g, "\r\n") : next;
}

export function nodeRoutes(store: VaultStore): Hono {
    const routes = new Hono();

    routes.get("/:id", async (c) => {
        const id = c.req.param("id");
        const file = (await store.load()).filesById.get(id);
        return file ? c.json(detail(id, file)) : c.json({ error: `No node "${id}"` }, 404);
    });

    routes.put("/:id", async (c) => {
        const id = c.req.param("id");
        const body = nodeUpdateSchema.safeParse(await c.req.json().catch(() => null));
        if (!body.success) return c.json({ error: 'Expected a JSON body with a "raw" string' }, 400);

        const file = (await store.load()).filesById.get(id);
        if (!file) return c.json({ error: `No node "${id}"` }, 404);
        if (body.data.baseRaw !== undefined && body.data.baseRaw !== file.raw) {
            return c.json({ error: `${file.path} changed on disk since you opened it` }, 409);
        }

        const raw = matchLineEndings(body.data.raw, file.raw);
        const parsed = parseSpecFile({ path: file.path, raw });
        if (!parsed) return c.json({ error: "The file must start with frontmatter" }, 422);
        const issues = parsed.issues.filter((issue) => SCHEMA_ERRORS.has(issue.code));
        if (issues.length > 0) return c.json({ error: "Not saved: schema errors", issues }, 422);
        if (parsed.id !== id) {
            return c.json({ error: `The id is the node's identity and must stay "${id}"` }, 422);
        }

        await store.write(file.path, raw);
        return c.json(detail(id, parsed));
    });

    return routes;
}
