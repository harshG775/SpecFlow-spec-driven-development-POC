import type { SpecNode } from "@specflow/core/client";
import { useMemo, useState } from "react";
import { groupNodes } from "@/lib/filter";
import { TYPE_STYLES } from "@/lib/node-style";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";
import { Input } from "./ui/input";

interface NodeListProps {
    nodes: SpecNode[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}

export function NodeList({ nodes, selectedId, onSelect }: NodeListProps) {
    const [query, setQuery] = useState("");
    const groups = useMemo(() => groupNodes(nodes, query), [nodes, query]);

    return (
        <div className="flex h-full flex-col">
            <div className="border-b border-border p-3">
                <Input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search id, title, status…"
                    aria-label="Search nodes"
                />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {groups.length === 0 && (
                    <p className="p-2 text-sm text-muted-foreground">
                        {nodes.length === 0 ? "The vault has no spec nodes yet." : "No node matches the search."}
                    </p>
                )}
                {groups.map(({ type, nodes: members }) => (
                    <section key={type} className="mb-3">
                        <h2 className="flex items-center gap-2 px-2 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            <span className={cn("size-2 rounded-full", TYPE_STYLES[type].dot)} />
                            {TYPE_STYLES[type].label}s<span className="ml-auto font-normal">{members.length}</span>
                        </h2>
                        <ul>
                            {members.map((node) => (
                                <li key={node.id}>
                                    <button
                                        type="button"
                                        onClick={() => onSelect(node.id)}
                                        aria-current={node.id === selectedId}
                                        className={cn(
                                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent",
                                            node.id === selectedId && "bg-accent text-accent-foreground",
                                        )}
                                    >
                                        <span className="shrink-0 font-mono text-xs font-semibold">{node.id}</span>
                                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                                            {node.title}
                                        </span>
                                        <StatusBadge status={node.status} className="text-[10px]" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
        </div>
    );
}
