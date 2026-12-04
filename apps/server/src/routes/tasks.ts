import { Hono } from "hono";
import { RunRefused, type TaskRunner } from "../runner/runner";

export function taskRoutes(runner: TaskRunner): Hono {
    const routes = new Hono();

    /** Answers when the run has finished. Clients should follow progress and the outcome on /api/events. */
    routes.post("/:id/run", async (c) => {
        try {
            return c.json(await runner.run(c.req.param("id")));
        } catch (error) {
            if (error instanceof RunRefused) return c.json({ error: error.message }, error.status);
            throw error;
        }
    });

    return routes;
}
