import type { SpecNode } from "@specflow/core/client";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { NODE_HEIGHT, NODE_WIDTH } from "@/lib/layout";
import { statusTone, TYPE_STYLES } from "@/lib/node-style";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

export type SpecNodeData = { spec: SpecNode; dimmed: boolean };
export type SpecFlowNode = Node<SpecNodeData, "spec">;

const BORDERS = {
    good: "border-primary",
    bad: "border-destructive",
    active: "border-ring animate-pulse",
    neutral: "border-border",
} as const;

/**
 * Links point from the declaring node to its target, and the layout puts targets on the left,
 * so edges leave a node on its left side and arrive on its right side.
 */
export function SpecNodeView({ data, selected }: NodeProps<SpecFlowNode>) {
    const { spec, dimmed } = data;
    const style = TYPE_STYLES[spec.type];
    return (
        <div
            style={{ width: NODE_WIDTH, height: NODE_HEIGHT }}
            className={cn(
                "flex overflow-hidden rounded-lg border-2 bg-card text-card-foreground transition-opacity",
                BORDERS[statusTone(spec.status)],
                selected && "ring-2 ring-ring ring-offset-2 ring-offset-background",
                dimmed && "opacity-25",
            )}
        >
            <Handle type="source" position={Position.Left} className="opacity-0" />
            <Handle type="target" position={Position.Right} className="opacity-0" />
            <div className={cn("w-1.5 shrink-0", style.bar)} />
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2">
                <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                        {style.label}
                    </span>
                    <StatusBadge status={spec.status} className="px-1.5 py-0 text-[10px]" />
                </div>
                <span className="truncate font-mono text-xs font-semibold">{spec.id}</span>
                <span className="truncate text-xs text-muted-foreground">{spec.title}</span>
            </div>
        </div>
    );
}
