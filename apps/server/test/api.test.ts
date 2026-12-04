import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { graphSchema, serverEventSchema, type ServerEvent } from "@specflow/core";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { createApp } from "../src/app";
import { EventHub } from "../src/hub";
import { TaskRunner } from "../src/runner/runner";
import { VaultStore } from "../src/store";
import { watchVault } from "../src/watcher";
import { md, requirementMd, tempDir } from "./helpers";

async function setup(files: Record<string, string>) {
    const root = await tempDir(files);
    const store = new VaultStore(root);
    const hub = new EventHub();
    const config = { repoDir: root, agentCommand: "claude", defaultTestCommand: "pnpm test" };
    const runner = new TaskRunner({ store, hub, config });
    return { root, store, hub, app: createApp({ store, hub, runner }) };
}

const put = (raw: string, baseRaw?: string) => ({
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ raw, baseRaw }),
});

describe("GET /api/graph", () => {
    it("turns a malformed file into an issue instead of failing", async () => {
        const { app } = await setup({
            "a/R-1.md": requirementMd("R-1"),
            "bad.md": md(["id: [oops"]),
            ".obsidian/hidden.md": requirementMd("R-9"),
        });
        const response = await app.request("/api/graph");
        expect(response.status).toBe(200);
        const graph = graphSchema.parse(await response.json());
        expect(graph.nodes.map((n) => n.id)).toEqual(["R-1"]);
        expect(graph.issues.map((i) => i.code)).toContain("parse_error");
    });

    it("refuses requests that did not come from this machine", async () => {
        const { app } = await setup({});
        const rebound = await app.request("http://evil.example/api/graph");
        const crossSite = await app.request("/api/graph", {
            headers: { origin: "https://evil.example" },
        });
        expect([rebound.status, crossSite.status]).toEqual([403, 403]);
    });
});

describe("/api/nodes/:id", () => {
    const original = requirementMd("R-1");

    it("returns raw markdown and frontmatter", async () => {
        const { app } = await setup({ "R-1.md": original });
        const body = await (await app.request("/api/nodes/R-1")).json();
        expect(body).toMatchObject({ path: "R-1.md", raw: original, frontmatter: { id: "R-1" } });
        expect((await app.request("/api/nodes/R-2")).status).toBe(404);
    });

    it("writes the text exactly as sent, keeping comments and CRLF endings", async () => {
        const crlf = original.replaceAll("\n", "\r\n");
        const { app, root } = await setup({ "R-1.md": crlf });
        const next = original.replace("title: R-1", "title: New   # keep me");
        expect((await app.request("/api/nodes/R-1", put(next, crlf))).status).toBe(200);
        expect(await readFile(path.join(root, "R-1.md"), "utf8")).toBe(next.replaceAll("\n", "\r\n"));
    });

    it.each([
        ["schema error", original.replace("draft", "nonsense")],
        ["malformed yaml", md(["id: [R-1"])],
        ["no frontmatter", "# hello"],
        ["changed id", requirementMd("R-2")],
    ])("rejects a %s and leaves the file alone", async (_name, next) => {
        const { app, root } = await setup({ "R-1.md": original });
        expect((await app.request("/api/nodes/R-1", put(next))).status).toBe(422);
        expect(await readFile(path.join(root, "R-1.md"), "utf8")).toBe(original);
    });

    it("refuses to overwrite a file that changed since it was loaded", async () => {
        const { app } = await setup({ "R-1.md": original });
        const response = await app.request("/api/nodes/R-1", put(original, "stale content"));
        expect(response.status).toBe(409);
    });
});

describe("live updates", () => {
    const cleanups: Array<() => Promise<unknown>> = [];
    afterEach(async () => {
        await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
    });

    it("streams the run state and graph, then a new graph when a file changes", async () => {
        const { app, root, store, hub } = await setup({ "R-1.md": requirementMd("R-1") });
        cleanups.push(await watchVault(store, hub));
        const response = await app.request("/api/events");
        const reader = response.body?.getReader();
        if (!reader) throw new Error("no stream");
        cleanups.push(() => reader.cancel());

        const decoder = new TextDecoder();
        const next = async (): Promise<ServerEvent> => {
            const { value } = await reader.read();
            return serverEventSchema.parse(JSON.parse(decoder.decode(value).replace(/^data: /, "")));
        };

        expect(await next()).toEqual({ type: "run_state", run: null });
        const first = await next();
        expect(first.type === "graph" && first.graph.nodes).toHaveLength(1);

        await writeFile(path.join(root, "R-2.md"), requirementMd("R-2"));
        const second = await next();
        expect(second.type === "graph" && second.graph.nodes).toHaveLength(2);
    });
});
