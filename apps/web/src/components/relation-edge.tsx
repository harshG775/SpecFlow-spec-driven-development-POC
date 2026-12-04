import type { Relation } from "@specflow/core/client";
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type Edge, type EdgeProps } from "@xyflow/react";
import { RELATION_LABELS } from "@/lib/node-style";
import { cn } from "@/lib/utils";

export type RelationEdgeData = { relation: Relation; dimmed: boolean; highlighted: boolean };
export type RelationEdge = Edge<RelationEdgeData, "relation">;

/** Typed links are solid and labelled by their relation; wikilinks are dashed. */
export function RelationEdgeView({
    id,
    data,
    markerEnd,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
}: EdgeProps<RelationEdge>) {
    const [path, labelX, labelY] = getSmoothStepPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
    });
    const relation = data?.relation ?? "wikilink";
    const dimmed = data?.dimmed ?? false;
    const highlighted = data?.highlighted ?? false;

    return (
        <>
            <BaseEdge
                id={id}
                path={path}
                markerEnd={markerEnd}
                style={{
                    strokeDasharray: relation === "wikilink" ? "6 4" : undefined,
                    stroke: highlighted ? "var(--foreground)" : undefined,
                    strokeWidth: highlighted ? 2 : undefined,
                    opacity: dimmed ? 0.15 : 1,
                }}
            />
            <EdgeLabelRenderer>
                <div
                    style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
                    className={cn(
                        "nodrag nopan pointer-events-none absolute rounded bg-background px-1 text-[10px] text-muted-foreground",
                        highlighted && "text-foreground",
                        dimmed && "opacity-15",
                    )}
                >
                    {RELATION_LABELS[relation]}
                </div>
            </EdgeLabelRenderer>
        </>
    );
}
