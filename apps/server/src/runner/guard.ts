import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/** Absolute file path -> SHA-256 of its bytes. */
export type Fingerprint = Map<string, string>;

export interface Tampering {
    modified: string[];
    added: string[];
    removed: string[];
}

const hashFile = async (file: string): Promise<string | null> => {
    try {
        return createHash("sha256")
            .update(await readFile(file))
            .digest("hex");
    } catch (error) {
        // Deleted between listing and reading: it is simply absent from the fingerprint.
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
    }
};

/** Hashes every file under each root. A root that does not exist contributes nothing. */
export async function fingerprint(roots: readonly string[]): Promise<Fingerprint> {
    const result: Fingerprint = new Map();
    for (const root of new Set(roots.map((dir) => path.resolve(dir)))) {
        let entries;
        try {
            entries = await readdir(root, { recursive: true, withFileTypes: true });
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
            throw error;
        }
        const files = entries
            .filter((entry) => entry.isFile())
            .map((entry) => path.join(entry.parentPath, entry.name))
            .filter((file) => !path.relative(root, file).split(path.sep).includes("node_modules"));
        await Promise.all(
            files.map(async (file) => {
                const hash = await hashFile(file);
                if (hash !== null) result.set(file, hash);
            }),
        );
    }
    return result;
}

/** What changed between two fingerprints; every list is sorted. */
export function diffFingerprints(before: Fingerprint, after: Fingerprint): Tampering {
    const modified: string[] = [];
    const removed: string[] = [];
    for (const [file, hash] of before) {
        const next = after.get(file);
        if (next === undefined) removed.push(file);
        else if (next !== hash) modified.push(file);
    }
    const added = [...after.keys()].filter((file) => !before.has(file));
    return { modified: modified.sort(), added: added.sort(), removed: removed.sort() };
}

export const isTampered = (changes: Tampering): boolean =>
    changes.modified.length + changes.added.length + changes.removed.length > 0;
