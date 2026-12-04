import type { Issue } from "@specflow/core/client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

interface IssuesPanelProps {
    issues: Issue[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}

/** Errors first, then warnings, each group in the order the validators reported them. */
const bySeverity = (issues: Issue[]): Issue[] => [
    ...issues.filter((issue) => issue.severity === "error"),
    ...issues.filter((issue) => issue.severity === "warning"),
];

export function IssuesPanel({ issues, selectedId, onSelect }: IssuesPanelProps) {
    const [open, setOpen] = useState(true);
    const errors = issues.filter((issue) => issue.severity === "error").length;
    const warnings = issues.length - errors;

    return (
        <section className="flex max-h-56 flex-col border-t border-border" aria-label="Issues">
            <div className="flex items-center gap-2 px-4 py-2">
                <h2 className="text-sm font-medium">Issues</h2>
                <Badge variant={errors > 0 ? "destructive" : "outline"}>{errors} errors</Badge>
                <Badge variant={warnings > 0 ? "secondary" : "outline"}>{warnings} warnings</Badge>
                <Button variant="ghost" size="xs" className="ml-auto" onClick={() => setOpen(!open)}>
                    {open ? "Hide" : "Show"}
                </Button>
            </div>
            {open && (
                <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
                    {issues.length === 0 && <li className="px-2 py-1 text-sm text-muted-foreground">No issues.</li>}
                    {bySeverity(issues).map((issue) => {
                        const { nodeId } = issue;
                        return (
                            <li key={`${issue.code}|${nodeId}|${issue.message}`}>
                                <button
                                    type="button"
                                    disabled={nodeId === null}
                                    onClick={() => nodeId !== null && onSelect(nodeId)}
                                    className={cn(
                                        "flex w-full items-baseline gap-2 rounded-md px-2 py-1 text-left text-sm enabled:hover:bg-accent",
                                        nodeId !== null && nodeId === selectedId && "bg-accent",
                                    )}
                                >
                                    <Badge
                                        variant={issue.severity === "error" ? "destructive" : "secondary"}
                                        className="shrink-0"
                                    >
                                        {issue.severity}
                                    </Badge>
                                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                        {issue.code}
                                    </span>
                                    <span className="min-w-0 flex-1">{issue.message}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
