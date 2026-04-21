export interface SSHHostConfig {
  host: string;
  port?: number;
  username: string;
  password?: string;
  privateKeyPath?: string;
  passphrase?: string;
}

export interface ServerSettings {
  sessionTimeoutMinutes: number;
  commandTimeoutSeconds: number;
  defaultPort: number;
}

export interface ServerConfig {
  hosts: Record<string, SSHHostConfig>;
  settings: ServerSettings;
}
