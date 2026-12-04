import { apiErrorSchema, nodeDetailSchema, type Issue, type NodeDetail } from "@specflow/core/client";

/** A non-2xx answer from the SpecFlow server. */
export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
        readonly issues: Issue[] = [],
    ) {
        super(message);
        this.name = "ApiError";
    }
}

export const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

async function send(path: string, init?: RequestInit): Promise<unknown> {
    const response = await fetch(path, init);
    const body: unknown = await response.json().catch(() => null);
    if (response.ok) return body;
    const failure = apiErrorSchema.safeParse(body);
    throw new ApiError(
        failure.success ? failure.data.error : `Request failed with status ${response.status}`,
        response.status,
        failure.success ? failure.data.issues : [],
    );
}

const nodeUrl = (id: string) => `/api/nodes/${encodeURIComponent(id)}`;

export async function fetchNode(id: string): Promise<NodeDetail> {
    return nodeDetailSchema.parse(await send(nodeUrl(id)));
}

/** `baseRaw` is the text the editor started from; the server refuses the write if the file moved on. */
export async function saveNode(id: string, raw: string, baseRaw: string): Promise<NodeDetail> {
    const body = await send(nodeUrl(id), {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ raw, baseRaw }),
    });
    return nodeDetailSchema.parse(body);
}

/**
 * Starts a run and resolves when it ends. A run can outlast the request, so the UI follows
 * progress and the outcome on the event stream and uses this only to learn that a run was refused.
 */
export async function runTask(id: string): Promise<void> {
    await send(`/api/tasks/${encodeURIComponent(id)}/run`, { method: "POST" });
}
