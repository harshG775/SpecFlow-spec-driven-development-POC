import matter from "gray-matter";
import { z } from "zod";
import type { Issue, IssueCode } from "./api";
import { splitMarkdown, stripBom } from "./frontmatter";
import { NODE_TYPES } from "./node-types";
import { specNodeSchema, type SpecNode } from "./schema";

export interface SourceFile {
    /** Path relative to the vault, with forward slashes. */
    path: string;
    raw: string;
}

export interface ParsedFile extends SourceFile {
    id: string | null;
    /** Set only when the frontmatter satisfies the schema for its type. */
    spec: SpecNode | null;
    frontmatter: Record<string, unknown>;
    body: string;
    issues: Issue[];
}

const recordSchema = z.record(z.string(), z.unknown());
const typeSchema = z.enum(NODE_TYPES);

/** Returns null for plain markdown files, which are not spec nodes. */
export function parseSpecFile(file: SourceFile): ParsedFile | null {
    if (!stripBom(file.raw).startsWith("---")) return null;

    const empty: ParsedFile = { ...file, id: null, spec: null, frontmatter: {}, body: "", issues: [] };
    const fail = (code: IssueCode, message: string, base: ParsedFile = empty): ParsedFile => ({
        ...base,
        issues: [...base.issues, { severity: "error", code, nodeId: base.id, message: `${file.path}: ${message}` }],
    });

    const split = splitMarkdown(file.raw);
    // Only a bare "---" opener reaches gray-matter: "---js" would make it eval the block.
    if (!split) return fail("parse_error", 'frontmatter must be delimited by two "---" lines');

    let data: unknown;
    try {
        // Passing options disables gray-matter's cache, which would hide repeated parse errors.
        data = matter(stripBom(file.raw), { language: "yaml" }).data;
    } catch (error) {
        const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
        return fail("parse_error", `malformed frontmatter: ${reason}`);
    }

    const record = recordSchema.safeParse(data);
    if (!record.success) return fail("parse_error", "frontmatter must be a YAML mapping");

    const frontmatter = record.data;
    const id = typeof frontmatter.id === "string" && frontmatter.id ? frontmatter.id : null;
    const parsed: ParsedFile = { ...empty, id, frontmatter, body: split.body };

    if (frontmatter.type !== undefined && !typeSchema.safeParse(frontmatter.type).success) {
        return fail("unknown_type", `unknown type ${JSON.stringify(frontmatter.type)}`, parsed);
    }

    const result = specNodeSchema.safeParse(frontmatter);
    if (result.success) return { ...parsed, spec: result.data };

    return result.error.issues.reduce<ParsedFile>((acc, issue) => {
        const field = issue.path.join(".") || "frontmatter";
        // A missing type fails the discriminator with an unhelpful default message.
        const message = field === "type" ? `must be one of ${NODE_TYPES.join(", ")}` : issue.message;
        return fail("schema_violation", `${field}: ${message}`, acc);
    }, parsed);
}
