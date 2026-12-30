import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export type Parent = T.Object3D
type Paint = string | T.Material
const cache = new Map<string, T.BufferGeometry>(),
  mats = new Map<string, T.Material>()
function shape(k: string, make: () => T.BufferGeometry) {
  if (!cache.has(k)) cache.set(k, make())
  return cache.get(k)!
}
function add<TT extends Parent>(p: Parent, o: TT, x: number, y: number, z: number) {
  p.add(o)
  o.position.set(x, y, z)
  return o
}
export function group(p: Parent, x = 0, y = 0, z = 0) {
  const child = add(p, new T.Group(), x, y, z)
  child.userData.lowDetail = p.userData.lowDetail
  return child
}
export function material(c: Paint) {
  if (typeof c !== 'string') return c
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.86 }))
  return mats.get(c)!
}
function mesh(p: Parent, geo: T.BufferGeometry, c: Paint, x: number, y: number, z: number) {
  const o = add(p, new T.Mesh(geo, material(c)), x, y, z)
  o.castShadow = typeof c === 'string'
  o.receiveShadow = true
  return o
}
export function box(
  p: Parent,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  // Keep rounded silhouettes on faces and furniture, skip small bevels on software renderers.
  if (p.userData.lowDetail && r < 0.075) r = 0
  const o = mesh(
    p,
    r
      ? shape([w, h, d, r].join(), () => mergeVertices(new RoundedBoxGeometry(w, h, d, 1, r)))
      : shape('cube', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
  )
  if (!r) o.scale.set(w, h, d)
  return o
}
export function ball(p: Parent, c: Paint, x: number, y: number, z: number, w: number, h = w, d = w) {
  const segments = p.userData.lowDetail ? (Math.min(w, h, d) < 0.1 ? 6 : 8) : 16
  const o = mesh(
    p,
    shape('ball' + segments, () => new T.SphereGeometry(1, segments, Math.floor(segments * 0.75))),
    c,
    x,
    y,
    z,
  )
  o.scale.set(w, h, d)
  return o
}
export function cyl(
  p: Parent,
  c: Paint,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  r2 = r,
  n = 16,
) {
  if (p.userData.lowDetail) n = Math.min(n, r < 0.08 ? 5 : r < 0.3 ? 8 : 12)
  const o = mesh(
    p,
    shape('c' + r2 / r + ',' + n, () => new T.CylinderGeometry(1, r2 / r, 1, n)),
    c,
    x,
    y,
    z,
  )
  o.scale.set(r, h, r)
  return o
}
export function rod(p: Parent, c: Paint, a: number[], b: number[], r: number) {
  const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const o = cyl(p, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, v.length())
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return o
}
// Bake opaque solids once per rigid part. Animated pivots and textured displays stay separate.
const baked = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
const diffuse = new T.MeshLambertMaterial({ vertexColors: true })
export function batch(root: Parent) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert(),
    items: T.Mesh[] = [],
    parts: T.BufferGeometry[] = []
  root.traverse((m) => {
    if (
      m instanceof T.Mesh &&
      m.material instanceof T.MeshStandardMaterial &&
      !m.material.map &&
      m.material !== baked &&
      !m.material.transparent
    )
      items.push(m)
  })
  for (const m of items) {
    // All solid primitives are indexed. Keep shared vertices when combining rigid parts.
    const geo = m.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
    geo.deleteAttribute('uv')
    const n = geo.attributes.position.count,
      colors = new Float32Array(n * 3)
    for (let j = 0; j < n; j++) (m.material as T.MeshStandardMaterial).color.toArray(colors, j * 3)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
    m.removeFromParent()
  }
  if (parts.length) {
    const merged = mergeGeometries(parts)
    const m = new T.Mesh(merged, root.userData.lowDetail ? diffuse : baked)
    root.add(m)
    m.castShadow = m.receiveShadow = true
    parts.forEach((o) => o.dispose())
  }
}
export function surface(w: number, h: number, paint: (v: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function panel(
  p: Parent,
  tex: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  alpha = false,
) {
  return mesh(
    p,
    shape('plane', () => new T.PlaneGeometry()),
    new T.MeshBasicMaterial({ map: tex, transparent: alpha, depthWrite: !alpha }),
    x,
    y,
    z,
  ).scale.set(w, h, 1)
}
export function sign(
  p: Parent,
  s: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color = '#ffffff',
) {
  panel(
    p,
    surface(1024, 168, (v) => {
      v.font = 'bold 110px "Microsoft YaHei",Arial'
      v.fillStyle = color
      v.textAlign = 'center'
      v.textBaseline = 'middle'
      v.fillText(s, 512, 87, 1000)
    }),
    x,
    y,
    z,
    w,
    h,
    true,
  )
}
const ao = new T.MeshBasicMaterial({
  map: surface(128, 128, (v) => {
    let g = v.createRadialGradient(64, 64, 6, 64, 64, 64)
    g.addColorStop(0, '#26103388')
    g.addColorStop(1, '#29122e00')
    v.fillStyle = g
    v.fillRect(0, 0, 128, 128)
  }),
  transparent: true,
  depthWrite: false,
})
export function shadow(p: Parent, x: number, z: number, w: number, d: number, y = 0.02) {
  const o = mesh(
    p,
    shape('plane', () => new T.PlaneGeometry()),
    ao,
    x,
    y,
    z,
  )
  o.scale.set(w, d, 1)
  o.rotation.x = -Math.PI / 2
}
export const ink = '#25344b',
  white = '#fff6dc',
  wood = '#f5b572',
  leg = '#384358',
  brass = '#e6973a',
  mint = '#21b9a3'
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
