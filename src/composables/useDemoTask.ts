import { computed, reactive, ref, type Ref } from 'vue'
import { deliver } from './town'
import { FRONTEND, TESTER, issue, stages } from '../constants/demo'
import type { Person } from '../types/person'
import type { DemoTask, Notify, ShowPanel } from '../types/studio'

export function useDemoTask(team: Ref<Person[]>, show: ShowPanel, toast: Notify) {
  const phase = ref(0)
  const round = ref(1)
  const feedback = ref('')
  const note = ref('')
  const demo: DemoTask = reactive({
    phase,
    round,
    title: computed(() => (round.value > 1 ? issue + ' · 第 ' + round.value + ' 轮' : issue)),
    stage: computed(() => stages[phase.value]),
    meeting: false,
    latest: '',
    log: [] as string[],
  })

  function reset() {
    demo.meeting = false
    phase.value = 0
    round.value = 1
    feedback.value = demo.latest = note.value = ''
    demo.log = []
    toast('模拟任务已重置')
  }
  function advance() {
    demo.meeting = false
    if (phase.value === 4) {
      reset()
      return
    }
    demo.log.push(
      [
        '主管已分派 · ' +
          team.value[FRONTEND].name +
          ' 负责前端，' +
          team.value[TESTER].name +
          ' 负责复核',
        team.value[FRONTEND].name + ' 已提交十项同屏方案',
        team.value[TESTER].name + ' 复核通过 · 1024 和 1366 宽度均可见十项',
        '老板已验收 · 任务完成',
      ][phase.value],
    )
    if (phase.value===3) deliver([FRONTEND, TESTER])
    phase.value++
    toast(demo.stage.description)
    if (phase.value < 3) show()
    else show('task')
  }
  function back() {
    demo.meeting = false
    demo.latest = feedback.value.trim() || '请调整窄屏下的标签间距'
    demo.log.push('老板退回 · ' + demo.latest)
    phase.value = 1
    round.value++
    feedback.value = ''
    show()
    toast('已退回给 ' + team.value[FRONTEND].name)
  }
  function supplement() {
    if (!note.value.trim()) return
    demo.latest = note.value.trim()
    demo.log.push('追加要求 · ' + demo.latest)
    note.value = ''
    toast('已加入本轮模拟任务')
  }

  function toggleMeeting() {
    demo.meeting = !demo.meeting
    show()
    toast(demo.meeting ? '产品、前端、测试已到会议室 · M 结束会议' : '会议结束，已返回工位')
  }
  return { demo, feedback, note, reset, advance, back, supplement, toggleMeeting }
}
