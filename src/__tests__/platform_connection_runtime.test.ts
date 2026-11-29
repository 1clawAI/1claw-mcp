import { describe, it, expect } from "vitest";
import {
    platformCreateConnectionRuntimeTool,
    platformUpdateConnectionRuntimeTool,
    platformManageConnectionRuntimeTool,
    platformGetConnectionRuntimeLogsTool,
} from "../tools/platform_expansion.js";
import type { OneClawClient } from "../client.js";

const CONN = "11111111-1111-4111-8111-111111111111";
const RT = "22222222-2222-4222-8222-222222222222";

/**
 * A connection runtime's lifecycle over plt_ auth: create, update, start /
 * stop / restart, logs. The tools must send keep_warm and persistent_volume
 * through, keep the connection and runtime ids out of the PATCH body, and
 * not offer the fields the app may not change (image, source repo, shell).
 */
describe("platform connection runtime tools", () => {
    it("create sends keep_warm and persistent_volume in the body", async () => {
        let seen: [string, Record<string, unknown>] | undefined;
        const client = {
            platformCreateConnectionRuntime: async (c: string, body: Record<string, unknown>) => {
                seen = [c, body];
                return { id: RT };
            },
        } as unknown as OneClawClient;
        await platformCreateConnectionRuntimeTool(client).execute({
            connection_id: CONN,
            name: "bot",
            preset: "medium",
            keep_warm: true,
            persistent_volume: true,
        });
        expect(seen).toEqual([CONN, { name: "bot", preset: "medium", keep_warm: true, persistent_volume: true }]);
    });

    it("update PATCHes only the given fields, without the ids", async () => {
        let seen: unknown[] = [];
        const client = {
            platformUpdateConnectionRuntime: async (...a: unknown[]) => {
                seen = a;
                return { id: RT, keep_warm: true };
            },
        } as unknown as OneClawClient;
        await platformUpdateConnectionRuntimeTool(client).execute({
            connection_id: CONN,
            runtime_id: RT,
            keep_warm: true,
        });
        expect(seen).toEqual([CONN, RT, { keep_warm: true }]);
    });

    it("update does not offer image, source repo or shell settings", () => {
        const shape = Object.keys(platformUpdateConnectionRuntimeTool({} as OneClawClient).parameters.shape);
        for (const f of ["image", "template", "preset", "source_repo", "shell_enabled"]) {
            expect(shape).not.toContain(f);
        }
        expect(shape).toEqual(expect.arrayContaining(["keep_warm", "persistent_volume", "startup_command"]));
    });

    it("startup_command is capped at 8192", () => {
        const t = platformUpdateConnectionRuntimeTool({} as OneClawClient);
        const base = { connection_id: CONN, runtime_id: RT };
        expect(t.parameters.safeParse({ ...base, startup_command: "x".repeat(8192) }).success).toBe(true);
        expect(t.parameters.safeParse({ ...base, startup_command: "x".repeat(8193) }).success).toBe(false);
    });

    it("manage passes the action; logs default to 50 lines", async () => {
        const calls: string[] = [];
        const client = {
            platformManageConnectionRuntime: async (c: string, r: string, a: string) => {
                calls.push(`${a}:${c}:${r}`);
                return { status: "starting" };
            },
            platformGetConnectionRuntimeLogs: async (c: string, r: string, tail: number) => {
                calls.push(`logs:${c}:${r}:${tail}`);
                return { entries: [{ message: "hello", level: "info" }] };
            },
        } as unknown as OneClawClient;
        for (const action of ["start", "stop", "restart"] as const) {
            await platformManageConnectionRuntimeTool(client).execute({ connection_id: CONN, runtime_id: RT, action });
        }
        const out = await platformGetConnectionRuntimeLogsTool(client).execute({ connection_id: CONN, runtime_id: RT });
        expect(calls).toEqual([
            `start:${CONN}:${RT}`,
            `stop:${CONN}:${RT}`,
            `restart:${CONN}:${RT}`,
            `logs:${CONN}:${RT}:50`,
        ]);
        expect(out).toContain("INFO hello");
    });

    it("manage refuses rollback (no platform route for it)", () => {
        const r = platformManageConnectionRuntimeTool({} as OneClawClient).parameters.safeParse({
            connection_id: CONN,
            runtime_id: RT,
            action: "rollback",
        });
        expect(r.success).toBe(false);
    });
});
