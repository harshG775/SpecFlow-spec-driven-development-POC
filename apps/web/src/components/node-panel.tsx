import type { Graph, RunSnapshot } from "@specflow/core/client";
import { TYPE_STYLES } from "@/lib/node-style";
import { cn } from "@/lib/utils";
import { NodeEditor } from "./node-editor";
import { NodeSummary } from "./node-summary";
import { RunPanel } from "./run-panel";
import { StatusBadge } from "./status-badge";

interface NodePanelProps {
    id: string | null;
    graph: Graph;
    run: RunSnapshot | null;
    onSelect: (id: string) => void;
}

export function NodePanel({ id, graph, run, onSelect }: NodePanelProps) {
    if (!id) {
        return <p className="p-4 text-sm text-muted-foreground">Select a node to see and edit its file.</p>;
    }
    const spec = graph.nodes.find((node) => node.id === id);

    return (
        <div className="flex h-full flex-col">
            <div className="space-y-3 border-b border-border p-4">
                {spec ? (
                    <>
                        <div className="flex items-center gap-2">
                            <span className={cn("size-2 rounded-full", TYPE_STYLES[spec.type].dot)} />
                            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                {TYPE_STYLES[spec.type].label}
                            </span>
                            <StatusBadge status={spec.status} className="ml-auto" />
                        </div>
                        <div>
                            <h2 className="font-mono text-sm font-semibold">{spec.id}</h2>
                            <p className="text-sm text-muted-foreground">{spec.title}</p>
                        </div>
                        <NodeSummary spec={spec} onSelect={onSelect} />
                    </>
                ) : (
                    <div>
                        <h2 className="font-mono text-sm font-semibold">{id}</h2>
                        <p className="text-sm text-destructive">
                            This file has errors and is not part of the graph. Fix it below; see the issues list for
                            details.
                        </p>
                    </div>
                )}
            </div>
            {spec?.type === "task" && <RunPanel key={id} task={spec} graph={graph} run={run} />}
            <NodeEditor key={id} id={id} graph={graph} />
        </div>
    );
}
