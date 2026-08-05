import { Client, type ConnectConfig } from "ssh2";

export interface SshCredentials {
  host: string;
  port: number;
  username: string;
  authType: "password" | "key";
  password?: string | null;
  privateKey?: string | null;
}

function buildConnectConfig(creds: SshCredentials): ConnectConfig {
  const base: ConnectConfig = {
    host: creds.host,
    port: creds.port,
    username: creds.username,
    readyTimeout: 15000,
    keepaliveInterval: 10000,
  };

  if (creds.authType === "password" && creds.password) {
    return { ...base, password: creds.password };
  } else if (creds.authType === "key" && creds.privateKey) {
    return { ...base, privateKey: creds.privateKey };
  }

  throw new Error("Invalid SSH auth config: missing password or privateKey");
}

export interface CommandOutput {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export async function runSshCommand(
  creds: SshCredentials,
  command: string,
  timeoutMs = 30000
): Promise<CommandOutput> {
  return new Promise((resolve, reject) => {
    const client = new Client();
    let stdout = "";
    let stderr = "";
    let settled = false;

    const finish = (result: CommandOutput) => {
      if (!settled) {
        settled = true;
        try { client.end(); } catch { /* ignore */ }
        resolve(result);
      }
    };

    const fail = (err: Error) => {
      if (!settled) {
        settled = true;
        try { client.end(); } catch { /* ignore */ }
        reject(err);
      }
    };

    const timer = setTimeout(() => fail(new Error(`SSH command timed out after ${timeoutMs}ms`)), timeoutMs);

    client.on("ready", () => {
      client.exec(command, { pty: false }, (err, stream) => {
        if (err) {
          clearTimeout(timer);
          fail(err);
          return;
        }

        stream.on("close", (code: number) => {
          clearTimeout(timer);
          finish({ stdout: stdout.trim(), stderr: stderr.trim(), exitCode: code ?? 0 });
        });

        stream.on("data", (data: Buffer) => { stdout += data.toString(); });
        stream.stderr.on("data", (data: Buffer) => { stderr += data.toString(); });
      });
    });

    client.on("error", (err: Error) => {
      clearTimeout(timer);
      fail(err);
    });

    try {
      client.connect(buildConnectConfig(creds));
    } catch (err) {
      clearTimeout(timer);
      fail(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/** Run multiple commands sequentially, combining output */
export async function runSshCommands(
  creds: SshCredentials,
  commands: string[],
  timeoutMs = 30000
): Promise<CommandOutput> {
  const combined = commands.join(" && ");
  return runSshCommand(creds, combined, timeoutMs);
}
