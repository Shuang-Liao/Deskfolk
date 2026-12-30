import { ref } from 'vue'
import { OFFICE, STAFF_COUNT, placePanels } from '../constants/studio'
import { useLive } from './useLive'
import type { Panel } from '../types/studio'

export function usePanel(onVisibilityChange: (visible: boolean) => void) {
  const { live, selectSlot } = useLive()
  const panel = ref<Panel | ''>('')
  const selected = ref(0)

  function show(target?: Panel) {
    if (live.value && (target === 'task' || target === 'meeting' || target === 'person')) {
      selectSlot(target === 'person' ? selected.value : OFFICE)
      target = 'codex'
    }
    panel.value = target ?? ''
    onVisibilityChange(!!target)
  }

  function open(index: number) {
    if (index < 0) return
    if (index < STAFF_COUNT) {
      selected.value = index
      show('person')
    } else show(placePanels[index - STAFF_COUNT])
  }

  return { panel, selected, show, open }
}
