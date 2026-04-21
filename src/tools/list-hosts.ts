import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SessionManager } from "../session/manager.js";

export function registerListHostsTool(server: McpServer, sessionManager: SessionManager): void {
  server.tool(
    "ssh_list_hosts",
    "List all configured SSH hosts from the config file",
    {},
    async () => {
      const hosts = sessionManager.listHosts();

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              hosts,
              count: hosts.length,
            }, null, 2),
          },
        ],
      };
    }
  );
}
