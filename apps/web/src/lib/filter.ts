import { NODE_TYPES, type NodeType, type SpecNode } from "@specflow/core/client";

/** Every whitespace-separated word of the query must appear in the id, title, type or status. */
export function matchesQuery(node: SpecNode, query: string): boolean {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const haystack = `${node.id} ${node.title} ${node.type} ${node.status}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
}

export interface NodeGroup {
    type: NodeType;
    nodes: SpecNode[];
}

/** Matching nodes grouped by type in the canonical order; empty groups are left out. */
export function groupNodes(nodes: SpecNode[], query: string): NodeGroup[] {
    return NODE_TYPES.map((type) => ({
        type,
        nodes: nodes
            .filter((node) => node.type === type && matchesQuery(node, query))
            .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })),
    })).filter((group) => group.nodes.length > 0);
}
