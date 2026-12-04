import type { MiddlewareHandler } from "hono";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLocal(url: string): boolean {
    try {
        return LOCAL_HOSTS.has(new URL(url).hostname);
    } catch {
        return false;
    }
}

/**
 * This API runs commands on the machine, so web pages from elsewhere must not reach it:
 * the Host check stops DNS rebinding, the Origin check stops cross-site POSTs.
 */
export const localOnly: MiddlewareHandler = async (c, next) => {
    const origin = c.req.header("origin");
    if (!isLocal(c.req.url) || (origin !== undefined && !isLocal(origin))) {
        return c.json({ error: "SpecFlow only accepts requests from this machine" }, 403);
    }
    await next();
};
