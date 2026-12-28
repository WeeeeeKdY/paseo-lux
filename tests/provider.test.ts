import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findSvgIconProblem } from "@getpaseo/plugin";
import { LUX_ACP_COMMAND, luxProvider } from "../server/provider.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("registers Lux as a provider that launches lux-acp", () => {
  const provider = luxProvider();
  assert.equal(provider.id, "lux");
  assert.equal(provider.label, "Lux");
  assert.equal(provider.icon, "assets/lux.svg");
  assert.deepEqual(provider.command, LUX_ACP_COMMAND);
  assert.deepEqual(provider.command, ["lux-acp"]);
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
