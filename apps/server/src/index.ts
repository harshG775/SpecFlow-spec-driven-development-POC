import { serve } from '@hono/node-server';
import { z } from 'zod';
import { createApp } from './app';
import { findConfig, loadConfig } from './config';
import { EventHub } from './hub';
import { VaultStore } from './store';
import { watchVault } from './watcher';

const port = z.coerce.number().int().positive().default(4317).parse(process.env.SPECFLOW_PORT);
const configFile = process.env.SPECFLOW_CONFIG ?? (await findConfig(process.cwd()));
const config = await loadConfig(configFile);

const store = new VaultStore(config.vaultDir);
const hub = new EventHub();
await watchVault(store, hub);

serve({ fetch: createApp({ store, hub }).fetch, port, hostname: '127.0.0.1' }, () => {
  console.log(`SpecFlow API on http://127.0.0.1:${port}`);
  console.log(`  vault: ${config.vaultDir}`);
  console.log(`  repo:  ${config.repoDir}`);
});
