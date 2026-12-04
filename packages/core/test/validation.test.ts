import { describe, expect, it } from "vite-plus/test";
import type { IssueCode } from "../src/api";
import type { SourceFile } from "../src/parse";
import { build, completeSpec, criterion, issuesWith, md, plan, requirement, task, test_ } from "./helpers";

function expectOnly(files: SourceFile[], code: IssueCode, severity: "error" | "warning", nodeId: string | null) {
    const found = issuesWith(build(files), code);
    expect(found.map((i) => ({ severity: i.severity, nodeId: i.nodeId }))).toEqual([{ severity, nodeId }]);
}

describe("a complete spec", () => {
    it("has no issues", () => {
        expect(build(completeSpec()).graph.issues).toEqual([]);
    });
});

describe("errors", () => {
    it("duplicate id", () => {
        const files = [...completeSpec(), { ...requirement("R-1", "approved"), path: "z/copy.md" }];
        expectOnly(files, "duplicate_id", "error", "R-1");
        expect(build(files).graph.nodes.filter((n) => n.id === "R-1")).toHaveLength(1);
    });

    it("unknown type", () => {
        const file = md("x.md", ["id: X-1", "type: epic", "title: x", "status: draft"]);
        expectOnly([file], "unknown_type", "error", "X-1");
    });

    it.each([
        ["missing title", ["id: R-1", "type: requirement", "status: draft"]],
        ["bad status", ["id: R-1", "type: requirement", "title: t", "status: wip"]],
        ["wrong id prefix", ["id: Q-1", "type: requirement", "title: t", "status: draft"]],
        ["missing type", ["id: R-1", "title: t", "status: draft"]],
    ])("schema violation: %s", (_name, frontmatter) => {
        const vault = build([md("r.md", frontmatter)]);
        expect(issuesWith(vault, "schema_violation")).toHaveLength(1);
        expect(vault.graph.nodes).toEqual([]);
    });

    it("schema violation: a criterion needs exactly one requirement", () => {
        const files = [requirement("R-1"), requirement("R-2"), criterion("AC-1", "R-1, R-2")];
        expectOnly(files, "schema_violation", "error", "AC-1");
    });

    it("broken reference to a missing node", () => {
        const files = [...completeSpec(), test_("TS-2", ["AC-404"])];
        expectOnly(files, "broken_reference", "error", "TS-2");
    });

    it("broken reference to a node of the wrong type", () => {
        const files = [...completeSpec(), task("T-2", ["implements: [R-1]", "depends_on: [T-9]"])];
        const wrong = [
            ...completeSpec(),
            md("c.md", ["id: C-1", "type: constraint", "title: c", "status: active", "applies_to: [R-2]"]),
            md("r2.md", ["id: R-2", "type: plan", "title: p", "status: x"]),
        ];
        expect(issuesWith(build(files), "broken_reference")).toHaveLength(1);
        expect(issuesWith(build(wrong), "broken_reference").map((i) => i.nodeId)).toEqual(["C-1"]);
    });

    it("does not cascade broken references from an invalid but existing node", () => {
        const files = [md("r.md", ["id: R-1", "type: requirement", "status: draft"]), criterion("AC-1", "R-1")];
        expect(issuesWith(build(files), "broken_reference")).toEqual([]);
    });

    it("dependency cycle flags every task in it and nothing else", () => {
        const files = [
            task("T-1", ["depends_on: [T-3]"]),
            task("T-2", ["depends_on: [T-1]"]),
            task("T-3", ["depends_on: [T-2]"]),
            task("T-4", ["depends_on: [T-1]"]),
        ];
        expect(issuesWith(build(files), "dependency_cycle").map((i) => i.nodeId)).toEqual(["T-1", "T-2", "T-3"]);
    });

    it("self dependency is a cycle", () => {
        expectOnly([task("T-1", ["depends_on: [T-1]"])], "dependency_cycle", "error", "T-1");
    });
});

describe("warnings", () => {
    it("requirement without criterion", () => {
        const files = [...completeSpec(), requirement("R-2")];
        expectOnly(files, "requirement_without_criterion", "warning", "R-2");
    });

    it("criterion without test", () => {
        const files = [...completeSpec(), criterion("AC-2", "R-1")];
        expectOnly(files, "criterion_without_test", "warning", "AC-2");
    });

    it("criterion without task", () => {
        const files = [...completeSpec(), criterion("AC-2", "R-1"), test_("TS-2", ["AC-2"])];
        expectOnly(files, "criterion_without_task", "warning", "AC-2");
    });

    it("task without requirement", () => {
        const files = [...completeSpec(), task("T-2")];
        expectOnly(files, "task_without_requirement", "warning", "T-2");
    });

    it("approved requirement without plan, but not draft ones", () => {
        const files = [requirement("R-1", "approved"), requirement("R-2"), plan("P-1", [])];
        expectOnly(files, "approved_requirement_without_plan", "warning", "R-1");
    });
});
