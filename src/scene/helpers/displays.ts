import { town } from '../../composables/town'
import { tr } from '../../i18n'
import type * as T from 'three'
import { roster } from '../../constants/people'
import type { Screen } from '../../types/live'
import type { Workstation } from '../../types/studio'
import type { Person } from '../../types/person'
import type { Layout } from '../layout'
import { group, box, type Parent } from './geometry'
import { ink } from './materials'
import { surface, panel } from './textures'

export function createSigns(shell: Parent, { stations }: Layout) {
  return stations.map((p) => {
    const anchor = group(shell, p.x, 3.32, p.z + 0.6)
    const tex = surface(720, 152, () => {})
    box(anchor, ink, 0, 0, 0, 2.86, 0.644, 0.058, 0.025).castShadow = false
    panel(anchor, tex, 0, 0, 0.031, 2.82, 0.6)
    const back = group(anchor)
    back.rotation.y = Math.PI
    panel(back, tex, 0, 0, 0.031, 2.82, 0.6)
    return tex
  })
}

// A snapshot refresh may contain changes only to chat or settings. Do not
// repaint and re-upload every workstation texture in that case.
function changed(
  tex: T.CanvasTexture,
  person: Person | undefined,
  state: string,
  title: string,
  screen?: Screen,
) {
  if (screen) {
    delete tex.userData.label
    return true
  }
  const key = JSON.stringify([town.locale, person?.name, person?.role, state, title])
  if (tex.userData.label === key) return false
  tex.userData.label = key
  return true
}

export function updateSigns(
  signs: T.CanvasTexture[],
  people: Person[],
  states: string[],
  titles: string[],
  screens?: Screen[],
) {
  signs.forEach((tex, i) => {
    if (!changed(tex, people[i], states[i], titles[i], screens?.[i])) return
    const v = (tex.image as HTMLCanvasElement).getContext('2d')!
    v.fillStyle = '#102438'
    v.fillRect(0, 0, 720, 152)
    v.fillStyle = states[i] === '工作中' ? '#56f3c3' : '#75bdf9'
    v.fillRect(14, 14, 9, 124)
    v.font = 'bold 32px Arial'
    v.fillText(String(i + 1).padStart(2, '0'), 48, 58)
    v.fillStyle = '#ffffff'
    v.font = 'bold 40px Microsoft YaHei'
    v.fillText(
      tr(people[i].name) + ' · ' + tr(screens ? roster[i][1] : people[i].role),
      114,
      60,
      553,
    )
    v.fillStyle =
      (screens && !screens[i].id) || states[i] === '待命'
        ? '#afc9dd'
        : ['失败', '有工具失败', '未确认', '已中断'].includes(states[i])
          ? '#ffbe77'
          : '#60e7c7'
    v.font = 'bold 29px Microsoft YaHei'
    v.fillText(
      screens
        ? [
            tr(states[i]),
            screens[i].id ? screens[i].time : screens[i].roleKey,
            screens[i].output.replace(/\s+/g, ' ').replace(/^(.{21}).+$/, '$1…'),
          ]
            .filter(Boolean)
            .join(' · ')
        : states[i] === '待命'
          ? tr('待命  /  暂无分配任务')
          : tr(states[i]) + '  /  ' + tr(titles[i]),
      47,
      120,
      640,
    )
    tex.needsUpdate = true
  })
}

export function updateDisplays(
  displays: T.CanvasTexture[],
  people: Person[],
  status: string[],
  titles: string[],
  real: boolean,
  screens?: Screen[],
  stations?: Workstation[],
) {
  displays.forEach((t, i) => {
    const work = stations?.[i]?.work
    const state = work ? stations![i].status : status[i]
    if (!changed(t, people[i], state, titles[i] + (work?.detail ?? ''), screens?.[i])) return
    const v = (t.image as HTMLCanvasElement).getContext('2d')!
    v.fillStyle = '#11263c'
    v.fillRect(0, 0, 600, 324)
    v.fillStyle = '#66ead4'
    v.font = 'bold 24px Arial'
    v.fillText(
      'Deskfolk   /   ' + (i === people.length ? 'CEO' : String(i + 1).padStart(2, '0')),
      28,
      43,
    )
    v.fillStyle = '#ffc076'
    v.font = 'bold 23px Microsoft YaHei'
    v.fillText(screens ? 'CODEX' : real ? 'AI 员工' : tr('模拟演示'), 458, 44)
    v.fillStyle = 'white'
    v.font = 'bold 38px Microsoft YaHei'
    v.fillText(
      i === people.length
        ? tr('老板办公室')
        : real
          ? people[i].name + ' · ' + people[i].role
          : tr(people[i].name) + ' · ' + tr(screens ? roster[i][1] : people[i].role),
      28,
      118,
      550,
    )
    v.font = 'bold 29px Microsoft YaHei'
    v.fillStyle = '#57e5c6'
    if (screens) {
      const s = screens[i]
      v.fillText([tr(s.status), tr(s.kind), s.time].filter(Boolean).join(' · '), 28, 176, 545)
      const str = (s.output || s.title || [s.roleKey, tr(s.emptyHint)].filter(Boolean).join(' · '))
        .replace(/\s+/g, ' ')
        .trim()
      v.fillStyle = '#dcf0ff'
      v.font = '25px Microsoft YaHei'
      let row = '',
        rows: string[] = []
      for (const c of str.slice(-180)) {
        if (v.measureText(row + c).width > 536) {
          rows.push(row)
          row = ''
        }
        row += c
      }
      if (row) rows.push(row)
      rows.slice(-3).forEach((line, n) => v.fillText(line, 28, 219 + n * 36, 542))
      t.needsUpdate = true
      return
    }
    v.fillText(tr(state || '任务中心'), 28, 179)
    v.fillStyle = '#cbe4fc'
    v.font = 'bold 30px Microsoft YaHei'
    v.fillText(tr(state === '待命' ? '等待分配任务' : titles[i]), 28, 235, 540)
    if (work) {
      v.fillStyle = '#2f506a'
      v.fillRect(28, 272, 540, 12)
      v.fillStyle = '#57e5c6'
      v.fillRect(28, 272, (540 * work.done) / Math.max(work.total, 1), 12)
      t.needsUpdate = true
      return
    }
    for (let j = 0; j < 18; j++) {
      v.fillStyle = ['#50d7c8', '#6391b6', '#f7b262'][j % 3]
      v.fillRect(29 + 30 * j, 292, 22, -8 - ((j * 17 + i) % 27))
    }
    t.needsUpdate = true
  })
}
