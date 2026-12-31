import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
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
  const inv = root.matrixWorld.clone().invert()
  const items: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = []
  let vertices = 0,
    indices = 0
  root.traverse((m) => {
    if (
      !(m instanceof T.Mesh) ||
      !(m.material instanceof T.MeshStandardMaterial) ||
      m.material.map ||
      m.material === baked ||
      m.material.transparent ||
      !m.geometry.index
    )
      return
    items.push(m)
    vertices += m.geometry.attributes.position.count
    indices += m.geometry.index.count
  })
  if (!items.length) return

  // Transform directly into the final buffers. Cloning every box, then merging
  // the clones, used to keep several copies of every desk alive at startup.
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(vertices * 3), 3)
  const normals = new T.BufferAttribute(new Int16Array(vertices * 4), 4, true)
  const colors = new T.BufferAttribute(new Uint16Array(vertices * 4), 4, true)
  const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
  const transform = new T.Matrix4(),
    normal = new T.Matrix3(),
    v = new T.Vector3()
  let offset = 0,
    cursor = 0
  for (const m of items) {
    const { position, normal: source } = m.geometry.attributes
    const triangles = m.geometry.index!
    const { r, g, b } = m.material.color
    transform.multiplyMatrices(inv, m.matrixWorld)
    normal.getNormalMatrix(transform)
    for (let i = 0; i < triangles.count; i++) index[cursor++] = offset + triangles.getX(i)
    for (let i = 0; i < position.count; i++, offset++) {
      v.fromBufferAttribute(position, i).applyMatrix4(transform)
      positions.setXYZ(offset, v.x, v.y, v.z)
      v.fromBufferAttribute(source, i).applyNormalMatrix(normal)
      normals.setXYZ(offset, v.x, v.y, v.z)
      colors.setXYZW(offset, r, g, b, 1)
    }
    m.removeFromParent()
  }
  geo.setIndex(new T.BufferAttribute(index, 1))
  geo.setAttribute('position', positions)
  geo.setAttribute('normal', normals)
  geo.setAttribute('color', colors)
  const mesh = new T.Mesh(geo, root.userData.lowDetail ? diffuse : baked)
  root.add(mesh)
  mesh.castShadow = mesh.receiveShadow = true
}
