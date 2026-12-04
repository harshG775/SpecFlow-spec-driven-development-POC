import { readFile } from "node:fs/promises";
import path from "node:path";
import { serverEventSchema, type ServerEvent } from "@specflow/core";
import { describe, expect, it } from "vite-plus/test";
import { EventHub } from "../src/hub";
import { buildPrompt, buildTaskContext } from "../src/runner/context";
import { runProcess, type ProcessResult, type ProcessRunner, type ProcessSpec } from "../src/runner/process";
import { RunRefused, TaskRunner } from "../src/runner/runner";
import { appendRunLog, updateFrontmatter } from "../src/runner/writeback";
import { VaultStore } from "../src/store";
import { md, tempDir } from "./helpers";

const NOW = new Date("2026-03-04T10:15:30.000Z");

const files = (taskStatus = "todo", body = "Do the thing."): Record<string, string> => ({
    "R-1.md": md(["id: R-1", "type: requirement", "title: Reset", "status: approved"], "Users can reset."),
    "AC-1.md": md(["id: AC-1", "type: criterion", "title: Link sent", "status: pending", "requirement: [R-1]"]),
    "AC-2.md": md(["id: AC-2", "type: criterion", "title: Token works", "status: pending", "requirement: [R-1]"]),
    "C-1.md": md(
        ["id: C-1", "type: constraint", "title: No deps", "status: active", "applies_to: [R-1]"],
        "Stdlib only.",
    ),
    "P-1.md": md(["id: P-1", "type: plan", "title: Plan", "status: active", "covers: [R-1]"], "Step by step."),
    "TS-1.md": md(["id: TS-1", "type: test", "title: one", "status: ready", "verifies: [AC-1]", "command: test-one"]),
    "TS-2.md": md(["id: TS-2", "type: test", "title: two", "status: ready", "verifies: [AC-2]", "command: test-two"]),
    "T-1.md": md(
        [
            "# kept comment",
            "id: T-1",
            "type: task",
            "title: First",
            `status: ${taskStatus}`,
            "implements: [R-1]",
            "criteria: [AC-1, AC-2]",
        ],
        body,
    ),
    "T-2.md": md(
        ["id: T-2", "type: task", "title: Second", "status: todo", "implements: [R-1]", "depends_on: [T-1]"],
        "Needs the first.",
    ),
});

interface Fake {
    calls: ProcessSpec[];
    exec: ProcessRunner;
}

/** Answers the agent and each test command with the exit code in `codes`; default 0. */
function fakeExec(codes: Record<string, number | ProcessResult> = {}): Fake {
    const calls: ProcessSpec[] = [];
    const exec: ProcessRunner = async (spec, onLine) => {
        calls.push(spec);
        const key = spec.shell ? spec.command : "agent";
        onLine(`output of ${key}`);
        const answer = codes[key] ?? 0;
        if (typeof answer !== "number") return answer;
        return {
            exitCode: answer,
            stdout: key === "agent" ? '{"result":"Added the feature.\\nAll good."}' : "",
            error: null,
        };
    };
    return { calls, exec };
}

async function setup(
    taskStatus = "todo",
    codes: Record<string, number | ProcessResult> = {},
    override?: ProcessRunner,
) {
    const root = await tempDir(files(taskStatus));
    const store = new VaultStore(root);
    const hub = new EventHub();
    const events: ServerEvent[] = [];
    hub.subscribe((event) => events.push(event));
    const fake = fakeExec(codes);
    const runner = new TaskRunner({
        store,
        hub,
        config: { repoDir: root, agentCommand: "claude", defaultTestCommand: "default-tests" },
        exec: override ?? fake.exec,
        now: () => NOW,
    });
    const read = (name: string) => readFile(path.join(root, name), "utf8");
    return { root, store, runner, events, fake, read };
}

describe("buildTaskContext", () => {
    it("includes only the linked requirements, criteria, constraints, plan and tests", async () => {
        const root = await tempDir({
            ...files(),
            "R-2.md": md(["id: R-2", "type: requirement", "title: Unrelated", "status: draft"]),
            "C-2.md": md(["id: C-2", "type: constraint", "title: Elsewhere", "status: active", "applies_to: [R-2]"]),
        });
        const vault = await new VaultStore(root).load();
        const task = vault.graph.nodes.find((node) => node.id === "T-1");
        if (task?.type !== "task") throw new Error("missing task");

        const context = buildTaskContext(vault, task);
        expect(context).toContain("# T-1: First");
        expect(context).toContain("Do the thing.");
        for (const id of ["R-1", "AC-1", "AC-2", "C-1", "P-1", "TS-1", "TS-2"]) expect(context).toContain(id);
        for (const id of ["R-2", "C-2", "T-2"]) expect(context).not.toMatch(new RegExp(`^#+ ${id}:`, "m"));
        expect(buildPrompt(context)).toContain("Implement this task only");
    });
});

