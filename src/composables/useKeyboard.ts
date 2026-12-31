import { onBeforeUnmount, onMounted } from 'vue'
import type { ShowPanel } from '../types/studio'

interface KeyboardActions {
  outside:()=>boolean
  panelOpen: () => boolean
  firstPerson: () => boolean
  locked: () => boolean
  show: ShowPanel
  mode: (firstPerson: boolean) => void
  interact: () => void
  meeting: () => void
  toggleTags: () => void
}

export function useKeyboard(actions: KeyboardActions) {
  function keys(e: KeyboardEvent) {
    if(actions.outside()&&!actions.panelOpen())return
    if (e.key === 'Escape') {
      if (actions.panelOpen()) {
        if(actions.outside()) e.stopImmediatePropagation()
        actions.show()
        return
      }
      if (actions.firstPerson() && !actions.locked()) actions.mode(false)
      return
    }
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement ||
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    )
      return
    if (e.code === 'Tab' && !actions.panelOpen()) {
      e.preventDefault()
      actions.show('staff')
      return
    }
    if (actions.panelOpen()) return
    if (e.code === 'KeyF') actions.mode(!actions.firstPerson())
    if (e.code === 'KeyE' && actions.firstPerson()) actions.interact()
    if (e.code === 'KeyM') actions.meeting()
    if (e.code === 'KeyT') actions.show('task')
    if (e.code === 'KeyH') actions.toggleTags()
  }
  onMounted(() => window.addEventListener('keydown', keys))
  onBeforeUnmount(() => window.removeEventListener('keydown', keys))
}
