import { ref } from 'vue'
import { OFFICE, placePanels } from '../constants/studio'
import { useLive } from './useLive'
import type { Panel } from '../types/studio'

export function usePanel(
  count: () => number,
  onVisibilityChange: (visible: boolean) => void,
  openTasks?: () => void,
) {
  const { live, selectSlot } = useLive()
  const panel = ref<Panel | ''>('')
  const selected = ref(0)

  const visiting = ref(false)

  function show(target?: Panel) {
    visiting.value = target === 'person'
    if (openTasks && (target === 'task' || target === 'meeting')) {
      panel.value = ''
      openTasks()
      return
    }
    if (
      live.value &&
      (target === 'task' ||
        target === 'meeting' ||
        (target === 'person' && !window.studio?.workspace))
    ) {
      selectSlot(target === 'person' ? selected.value : OFFICE)
      target = 'codex'
    }
    panel.value = target ?? ''
    onVisibilityChange(!!target)
  }

  function open(index: number) {
    if (index < 0) return
    if (index < count()) {
      selected.value = index
      show('person')
    } else show(placePanels[index - count()])
  }

  return { visiting, panel, selected, show, open }
}
