# Deskfolk · 工位小镇

**简体中文** · [English](./README.en.md)

桌面端从空办公室开始。可以先管理 AI 接口，也可以先创建员工。点击员工工位，选择接口和模型后即可开始普通对话或项目工作。每位员工都有独立的提示词、技能、工具授权和会话记录。

**Windows x64** · **Vue 3** · **Three.js** · **Electron** · [MIT](LICENSE)

![离线演示中的 12 个工位、老板办公室、会议室与咖啡区](docs/office.png)

[第一次启动](#第一次启动) · [经营工位小镇](#经营工位小镇) · [接入本机 Codex](#接入本机-codex) · [项目架构](#项目架构) · [数据存储与迁移](#数据存储与迁移) · [开发与验证](#开发与验证)

## 第一次启动

建议使用 Windows x64、Node.js 24 和 npm 11。在 PowerShell 中运行以下命令。

```powershell
git clone https://github.com/Shuang-Liao/Deskfolk.git
cd Deskfolk
npm.cmd ci
npm.cmd run dev:desktop
```

### 管理接口与员工

顶部「AI 接口」始终可用，即使员工名册为空也能添加、导入、测试、编辑、停用和删除接口。员工的默认接口和模型可留空。两者可以按任意顺序配置。

1. 在「AI 接口」添加 DeepSeek、本机已登录的 Codex，或使用 Chat Completions / Responses 协议的兼容接口。模型 ID 以服务商实际开放的为准，多个 ID 用逗号分隔。连接和工具测试可能消耗额度。
2. 在「添加员工」选择岗位模板或完全自定义。分别填写基础信息、提示词，在 Skill 和 MCP 标签按需勾选。推荐项需手动启用。保存后创建一个工位，员工数量可超过 12。
3. 在「技能中心」按用途查看技能，也可从 GitHub 或本地导入带 SKILL.md 的目录。内置技能来自 [pm-skills](https://github.com/phuryn/pm-skills) 和 [anthropics/skills](https://github.com/anthropics/skills)，来源、版本和许可文件随技能保留。在「详情与定制」中可以调整公共分类，或为已启用该技能的员工保存专属副本。
4. 在「MCP 服务」连接 Streamable HTTP 服务或可信的本机 stdio 程序。编辑服务可更改服务分类。员工的 MCP 标签支持按服务筛选，再按工具用途展开。Skill 和 MCP 都支持搜索、只看已选以及逐项勾选。分类根据名称与描述等信息推断，不决定权限。
5. 点击工位或「员工名册 → 对话」创建会话。有默认接口时，新会话会预选员工的默认模型。未设置时需明确选择本次会话的接口与模型，选择不会回写员工资料。项目会话需选择本机目录。可从普通对话选择消息或生成摘要，预览后带入新项目会话。当前工作室支持独立员工，团队协作保留在演示版中。

停用接口会暂停相关会话。删除接口或更改服务地址、协议时，会提示确认受影响的员工和会话。确认后清除相关员工的默认接口，原会话保留为只读，不会将历史消息自动发给其他供应商。

### 从 CC Switch 导入接口

在桌面端打开「AI 接口 → 从 CC Switch 导入」。默认只读扫描当前用户目录下的 `.cc-switch/cc-switch.db`。使用自定义存储位置时，选择包含这个文件的目录。侧栏按来源应用分组，可搜索供应商或模型，点击模型数量即可核对或修改模型 ID。切换应用会保留勾选。核对后点「导入所选接口」。导入后可选择其中一个模型分别测试回复和工具调用。测试会向服务商发送固定的测试消息，可能消耗额度。

- Codex 的 API Key 配置会读取当前供应商地址、协议、默认模型和可识别的模型目录。官方登录项使用本机 Codex 当前登录，不复制账号令牌。选择 `default` 时以账号公布的默认模型为准。
- 「使用中」取自 CC Switch 当前供应商设置，优先读取同目录的 `settings.json`，缺失时使用数据库标记。仅导入直连配置，不会切换供应商或迁移路由与聚合规则。
- 识别部分声明 OpenAI 兼容协议的其他配置。原生 Anthropic、Gemini、未解析的环境变量及不完整配置会显示为不可导入。不会执行 CC Switch 中的脚本。导入时会按来源或名称、地址和协议识别已有连接并避免覆盖，也不会持续同步。
- 所有接口先预览，按勾选结果一次性写入本机。导入期间源配置变化、系统加密不可用或写入失败时整批回滚。

### 会话、技能与上下文

- 每次显示最近 40 条消息，可向前加载。重新生成会保留先前的回答。若上一轮调用过工具，重新执行前会提示核对，审批仍按当前授权处理。
- 仅在首次请求尚未收到响应时对网络异常和部分临时 HTTP 错误有限重试。中途断开后保留已生成内容和状态，避免自动重放工具。用量采用模型返回的计数，缺少计数时不显示。
- 上下文按约 48,000 tokens 估算，扣除提示词与工具定义。接近上限时，使用当前模型压缩早期对话，摘要会缓存，历史原文保留。摘要会额外消耗额度，实际限制取决于服务商和模型。
- 多个技能默认提供名称和简介，模型通过 `skill_read` 加载正文并用 `skill_reference` 读取资料。可在输入框中输入 `$create-prd` 等技能名指定短技能。单个短技能随提示词直接加载。技能详情会列出脚本运行时、部分依赖清单和缺失引用，不自动安装第三方包。

### 本地数据与授权

- 桌面数据保存在 Electron 用户目录的 studio.db。首次从旧版 v1 升级会备份为 studio-before-workspace.db，旧演示名册与真实员工分开保存。API Key 和 MCP 令牌通过 Electron safeStorage 加密，提示词、项目路径和对话记录保存在本地数据库，未做整库加密。
- 对话、已选技能内容和工具返回值可能发送至所选模型。项目工具可读取所选目录内的文本，写入需逐次批准。请仅选择适合该服务处理的项目。
- 本地 MCP 程序以当前用户权限启动，请核实程序和参数。仅当工具声明只读且手动标为可信，已授权员工才能免确认调用。变更服务连接、凭据或工具定义后需要重新授权。
- 导入技能不会执行脚本。执行 scripts/ 下的 Python 或 JavaScript 需逐次确认，要求本机 Codex 支持 Windows MXC 沙箱及对应运行时。使用临时只读技能副本，禁用网络，限时 30 秒。

## 旧版演示与操作说明

以下说明适用于浏览器演示或使用 `npm.cmd run dev:desktop -- --deskfolk-demo` 启动的旧版桌面演示。

只想预览 3D 场景时，安装根目录依赖后直接运行 `npm.cmd run dev`，打开 Vite 输出的地址即可。浏览器支持离线模拟、员工编辑和显示设置。连接本机 Codex 需要桌面应用。

首次启动进入**离线模拟**，无需 Codex 账号。按 **T** 发布示例任务，按 **Tab** 定位前端工程师夏柠，靠近后按 **E** 提交测试。再到许诺的工位复核，回老板办公室验收或退回。演示任务只在当前运行期间有效。

| 操作 | 按键 |
| --- | --- |
| 切换微缩全景与第一人称 | F |
| 移动、加速、释放鼠标 | WASD、Shift、Esc |
| 查看名册、操作附近工位 | Tab、E |
| 打开任务台、召集会议、切换标签 | T、M、H |

## 经营工位小镇

点击右上角「小镇」查看动态、成长、商店和成就。点工位或靠近后按 E 可以问进度、送咖啡、鼓励和打招呼。每位同事每天每项首次互动增加 1 点默契和 5 点经验。每 20 点经验升一级，先学专注，再选带教或精算。

在「动态」输入一条模拟需求，或接下缺陷、性能优化和会议事件。小镇会按关键词分派岗位并模拟交接，验收可得 25 金币。模拟过程不会生成代码或调用模型。用金币添置窗台花园、阅读角，或扩建入口外的观景露台。进度保存在本机，连续交付按本地自然日计算。

真实协作需要在 Codex 工作台选择主管、勾选「团队协作」并主动发送。实际分工取决于项目权限、岗位配置和 Codex 支持，可能增加额度消耗。本机发起的任务在应用观察到一轮成功完成时奖励 60 金币，按会话和轮次去重。打开历史会话不发奖。

Deskfolk 0.3.0 桌面版使用独立的应用数据目录，不会跨目录读取 PHM AI Studio 的旧存档。当前目录或浏览器同源下的旧存档会在首次初始化时导入。自定义岗位请按示例将文件名和 TOML 的 name 同步更新为 deskfolk- 前缀。

## 接入本机 Codex

1. 在仓库根目录运行 `npm.cmd ci --prefix tools` 安装锁定版本的 Codex CLI。使用自己的账号在本机登录 Codex，然后重启工作室。
2. 在设置中选择「切换到真实 Codex」，按 **T** 打开工作台，选择 [examples/workspace](examples/workspace) 目录。预期显示 **12 / 12 份岗位配置**。
3. 选择测试工程师，保持只读，发送「请根据 README.md 给出三条能验证任务看板的测试用例」。这会使用你的 Codex 账号和额度。
4. 查看工位屏幕或按 **E** 打开详情。只有真实返回的子任务与岗位匹配后，对应工位才显示关联。配置了 12 个岗位不代表同时运行 12 个任务。

### 用自己的项目

选择可信项目的根目录，其中需要有 `AGENTS.md`。主管席可以独立使用。要为专门岗位派工，可参考[示例配置](examples/workspace/.codex/agents)在项目的 `.codex/agents/` 下增加对应 TOML 文件。请逐个审阅并合并已有配置。示例中的 12 个岗位都设为只读。

工作台按所选目录列出当前账号最近的会话。一次跟踪一个主会话和它的直接子任务。工作室发起的任务支持追加和中断，外部会话的消息进入原会话队列，实际执行以原客户端为准。

> 真实任务会使用所选项目及本机 Codex 权限。开启写入前请检查目录、指令和待执行命令。中断不会撤销已写入的文件。应用会记住模式、所选目录和会话关联，Codex 自行管理登录和历史。分享截图前请检查路径、命令与输出。

## 项目架构

浏览器预览和 Electron 桌面应用共用一套 Vue 界面和 Three.js 场景。启动时，[main.ts](src/main.ts) 等待存储初始化完成，把数据和适配器注入 Vue，再挂载 [App.vue](src/App.vue)。根组件只渲染 [StudioView.vue](src/views/StudioView.vue)，场景、工具栏和各业务面板在视图层组合。

```mermaid
flowchart TD
  Entry["index.html → src/main.ts"] --> Storage["openStorage()"]
  Entry --> Root["App.vue → StudioView.vue"]
  Root --> UI["components/"]
  Root --> Logic["composables/"]
  UI --> Logic
  Logic --> Scene["useScene → scene/engine.ts → Three.js"]
  Logic --> Data["useStorage → StorageAdapter"]
  Storage -.-> Data
  Data --> Web["Web · indexedDb.ts → IndexedDB"]
  Data --> Preload["Electron · preload.cjs"]
  Logic --> Live["useLive → services/codex.ts"]
  Live --> Preload
  Preload --> IPC["ipc/index.cjs"]
  IPC --> Staff["repositories/employee.cjs"]
  Staff --> DB[("studio.db")]
  IPC --> Codex["codex/studio.cjs"]
  Codex --> Sessions["repositories/session.cjs"]
  Sessions --> DB
  Codex --> RPC["rpc.cjs → Codex app-server"]
```

### 目录与职责

| 路径 | 职责 |
| --- | --- |
| [index.html](index.html)、[src/main.ts](src/main.ts)、[src/App.vue](src/App.vue) | 页面容器、启动与依赖注入、根组件。全局样式在 [style.css](src/style.css) |
| [src/views/](src/views) | `StudioView` 协调当前面板、员工选择、任务动作、场景定位及提示 |
| [src/components/](src/components) | `layout/` 放顶栏、工具栏和面板外壳，`scene/` 放画布和场景控件，`staff/` 放名册、详情和编辑器，`task/` 放模拟任务，`settings/` 放设置和帮助，`panels/` 放小镇、咖啡区和 Codex 工作台 |
| [src/composables/](src/composables) | 封装 Vue 状态、交互和生命周期。各模块分工见下表 |
| [src/scene/](src/scene) | `engine.ts` 组装场景，管理动画帧和资源释放。`renderer.ts` 负责灯光、画质和尺寸，`camera.ts`、`controls.ts`、`layout.ts` 负责视角、移动、碰撞和空间坐标 |
| [src/scene/models/](src/scene/models)、[helpers/](src/scene/helpers) | 模型包括房间、工位、家具和人物。辅助函数负责几何体、材质、纹理、标牌和屏幕绘制 |
| [src/services/](src/services) | `storage/` 负责选择适配器、导入旧数据和操作 IndexedDB。`codex.ts` 封装桌面命令和状态订阅 |
| [src/types/](src/types)、[constants/](src/constants)、[utils/](src/utils) | 分别定义类型契约、岗位和演示常量，以及员工校验、工位状态推导、会话显示转换等纯函数 |
| [electron/main.cjs](electron/main.cjs)、[preload.cjs](electron/preload.cjs)、[ipc/](electron/ipc) | 主进程创建窗口、打开数据库和处理授权。沙箱预加载脚本只暴露指定方法，IPC 处理器检查调用窗口、主框架和页面地址 |
| [electron/database/](electron/database)、[repositories/](electron/repositories) | 管理 SQLite 连接、事务和版本迁移。`employee.cjs` 处理员工、工位、偏好与小镇存档，`session.cjs` 处理项目、会话关联和上次选择 |
| [electron/codex/](electron/codex) | `studio.cjs` 管理项目校验、角色、派工、会话和事件。`rpc.cjs` 定位 CLI 并通过标准输入输出与 `codex app-server` 通信。`terminal.cjs` 检查终端和沙箱 |
| [examples/workspace/](examples/workspace)、[tools/](tools) | 提供示例项目和 12 份只读岗位配置。独立的 npm 依赖目录用于安装 Codex CLI |
| [tests/](tests)、[docs/](docs) | 存储、桥接和桌面交互测试，以及 README 使用的截图 |
| [package.json](package.json)、[vite.config.ts](vite.config.ts)、[tsconfig.json](tsconfig.json)、[package.mjs](package.mjs) | 配置脚本、依赖、前端和类型规则。桌面打包脚本收集 `dist/`、`electron/`、图标、运行依赖和 CLI，输出到 `release/` |

### 界面如何更新

| 模块 | 状态与调用关系 |
| --- | --- |
| `useTeam`、`useStorage` | 按工位顺序加载员工，按员工 ID 保存编辑。`useStorage.ts` 中的 `usePreferences` 封装偏好写入 |
| `town.ts`、`StaffInteraction` | 管理协作项目、金币、技能、装饰与每日默契。`useTownStorage` 恢复进度并监听后续修改 |
| `useDemoTask` | 在内存中管理发布、测试、复核、退回、验收和会议。重置模拟任务会保留员工资料和设置 |
| `useStudioMode`、`useLive` | 前者切换模式并管理桌面订阅的生命周期，后者共享连接、主会话、子任务和各工位的屏幕状态 |
| `useScene`、`useKeyboard` | 将人员、任务状态和屏幕内容同步给 `createWorld()`，处理视角、画质、定位和快捷键 |
| `usePanel`、`useToast` | 管理面板、选中工位、场景暂停与临时提示 |

**编辑员工**时，`StaffEditor` 发出保存事件，`StudioView` 调用 `useTeam.saveMember`，再由适配器执行 `updateEmployee`。形象变化时只替换对应工位的人物。编辑演示岗位不会修改真实 Codex 岗位配置。

**真实派工**时，`CodexPanel` 通过 `useLive` 调用桌面桥。主进程检查项目和权限，再通过 RPC 调用本机 Codex。返回的状态经 `deskfolk:state` 推送给界面，由 `buildScreens` 和 `getStations` 转成屏幕内容和工位状态。浏览器预览只运行模拟流程。

## 数据存储与迁移

[存储入口](src/services/storage/index.ts) 根据预加载桥的能力自动选择实现。组件和业务逻辑共用 [StorageAdapter](src/types/storage.ts)，无需判断运行环境。

| 运行环境 | 选择条件 | 保存位置 |
| --- | --- | --- |
| Vite 浏览器预览 | 普通网页没有桌面桥 | [原生 IndexedDB](src/services/storage/indexedDb.ts) 的 `deskfolk` 数据库，按浏览器用户和网页来源隔离 |
| Electron 桌面应用，含开发启动和打包版本 | 存在 `window.studio.storage` | [预加载桥](electron/preload.cjs) → IPC → 主进程内置 `node:sqlite`，数据库文件为 `app.getPath('userData')/studio.db` |

两端数据独立，**不会自动同步**。更换浏览器、主机名或端口可能看到另一份数据。清除站点数据会删除对应的浏览器存储。Web 端只通过 IndexedDB API 访问数据，不依赖浏览器内部使用哪种数据库引擎。桌面桥缺失或 SQLite 发生错误时会显示错误，避免悄悄把数据写到另一处。

### 统一异步接口

| 方法 | 行为 |
| --- | --- |
| `load()` | 返回按工位排序的员工和偏好。空库返回 `null` |
| `initialize(seed)` | 在事务中再次检查是否为空，首次写入 12 名员工、工位关系和初始偏好。多个标签页同时打开时保留先提交的数据 |
| `updateEmployee(id, person)` | 按稳定 ID 更新单名员工的姓名、演示岗位和形象，保持工位关系 |
| `saveTown(progress)` | 在一次事务中保存小镇进度，包括互动奖励与员工默契 |
| `setPreference(key, value)` | 单独保存布尔值。支持 `live`（真实模式）、`tags`（工位标签）和 `high`（高清渲染）。未设置画质时按渲染设备选择默认值 |

组件通过 `useStorage()` 获取已初始化的适配器。保存失败时，界面会提示本次修改仅在当前运行期间有效。新增持久化能力时，先更新接口和类型，再补齐两端实现、迁移和对应测试。

### 数据模型与边界

| 数据 | IndexedDB | SQLite |
| --- | --- | --- |
| 员工和工位 | `employees` 以 `id` 为主键，`slot` 为唯一索引 | `employees` 保存资料，`workstations.employee_id` 唯一关联员工。工位编号为 0–11 |
| 模式和显示偏好 | `preferences` 按键保存 | `preferences` 按键保存 |
| 小镇进度和默契 | `town` 保存一份快照 | `town_progress` 以 JSON 保存同一份快照 |
| 项目、会话与选择 | 浏览器无本地派工功能 | `projects` 保存项目路径，`codex_sessions` 保留最近 200 条工作室创建的会话关联、工位和读写标记，`studio_selection` 记录当前项目和跟踪会话 |
| 版本管理 | 数据库版本与 `onupgradeneeded` | `schema_migrations` 记录已应用的 [SQL 迁移](electron/database/migrations)。连接开启外键和 WAL |

跟踪外部会话不会赋予工作室会话所有权。项目与权限记录由主进程管理，渲染进程没有通用 SQL 接口。Codex 自行管理登录和完整会话历史。基础示例任务、会议和演示日志仅保留在内存中。小镇中的协作项目和交接记录随小镇进度保存。

### 从旧版本升级

1. 首次打开空库时，[迁移代码](src/services/storage/legacy.ts) 读取当前环境的 `localStorage` 键 `deskfolk-team`（兼容 `phm-team`）和 `studio-live`。同时导入 `deskfolk-town-v1` 的小镇进度和 `studio-bond-v1-<工位编号>` 的默契记录。没有旧资料时使用默认员工与离线模式。
2. 桌面主进程在首次初始化会话选择时读取用户目录下的 `codex-studio.json`。显式的 `watchId: null` 表示已退出跟踪。旧版缺少这个字段时，尝试恢复同项目最近的关联会话。
3. 迁移成功后只读写新库，旧键和文件原样保留。导入失败会回滚对应事务。若启动报告旧资料格式错误，请先备份并修复提示中的旧数据，再重新启动。

### 如何核对存储结果

- **浏览器**　运行 `npm.cmd run dev`，改一名员工的姓名并按 **H** 切换工位标签，刷新同一地址。姓名和标签状态应保留。在浏览器开发者工具的「应用 → IndexedDB → deskfolk」中查看 `employees` 和 `preferences`。
- **桌面端**　在桌面应用中保存另一组资料和设置，退出后重新打开，确认能恢复。主进程在同一个用户数据目录中写入 `startup.log` 和 `studio.db`。需要离线检查数据库时，先完全退出应用。
- **两端隔离**　再次刷新原浏览器地址，应仍然显示浏览器中保存的姓名。旧 `localStorage` 值即便保留，也不会覆盖新库里的记录。

## 开发与验证

| 命令 | 用途 |
| --- | --- |
| `npm.cmd run dev` | 用 Vite 调试浏览器中的离线场景 |
| `npm.cmd run test:storage` | 在临时目录和独立浏览器环境验证 SQLite、Electron IPC、IndexedDB、迁移与并发初始化，无需构建 |
| `npm.cmd run test:town` | 检查小镇奖励、员工互动与存档恢复。桌面交互部分需要已有的前端构建产物 |
| `npm.cmd run test:bridge` | 使用模拟事件检查会话、权限、终端探测和示例岗位 |
| `npm.cmd test` | 构建后运行 Electron 交互测试，使用临时用户目录 |
| `npm.cmd run package` | 先安装 tools 依赖，再生成 Windows x64 程序与 ZIP，输出到 release 目录 |

存储测试使用 Node.js 24、项目安装的 Electron 和本机 Chrome。如仅安装了 Edge，可先在 PowerShell 设置 `$env:DESKFOLK_BROWSER = 'msedge'`。测试不会打开日常使用的工作室数据库，也不需要登录 Codex。

仓库提供源码和演示配置，第三方依赖保留各自的许可证。
