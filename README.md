# paseo-lux

A [Paseo](https://paseo.sh) plugin that adds [Lux](https://github.com/WeeeeeKdY/lux-code)
(`lux-code`) as an agent provider.

## Install

```bash
npm install -g lux-code          # provides lux, lux-acp, lux-serve
paseo plugin install npm:@weeeeekdy/paseo-lux
paseo plugin ls                  # should say running
paseo provider ls                # Lux should be available
```

Or from a checkout of this repository:

```bash
paseo plugin install /absolute/path/to/paseo-lux
```

Requires Paseo 0.16 or later.

## How it works

The plugin registers one provider, `lux`, backed by Lux's stdio ACP entry point:

```ts
runAcpProvider({
  id: "lux",
  label: "Lux",
  icon: "assets/lux.svg",
  command: ["lux-acp"],
});
```

Paseo launches `lux-acp` per session and handles the ACP conversation. Nothing else needs to be
running — no `lux serve`, no terminal session.

## Files

| | |
| --- | --- |
| `paseo-plugin.json` | manifest: id `lux`, display name, icon, requirements |
| `index.server.ts` | `contribute(server)` → `server.registerProvider(...)` |
| `server/provider.ts` | the provider registration and the `lux-acp` command |
| `assets/icon.png` | plugin icon (512×512) |
| `assets/lux.svg` | provider icon, vector, `currentColor` |
| `tests/provider.test.ts` | checks the registration, the icon contract and the manifest |

## Tests

```bash
npm install
npm run typecheck
npm test
```
