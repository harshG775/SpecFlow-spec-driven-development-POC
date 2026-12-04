/** Wire types shared by the server and the web app. */
import { z } from "zod";
import { specNodeSchema } from "./schema";

export const issueSchema = z.object({
    severity: z.enum(["error", "warning"]),
    code: z.enum([
        "parse_error",
        "duplicate_id",
        "unknown_type",
        "schema_violation",
        "broken_reference",
        "dependency_cycle",
        "requirement_without_criterion",
        "criterion_without_test",
        "criterion_without_task",
        "task_without_requirement",
        "approved_requirement_without_plan",
    ]),
    nodeId: z.string().nullable(),
    message: z.string(),
});

export const RELATIONS = [
    "criterion_of",
    "applies_to",
    "covers",
    "implements",
    "satisfies",
    "depends_on",
    "constrained_by",
    "verifies",
    "wikilink",
] as const;

/** `source` is the node that declares the link, `target` the node it refers to. */
export const edgeSchema = z.object({
    id: z.string(),
    source: z.string(),
    target: z.string(),
    relation: z.enum(RELATIONS),
});

export const graphSchema = z.object({
    nodes: z.array(specNodeSchema),
    edges: z.array(edgeSchema),
    issues: z.array(issueSchema),
});

export const nodeDetailSchema = z.object({
    id: z.string(),
    path: z.string(),
    raw: z.string(),
    frontmatter: z.record(z.string(), z.unknown()),
});

export const nodeUpdateSchema = z.object({
    raw: z.string(),
    /** Content the editor was loaded with; the write is refused if the file changed since. */
    baseRaw: z.string().optional(),
});

/** Body of every non-2xx response. `issues` accompanies a rejected save. */
export const apiErrorSchema = z.object({
    error: z.string(),
    issues: z.array(issueSchema).optional(),
});

/** The newest log lines kept per run, on the server and in the browser. */
export const MAX_LOG_LINES = 2000;

export const logLineSchema = z.object({
    stream: z.enum(["system", "agent", "test"]),
    text: z.string(),
});

export const runResultSchema = z.object({
    status: z.enum(["done", "failed"]),
    agentExitCode: z.number().int(),
    testExitCode: z.number().int(),
    /** One factual line, also written to the task's `lastRun`. */
    summary: z.string(),
    /** What the user should do next. After a failure it asks them to decide whether the code or the spec is wrong. */
    message: z.string(),
});

export const runSnapshotSchema = z.object({
    taskId: z.string(),
    status: z.enum(["running", "done", "failed"]),
    logs: z.array(logLineSchema),
    result: runResultSchema.optional(),
});

export const serverEventSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("graph"), graph: graphSchema }),
    z.object({ type: z.literal("ping") }),
    /** The current or most recent run, sent on connect and whenever a run starts or finishes. */
    z.object({ type: z.literal("run_state"), run: runSnapshotSchema.nullable() }),
    z.object({ type: z.literal("run_log"), taskId: z.string(), line: logLineSchema }),
]);

export type ApiError = z.infer<typeof apiErrorSchema>;
export type Issue = z.infer<typeof issueSchema>;
export type IssueCode = Issue["code"];
export type Relation = (typeof RELATIONS)[number];
export type Edge = z.infer<typeof edgeSchema>;
export type Graph = z.infer<typeof graphSchema>;
export type NodeDetail = z.infer<typeof nodeDetailSchema>;
export type NodeUpdate = z.infer<typeof nodeUpdateSchema>;
export type LogLine = z.infer<typeof logLineSchema>;
export type RunResult = z.infer<typeof runResultSchema>;
export type RunSnapshot = z.infer<typeof runSnapshotSchema>;
export type ServerEvent = z.infer<typeof serverEventSchema>;
