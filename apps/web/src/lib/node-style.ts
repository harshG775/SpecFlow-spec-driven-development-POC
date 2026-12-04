import type { NodeType, Relation } from "@specflow/core/client";

interface TypeStyle {
    label: string;
    /** Full class names, so Tailwind can see them. Colours come from the --chart-* tokens. */
    bar: string;
    dot: string;
}

/** Six node types share five chart tokens: plans and constraints both use chart-5. */
export const TYPE_STYLES: Record<NodeType, TypeStyle> = {
    requirement: { label: "Requirement", bar: "bg-chart-1", dot: "bg-chart-1" },
    criterion: { label: "Criterion", bar: "bg-chart-2", dot: "bg-chart-2" },
    test: { label: "Test", bar: "bg-chart-3", dot: "bg-chart-3" },
    task: { label: "Task", bar: "bg-chart-4", dot: "bg-chart-4" },
    plan: { label: "Plan", bar: "bg-chart-5", dot: "bg-chart-5" },
    constraint: { label: "Constraint", bar: "bg-chart-5", dot: "bg-chart-5" },
};

export const RELATION_LABELS: Record<Relation, string> = {
    criterion_of: "criterion of",
    applies_to: "applies to",
    covers: "covers",
    implements: "implements",
    satisfies: "satisfies",
    depends_on: "depends on",
    constrained_by: "constrained by",
    verifies: "verifies",
    wikilink: "wikilink",
};

export type StatusTone = "good" | "bad" | "active" | "neutral";

const TONES: Record<string, StatusTone> = {
    passing: "good",
    done: "good",
    verified: "good",
    implemented: "good",
    failing: "bad",
    failed: "bad",
    running: "active",
};

export const statusTone = (status: string): StatusTone => TONES[status] ?? "neutral";
