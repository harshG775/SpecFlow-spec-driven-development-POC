import { MAX_LOG_LINES, type LogLine, type RunResult, type RunSnapshot } from "@specflow/core";
import type { EventHub } from "../hub";

/** The current or most recent run, kept so that clients connecting mid-run still see its log. */
export class RunBoard {
    private run: RunSnapshot | null = null;

    constructor(private readonly hub: EventHub) {}

    /** A copy, so that events queued for slow clients do not see later log lines. */
    get snapshot(): RunSnapshot | null {
        return this.run && { ...this.run, logs: [...this.run.logs] };
    }

    start(taskId: string): void {
        this.run = { taskId, status: "running", logs: [] };
        this.hub.publish({ type: "run_state", run: this.snapshot });
    }

    log(stream: LogLine["stream"], text: string): void {
        if (!this.run) return;
        const line = { stream, text };
        this.run.logs.push(line);
        if (this.run.logs.length > MAX_LOG_LINES) this.run.logs.shift();
        this.hub.publish({ type: "run_log", taskId: this.run.taskId, line });
    }

    finish(result: RunResult): void {
        if (!this.run) return;
        this.run = { ...this.run, status: result.status, result };
        this.hub.publish({ type: "run_state", run: this.snapshot });
    }
}
