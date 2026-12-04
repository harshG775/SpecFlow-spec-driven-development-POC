import { Graph as DagreGraph, layout } from "@dagrejs/dagre";
import type { Graph } from "@specflow/core/client";

export const NODE_WIDTH = 208;
export const NODE_HEIGHT = 64;

export interface Position {
    x: number;
    y: number;
}

/**
 * Layered left-to-right layout. Links point from the declaring node to its target
 * (a criterion links to its requirement), so layers are ranked from target to source:
 * requirements sit on the left and tasks on the right. Wikilinks are soft and do not rank.
 */
export function layoutNodes({ nodes, edges }: Pick<Graph, "nodes" | "edges">): Map<string, Position> {
    const dagre = new DagreGraph();
    dagre.setGraph({ rankdir: "LR", nodesep: 24, ranksep: 120 });
    for (const node of nodes) dagre.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
    for (const edge of edges) {
        if (edge.relation !== "wikilink" && edge.source !== edge.target) dagre.setEdge(edge.target, edge.source, {});
    }
    layout(dagre);

    // Dagre reports node centres; React Flow positions by the top-left corner.
    return new Map(
        nodes.map((node) => {
            const placed = dagre.node(node.id);
            return [node.id, { x: (placed.x ?? 0) - NODE_WIDTH / 2, y: (placed.y ?? 0) - NODE_HEIGHT / 2 }];
        }),
    );
}
