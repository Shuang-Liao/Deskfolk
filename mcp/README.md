# PHM AI Studio MCP 服务

这里是 Codex、DeepSeek Harness（dsh）和其他 MCP 客户端启动的独立 stdio 服务。入口为 [server.cjs](./server.cjs)，只使用 Node 内置模块。客户端需要注册一次这个服务。任务由本机 Studio 执行，关闭客户端不会解散团队。

## 推荐接入方式

1. 打开包含团队任务功能的 Windows 版 Studio。进入「AI 接口」启用至少一个模型，再到「团队任务 → 外部接入与默认模型」选好默认模型。
2. 填入客户端名称，点击「生成连接配置」。每个客户端单独配对，方便分别撤销。切换标签选择目标格式，复制配置后妥善保存。凭据仅显示一次。
3. 按下表注册服务。使用界面生成的完整配置时，客户端直接使用 Studio 自带的 Electron 运行时，无需另装 Node、npm 包或全局命令。
4. 刷新客户端 MCP 列表或重启客户端。先查询 `studio_catalog` 查看启用的模型。第一次实际调用会启动或复用托盘中的 Studio。仅列出工具不会启动它。

| 客户端 | 注册位置 | 占位示例 |
|---|---|---|
| Codex | 把 TOML 合并进当前用户的 `~/.codex/config.toml`，已有同名表时更新该表 | [codex.example.toml](./codex.example.toml) |
| dsh | 将一个 YAML 条目加入当前配置的插件列表，保留原有条目 | [dsh.example.yml](./dsh.example.yml) |
| 支持 mcpServers 的客户端 | 合并 JSON 中的 `mcpServers.studio` | [mcp.example.json](./mcp.example.json) |

参考 [Codex MCP 配置](https://developers.openai.com/codex/mcp/) 和 [DeepSeek Harness MCP 客户端说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/mcp/mcp-client/README.md)。配置中含本机凭据，请勿提交到代码库、聊天记录或公开工单。

## 单独使用这个目录

也可以只复制整个 `mcp/` 文件夹，在本机用 Node.js 20 或更高版本运行。无需执行依赖安装。已装有 Studio 并配对时，可参考上面的三个示例，把脚本路径、应用路径和令牌改为自己的实际值。

- `command` 使用 Node 可执行文件的绝对路径，或 PATH 中的 `node`。
- `args` 首项为本目录下 `server.cjs` 的绝对路径。可继续传入 Studio 用户数据目录、桌面可执行文件和该程序需要的启动参数。源码版请使用 Studio 自动生成的参数。
- `STUDIO_MCP_TOKEN` 是给这个客户端生成的访问凭据。
- `STUDIO_USER_DATA` 可覆盖默认的 `%APPDATA%/Deskfolk`。该目录与已配对实例一致时才能连接。
- `STUDIO_EXE` 是已安装版的桌面程序绝对路径，供未运行时启动。缺省时仍可连接已运行的实例。
- 命令行传入的目录和程序路径优先于环境变量。使用独立 Node 时无需 `ELECTRON_RUN_AS_NODE`。

可选的本机命令安装方式是在仓库根目录使用 `npm install -g ./mcp --ignore-scripts`。该方式提供 `phm-ai-studio-mcp` 命令，仍需单独注册和配对。Windows 上推荐直接配置 Node 或 Studio 生成的可执行文件路径，避免客户端不支持启动命令脚本。

### 自检

在仓库根目录运行下列命令。测试不需要个人令牌或模型，也不启动 Studio。

```powershell
node --test mcp/test.cjs
```

直接运行 `node mcp/server.cjs` 会等待标准输入中的 JSON-RPC 消息。正常启动时没有欢迎信息。

## 第一次派工

可在接入后的客户端输入以下指令。

> 用 Studio 查询本机可用模型和技能。请组建产品经理和测试工程师团队，先分析订单退款需求，再整理对应的测试用例。无需访问文件。提交后告诉我任务编号，等待我在 Studio 授权。交付后取回两人的结果，汇总并提请我验收。

| 工具 | 用途 |
|---|---|
| `studio_catalog` | 查询模型、已有员工和资源 |
| `studio_search_resources` | 用 query 查询本地与 GitHub，再用 repo 查询安装候选。只使用公开关键词 |
| `studio_submit_task` | 提交角色、分工、可选安装清单与工作目录，等待 Studio 用户批准 |
| `studio_list_tasks` | 重连后找回当前客户端的任务 |
| `studio_get_task` | 查询版本、进度、阻塞原因与用户返工意见 |
| `studio_get_results` | 分页获取成员成果和文件变化 |
| `studio_assign` | 给现有成员追加工作或返工 |
| `studio_request_review` | 提交汇总，等待用户最终确认。可用 `replacements` 数组指定补交关系，每项用 `previous` 和 `replacement` 填同一成员旧分工与已交付新分工的 key，旧记录保留且不重复统计 |
| `studio_stop_work` | 停止未完成的工作，保留团队与已写入成果 |

首次提交可用以下参数。引用资源时使用 `studio_catalog` 返回的 ID。分工依赖引用同任务内的分工 key。

```json
{
  "requestId": "refund-01",
  "goal": "分析退款需求并设计用例",
  "workspace": null,
  "members": [
    {"key":"pm","role":"产品经理"},
    {"key":"qa","role":"测试工程师"}
  ],
  "assignments": [
    {"key":"spec","member":"pm","instruction":"归纳退款规则"},
    {"key":"tests","member":"qa","instruction":"给出边界用例","dependsOn":["spec"]}
  ]
}
```

同一请求重试要复用原 `requestId`。追加、提请验收和停止需要传 `taskId`、最新 `revision` 和新的 `requestId`。只能由用户在 Studio 确认结束。客户端连接配置失效时，在「团队任务」中核对状态，撤销旧配对并重新生成。撤销会停止旧客户端的工作，保留记录。

## 给角色分配技能和工具

先调用 `studio_catalog`。成员的 `modelRef` 使用返回的模型引用，省略则使用默认模型。`skills` 填技能数字 ID 数组，`tools` 填工具的完整 `ref` 数组。只有缺少合适的本地资源时才查询 GitHub。

1. 调用 `studio_search_resources`，例如传入 `{"kind":"skill","query":"test planning"}`。查询词会发往 GitHub，请勿包含项目私有信息。
2. 选定仓库后，用同一工具传入 `kind` 和 `repo`（格式为 `owner/name`）。可选类型为 `skill`、`exe`、`npm`、`pypi`。后两者还需提供 `packageName` 和 `bin`。核对来源、版本和用途，从 `choices` 中取出 `candidate`。候选限当前客户端使用，最长保留 30 分钟，重启 Studio 后需重查。
3. 在派工请求中增加 `"installs":[{"candidate":"替换成候选编号","members":["qa"],"purpose":"检查退款边界条件"}]`。安装 MCP 服务还要在该条目中写明 `tools`，填服务公开的工具原名数组。一次任务最多申请 8 项。
4. 用户在 Studio 一次确认分工和安装清单。验证成功后按岗位分配，公共库保留资源。后续任务需要重新授权。第三方程序以当前系统用户的权限执行，Studio 内置文件操作的目录限制不能隔离第三方程序。
