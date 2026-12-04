import path from "node:path";
import type { ParsedFile, RunResult, TaskNode, Vault } from "@specflow/core";
import { z } from "zod";
import type { Config } from "../config";
import type { EventHub } from "../hub";
import type { VaultStore } from "../store";
import { buildPrompt, buildTaskContext, linkedTests } from "./context";
import { diffFingerprints, fingerprint, isTampered, type Tampering } from "./guard";
import { runProcess, type ProcessResult, type ProcessRunner } from "./process";
import { RunBoard } from "./run-board";
import { appendRunLog, updateFrontmatter } from "./writeback";

/** The request cannot be run; nothing was started or changed. */
export class RunRefused extends Error {
    constructor(
        message: string,
        readonly status: 404 | 409,
    ) {
        super(message);
        this.name = "RunRefused";
    }
}

export interface RunnerOptions {
    store: VaultStore;
    hub: EventHub;
    config: Pick<Config, "repoDir" | "agentCommand" | "defaultTestCommand"> &
        Partial<Pick<Config, "protectedPaths" | "allowedTools" | "timeoutSeconds">>;
    /** Replaces the real process runner. Tests use this; the server does not. */
    exec?: ProcessRunner;
    now?: () => Date;
}

export type TaskRunResult = RunResult & { taskId: string };

interface TestRun {
    command: string;
    exitCode: number;
}

const DECIDE =
    "Tests failed. Decide whether the code or the spec is wrong: if the code is wrong, fix it (or adjust the task) and run the task again; if the spec is wrong, edit the requirement, criterion or test yourself. SpecFlow does not change specs automatically.";

const describeTampering = (changes: Tampering, base: string): string =>
    (["modified", "added", "removed"] as const)
        .filter((kind) => changes[kind].length > 0)
        .map(
            (kind) =>
                `${kind}: ${changes[kind].map((file) => path.relative(base, file).replaceAll("\\", "/")).join(", ")}`,
        )
        .join("; ");

const agentOutputSchema = z.object({ result: z.string(), is_error: z.boolean().optional() });

const taskOf = (vault: Vault, id: string): TaskNode | undefined => {
    const spec = vault.filesById.get(id)?.spec;
    return spec?.type === "task" ? spec : undefined;
};

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

interface AgentOutput {
    note: string | null;
    /** The agent exited normally but says it failed (for example an API error or running out of turns). */
    isError: boolean;
}

/** `claude --output-format json` prints one JSON object: `result` is the final message, `is_error` flags a failure. */
function parseAgentOutput(stdout: string): AgentOutput {
    try {
        const output = agentOutputSchema.safeParse(JSON.parse(stdout));
        if (!output.success) return { note: null, isError: false };
        const text = output.data.result.replace(/\s+/g, " ").trim();
        return {
            note: text.length > 240 ? `${text.slice(0, 239)}…` : text || null,
            isError: output.data.is_error === true,
        };
    } catch {
        return { note: null, isError: false };
    }
}

function summarise(agent: ProcessResult, tests: TestRun[], agentError: boolean): string {
    if (agent.error && agent.exitCode === -1 && tests.length === 0) {
        return `The agent could not run (${agent.error}), so no tests were run.`;
    }
    const failed = tests.filter((test) => test.exitCode !== 0);
    const passed = `${tests.length - failed.length} of ${tests.length} test command${tests.length === 1 ? "" : "s"} passed`;
    const detail = failed.length > 0 ? ` (failed: ${failed.map((test) => test.command).join("; ")})` : "";
    return `Agent exited with code ${agent.exitCode}${agentError ? " and reported an error" : ""}; ${passed}${detail}.`;
}

function runLogEntry(now: Date, result: RunResult, tests: TestRun[], note: string | null): string {
    const stamp = `${now.toISOString().slice(0, 16).replace("T", " ")} UTC`;
    return [
        `### ${stamp}: ${result.status}`,
        result.summary,
        ...(note ? [`Agent said: ${note}`] : []),
        ...(tests.length > 0
            ? [tests.map((test) => `- \`${test.command}\`: exit code ${test.exitCode}`).join("\n")]
            : []),
    ].join("\n\n");
}

/** Runs one task at a time: agent, then tests, then results written back into the vault. */
export class TaskRunner {
    readonly board: RunBoard;
    private active: string | null = null;

    constructor(private readonly options: RunnerOptions) {
        this.board = new RunBoard(options.hub);
    }

