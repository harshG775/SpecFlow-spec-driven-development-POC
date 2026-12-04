import { z } from "zod";
import { ID_PREFIXES, type NodeType } from "./node-types";

function idOf(type: NodeType) {
    const prefix = ID_PREFIXES[type];
    return z.string().refine((id) => id.startsWith(prefix) && id.length > prefix.length, `must start with "${prefix}"`);
}

const links = (type: NodeType) => z.array(idOf(type)).default([]);
const title = z.string().min(1);
/** Constraints, plans and tests have no fixed status vocabulary. */
const freeStatus = z.string().min(1);

/** YAML turns unquoted ISO timestamps into Date objects. */
const timestamp = z.preprocess((value) => (value instanceof Date ? value.toISOString() : value), z.string().min(1));

export const REQUIREMENT_STATUSES = ["draft", "approved", "implemented", "verified"] as const;
export const CRITERION_STATUSES = ["pending", "passing", "failing"] as const;
export const TASK_STATUSES = ["todo", "running", "done", "failed"] as const;

export const lastRunSchema = z.object({
    timestamp,
    agentExitCode: z.number().int(),
    testExitCode: z.number().int(),
    summary: z.string(),
});

export const requirementSchema = z.object({
    id: idOf("requirement"),
    type: z.literal("requirement"),
    title,
    status: z.enum(REQUIREMENT_STATUSES),
});

export const criterionSchema = z.object({
    id: idOf("criterion"),
    type: z.literal("criterion"),
    title,
    status: z.enum(CRITERION_STATUSES),
    requirement: z.array(idOf("requirement")).length(1),
});

export const constraintSchema = z.object({
    id: idOf("constraint"),
    type: z.literal("constraint"),
    title,
    status: freeStatus,
    applies_to: links("requirement"),
});

export const planSchema = z.object({
    id: idOf("plan"),
    type: z.literal("plan"),
    title,
    status: freeStatus,
    covers: links("requirement"),
});

export const taskSchema = z.object({
    id: idOf("task"),
    type: z.literal("task"),
    title,
    status: z.enum(TASK_STATUSES),
    implements: links("requirement"),
    criteria: links("criterion"),
    depends_on: links("task"),
    constraints: links("constraint"),
    lastRun: lastRunSchema.optional(),
});

export const testSchema = z.object({
    id: idOf("test"),
    type: z.literal("test"),
    title,
    status: freeStatus,
    verifies: links("criterion"),
    command: z.string().trim().min(1),
});

export const specNodeSchema = z.discriminatedUnion("type", [
    requirementSchema,
    criterionSchema,
    constraintSchema,
    planSchema,
    taskSchema,
    testSchema,
]);

export type SpecNode = z.infer<typeof specNodeSchema>;
export type TaskNode = z.infer<typeof taskSchema>;
export type TestNode = z.infer<typeof testSchema>;
export type CriterionStatus = (typeof CRITERION_STATUSES)[number];
export type LastRun = z.infer<typeof lastRunSchema>;
