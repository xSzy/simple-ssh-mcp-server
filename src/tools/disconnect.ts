import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SessionManager } from "../session/manager.js";

export const disconnectInputSchema = {
  sessionId: z.string().describe("Session ID to disconnect"),
};

export function registerDisconnectTool(server: McpServer, sessionManager: SessionManager): void {
  server.tool(
    "ssh_disconnect",
    "Disconnect an SSH session",
    disconnectInputSchema,
    async ({ sessionId }) => {
      const success = sessionManager.disconnect(sessionId);

      if (success) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                message: `Session ${sessionId} disconnected`,
              }, null, 2),
            },
          ],
        };
      } else {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: `Session ${sessionId} not found`,
              }, null, 2),
            },
          ],
          isError: true,
        };
      }
    }
  );
}