    async run(taskId: string): Promise<TaskRunResult> {
        // Claimed before the first await so that two requests cannot both pass the check.
        if (this.active) {
            throw new RunRefused(`${this.active} is already running; only one task runs at a time`, 409);
        }
        this.active = taskId;
        try {
            return await this.execute(taskId);
        } finally {
            this.active = null;
        }
    }

    /**
     * Marks every task left `running` by a server that stopped mid-run as `failed`. Call once at startup, before
     * any run. Returns the ids it changed.
     */
    async recoverInterrupted(): Promise<string[]> {
        if (this.active) return [];
        const vault = await this.options.store.load();
        const stale = vault.graph.nodes.filter((node) => node.type === "task" && node.status === "running");
        const now = (this.options.now ?? (() => new Date()))();
        const stamp = `${now.toISOString().slice(0, 16).replace("T", " ")} UTC`;
        const entry = `### ${stamp}: failed

The server stopped while this task was running, so the outcome is unknown. Check the code and run the task again.`;
        for (const { id } of stale) {
            await this.edit(id, (file) => appendRunLog(updateFrontmatter(file.raw, { status: "failed" }), entry));
        }
        return stale.map((node) => node.id);
    }

    private async execute(taskId: string): Promise<TaskRunResult> {
        const vault = await this.options.store.load();
        const task = taskOf(vault, taskId);
        if (!task) throw new RunRefused(`There is no valid task "${taskId}"`, 404);
        const blockers = task.depends_on.filter((id) => taskOf(vault, id)?.status !== "done");
        if (blockers.length > 0) {
            throw new RunRefused(
                `${taskId} depends on ${blockers.join(", ")}, which ${blockers.length === 1 ? "is" : "are"} not done`,
                409,
            );
        }

        this.board.start(taskId);
        try {
            await this.edit(taskId, (file) => updateFrontmatter(file.raw, { status: "running" }));
            const result = await this.perform(vault, task);
            this.board.finish(result);
            return { taskId, ...result };
        } catch (error) {
            const reason = errorText(error);
            this.board.log("system", `The run was aborted: ${reason}`);
            await this.edit(taskId, (file) => updateFrontmatter(file.raw, { status: "failed" })).catch(() => undefined);
            this.board.finish({
                status: "failed",
                agentExitCode: -1,
                testExitCode: -1,
                summary: `The run was aborted: ${reason}`,
                message: `The run was aborted: ${reason}`,
            });
            throw error;
        }
    }

