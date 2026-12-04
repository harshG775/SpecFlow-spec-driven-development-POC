import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

export interface ProcessSpec {
    command: string;
    /** Ignored when `shell` is set: the command is then one string for the shell to interpret. */
    args?: string[];
    cwd: string;
    shell?: boolean;
}

export interface ProcessResult {
    /** -1 when the process could not start or was ended by a signal. */
    exitCode: number;
    stdout: string;
    /** Set when the process could not start or was ended by a signal. */
    error: string | null;
}

/** Runs a process to completion, calling `onLine` for every line on stdout or stderr. */
export type ProcessRunner = (spec: ProcessSpec, onLine: (line: string) => void) => Promise<ProcessResult>;

/** Only the start of stdout is kept; it is read back for the agent's JSON summary. */
const MAX_CAPTURED_STDOUT = 1_000_000;

export const runProcess: ProcessRunner = (spec, onLine) =>
    new Promise((resolve) => {
        const child = spec.shell
            ? spawn(spec.command, { cwd: spec.cwd, stdio: ["ignore", "pipe", "pipe"], shell: true })
            : spawn(spec.command, spec.args ?? [], { cwd: spec.cwd, stdio: ["ignore", "pipe", "pipe"] });

        let stdout = "";
        let settled = false;
        const finish = (exitCode: number, error: string | null) => {
            if (settled) return;
            settled = true;
            resolve({ exitCode, stdout, error });
        };

        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        child.stdout.on("data", (chunk: string) => {
            if (stdout.length < MAX_CAPTURED_STDOUT) stdout += chunk;
        });
        for (const stream of [child.stdout, child.stderr]) {
            createInterface({ input: stream, crlfDelay: Infinity }).on("line", onLine);
        }

        child.on("error", (error) => finish(-1, error.message));
        child.on("close", (code, signal) => finish(code ?? -1, signal ? `ended by ${signal}` : null));
    });
