import * as T from 'three'
import type { Screen } from './live'
import {
  ball,
  box,
  rod,
  cyl,
  group,
  batch,
  shadow,
  sign,
  chair,
  mug,
  plant,
  ink,
  white,
  wood,
  leg,
  mint,
  brass,
  surface,
  panel,
  type Parent,
} from './art'
import { roster, type Person } from './people'
export const stations = roster.map((_, i) => ({
  x: ((i % 4) - 1.5) * 4,
  z: (Math.floor(i / 4) - 1) * 4 - 0.16,
}))
export const boss = { x: -10.65, z: -4.48 }
export const meeting = { x: 10.53, z: -4 }
export const coffee = { x: 11.4, z: 3.3 }
export const points = [...stations, boss, meeting, coffee]
const frame = '#245065',
  wall = '#144f59',
  rim = '#23364a',
  walnut = '#a35f3d'
const rng = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const rnd = rng(447)
export function office(scene: T.Scene) {
  const blocks: number[][] = []
  const obstacle = (x: number, z: number, w: number, d: number) =>
    blocks.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2])
  const base = group(scene)
  box(base, rim, 0, -0.43, 0, 26.3, 0.75, 14.4, 0.31)
  box(base, '#ec9455', 0, -0.175, 0, 26.22, 0.24, 14.27, 0.1)
  const floor = surface(2048, 1104, (v) => {
    for (let j = 0; j < 32; j++)
      for (let i = -1; i < 7; i++) {
        let x = i * 360 - (j % 3) * 120,
          y = j * 34.5
        v.fillStyle = ['#edbd8a', '#f1c593', '#ecb881', '#f5c991', '#eab684'][Math.floor(rnd() * 5)]
        v.fillRect(x, y, 361, 36)
        v.fillStyle = '#80372548'
        v.fillRect(x, y, 359, 1.4)
        v.fillRect(x, y, 1.4, 34)
        for (let l = 0; l < 14; l++) {
          v.fillStyle = rnd() > 0.5 ? '#74332415' : '#fff7cc30'
          v.fillRect(x + rnd() * 280, y + 3 + rnd() * 31, 25 + rnd() * 50, 1)
        }
      }
  })
  box(base, new T.MeshStandardMaterial({ map: floor }), 0, -0.05, 0, 26, 0.1, 14)
  // A skyline texture fills the rear windows in both views.
  const sky = surface(3072, 550, (v) => {
    const g = v.createLinearGradient(0, 0, 0, 550)
    g.addColorStop(0, '#6cbfeb')
    g.addColorStop(0.62, '#ffe5b1')
    g.addColorStop(1, '#f5ad8e')
    v.fillStyle = g
    v.fillRect(0, 0, 3072, 550)
    v.fillStyle = '#fff3cc'
    v.beginPath()
    v.arc(2030, 139, 77, 0, 7)
    v.fill()
    for (let i = 0; i < 36; i++) {
      v.fillStyle = '#fffcf39c'
      v.beginPath()
      v.ellipse(rnd() * 3072, rnd() * 210, 35 + rnd() * 117, 4 + rnd() * 8, 0, 0, 7)
      v.fill()
    }
    for (let l = 0; l < 3; l++)
      for (let x = -20; x < 3072;) {
        let w = 38 + rnd() * 92,
          y = 93 + rnd() * 238 + l * 88
        v.fillStyle = ['#a5bbc9', '#729cba', '#437294'][l]
        v.fillRect(x, y, w, 550 - y)
        v.fillRect(x + w * 0.3, y - 18, w * 0.4, 25)
        v.fillStyle = '#1b437733'
        v.fillRect(x, y, w * 0.25, 550 - y)
        for (let i = x + 7; i < x + w - 5; i += 15)
          for (let j = y + 14; j < 550; j += 21) {
            v.fillStyle = rnd() > 0.75 ? '#ffe6a5' : '#d6fcff66'
            v.fillRect(i, j, 8, 12)
          }
        x += w + 3
      }
  })
  panel(base, sky, 0, 2.43, -7.04, 26, 4.94)
  for (let i = -6; i <= 6; i++) {
    box(base, frame, i * 2, 2.47, -6.94, 0.095, 4.93, 0.115)
  }
  for (const y of [0.12, 1.04, 4.88]) box(base, frame, 0, y, -6.92, 26, 0.13, 0.19)
  box(base, wood, 0, 0.89, -6.79, 26, 0.14, 0.46)
  box(base, wall, 0, 0.39, -6.89, 26, 0.78, 0.25)
  box(base, rim, 0, 4.97, -6.88, 26.18, 0.22, 0.44, 0.08)
  box(base, wall, 0, 2.54, -6.69, 6.03, 4.99, 0.34, 0.08)
  for (const i of [-1, 1]) {
    for (let j = 0; j < 6; j++) box(base, wood, i * (2.99 + 0.148 * j), 2.54, -6.49, 0.081, 4.97, 0.25)
    box(base, wall, i * 12.95, 1.91, -3.48, 0.16, 3.82, 7)
    box(base, frame, i * 12.95, 0.43, 3.5, 0.16, 0.86, 7)
    box(base, wood, i * 12.95, 0.902, 3.5, 0.26, 0.1, 7.08)
    for (const z of [-6.9, -0.1]) box(base, frame, i * 12.92, 2.47, z, 0.23, 4.94, 0.22)
    for (const z of [-5.81, -1.84, 2.99]) {
      plant(base, i * 12.35, 0, z, 1.25)
      obstacle(i * 12.35, z, 0.86, 0.86)
    }
  }
  // Illuminated brand on the feature wall.
  const glow = new T.MeshBasicMaterial({ color: '#5dfff2' })
  for (let i = -1; i <= 1; i++) {
    let b = box(base, glow, i * 0.32, 3.81, -6.475, 0.196, i === 0 ? 0.85 : 0.5, 0.08)
    b.rotation.z = -0.38
  }
  sign(base, 'PHM  AI  STUDIO', 0, 2.94, -6.485, 5.08, 0.93)
  sign(base, '数 字 员 工 研 发 中 心', 0, 2.15, -6.485, 4.04, 0.55, '#89ead6')
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) plant(base, i * 2 + 0.38, 0.98, -6.68, 0.37)
  function rug(x: number, z: number, w: number, d: number, c: string) {
    box(base, c, x, 0.023, z, w, 0.046, d, 0.023)
    box(base, '#fff3c4', x, 0.046, z, w - 0.16, 0.006, d - 0.16)
    box(base, c, x, 0.05, z, w - 0.189, 0.004, d - 0.189)
  }
  const glass = new T.MeshStandardMaterial({
    color: '#8ceaff',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  })
  for (const i of [-1, 1]) {
    const x = i * 8.08
    obstacle(x, -4.66, 0.13, 4.6)
    for (const z of [-6.91, -4.66, -2.4]) box(base, frame, x, 1.72, z, 0.085, 3.44, 0.09)
    for (const y of [0.1, 0.98, 3.42]) box(base, frame, x, y, -4.65, 0.11, 0.09, 4.57)
    box(base, glass, x, 1.71, -4.65, 0.035, 3.32, 4.46)
    box(base, frame, 10.5 * i, 0.44, -0.07, 4.89, 0.88, 0.36)
    box(base, wood, 10.5 * i, 0.91, -0.07, 4.91, 0.12, 0.43)
    obstacle(10.5 * i, -0.07, 4.95, 0.43)
    for (let j = -2; j <= 2; j++) plant(base, 10.5 * i + j * 0.91, 0.97, -0.07, 0.54)
  }
  rug(boss.x, -3.63, 4.18, 5.75, '#277675')
  chair(base, boss.x, -5.19, '#9d4835')
  box(base, walnut, boss.x, 0.58, -4.12, 3.12, 1.1, 0.84, 0.08)
  box(base, wood, boss.x, 1.156, -4.12, 3.4, 0.16, 1.12, 0.069)
  box(base, brass, boss.x, 0.82, -3.69, 1.54, 0.37, 0.06)
  sign(base, 'CEO   /   主 控 席', boss.x, 0.82, -3.65, 1.39, 0.265)
  for (const i of [-1, 1]) {
    cyl(base, '#d98748', boss.x + i * 0.8, 0.365, -2.25, 0.41, 0.62)
    cyl(base, '#ffba5e', boss.x + i * 0.8, 0.71, -2.25, 0.429, 0.116)
  }
  obstacle(boss.x, -4.64, 3.35, 2.12)
  for (const i of [-1, 1]) obstacle(boss.x + i * 0.8, -2.25, 0.8, 0.8)
  rug(meeting.x, -3.69, 4.13, 5.62, '#5275a0')
  box(base, wood, 10.53, 1, -3.57, 1.67, 0.14, 3.72, 0.067)
  for (const z of [-4.78, -3.55, -2.32]) {
    cyl(base, leg, 10.53, 0.52, z, 0.13, 1)
    for (const i of [-1, 1]) {
      const a = group(base, 10.54 + i * 1.28, 0, z)
      a.rotation.y = (-i * Math.PI) / 2
      box(a, '#29abab', 0, 0.61, 0, 0.82, 0.19, 0.8, 0.09)
      box(a, '#236282', 0, 0.935, -0.33, 0.82, 0.69, 0.17, 0.082)
      cyl(a, ink, 0, 0.34, 0, 0.081, 0.62)
      cyl(a, ink, 0, 0.1, 0, 0.33, 0.074)
    }
    box(base, white, 10.3, 1.088, z, 0.48, 0.025, 0.67).rotation.y = 0.23
    mug(base, 10.98, 1.08, z, '#fc764a')
  }
  obstacle(10.53, -3.56, 3.4, 3.45)
  box(base, ink, 10.54, 2.63, -6.55, 4.3, 2.42, 0.128, 0.063)
  const screen = surface(768, 416, (v) => {
    v.fillStyle = '#0c344a'
    v.fillRect(0, 0, 768, 416)
    v.fillStyle = '#6af7db'
    v.font = 'bold 25px Arial'
    v.fillText('PHM   /   PROJECT  LAB', 38, 55)
    v.fillStyle = '#ffffff'
    v.font = 'bold 47px Microsoft YaHei'
    v.fillText('研发会议室', 36, 130)
    for (let i = 0; i < 12; i++) {
      v.fillStyle = i === 4 ? '#ffb056' : '#2ac2b3'
      v.fillRect(43 + i * 58, 360, 35, -60 - 120 * rnd())
    }
  })
  panel(base, screen, 10.54, 2.63, -6.47, 4.12, 2.25)
  // Lounge and espresso counter
  rug(-10.41, 3.52, 4.49, 5.56, '#d47154')
  const sofa = group(base, -11.7, 0, 3.52)
  sofa.rotation.y = Math.PI / 2
  box(sofa, '#228884', 0, 0.48, 0, 3.75, 0.7, 1.44, 0.21)
  box(sofa, '#269792', 0, 1.07, -0.54, 3.79, 1.24, 0.55, 0.24)
  for (let i = -1; i <= 1; i++) {
    box(sofa, '#46c3b1', i * 1.1, 0.83, 0.13, 1.065, 0.36, 1.11, 0.17)
    if (i)
      box(sofa, i > 0 ? '#ffb438' : white, i * 1.135, 1.34, 0, 0.78, 0.74, 0.31, 0.148).rotation.z =
        0.2 * i
  }
  for (const i of [-1, 1]) box(sofa, '#268683', i * 1.816, 0.8, 0, 0.32, 0.85, 1.51, 0.15)
  obstacle(-11.7, 3.52, 1.6, 4)
  cyl(base, leg, -9.78, 0.43, 3.58, 0.17, 0.81)
  cyl(base, wood, -9.78, 0.84, 3.58, 0.86, 0.135, 0.86, 32)
  mug(base, -9.5, 0.915, 3.5, white)
  plant(base, -10.07, 0.92, 3.66, 0.39)
  obstacle(-9.78, 3.58, 1.68, 1.68)
  for (const z of [1.81, 5.5]) {
    cyl(base, '#e89831', -9.35, 0.39, z, 0.5, 0.676)
    cyl(base, '#ffbf48', -9.35, 0.75, z, 0.518, 0.135)
    obstacle(-9.35, z, 0.91, 0.91)
  }
  rug(10.44, 3.58, 4.49, 5.64, '#32696b')
  box(base, walnut, 10.61, 1.74, 1, 4, 3.38, 0.43)
  for (let i = 0; i < 20; i++) box(base, wood, 8.8 + 0.19 * i, 1.72, 1.24, 0.09, 3.37, 0.082)
  for (const y of [1.77, 2.42]) {
    box(base, leg, 10.61, y, 1.42, 4.04, 0.086, 0.45)
    for (let i = 0; i < 7; i++) {
      if (i % 3 === 0) plant(base, 8.97 + i * 0.54, y + 0.05, 1.45, 0.32)
      else mug(base, 9.03 + i * 0.52, y + 0.05, 1.45, white)
    }
  }
  box(base, wall, 10.61, 2.96, 1.38, 2.98, 0.78, 0.12, 0.05)
  sign(base, 'STUDIO  CAFÉ', 10.61, 2.97, 1.455, 2.63, 0.572, '#ffe096')
  box(base, '#e6904a', 10.61, 0.7, 2.31, 4.01, 1.32, 1.32, 0.1)
  box(base, white, 10.61, 1.385, 2.31, 4.19, 0.146, 1.47, 0.06)
  obstacle(10.61, 1.94, 4.17, 2.32)
  box(base, ink, 11.52, 1.879, 2.1, 1.19, 0.86, 0.77, 0.107)
  box(base, '#a1b6bb', 11.52, 2.061, 2.49, 1.1, 0.334, 0.18, 0.066)
  for (let j = 0; j < 3; j++) {
    mug(base, 9.75 + j * 0.41, 1.46, 2.39, j === 2 ? mint : ink)
    const x = 9.31 + j * 1.23
    obstacle(x, 3.85, 0.79, 0.79)
    cyl(base, ink, x, 0.48, 3.85, 0.08, 0.9)
    cyl(base, leg, x, 0.117, 3.85, 0.34, 0.107)
    cyl(base, '#f7993e', x, 0.957, 3.85, 0.39, 0.18)
  }
  plant(base, 8.99, 1.46, 2.07, 0.65)
  for (const x of [-12.1, 12.1, -7.57, 7.57]) {
    plant(base, x, 0, 6.11, 1.16)
    obstacle(x, 6.11, 0.89, 0.89)
  }
  batch(base)
  const displays: T.CanvasTexture[] = []
  for (let i = 0; i <= 12; i++) {
    const { x, z } = points[i],
      desk = group(scene, x, 0, z)
    if (i !== 12) {
      const tone = ['#377e89', '#53699b', '#bd6951', '#258886'][i % 4]
      rugDesk(desk, tone)
      chair(desk, 0, -0.62, tone)
      for (const side of [-1, 1]) {
        box(desk, ink, side * 1.307, 0.61, 0.61, 0.112, 1.11, 0.847, 0.04)
        box(desk, leg, side * 1.307, 0.119, 0.61, 0.28, 0.105, 1.062, 0.044)
      }
      box(desk, ink, 0, 1.038, 0.618, 3.01, 0.121, 1.15, 0.044)
      box(desk, wood, 0, 1.117, 0.618, 3.19, 0.138, 1.25, 0.065)
      box(desk, '#475269', 0.91, 0.588, 0.59, 0.59, 0.861, 0.877, 0.074)
      for (let n = 0; n < 3; n++) {
        box(desk, '#63718c', 0.91, 0.339 + 0.265 * n, 1.036, 0.53, 0.232, 0.05, 0.022)
        box(desk, ink, 0.91, 0.38 + 0.265 * n, 1.071, 0.18, 0.038, 0.025)
      }
      shadow(desk, 0, 0.55, 3.74, 2.04, 0.068)
      obstacle(x, z, 3.16, 2.45)
    }
    const top = i === 12 ? 1.24 : 1.19
    const work = group(desk, 0, top, i === 12 ? -0.24 : 0)
    box(work, ink, -0.1, 0.014, 0.526, 1.79, 0.026, 0.919, 0.011)
    box(work, '#92a4ad', -0.04, 0.057, 0.216, 0.896, 0.057, 0.281, 0.027)
    for (let n = 0; n < 10; n++)
      for (let k = 0; k < 3; k++)
        box(work, white, n * 0.085 - 0.422, 0.094, 0.132 + k * 0.08, 0.074, 0.038, 0.061)
    ball(work, white, 0.621, 0.071, 0.24, 0.098, 0.069, 0.146)
    const mon = group(work, -0.381, 0, 0.874)
    mon.rotation.y = -0.18
    box(mon, leg, 0, 0.05, 0, 0.55, 0.075, 0.35, 0.03)
    box(mon, ink, 0, 0.364, 0, 0.115, 0.645, 0.09)
    box(mon, '#1a2b40', 0, 0.69, 0, 1.57, 0.923, 0.104, 0.049)
    box(mon, '#33455a', 0, 0.652, 0.071, 0.455, 0.425, 0.072, 0.034)
    for (let k = -1; k <= 1; k++)
      box(
        mon,
        k === 0 ? '#a2efde' : mint,
        0.072 * k,
        0.662,
        0.109,
        0.048,
        k === 0 ? 0.216 : 0.137,
        0.015,
      ).rotation.z = -0.34
    const tex = surface(600, 324, () => {})
    displays.push(tex)
    const display = group(mon, 0, 0.69, -0.055)
    display.rotation.y = Math.PI
    panel(display, tex, 0, 0, 0, 1.478, 0.832)
    mug(work, 0.919, 0, 0.443, i % 2 ? white : '#ff7647')
    if (i % 3 === 1) plant(work, 1.257, 0, 0.86, 0.383)
    else {
      const lamp = group(work, 1.246, 0, 0.936)
      cyl(lamp, leg, 0, 0.038, 0, 0.166, 0.072)
      rod(lamp, leg, [0, 0, 0], [0.077, 0.425, 0], 0.03)
      rod(lamp, leg, [0.077, 0.425, 0], [-0.238, 0.71, 0], 0.028)
      const cap = group(lamp, -0.239, 0.69, 0)
      cap.rotation.z = -0.52
      cyl(cap, i % 2 ? mint : brass, 0, -0.09, 0, 0.085, 0.237, 0.18)
      cyl(cap, white, 0, -0.21, 0, 0.152, 0.014)
    }
    if (i !== 12) {
      for (let k = 0; k < 2; k++)
        box(
          work,
          k ? white : '#da594c',
          -1.23,
          0.044 + k * 0.066,
          0.368,
          0.451,
          0.055,
          0.344,
        ).rotation.y = 0.11 * k
      box(work, ink, 0.99, 0.758, 1.04, 0.633, 0.31, 0.07, 0.033)
      sign(work, String(i + 1).padStart(2, '0'), 0.99, 0.762, 1.081, 0.93, 0.286, '#ffdfa1')
      box(work, leg, 0.99, 0.318, 1.045, 0.044, 0.66, 0.043)
    }
    batch(desk)
  }
  function refresh(people: Person[], status: string[], task: string, screens?: Screen[]) {
    displays.forEach((t, i) => {
      const v = (t.image as HTMLCanvasElement).getContext('2d')!
      v.fillStyle = '#11263c'
      v.fillRect(0, 0, 600, 324)
      v.fillStyle = '#66ead4'
      v.font = 'bold 24px Arial'
      v.fillText('PHM   /   ' + (i === 12 ? 'CEO' : ('0' + (i + 1)).slice(-2)), 28, 43)
      v.fillStyle = '#ffc076'
      v.font = 'bold 23px Microsoft YaHei'
      v.fillText(screens ? 'CODEX' : '模拟演示', 458, 44)
      v.fillStyle = 'white'
      v.font = 'bold 38px Microsoft YaHei'
      v.fillText(
        i === 12 ? '老板办公室' : people[i].name + ' · ' + (screens ? roster[i][1] : people[i].role),
        28,
        118,
        550,
      )
      v.font = 'bold 29px Microsoft YaHei'
      v.fillStyle = '#57e5c6'
      if (screens) {
        const s = screens[i]
        v.fillText([s.status, s.kind, s.time].filter(Boolean).join(' · '), 28, 176, 545)
        const str = (s.output || s.title || [s.roleKey, s.emptyHint].filter(Boolean).join(' · '))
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
      v.fillText(status[i] || '任务中心', 28, 179)
      v.fillStyle = '#cbe4fc'
      v.font = 'bold 30px Microsoft YaHei'
      v.fillText(status[i] === '待命' ? '等待分配任务' : task, 28, 235, 540)
      for (let j = 0; j < 18; j++) {
        v.fillStyle = ['#50d7c8', '#6391b6', '#f7b262'][j % 3]
        v.fillRect(29 + 30 * j, 292, 22, -8 - ((j * 17 + i) % 27))
      }
      t.needsUpdate = true
    })
  }
  return { blocks, refresh }
}
function rugDesk(desk: Parent, tone: string) {
  box(desk, tone, 0, 0.028, 0.005, 3.43, 0.046, 2.84, 0.022)
  for (const k of [-1, 1]) box(desk, '#c5d7c9', 0, 0.053, 1.315 * k, 3.204, 0.003, 0.016)
}
