import { traceChain, type Graph } from "@specflow/core/client";
import { Background, Controls, MarkerType, ReactFlow, useReactFlow } from "@xyflow/react";
import { useEffect, useMemo } from "react";
import { edgeEmphasis } from "@/lib/highlight";
import { layoutNodes, NODE_HEIGHT, NODE_WIDTH } from "@/lib/layout";
import { RelationEdgeView, type RelationEdge } from "./relation-edge";
import { SpecNodeView, type SpecFlowNode } from "./spec-node";

const nodeTypes = { spec: SpecNodeView };
const edgeTypes = { relation: RelationEdgeView };

interface GraphCanvasProps {
    graph: Graph;
    selectedId: string | null;
    onSelect: (id: string | null) => void;
}

/** Fits the whole graph into view again whenever nodes or links are added or removed. */
function FitOnChange({ graph }: { graph: Graph }) {
    const { fitView } = useReactFlow();
    const shape = useMemo(
        () => [...graph.nodes.map((node) => node.id), ...graph.edges.map((edge) => edge.id)].join("|"),
        [graph.nodes, graph.edges],
    );
    useEffect(() => {
        const frame = requestAnimationFrame(() => void fitView({ padding: 0.12 }));
        return () => cancelAnimationFrame(frame);
    }, [shape, fitView]);
    return null;
}

export function GraphCanvas({ graph, selectedId, onSelect }: GraphCanvasProps) {
    const positions = useMemo(() => layoutNodes(graph), [graph]);

    // The full upstream and downstream chain of the selection; null means nothing is dimmed.
    const chain = useMemo(
        () => (selectedId && graph.nodes.some((node) => node.id === selectedId) ? traceChain(graph, selectedId) : null),
        [graph, selectedId],
    );

    const nodes = useMemo<SpecFlowNode[]>(
        () =>
            graph.nodes.map((spec) => ({
                id: spec.id,
                type: "spec",
                position: positions.get(spec.id) ?? { x: 0, y: 0 },
                data: { spec, dimmed: chain !== null && !chain.has(spec.id) },
                selected: spec.id === selectedId,
                // Known sizes let fit-to-view work before React Flow has measured the nodes.
                initialWidth: NODE_WIDTH,
                initialHeight: NODE_HEIGHT,
            })),
        [graph.nodes, positions, chain, selectedId],
    );

    const edges = useMemo<RelationEdge[]>(
        () =>
            graph.edges.map((edge) => ({
                id: edge.id,
                source: edge.source,
                target: edge.target,
                type: "relation",
                data: { relation: edge.relation, ...edgeEmphasis(chain, edge) },
                markerEnd: edge.relation === "wikilink" ? undefined : { type: MarkerType.ArrowClosed },
            })),
        [graph.edges, chain],
    );

    return (
        <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesDraggable={false}
            nodesConnectable={false}
            onNodeClick={(_, node) => onSelect(node.id)}
            onPaneClick={() => onSelect(null)}
            minZoom={0.2}
            fitView
        >
            <FitOnChange graph={graph} />
            <Background />
            <Controls showInteractive={false} />
        </ReactFlow>
    );
}
