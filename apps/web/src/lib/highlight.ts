import type { Edge } from "@specflow/core/client";

export interface Emphasis {
    dimmed: boolean;
    highlighted: boolean;
}

/**
 * How an edge looks while a traceability chain is shown: typed links inside the chain stand out,
 * wikilinks inside it stay normal, and everything else fades. `chain` is null when nothing is selected.
 */
export function edgeEmphasis(chain: ReadonlySet<string> | null, edge: Edge): Emphasis {
    if (!chain) return { dimmed: false, highlighted: false };
    const inside = chain.has(edge.source) && chain.has(edge.target);
    return { dimmed: !inside, highlighted: inside && edge.relation !== "wikilink" };
}
