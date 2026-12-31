import { afterEach, describe, expect, it, vi } from "vitest";
import { OneClawClient } from "../client/index.js";
import { attachEntitlements, refreshEntitlementsIfStale, resolveEntitlements } from "../core/session.js";
import { getEnvBundleTool } from "../tools/env.js";
import { rotateAndStoreTool } from "../tools/secret_versions.js";
import { searchDirectoryTool } from "../tools/search_directory.js";
import { approvePendingApprovalTool } from "../tools/pending_approvals.js";
import { installToolsets } from "../toolsets.js";
import { TOOLSET_MODULES } from "../toolsets/index.js";

const ctx = { log: { info: () => {} } };

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("rotate_and_store", () => {
    const stub = () => {
        const putSecret = vi.fn(async () => ({ version: 2 }));
        const client = {
            listSecrets: vi.fn(async () => ({ secrets: [{ path: "db/pw", type: "password", version: 1 }] })),
            putSecret,
        };
        return { client, putSecret, tool: rotateAndStoreTool(client as never) };
    };

    it("keeps the secret's type when none is given", async () => {
        const { tool, putSecret } = stub();
        await tool.execute({ path: "db/pw", value: "new" }, ctx);
        expect(putSecret).toHaveBeenCalledWith("db/pw", { value: "new", type: "password" });
    });

    it("takes the type from the newest version", async () => {
        const { tool, client, putSecret } = stub();
        client.listSecrets.mockResolvedValue({
            secrets: [
                { path: "db/pw", type: "generic", version: 1 },
                { path: "db/pw", type: "password", version: 2 },
            ],
        });
        await tool.execute({ path: "db/pw", value: "new" }, ctx);
        expect(putSecret).toHaveBeenCalledWith("db/pw", { value: "new", type: "password" });
    });

    it("uses a given type without listing", async () => {
        const { tool, client, putSecret } = stub();
        await tool.execute({ path: "db/pw", value: "new", type: "generic" }, ctx);
        expect(putSecret).toHaveBeenCalledWith("db/pw", { value: "new", type: "generic" });
        expect(client.listSecrets).not.toHaveBeenCalled();
    });

    it("writes nothing when the current type cannot be found", async () => {
        const { tool, putSecret } = stub();
        await expect(tool.execute({ path: "nope", value: "new" }, ctx)).rejects.toThrow(/type/);
        expect(putSecret).not.toHaveBeenCalled();
    });
});

installToolsets(TOOLSET_MODULES);

/** A vault whose key exchange reports `cards` until told otherwise. */
function vault() {
    const state = { cards: true, down: false, exchanges: 0 };
    const jwt = `x.${Buffer.from(JSON.stringify({ sub: "agent:a1" })).toString("base64url")}.x`;
    vi.stubGlobal("fetch", async () => {
        state.exchanges++;
        if (state.down) return new Response("{}", { status: 503 });
        return Response.json({ access_token: jwt, expires_in: 3600, entitlements: { cards: state.cards } });
    });
    return state;
}

async function admit() {
    const client = new OneClawClient({ baseUrl: "http://vault.test", apiKey: "ocv_test" });
    const session = attachEntitlements({ agentApiKey: "ocv_test" }, await resolveEntitlements(client));
    return { client, session };
}

describe("a forced entitlement refresh", () => {
    it("exchanges the key again, at most once a minute", async () => {
        vi.useFakeTimers();
        const state = vault();
        const { client, session } = await admit();
        state.cards = false;

        vi.advanceTimersByTime(61_000);
        expect(await refreshEntitlementsIfStale(session, client, { force: true })).toBe(true);
        expect(session.entitlements.cards).toBe(false);
        await refreshEntitlementsIfStale(session, client, { force: true });
        expect(state.exchanges).toBe(2);
    });

    it("keeps the current token when the exchange fails", async () => {
        vi.useFakeTimers();
        const state = vault();
        const { client, session } = await admit();
        state.down = true;

        vi.advanceTimersByTime(61_000);
        expect(await refreshEntitlementsIfStale(session, client, { force: true })).toBe(false);
        expect(session.entitlements).toMatchObject({ lookup: "full", cards: true });
        expect(await client.tokenClaims()).toEqual({ sub: "agent:a1" });
        expect(state.exchanges).toBe(2);
    });
});

describe("a refresh whose profile GET fails", () => {
    it("does not replace a full snapshot with a jwt_only one", async () => {
        const client = {
            tokenClaims: async () => ({ sub: "agent:a1" }),
            tokenEntitlements: async () => undefined,
            refreshAgentToken: async () => {},
        };
        const full = await resolveEntitlements(client as never, {
            fetchProfile: async () => ({ id: "a1", cards_enabled: true }),
        });
        const session = attachEntitlements({ agentApiKey: "k" }, full);
        const changed = await refreshEntitlementsIfStale(session, client as never, {
            force: true,
            fetchProfile: async () => {
                throw new Error("503");
            },
        });
        expect(changed).toBe(false);
        expect(session.entitlements).toMatchObject({ lookup: "full", cards: true });
    });
});

describe("search_agent_directory", () => {
    it("asks for the page it was given, with the parameter the API takes", async () => {
        let url = new URL("http://unset");
        vi.stubGlobal("fetch", async (u: string) => {
            url = new URL(u);
            return Response.json({ agents: [], total: 25, page: 3 });
        });
        const tool = searchDirectoryTool({ baseUrl: "http://vault.test" } as never);
        const args = tool.parameters.parse({ page: 3 });
        await tool.execute(args, ctx);
        expect(Object.fromEntries(url.searchParams)).toEqual({ page: "3", per_page: "10" });
    });
});

describe("approve_pending_approval", () => {
    it("spells both decisions", async () => {
        const tool = approvePendingApprovalTool({ approvePendingApproval: async () => {} } as never);
        for (const [decision, past] of [["approve", "approved"], ["reject", "rejected"]] as const) {
            expect(await tool.execute({ id: "i", decision, payload_hash: "h" }, ctx)).toBe(`Pending approval i ${past}.`);
        }
    });
});

describe("get_env_bundle", () => {
    const read = async (value: string) => {
        const client = { getSecret: async () => ({ type: "env_bundle", value }) };
        return JSON.parse(await getEnvBundleTool(client as never).execute({ path: "config/env" }, ctx));
    };

    it("reads a bundle pushed by the CLI", async () => {
        const lines = [
            "# comment",
            'DB_URL="postgres://h/db?a=b"',
            "export API_KEY=abc",
            "NAME = bob # the builder",
            "COLOR=a#b",
            "GREETING='it's here'",
            'ESCAPED="a\\"b\\nc" # note',
            'PEM="-----BEGIN KEY-----',
            "AB=",
            '-----END KEY-----"',
            "EMPTY=",
        ];
        expect(await read(lines.join("\r\n"))).toEqual({
            DB_URL: "postgres://h/db?a=b",
            API_KEY: "abc",
            NAME: "bob",
            COLOR: "a#b",
            GREETING: "it's here",
            ESCAPED: 'a"b\nc',
            PEM: "-----BEGIN KEY-----\nAB=\n-----END KEY-----",
            EMPTY: "",
        });
    });

    it("keeps a quote that never closes, and the variables after it", async () => {
        expect(await read("MSG='tis\nPLAIN=ok")).toEqual({ MSG: "'tis", PLAIN: "ok" });
    });
});
