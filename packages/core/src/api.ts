/** Wire types shared by the server and the web app. */
import { z } from 'zod';
import { specNodeSchema } from './schema';

export const issueSchema = z.object({
  severity: z.enum(['error', 'warning']),
  code: z.enum([
    'parse_error',
    'duplicate_id',
    'unknown_type',
    'schema_violation',
    'broken_reference',
    'dependency_cycle',
    'requirement_without_criterion',
    'criterion_without_test',
    'criterion_without_task',
    'task_without_requirement',
    'approved_requirement_without_plan',
  ]),
  nodeId: z.string().nullable(),
  message: z.string(),
});

export const RELATIONS = [
  'criterion_of',
  'applies_to',
  'covers',
  'implements',
  'satisfies',
  'depends_on',
  'constrained_by',
  'verifies',
  'wikilink',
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

export const runResultSchema = z.object({
  taskId: z.string(),
  status: z.enum(['done', 'failed']),
  agentExitCode: z.number().int(),
  testExitCode: z.number().int(),
  criteria: z.record(z.string(), z.enum(['passing', 'failing'])),
  message: z.string(),
});

export const logEntrySchema = z.object({
  taskId: z.string(),
  stream: z.enum(['stdout', 'stderr', 'system']),
  text: z.string(),
});

export const serverEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('graph'), graph: graphSchema }),
  z.object({
    type: z.literal('snapshot'),
    runningTaskId: z.string().nullable(),
    log: z.array(logEntrySchema),
  }),
  z.object({ type: z.literal('run-started'), taskId: z.string() }),
  z.object({ type: z.literal('log'), entry: logEntrySchema }),
  z.object({ type: z.literal('run-finished'), result: runResultSchema }),
  z.object({ type: z.literal('run-error'), taskId: z.string(), message: z.string() }),
  z.object({ type: z.literal('ping') }),
]);

export const apiErrorSchema = z.object({
  error: z.string(),
  issues: z.array(issueSchema).optional(),
});

export type Issue = z.infer<typeof issueSchema>;
export type IssueCode = Issue['code'];
export type Relation = (typeof RELATIONS)[number];
export type Edge = z.infer<typeof edgeSchema>;
export type Graph = z.infer<typeof graphSchema>;
export type NodeDetail = z.infer<typeof nodeDetailSchema>;
export type NodeUpdate = z.infer<typeof nodeUpdateSchema>;
export type RunResult = z.infer<typeof runResultSchema>;
export type LogEntry = z.infer<typeof logEntrySchema>;
export type ServerEvent = z.infer<typeof serverEventSchema>;
