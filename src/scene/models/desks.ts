import type * as T from 'three'
import type { Layout } from '../layout'
import { group, box, ball, cyl, rod, batch, type Parent } from '../helpers/geometry'
import { ink, white, wood, leg, mint, brass } from '../helpers/materials'
import { surface, panel, sign, shadow } from '../helpers/textures'
import { chair, plant, mug } from './furniture'

export function createDesks(
  scene: T.Scene,
  { points, count }: Layout,
  obstacle: (x: number, z: number, width: number, depth: number) => void,
) {
  const displays: T.CanvasTexture[] = []
  for (let i = 0; i <= count; i++) {
    const { x, z } = points[i],
      desk = group(scene, x, 0, z)
    if (i !== count) {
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
    const top = i === count ? 1.24 : 1.19
    const work = group(desk, 0, top, i === count ? -0.24 : 0)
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
    const tex = surface(600, 324, () => {}, scene.userData.lowDetail ? 0.6 : 1)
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
    if (i !== count) {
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
  return displays
}
function rugDesk(desk: Parent, tone: string) {
  box(desk, tone, 0, 0.028, 0.005, 3.43, 0.046, 2.84, 0.022)
  for (const k of [-1, 1]) box(desk, '#c5d7c9', 0, 0.053, 1.315 * k, 3.204, 0.003, 0.016)
}
