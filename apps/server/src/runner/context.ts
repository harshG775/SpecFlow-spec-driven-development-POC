import type { SpecNode, TaskNode, TestNode, Vault } from "@specflow/core";

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id, undefined, { numeric: true });

/** Tests whose `verifies` list shares a criterion with the task. */
export function linkedTests(vault: Vault, task: TaskNode): TestNode[] {
    return vault.graph.nodes
        .filter(
            (node): node is TestNode => node.type === "test" && node.verifies.some((id) => task.criteria.includes(id)),
        )
        .sort(byId);
}

function entry(vault: Vault, node: SpecNode, level = "###"): string {
    const body = vault.filesById.get(node.id)?.body.trim();
    const heading = `${level} ${node.id}: ${node.title} (status: ${node.status})`;
    return body ? `${heading}\n\n${body}` : heading;
}

function section(vault: Vault, title: string, nodes: SpecNode[]): string[] {
    return nodes.length === 0 ? [] : [`## ${title}`, ...nodes.map((node) => entry(vault, node))];
}

/**
 * The focused context for one task: the task itself and only the requirements, criteria,
 * constraints, plans and tests it links to. Constraints and plans attach to requirements,
 * so those of the task's requirements count as linked.
 */
export function buildTaskContext(vault: Vault, task: TaskNode): string {
    const { nodes } = vault.graph;
    const pick = (ids: string[], type: SpecNode["type"]) =>
        nodes.filter((node) => node.type === type && ids.includes(node.id)).sort(byId);

    const constraints = nodes
        .filter(
            (node) =>
                node.type === "constraint" &&
                (task.constraints.includes(node.id) || node.applies_to.some((id) => task.implements.includes(id))),
        )
        .sort(byId);
    const plans = nodes
        .filter((node) => node.type === "plan" && node.covers.some((id) => task.implements.includes(id)))
        .sort(byId);
    const tests = linkedTests(vault, task);

    const parts = [
        entry(vault, task, "#"),
        ...section(vault, "Requirements", pick(task.implements, "requirement")),
        ...section(vault, "Acceptance criteria", pick(task.criteria, "criterion")),
        ...section(vault, "Constraints", constraints),
        ...section(vault, "Plan", plans),
    ];
    if (tests.length > 0) {
        parts.push(
            "## Tests that will check the work",
            ...tests.map((test) => `- ${test.id} (verifies ${test.verifies.join(", ")}): \`${test.command}\``),
        );
    }
    return parts.join("\n\n");
}

export function buildPrompt(context: string): string {
    return [
        "You are implementing one task of a spec-driven project. Your working directory is the code repository.",
        "Implement this task only. Do not change the spec files (the markdown files that describe requirements, criteria, constraints, plans, tasks and tests). Do not work on other tasks.",
        "The task and the specification it links to follow.",
        "---",
        context,
    ].join("\n\n");
}
