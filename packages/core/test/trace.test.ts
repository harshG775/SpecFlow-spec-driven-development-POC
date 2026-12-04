import { describe, expect, it } from "vite-plus/test";
import { coverage, traceChain } from "../src/trace";
import { build, completeSpec, criterion, requirement, task, test_ } from "./helpers";

const { graph } = build([
    ...completeSpec(),
    criterion("AC-2", "R-1"),
    test_("TS-2", ["AC-2"]),
    task("T-2", ["implements: [R-1]", "criteria: [AC-2]"]),
    requirement("R-2"),
]);

describe("traceChain", () => {
    it("follows requirement -> criterion -> test -> task from a test", () => {
        expect([...traceChain(graph, "TS-1")].sort()).toEqual(["AC-1", "R-1", "T-1", "TS-1"]);
    });

    it("includes everything below a requirement but not unrelated nodes", () => {
        const chain = traceChain(graph, "R-1");
        expect(chain.has("T-2")).toBe(true);
        expect(chain.has("R-2")).toBe(false);
    });

    it("does not leak into sibling branches", () => {
        const chain = traceChain(graph, "AC-1");
        expect(chain.has("AC-2")).toBe(false);
        expect(chain.has("T-2")).toBe(false);
    });
});

describe("coverage", () => {
    it("counts covered requirements, tested criteria and done tasks", () => {
        expect(coverage(graph)).toEqual({
            requirements: { covered: 1, total: 2 },
            criteria: { tested: 2, total: 2 },
            tasks: { done: 0, total: 2 },
        });
    });
});
