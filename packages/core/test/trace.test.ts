import { describe, expect, it } from "vite-plus/test";
import { coverage, traceChain } from "../src/trace";
import { build, completeSpec, criterion, md, plan, requirement, task, test_ } from "./helpers";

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

    describe("constraints, plans and dependencies", () => {
        const { graph: wired } = build([
            requirement("R-1"),
            requirement("R-2"),
            criterion("AC-1", "R-1"),
            criterion("AC-2", "R-2"),
            plan("P-1", ["R-1"]),
            md("C-1.md", ["id: C-1", "type: constraint", "title: C-1", "status: active", "applies_to: [R-1, R-2]"]),
            task("T-1", ["implements: [R-1]", "criteria: [AC-1]", "constraints: [C-1]"]),
            task("T-2", ["implements: [R-2]", "criteria: [AC-2]", "constraints: [C-1]", "depends_on: [T-1]"]),
        ]);

        it("does not carry a requirement's chain across a shared constraint", () => {
            const chain = traceChain(wired, "R-1");
            expect(chain.has("T-1")).toBe(true);
            expect(chain.has("T-2")).toBe(false);
            expect(chain.has("R-2")).toBe(false);
            expect(chain.has("AC-2")).toBe(false);
        });

        it("shows the selected node's direct constraints, plans and dependencies without walking on", () => {
            expect([...traceChain(wired, "R-1")].sort()).toEqual(["AC-1", "C-1", "P-1", "R-1", "T-1"]);
            expect([...traceChain(wired, "T-2")].sort()).toEqual(["AC-2", "C-1", "R-2", "T-1", "T-2"]);
        });

        it("shows what a constraint applies to, and nothing further", () => {
            expect([...traceChain(wired, "C-1")].sort()).toEqual(["C-1", "R-1", "R-2", "T-1", "T-2"]);
        });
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
