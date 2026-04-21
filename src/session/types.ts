import type { Client, ClientChannel } from "ssh2";

export interface SSHSession {
  id: string;
  hostName: string;
  client: Client;
  stream: ClientChannel;
  lastActivity: Date;
  isConnected: boolean;
}

export interface SessionInfo {
  id: string;
  hostName: string;
  host: string;
  username: string;
  lastActivity: string;
  isConnected: boolean;
}

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  rawOutput?: string;
}
