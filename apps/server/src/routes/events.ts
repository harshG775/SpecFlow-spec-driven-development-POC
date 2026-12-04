import type { ServerEvent } from '@specflow/core';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { EventHub } from '../hub';
import type { VaultStore } from '../store';

const PING_MS = 15_000;

export function eventRoutes(store: VaultStore, hub: EventHub): Hono {
  const routes = new Hono();

  routes.get('/', (c) =>
    streamSSE(c, async (stream) => {
      // Writes are chained so events arrive in the order they were published.
      let queue = Promise.resolve();
      const send = (event: ServerEvent) => {
        queue = queue.then(() => stream.writeSSE({ data: JSON.stringify(event) }));
      };
      const unsubscribe = hub.subscribe(send);
      const ping = setInterval(() => send({ type: 'ping' }), PING_MS);
      const closed = new Promise<void>((resolve) => stream.onAbort(resolve));

      send({ type: 'graph', graph: (await store.load()).graph });
      await closed;
      clearInterval(ping);
      unsubscribe();
    }),
  );

  return routes;
}
