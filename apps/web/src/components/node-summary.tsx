import { linkGroups, type SpecNode } from "@specflow/core/client";
import { Button } from "./ui/button";

interface NodeSummaryProps {
    spec: SpecNode;
    onSelect: (id: string) => void;
}

/** The typed links a node declares, as buttons that jump to the linked node, plus a task's last run. */
export function NodeSummary({ spec, onSelect }: NodeSummaryProps) {
    const groups = linkGroups(spec).filter((group) => group.ids.length > 0);
    const lastRun = spec.type === "task" ? spec.lastRun : undefined;

    return (
        <div className="space-y-3 text-sm">
            {spec.type === "test" && (
                <p className="font-mono text-xs break-all text-muted-foreground">$ {spec.command}</p>
            )}
            {groups.map((group) => (
                <div key={group.field} className="flex flex-wrap items-center gap-1">
                    <span className="w-24 shrink-0 text-xs text-muted-foreground">{group.field}</span>
                    {group.ids.map((id) => (
                        <Button key={id} variant="outline" size="xs" className="font-mono" onClick={() => onSelect(id)}>
                            {id}
                        </Button>
                    ))}
                </div>
            ))}
            {lastRun && (
                <div className="rounded-md border border-border p-2 text-xs">
                    <p className="font-medium">Last run {lastRun.timestamp}</p>
                    <p className="text-muted-foreground">
                        agent exit {lastRun.agentExitCode}, tests exit {lastRun.testExitCode}
                    </p>
                    <p className="mt-1">{lastRun.summary}</p>
                </div>
            )}
        </div>
    );
}