    private async perform(vault: Vault, task: TaskNode): Promise<RunResult> {
        const { config, now, exec = runProcess } = this.options;
        const { board } = this;
        const tests = linkedTests(vault, task);
        const commands =
            tests.length > 0 ? [...new Set(tests.map((test) => test.command))] : [config.defaultTestCommand];

        const timeoutMs = (config.timeoutSeconds ?? 900) * 1000;
        // The prompt goes in on stdin: a large spec would not fit in one command-line argument.
        const prompt = buildPrompt(buildTaskContext(vault, task));
        const allowedTools = config.allowedTools ?? [];
        const args = [
            "-p",
            "--output-format",
            "json",
            "--permission-mode",
            "acceptEdits",
            ...(allowedTools.length > 0 ? ["--allowedTools", allowedTools.join(",")] : []),
        ];
        // The contract (the specs and the tests) must be byte-identical after the agent has run.
        const protectedRoots = [
            this.options.store.root,
            ...(config.protectedPaths ?? ["tests"]).map((dir) => path.resolve(config.repoDir, dir)),
        ];
        const before = await fingerprint(protectedRoots);
        board.log(
            "system",
            `Starting the agent in ${config.repoDir}: ${config.agentCommand} ${args.join(" ")} (prompt for ${task.id} on stdin)`,
        );
        const agent = await exec(
            { command: config.agentCommand, args, cwd: config.repoDir, input: prompt, timeoutMs },
            (line) => board.log("agent", line),
        );
        board.log("system", `The agent exited with code ${agent.exitCode}${agent.error ? ` (${agent.error})` : ""}`);

        const tampering = diffFingerprints(before, await fingerprint(protectedRoots));
        const tampered = isTampered(tampering);
        if (tampered) board.log("system", `Protected files changed: ${describeTampering(tampering, config.repoDir)}`);

        const output = parseAgentOutput(agent.stdout);
        const ran: TestRun[] = [];
        // A command that never started produced nothing to test.
        const agentStarted = !(agent.error && agent.exitCode === -1 && agent.stdout === "" && !agent.timedOut);
        // Tests are not run after tampering or a timeout: their result would not mean anything.
        const testable = agentStarted && !tampered && !agent.timedOut;
        for (const command of testable ? commands : []) {
            board.log("system", `Running tests: ${command}`);
            const outcome = await exec({ command, cwd: config.repoDir, shell: true, timeoutMs }, (line) =>
                board.log("test", line),
            );
            board.log(
                "system",
                `The tests exited with code ${outcome.exitCode}${outcome.error ? ` (${outcome.error})` : ""}`,
            );
            ran.push({ command, exitCode: outcome.exitCode });
        }

        const testsPassed = testable && ran.every((test) => test.exitCode === 0);
        const agentOk = agent.exitCode === 0 && !output.isError;
        const status = agentOk && testsPassed ? "done" : "failed";
        const changed = describeTampering(tampering, config.repoDir);
        const summary = tampered
            ? `The agent changed protected files (${changed}), so the run failed and the tests were not run.`
            : agent.timedOut
              ? `The agent ${agent.error}, so the tests were not run.`
              : summarise(agent, ran, output.isError);
        const failures: string[] = [];
        if (tampered)
            failures.push(
                `${summary} The specs and tests are the contract and the agent may not edit them. SpecFlow did not revert the changes; review them (for example with git diff), restore them, and run the task again.`,
            );
        else if (agent.timedOut)
            failures.push(`${summary} Raise timeoutSeconds in specflow.config.json if the task needs longer.`);
        else if (!agentStarted)
            failures.push(`The agent could not start (${agent.error}). Check agentCommand in specflow.config.json.`);
        else if (agent.exitCode !== 0)
            failures.push(`The agent exited with code ${agent.exitCode}; read the log for details.`);
        else if (output.isError)
            failures.push(
                `The agent reported an error${output.note ? `: ${output.note}` : ""}; read the log for details.`,
            );
        if (testable && !testsPassed) failures.push(DECIDE);

        const result: RunResult = {
            status,
            agentExitCode: agent.exitCode,
            testExitCode: ran.find((test) => test.exitCode !== 0)?.exitCode ?? (testable ? 0 : -1),
            summary,
            message: status === "done" ? `${task.id} is done. ${summary}` : failures.join(" "),
        };

        const problems = await this.writeBack(
            vault,
            task,
            result,
            ran,
            tests,
            output.note,
            (now ?? (() => new Date()))(),
        );
        return problems.length > 0
            ? { ...result, message: `${result.message} Some spec files could not be updated: ${problems.join("; ")}` }
            : result;
    }

    /** Records the outcome in the vault. Returns a description of every write that failed. */
    private async writeBack(
        vault: Vault,
        task: TaskNode,
        result: RunResult,
        ran: TestRun[],
        tests: ReturnType<typeof linkedTests>,
        note: string | null,
        now: Date,
    ): Promise<string[]> {
        const problems: string[] = [];
        const attempt = async (id: string, change: (file: ParsedFile) => string) => {
            try {
                await this.edit(id, change);
            } catch (error) {
                problems.push(`${id}: ${errorText(error)}`);
                this.board.log("system", `Could not update ${id}: ${errorText(error)}`);
            }
        };

        const lastRun = {
            timestamp: now.toISOString(),
            agentExitCode: result.agentExitCode,
            testExitCode: result.testExitCode,
            summary: result.summary,
        };
        await attempt(task.id, (file) =>
            appendRunLog(
                updateFrontmatter(file.raw, { status: result.status, lastRun }),
                runLogEntry(now, result, ran, note),
            ),
        );

        // A criterion passes only when every test that ran for it passed.
        const verdicts = new Map<string, boolean>();
        for (const test of tests) {
            const exitCode = ran.find((run) => run.command === test.command)?.exitCode;
            if (exitCode === undefined) continue;
            for (const id of test.verifies) verdicts.set(id, (verdicts.get(id) ?? true) && exitCode === 0);
        }
        const criteria = new Set(vault.graph.nodes.filter((node) => node.type === "criterion").map((node) => node.id));
        for (const [id, passed] of verdicts) {
            if (!criteria.has(id)) continue;
            const status = passed ? "passing" : "failing";
            await attempt(id, (file) =>
                file.frontmatter.status === status ? file.raw : updateFrontmatter(file.raw, { status }),
            );
        }
        return problems;
    }

    /** Re-reads the file just before writing, so edits made during the run are not overwritten. */
    private async edit(id: string, change: (file: ParsedFile) => string): Promise<void> {
        const { store } = this.options;
        const file = (await store.load()).filesById.get(id);
        if (!file) throw new Error("the file is no longer in the vault");
        const next = change(file);
        if (next !== file.raw) await store.write(file.path, next);
    }
}
