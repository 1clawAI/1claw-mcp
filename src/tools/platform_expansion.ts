import { z } from "zod";
import { UserError } from "fastmcp";
import type { OneClawClient } from "../client.js";
import { OneClawApiError } from "../client/core.js";

export function platformSiweChallengeTool(client: OneClawClient) {
  return {
    name: "platform_siwe_challenge" as const,
    description:
      "Issue a SIWE nonce for wallet-native platform user provisioning (plt_ auth required).",
    parameters: z.object({
      domain: z.string().optional().describe("Optional SIWE domain override"),
    }),
    execute: async (args: { domain?: string }) => {
      try {
        const result = await client.platformSiweChallenge(args);
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) {
          throw new UserError(err.detail);
        }
        throw err;
      }
    },
  };
}

export function platformGetConnectionTool(client: OneClawClient) {
  return {
    name: "platform_get_connection" as const,
    description:
      "Get platform connection details including claim status and entitlement_status.",
    parameters: z.object({
      connection_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformGetConnection(args.connection_id);
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) {
          throw new UserError(err.detail);
        }
        throw err;
      }
    },
  };
}

export function platformConnectionUsageTool(client: OneClawClient) {
  return {
    name: "platform_connection_usage" as const,
    description:
      "Get per-connection LLM inference spend for the current UTC month.",
    parameters: z.object({
      connection_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformGetConnectionUsage(args.connection_id);
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) {
          throw new UserError(err.detail);
        }
        throw err;
      }
    },
  };
}

export function platformListEntitlementsTool(client: OneClawClient) {
  return {
    name: "platform_list_entitlements" as const,
    description: "List on-chain entitlement watch evaluations for a connection.",
    parameters: z.object({
      connection_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformListEntitlements(args.connection_id);
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) {
          throw new UserError(err.detail);
        }
        throw err;
      }
    },
  };
}

export function platformPreviewTemplateTool(client: OneClawClient) {
  return {
    name: "platform_preview_template" as const,
    description:
      "Preview resolved template spec with {{params.*}} and {{subject.*}} substitution.",
    parameters: z.object({
      app_id: z.string().uuid(),
      template_id: z.string().uuid(),
      parameters: z.record(z.string(), z.unknown()).optional(),
      subject: z
        .object({
          user_id: z.string().optional(),
          external_subject: z.string().optional(),
          wallet_address: z.string().optional(),
          email: z.string().optional(),
        })
        .optional(),
    }),
    execute: async (args: {
      app_id: string;
      template_id: string;
      parameters?: Record<string, unknown>;
      subject?: Record<string, unknown>;
    }) => {
      try {
        const result = await client.platformPreviewTemplate(
          args.app_id,
          args.template_id,
          { parameters: args.parameters, subject: args.subject },
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) {
          throw new UserError(err.detail);
        }
        throw err;
      }
    },
  };
}

