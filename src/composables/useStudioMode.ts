import { usePreferences } from './useStorage'
import { onBeforeUnmount, onMounted } from 'vue'
import { hasCodexBridge } from '../services/codex'
import { useLive } from './useLive'
import type { Notify, ShowPanel } from '../types/studio'

export function useStudioMode(endMeeting: () => void, show: ShowPanel, toast: Notify) {
  const { live, pending, busy, initLive } = useLive()
  const { preferences, savePreference } = usePreferences(toast)
  live.value = hasCodexBridge() && preferences.live === true
  let stopLive: (() => void) | undefined
  function changeMode() {
    if (busy.value || pending.value) {
      toast('请等待当前操作结束后再切换')
      return
    }
    if (!hasCodexBridge()) {
      toast('真实模式请使用桌面应用')
      return
    }
    endMeeting()
    live.value = !live.value
    savePreference('live', live.value)
    if (live.value && !stopLive) stopLive = initLive()
    show()
  }
  onMounted(() => {
    if (live.value) stopLive = initLive()
  })
  onBeforeUnmount(() => stopLive?.())
  return { changeMode }
}
