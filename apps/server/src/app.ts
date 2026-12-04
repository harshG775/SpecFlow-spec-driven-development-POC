import { Hono } from 'hono';
import type { EventHub } from './hub';
import { localOnly } from './local-only';
import { eventRoutes } from './routes/events';
import { nodeRoutes } from './routes/nodes';
import type { VaultStore } from './store';

export interface AppDependencies {
  store: VaultStore;
  hub: EventHub;
}

export function createApp({ store, hub }: AppDependencies): Hono {
  const app = new Hono();
  app.use('/api/*', localOnly);
  app.get('/api/graph', async (c) => c.json((await store.load()).graph));
  app.route('/api/nodes', nodeRoutes(store));
  app.route('/api/events', eventRoutes(store, hub));
  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: error.message }, 500);
  });
  return app;
}
