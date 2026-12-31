# Deskfolk · A 3D Office for Codex

[简体中文](./README.md) · **English**

Run `npm.cmd run dev:desktop`. The app opens in the original 3D **AI 工作室** on first launch. The top-left **Theme** menu lists **AI Studio**, **Pine Valley**, **Moon Harbor**, and any personal themes. Deskfolk remembers the selection. All themes share your employees, conversations, tasks and town progress. The roster starts empty. Add employees with **添加员工**.

Click an employee in any theme to chat and interact in the same side panel. Set their provider and model under **配置员工**. The first message creates the conversation. Each employee keeps their own prompt, skills, tool permissions and conversations.

**Windows x64** · **Vue 3** · **Three.js** · **Electron** · [MIT](LICENSE)

![Offline demo showing 12 desks, the boss’s office, a meeting room and a coffee bar](docs/office.png)

[Quick start](#quick-start) · [Run your town](#run-your-town) · [Connect to local Codex](#connect-to-local-codex) · [Project architecture](#project-architecture) · [Storage and migration](#storage-and-migration) · [Development and testing](#development-and-testing)

## Language and themes

In Settings, choose English or 简体中文. On desktop, select **Create sample** and **Open folder**. Edit the PNGs and palette, then select **Refresh**. Switching themes preserves progress.

[Theme guide](themes/README.en.md) · [Blossom Lane example](examples/themes/blossom) · [Settings preview](docs/themes-en.png)

## Explore Creek Street

![Creek Street and the fountain plaza](docs/street.png)

Walk out through the office entrance in first person or select Creek St in the bottom toolbar. Use WASD or arrow keys, Shift to run, and E to talk. Click a shop to walk inside, then click its keeper to talk. Leave via the mat. Scroll to zoom at the pointer and right-drag to pan. Click the percentage to reset. Return through the blue-roofed studio or press Escape.

The guild offers simulated assignments. Visit the carpenter for furniture, the post office for local notes and staff locations, and the café for a 5, 25 or 45 minute focus timer with an in-app reminder.

[Inside the guild](docs/interior.png) · [Conversation](docs/guild.png) · [Wedding](docs/wedding.png) · [Shared world and panel styles](src/styles/)

## Cedar Grove and the cabin

![Daytime harvest](docs/grove.png)

Take the west road out of Creek Street or select Cedar Grove. M toggles the map. The cabin is in the northwest. Follow the eastern path to the lake.

- **Gather** with 0 for automatic tools or select 1 scythe, 2 pickaxe or 3 axe. Click a target or use E or Space nearby. Move to interrupt. Grass cuts in clusters. Ore takes two hits, trees take three. Each swing costs one energy.
- **Open your pack** with I to deliver daily orders, improve tools, make a hiking pack or grill a fish to recover 12 energy. Sleeping advances the game day, leaving real focus timers unchanged. Grass, ore and trees return in one, two and three days.
- **Visit each shopkeeper** to chat, help or bring a daily gift. Confess at six hearts. At ten hearts after two dates on separate days, craft a ring from four wood, six ore and four fiber. Propose and meet at the north arch the following day to exchange vows.
- **After marriage** your spouse brings a favorite item each morning and adds one extra item per harvest while accompanying you in the grove. Toggle company under Neighbors, or confirm a separation in conversation.

![Moon Harbor grove](docs/moongrove.png)

## Fishing and Starrock Gorge

![Pine Valley lake and fishing piers](docs/lake.png)

Walk east past the carpenter or press G to leave the street. Use M for the map, B for your field journal and Escape to go back. Click a landmark to walk there. The Theme menu switches between Pine Valley and Moon Harbor without resetting your position or progress.

- Click either pier to walk over and cast, or press E at the fishing spot. When a fish bites, press E or click the reel button with the needle in the green zone. Each pier has three fish species. Your journal tracks catches and record lengths.
- Catch a fish at both piers and visit the fisherman for a title and coins. Look for a pinecone and a fern along the shore.
- The southwest arch leads to Starrock Gorge. Climb the stairs, gather four minerals and forge a crystal rod at the mine to widen the catch zone.

![Starrock Gorge in Moonlit Harbor](docs/moonridge.png)

The backgrounds and resource sprites are AI-generated. Characters, navigation, casting and animated effects run in the game. Progress stays on this device. Run `npm.cmd run test:explore` and `npm.cmd run test:life` to check navigation, fishing, mining, themes and saves.

## Quick start

Use Windows x64 with Node.js 24 and npm 11. Run these commands in PowerShell.

```powershell
git clone https://github.com/Shuang-Liao/Deskfolk.git
cd Deskfolk
npm.cmd ci
npm.cmd run dev:desktop
```

In the workspace, manage connections under **AI 接口** even with an empty roster. Filter saved connections by provider in the sidebar. Manual entry and **从 CC Switch 导入** open separate dialogs. Local Codex connections with only `default` load available models automatically. Use **刷新模型** to refresh the list. Importing does not switch providers in CC Switch or copy login tokens. Set up the employee’s connection before sending a first message. Removing a provider preserves its conversations as read-only history.

In **项目管理**, import one or more local directories and activate one for the entire team. The selection persists across launches. Switch projects temporarily in the employee panel to work with another directory and its own history. Close the panel or choose **恢复全局** to follow the active project again. Ordinary chat has no project directory. Removing a project leaves its files untouched and its conversations read-only until you reimport it.

For a browser preview, install the root dependencies, run `npm.cmd run dev` and open the URL printed by Vite. The browser supports the offline demo, employee edits and display settings. Connecting to local Codex requires the desktop app.

The sample task runs locally without a Codex account. Add an employee before starting. The browser preview has its own example roster.

1. Press **T** and select **发布模拟任务** to start the sample task.
2. Press **Tab** to locate the assigned developer. Press **E** to visit a desk or use **T** to submit the work for review.
3. Choose **通过复核** to approve the review.
4. Return to the boss’s office to accept the work (**确认验收**) or send it back (**退回**). Demo tasks last until you close the app.

| Action | Keys |
| --- | --- |
| Switch between the overview and first-person view | F |
| Walk, sprint, release the mouse | WASD, Shift, Esc |
| Open the team roster, interact with a nearby desk | Tab, E |
| Open the task panel, call a meeting, toggle labels | T, M, H |

## Run your town

![Sharing coffee and building a bond with a teammate](docs/interaction.jpg)

Open the coin button to see team updates, training, the shop and achievements. Visit a desk and press E. Each of the four interactions earns 5 XP and one bond point per teammate once a day. Gain a level every 20 XP and unlock Focus before choosing a specialization.

Employee events pause when the roster is empty. Once you add employees, they can report issues, suggest improvements and request meetings. One employee works alone. Two split execution and review. With three or more, Deskfolk suggests three people by role. Adjust the assignments before starting. Simulated work costs no model credits and generates no code. Accept a delivery for 25 coins.

For real collaboration, select the supervisor, enable team collaboration and send the request. Delegation depends on local roles, permissions and Codex support and can use additional credits. Each successful locally initiated turn observed in the app earns 60 coins once. Opening history earns nothing.

Deskfolk 0.3.0 uses a separate desktop profile. It imports saves from the current profile or browser origin during initialization. Update both the file names and TOML name fields of custom roles to the deskfolk- prefix shown in the examples.

## Connect to local Codex

1. Run `npm.cmd ci --prefix tools` from the repository root to install the pinned Codex CLI. Sign in to Codex locally with your own account, then restart the app.
2. Open settings (**工作室设置**) and select **切换到真实 Codex**. Press **T**, click **选择项目** and choose the [examples/workspace](examples/workspace) folder. You should see **12 / 12 份岗位配置**, meaning all 12 role profiles loaded.
3. Choose the tester (**测试工程师**), keep the task read-only and send “Based on README.md, suggest three test cases for the task board.” This request uses your Codex account and quota.
4. Read the output in the Codex workbench. Its 12 role profiles are independent of your employee roster.

### Use your own project

Select a trusted project with an `AGENTS.md` file at its root. You can use the supervisor’s desk on its own. To assign work to specialists, add TOML files under `.codex/agents/` using the [sample profiles](examples/workspace/.codex/agents) as a guide. Review each file and merge it with any existing settings. All 12 sample roles are read-only.

The task panel lists recent sessions for the current account and selected directory. It tracks one main session and its direct subtasks at a time. You can send follow-ups to tasks started in Studio or interrupt them. For external sessions, Studio queues messages in the original session. Check the originating client to confirm execution.

> Live tasks use the selected project and your local Codex permissions. Before enabling writes, check the directory, instructions and commands. Interrupting a task does not undo changes. Studio remembers the mode, selected directory and session links. Codex manages sign-in and history. Check paths, commands and output before sharing screenshots.

## Project architecture

[App.vue](src/App.vue) mounts [StudioView.vue](src/views/StudioView.vue) for both themes. On desktop, [Workspace.vue](src/workspace/Workspace.vue) provides employee management, tools and chat. Changing themes keeps the scene, subscriptions and timers mounted.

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

### Directory guide

| Path | Responsibility |
| --- | --- |
| [index.html](index.html), [src/main.ts](src/main.ts), [src/App.vue](src/App.vue) | Page container, startup, dependency injection and root component. [style.css](src/style.css) defines global styles. |
| [src/views/](src/views) | `StudioView` coordinates panels, selected employees, task actions, navigation and notifications. |
| [src/components/](src/components) | `layout/` contains the header, toolbar and panel shell. `scene/` holds the canvas and controls. `staff/` provides the roster, details and editor. `task/` covers demo tasks, `settings/` covers preferences and help, and `panels/` contains the town, café and Codex panels. |
| [src/composables/](src/composables) | Vue state, interactions and lifecycle management. See the table below. |
| [src/scene/](src/scene) | `engine.ts` assembles the world and manages animation and disposal. `renderer.ts` handles lighting, quality and sizing. `camera.ts`, `controls.ts` and `layout.ts` handle viewpoints, movement, collisions and coordinates. |
| [src/scene/models/](src/scene/models), [helpers/](src/scene/helpers) | Room, desk, furniture and character models, plus geometry, materials, textures, signage and screen drawing. |
| [src/services/](src/services) | `storage/` selects the adapter, imports legacy values and implements IndexedDB. `codex.ts` wraps desktop commands and state subscriptions. |
| [src/types/](src/types), [constants/](src/constants), [utils/](src/utils) | Shared types, role and demo constants, employee validation, workstation status and session display helpers. |
| [electron/main.cjs](electron/main.cjs), [preload.cjs](electron/preload.cjs), [ipc/](electron/ipc) | The main process creates the window, opens SQLite and handles approvals. The sandboxed preload exposes specific methods. IPC handlers check the calling window, main frame and page URL. |
| [electron/database/](electron/database), [repositories/](electron/repositories) | SQLite connections, transactions and schema upgrades. `employee.cjs` handles employees, assignments, preferences and town progress. `session.cjs` manages projects, session links and the last selection. |
| [electron/codex/](electron/codex) | `studio.cjs` validates projects and coordinates roles, tasks, sessions and events. `rpc.cjs` locates the CLI and communicates with `codex app-server` over standard input and output. `terminal.cjs` checks the terminal and sandbox. |
| [examples/workspace/](examples/workspace), [tools/](tools) | Sample project with 12 read-only role profiles and a separate npm dependency directory for the Codex CLI. |
| [tests/](tests), [docs/](docs) | Storage, bridge and desktop interaction tests, plus README screenshots. |
| [package.json](package.json), [vite.config.ts](vite.config.ts), [tsconfig.json](tsconfig.json), [package.mjs](package.mjs) | Scripts, dependencies, frontend and type configuration. Desktop packaging collects `dist/`, `electron/`, the icon, runtime dependencies and CLI under `release/`. |

### UI data flow

| Modules | Responsibilities |
| --- | --- |
| `useTeam`, `useStorage` | Load employees in desk order and save edits by employee ID. `usePreferences` in the storage composable handles preference writes. |
| `town.ts`, `StaffInteraction` | Manage cooperative projects, coins, skills, decorations and daily bonds. `useTownStorage` restores progress and watches for changes. |
| `useDemoTask` | Track demo tasks from publication through testing, review, rework and acceptance, along with meetings. A demo reset preserves employees and settings. |
| `useStudioMode`, `useLive` | Manage mode changes and the subscription lifecycle. Share connection state, the active thread, subtasks and desk displays. |
| `useScene`, `useKeyboard` | Sync employees, tasks and screen content to `createWorld()`. Handle the camera, quality, navigation and shortcuts. |
| `usePanel`, `useToast` | Control panels, selected desks, scene pausing and transient notifications. |

**Employee edits** use `StaffForm` and `saveStaff` on desktop and `StaffEditor` in the offline browser preview. Desktop growth and event records use stable employee IDs.

**Live tasks** go from `CodexPanel` through `useLive` to the desktop bridge. The main process checks the project and permissions before calling local Codex over RPC. Updates arrive over `deskfolk:state`. The `buildScreens` and `getStations` helpers convert them to monitor content and desk status. The browser preview runs the demo only.

## Storage and migration

[Storage initialization](src/services/storage/index.ts) detects the preload bridge. Components and composables use the same [StorageAdapter](src/types/storage.ts) in both environments.

| Runtime | Selection | Data location |
| --- | --- | --- |
| Browser via Vite | Web page without the desktop bridge | [Native IndexedDB](src/services/storage/indexedDb.ts) database `deskfolk`, scoped to the browser profile and web origin. |
| Electron in development or packaged | `window.studio.storage` is present | [Preload](electron/preload.cjs) → IPC → built-in `node:sqlite` in the main process. The file is `app.getPath('userData')/studio.db`. |

**The two stores do not sync.** Changing the browser, hostname or port can show a different dataset. Clearing site data removes the corresponding browser storage. The web app uses the IndexedDB API independently of the browser’s underlying database engine. A missing desktop bridge or a SQLite failure produces an error and keeps desktop data in its original store.

### Shared asynchronous API

| Method | Behavior |
| --- | --- |
| `load()` | Load town progress and preferences on desktop. The browser preview also loads its roster or returns `null` for an empty database. |
| `initialize(seed)` | In the browser preview, seed 12 employees, desk assignments and initial preferences once. If multiple tabs start together, the first committed data wins. |
| `updateEmployee(id, person)` | In the browser preview, update one employee’s name, demo role and appearance by stable ID, preserving the desk assignment. |
| `saveTown(progress)` | Save town progress, including employee bonds and interaction rewards, in a single transaction. |
| `setPreference(key, value)` | Save a boolean for `live` (Codex mode), `tags` (desk labels) or `high` (high-quality rendering). Without a saved quality setting, the renderer picks a device-dependent default. |

Use `useStorage()` to obtain the initialized adapter. If saving fails, the UI warns that the change lasts only for the current session. When extending persistence, update the contract, both implementations, migrations and tests together.

### Data model and boundaries

| Data | IndexedDB | SQLite |
| --- | --- | --- |
| Employees and desks | Offline demo roster | `staff_profiles` and `staff_desks` store your employees. Older demo data stays separate. |
| Mode and display settings | `preferences` by key | `preferences` by key |
| Town progress and employee bonds | `town` stores one snapshot. | `town_progress` stores the same snapshot as JSON. |
| Projects and session selection | Local task dispatch is unavailable in the browser. | `projects` stores paths. `codex_sessions` retains the latest 200 Studio-created session links with their slots and write flags. `studio_selection` records the current project and watched thread. |
| Schema versions | Database version and `onupgradeneeded` | `schema_migrations` tracks applied [SQL migrations](electron/database/migrations). Foreign keys and WAL are enabled. |

Watching an external thread does not grant ownership. The main process manages projects and permission records. The renderer has no general SQL interface. Codex manages sign-in and full conversation history. Basic demo tasks, meetings and demo logs stay in memory. Cooperative projects and handoff records persist with the town.

### Upgrading from an earlier version

1. Desktop retains old demo records separately. Previous desk assignments and progress never create new employees or grant rewards to new occupants. The browser preview uses [the importer](src/services/storage/legacy.ts) for legacy data on first launch.
2. On the first initialization of desktop session selection, the main process reads `codex-studio.json` from the user data directory. An explicit `watchId: null` preserves a decision to stop watching. If the field is absent, Studio looks for the latest linked session in the same project.
3. After successful migration, Studio uses the new databases and leaves the old keys and file intact. An import failure rolls back its transaction. If startup reports malformed legacy data, back up and correct the indicated data before restarting.

### Verify persistence

- **Browser** — Run `npm.cmd run dev`, rename an employee, press **H** to toggle desk labels and reload the same URL. Both changes should persist. In browser developer tools, open **Application → IndexedDB → deskfolk** and inspect `employees` and `preferences`.
- **Desktop** — Save different values in the desktop app and restart it to check that they return. The main process writes `startup.log` and `studio.db` in the same user data directory. Fully quit the app before inspecting the database offline.
- **Isolation** — Reload the original browser URL. The browser should still show the name saved there. Retained `localStorage` values cannot overwrite the new database.

## Development and testing

Use `npm.cmd run dev:desktop` for both desktop themes.

### Optional testing and debugging

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | Run the offline scene in a browser with Vite. |
| `npm.cmd run test:storage` | Check SQLite, Electron IPC, IndexedDB, migration and concurrent initialization with temporary profiles. No build is required. |
| `npm.cmd run test:town` | Check rewards, interactions and save restoration. The desktop test uses a temporary profile. |
| `npm.cmd run test:bridge` | Test session handling, permissions, terminal checks and role profiles with simulated events. |
| `npm.cmd test` | Run Electron interaction tests with a temporary user profile. |
| `npm.cmd run test:workspace` | Test employees, connections, tools and permissions. |
| `npm.cmd run test:themes` | Test language, appearance and custom themes. |
| `npm.cmd run test:explore` and `npm.cmd run test:life` | Check exploration, harvesting, fishing and residents. |

Storage tests use Node.js 24, the Electron installation in this project and a local Chrome installation. For Edge, set `$env:DESKFOLK_BROWSER = 'msedge'` in PowerShell first. The tests use isolated data and require no Codex login.

This repository includes the source code and sample configuration. Third-party dependencies retain their own licenses.

### Windows releases

After installing the tools dependencies, `npm.cmd run package` generates the Windows x64 app and ZIP under `release/`.
