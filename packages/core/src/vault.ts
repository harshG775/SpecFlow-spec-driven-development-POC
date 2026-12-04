import type { Edge, Graph, Issue, Relation } from "./api";
import { linkGroups, wikilinks } from "./links";
import { parseSpecFile, type ParsedFile, type SourceFile } from "./parse";
import type { SpecNode } from "./schema";
import { validateNodes } from "./validate";

export interface Vault {
    graph: Graph;
    /** Every file that declares an id, valid or not. The first path wins for duplicates. */
    filesById: Map<string, ParsedFile>;
}

export function buildVault(sources: SourceFile[]): Vault {
    const files = [...sources]
        .sort((a, b) => a.path.localeCompare(b.path))
        .map(parseSpecFile)
        .filter((file) => file !== null);

    const issues: Issue[] = files.flatMap((file) => file.issues);
    const filesById = new Map<string, ParsedFile>();
    for (const file of files) {
        if (file.id === null) continue;
        const first = filesById.get(file.id);
        if (!first) {
            filesById.set(file.id, file);
            continue;
        }
        issues.push({
            severity: "error",
            code: "duplicate_id",
            nodeId: file.id,
            message: `id "${file.id}" is used by both ${first.path} and ${file.path}`,
        });
    }

    const nodes: SpecNode[] = [...filesById.values()].flatMap((file) => (file.spec ? [file.spec] : []));
    const valid = new Set(nodes.map((node) => node.id));
    const edges = new Map<string, Edge>();
    const addEdge = (source: string, target: string, relation: Relation) => {
        const id = `${source}|${relation}|${target}`;
        edges.set(id, { id, source, target, relation });
    };

    for (const node of nodes) {
        for (const { field, relation, targetType, ids } of linkGroups(node)) {
            for (const target of ids) {
                const file = filesById.get(target);
                const actualType = file?.frontmatter.type;
                if (!file || actualType !== targetType) {
                    const reason = file ? `is a ${String(actualType)}, expected a ${targetType}` : "does not exist";
                    issues.push({
                        severity: "error",
                        code: "broken_reference",
                        nodeId: node.id,
                        message: `${node.id}.${field}: "${target}" ${reason}`,
                    });
                } else if (valid.has(target)) {
                    addEdge(node.id, target, relation);
                }
            }
        }
        // Wikilinks are soft: unresolved ones are ignored rather than reported.
        for (const target of wikilinks(filesById.get(node.id)?.body ?? "")) {
            if (target !== node.id && valid.has(target)) addEdge(node.id, target, "wikilink");
        }
    }

    issues.push(...validateNodes(nodes));
    return { graph: { nodes, edges: [...edges.values()], issues }, filesById };
}
