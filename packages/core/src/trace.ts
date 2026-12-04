import type { Graph } from "./api";

type Adjacency = Map<string, string[]>;

const link = (map: Adjacency, from: string, to: string) => {
    const list = map.get(from);
    if (list) list.push(to);
    else map.set(from, [to]);
};

function walk(map: Adjacency, start: string, into: Set<string>): void {
    const queue = [start];
    const seen = new Set<string>();
    while (queue.length > 0) {
        for (const next of map.get(queue.pop() as string) ?? []) {
            if (seen.has(next)) continue;
            seen.add(next);
            into.add(next);
            queue.push(next);
        }
    }
}

/**
 * The selected node plus everything upstream and downstream of it, following the chain
 * requirement -> criterion -> test -> task. Directions are never mixed, so siblings stay out.
 */
export function traceChain(graph: Pick<Graph, "nodes" | "edges">, nodeId: string): Set<string> {
    const upstream: Adjacency = new Map();
    const downstream: Adjacency = new Map();
    const connect = (parent: string, child: string) => {
        link(upstream, child, parent);
        link(downstream, parent, child);
    };

    // The node declaring a link is always the downstream end of it.
    for (const edge of graph.edges) {
        if (edge.relation !== "wikilink") connect(edge.target, edge.source);
    }
    // Tests and tasks only meet at a criterion; order them test -> task.
    const tests = graph.nodes.filter((node) => node.type === "test");
    for (const task of graph.nodes) {
        if (task.type !== "task") continue;
        for (const test of tests) {
            if (test.verifies.some((id) => task.criteria.includes(id))) connect(test.id, task.id);
        }
    }

    const chain = new Set([nodeId]);
    walk(upstream, nodeId, chain);
    walk(downstream, nodeId, chain);
    return chain;
}

export interface Coverage {
    requirements: { covered: number; total: number };
    criteria: { tested: number; total: number };
    tasks: { done: number; total: number };
}

/** A requirement counts as covered once at least one criterion belongs to it. */
export function coverage(graph: Pick<Graph, "nodes">): Coverage {
    const { nodes } = graph;
    const withCriterion = new Set(nodes.flatMap((n) => (n.type === "criterion" ? n.requirement : [])));
    const withTest = new Set(nodes.flatMap((n) => (n.type === "test" ? n.verifies : [])));
    const requirements = nodes.filter((n) => n.type === "requirement");
    const criteria = nodes.filter((n) => n.type === "criterion");
    const tasks = nodes.filter((n) => n.type === "task");
    return {
        requirements: {
            covered: requirements.filter((n) => withCriterion.has(n.id)).length,
            total: requirements.length,
        },
        criteria: { tested: criteria.filter((n) => withTest.has(n.id)).length, total: criteria.length },
        tasks: { done: tasks.filter((n) => n.status === "done").length, total: tasks.length },
    };
}
