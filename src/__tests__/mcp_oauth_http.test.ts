/**
 * MCP OAuth on the hosted server (migration 352 in the vault): a rejected
 * credential answers 401 with the RFC 9728 pointer so OAuth clients can start
 * the flow, a vault outage does not, the metadata names the public issuer,
 * and a token narrowed to one vault needs no X-Vault-ID.
 *
 * Harness copied from http_rate_limit.test.ts (MCPRATE-P2):: rate limits must cover POST /mcp. They used to be Hono
 * middleware that fastmcp only consulted for requests mcp-proxy had declined,
 * so every MCP call bypassed them. Boots the real server (index.ts) over HTTP
 * streaming against a fake vault and drives raw POSTs at /mcp.
 *
 * Two buckets: failed authentications per client IP (default 60/min), and
 * successful ones per credential (ONECLAW_MCP_RATE_LIMIT_PER_MIN_AUTHED, set
 * low here). Hosted connectors share egress IPs, so valid traffic must not be
 * charged to the IP.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createServer } from "node:net";

const VAULT = "https://vault.test";
const AUTHED_LIMIT = 70;
/** mcp-proxy's reply once authentication passed: 400 for the missing session id. */
const PASSED_AUTH = 400;

const agents: Record<string, string> = {
    ocv_rate_a: "0a0a0a0a-0000-4000-8000-00000000000a",
    ocv_rate_b: "0b0b0b0b-0000-4000-8000-00000000000b",
};
let exchanges = 0;

function json(status: number, body: unknown): Response {
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function jwt(payload: Record<string, unknown>): string {
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    return `${b64({ alg: "EdDSA", typ: "JWT" })}.${b64(payload)}.sig`;
}

async function fakeVault(url: URL, init?: RequestInit): Promise<Response> {
    const method = (init?.method ?? "GET").toUpperCase();
    if (method === "POST" && url.pathname === "/v1/auth/agent-token") {
        exchanges++;
        const { api_key } = JSON.parse(String(init?.body ?? "{}")) as { api_key?: string };
        if (api_key === "ocv_vault_down") return json(503, { detail: "unavailable" });
        if (api_key === "ocv_vault_busy") return json(429, { detail: "slow down" });
        if (api_key === "ocv_vault_unreachable") throw new TypeError("fetch failed");
        const id = agents[api_key ?? ""];
        if (!id) return json(401, { detail: "bad key" });
        return json(200, {
            access_token: jwt({ sub: `agent:${id}`, org: "org-1", exp: Math.floor(Date.now() / 1000) + 3600 }),
            token_type: "Bearer",
            expires_in: 3600,
            agent_id: id,
            vault_ids: ["vault-1"],
        });
    }
    if (method === "GET" && url.pathname === "/v1/vaults/vault-oauth") {
        const auth = new Headers(init?.headers).get("authorization") ?? "";
        return auth.includes(".") ? json(200, { id: "vault-oauth", name: "oauth" }) : json(401, { detail: "no" });
    }
    if (method === "GET" && url.pathname === "/v1/vaults/vault-1") return json(200, { id: "vault-1", name: "default" });
    if (method === "GET" && url.pathname.startsWith("/v1/agents/")) {
        return json(200, { id: url.pathname.slice("/v1/agents/".length), name: "t", is_active: true });
    }
    return json(404, { detail: "no fake route" });
}

let port: number;
let stop: (() => Promise<void>) | undefined;
const realFetch = globalThis.fetch;

async function freePort(): Promise<number> {
    return new Promise((resolve) => {
        const srv = createServer();
        srv.listen(0, "127.0.0.1", () => {
            const p = (srv.address() as { port: number }).port;
            srv.close(() => resolve(p));
        });
    });
}

/**
 * One POST /mcp. A tools/list with no session id: authentication runs first,
 * then mcp-proxy refuses it for the missing session, which keeps the test from
 * opening a session per request. 401 = auth failed, 400 = auth passed.
 */
async function postMcp(ip: string, credential?: string): Promise<Response> {
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        // Cloud Run appends the real client as the rightmost entry; the
        // spoofed left entry must not decide the bucket.
        "X-Forwarded-For": `203.0.113.250, ${ip}`,
    };
    if (credential) headers.Authorization = `Bearer ${credential}`;
    const res = await realFetch(`http://127.0.0.1:${port}/mcp`, {
        method: "POST",
        headers,
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    await res.clone().text();
    return res;
}

beforeAll(async () => {
    port = await freePort();
    process.env.MCP_TRANSPORT = "httpStream";
    process.env.PORT = String(port);
    process.env.ONECLAW_MCP_HOST = "127.0.0.1";
    process.env.ONECLAW_BASE_URL = VAULT;
    process.env.ONECLAW_MCP_RATE_LIMIT_PER_MIN_AUTHED = String(AUTHED_LIMIT);
    delete process.env.ONECLAW_MCP_RATE_LIMIT_PER_MIN;
    delete process.env.ONECLAW_AGENT_API_KEY;
    delete process.env.ONECLAW_AGENT_TOKEN;
    delete process.env.ONECLAW_LOCAL_ONLY;
    delete process.env.ONECLAW_LOCAL_VAULT;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
        if (url.origin === VAULT) return fakeVault(url, init);
        return realFetch(input, init);
    }) as typeof fetch;

    const mod = await import("../index.js");
    const { server } = await mod.running;
    stop = () => server.stop();
}, 30_000);

