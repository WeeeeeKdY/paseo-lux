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

The plugin registers one provider, `lux`, with an ACP connector that picks a transport per
connection:

1. **A running `lux serve`** (read from `<agentDir>/serve.json`, pid checked): connect to its
   `/acp` WebSocket. Paseo's sessions are then held by serve — the same sessions a terminal
   attached with `lux attach` sees, so both clients share them.
2. **Otherwise** spawn `lux-acp` (stdio ACP) per session. Nothing else has to be running.

The provider's `status` diagnostic says which path it took (serve's host:port, or the
`lux-acp` binary it found).

## Files

| | |
| --- | --- |
| `paseo-plugin.json` | manifest: id `lux`, display name, icon, requirements |
| `index.server.ts` | `contribute(server)` → `server.registerProvider(...)` |
| `server/provider.ts` | provider registration, serve discovery, the ACP connector |
| `assets/icon.png` | plugin icon (512×512) |
| `assets/lux.svg` | provider icon, vector, `currentColor` |
| `tests/provider.test.ts` | checks the registration, the icon contract and the manifest |

## Tests

```bash
npm install
npm run typecheck
npm test
```
