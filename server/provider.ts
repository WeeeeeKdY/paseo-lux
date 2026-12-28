import { runAcpProvider } from "@getpaseo/plugin/server/acp";

/**
 * `lux-acp` is Lux's Agent Client Protocol endpoint over stdio (same engine as the
 * TUI, `lux --mode rpc` under the hood). The `lux-code` npm package installs it next
 * to `lux`; Paseo resolves it against the daemon's PATH and spawns one per session.
 */
export const LUX_ACP_COMMAND: readonly [string, ...string[]] = ["lux-acp"];

export function luxProvider() {
  return runAcpProvider({
    id: "lux",
    label: "Lux",
    description: "Lux coding agent (lux-code) over ACP",
    icon: "assets/lux.svg",
    command: LUX_ACP_COMMAND,
  });
}