describe("updateFrontmatter", () => {
    const raw = '---\n# keep me\nid: T-1\nstatus: todo # inline\ntitle: "Quoted"\n---\nBody\n';

    it("changes one key and leaves comments, quoting and the body alone", () => {
        expect(updateFrontmatter(raw, { status: "done" })).toBe(
            '---\n# keep me\nid: T-1\nstatus: done # inline\ntitle: "Quoted"\n---\nBody\n',
        );
    });

    it("adds new keys, including nested objects, and keeps CRLF and a BOM", () => {
        const bom = String.fromCharCode(0xfeff);
        const crlf = `${bom}${raw.replaceAll("\n", "\r\n")}`;
        const updated = updateFrontmatter(crlf, { lastRun: { agentExitCode: 0, summary: "ok: fine" } });
        expect(updated.startsWith(`${bom}---\r\n`)).toBe(true);
        expect(updated).not.toMatch(/[^\r]\n/);
        expect(updated).toContain('lastRun:\r\n  agentExitCode: 0\r\n  summary: "ok: fine"\r\n');
        expect(updated.endsWith("---\r\nBody\r\n")).toBe(true);
    });

    it("refuses a file without frontmatter", () => {
        expect(() => updateFrontmatter("no frontmatter", { status: "done" })).toThrow();
    });
});

describe("appendRunLog", () => {
    const head = "---\nid: T-1\n---\n";

    it("creates the section at the end of the file", () => {
        expect(appendRunLog(`${head}Do it.\n`, "### one")).toBe(`${head}Do it.\n\n## Run log\n\n### one\n`);
    });

    it("appends to an existing section, before any later heading", () => {
        const raw = `${head}Do it.\n\n## Run log\n\n### old\n\n## Notes\n\nKeep.\n`;
        expect(appendRunLog(raw, "### new")).toBe(
            `${head}Do it.\n\n## Run log\n\n### old\n\n### new\n\n## Notes\n\nKeep.\n`,
        );
    });
});

