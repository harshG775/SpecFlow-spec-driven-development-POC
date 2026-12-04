import { Hono } from "hono";
import type { EventHub } from "./hub";
import { localOnly } from "./local-only";
import { eventRoutes } from "./routes/events";
import { nodeRoutes } from "./routes/nodes";
import { taskRoutes } from "./routes/tasks";
import type { TaskRunner } from "./runner/runner";
import type { VaultStore } from "./store";

export interface AppDependencies {
    store: VaultStore;
    hub: EventHub;
    runner: TaskRunner;
}

export function createApp({ store, hub, runner }: AppDependencies): Hono {
    const app = new Hono();
    app.use("/api/*", localOnly);
    app.get("/api/graph", async (c) => c.json((await store.load()).graph));
    app.route("/api/nodes", nodeRoutes(store));
    app.route("/api/tasks", taskRoutes(runner));
    app.route("/api/events", eventRoutes(store, hub, runner.board));
    app.onError((error, c) => {
        console.error(error);
        return c.json({ error: error.message }, 500);
    });
    return app;
}
