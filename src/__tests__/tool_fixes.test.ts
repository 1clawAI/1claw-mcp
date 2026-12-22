import { afterEach, describe, expect, it, vi } from "vitest";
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

