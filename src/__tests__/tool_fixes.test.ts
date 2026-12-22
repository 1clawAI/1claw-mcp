import { afterEach, describe, expect, it, vi } from "vitest";
import { attachEntitlements, refreshEntitlementsIfStale, resolveEntitlements } from "../core/session.js";
import { rotateAndStoreTool } from "../tools/secret_versions.js";

const ctx = { log: { info: () => {} } };

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("rotate_and_store", () => {
    const stub = () => {
        const putSecret = vi.fn(async () => ({ version: 2 }));
        const client = {
            listSecrets: vi.fn(async () => ({ secrets: [{ path: "db/pw", type: "password" }] })),
            putSecret,
        };
        return { client, putSecret, tool: rotateAndStoreTool(client as never) };
    };

    it("keeps the secret's type when none is given", async () => {
        const { tool, putSecret } = stub();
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

