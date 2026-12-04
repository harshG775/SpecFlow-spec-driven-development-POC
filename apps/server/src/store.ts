import { readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildVault, type SourceFile, type Vault } from "@specflow/core";

/** Dot folders (.git, .obsidian) and node_modules never hold specs. */
export function isIgnored(relativePath: string): boolean {
    return relativePath
        .split(path.sep)
        .some((part) => part === "node_modules" || (part.startsWith(".") && part !== ".."));
}

async function listMarkdown(root: string): Promise<string[]> {
    const entries = await readdir(root, { recursive: true, withFileTypes: true });
    return entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
        .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
        .filter((relative) => !isIgnored(relative));
}

/** The vault folder on disk. Every load reads fresh, so there is no cache to go stale. */
export class VaultStore {
    constructor(readonly root: string) {}

    async load(): Promise<Vault> {
        const files = await listMarkdown(this.root);
        const sources = await Promise.all(
            files.map(async (relative): Promise<SourceFile | null> => {
                try {
                    const raw = await readFile(path.join(this.root, relative), "utf8");
                    return { path: relative.split(path.sep).join("/"), raw };
                } catch (error) {
                    // Deleted or renamed between listing and reading.
                    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
                    throw error;
                }
            }),
        );
        return buildVault(sources.filter((source) => source !== null));
    }

    /** Atomic replace. `relativePath` must come from a loaded vault, never from a request. */
    async write(relativePath: string, content: string): Promise<void> {
        const target = path.join(this.root, relativePath);
        const temporary = `${target}.${process.pid}.tmp`;
        await writeFile(temporary, content, "utf8");
        await rename(temporary, target);
    }
}
