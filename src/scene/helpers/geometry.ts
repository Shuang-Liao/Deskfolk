import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { material, baked, diffuse, type Paint } from './materials'

export type Parent = T.Object3D
const cache = new Map<string, T.BufferGeometry>()
export function shape(k: string, make: () => T.BufferGeometry) {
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
export function mesh(p: Parent, geo: T.BufferGeometry, c: Paint, x: number, y: number, z: number) {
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
export function ball(
  p: Parent,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
) {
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