afterAll(async () => {
    globalThis.fetch = realFetch;
    await stop?.();
    delete process.env.ONECLAW_MCP_RATE_LIMIT_PER_MIN_AUTHED;
});

describe("MCP OAuth", () => {
    it("a missing credential gets a 401 that points at the metadata", async () => {
        const res = await postMcp("198.51.100.101");
        expect(res.status).toBe(401);
        const www = res.headers.get("www-authenticate") ?? "";
        expect(www).toMatch(/^Bearer /);
        expect(www).toContain('resource_metadata="https://mcp.1claw.co/.well-known/oauth-protected-resource"');
    });

    it("a wrong API key does too", async () => {
        const res = await postMcp("198.51.100.102", "ocv_wrong");
        expect(res.status).toBe(401);
        expect(res.headers.get("www-authenticate")).toContain("resource_metadata=");
    });

    it("a vault outage does not send the client to sign in", async () => {
        const res = await postMcp("198.51.100.103", "ocv_vault_down");
        expect(res.status).toBe(401);
        expect(res.headers.get("www-authenticate")).toBeNull();
    });

    it("the metadata names the public issuer, at both paths", async () => {
        for (const path of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"]) {
            const res = await realFetch(`http://127.0.0.1:${port}${path}`, {
                headers: { "X-Forwarded-For": "198.51.100.104" },
            });
            expect(res.status).toBe(200);
            const body = (await res.json()) as { authorization_servers: string[]; scopes_supported: string[]; resource: string };
            // Never the vault's internal address (ONECLAW_BASE_URL is the fake vault here).
            expect(body.authorization_servers).toEqual(["https://api.1claw.co"]);
            expect(body.scopes_supported).toEqual(["mcp"]);
            expect(body.resource).toBe("https://mcp.1claw.co/mcp");
        }
    });

    it("an agent token narrowed to one vault is admitted without X-Vault-ID", async () => {
        const token = jwt({
            sub: "agent:0c0c0c0c-0000-4000-8000-00000000000c",
            org: "org-1",
            vault_ids: ["vault-oauth"],
            exp: Math.floor(Date.now() / 1000) + 900,
        });
        expect((await postMcp("198.51.100.105", token)).status).toBe(PASSED_AUTH);
    });

    it("a token that can reach several vaults still needs X-Vault-ID", async () => {
        const token = jwt({
            sub: "agent:0c0c0c0c-0000-4000-8000-00000000000c",
            org: "org-1",
            vault_ids: ["vault-oauth", "vault-1"],
            exp: Math.floor(Date.now() / 1000) + 900,
        });
        expect((await postMcp("198.51.100.106", token)).status).toBe(401);
    });

    it("a user token is still refused", async () => {
        const token = jwt({ sub: "11111111-0000-4000-8000-000000000001", org: "org-1", vault_ids: ["vault-oauth"] });
        expect((await postMcp("198.51.100.107", token)).status).toBe(401);
    });
});
