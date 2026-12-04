import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

export interface ProcessSpec {
    command: string;
    /** Ignored when `shell` is set: the command is then one string for the shell to interpret. */
    args?: string[];
    cwd: string;
    shell?: boolean;
    /** Written to stdin, which is then closed. Without it stdin is closed empty. */
    input?: string;
    /** The process is killed after this long. */
    timeoutMs?: number;
}

export interface ProcessResult {
    /** -1 when the process could not start or was ended by a signal. */
    exitCode: number;
    stdout: string;
    /** Set when the process could not start or was ended by a signal. */
    error: string | null;
    /** True when the process was killed for exceeding `timeoutMs`. */
    timedOut?: boolean;
}

/** Runs a process to completion, calling `onLine` for every line on stdout or stderr. */
export type ProcessRunner = (spec: ProcessSpec, onLine: (line: string) => void) => Promise<ProcessResult>;

/** Only the start of stdout is kept; it is read back for the agent's JSON summary. */
const MAX_CAPTURED_STDOUT = 1_000_000;

export const runProcess: ProcessRunner = (spec, onLine) =>
    new Promise((resolve) => {
        const child = spec.shell
            ? spawn(spec.command, { cwd: spec.cwd, stdio: ["pipe", "pipe", "pipe"], shell: true })
            : spawn(spec.command, spec.args ?? [], { cwd: spec.cwd, stdio: ["pipe", "pipe", "pipe"] });

        let stdout = "";
        let settled = false;
        let timedOut = false;
        const timer =
            spec.timeoutMs === undefined
                ? undefined
                : setTimeout(() => {
                      timedOut = true;
                      child.kill();
                  }, spec.timeoutMs);
        const finish = (exitCode: number, error: string | null) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(
                timedOut
                    ? {
                          exitCode: -1,
                          stdout,
                          error: `timed out after ${Math.round((spec.timeoutMs ?? 0) / 1000)} seconds`,
                          timedOut,
                      }
                    : { exitCode, stdout, error },
            );
        };

        // Stdin is closed at once when there is no input, so a command that reads it sees end of file.
        // A process that exits without reading its input is reported by its exit code, not by this error.
        child.stdin.on("error", () => undefined);
        child.stdin.end(spec.input);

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
