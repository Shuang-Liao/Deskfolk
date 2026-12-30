import { inject, reactive, type InjectionKey } from 'vue'
import type { openStorage } from '../services/storage'
import type { PreferenceKey } from '../types/storage'
import type { Notify } from '../types/studio'

export const storageKey: InjectionKey<Awaited<ReturnType<typeof openStorage>>> = Symbol('storage')

export function useStorage() {
  const storage = inject(storageKey)
  if (!storage) throw Error('本机存储尚未初始化')
  return storage
}

export function usePreferences(notify: Notify) {
  const { preferences: initial, adapter } = useStorage()
  const preferences = reactive(initial)
  function savePreference(key: PreferenceKey, value: boolean) {
    preferences[key] = value
    adapter.setPreference(key, value).catch(() => notify('设置本次有效，未能保存到本机'))
  }
  return { preferences, savePreference }
}
