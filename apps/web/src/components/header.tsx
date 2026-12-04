import { coverage, type Graph } from "@specflow/core/client";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";

interface HeaderProps {
    graph: Graph;
    connected: boolean;
}

function Stat({ label, done, total }: { label: string; done: number; total: number }) {
    return (
        <Badge variant={total > 0 && done === total ? "default" : "outline"} className="gap-1.5 text-sm">
            <span className="font-normal">{label}</span>
            <span className="font-mono">
                {done}/{total}
            </span>
        </Badge>
    );
}

export function Header({ graph, connected }: HeaderProps) {
    const { requirements, criteria, tasks } = coverage(graph);
    return (
        <header className="flex items-center gap-3 border-b border-border px-4 py-2">
            <h1 className="text-base font-semibold">SpecFlow</h1>
            <div className="flex flex-wrap items-center gap-2">
                <Stat label="Requirements covered" done={requirements.covered} total={requirements.total} />
                <Stat label="Criteria with tests" done={criteria.tested} total={criteria.total} />
                <Stat label="Tasks done" done={tasks.done} total={tasks.total} />
            </div>
            <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                <span className={cn("size-2 rounded-full", connected ? "bg-primary" : "bg-destructive")} />
                {connected ? "Live" : "Reconnecting…"}
            </span>
        </header>
    );
}
