# Deskfolk · A 3D Office for Codex

[简体中文](./README.md) · **English**

Walk through a 3D office to see what your development team is working on. Click a desk to read the latest output, walk up to a teammate to inspect the task history, or open a local Codex session at the supervisor’s desk.

**Windows x64** · **Vue 3** · **Three.js** · **Electron** · [MIT](LICENSE)

![Offline demo showing 12 desks, the boss’s office, a meeting room and a coffee bar](docs/office.png)

## Quick start

Use Windows x64 with Node.js 24 and npm 11. Run these commands in PowerShell.

```powershell
git clone https://github.com/Shuang-Liao/Deskfolk.git
cd Deskfolk
npm.cmd ci
npm.cmd run build
npm.cmd start
```

The app starts in **offline demo mode** on first launch. You can explore without a Codex account. The desktop interface is in Chinese, so the steps below include the labels you’ll see on screen.

1. Press **T** and select **发布模拟任务** to start the sample task.
2. Press **Tab** to find the frontend engineer, Xia Ning (夏柠). At her desk, press **E** and select **提交测试** to send the task for testing.
3. Visit the tester, Xu Nuo (许诺), and select **通过复核** to approve the review.
4. Return to the boss’s office to accept the work (**确认验收**) or send it back (**退回**). Demo tasks last until you close the app.

| Action | Keys |
| --- | --- |
| Switch between the overview and first-person view | F |
| Walk, sprint, release the mouse | WASD, Shift, Esc |
| Open the team roster, interact with a nearby desk | Tab, E |
| Open the task panel, call a meeting, toggle labels | T, M, H |

## Run your town

Open the coin button to see team updates, training, the shop and achievements. Visit a desk and press E. Each of the four interactions earns 5 XP and one bond point per teammate once a day. Gain a level every 20 XP and unlock Focus before choosing a specialization.

Enter a simulated request or accept a random incident. Keyword-based assignments and scripted handoffs cost no model credits and generate no code. Accept a delivery for 25 coins, then buy plants, a bookcase or a walkable terrace. Progress stays on this device. Streaks use local calendar days.

For real collaboration, select the supervisor, enable team collaboration and send the request. Delegation depends on local roles, permissions and Codex support and can use additional credits. Each successful locally initiated turn observed in the app earns 60 coins once. Opening history earns nothing.

Version 0.3.0 uses a separate profile. Existing saves are not migrated automatically. Update both the file names and TOML name fields of custom roles to the deskfolk- prefix shown in the examples.

## Connect to local Codex

1. Run `npm.cmd ci --prefix tools` from the repository root to install the pinned Codex CLI. Sign in to Codex locally with your own account, then restart the app.
2. Open settings (**工作室设置**) and select **切换到真实 Codex**. Press **T**, click **选择项目** and choose the [examples/workspace](examples/workspace) folder. You should see **12 / 12 份岗位配置**, meaning all 12 role profiles loaded.
3. Choose the tester (**测试工程师**), keep the task read-only and send “Based on README.md, suggest three test cases for the task board.” This request uses your Codex account and quota.
4. Read the output on the desk monitor or press **E** for details. A desk shows a linked subtask only when Codex reports a matching role. The profile count tells you how many roles are configured. It does not indicate how many tasks are running.

### Use your own project

Select a trusted project with an `AGENTS.md` file at its root. You can use the supervisor’s desk on its own. To assign work to specialists, add TOML files under `.codex/agents/` using the [sample profiles](examples/workspace/.codex/agents) as a guide. Review each file and merge it with any existing settings. All 12 sample roles are read-only.

The task panel lists recent sessions for the current account and selected directory. It tracks one main session and its direct subtasks at a time. You can send follow-ups to tasks started in Studio or interrupt them. For external sessions, Studio queues messages in the original session. Check the originating client to confirm execution.

> Live tasks use the selected project and your local Codex permissions. Before enabling writes, check the directory, instructions and commands. Interrupting a task does not undo changes. Studio remembers the mode, selected directory and session links. Codex manages sign-in and history. Check paths, commands and output before sharing screenshots.

## Development and testing

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | Run the offline scene in a browser with Vite. |
| `npm.cmd run test:bridge` | Test session handling, permissions, terminal checks and role profiles with simulated events. |
| `npm.cmd test` | After building, run Electron interaction tests with a temporary user profile. |
| `npm.cmd run package` | After installing the tools dependencies, build the Windows x64 app and ZIP archive under `release/`. |

[Three.js](src/scene/engine.ts) renders the office and its characters. The [Vue interface](src/views/StudioView.vue) communicates with the [local Codex bridge](codex/studio.cjs) through the [Electron main process](main.cjs). This repository includes the source code and sample configuration. Third-party dependencies retain their own licenses.
