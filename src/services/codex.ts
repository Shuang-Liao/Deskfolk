import type { LiveState } from '../types/live'

export function hasCodexBridge() {
  return !!window.studio
}

export function runCommand(op: string, args: unknown) {
  if (!window.studio) throw new Error('真实模式请使用桌面应用')
  return window.studio.run(op, args)
}

export function subscribeToStudio(publish: (state: LiveState) => void) {
  return window.studio?.listen(publish)
}