describe("TaskRunner", () => {
    it("runs the agent and the linked tests, then writes the results back", async () => {
        const { runner, fake, read, events } = await setup();
        const result = await runner.run("T-1");

        expect(result).toMatchObject({
            taskId: "T-1",
            status: "done",
            agentExitCode: 0,
            testExitCode: 0,
        });
        expect(fake.calls.map((call) => call.command)).toEqual(["claude", "test-one", "test-two"]);
        const agent = fake.calls[0];
        expect(agent?.args?.slice(0, 1)).toEqual(["-p"]);
        expect(agent?.args).toEqual(
            expect.arrayContaining(["--output-format", "json", "--permission-mode", "acceptEdits"]),
        );
        expect(agent?.shell).toBeUndefined();
        expect(fake.calls.slice(1).every((call) => call.shell === true)).toBe(true);

        const task = await read("T-1.md");
        expect(task).toContain("# kept comment");
        expect(task).toContain("status: done");
        expect(task).toContain("agentExitCode: 0");
        expect(task).toContain("2026-03-04T10:15:30.000Z");
        expect(task).toContain("## Run log");
        expect(task).toContain("### 2026-03-04 10:15 UTC: done");
        expect(task).toContain("Agent said: Added the feature. All good.");
        expect(await read("AC-1.md")).toContain("status: passing");
        expect(await read("AC-2.md")).toContain("status: passing");

        const states = events.filter((event) => event.type === "run_state");
        expect(states.map((event) => event.type === "run_state" && event.run?.status)).toEqual(["running", "done"]);
        expect(events.some((event) => event.type === "run_log")).toBe(true);
        events.forEach((event) => serverEventSchema.parse(event));
    });

    it("marks the task failed and asks the user to decide when a test fails", async () => {
        const { runner, read } = await setup("todo", { "test-two": 1 });
        const result = await runner.run("T-1");

        expect(result).toMatchObject({ status: "failed", agentExitCode: 0, testExitCode: 1 });
        expect(result.message).toContain("Decide whether the code or the spec is wrong");
        expect(result.summary).toContain("failed: test-two");
        expect(await read("T-1.md")).toContain("status: failed");
        expect(await read("AC-1.md")).toContain("status: passing");
        expect(await read("AC-2.md")).toContain("status: failing");
        expect(await read("R-1.md")).toContain("status: approved");
    });

    it("runs the default test command when no test is linked and leaves criteria alone", async () => {
        const root = await tempDir({
            "R-1.md": md(["id: R-1", "type: requirement", "title: R", "status: draft"]),
            "T-1.md": md(["id: T-1", "type: task", "title: T", "status: todo", "implements: [R-1]"]),
        });
        const fake = fakeExec();
        const runner = new TaskRunner({
            store: new VaultStore(root),
            hub: new EventHub(),
            config: { repoDir: root, agentCommand: "claude", defaultTestCommand: "default-tests" },
            exec: fake.exec,
        });
        expect((await runner.run("T-1")).status).toBe("done");
        expect(fake.calls.map((call) => call.command)).toEqual(["claude", "default-tests"]);
    });

    it("fails without running tests when the agent cannot start", async () => {
        const { runner, fake, read } = await setup("todo", {
            agent: { exitCode: -1, stdout: "", error: "spawn claude ENOENT" },
        });
        const result = await runner.run("T-1");
        expect(fake.calls).toHaveLength(1);
        expect(result).toMatchObject({ status: "failed", agentExitCode: -1, testExitCode: -1 });
        expect(result.message).toContain("agentCommand");
        expect(await read("T-1.md")).toContain("status: failed");
        expect(await read("AC-1.md")).toContain("status: pending");
    });

    it("fails when the agent exits non-zero even though the tests pass", async () => {
        const { runner } = await setup("todo", { agent: 2 });
        const result = await runner.run("T-1");
        expect(result).toMatchObject({ status: "failed", agentExitCode: 2, testExitCode: 0 });
        expect(result.message).toContain("exited with code 2");
    });

    it("refuses a task whose dependencies are not done, without starting anything", async () => {
        const { runner, fake, events, read } = await setup();
        await expect(runner.run("T-2")).rejects.toMatchObject({ name: "RunRefused", status: 409 });
        expect(fake.calls).toHaveLength(0);
        expect(events).toHaveLength(0);
        expect(await read("T-2.md")).toContain("status: todo");
    });

    it("runs a task once its dependencies are done", async () => {
        const { runner } = await setup("done");
        expect((await runner.run("T-2")).status).toBe("done");
    });

    it("refuses unknown ids and non-task nodes", async () => {
        const { runner } = await setup();
        await expect(runner.run("T-9")).rejects.toBeInstanceOf(RunRefused);
        await expect(runner.run("R-1")).rejects.toMatchObject({ status: 404 });
    });

    it("runs one task at a time", async () => {
        const { runner } = await setup("done");
        const first = runner.run("T-1");
        await expect(runner.run("T-2")).rejects.toMatchObject({ status: 409 });
        await first;
        await expect(runner.run("T-2")).resolves.toMatchObject({ status: "done" });
    });

    it("keeps the log so far available to a client that connects mid-run", async () => {
        let release: () => void = () => undefined;
        const gate = new Promise<void>((resolve) => (release = resolve));
        const { runner } = await setup("todo", {}, async (_spec, onLine) => {
            onLine("first line");
            await gate;
            return { exitCode: 0, stdout: "", error: null };
        });
        const running = runner.run("T-1");
        await waitFor(() => runner.board.snapshot?.logs.some((line) => line.text === "first line") === true);
        expect(runner.board.snapshot).toMatchObject({ taskId: "T-1", status: "running" });
        release();
        await running;
        expect(runner.board.snapshot?.status).toBe("done");
    });
});

async function waitFor(condition: () => boolean): Promise<void> {
    for (let attempt = 0; attempt < 200 && !condition(); attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(condition()).toBe(true);
}

describe("runProcess", () => {
    it("streams lines from both pipes and reports the exit code", async () => {
        const lines: string[] = [];
        const script = 'console.log("out1"); console.error("err1"); process.stdout.write("partial"); process.exit(3)';
        const result = await runProcess(
            { command: process.execPath, args: ["-e", script], cwd: process.cwd() },
            (line) => lines.push(line),
        );
        expect(result.exitCode).toBe(3);
        expect(result.error).toBeNull();
        expect(lines.sort()).toEqual(["err1", "out1", "partial"]);
        expect(result.stdout).toContain("out1");
    });

    it("runs shell commands and ignores stdin", async () => {
        const result = await runProcess(
            {
                command: `"${process.execPath}" -e "process.stdin.on('end',()=>console.log('eof')).resume()"`,
                cwd: process.cwd(),
                shell: true,
            },
            () => undefined,
        );
        expect(result).toMatchObject({ exitCode: 0 });
        expect(result.stdout).toContain("eof");
    });

    it("reports a command that cannot start", async () => {
        const result = await runProcess({ command: "specflow-no-such-command", cwd: process.cwd() }, () => undefined);
        expect(result.exitCode).toBe(-1);
        expect(result.error).toContain("ENOENT");
    });
});
