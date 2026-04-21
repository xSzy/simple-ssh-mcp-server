import { Client, ClientChannel } from "ssh2";
import { readFileSync } from "fs";
import type { SSHHostConfig } from "../config/types.js";
import type { CommandResult } from "../session/types.js";

export interface SSHConnectionOptions extends SSHHostConfig {
  port: number;
}

export function createSSHClient(
  options: SSHConnectionOptions
): Promise<{ client: Client; stream: ClientChannel }> {
  return new Promise((resolve, reject) => {
    const client = new Client();

    const connectConfig: Record<string, unknown> = {
      host: options.host,
      port: options.port,
      username: options.username,
    };

    if (options.password) {
      connectConfig.password = options.password;
    } else if (options.privateKeyPath) {
      try {
        connectConfig.privateKey = readFileSync(options.privateKeyPath);
        if (options.passphrase) {
          connectConfig.passphrase = options.passphrase;
        }
      } catch (error) {
        reject(new Error(`Failed to read private key: ${options.privateKeyPath}`));
        return;
      }
    }

    client.on("ready", () => {
      client.shell((err, stream) => {
        if (err) {
          client.end();
          reject(new Error(`Failed to start shell: ${err.message}`));
          return;
        }

        resolve({ client, stream });
      });
    });

    client.on("error", (err) => {
      reject(new Error(`SSH connection error: ${err.message}`));
    });

    client.connect(connectConfig);
  });
}

function stripAnsiCodes(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g, "");
}

export function executeCommand(
  stream: ClientChannel,
  command: string,
  timeoutSeconds: number
): Promise<CommandResult> {
  return new Promise((resolve) => {
    let rawOutput = "";
    let stderr = "";
    let resolved = false;

    const uniqueId = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
    const startMarker = `CMDSTART${uniqueId}CMDSTART`;
    const endMarker = `CMDEND${uniqueId}CMDEND`;

    // Use printf with single quotes to avoid any quote conflicts with user command
    // Capture exit code in a variable before printing end marker
    const wrappedCommand = `printf '\\n${startMarker}\\n'\n${command}\n__EC__=$?; printf '\\n${endMarker}EXIT%d\\n' $__EC__\n`;

    const timeout = setTimeout(() => {
      if (resolved) return;
      resolved = true;
      stream.removeListener("data", onData);
      stream.stderr?.removeListener("data", onStderr);
      resolve({
        stdout: stripAnsiCodes(rawOutput).trim(),
        stderr: stripAnsiCodes(stderr).trim(),
        exitCode: null,
        timedOut: true,
        rawOutput: rawOutput,
      });
    }, timeoutSeconds * 1000);

    const onData = (data: Buffer) => {
      if (resolved) return;
      
      const text = data.toString();
      rawOutput += text;

      const cleanedOutput = stripAnsiCodes(rawOutput);
      
      const endPattern = new RegExp(`${endMarker}EXIT(\\d+)`);
      const endMatch = cleanedOutput.match(endPattern);

      if (endMatch) {
        resolved = true;
        clearTimeout(timeout);
        stream.removeListener("data", onData);
        stream.stderr?.removeListener("data", onStderr);

        const exitCode = parseInt(endMatch[1], 10);

        // Find the markers and extract content between them
        const startIdx = cleanedOutput.indexOf(startMarker);
        const endIdx = cleanedOutput.indexOf(endMarker);

        let commandOutput = "";
        if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
          commandOutput = cleanedOutput
            .slice(startIdx + startMarker.length, endIdx)
            .trim();
        }

        resolve({
          stdout: commandOutput,
          stderr: stripAnsiCodes(stderr).trim(),
          exitCode,
          timedOut: false,
          rawOutput: rawOutput,
        });
      }
    };

    const onStderr = (data: Buffer) => {
      stderr += data.toString();
    };

    stream.on("data", onData);
    stream.stderr?.on("data", onStderr);

    stream.write(wrappedCommand);
  });
}
