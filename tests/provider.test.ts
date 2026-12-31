import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { findSvgIconProblem } from "@getpaseo/plugin";
import { findServe, luxProvider, luxStatus, resolveLuxAcp } from "../server/provider.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});

function agentDir(serve?: Record<string, unknown>): string {
  const dir = mkdtempSync(path.join(tmpdir(), "lux-plugin-test-"));
  if (serve) writeFileSync(path.join(dir, "serve.json"), JSON.stringify(serve));
  return dir;
}

test("registers Lux as an ACP provider with an icon", () => {
  const provider = luxProvider();
  assert.equal(provider.id, "lux");
  assert.equal(provider.label, "Lux");
  assert.equal(provider.icon, "assets/lux.svg");
  assert.equal(typeof provider.connect, "function");
});

test("the provider icon is a self-contained SVG", () => {
  const svg = readFileSync(path.join(root, "assets/lux.svg"), "utf8");
  // The daemon runs this same check on provider icon files at plugin start.
  assert.equal(findSvgIconProblem(svg), null);
});

test("the manifest points at an icon that exists", () => {
  const manifest = JSON.parse(readFileSync(path.join(root, "paseo-plugin.json"), "utf8"));
  assert.equal(manifest.id, "lux");
  assert.ok(existsSync(path.join(root, manifest.icon)), `${manifest.icon} is missing`);
});

test("finds a running lux serve and ignores a stale serve.json", () => {
  const live = agentDir({ pid: process.pid, port: 8790, host: "127.0.0.1" });
  process.env.LUX_CODING_AGENT_DIR = live;
  process.env.PI_CODING_AGENT_DIR = agentDir();
  assert.deepEqual(findServe(), {
    pid: process.pid,
    host: "127.0.0.1",
    port: 8790,
    acpUrl: "ws://127.0.0.1:8790/acp",
  });

  // 授权（P0-05 / 复审 §5.3）：serve.json 里的本机凭证要读出来带上，
  // 否则 PR 13 之后这条 WS 连接会被 401 拒。
  const withToken = agentDir({ pid: process.pid, port: 8790, host: "127.0.0.1", token: "tok-abc" });
  process.env.LUX_CODING_AGENT_DIR = withToken;
  assert.equal(findServe()?.token, "tok-abc");

  // A pid that is gone: the daemon crashed and left the file behind.
  process.env.LUX_CODING_AGENT_DIR = agentDir({ pid: 2147483647, port: 8790 });
  assert.equal(findServe(), null);
});

test("status prefers serve, then lux-acp, and names what is missing", () => {
  process.env.LUX_CODING_AGENT_DIR = agentDir({ pid: process.pid, port: 8790 });
  process.env.PI_CODING_AGENT_DIR = agentDir();
  const viaServe = luxStatus();
  assert.equal(viaServe.available, true);
  assert.match(viaServe.diagnostic, /lux serve/);

  process.env.LUX_CODING_AGENT_DIR = agentDir();
  process.env.LUX_ACP_BIN = "/opt/nonexistent/lux-acp";
  assert.equal(resolveLuxAcp(), "/opt/nonexistent/lux-acp");

  process.env.PATH = agentDir(); // no lux-acp anywhere
  delete process.env.LUX_ACP_BIN;
  assert.equal(resolveLuxAcp(), null);
  assert.deepEqual(luxStatus(), {
    available: false,
    diagnostic: "找不到 lux-acp：先装 Lux（npm install -g lux-code），或用 LUX_ACP_BIN 指定路径",
  });
});
