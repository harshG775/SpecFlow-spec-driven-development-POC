import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export async function tempDir(files: Record<string, string> = {}): Promise<string> {
    const root = await mkdtemp(path.join(os.tmpdir(), "specflow-"));
    for (const [name, content] of Object.entries(files)) {
        const file = path.join(root, name);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, content, "utf8");
    }
    return root;
}

export const md = (frontmatter: string[], body = ""): string => ["---", ...frontmatter, "---", body].join("\n");

export const requirementMd = (id: string, title = id): string =>
    md([`id: ${id}`, "type: requirement", `title: ${title}`, "status: draft"]);
