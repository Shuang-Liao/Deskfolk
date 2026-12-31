import * as T from 'three'
import type { Layout } from './layout'

export function createCamera(
  { points, count, extension }: Layout,
  labels: HTMLElement[],
  invalidate: () => void,
) {
  const map = new T.OrthographicCamera(-15, 15, 10, -10, 0.1, 160 + extension * 2)
  const eye = new T.PerspectiveCamera(64, 1, 0.045, 70)
  const target = new T.Vector3(0, 1.44, extension / 2)
  let width = 1,
    height = 1,
    aspect = 1
  let zoom = 1,
    bearing = 0.114,
    elev = 0.628

  const point = new T.Vector3()
  function positionMap() {
    // Frame the cutaway including the skyline, with space for the toolbar.
    const w = 26.8 * Math.abs(Math.cos(bearing)) + (14.5 + extension) * Math.abs(Math.sin(bearing))
    const d = 26.6 * Math.abs(Math.sin(bearing)) + (14.5 + extension) * Math.abs(Math.cos(bearing))
    const hh =
      Math.max((w + 1.1) / aspect, (d * Math.sin(elev) + 6.25 * Math.cos(elev)) * 1.08) / (2 * zoom)
    map.left = -hh * aspect
    map.right = hh * aspect
    map.top = hh
    map.bottom = -hh
    map.position
      .set(Math.sin(bearing) * Math.cos(elev), Math.sin(elev), Math.cos(bearing) * Math.cos(elev))
      .multiplyScalar(55 + extension)
      .add(target)
    map.lookAt(target)
    map.updateProjectionMatrix()
    map.updateMatrixWorld()
    points.forEach((p, i) => {
      point.set(p.x, i < count ? 3.09 : 2.85, p.z + (i < count ? -0.69 : 0.18)).project(map)
      labels[i].style.left = (point.x + 1) * 50 + '%'
      labels[i].style.top = (1 - point.y) * 50 + '%'
      labels[i].style.visibility =
        Math.abs(point.x) > 0.98 || Math.abs(point.y) > 0.96 ? 'hidden' : 'visible'
    })
    invalidate()
  }
  function resize(w: number, h: number) {
    width = w
    height = h
    aspect = w / h
    eye.aspect = aspect
    eye.updateProjectionMatrix()
    positionMap()
  }

  function focus(i: number) {
    const p = points[i]
    target.set(p.x - 1.12, 1.72, p.z + 0.54)
    zoom = 2.48 + extension / 14
    bearing = -0.21
    elev = 0.69
    positionMap()
  }
  function overview() {
    zoom = 1
    bearing = 0.114
    elev = 0.628
    target.set(0, 1.44, extension / 2)
    positionMap()
  }
  function changeZoom(delta: number) {
    zoom = T.MathUtils.clamp(zoom + delta, 0.73, 3.6)
    positionMap()
  }

  function drag(x: number, y: number, pan: boolean) {
    if (pan) {
      const scale = (map.top - map.bottom) / height,
        c = Math.cos(bearing),
        s = Math.sin(bearing)
      target.x = T.MathUtils.clamp(target.x - scale * (x * c + (y * s) / Math.sin(elev)), -12, 12)
      target.z = T.MathUtils.clamp(
        target.z + scale * (x * s - (y * c) / Math.sin(elev)),
        -6,
        6 + extension,
      )
    } else {
      bearing = T.MathUtils.clamp(bearing - x * 0.005, -1.19, 1.19)
      elev = T.MathUtils.clamp(elev + y * 0.004, 0.24, 1.23)
    }
    positionMap()
  }

  function pick(x: number, y: number) {
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), map)
    let best = Infinity,
      index = -1
    points.forEach((p, i) => {
      const hit = ray.ray.intersectBox(
        new T.Box3(
          new T.Vector3(p.x - 1.55, 0.03, p.z - 1.26),
          new T.Vector3(p.x + 1.55, 2.58, p.z + 1.24),
        ),
        point,
      )
      if (hit && hit.distanceTo(ray.ray.origin) < best) {
        best = hit.distanceTo(ray.ray.origin)
        index = i
      }
    })
    return index
  }
  return { map, eye, resize, focus, overview, changeZoom, drag, pick }
}

export type StudioCamera = ReturnType<typeof createCamera>
