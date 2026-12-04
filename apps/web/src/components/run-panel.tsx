import type { Graph, RunSnapshot, TaskNode } from "@specflow/core/client";
import { useEffect, useRef, useState } from "react";
import { ApiError, errorMessage, runTask } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

interface RunPanelProps {
    task: TaskNode;
    graph: Graph;
    run: RunSnapshot | null;
}

const LINE_STYLES = {
    system: "text-muted-foreground italic",
    agent: "text-foreground",
    test: "text-foreground",
} as const;

export function RunPanel({ task, graph, run }: RunPanelProps) {
    const [requestError, setRequestError] = useState<string | null>(null);
    const logEnd = useRef<HTMLDivElement>(null);

    const mine = run?.taskId === task.id ? run : null;
    const busy = run?.status === "running";
    const blockers = task.depends_on.filter(
        (id) => !graph.nodes.some((node) => node.type === "task" && node.id === id && node.status === "done"),
    );

    useEffect(() => {
        logEnd.current?.scrollIntoView({ block: "end" });
    }, [mine?.logs.length]);

    const start = () => {
        setRequestError(null);
        runTask(task.id).catch((error: unknown) => {
            // A refused run never reaches the event stream; a dropped connection mid-run does not matter,
            // because the outcome arrives there too.
            if (error instanceof ApiError) setRequestError(error.message);
            else if (!busy) setRequestError(errorMessage(error));
        });
    };

    const hint =
        busy && !mine
            ? `${run?.taskId} is running; only one task runs at a time.`
            : !busy && blockers.length > 0
              ? `Waiting for ${blockers.join(", ")} to be done.`
              : null;

    return (
        <div className="space-y-2 border-b border-border p-4">
            <div className="flex items-center gap-3">
                <Button size="sm" onClick={start} disabled={busy || blockers.length > 0}>
                    {mine?.status === "running" ? "Running…" : "Run task"}
                </Button>
                {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
            </div>
            {requestError && (
                <p role="alert" className="text-xs text-destructive">
                    {requestError}
                </p>
            )}
            {mine?.result && (
                <p
                    role="status"
                    className={cn(
                        "rounded-md border p-2 text-xs",
                        mine.result.status === "failed" ? "border-destructive text-destructive" : "border-border",
                    )}
                >
                    {mine.result.message}
                </p>
            )}
            {mine && (
                <pre
                    aria-label={`Run log for ${task.id}`}
                    className="max-h-60 overflow-auto rounded-md border border-border bg-muted p-2 font-mono text-[11px] leading-snug whitespace-pre-wrap"
                >
                    {mine.logs.length === 0 && <span className="text-muted-foreground">Waiting for output…</span>}
                    {mine.logs.map((line, index) => (
                        <div key={index} className={LINE_STYLES[line.stream]}>
                            {line.text}
                        </div>
                    ))}
                    <div ref={logEnd} />
                </pre>
            )}
        </div>
    );
}
