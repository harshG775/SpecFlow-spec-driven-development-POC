import type { Relation } from "./api";
import type { NodeType } from "./node-types";
import type { SpecNode } from "./schema";

export interface LinkGroup {
    field: string;
    relation: Relation;
    targetType: NodeType;
    ids: string[];
}

const group = (field: string, relation: Relation, targetType: NodeType, ids: string[]): LinkGroup => ({
    field,
    relation,
    targetType,
    ids,
});

/** The typed link fields a node declares in its frontmatter. */
export function linkGroups(node: SpecNode): LinkGroup[] {
    switch (node.type) {
        case "requirement":
            return [];
        case "criterion":
            return [group("requirement", "criterion_of", "requirement", node.requirement)];
        case "constraint":
            return [group("applies_to", "applies_to", "requirement", node.applies_to)];
        case "plan":
            return [group("covers", "covers", "requirement", node.covers)];
        case "task":
            return [
                group("implements", "implements", "requirement", node.implements),
                group("criteria", "satisfies", "criterion", node.criteria),
                group("depends_on", "depends_on", "task", node.depends_on),
                group("constraints", "constrained_by", "constraint", node.constraints),
            ];
        case "test":
            return [group("verifies", "verifies", "criterion", node.verifies)];
    }
}

const CODE = /```[\s\S]*?```|`[^`\n]*`/g;
const WIKILINK = /\[\[([^\]|#\n]+)(?:[#|][^\]\n]*)?\]\]/g;

/** Ids referenced as [[id]], [[id|label]] or [[id#heading]] outside code. */
export function wikilinks(body: string): string[] {
    const ids = [...body.replace(CODE, "").matchAll(WIKILINK)].map((match) => (match[1] ?? "").trim());
    return [...new Set(ids.filter(Boolean))];
}
