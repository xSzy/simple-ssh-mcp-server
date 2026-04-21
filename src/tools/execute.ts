import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SessionManager } from "../session/manager.js";

export const executeInputSchema = {
  sessionId: z.string().describe("Session ID from ssh_connect"),
  command: z.string().describe("Command to execute"),
  timeout: z.number().optional().describe("Command timeout in seconds (optional)"),
  showRaw: z.boolean().optional().describe("Include raw terminal output for debugging (optional)"),
};

export function registerExecuteTool(server: McpServer, sessionManager: SessionManager): void {
  server.tool(
    "ssh_execute",
    "Execute a command in an existing SSH session. The session maintains state (working directory, environment variables) between commands.",
    executeInputSchema,
    async ({ sessionId, command, timeout, showRaw }) => {
      try {
        const result = await sessionManager.execute(sessionId, command, timeout);

        const response: Record<string, unknown> = {
          success: true,
          stdout: result.stdout,
          stderr: result.stderr,
          exitCode: result.exitCode,
          timedOut: result.timedOut,
        };

        if (showRaw && result.rawOutput) {
          response.rawOutput = result.rawOutput;
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(response, null, 2),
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
