import { reactive, watch, type Ref } from 'vue'
import { call, data, type Connection } from './state'

export const syncing = reactive(new Set<number>())
export const modelErrors = reactive(new Map<number, string>())
export async function syncCodex(c: Connection, force = false) {
  if (!c.enabled || c.kind !== 'codex' || syncing.has(c.id)) return
  if (!force && (c.models.length !== 1 || (c.models[0] !== 'default' && !c.source_app))) return
  syncing.add(c.id)
  modelErrors.delete(c.id)
  try {
    const result = await call<Pick<Connection, 'models' | 'preferences'>>('syncCodexModels', {
      id: c.id,
    })
    const current = data.connections.find((item) => item.id === c.id)
    if (current?.kind === 'codex') Object.assign(current, result)
  } catch (e) {
    modelErrors.set(c.id, (e as Error).message || '获取失败，请检查本机 Codex 登录')
  } finally {
    syncing.delete(c.id)
  }
}

export function useCodexModels(source: Ref<Connection | undefined>) {
  watch(
    () => source.value?.id,
    () => {
      if (source.value) void syncCodex(source.value)
    },
    { immediate: true },
  )
}
