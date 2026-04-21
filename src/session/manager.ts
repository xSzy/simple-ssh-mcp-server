import { randomUUID } from "crypto";
import type { ServerConfig, SSHHostConfig } from "../config/types.js";
import { getHostConfig } from "../config/loader.js";
import { createSSHClient, executeCommand } from "../ssh/client.js";
import type { SSHSession, SessionInfo, CommandResult } from "./types.js";

export class SessionManager {
  private sessions: Map<string, SSHSession> = new Map();
  private config: ServerConfig;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(config: ServerConfig) {
    this.config = config;
    this.startCleanupTimer();
  }

  private startCleanupTimer(): void {
    const intervalMs = 60 * 1000;
    this.cleanupInterval = setInterval(() => {
      this.cleanupIdleSessions();
    }, intervalMs);
  }

  private cleanupIdleSessions(): void {
    const timeoutMs = this.config.settings.sessionTimeoutMinutes * 60 * 1000;
    const now = Date.now();

    for (const [sessionId, session] of this.sessions) {
      const idleTime = now - session.lastActivity.getTime();
      if (idleTime > timeoutMs) {
        this.disconnect(sessionId);
      }
    }
  }

  async connect(hostName: string, sessionId?: string): Promise<string> {
    if (sessionId && this.sessions.has(sessionId)) {
      const existing = this.sessions.get(sessionId)!;
      if (existing.isConnected) {
        existing.lastActivity = new Date();
        return sessionId;
      }
      this.sessions.delete(sessionId);
    }

    const hostConfig = getHostConfig(this.config, hostName);

    const { client, stream } = await createSSHClient({
      host: hostConfig.host,
      port: hostConfig.port,
      username: hostConfig.username,
      password: hostConfig.password,
      privateKeyPath: hostConfig.privateKeyPath,
      passphrase: hostConfig.passphrase,
    });

    const newSessionId = sessionId || randomUUID();

    const session: SSHSession = {
      id: newSessionId,
      hostName,
      client,
      stream,
      lastActivity: new Date(),
      isConnected: true,
    };

    client.on("close", () => {
      const s = this.sessions.get(newSessionId);
      if (s) {
        s.isConnected = false;
      }
    });

    client.on("error", () => {
      const s = this.sessions.get(newSessionId);
      if (s) {
        s.isConnected = false;
      }
    });

    this.sessions.set(newSessionId, session);

    return newSessionId;
  }

  async execute(sessionId: string, command: string, timeoutSeconds?: number): Promise<CommandResult> {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new Error(`Session "${sessionId}" not found. Please connect first.`);
    }

    if (!session.isConnected) {
      throw new Error(`Session "${sessionId}" is disconnected. Please reconnect.`);
    }

    session.lastActivity = new Date();

    const timeout = timeoutSeconds ?? this.config.settings.commandTimeoutSeconds;

    return executeCommand(session.stream, command, timeout);
  }

  disconnect(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return false;
    }

    try {
      session.stream.close();
      session.client.end();
    } catch {
      // Ignore cleanup errors
    }

    this.sessions.delete(sessionId);
    return true;
  }

  getSession(sessionId: string): SSHSession | undefined {
    return this.sessions.get(sessionId);
  }

  listSessions(): SessionInfo[] {
    const result: SessionInfo[] = [];

    for (const session of this.sessions.values()) {
      const hostConfig = this.config.hosts[session.hostName];
      result.push({
        id: session.id,
        hostName: session.hostName,
        host: hostConfig?.host ?? "unknown",
        username: hostConfig?.username ?? "unknown",
        lastActivity: session.lastActivity.toISOString(),
        isConnected: session.isConnected,
      });
    }

    return result;
  }

  listHosts(): Array<{ name: string; host: string; port: number; username: string }> {
    return Object.entries(this.config.hosts).map(([name, config]) => ({
      name,
      host: config.host,
      port: config.port ?? this.config.settings.defaultPort,
      username: config.username,
    }));
  }

  disconnectAll(): void {
    for (const sessionId of this.sessions.keys()) {
      this.disconnect(sessionId);
    }
  }

  shutdown(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.disconnectAll();
  }
}
