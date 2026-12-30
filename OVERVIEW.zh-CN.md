# Lux

把 Lux 作为 agent provider 接入 Paseo。Lux 会话在 Paseo 的输入框、时间线和授权弹窗里运行，
用的是 Lux 自己的模型、工具和扩展。

## 配置

在跑 Paseo daemon 的机器上装好 Lux CLI，让 `lux-acp` 在 daemon 的 PATH 里。`lux-code`
这个 npm 包会一起装上 `lux`、`lux-acp` 和 `lux-serve`。

开始会话前先用 `lux auth login <provider>` 或 API key 登录好模型提供方。Paseo 从 Lux 自己
的配置（`~/.lux/agent`）读模型和凭据。

## 怎么工作

两条路，每次连接时自动选：

- 本机有在跑的 `lux serve`（通过它的 `serve.json` 发现）就连它。这时 Paseo 的会话就在
  serve 里 —— 和终端里 `lux attach` 接上的、以及任何连着 serve 的客户端看到的是同一条会话。
- 没有 serve 时，Paseo 为每个会话启动一个 `lux-acp`。它通过 stdio 讲 Agent Client Protocol，
  底下驱动 Lux 引擎，所以不需要别的东西在跑。

模型、思考档位和模式来自连上的 Lux 对当前工作区报的内容，授权请求会以 Paseo 的授权弹窗
出现。

## 限制

- 需要 daemon 所在机器上有 `lux-acp`，找不到时 provider 显示为不可用。
- 没有 `lux serve` 时，Lux 终端里正在跑的会话不会被接进来。有 serve 时两边共享会话，
  但写入要经过 serve 的每会话单写者队列排队。
