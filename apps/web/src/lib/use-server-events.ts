import { serverEventSchema, type Graph, type ServerEvent } from '@specflow/core/client';
import { useEffect, useState } from 'react';

function parseEvent(data: string): ServerEvent | null {
  try {
    const event = serverEventSchema.safeParse(JSON.parse(data));
    if (event.success) return event.data;
    console.error('Ignoring an unrecognised server event:', event.error.message);
  } catch (error) {
    console.error('Ignoring a malformed server event:', error);
  }
  return null;
}

export interface ServerState {
  graph: Graph | null;
  connected: boolean;
}

/** Subscribes to `/api/events`. The browser reconnects by itself and the server resends the graph. */
export function useServerEvents(): ServerState {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const source = new EventSource('/api/events');
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (message: MessageEvent<string>) => {
      const event = parseEvent(message.data);
      if (event?.type === 'graph') setGraph(event.graph);
    };
    return () => source.close();
  }, []);

  return { graph, connected };
}
