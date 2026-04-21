import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SessionManager } from "../session/manager.js";

export function registerListSessionsTool(server: McpServer, sessionManager: SessionManager): void {
  server.tool(
    "ssh_list_sessions",
    "List all active SSH sessions",
    {},
    async () => {
      const sessions = sessionManager.listSessions();

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              sessions,
              count: sessions.length,
            }, null, 2),
          },
        ],
      };
    }
  );
}
