import { splitMarkdown } from "@specflow/core";
import { parseDocument } from "yaml";

const eolOf = (raw: string) => (raw.includes("\r\n") ? "\r\n" : "\n");

/**
 * Sets top-level frontmatter keys, leaving every other line (comments, quoting, order) as it was.
 * Throws when the file has no readable frontmatter.
 */
export function updateFrontmatter(raw: string, changes: Record<string, unknown>): string {
    const split = splitMarkdown(raw);
    if (!split) throw new Error("the file has no frontmatter");
    const document = parseDocument(split.yaml);
    if (document.errors.length > 0) throw new Error(`malformed frontmatter: ${document.errors[0]?.message}`);

    for (const [key, value] of Object.entries(changes)) document.set(key, value);

    const eol = eolOf(raw);
    const yaml = document.toString({ lineWidth: 0 }).replace(/\n/g, eol);
    return `${split.bom}---${eol}${yaml}---${eol}${split.body}`;
}

const RUN_LOG_HEADING = /^##[ \t]+Run log[ \t]*$/m;
const ANY_HEADING = /^#{1,2}[ \t]/m;

/**
 * Adds an entry at the end of the "## Run log" section, creating the section at the end of the
 * file when there is none. The entry should be markdown without a trailing newline.
 */
export function appendRunLog(raw: string, entry: string): string {
    const split = splitMarkdown(raw);
    if (!split) throw new Error("the file has no frontmatter");
    const eol = eolOf(raw);
    const body = split.body.replace(/\r\n/g, "\n");

    const heading = RUN_LOG_HEADING.exec(body);
    let updated: string;
    if (heading) {
        const start = heading.index + heading[0].length;
        const next = ANY_HEADING.exec(body.slice(start));
        const end = next ? start + next.index : body.length;
        const before = body.slice(0, end).trimEnd();
        const after = body.slice(end);
        updated = `${before}\n\n${entry}\n${after ? `\n${after}` : ""}`;
    } else {
        updated = `${body.trimEnd()}${body.trim() ? "\n\n" : ""}## Run log\n\n${entry}\n`;
    }
    // Everything before the body, frontmatter included, is kept byte for byte.
    return `${raw.slice(0, raw.length - split.body.length)}${updated.replace(/\n/g, eol)}`;
}
