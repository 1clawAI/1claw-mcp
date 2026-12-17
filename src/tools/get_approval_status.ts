import { z } from "zod";
import { UserError } from "fastmcp";
import type { OneClawClient } from "../client.js";
import { OneClawApiError } from "../client/core.js";

export function getApprovalStatusTool(client: OneClawClient) {
  return {
    name: "get_approval_status" as const,
    description:
      "Approval status (agent-only) for an approval the calling agent created: status, " +
      "expires_at, risk_tier, decided_by and decided_at, and once it is approved or rejected a " +
      "signed receipt (compact JWS) that anyone can verify offline against " +
      "https://api.1claw.co/.well-known/approval-receipt-keys.json, plus passkey_assertion when " +
      "the person signed the decision with their own passkey. Pass wait_seconds to wait " +
      "for the decision instead of polling.",
    parameters: z.object({
      approval_id: z
        .string()
        .describe("UUID of the approval request to poll"),
      wait_seconds: z
        .number()
        .int()
        .min(0)
        .max(30)
        .optional()
        .describe("Optional long poll: answer as soon as it is decided, or after this many seconds (max 30)."),
    }),
    execute: async (
      args: { approval_id: string; wait_seconds?: number },
      { log }: { log: { info: (msg: string) => void } },
    ) => {
      try {
        const status = await client.getApprovalStatus(args.approval_id, args.wait_seconds);
        log.info(`polled approval status ${args.approval_id}: ${status.status}`);
        return JSON.stringify(status, null, 2);
      } catch (err) {
        if (err instanceof OneClawApiError) {
          if (err.status === 404) {
            throw new UserError(`Approval ${args.approval_id} not found.`);
          }
          if (err.status === 403) {
            throw new UserError(
              `Access denied: agents can only poll their own approval requests.`,
            );
          }
        }
        throw err;
      }
    },
  };
}
