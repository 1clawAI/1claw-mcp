import { z } from "zod";
import { UserError } from "fastmcp";
import type { OneClawClient } from "../client.js";
import { OneClawApiError } from "../client/core.js";

/**
 * Reads the syntax `1claw env push` accepts, since it stores the `.env` file as it is: `export`,
 * quotes, comments, escapes in double quotes and quoted values over several lines.
 * A quote that never closes is part of the value.
 */
function parseEnv(content: string): Record<string, string> {
    const env: Record<string, string> = {};
    const lines = content.replace(/\r\n?/g, "\n").split("\n");
    // Quote characters with no closing one in the rest of the file, so it is searched only once.
    const unclosed = new Set<string>();

    for (let i = 0; i < lines.length; i++) {
        const entry = /^\s*(?:export\s+)?([A-Za-z_][\w.-]*)\s*=\s*(.*)$/.exec(lines[i]);
        if (!entry) continue;
        const [, key, rest] = entry;
        env[key] = rest.replace(/\s#.*$/, "").trim();

        const quote = rest[0];
        if (!/^["'`]/.test(rest) || unclosed.has(quote)) continue;
        const body: string[] = [];
        let text = rest.slice(1);
        let end = i;
        while (closingQuote(text, quote) < 0 && end + 1 < lines.length) {
            body.push(text);
            text = lines[++end];
        }
        const close = closingQuote(text, quote);
        if (close < 0) {
            unclosed.add(quote);
            continue;
        }
        const value = [...body, text.slice(0, close)].join("\n");
        env[key] = quote === '"' ? value.replace(/\\([nrt"\\])/g, (_, c: string) => ESCAPES[c] ?? c) : value;
        i = end;
    }
    return env;
}

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t" };

/** Index of the first quote with nothing but a comment after it, or -1. */
function closingQuote(line: string, quote: string): number {
    const text = quote === '"' ? line.replace(/\\./g, "xx") : line;
    return text.search(new RegExp(`${quote}\\s*(?:#.*)?$`));
}

export const getEnvBundleTool = (client: OneClawClient) => ({
    name: "get_env_bundle",
    description:
        "Fetch a secret of type env_bundle, parse its KEY=VALUE lines, and return a structured JSON object. Useful for injecting environment variables into subprocesses.",
    parameters: z.object({
        path: z.string().min(1).describe("Path to an env_bundle secret"),
    }),
    execute: async (
        args: { path: string },
        context: { log: { info: (msg: string) => void } },
    ) => {
        try {
            const secret = await client.getSecret(args.path);
            context.log.info(`env_bundle accessed: ${args.path}`);

            if (secret.type !== "env_bundle") {
                throw new UserError(
                    `Secret at '${args.path}' is type '${secret.type}', not 'env_bundle'.`,
                );
            }

            return JSON.stringify(parseEnv(secret.value), null, 2);
        } catch (err) {
            if (err instanceof OneClawApiError) {
                if (err.status === 410) {
                    throw new UserError(
                        `Secret at path '${args.path}' is expired or has exceeded its maximum access count.`,
                    );
                }
                if (err.status === 404) {
                    throw new UserError(
                        `No secret found at path '${args.path}'.`,
                    );
                }
            }
            throw err;
        }
    },
});

export const resolveEnvTool = (client: OneClawClient) => ({
    name: "resolve_env",
    description:
        "Resolve environment variables for a vault, returning the final KEY=VALUE set with precedence applied (shared < vault < branch override). If environment is omitted, the agent's tagged environment is used automatically.",
    parameters: z.object({
        environment: z
            .string()
            .optional()
            .describe(
                "Target environment (production, preview, development, or custom). Omit to use the agent's tagged environment.",
            ),
        git_branch: z
            .string()
            .optional()
            .describe("Optional git branch for preview overrides"),
    }),
    execute: async (
        args: { environment?: string; git_branch?: string },
        context: { log: { info: (msg: string) => void } },
    ) => {
        const result = await client.resolveEnvVars(args.environment, args.git_branch);
        const envLabel = args.environment ?? "(agent default)";
        context.log.info(
            `Resolved env vars for ${envLabel}${args.git_branch ? ` (branch: ${args.git_branch})` : ""}: ${Object.keys(result.vars ?? {}).length} variables`,
        );
        return JSON.stringify(result, null, 2);
    },
});
