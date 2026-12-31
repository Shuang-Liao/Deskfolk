# Deskfolk · 工位小镇

**简体中文** · [English](./README.en.md)

**外部 AI 接入**　[独立 MCP 服务与客户端配置](./mcp/README.md) · [完整方案](./docs/mcp-plan.md) · [开发进度](./docs/mcp-progress.md)

要让 Codex、dsh 等客户端调用 Studio，请进入「团队任务 → 外部接入与默认模型」生成专用配置。项目根目录的 `mcp/` 可单独使用，免装 npm 依赖。原有「MCP 服务」页继续管理员工可调用的第三方工具。

运行 `npm.cmd run dev:desktop` 打开桌面应用。首次进入带城市天际线的 3D **AI 工作室**，左上角的「主题」菜单列出 **AI 工作室**、**工位小镇** 下的 **松野谷** 和 **月灯港**，以及个人主题。下次启动会沿用上次的选择。

所有主题共用员工、对话、任务和进度。新用户从空办公室开始，点击「添加员工」创建工位。员工和 AI 接口可以按任意顺序配置。

**Windows x64** · **Vue 3** · **Three.js** · **Electron** · [MIT](LICENSE)

![离线演示中的 12 个工位、老板办公室、会议室与咖啡区](docs/office.png)

[第一次启动](#第一次启动) · [经营工位小镇](#经营工位小镇) · [接入本机 Codex](#接入本机-codex) · [项目架构](#项目架构) · [数据存储与迁移](#数据存储与迁移) · [开发与验证](#开发与验证)

点击人物、工位或「员工名册 → 互动与对话」，在右侧面板里直接提问、送咖啡或问进度。员工各自保留提示词、技能、工具授权和会话记录。

在「员工名册」中点对应员工的删除按钮，核对姓名和岗位后确认。删除会移除工位、解除技能和工具授权。个人对话保留在本机，不再显示。历史团队成果仍可从「团队任务」查看。员工正在回复消息或参与尚未结束的团队任务时，需要先停止对话或结束该任务。

## 语言与主题

在「工作室设置」里切换简体中文或 English。桌面版点「创建示例」→「打开目录」，编辑图片和配色，再点「刷新」即可换肤。个人主题单独保存在本机，换肤不影响进度。

[主题制作规范](themes/README.md) · [花信街示例](examples/themes/blossom) · [设置预览](docs/themes.png)

## 从办公室走到溪桥街

![溪桥街、两座木桥和喷泉广场](docs/street.png)

点底部「溪桥街」或在第一人称从中央过道向正门走。用 WASD 或方向键移动，Shift 加速，靠近店门按 E 或点击屋顶进入室内。点击店主走近交谈，走到门垫或点「出门」回街上。滚轮以鼠标为中心缩放，右键拖动地图，点百分比复位。走到蓝顶工作室正门即可返回，Esc 可以关闭对话或回办公室。

- 在委托所找小禾查看模拟委托，或打开工作台。
- 找木匠松叔购买家具和扩建露台。
- 在邮局找阿信记录本机待办、查看员工位置。
- 找咖啡师莓莓开启 5、25 或 45 分钟专注计时。计时结束会在应用内提醒。

![进门后的委托所](docs/interior.png)

[查看与小禾交谈的画面](docs/guild.png) · [查看林场婚礼](docs/wedding.png) · [查看全局地图与面板样式](src/styles/)

## 杉风林场和林间小屋

![杉风林场](docs/grove.png)

从上街向西走，或点「杉风林场」。按 M 看全图。西北角的小屋可以休息和制作，东侧小路通往湖畔。

- **采集**　0 自动选工具，1 镰刀、2 铁镐、3 斧头。点目标会走近并连续挥动，也能在附近按 E 或空格。移动可以中断。每击消耗 1 体力，镰刀一次割一片，矿石需要两击，树需要三击。
- **经营**　按 I 打开背包。交付当日收购单赚 15 金币，或用材料升级工具、缝远足包、做戒指。鲜鱼能烤来吃，恢复 12 体力。选择「休息到明天」推进游戏日，回满体力。草、矿石、树分别在 1、2、3 天后长回。休息不会改变办公室的真实计时。
- **居民**　四位店主各有偏好和请求。每天可以聊天、送一份礼物。6 心可表白，10 心且在不同日子完成两次约会后，用 4 木材、6 铁矿、4 纤维做戒指求婚。最早次日到林场北边的花拱门确认誓言。
- **婚后**　伴侣每日带来一份喜欢的物品。在林场同行时，每次采集额外获得一份材料。可在居民页切换同行，也可以交谈后确认结束关系。

![月灯港的林场与伴侣](docs/moongrove.png)

## 湖畔钓鱼与星岩谷

![松野谷的湖畔、渔屋与南北栈桥](docs/lake.png)

走过木匠铺往东出镇，也可以点「探险 · 湖畔钓鱼」或按 G。按 M 切换全览和跟随视角，点地标自动前往，按 B 看图鉴，Esc 逐层返回。在左上角「主题」菜单中选择「松野谷」或「月灯港」可切换昼夜画风。角色位置、鱼竿、图鉴与小镇金币共用，切换时不会重置。

- 点击北栈桥或南栈桥，走到钓点后自动抛竿。也可自己走到桥上按 E。等咬钩后，指针进入绿色区域时按 E 或点「收竿」。每座桥各有三种鱼，图鉴会记住数量和最长纪录。
- 两座桥都有收获后，去渔屋找阿屿领称号和金币。湖边可采集松果和蕨叶。
- 湖畔西南石门通往星岩谷。沿木梯探索山谷上下两层，集齐四种矿石去矿洞工坊打造晶石鱼竿，扩大收竿的绿色区域。

![月灯港画风下的星岩谷](docs/moonridge.png)

场景底图和采集物图集由图像生成工具创作。人物、寻路、鱼竿、浮漂与环境动效由游戏代码实现。探索记录保存在本机。运行 `npm.cmd run test:explore` 和 `npm.cmd run test:life` 检查街道、钓鱼、采集、画风切换和读档。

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

1. 选择「AI 接口 → 手动新增」。可以选「自定义」，填写名称、接入方式、Base URL、API Key 和模型，也可使用预设添加 DeepSeek、本机已登录的 Codex，或使用 Chat Completions / Responses 协议的兼容接口。模型 ID 以服务商实际开放的为准，多个 ID 用逗号分隔。连接和工具测试可能消耗额度。
2. 在「添加员工」选择岗位模板或完全自定义。分别填写基础信息、提示词，在 Skill 和 MCP 标签按需勾选。推荐项需手动启用。保存后创建一个工位，员工数量可超过 12。
3. 在「技能中心」按用途查看技能，也可从 GitHub 或本地导入带 SKILL.md 的目录。内置技能来自 [pm-skills](https://github.com/phuryn/pm-skills) 和 [anthropics/skills](https://github.com/anthropics/skills)，来源、版本和许可文件随技能保留。在「详情与定制」中可以调整公共分类，或为已启用该技能的员工保存专属副本。
4. 在「MCP 服务」连接 Streamable HTTP 服务或可信的本机 stdio 程序。员工的 MCP 标签按服务列出用途和工具，可搜索中文用途或原始工具名，按分类筛选、只看已选或逐项勾选。常用工具展示中文说明，其他工具保留服务返回的原始描述。分类和说明不决定权限。
5. 在「配置员工」中设置默认接口、模型和推理档位。点击员工，在右侧输入问题并发送，首次发送时自动创建会话。点「会话」查看历史、调整档位、重命名或删除会话。点「+」开始新对话。

### 全局项目和临时切换

- 打开顶部「项目管理 → 导入项目」，可多选本机文件夹。点「激活」设为全员默认项目，重启后继续生效。未激活项目时使用普通对话。
- 员工面板默认跟随全局。临时选另一个项目时，只切换当前员工的会话。点「恢复全局」或关闭面板后重新打开即可回到全局项目。切换不会移动正在运行的任务。
- 同一员工在不同项目中的会话与草稿分开，草稿仅在当前应用运行期间保留。切换回项目时，优先打开与当前员工配置匹配的最近会话。要复制普通对话的背景资料，打开「会话 → 带入新项目会话」，勾选消息或生成摘要，检查后确认。
- 移除项目不会删除磁盘文件。原会话仍能从「会话」查看，重新导入原目录可继续对话。

停用接口会暂停相关会话。删除接口或更改服务地址、协议时，会提示确认受影响的员工和会话。确认后清除相关员工的默认接口，原会话保留为只读，不会将历史消息自动发给其他供应商。

### 选择模型和推理档位

在「AI 接口 → 手动新增」或「编辑」中填写服务商给出的 Base URL 和 API Key，点击「获取模型」。例如 Base URL 为 `https://example.com/v1` 时，会请求 `GET https://example.com/v1/models`。勾选「填完自动获取」后，填好地址与密钥并离开输入框即会请求列表。本机 Codex 通过已登录的 CLI 获取列表。

- 搜索模型 ID，勾选想保留的模型。「全选当前」和「取消当前」只影响筛选结果。刷新保留已有选择。接口不提供列表时可展开「手动填写模型 ID」。
- 每个已选模型可以指定默认推理档位。员工可设置自己的默认档位，已有会话可在「会话」中修改后续请求的档位。修改会话不会改变员工或接口默认值。
- 优先使用服务商返回的档位。只返回模型名称的兼容接口可能不支持某些通用选项，保留「服务商默认」时不会额外发送推理参数。较高档位可能增加延迟和用量。
- 编辑时留空 API Key 可复用原地址、原协议的已保存密钥。读取列表不会自动发起对话或跟随 HTTP 重定向。

### 从 CC Switch 导入接口

在桌面端打开「AI 接口 → 从 CC Switch 导入」。默认只读扫描当前用户目录下的 `.cc-switch/cc-switch.db`。使用自定义存储位置时，选择包含这个文件的目录。「手动新增」与「从 CC Switch 导入」各自打开独立弹窗。导入窗口的侧栏按来源应用分组，可搜索供应商或模型，点击模型数量即可核对或修改模型 ID。切换应用会保留勾选。核对后点「导入所选接口」。导入后，在「AI 接口」左侧按 Codex、DeepSeek 和其他来源筛选，选好模型后可分别测试回复和工具调用。测试会向服务商发送固定的测试消息，可能消耗额度。

- Codex 的 API Key 配置会读取当前供应商地址、协议、默认模型和可识别的模型目录。官方登录项使用本机 Codex 当前登录，不复制账号令牌。如果旧接口仅有 `default`，打开接口列表时会自动获取本机可用模型，也可点击「刷新模型」更新。选「跟随本机默认模型」可沿用账号默认值。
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
- 对话、已选技能内容和工具返回值可能发送至所选模型。普通对话写入项目文件需逐次批准。团队任务可在本次授权范围内读写指定项目的文本文件。
- 本地 MCP 程序以当前用户权限启动，请核实程序和参数。默认只有声明只读且手动标为可信的工具免确认。团队任务可选择「本任务完全访问」，允许各岗位自动调用清单内已分配的 MCP 工具，包括写入、删除和外部请求。第三方程序可能访问项目以外的资源。可随时在任务全貌恢复逐次确认。停止、结束任务或退出 Studio 后该授权失效。
- 导入技能不会执行脚本。执行 scripts/ 下的 Python 或 JavaScript 需逐次确认，要求本机 Codex 支持 Windows MXC 沙箱及对应运行时。使用临时只读技能副本，禁用网络，限时 30 秒。

## 模拟任务与操作说明

桌面端使用你自己添加的员工。浏览器离线预览使用独立的示例名册。

只想预览 3D 场景时，安装根目录依赖后直接运行 `npm.cmd run dev`，打开 Vite 输出的地址即可。浏览器支持离线模拟、员工编辑和显示设置。连接本机 Codex 需要桌面应用。

添加员工后，按 **T** 发布示例任务，按 **Tab** 定位参与人。按 **E** 查看工位，在任务中心完成提交、复核、验收或退回。示例流程只在当前运行期间有效，无需 Codex 账号。

| 操作 | 按键 |
| --- | --- |
| 切换微缩全景与第一人称 | F |
| 移动、加速、释放鼠标 | WASD、Shift、Esc |
| 查看名册、操作附近工位 | Tab、E |
| 打开任务台、召集会议、切换标签 | T、M、H |

## 经营工位小镇

![在工位给同事送咖啡，积累默契](docs/interaction.jpg)

点击顶部金币查看动态、成长、商店和成就。所有主题都可通过「员工名册 → 互动」问进度、送咖啡、鼓励和打招呼。每位同事每天每项首次互动增加 1 点默契和 5 点经验。每 20 点经验升一级，先学专注，再选带教或精算。

没有员工时暂停员工事件。添加员工后，员工会喝咖啡、汇报进度，有空闲同事时还会上门交流。紧急缺陷、优化建议和会议申请由现有员工提出，可以接受或婉拒。

在「动态」输入需求或接受随机事件。1 人独立完成，2 人分别执行和复核，3 人及以上推荐三人分工。开工前可调整分工，开工后切换主题不会更换参与人。模拟过程不生成代码，不调用模型。验收可得 25 金币，用于购买绿植、书架或露台。

真实协作需要在 Codex 工作台选择主管、勾选「团队协作」并主动发送。实际分工取决于项目权限、岗位配置和 Codex 支持，可能增加额度消耗。本机发起的任务在应用观察到一轮成功完成时奖励 60 金币，按会话和轮次去重。打开历史会话不发奖。

Deskfolk 0.3.0 桌面版使用独立的应用数据目录，首次初始化时仅导入当前目录或同一浏览器来源下的旧存档。自定义岗位请按示例将文件名和 TOML 的 name 同步更新为 deskfolk- 前缀。

## 接入本机 Codex

1. 在仓库根目录运行 `npm.cmd ci --prefix tools` 安装锁定版本的 Codex CLI。使用自己的账号在本机登录 Codex，然后重启工作室。
2. 在设置中选择「切换到真实 Codex」，按 **T** 打开工作台，选择 [examples/workspace](examples/workspace) 目录。预期显示 **12 / 12 份岗位配置**。
3. 选择测试工程师，保持只读，发送「请根据 README.md 给出三条能验证任务看板的测试用例」。这会使用你的 Codex 账号和额度。
4. 在 Codex 工作台中查看返回的子任务与岗位。12 份配置代表可用岗位，与自建员工人数和实际运行的任务数相互独立。

### 用自己的项目

选择可信项目的根目录，其中需要有 `AGENTS.md`。主管席可以独立使用。要为专门岗位派工，可参考[示例配置](examples/workspace/.codex/agents)在项目的 `.codex/agents/` 下增加对应 TOML 文件。请逐个审阅并合并已有配置。示例中的 12 个岗位都设为只读。

工作台按所选目录列出当前账号最近的会话。一次跟踪一个主会话和它的直接子任务。工作室发起的任务支持追加和中断，外部会话的消息进入原会话队列，实际执行以原客户端为准。

> 真实任务会使用所选项目及本机 Codex 权限。开启写入前请检查目录、指令和待执行命令。中断不会撤销已写入的文件。应用会记住模式、所选目录和会话关联，Codex 自行管理登录和历史。分享截图前请检查路径、命令与输出。

## 项目架构

[App.vue](src/App.vue) 统一挂载 [StudioView.vue](src/views/StudioView.vue)。桌面端同时挂载 [Workspace.vue](src/workspace/Workspace.vue)，通过 `deskfolk:workspace` 调用[工作室服务](electron/workspace/index.cjs)。两种主题复用同一场景、对话面板和计时器。`staff_profiles`、`staff_desks` 管理自建员工和工位，`town_progress` 按员工 ID 记录成长、事件和分工。

```mermaid
flowchart TD
  Entry["index.html → src/main.ts"] --> Storage["openStorage()"]
  Entry --> Root["App.vue → StudioView.vue"]
  Root --> Workspace["Desktop · Workspace.vue"] --> Preload
  IPC --> AI["workspace/store.cjs"] --> DB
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

**编辑员工**时，桌面端通过 `StaffForm` 调用 `saveStaff`，浏览器预览通过 `StaffEditor` 更新示例名册。修改姓名和造型不影响成长与默契。

**真实派工**时，`CodexPanel` 通过 `useLive` 调用桌面桥。主进程检查项目和权限，再通过 RPC 调用本机 Codex。工作台通过 `deskfolk:state` 接收任务状态，浏览器仅运行离线模拟。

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
| `load()` | 桌面端直接读取小镇进度和偏好，员工由工作室提供。浏览器预览返回示例名册和偏好，空库返回 `null` |
| `initialize(seed)` | 浏览器预览在事务中检查空库，首次写入 12 名员工、工位关系和初始偏好。多个标签页同时打开时保留先提交的数据 |
| `updateEmployee(id, person)` | 浏览器预览按稳定 ID 更新单名员工的姓名、演示岗位和形象，保持工位关系 |
| `saveTown(progress)` | 在一次事务中保存小镇进度，包括互动奖励与员工默契 |
| `setPreference(key, value)` | 单独保存布尔值。支持 `live`（真实模式）、`tags`（工位标签）和 `high`（高清渲染）。未设置画质时按渲染设备选择默认值 |

组件通过 `useStorage()` 获取已初始化的适配器。保存失败时，界面会提示本次修改仅在当前运行期间有效。新增持久化能力时，先更新接口和类型，再补齐两端实现、迁移和对应测试。

### 数据模型与边界

| 数据 | IndexedDB | SQLite |
| --- | --- | --- |
| 员工和工位 | `employees` 以 `id` 为主键，`slot` 为唯一索引 | `staff_profiles` 和 `staff_desks` 保存自建员工及动态工位，旧演示数据独立保留 |
| 模式和显示偏好 | `preferences` 按键保存 | `preferences` 按键保存 |
| 小镇进度和默契 | `town` 保存一份快照 | `town_progress` 以 JSON 保存同一份快照 |
| 项目、会话与选择 | 浏览器无本地派工功能 | `projects` 保存项目路径，`codex_sessions` 保留最近 200 条工作室创建的会话关联、工位和读写标记，`studio_selection` 记录当前项目和跟踪会话 |
| 版本管理 | 数据库版本与 `onupgradeneeded` | `schema_migrations` 记录已应用的 [SQL 迁移](electron/database/migrations)。连接开启外键和 WAL |

跟踪外部会话不会赋予工作室会话所有权。项目与权限记录由主进程管理，渲染进程没有通用 SQL 接口。Codex 自行管理登录和完整会话历史。基础示例任务、会议和演示日志仅保留在内存中。小镇中的协作项目和交接记录随小镇进度保存。

### 从旧版本升级

1. 桌面端保留旧演示人物数据和旧委托记录，不自动生成员工，也不会把旧工位的奖励转给自建员工。浏览器预览首次打开空库时才会用[迁移代码](src/services/storage/legacy.ts)读取旧示例名册、偏好和进度。
2. 桌面主进程在首次初始化会话选择时读取用户目录下的 `codex-studio.json`。显式的 `watchId: null` 表示已退出跟踪。旧版缺少这个字段时，尝试恢复同项目最近的关联会话。
3. 迁移成功后只读写新库，旧键和文件原样保留。导入失败会回滚对应事务。若启动报告旧资料格式错误，请先备份并修复提示中的旧数据，再重新启动。

### 如何核对存储结果

- **浏览器**　运行 `npm.cmd run dev`，改一名员工的姓名并按 **H** 切换工位标签，刷新同一地址。姓名和标签状态应保留。在浏览器开发者工具的「应用 → IndexedDB → deskfolk」中查看 `employees` 和 `preferences`。
- **桌面端**　在桌面应用中保存另一组资料和设置，退出后重新打开，确认能恢复。主进程在同一个用户数据目录中写入 `startup.log` 和 `studio.db`。需要离线检查数据库时，先完全退出应用。
- **两端隔离**　再次刷新原浏览器地址，应仍然显示浏览器中保存的姓名。旧 `localStorage` 值即便保留，也不会覆盖新库里的记录。

## 开发与验证

日常桌面开发只需 `npm.cmd run dev:desktop`。进入应用后从左上角切换主题。

### 可选调试与测试

| 命令 | 用途 |
| --- | --- |
| `npm.cmd run dev` | 用 Vite 预览浏览器中的离线场景 |
| `npm.cmd run test:workspace` | 在临时工作室验证接口、员工、权限及桌面交互 |
| `node tests/performance.mjs "路径/Deskfolk.exe"` | 运行已有的 Windows 桌面包，使用临时数据目录测量启动、员工面板、主题切换、CPU 及内存 |
| `npm.cmd run test:storage` | 验证 SQLite、Electron IPC、IndexedDB、迁移与并发初始化 |
| `npm.cmd run test:town` | 检查随机事件、动态组队、成长奖励和存档恢复 |
| `npm.cmd run test:themes` | 验证主题切换、语言、自定义画风和读档 |
| `npm.cmd run test:explore`、`npm.cmd run test:life` | 验证街区探索、采集、钓鱼与居民互动 |
| `npm.cmd run test:bridge` | 检查会话、权限、终端探测和示例岗位 |
| `npm.cmd test` | 在临时用户目录运行桌面交互测试 |

存储测试使用 Node.js 24、项目安装的 Electron 和本机 Chrome。如仅安装了 Edge，可先在 PowerShell 设置 `$env:DESKFOLK_BROWSER = 'msedge'`。测试不会打开日常使用的工作室数据库，也不需要登录 Codex。

### Windows 发布

性能测试会打开应用窗口。保持窗口在前台，在相同分辨率、缩放比例与画质下分别运行待比较的版本。输出中的 `cpuPercent` 按整机逻辑核数归一化，`privateMiB` 表示 Electron 各进程私有内存合计，`workingSetMiB` 含可能被重复计入的共享内存。主题切换耗时从触发选择到第二次动画帧回调。测试创建 0、1、12 人场景，不发送真实 AI 请求。软件渲染模式下，应用会降低待命动画的刷新频率，简化地板材质并缩小贴图，拖动、行走及员工互动仍单独刷新。

安装 tools 依赖后运行 `npm.cmd run package`，生成 Windows x64 程序和 ZIP，输出到 release 目录。

仓库提供源码和演示配置，第三方依赖保留各自的许可证。
