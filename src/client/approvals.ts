import { ClientCore } from "./core.js";
import type {
    ApprovalResponse,
} from "../types.js";

/** approvals domain of the vault API. Mixed into OneClawClient; never instantiated on its own. */
export class ApprovalsApi extends ClientCore {
    // ── Approvals ─────────────────────────────────────────

    async listApprovals(
        opts?: { status?: string; limit?: number },
    ): Promise<{ approvals: ApprovalResponse[] }> {
        const params = new URLSearchParams();
        if (opts?.status) params.set("status", opts.status);
        if (opts?.limit != null) params.set("limit", String(opts.limit));
        const qs = params.toString() ? `?${params.toString()}` : "";
        return this.request<{ approvals: ApprovalResponse[] }>(
            `${this.baseUrl}/v1/approvals${qs}`,
        );
    }

    async getApproval(approvalId: string): Promise<ApprovalResponse> {
        return this.request<ApprovalResponse>(
            `${this.baseUrl}/v1/approvals/${approvalId}`,
        );
    }

    async cancelApproval(approvalId: string, reason?: string): Promise<ApprovalResponse> {
        return this.request<ApprovalResponse>(`${this.baseUrl}/v1/approvals/${approvalId}/cancel`, {
            method: "POST",
            body: JSON.stringify(reason ? { reason } : {}),
        });
    }

    async getApprovalStatus(
        approvalId: string,
        waitSeconds?: number,
    ): Promise<{
        status: string;
        expires_at?: string | null;
        risk_tier?: number;
        decided_by?: string | null;
        decided_at?: string | null;
        challenge?: string | null;
        auth_method?: string | null;
        receipt?: string | null;
        receipt_kid?: string | null;
    }> {
        const wait = waitSeconds ? `?wait=${Math.min(30, Math.max(0, Math.floor(waitSeconds)))}` : "";
        return this.request(`${this.baseUrl}/v1/approvals/${approvalId}/status${wait}`);
    }

    async requestApproval(data: {
        action: string;
        target_type: string;
        target_id: string;
        summary: Record<string, unknown>;
        /** What the action will do; the enforced risk tier is derived from it. */
        payload?: Record<string, unknown>;
        reason?: string;
        /** Advisory — the server takes the higher of this and its own floor. */
        declared_risk_tier?: number;
        /** @deprecated Renamed to `declared_risk_tier`. Still accepted. */
        risk_tier?: number;
        /** base64url, up to 64 bytes decoded; echoed into the signed receipt. */
        challenge?: string;
    }): Promise<ApprovalResponse> {
        return this.request<ApprovalResponse>(
            `${this.baseUrl}/v1/approvals/request`,
            { method: "POST", body: JSON.stringify(data) },
        );
    }


    // ── Agent relays ─────────────────────────────────────

    async listRelays(): Promise<{ relays: Array<{ id: string; from_agent_id: string; to_agent_id: string; name: string; created_at: string }> }> {
        return this.request(`${this.baseUrl}/v1/agent-relays`);
    }

    async sendRelayMessage(relayId: string, body: Record<string, unknown>): Promise<{ id: string; relay_id: string; created_at: string }> {
        return this.request(`${this.baseUrl}/v1/agent-relays/${encodeURIComponent(relayId)}/messages`, {
            method: "POST",
            body: JSON.stringify({ body }),
        });
    }

    async readRelayInbox(waitSeconds?: number, limit?: number): Promise<{ messages: Array<{ id: string; relay_id: string; from_agent_id: string; body: Record<string, unknown>; created_at: string }> }> {
        const params = new URLSearchParams();
        if (waitSeconds) params.set("wait", String(Math.min(30, Math.max(0, Math.floor(waitSeconds)))));
        if (limit) params.set("limit", String(limit));
        const qs = params.toString() ? `?${params.toString()}` : "";
        return this.request(`${this.baseUrl}/v1/agent-relays/inbox${qs}`);
    }

    async ackRelayMessage(messageId: string): Promise<void> {
        await this.request(`${this.baseUrl}/v1/agent-relays/inbox/${encodeURIComponent(messageId)}/ack`, {
            method: "POST",
            body: "{}",
        });
    }

    // ── Pending Approvals (Consensus) ────────────────────────────────────

    async listPendingApprovals(
        params?: { status?: string; agent_id?: string },
    ): Promise<{ pending_approvals: Array<{ id: string; action: string; status: string; current_approvals: number; required_approvals: number; submitted_by: string; submitted_by_type: string; expires_at?: string }> }> {
        const qs = new URLSearchParams();
        if (params?.status) qs.set("status", params.status);
        if (params?.agent_id) qs.set("agent_id", params.agent_id);
        const q = qs.toString();
        return this.request(
            `${this.baseUrl}/v1/pending-approvals${q ? `?${q}` : ""}`,
        );
    }

    async approvePendingApproval(
        id: string,
        body: {
            decision: string;
            payload_hash: string;
            reason?: string;
            credential_type?: string;
        },
    ): Promise<unknown> {
        return this.request(
            `${this.baseUrl}/v1/pending-approvals/${id}/approve`,
            { method: "POST", body: JSON.stringify(body) },
        );
    }

    async executePendingApproval(id: string): Promise<unknown> {
        return this.request(
            `${this.baseUrl}/v1/pending-approvals/${id}/execute`,
            { method: "POST" },
        );
    }

}
