import * as T from 'three'
import { box, group } from './helpers/geometry'
import type { Layout } from './layout'
import type { Person } from '../types/person'
import type { Workstation } from '../types/studio'

// Each desk has a task light and a small tray of delivered work. Handoffs are
// triggered by a dependency becoming runnable, never by a random timer.
export function teamActivity(scene: T.Scene, layout: Layout) {
  const desks = layout.stations.map(({ x, z }) => {
    const root = group(scene, x, 0, z)
    root.visible = false
    const light = new T.MeshBasicMaterial()
    box(root, light, 0, 1.12, 1.25, 2.65, 0.07, 0.04)
    const tray = group(root, -1.18, 1.205, 0.44)
    box(tray, '#367f85', 0, 0, 0, 0.6, 0.055, 0.75)
    box(tray, '#fff2cb', 0, 0.049, 0, 0.5, 0.045, 0.66)
    for (let i = 0; i < 3; i++) box(tray, '#648593', 0, 0.078, -0.18 + i * 0.13, 0.34, 0.01, 0.035)
    const packet = group(scene)
    packet.visible = false
    box(packet, '#ffd174', 0, 0, 0, 0.56, 0.4, 0.065)
    for (const side of [-1, 1])
      box(packet, '#aa6131', side * 0.125, 0.066, 0.04, 0.32, 0.03, 0.025).rotation.z = side * 0.62
    return {
      root,
      light,
      tray,
      packet,
      active: false,
      look: 0,
      from: -1,
      start: 0,
      key: '',
      report: 0,
    }
  })
  function sync(people: Person[], stations: Workstation[]) {
    const now = performance.now() / 1000
    desks.forEach((desk, i) => {
      const { work, status } = stations[i]
      desk.root.visible = !!work
      desk.active = !!work && status === '工作中'
      desk.tray.visible = !!work?.done
      const previous = desk.key
      desk.key = work
        ? [work.taskId, work.job, status === '等待授权' ? '工作中' : status].join('/')
        : ''
      if (!work) {
        desk.look = desk.report = 0
        desk.packet.visible = false
        return
      }
      desk.light.color.set(
        desk.active
          ? '#53ffe3'
          : status === '已交付'
            ? '#83caff'
            : ['失败', '需要处理', '已中断'].includes(status)
              ? '#ff7859'
              : '#ffca6e',
      )
      const from = people.findIndex(
        (p, n) =>
          n !== i &&
          p.id != null &&
          work.upstream?.includes(p.id) &&
          stations[n].work?.taskId === work.taskId,
      )
      desk.look =
        status === '等上游' && from >= 0
          ? Math.sign(layout.stations[from].x - layout.stations[i].x) * 0.8
          : 0
      if (previous && previous !== desk.key && status === '已交付') desk.report = now
      if (!desk.active) desk.packet.visible = false
      if (desk.active && from >= 0 && previous && previous !== desk.key) {
        desk.from = from
        desk.start = now
        desk.packet.visible = true
      }
    })
  }
  function frame(i: number, t: number) {
    const d = desks[i]
    if (!d?.root.visible) return undefined
    if (d.active) d.light.color.setRGB(0.09, 0.8 + 0.2 * Math.cos(t * 5), 0.67)
    if (d.packet.visible) {
      const a = layout.stations[d.from],
        b = layout.stations[i]
      const u = Math.min(1, Math.max(0, (t - d.start) / 1.4))
      d.packet.position.set(
        a.x + (b.x - a.x) * u,
        2.04 + 1.05 * Math.sin(u * Math.PI),
        a.z + (b.z - a.z) * u + 0.5,
      )
      d.packet.rotation.set(-0.42, 0, 0.2 * Math.sin(u * 6))
      if (u >= 1) d.packet.visible = false
    }
    return d
  }
  return { sync, frame }
}
