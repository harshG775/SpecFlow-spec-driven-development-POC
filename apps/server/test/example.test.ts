import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import { findConfig, loadConfig } from "../src/config";
import { VaultStore } from "../src/store";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

describe("the example project", () => {
    it("has a config whose vault is the .specflow folder inside the target repo", async () => {
        const config = await loadConfig(await findConfig(projectRoot));
        expect(config.vaultDir).toBe(path.join(config.repoDir, ".specflow"));
        expect(config.repoDir).toBe(path.join(projectRoot, "examples", "target-repo"));
    });

    it("has a vault with the planned shape and exactly the two intended warnings", async () => {
        const { graph } = await new VaultStore(path.join(projectRoot, "examples", "target-repo", ".specflow")).load();
        const count = (type: string) => graph.nodes.filter((node) => node.type === type).length;
        expect(["requirement", "criterion", "constraint", "plan", "task", "test"].map(count)).toEqual([
            3, 5, 2, 1, 4, 5,
        ]);
        expect(graph.issues.map((issue) => `${issue.code}:${issue.nodeId}`).sort()).toEqual([
            "criterion_without_test:AC-5",
            "requirement_without_criterion:R-3",
        ]);
    });
});
