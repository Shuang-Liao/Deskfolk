import { OFFICE, STAFF_COUNT } from '../constants/studio'
import type { LiveState, Screen } from '../types/live'

export function clockAt(at: number) {
  return at ? new Date(at).toLocaleTimeString('zh-CN', { hour12: false }) : ''
}

export function buildScreens(state: LiveState): Screen[] {
  const connected = state.connection === '已连接'
  const t = state.task
  return Array.from({ length: STAFF_COUNT + 1 }, (_, i) => {
    const stream =
      t?.slot === i
        ? t
        : Object.values(t?.child || {})
            .filter((c) => c.slot === i)
            .at(-1)
    const last =
      stream?.status === '已中断'
        ? stream.feed
            .filter((e) => ['Codex', '历史回复', '失败', '错误'].includes(e.kind))
            .at(-1) || stream.feed.at(-1)
        : stream?.feed.filter((e) => e.kind !== '我').at(-1)
    const profile = state.roles[i]
    const idle = !connected
      ? state.connection
      : !state.dir
        ? '请选择项目'
        : i < STAFF_COUNT && !profile?.ok
          ? '岗位未配置'
          : t?.childWarning
            ? '同步异常'
            : t?.status === '等待记录'
              ? '同步中'
              : t
                ? '待命'
                : '待选择会话'
    return {
      status: stream?.status || idle,
      roleKey: profile?.ok ? profile.key : '',
      emptyHint:
        connected && state.dir && (i === OFFICE || profile?.ok)
          ? t?.childWarning || (t ? '本会话暂无该岗位任务' : '按 T 选择会话或派发任务')
          : '',
      output: last?.text || '',
      kind: last?.kind || '',
      time: clockAt(last?.at || 0),
      id: stream?.id || '',
      title: stream?.title || '',
    }
  })
}
