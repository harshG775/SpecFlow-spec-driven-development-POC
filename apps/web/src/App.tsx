import { useState } from 'react';
import { GraphCanvas } from './components/graph-canvas';
import { NodeList } from './components/node-list';
import { NodePanel } from './components/node-panel';
import { useServerEvents } from './lib/use-server-events';

export function App() {
  const { graph, connected } = useServerEvents();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!graph) {
    return (
      <div className="flex h-screen items-center justify-center p-8 text-center text-sm text-muted-foreground">
        {connected ? 'Loading the vault…' : 'Waiting for the SpecFlow server on port 4317. Start it with pnpm dev.'}
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <div className="flex min-h-0 flex-1">
        <aside className="w-72 shrink-0 border-r border-border">
          <NodeList nodes={graph.nodes} selectedId={selectedId} onSelect={setSelectedId} />
        </aside>
        <main className="min-w-0 flex-1">
          <GraphCanvas graph={graph} selectedId={selectedId} onSelect={setSelectedId} />
        </main>
        <aside className="w-[28rem] shrink-0 border-l border-border">
          <NodePanel id={selectedId} graph={graph} onSelect={setSelectedId} />
        </aside>
      </div>
    </div>
  );
}
