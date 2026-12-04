import { mkdir } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { findConfig, loadConfig } from "../src/config";
import { tempDir } from "./helpers";

const config = JSON.stringify({ vaultDir: "vault", repoDir: "repo" });

describe("config", () => {
    it("is found from a subfolder, with directories resolved next to it and defaults applied", async () => {
        const root = await tempDir({ "specflow.config.json": config });
        await Promise.all(
            ["vault", "repo", "apps/server"].map((dir) => mkdir(path.join(root, dir), { recursive: true })),
        );
        const file = await findConfig(path.join(root, "apps/server"));
        expect(await loadConfig(file)).toEqual({
            vaultDir: path.join(root, "vault"),
            repoDir: path.join(root, "repo"),
            agentCommand: "claude",
            defaultTestCommand: "pnpm test",
            protectedPaths: ["tests"],
            allowedTools: ["Bash(pnpm test*)", "Bash(pnpm typecheck*)"],
            timeoutSeconds: 900,
        });
    });

    it.each([
        ["a missing directory", config, "not a directory"],
        ["invalid JSON", "{", "Cannot read"],
        ["an unknown key", '{"vaultDir":".","repoDir":".","valtDir":"."}', "Invalid"],
    ])("fails clearly on %s", async (_name, content, message) => {
        const root = await tempDir({ "specflow.config.json": content });
        await expect(loadConfig(path.join(root, "specflow.config.json"))).rejects.toThrow(message);
    });
});
