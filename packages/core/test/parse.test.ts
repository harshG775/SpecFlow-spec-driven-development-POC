import { describe, expect, it } from "vite-plus/test";
import { wikilinks } from "../src/links";
import { parseSpecFile } from "../src/parse";
import { build, md, requirement } from "./helpers";

describe("parseSpecFile", () => {
    it("ignores markdown without frontmatter", () => {
        expect(parseSpecFile({ path: "README.md", raw: "# Notes\n" })).toBeNull();
    });

    it("reports malformed YAML every time instead of throwing", () => {
        const file = md("bad.md", ["id: R-1", "title: [unclosed"]);
        for (let i = 0; i < 2; i += 1) {
            expect(parseSpecFile(file)?.issues[0]).toMatchObject({ code: "parse_error", nodeId: null });
        }
    });

    it("reports an unterminated block", () => {
        const parsed = parseSpecFile({ path: "a.md", raw: "---\nid: R-1\n" });
        expect(parsed?.issues[0]?.code).toBe("parse_error");
    });

    it("never evaluates javascript frontmatter", () => {
        const raw = '---js\n{ id: (() => { throw new Error("evaluated") })() }\n---\n';
        expect(parseSpecFile({ path: "a.md", raw })?.issues[0]?.message).toContain("delimited");
    });

    it("accepts CRLF line endings and a byte order mark", () => {
        const raw = `\uFEFF${requirement("R-1").raw.replaceAll("\n", "\r\n")}`;
        expect(parseSpecFile({ path: "a.md", raw })?.spec?.id).toBe("R-1");
    });

    it("accepts an unquoted timestamp in lastRun", () => {
        const file = md("t.md", [
            "id: T-1",
            "type: task",
            "title: t",
            "status: done",
            "lastRun:",
            "  timestamp: 2026-12-04T10:00:00.000Z",
            "  agentExitCode: 0",
            "  testExitCode: 0",
            "  summary: ok",
        ]);
        const spec = parseSpecFile(file)?.spec;
        expect(spec?.type === "task" && spec.lastRun?.timestamp).toBe("2026-12-04T10:00:00.000Z");
    });
});

describe("wikilinks", () => {
    it("extracts ids, labels and headings but skips code", () => {
        const body = "See [[R-1]], [[R-2|two]], [[R-3#why]] and `[[R-4]]`\n```\n[[R-5]]\n```\n[[R-1]]";
        expect(wikilinks(body)).toEqual(["R-1", "R-2", "R-3"]);
    });

    it("become soft edges, and unresolved ones are ignored", () => {
        const vault = build([requirement("R-1", "draft", "[[R-2]] [[R-404]] [[R-1]]"), requirement("R-2")]);
        expect(vault.graph.edges).toEqual([
            { id: "R-1|wikilink|R-2", source: "R-1", target: "R-2", relation: "wikilink" },
        ]);
        expect(vault.graph.issues.every((i) => i.severity === "warning")).toBe(true);
    });
});
