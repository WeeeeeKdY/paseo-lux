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

Paseo starts `lux-acp` for each session. It speaks Agent Client Protocol over stdio and drives
the Lux engine underneath, so nothing else has to be running: no `lux serve` daemon and no
terminal session.

Models, thinking levels and modes come from what `lux-acp` reports for the workspace, and
permission requests appear as Paseo permission prompts.

## Limits

- Requires `lux-acp` on the daemon host; the provider is unavailable until it resolves.
- A session running in the Lux terminal is not attached or shown here. Sessions Paseo starts
  are new Lux sessions, stored by Lux in its usual session directory.
