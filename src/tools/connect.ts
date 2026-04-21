import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SessionManager } from "../session/manager.js";

export const connectInputSchema = {
  hostName: z.string().describe("Name of the host from config file"),
  sessionId: z.string().optional().describe("Optional session ID to reuse"),
};

export function registerConnectTool(server: McpServer, sessionManager: SessionManager): void {
  server.tool(
    "ssh_connect",
    "Connect to an SSH host from the config file. Returns a session ID for subsequent commands.",
    connectInputSchema,
    async ({ hostName, sessionId }) => {
      try {
        const newSessionId = await sessionManager.connect(hostName, sessionId);
        
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                sessionId: newSessionId,
                message: `Connected to ${hostName}`,
              }, null, 2),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: message,
              }, null, 2),
            },
          ],
          isError: true,
        };
      }
    }
  );
}
