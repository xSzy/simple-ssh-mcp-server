import { readFileSync, existsSync } from "fs";
import { homedir } from "os";
import { resolve, join } from "path";
import { serverConfigSchema } from "./schema.js";
import type { ServerConfig } from "./types.js";

function expandTilde(filePath: string): string {
  if (filePath.startsWith("~")) {
    return join(homedir(), filePath.slice(1));
  }
  return filePath;
}

function findConfigFile(explicitPath?: string): string | null {
  const possiblePaths = [
    explicitPath,
    process.env.SSH_MCP_CONFIG_PATH,
    resolve(process.cwd(), "config.json"),
    join(homedir(), ".ssh-mcp-server", "config.json"),
  ].filter(Boolean) as string[];

  for (const configPath of possiblePaths) {
    const expanded = expandTilde(configPath);
    if (existsSync(expanded)) {
      return expanded;
    }
  }

  return null;
}

export function loadConfig(configPath?: string): ServerConfig {
  const resolvedPath = findConfigFile(configPath);

  if (!resolvedPath) {
    throw new Error(
      "Config file not found. Please create config.json in one of these locations:\n" +
      "  - Current directory: ./config.json\n" +
      "  - Home directory: ~/.ssh-mcp-server/config.json\n" +
      "  - Or set SSH_MCP_CONFIG_PATH environment variable\n" +
      "  - Or pass --config <path> argument"
    );
  }

  let rawConfig: unknown;
  try {
    const content = readFileSync(resolvedPath, "utf-8");
    rawConfig = JSON.parse(content);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in config file: ${resolvedPath}`);
    }
    throw new Error(`Failed to read config file: ${resolvedPath}`);
  }

  const result = serverConfigSchema.safeParse(rawConfig);

  if (!result.success) {
    const errors = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid config file:\n${errors}`);
  }

  const config = result.data;

  for (const [name, hostConfig] of Object.entries(config.hosts)) {
    if (hostConfig.privateKeyPath) {
      const expandedPath = expandTilde(hostConfig.privateKeyPath);
      if (!existsSync(expandedPath)) {
        throw new Error(
          `Private key file not found for host "${name}": ${expandedPath}`
        );
      }
      hostConfig.privateKeyPath = expandedPath;
    }
  }

  return config;
}

export function getHostConfig(config: ServerConfig, hostName: string) {
  const hostConfig = config.hosts[hostName];
  if (!hostConfig) {
    const availableHosts = Object.keys(config.hosts).join(", ");
    throw new Error(
      `Host "${hostName}" not found in config. Available hosts: ${availableHosts}`
    );
  }
  return {
    ...hostConfig,
    port: hostConfig.port ?? config.settings.defaultPort,
  };
}
