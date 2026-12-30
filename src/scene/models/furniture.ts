import * as T from 'three'
import { box, ball, rod, cyl, group, mesh, shape, type Parent } from '../helpers/geometry'
import { white, ink, leg } from '../helpers/materials'
import { shadow } from '../helpers/textures'

export function mug(p: Parent, x: number, y: number, z: number, c: string) {
  cyl(p, c, x, y + 0.106, z, 0.107, 0.21, 0.092)
  cyl(p, '#663620', x, y + 0.213, z, 0.087, 0.006)
  const o = mesh(
    p,
    shape('handle', () => new T.TorusGeometry(0.058, 0.016, 6, 12)),
    c,
    x + 0.102,
    y + 0.116,
    z,
  )
  o.rotation.y = 0.4
}
export function plant(p: Parent, x: number, y: number, z: number, s = 1, pot = white) {
  const a = group(p, x, y, z)
  a.scale.setScalar(s)
  cyl(a, pot, 0, 0.29, 0, 0.38, 0.58, 0.28)
  cyl(a, pot, 0, 0.555, 0, 0.402, 0.11)
  cyl(a, '#56402b', 0, 0.612, 0, 0.36, 0.02)
  for (let j = 0; j < 10; j++) {
    const f = group(a, 0, 0.57, 0)
    f.rotation.y = j * 2.4
    const t = 0.43 + (j % 4) * 0.27,
      clr = ['#258365', '#4fba72', '#177969', '#89cb61'][j % 4]
    const leaf = ball(f, clr, 0.24, t * 0.7, 0, 0.16, t * 0.63, 0.085)
    leaf.rotation.z = -0.64 / t
    rod(f, '#388356', [0, 0, 0], [0.24, t * 0.7, 0], 0.02)
  }
}
export function chair(p: Parent, x: number, z: number, c: string, spin = 0) {
  const a = group(p, x, 0, z)
  a.rotation.y = spin
  shadow(a, 0, 0, 1.8, 1.4, 0.055)
  cyl(a, ink, 0, 0.34, 0, 0.09, 0.55)
  for (let i = 0; i < 5; i++) {
    const g = group(a)
    g.rotation.y = i * 1.257
    box(g, leg, 0, 0.16, 0.23, 0.08, 0.075, 0.55)
    ball(g, ink, 0, 0.095, 0.48, 0.068, 0.082, 0.075)
  }
  box(a, ink, 0, 0.595, 0, 1, 0.16, 0.92, 0.075)
  box(a, c, 0, 0.71, 0, 1.06, 0.19, 1, 0.09)
  box(a, ink, 0, 1.22, -0.475, 1.09, 1.32, 0.16, 0.08).rotation.x = -0.12
  box(a, c, 0, 1.27, -0.408, 1.04, 1.22, 0.2, 0.1).rotation.x = -0.12
  for (const i of [-1, 1]) {
    box(a, ink, i * 0.52, 0.84, 0, 0.07, 0.44, 0.08)
    box(a, leg, i * 0.52, 1.05, 0, 0.13, 0.08, 0.52, 0.035)
  }
}
