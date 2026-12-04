import type { ServerEvent } from "@specflow/core";

type Listener = (event: ServerEvent) => void;

/** In-process fan-out to the connected SSE clients. */
export class EventHub {
    private readonly listeners = new Set<Listener>();

    subscribe(listener: Listener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    publish(event: ServerEvent): void {
        for (const listener of this.listeners) listener(event);
    }
}
