import { OFFICE } from './studio'

export const FRONTEND = 4
export const TESTER = 8
export const attendees = [0, FRONTEND, TESTER]
export const issue = '柏拉图默认展示十项'
export const chartValues = [75, 65, 58, 50, 46, 39, 32, 24, 16, 12]
export const stages = [
  {
    label: '待发布',
    action: '发布模拟任务',
    owner: OFFICE,
    description: '老板电脑中有一份演示需求。发布后，前端和测试将按顺序接手。',
  },
  {
    label: '前端开发',
    action: '提交测试',
    owner: FRONTEND,
    description: '前端调整横轴标签和柱间距，让十项数据在同一屏内显示。',
  },
  {
    label: '窄屏复核',
    action: '通过复核',
    owner: TESTER,
    description: '测试检查窄屏下的十根柱子与标签，确认无需横向拖动。',
  },
  {
    label: '待验收',
    action: '确认验收',
    owner: OFFICE,
    description: '窄屏检查已通过。请老板查看演示结果，决定验收或退回。',
  },
  {
    label: '已验收',
    action: '重新体验',
    owner: OFFICE,
    description: '本轮演示已结束，结果仅保留在当前体验中。',
  },
] as const