export function platformTransferOwnershipTool(client: OneClawClient) {
  return {
    name: "platform_transfer_ownership" as const,
    description:
      "Transfer a platform app to another organization (human JWT + X-Auth-Confirm step-up).",
    parameters: z.object({
      app_id: z.string().uuid(),
      target_org_id: z.string().uuid(),
      confirm_token: z.string().optional(),
    }),
    execute: async (args: {
      app_id: string;
      target_org_id: string;
      confirm_token?: string;
    }) => {
      try {
        const result = await client.platformTransferOwnership(
          args.app_id,
          { target_org_id: args.target_org_id },
          args.confirm_token,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformDeleteAppTool(client: OneClawClient) {
  return {
    name: "platform_delete_app" as const,
    description:
      "Soft-delete a platform app and release its slug (returns deleted_at + slug).",
    parameters: z.object({ app_id: z.string().uuid() }),
    execute: async (args: { app_id: string }) => {
      try {
        const result = await client.platformDeleteApp(args.app_id);
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetSpendPolicyTool(client: OneClawClient) {
  return {
    name: "platform_get_spend_policy" as const,
    description: "Get a platform app spend policy by ID.",
    parameters: z.object({
      app_id: z.string().uuid(),
      policy_id: z.string().uuid(),
    }),
    execute: async (args: { app_id: string; policy_id: string }) => {
      try {
        const result = await client.platformGetSpendPolicy(
          args.app_id,
          args.policy_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionSpendPolicyTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_spend_policy" as const,
    description: "Get effective spend policy for a platform connection (plt_ auth).",
    parameters: z.object({ connection_id: z.string().uuid() }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformGetConnectionSpendPolicy(
          args.connection_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformListConnectionApprovalsTool(client: OneClawClient) {
  return {
    name: "platform_list_connection_approvals" as const,
    description: "List human approvals for a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      status: z.string().optional(),
      limit: z.number().int().optional(),
      offset: z.number().int().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      status?: string;
      limit?: number;
      offset?: number;
    }) => {
      try {
        const result = await client.platformListConnectionApprovals(
          args.connection_id,
          args,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionApprovalTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_approval" as const,
    description: "Get a single approval for a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      approval_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string; approval_id: string }) => {
      try {
        const result = await client.platformGetConnectionApproval(
          args.connection_id,
          args.approval_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformListConnectionPendingApprovalsTool(
  client: OneClawClient,
) {
  return {
    name: "platform_list_connection_pending_approvals" as const,
    description:
      "List consensus pending approvals for a connection with payload_hash (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      status: z.string().optional(),
      limit: z.number().int().optional(),
      offset: z.number().int().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      status?: string;
      limit?: number;
      offset?: number;
    }) => {
      try {
        const result = await client.platformListConnectionPendingApprovals(
          args.connection_id,
          args,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetTemplateTool(client: OneClawClient) {
  return {
    name: "platform_get_template" as const,
    description: "Get a platform bootstrap template by ID (plt_ auth).",
    parameters: z.object({
      app_id: z.string().uuid(),
      template_id: z.string().uuid(),
    }),
    execute: async (args: { app_id: string; template_id: string }) => {
      try {
        const result = await client.platformGetTemplate(
          args.app_id,
          args.template_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformSetConnectionSpendPolicyTool(client: OneClawClient) {
  return {
    name: "platform_set_connection_spend_policy" as const,
    description:
      "Set or replace the spend policy for a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      policy: z.record(z.string(), z.unknown()).describe("Spend policy fields"),
      idempotency_key: z.string().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      policy: Record<string, unknown>;
      idempotency_key?: string;
    }) => {
      try {
        const result = await client.platformSetConnectionSpendPolicy(
          args.connection_id,
          args.policy,
          args.idempotency_key,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

const KEEP_WARM_DESC =
  "Keep one instance alive while the runtime is running, so in-memory state and background work survive between requests (no scale to zero). Needs a preset with at least 1 vCPU (medium or larger). On update, takes effect at the next start.";
const PERSISTENT_VOLUME_DESC =
  "Mount a persistent folder at /data that survives restarts, redeploys and image updates. Needs a paid plan and a preset with at least 1 vCPU (medium or larger). It is object storage mounted as files: fine for files, caches and light SQLite use, but not a block device (slow random writes, no file locking guarantees). On update, takes effect at the next start; turning it off keeps the files until the runtime is deleted, and deleting the runtime deletes them.";
const STARTUP_COMMAND_DESC =
  "Command the container runs at start, at most 8192 bytes. Put a longer script in source_repo or env_public and run it from a short command.";

export function platformCreateConnectionRuntimeTool(client: OneClawClient) {
  return {
    name: "platform_create_connection_runtime" as const,
    description:
      "Create a Cloud Runtime for an agent on a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      name: z.string(),
      agent_id: z.string().uuid().optional(),
      template: z.string().optional(),
      preset: z
        .string()
        .optional()
        .describe("Size preset (default medium). keep_warm and persistent_volume need medium or larger (at least 1 vCPU)."),
      expose_http: z.boolean().optional(),
      slug: z.string().optional(),
      inbound_auth: z
        .enum(["api_key", "jwt", "public"])
        .optional()
        .describe("How HTTP callers authenticate when expose_http is on"),
      env_public: z
        .record(z.string(), z.string())
        .optional()
        .describe("Plain (non-secret) environment variables for the container"),
      idle_timeout_secs: z.number().int().optional(),
      startup_command: z
        .string()
        .max(8192)
        .optional()
        .describe(STARTUP_COMMAND_DESC),
      keep_warm: z.boolean().optional().describe(KEEP_WARM_DESC),
      persistent_volume: z.boolean().optional().describe(PERSISTENT_VOLUME_DESC),
    }),
    execute: async (args: Record<string, unknown>) => {
      try {
        const { connection_id, ...body } = args;
        const result = await client.platformCreateConnectionRuntime(
          connection_id as string,
          body,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformConnectionAgentChatTool(client: OneClawClient) {
  return {
    name: "platform_connection_agent_chat" as const,
    description:
      "Send a chat message to an agent on a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      agent_id: z.string().uuid(),
      message: z.string(),
      conversation_id: z.string().uuid().optional(),
      model: z.string().optional(),
      provider: z.string().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      agent_id: string;
      message: string;
      conversation_id?: string;
      model?: string;
      provider?: string;
    }) => {
      try {
        const { connection_id, agent_id, ...body } = args;
        const result = await client.platformConnectionAgentChat(
          connection_id,
          agent_id,
          body,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformDecideConnectionPendingApprovalTool(
  client: OneClawClient,
) {
  return {
    name: "platform_decide_connection_pending_approval" as const,
    description:
      "Vote on a consensus pending approval for a connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      approval_id: z.string().uuid(),
      decision: z.enum(["approve", "reject", "approved", "rejected"]),
      payload_hash: z.string(),
      reason: z.string().optional(),
      credential_type: z.string().optional(),
    }),
    execute: async (args: Record<string, unknown>) => {
      try {
        const { connection_id, approval_id, ...body } = args;
        const result = await client.platformDecideConnectionPendingApproval(
          connection_id as string,
          approval_id as string,
          body,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformDecideConnectionApprovalTool(client: OneClawClient) {
  return {
    name: "platform_decide_connection_approval" as const,
    description:
      "Decide a mobile approval for a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      approval_id: z.string().uuid(),
      decision: z.enum(["approved", "rejected", "approve", "reject"]),
      reason: z.string().optional(),
    }),
    execute: async (args: Record<string, unknown>) => {
      try {
        const { connection_id, approval_id, ...body } = args;
        const result = await client.platformDecideConnectionApproval(
          connection_id as string,
          approval_id as string,
          body,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformListConnectionSigningKeysTool(
  client: OneClawClient,
) {
  return {
    name: "platform_list_connection_signing_keys" as const,
    description:
      "List public signing-key metadata (chain, address, public_key, curve) for a connection agent (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      agent_id: z.string().uuid().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      agent_id?: string;
    }) => {
      try {
        const result = await client.platformListConnectionSigningKeys(
          args.connection_id,
          args.agent_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionSigningKeyTool(
  client: OneClawClient,
) {
  return {
    name: "platform_get_connection_signing_key" as const,
    description:
      "Get public signing-key metadata for one chain on a connection agent (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      chain: z.string(),
      agent_id: z.string().uuid().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      chain: string;
      agent_id?: string;
    }) => {
      try {
        const result = await client.platformGetConnectionSigningKey(
          args.connection_id,
          args.chain,
          args.agent_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformDeactivateConnectionSigningKeyTool(
  client: OneClawClient,
) {
  return {
    name: "platform_deactivate_connection_signing_key" as const,
    description:
      "Deactivate a signing key for an agent on a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      chain: z.string(),
      agent_id: z.string().uuid().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      chain: string;
      agent_id?: string;
    }) => {
      try {
        await client.platformDeactivateConnectionSigningKey(
          args.connection_id,
          args.chain,
          args.agent_id,
        );
        return JSON.stringify({ status: "deactivated", chain: args.chain });
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformPatchConnectionAgentTool(client: OneClawClient) {
  return {
    name: "platform_patch_connection_agent" as const,
    description:
      "Enable Intents API, Execution Intents, or update system prompt for a connection agent (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      agent_id: z.string().uuid(),
      intents_api_enabled: z.boolean().optional(),
      execution_intents_enabled: z.boolean().optional(),
      system_prompt: z.string().nullable().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      agent_id: string;
      intents_api_enabled?: boolean;
      execution_intents_enabled?: boolean;
      system_prompt?: string | null;
    }) => {
      try {
        const result = await client.platformPatchConnectionAgent(
          args.connection_id,
          args.agent_id,
          {
            intents_api_enabled: args.intents_api_enabled,
            execution_intents_enabled: args.execution_intents_enabled,
            system_prompt: args.system_prompt,
          },
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionRuntimeTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_runtime" as const,
    description:
      "Get a Cloud Runtime provisioned on a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      runtime_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string; runtime_id: string }) => {
      try {
        const result = await client.platformGetConnectionRuntime(
          args.connection_id,
          args.runtime_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformUpdateConnectionRuntimeTool(client: OneClawClient) {
  return {
    name: "platform_update_connection_runtime" as const,
    description:
      "Change a Cloud Runtime the app provisioned on a platform connection (plt_ auth). Only the fields given change. Image, source repo and shell settings are not changeable here; they are the end user's to change.",
    parameters: z.object({
      connection_id: z.string().uuid(),
      runtime_id: z.string().uuid(),
      name: z.string().optional(),
      env_public: z
        .record(z.string(), z.string())
        .optional()
        .describe("Plain (non-secret) environment variables for the container"),
      idle_timeout_secs: z.number().int().optional(),
      startup_command: z
        .string()
        .max(8192)
        .optional()
        .describe(STARTUP_COMMAND_DESC),
      expose_http: z.boolean().optional(),
      slug: z.string().optional(),
      inbound_auth: z
        .enum(["api_key", "jwt", "public"])
        .optional()
        .describe("How HTTP callers authenticate when expose_http is on"),
      keep_warm: z.boolean().optional().describe(KEEP_WARM_DESC),
      persistent_volume: z.boolean().optional().describe(PERSISTENT_VOLUME_DESC),
    }),
    execute: async (args: Record<string, unknown>) => {
      try {
        const { connection_id, runtime_id, ...body } = args;
        const result = await client.platformUpdateConnectionRuntime(
          connection_id as string,
          runtime_id as string,
          body,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformManageConnectionRuntimeTool(client: OneClawClient) {
  return {
    name: "platform_manage_connection_runtime" as const,
    description:
      "Start, stop or restart a Cloud Runtime the app provisioned on a platform connection (plt_ auth). Start needs the runtime stopped or failed; a runtime that is already starting answers with its current state.",
    parameters: z.object({
      connection_id: z.string().uuid(),
      runtime_id: z.string().uuid(),
      action: z.enum(["start", "stop", "restart"]),
    }),
    execute: async (args: {
      connection_id: string;
      runtime_id: string;
      action: "start" | "stop" | "restart";
    }) => {
      try {
        const result = await client.platformManageConnectionRuntime(
          args.connection_id,
          args.runtime_id,
          args.action,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionRuntimeLogsTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_runtime_logs" as const,
    description:
      "Recent sanitized logs of a Cloud Runtime on a platform connection (plt_ auth). No password step-up; every read is recorded in the end user's audit log.",
    parameters: z.object({
      connection_id: z.string().uuid(),
      runtime_id: z.string().uuid(),
      tail: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("Number of recent log lines to return (default 50)"),
    }),
    execute: async (args: { connection_id: string; runtime_id: string; tail?: number }) => {
      try {
        const result = await client.platformGetConnectionRuntimeLogs(
          args.connection_id,
          args.runtime_id,
          args.tail ?? 50,
        );
        const entries = result.entries ?? [];
        if (entries.length === 0) return `No logs available for runtime ${args.runtime_id}.`;
        const lines = entries.map((entry) => {
          const parts: string[] = [];
          if (entry.timestamp) parts.push(`[${entry.timestamp}]`);
          if (entry.level) parts.push(`${entry.level}`.toUpperCase());
          if (entry.message) parts.push(String(entry.message));
          return parts.join(" ") || JSON.stringify(entry);
        });
        return `Logs for runtime ${args.runtime_id} (${lines.length} lines):\n${lines.join("\n")}`;
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformDeleteConnectionRuntimeTool(client: OneClawClient) {
  return {
    name: "platform_delete_connection_runtime" as const,
    description:
      "Delete a Cloud Runtime the app provisioned on a platform connection (plt_ auth). A running runtime is stopped first; any runtime add-on is cancelled. Use this to clean up a mis-provisioned runtime.",
    parameters: z.object({
      connection_id: z.string().uuid(),
      runtime_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string; runtime_id: string }) => {
      try {
        await client.platformDeleteConnectionRuntime(args.connection_id, args.runtime_id);
        return `Runtime ${args.runtime_id} deleted from connection ${args.connection_id}.`;
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformConnectionPasskeyEnrollBeginTool(
  client: OneClawClient,
) {
  return {
    name: "platform_connection_passkey_enroll_begin" as const,
    description:
      "Begin WebAuthn passkey enrollment for a connected end-user (plt_ auth). Returns ceremony options for the browser.",
    parameters: z.object({
      connection_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformConnectionPasskeyEnrollBegin(
          args.connection_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformConnectionPasskeyEnrollCompleteTool(
  client: OneClawClient,
) {
  return {
    name: "platform_connection_passkey_enroll_complete" as const,
    description:
      "Complete WebAuthn passkey enrollment for a connected end-user (plt_ auth). Submit ceremony result from the browser.",
    parameters: z.object({
      connection_id: z.string().uuid(),
      credential_id: z.string(),
      attestation_object: z.string(),
      client_data_json: z.string(),
      transports: z.array(z.string()).optional(),
      name: z.string().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      credential_id: string;
      attestation_object: string;
      client_data_json: string;
      transports?: string[];
      name?: string;
    }) => {
      try {
        const { connection_id, ...body } = args;
        const result = await client.platformConnectionPasskeyEnrollComplete(
          connection_id,
          body,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformCreateConnectionPendingApprovalTool(
  client: OneClawClient,
) {
  return {
    name: "platform_create_connection_pending_approval" as const,
    description:
      "Submit a consensus pending approval for a connection agent (plt_ auth). policy_id optional — server resolves from agent policies.",
    parameters: z.object({
      connection_id: z.string().uuid(),
      action_payload: z.record(z.string(), z.unknown()).describe("chain, to, value, etc."),
      agent_id: z.string().uuid().optional(),
      policy_id: z.string().uuid().optional(),
      action: z.string().optional().default("transaction"),
      summary: z.string().optional(),
    }),
    execute: async (args: Record<string, unknown>) => {
      try {
        const { connection_id, ...body } = args;
        const result = await client.platformCreateConnectionPendingApproval(
          connection_id as string,
          body,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionPortfolioTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_portfolio" as const,
    description:
      "Get portfolio/balances for agents on a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
      chains: z.string().optional(),
      include_tokens: z.boolean().optional(),
    }),
    execute: async (args: {
      connection_id: string;
      chains?: string;
      include_tokens?: boolean;
    }) => {
      try {
        const query: Record<string, string> = {};
        if (args.chains) query.chains = args.chains;
        if (args.include_tokens) query.include_tokens = "true";
        const result = await client.platformGetConnectionPortfolio(
          args.connection_id,
          Object.keys(query).length ? query : undefined,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformListConnectionAutomationsTool(client: OneClawClient) {
  return {
    name: "platform_list_connection_automations" as const,
    description:
      "List automations scoped to agents on a platform connection (plt_ auth).",
    parameters: z.object({
      connection_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformListConnectionAutomations(
          args.connection_id,
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Control-plane telemetry, scoped to one connection's agents
// ---------------------------------------------------------------------------

export function platformGetConnectionOtelSummaryTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_otel_summary" as const,
    description:
      "Posture score, open threat counts and pending approvals over the agents of a platform connection (plt_ auth). The score is over the connection's agents and what they reach, not the end-user's whole org.",
    parameters: z.object({
      connection_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformGetConnectionOtelSummary(args.connection_id);
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionOtelThreatsTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_otel_threats" as const,
    description:
      "Threats on the agents of a platform connection, highest blast radius first (plt_ auth). `shadow: true` marks a recommend-only finding nothing has acted on.",
    parameters: z.object({
      connection_id: z.string().uuid(),
      state: z.enum(["open", "all"]).optional(),
    }),
    execute: async (args: { connection_id: string; state?: "open" | "all" }) => {
      try {
        const result = await client.platformGetConnectionOtelThreats(
          args.connection_id,
          args.state ?? "open",
        );
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}

export function platformGetConnectionOtelTopologyTool(client: OneClawClient) {
  return {
    name: "platform_get_connection_otel_topology" as const,
    description:
      "Agents, the policies they hold, the vaults those grant, the chains they sign on and the systems they call — for one platform connection (plt_ auth). Restricted to what the connection's agents reach; capped at 500 nodes with `truncated` set when the cap applied.",
    parameters: z.object({
      connection_id: z.string().uuid(),
    }),
    execute: async (args: { connection_id: string }) => {
      try {
        const result = await client.platformGetConnectionOtelTopology(args.connection_id);
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) throw new UserError(err.detail);
        throw err;
      }
    },
  };
}
