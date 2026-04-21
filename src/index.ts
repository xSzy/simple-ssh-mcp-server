#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config/loader.js";
import { SessionManager } from "./session/manager.js";
import { registerConnectTool } from "./tools/connect.js";
import { registerExecuteTool } from "./tools/execute.js";
import { registerDisconnectTool } from "./tools/disconnect.js";
import { registerListSessionsTool } from "./tools/list-sessions.js";
import { registerListHostsTool } from "./tools/list-hosts.js";

function parseArgs(): { configPath?: string } {
  const args = process.argv.slice(2);
  let configPath: string | undefined;

  for (let i = 0; i < args.length; i++) {
    if ((args[i] === "--config" || args[i] === "-c") && args[i + 1]) {
      configPath = args[i + 1];
      i++;
    }
  }

  return { configPath };
}

async function main(): Promise<void> {
  const { configPath } = parseArgs();
  const config = loadConfig(configPath);

  const server = new McpServer({
    name: "ssh-mcp-server",
    version: "1.0.0",
  });

  const sessionManager = new SessionManager(config);

  registerConnectTool(server, sessionManager);
  registerExecuteTool(server, sessionManager);
  registerDisconnectTool(server, sessionManager);
  registerListSessionsTool(server, sessionManager);
  registerListHostsTool(server, sessionManager);

  const cleanup = () => {
    sessionManager.shutdown();
    process.exit(0);
  };

  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Failed to start SSH MCP server:", error);
  process.exit(1);
});
