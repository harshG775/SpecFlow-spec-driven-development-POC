import type { Graph } from '@specflow/core/client';
import { Background, Controls, MarkerType, ReactFlow } from '@xyflow/react';
import { useMemo } from 'react';
import { layoutNodes } from '@/lib/layout';
import { RelationEdgeView, type RelationEdge } from './relation-edge';
import { SpecNodeView, type SpecFlowNode } from './spec-node';

const nodeTypes = { spec: SpecNodeView };
const edgeTypes = { relation: RelationEdgeView };

interface GraphCanvasProps {
  graph: Graph;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export function GraphCanvas({ graph, selectedId, onSelect }: GraphCanvasProps) {
  const positions = useMemo(() => layoutNodes(graph), [graph]);

  const nodes = useMemo<SpecFlowNode[]>(
    () =>
      graph.nodes.map((spec) => ({
        id: spec.id,
        type: 'spec',
        position: positions.get(spec.id) ?? { x: 0, y: 0 },
        data: { spec, dimmed: false },
        selected: spec.id === selectedId,
      })),
    [graph.nodes, positions, selectedId],
  );

  const edges = useMemo<RelationEdge[]>(
    () =>
      graph.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'relation',
        data: { relation: edge.relation, dimmed: false, highlighted: false },
        markerEnd: edge.relation === 'wikilink' ? undefined : { type: MarkerType.ArrowClosed },
      })),
    [graph.edges],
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
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
