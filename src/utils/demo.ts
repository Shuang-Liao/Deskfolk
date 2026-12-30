import { attendees, FRONTEND, TESTER } from '../constants/demo'

export function demoStatus(index: number, phase: number, meeting: boolean) {
  if (meeting && attendees.includes(index)) return '会议中'
  if (phase === 0) return '待命'
  if (index === FRONTEND) return phase === 1 ? '工作中' : '已交付'
  if (index === TESTER) return ['待命', '待复核', '工作中', '已复核', '已复核'][phase]
  return '待命'
}
