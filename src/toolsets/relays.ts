import type { ToolsetModule } from "./types.js";
import { ackRelayMessageTool, listRelaysTool, readRelayInboxTool, sendRelayMessageTool } from "../tools/agent_relays.js";

/** relays: on by default when the vault says the agent is on an agent relay. */
export const relaysToolset: ToolsetModule = {
    id: "relays",
    gate: "agent is on an active agent relay (has_relays)",
    tools: [
        listRelaysTool,
        sendRelayMessageTool,
        readRelayInboxTool,
        ackRelayMessageTool,
    ],
};
