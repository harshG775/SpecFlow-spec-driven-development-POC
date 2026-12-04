export interface SplitMarkdown {
    /** UTF-8 byte order mark, if the file had one. */
    bom: string;
    /** YAML between the delimiters. */
    yaml: string;
    body: string;
}

const FRONTMATTER = /^---[ \t]*\r?\n([\s\S]*?\r?\n)??---[ \t]*(?:\r?\n|$)/;

export function stripBom(raw: string): string {
    return raw.startsWith("\uFEFF") ? raw.slice(1) : raw;
}

/** Returns null when the text has no well-delimited frontmatter block. */
export function splitMarkdown(raw: string): SplitMarkdown | null {
    const text = stripBom(raw);
    const match = FRONTMATTER.exec(text);
    if (!match) return null;
    return {
        bom: raw.slice(0, raw.length - text.length),
        yaml: match[1] ?? "",
        body: text.slice(match[0].length),
    };
}
