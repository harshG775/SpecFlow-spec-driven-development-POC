import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const CONFIG_FILE = "specflow.config.json";

const configSchema = z.strictObject({
    vaultDir: z.string().min(1),
    repoDir: z.string().min(1),
    agentCommand: z.string().min(1).default("claude"),
    defaultTestCommand: z.string().min(1).default("pnpm test"),
    /** Shell commands the agent may run itself, in Claude Code permission syntax. Everything else is denied in headless mode. */
    allowedTools: z.array(z.string().min(1)).default(["Bash(pnpm test*)", "Bash(pnpm typecheck*)"]),
    /** The agent and each test command are killed after this many seconds. */
    timeoutSeconds: z.number().int().positive().default(900),
    /** Folders in `repoDir` the agent must not change, besides the vault, which is always protected. */
    protectedPaths: z.array(z.string().min(1)).default(["tests"]),
});

export type Config = z.infer<typeof configSchema>;

async function exists(file: string): Promise<boolean> {
    return stat(file).then(
        () => true,
        () => false,
    );
}

/** Looks for the config file in `start` and its parents. */
export async function findConfig(start: string): Promise<string> {
    for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
        const candidate = path.join(dir, CONFIG_FILE);
        if (await exists(candidate)) return candidate;
        if (dir === path.dirname(dir)) throw new Error(`No ${CONFIG_FILE} found from ${start} upward`);
    }
}

/** Reads and validates the config; directories are resolved against the config file's folder. */
export async function loadConfig(file: string): Promise<Config> {
    let json: unknown;
    try {
        json = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Cannot read ${file}: ${reason}`, { cause: error });
    }
    const result = configSchema.safeParse(json);
    if (!result.success) throw new Error(`Invalid ${file}:\n${z.prettifyError(result.error)}`);

    const base = path.dirname(path.resolve(file));
    const config = {
        ...result.data,
        vaultDir: path.resolve(base, result.data.vaultDir),
        repoDir: path.resolve(base, result.data.repoDir),
    };
    for (const key of ["vaultDir", "repoDir"] as const) {
        const info = await stat(config[key]).catch(() => null);
        if (!info?.isDirectory()) throw new Error(`${key} is not a directory: ${config[key]}`);
    }
    return config;
}
