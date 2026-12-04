import {
    MAX_LOG_LINES,
    serverEventSchema,
    type Graph,
    type RunSnapshot,
    type ServerEvent,
} from "@specflow/core/client";
import { useEffect, useState } from "react";

function parseEvent(data: string): ServerEvent | null {
    try {
        const event = serverEventSchema.safeParse(JSON.parse(data));
        if (event.success) return event.data;
        console.error("Ignoring an unrecognised server event:", event.error.message);
    } catch (error) {
        console.error("Ignoring a malformed server event:", error);
    }
    return null;
}

export interface ServerState {
    graph: Graph | null;
    /** The current or most recent task run, with its log so far. */
    run: RunSnapshot | null;
    connected: boolean;
}

/** Subscribes to `/api/events`. The browser reconnects by itself and the server resends the graph. */
export function useServerEvents(): ServerState {
    const [graph, setGraph] = useState<Graph | null>(null);
    const [run, setRun] = useState<RunSnapshot | null>(null);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        const source = new EventSource("/api/events");
        source.onopen = () => setConnected(true);
        source.onerror = () => setConnected(false);
        source.onmessage = (message: MessageEvent<string>) => {
            const event = parseEvent(message.data);
            if (!event) return;
            if (event.type === "graph") setGraph(event.graph);
            else if (event.type === "run_state") setRun(event.run);
            else if (event.type === "run_log") {
                const { taskId, line } = event;
                setRun((current) =>
                    current?.taskId === taskId
                        ? { ...current, logs: [...current.logs, line].slice(-MAX_LOG_LINES) }
                        : current,
                );
            }
        };
        return () => source.close();
    }, []);

    return { graph, run, connected };
}
