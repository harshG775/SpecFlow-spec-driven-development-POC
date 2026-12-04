import type { Graph, Issue, NodeDetail } from "@specflow/core/client";
import { useEffect, useState } from "react";
import { ApiError, errorMessage, fetchNode, saveNode } from "@/lib/api";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";

/** Browsers hand back textarea text with LF endings even when the file uses CRLF. */
const normalise = (text: string) => text.replace(/\r\n/g, "\n");

interface Draft {
    text: string;
    /** The file content the draft started from. */
    base: string;
}

interface SaveFailure {
    message: string;
    issues: Issue[];
}

interface NodeEditorProps {
    id: string;
    /** Changes whenever the vault does, which is when the file may have changed on disk. */
    graph: Graph;
}

/** Raw markdown editor for one file. Mount it with `key={id}` so each node starts clean. */
export function NodeEditor({ id, graph }: NodeEditorProps) {
    const [detail, setDetail] = useState<NodeDetail | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<SaveFailure | null>(null);

    useEffect(() => {
        let current = true;
        fetchNode(id).then(
            (loaded) => {
                if (!current) return;
                setDetail(loaded);
                setLoadError(null);
            },
            (error: unknown) => {
                if (current) setLoadError(errorMessage(error));
            },
        );
        return () => {
            current = false;
        };
    }, [id, graph]);

    if (loadError && !detail) return <p className="p-4 text-sm text-destructive">{loadError}</p>;
    if (!detail) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;

    const text = draft?.text ?? detail.raw;
    const dirty = draft !== null && normalise(draft.text) !== normalise(detail.raw);
    const changedOnDisk = draft !== null && normalise(draft.base) !== normalise(detail.raw);

    const discard = () => {
        setDraft(null);
        setFailure(null);
    };

    const save = async () => {
        if (!draft) return;
        setSaving(true);
        setFailure(null);
        try {
            setDetail(await saveNode(id, draft.text, draft.base));
            setDraft(null);
        } catch (error) {
            setFailure({
                message: errorMessage(error),
                issues: error instanceof ApiError ? error.issues : [],
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs text-muted-foreground">{detail.path}</span>
                {dirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
            </div>
            <Textarea
                value={text}
                onChange={(event) => setDraft({ text: event.target.value, base: draft?.base ?? detail.raw })}
                spellCheck={false}
                aria-label={`Markdown source of ${id}`}
                className="min-h-48 flex-1 resize-none font-mono text-xs"
            />
            {changedOnDisk && (
                <p role="alert" className="text-xs text-destructive">
                    This file changed on disk while you were editing. Discard your edits to load the new version.
                </p>
            )}
            {failure && (
                <div role="alert" className="space-y-1 text-xs text-destructive">
                    <p>{failure.message}</p>
                    {failure.issues.map((issue) => (
                        <p key={issue.message}>{issue.message}</p>
                    ))}
                </div>
            )}
            <div className="flex gap-2">
                <Button size="sm" onClick={() => void save()} disabled={!dirty || changedOnDisk || saving}>
                    {saving ? "Saving…" : "Save"}
                </Button>
                <Button size="sm" variant="outline" onClick={discard} disabled={!draft || saving}>
                    Discard
                </Button>
            </div>
        </div>
    );
}
