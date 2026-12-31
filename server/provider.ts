import { spawn } from "node:child_process";
import { accessSync, constants, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import {
  runAcpProvider,
  type AcpConnector,
  type AcpStream,
  type AcpStreamMessage,
} from "@getpaseo/plugin/server/acp";

/**
 * `lux-acp` is Lux's Agent Client Protocol endpoint over stdio (same engine as the
 * TUI, `lux --mode rpc` under the hood). The `lux-code` npm package installs it next
 * to `lux`.
 */
export const LUX_ACP_COMMAND: readonly [string, ...string[]] = ["lux-acp"];

/** Where a running `lux serve` writes its discovery file: this is the shared session host. */
export interface ServeInfo {
  pid: number;
  host: string;
  port: number;
  acpUrl: string;
  /** 本机凭证（`lux serve` 写进 serve.json，0600）—— 除 /health 外所有接口都要它 */
  token?: string;
}

function isAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException)?.code === "EPERM";
  }
}

function agentDirs(): string[] {
  const home = homedir();
  const dirs = [
    process.env.LUX_CODING_AGENT_DIR,
    path.join(home, ".lux", "agent"),
    process.env.PI_CODING_AGENT_DIR,
    path.join(home, ".pi", "agent"),
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const dir of dirs) {
    const trimmed = dir?.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * The `lux serve` that is holding sessions right now, or null. A `serve.json` whose
 * pid is gone is a leftover from a crash and is ignored.
 */
export function findServe(): ServeInfo | null {
  for (const dir of agentDirs()) {
    let raw: string;
    try {
      raw = readFileSync(path.join(dir, "serve.json"), "utf8");
    } catch {
      continue;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<ServeInfo>;
      if (typeof parsed.pid !== "number" || typeof parsed.port !== "number") continue;
      if (!isAlive(parsed.pid)) continue;
      const host = typeof parsed.host === "string" && parsed.host ? parsed.host : "127.0.0.1";
      return {
        pid: parsed.pid,
        host,
        port: parsed.port,
        acpUrl:
          typeof parsed.acpUrl === "string" && parsed.acpUrl
            ? parsed.acpUrl
            : `ws://${host}:${parsed.port}/acp`,
        ...(typeof parsed.token === "string" && parsed.token ? { token: parsed.token } : {}),
      };
    } catch {
      continue;
    }
  }
  return null;
}

/** The `lux-acp` executable: `$LUX_ACP_BIN`, else the first `lux-acp` on PATH. */
export function resolveLuxAcp(): string | null {
  const fromEnv = process.env.LUX_ACP_BIN?.trim();
  if (fromEnv) return fromEnv;
  const executable = process.platform === "win32" ? "lux-acp.cmd" : "lux-acp";
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, executable);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * ACP over the serve's `/acp` WebSocket. Text frames carry JSON-RPC messages. The
 * client writes `initialize` before the socket is open, so queue until then.
 */
function openServeStream(url: string, token?: string): AcpStream {
  // 凭证走 `?token=`（WS 握手没有 Authorization 头可用）
  const withToken = token ? `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}` : url;
  const ws = new WebSocket(withToken);
  const queue: string[] = [];
  let connected = false;
  let closeWhenOpen = false;
  ws.addEventListener("open", () => {
    connected = true;
    for (const payload of queue.splice(0)) ws.send(payload);
    if (closeWhenOpen) ws.close();
  });
  const readable = new ReadableStream<AcpStreamMessage>({
    start(controller) {
      ws.addEventListener("message", (event) => {
        try {
          controller.enqueue(JSON.parse(String(event.data)) as AcpStreamMessage);
        } catch (error) {
          controller.error(error);
        }
      });
      ws.addEventListener("close", () => {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
      ws.addEventListener("error", () => {
        controller.error(new Error(`连不上 lux serve 的 ACP：${url}`));
      });
    },
    cancel() {
      ws.close();
    },
  });
  const writable = new WritableStream<AcpStreamMessage>({
    write(message) {
      const payload = JSON.stringify(message);
      if (connected) ws.send(payload);
      else queue.push(payload);
    },
    close() {
      if (connected) ws.close();
      else closeWhenOpen = true;
    },
    abort() {
      ws.close();
    },
  });
  return { readable, writable };
}

/** A `lux-acp` child process, newline-delimited JSON-RPC on stdio. */
function spawnLuxAcp(): AcpStream {
  const binary = resolveLuxAcp() ?? LUX_ACP_COMMAND[0];
  const child = spawn(binary, [], { stdio: ["pipe", "pipe", "pipe"], env: process.env });
  child.stderr.on("data", () => {
    /* the engine logs its startup noise there; nothing to forward */
  });

  const readable = new ReadableStream<AcpStreamMessage>({
    start(controller) {
      let buffer = "";
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        buffer += chunk;
        let index: number;
        while ((index = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, index).trim();
          buffer = buffer.slice(index + 1);
          if (!line) continue;
          try {
            controller.enqueue(JSON.parse(line) as AcpStreamMessage);
          } catch {
            /* a half-written line or stray output; the next one is usually fine */
          }
        }
      });
      child.on("exit", () => {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
      child.on("error", (error) => {
        try {
          controller.error(error);
        } catch {
          /* already errored */
        }
      });
    },
    cancel() {
      child.kill();
    },
  });

  const writable = new WritableStream<AcpStreamMessage>({
    write(message) {
      if (child.stdin.destroyed) return;
      child.stdin.write(`${JSON.stringify(message)}\n`);
    },
    close() {
      child.stdin.end();
      child.kill();
    },
    abort() {
      child.kill();
    },
  });
  return { readable, writable };
}

/**
 * Prefer a running `lux serve`: paseo's sessions then live in serve, so the Lux TUI
 * (`lux attach`) and anything else attached to it shares them. Without a serve, fall
 * back to a `lux-acp` child process, which needs nothing else running.
 */
export const connectLux: AcpConnector = () => {
  const serve = findServe();
  if (serve) return openServeStream(serve.acpUrl, serve.token);
  return spawnLuxAcp();
};

export function luxStatus(): { available: true; diagnostic: string } | { available: false; diagnostic: string } {
  const serve = findServe();
  if (serve) {
    return { available: true, diagnostic: `通过 lux serve (${serve.host}:${serve.port}) 接入，会话与 TUI 共享` };
  }
  const binary = resolveLuxAcp();
  if (binary) {
    return { available: true, diagnostic: `启动 lux-acp（${binary}）；没有在跑的 lux serve，会话不与 TUI 共享` };
  }
  return {
    available: false,
    diagnostic: "找不到 lux-acp：先装 Lux（npm install -g lux-code），或用 LUX_ACP_BIN 指定路径",
  };
}

export function luxProvider() {
  const registration = runAcpProvider({
    id: "lux",
    label: "Lux",
    description: "Lux coding agent (lux-code)：有 lux serve 就接它（会话共享），否则起 lux-acp",
    icon: "assets/lux.svg",
    connector: connectLux,
  });
  // A connector has no executable for the daemon to probe, so report readiness here:
  // it also tells the two paths apart (shared serve vs a per-session lux-acp).
  return { ...registration, status: async () => luxStatus() };
}
