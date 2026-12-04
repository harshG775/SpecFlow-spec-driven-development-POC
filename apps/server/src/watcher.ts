import path from "node:path";
import { watch } from "chokidar";
import type { EventHub } from "./hub";
import { isIgnored, type VaultStore } from "./store";

const DEBOUNCE_MS = 100;

/** Publishes a fresh graph whenever the vault changes. Returns a function that stops watching. */
export async function watchVault(store: VaultStore, hub: EventHub): Promise<() => Promise<void>> {
    let timer: NodeJS.Timeout | undefined;
    // Chained so that a slow load can never publish after a newer one.
    let pending = Promise.resolve();
    const publish = () => {
        pending = pending
            .then(async () => hub.publish({ type: "graph", graph: (await store.load()).graph }))
            .catch((error: unknown) => console.error("Failed to reload the vault:", error));
    };

    const watcher = watch(store.root, {
        ignoreInitial: true,
        ignored: (file) => isIgnored(path.relative(store.root, file)),
    });
    watcher.on("all", () => {
        clearTimeout(timer);
        timer = setTimeout(publish, DEBOUNCE_MS);
    });
    watcher.on("error", (error) => console.error("Watcher error:", error));
    await new Promise<void>((resolve) => watcher.once("ready", () => resolve()));

    return async () => {
        clearTimeout(timer);
        await watcher.close();
    };
}
