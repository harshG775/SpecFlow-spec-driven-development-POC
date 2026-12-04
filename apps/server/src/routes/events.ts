import type { ServerEvent } from "@specflow/core";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type { EventHub } from "../hub";
import type { RunBoard } from "../runner/run-board";
import type { VaultStore } from "../store";

const PING_MS = 15_000;

export function eventRoutes(store: VaultStore, hub: EventHub, board: RunBoard): Hono {
    const routes = new Hono();

    routes.get("/", (c) =>
        streamSSE(c, async (stream) => {
            // Writes are chained so events arrive in the order they were published.
            let queue = Promise.resolve();
            const send = (event: ServerEvent) => {
                queue = queue.then(() => stream.writeSSE({ data: JSON.stringify(event) }));
            };
            // Subscribing and reading the run snapshot happen in one synchronous step, so a log line
            // is either in the snapshot or delivered afterwards, never both.
            const unsubscribe = hub.subscribe(send);
            send({ type: "run_state", run: board.snapshot });
            const ping = setInterval(() => send({ type: "ping" }), PING_MS);
            const closed = new Promise<void>((resolve) => stream.onAbort(resolve));

            send({ type: "graph", graph: (await store.load()).graph });
            await closed;
            clearInterval(ping);
            unsubscribe();
        }),
    );

    return routes;
}
