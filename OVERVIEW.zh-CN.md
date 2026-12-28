# Lux

把 Lux 作为 agent provider 接入 Paseo。Lux 会话在 Paseo 的输入框、时间线和授权弹窗里运行，
用的是 Lux 自己的模型、工具和扩展。

## 配置

在跑 Paseo daemon 的机器上装好 Lux CLI，让 `lux-acp` 在 daemon 的 PATH 里。`lux-code`
这个 npm 包会一起装上 `lux`、`lux-acp` 和 `lux-serve`。

开始会话前先用 `lux auth login <provider>` 或 API key 登录好模型提供方。Paseo 从 Lux 自己
的配置（`~/.lux/agent`）读模型和凭据。

## 怎么工作

Paseo 为每个会话启动一个 `lux-acp`。它通过 stdio 讲 Agent Client Protocol，底下驱动 Lux
引擎，所以不需要别的东西在跑：不用 `lux serve`，也不用开终端会话。

模型、思考档位和模式来自 `lux-acp` 对当前工作区报的内容，授权请求会以 Paseo 的授权弹窗
出现。

## 限制

- 需要 daemon 所在机器上有 `lux-acp`，找不到时 provider 显示为不可用。
- Lux 终端里正在跑的会话不会被接进来。Paseo 开的是新的 Lux 会话，由 Lux 存在它自己的
  会话目录里。
