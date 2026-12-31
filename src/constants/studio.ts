// Fixed slots belong to the browser demo and Codex roles only. Scene locations follow the actual desks.
export const STAFF_COUNT = 12
export const OFFICE = STAFF_COUNT
export const MEETING_ROOM = STAFF_COUNT + 1
export const CAFE = STAFF_COUNT + 2
export const places = ['老板办公室', '研发会议室', '咖啡休息区'] as const
export const placePanels = ['task', 'meeting', 'cafe'] as const
export const panelTitles = {
  town: '工位小镇',
  codex: 'Codex 工作台',
  staff: '员工名册',
  person: '员工工位',
  edit: '编辑员工',
  task: places[0],
  cafe: places[2],
  meeting: places[1],
  help: '操作指南',
  prefs: '工作室设置',
}
