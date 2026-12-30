# Lux

Adds Lux to Paseo as an agent provider. Lux sessions run in the Paseo composer, timeline and
permission prompts like any other provider, using Lux's models, tools and extensions.

## Setup

Install the Lux CLI on the machine that runs the Paseo daemon so `lux-acp` is on its PATH.
The `lux-code` npm package installs `lux`, `lux-acp` and `lux-serve` together.

Sign in to the model providers Lux uses (`lux auth login <provider>`, or an API key) before
starting a session. Paseo reads models and credentials from Lux's own configuration in
`~/.lux/agent`.

## How it works

Two ways in, picked automatically on each connection:

- When a `lux serve` is running on the same machine (discovered through its `serve.json`), the
  provider connects to it. Paseo's sessions then live in serve, so they are the same sessions a
  terminal attached with `lux attach` or anything else on serve sees.
- Otherwise Paseo starts `lux-acp` for each session. It speaks Agent Client Protocol over stdio
  and drives the Lux engine underneath, so nothing else has to be running.

Models, thinking levels and modes come from what the connected Lux reports for the workspace,
and permission requests appear as Paseo permission prompts.

## Limits

- Requires `lux-acp` on the daemon host; the provider is unavailable until it resolves.
- Without a running `lux serve`, a session opened in the Lux terminal is not attached or shown
  here; with one, the two share sessions but only one client at a time can own the write side
  through serve's queue.
