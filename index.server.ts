import type { PluginServerContext } from "@getpaseo/plugin/server";
import { luxProvider } from "./server/provider";

export default function contribute(server: PluginServerContext) {
  server.registerProvider(luxProvider());
  return () => {};
}
