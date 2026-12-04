import type { Edge, SpecNode } from "@specflow/core/client";
import { describe, expect, it } from "vite-plus/test";
import { groupNodes, matchesQuery } from "../src/lib/filter";
import { edgeEmphasis } from "../src/lib/highlight";
import { layoutNodes } from "../src/lib/layout";

const requirement = (id: string, title = id): SpecNode => ({
    id,
    type: "requirement",
    title,
    status: "draft",
});
const criterion = (id: string, req: string): SpecNode => ({
    id,
    type: "criterion",
    title: id,
    status: "pending",
    requirement: [req],
});
const edge = (source: string, target: string, relation: Edge["relation"]): Edge => ({
    id: `${source}|${relation}|${target}`,
    source,
    target,
    relation,
});

describe("matchesQuery", () => {
    const node = requirement("R-1", "Request a reset link");

    it("matches every word against id, title, type and status, ignoring case", () => {
        expect(matchesQuery(node, "")).toBe(true);
        expect(matchesQuery(node, "RESET link")).toBe(true);
        expect(matchesQuery(node, "r-1 requirement draft")).toBe(true);
        expect(matchesQuery(node, "reset password")).toBe(false);
    });
});

describe("groupNodes", () => {
    it("groups by type in canonical order, sorts ids naturally and drops empty groups", () => {
        const nodes = [criterion("AC-10", "R-1"), requirement("R-2"), criterion("AC-2", "R-1"), requirement("R-1")];
        const groups = groupNodes(nodes, "");
        expect(groups.map((g) => g.type)).toEqual(["requirement", "criterion"]);
        expect(groups[1]?.nodes.map((n) => n.id)).toEqual(["AC-2", "AC-10"]);
        expect(groupNodes(nodes, "AC-10").map((g) => g.type)).toEqual(["criterion"]);
    });
});

describe("layoutNodes", () => {
    it("puts link targets to the left of the nodes that declare them", () => {
        const nodes = [criterion("AC-1", "R-1"), requirement("R-1")];
        const positions = layoutNodes({ nodes, edges: [edge("AC-1", "R-1", "criterion_of")] });
        expect(positions.get("R-1")?.x).toBeLessThan(positions.get("AC-1")?.x ?? 0);
    });

    it("does not let wikilinks or self links affect the layout", () => {
        const nodes = [requirement("R-1"), requirement("R-2")];
        const positions = layoutNodes({
            nodes,
            edges: [edge("R-1", "R-2", "wikilink"), edge("R-1", "R-1", "depends_on")],
        });
        expect(positions.get("R-1")?.x).toBe(positions.get("R-2")?.x);
    });

    it("survives a dependency cycle", () => {
        const nodes = [requirement("R-1"), requirement("R-2")];
        const positions = layoutNodes({
            nodes,
            edges: [edge("R-1", "R-2", "depends_on"), edge("R-2", "R-1", "depends_on")],
        });
        expect(positions.size).toBe(2);
    });
});

describe("edgeEmphasis", () => {
    const chain = new Set(["R-1", "AC-1"]);

    it("changes nothing without a selection", () => {
        expect(edgeEmphasis(null, edge("AC-1", "R-1", "criterion_of"))).toEqual({
            dimmed: false,
            highlighted: false,
        });
    });

    it("highlights typed links inside the chain, keeps wikilinks plain and dims the rest", () => {
        expect(edgeEmphasis(chain, edge("AC-1", "R-1", "criterion_of"))).toEqual({
            dimmed: false,
            highlighted: true,
        });
        expect(edgeEmphasis(chain, edge("AC-1", "R-1", "wikilink"))).toEqual({
            dimmed: false,
            highlighted: false,
        });
        expect(edgeEmphasis(chain, edge("AC-2", "R-1", "criterion_of"))).toEqual({
            dimmed: true,
            highlighted: false,
        });
    });
});
