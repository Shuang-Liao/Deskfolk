# PHM AI Studio · 数字员工工作室

**简体中文** · [English](./README.en.md)

在一间能走进去的 3D 办公室里跟进研发任务。点工位看最近的输出，走到员工身边查看执行记录，或在主管席打开本机 Codex 会话。

**Windows x64** · **Vue 3** · **Three.js** · **Electron** · [MIT](LICENSE)

![离线演示中的 12 个工位、老板办公室、会议室与咖啡区](docs/office.png)

## 第一次启动

建议使用 Windows x64、Node.js 24 和 npm 11。在 PowerShell 中运行以下命令。

```powershell
git clone https://github.com/Shuang-Liao/PHM-AI-Studio.git
cd PHM-AI-Studio
npm.cmd ci
npm.cmd run build
npm.cmd start
```

首次启动进入**离线模拟**，无需 Codex 账号。按 **T** 发布示例任务，按 **Tab** 定位前端工程师夏柠，靠近后按 **E** 提交测试。再到许诺的工位复核，回老板办公室验收或退回。演示任务只在当前运行期间有效。

| 操作 | 按键 |
| --- | --- |
| 切换微缩全景与第一人称 | F |
| 移动、加速、释放鼠标 | WASD、Shift、Esc |
| 查看名册、操作附近工位 | Tab、E |
| 打开任务台、召集会议、切换标签 | T、M、H |

## 接入本机 Codex

1. 在仓库根目录运行 `npm.cmd ci --prefix tools` 安装锁定版本的 Codex CLI。使用自己的账号在本机登录 Codex，然后重启工作室。
2. 在设置中选择「切换到真实 Codex」，按 **T** 打开工作台，选择 [examples/workspace](examples/workspace) 目录。预期显示 **12 / 12 份岗位配置**。
3. 选择测试工程师，保持只读，发送「请根据 README.md 给出三条能验证任务看板的测试用例」。这会使用你的 Codex 账号和额度。
4. 查看工位屏幕或按 **E** 打开详情。只有真实返回的子任务与岗位匹配后，对应工位才显示关联。配置了 12 个岗位不代表同时运行 12 个任务。

### 用自己的项目

选择可信项目的根目录，其中需要有 `AGENTS.md`。主管席可以独立使用。要为专门岗位派工，可参考[示例配置](examples/workspace/.codex/agents)在项目的 `.codex/agents/` 下增加对应 TOML 文件。请逐个审阅并合并已有配置。示例中的 12 个岗位都设为只读。

工作台按所选目录列出当前账号最近的会话。一次跟踪一个主会话和它的直接子任务。工作室发起的任务支持追加和中断，外部会话的消息进入原会话队列，实际执行以原客户端为准。

> 真实任务会使用所选项目及本机 Codex 权限。开启写入前请检查目录、指令和待执行命令。中断不会撤销已写入的文件。应用会记住模式、所选目录和会话关联，Codex 自行管理登录和历史。分享截图前请检查路径、命令与输出。

## 开发与验证

| 命令 | 用途 |
| --- | --- |
| `npm.cmd run dev` | 用 Vite 调试浏览器中的离线场景 |
| `npm.cmd run test:bridge` | 使用模拟事件检查会话、权限、终端探测和示例岗位 |
| `npm.cmd test` | 构建后运行 Electron 交互测试，使用临时用户目录 |
| `npm.cmd run package` | 先安装 tools 依赖，再生成 Windows x64 程序与 ZIP，输出到 release 目录 |

场景和人物由 [Three.js 代码](src/scene/engine.ts)绘制。[Vue 界面](src/views/StudioView.vue)通过 [Electron 主进程](main.cjs)与[本地 Codex 桥接模块](codex/studio.cjs)通信。仓库提供源码和演示配置，第三方依赖保留各自的许可证。
