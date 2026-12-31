import type { DemoTask } from '../types/studio'

export function demoStatus(index: number, demo: DemoTask) {
  const { phase, meeting, attendees, frontend, tester } = demo
  if (meeting && attendees.includes(index)) return '会议中'
  if (phase === 0) return '待命'
  if (index === frontend && (frontend !== tester || phase === 1))
    return phase === 1 ? '工作中' : '已交付'
  if (index === tester) return ['待命', '待复核', '工作中', '已复核', '已复核'][phase]
  return '待命'
}
