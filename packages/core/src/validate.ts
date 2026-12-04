import type { Issue, IssueCode } from "./api";
import type { SpecNode, TaskNode } from "./schema";

const warning = (code: IssueCode, nodeId: string, message: string): Issue => ({
    severity: "warning",
    code,
    nodeId,
    message,
});

function dependencyCycles(tasks: TaskNode[]): Issue[] {
    const deps = new Map(tasks.map((task) => [task.id, task.depends_on]));
    const reachesItself = (start: string): boolean => {
        const seen = new Set<string>();
        const queue = [...(deps.get(start) ?? [])];
        while (queue.length > 0) {
            const id = queue.pop() as string;
            if (id === start) return true;
            if (seen.has(id)) continue;
            seen.add(id);
            queue.push(...(deps.get(id) ?? []));
        }
        return false;
    };
    // ponytail: one search per task, O(n·(n+e)); use Tarjan if vaults reach thousands of tasks.
    return tasks
        .filter((task) => reachesItself(task.id))
        .map((task) => ({
            severity: "error",
            code: "dependency_cycle",
            nodeId: task.id,
            message: `${task.id} is part of a depends_on cycle`,
        }));
}

/** Cycle and coverage rules. Parse, schema, duplicate and reference errors come from buildVault. */
export function validateNodes(nodes: SpecNode[]): Issue[] {
    const tasks = nodes.filter((node) => node.type === "task");
    const requirementIds = new Set(nodes.filter((n) => n.type === "requirement").map((n) => n.id));
    const withCriterion = new Set(nodes.flatMap((n) => (n.type === "criterion" ? n.requirement : [])));
    const withTest = new Set(nodes.flatMap((n) => (n.type === "test" ? n.verifies : [])));
    const withTask = new Set(tasks.flatMap((task) => task.criteria));
    const withPlan = new Set(nodes.flatMap((n) => (n.type === "plan" ? n.covers : [])));

    const coverage = nodes.flatMap((node): Issue[] => {
        const found: Issue[] = [];
        const warn = (code: IssueCode, message: string) => found.push(warning(code, node.id, `${node.id} ${message}`));

        if (node.type === "requirement") {
            if (!withCriterion.has(node.id)) warn("requirement_without_criterion", "has no criterion");
            if (node.status === "approved" && !withPlan.has(node.id)) {
                warn("approved_requirement_without_plan", "is approved but no plan covers it");
            }
        }
        if (node.type === "criterion") {
            if (!withTest.has(node.id)) warn("criterion_without_test", "has no test");
            if (!withTask.has(node.id)) warn("criterion_without_task", "has no task covering it");
        }
        if (node.type === "task" && !node.implements.some((id) => requirementIds.has(id))) {
            warn("task_without_requirement", "implements no requirement");
        }
        return found;
    });

    return [...dependencyCycles(tasks), ...coverage];
}
