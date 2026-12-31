import * as T from 'three'
import type { StudioCamera } from './camera'
import { arrivalAt, type Layout, type Obstacle } from './layout'

interface ControlOptions {
  layout: Layout
  canvas: HTMLCanvasElement
  camera: StudioCamera
  leave?: () => void
  expanded: () => boolean
  blocks: Obstacle[]
  avatar: T.Object3D
  halo: T.Object3D
  onNear: (index: number) => void
  select: (index: number) => void
}

export function createControls({
  canvas,
  camera,
  layout,
  leave,
  expanded,
  blocks,
  avatar,
  halo,
  onNear,
  select,
}: ControlOptions) {
  const { points, extension } = layout
  let first = false,
    paused = false
  let drag = false,
    moved = 0,
    button = 0,
    azimuth = 0,
    pitch = -0.1
  const keys = new Set<string>()
  const player = avatar.position
  const listener = new AbortController()
  const { signal } = listener
  function clear() {
    keys.clear()
    drag = false
    canvas.style.cursor = ''
  }
  function unlock() {
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    clear()
  }
  function mode(fp: boolean) {
    first = fp
    if (!first) {
      unlock()
      camera.overview()
      onNear(-1)
    }
  }
  let viewChanged = false
  function angle(x: number, y: number) {
    viewChanged = true
    azimuth -= x * 0.0028
    pitch = T.MathUtils.clamp(pitch - y * 0.0026, -1.23, 1.2)
  }
  function locate(i: number) {
    viewChanged = true
    const destination = arrivalAt(i, layout)
    player.set(destination.x, 0, destination.z)
    azimuth = destination.yaw
    pitch = destination.pitch
    halo.position.set(player.x, 0.064, player.z)
    if (!free(player.x, player.z)) player.set(0, 0, 5.88)
    if (!first) camera.focus(i)
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (paused) return
      if (first) {
        if (!document.pointerLockElement) canvas.requestPointerLock()?.catch(() => {})
        return
      }
      if (e.button !== 0 && e.button !== 2) return
      button = e.button
      drag = true
      moved = 0
      canvas.setPointerCapture(e.pointerId)
    },
    { signal },
  )
  document.addEventListener(
    'mousemove',
    (e) => {
      if (paused) return
      let x = e.movementX,
        y = e.movementY
      if (first) {
        if (document.pointerLockElement === canvas || e.buttons === 1) angle(x, y)
        return
      }
      if (!drag) return
      moved += Math.abs(x) + Math.abs(y)
      if (moved < 4) return
      canvas.style.cursor = 'grabbing'
      camera.drag(x, y, button === 2 || e.shiftKey)
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || first || paused) return
      clear()
      if (moved < 4 && button === 0) {
        const rect = canvas.getBoundingClientRect()
        const index = camera.pick(e.clientX - rect.x, e.clientY - rect.y)
        if (index >= 0) select(index)
      }
    },
    { signal },
  )
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!first && !paused) camera.changeZoom(-0.14 * Math.sign(e.deltaY))
    },
    { signal },
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (!paused && first) keys.add(e.code)
    },
    { signal },
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal })
  window.addEventListener('blur', clear, { signal })
  function free(x: number, z: number) {
    return (
      Math.abs(x) < 12.67 &&
      ((z > -6.31 && z < 6.31 + extension) ||
        (expanded() && Math.abs(x) < 5.5 && z >= 6.3 + extension && z < 9.8 + extension)) &&
      !blocks.some(
        ([l, r, b, t]) => x > l - 0.247 && x < r + 0.247 && z > b - 0.247 && z < t + 0.247,
      )
    )
  }
  function walk(dt: number, t: number) {
    viewChanged = false
    const strafe = +keys.has('KeyD') - +keys.has('KeyA'),
      advance = +keys.has('KeyW') - +keys.has('KeyS'),
      size = Math.hypot(strafe, advance)
    const vx = Math.cos(azimuth) * strafe - Math.sin(azimuth) * advance,
      vz = -Math.cos(azimuth) * advance - Math.sin(azimuth) * strafe
    if (size) {
      const speed = ((keys.has('ShiftLeft') ? 5.3 : 3.1) * dt) / size
      if (free(player.x + vx * speed, player.z)) player.x += vx * speed
      if (
        leave &&
        Math.abs(player.x) < 1.42 &&
        vz > 0 &&
        player.z + vz * speed >= (expanded() ? 9.73 : 6.28) + extension
      ) {
        player.set(0, 0, 5.88)
        halo.position.set(0, 0.064, 5.88)
        azimuth = 0
        pitch = -0.1
        clear()
        leave()
        return
      }
      if (free(player.x, player.z + vz * speed)) player.z += vz * speed
      halo.position.set(player.x, 0.064, player.z)
    }
    azimuth += dt * 1.9 * (+keys.has('ArrowLeft') - +keys.has('ArrowRight'))
    avatar.rotation.y = azimuth + Math.PI
    camera.eye.position.set(player.x, 2.47 + (size ? 0.027 * Math.sin(t * 10) : 0), player.z)
    camera.eye.rotation.set(pitch, azimuth, 0, 'YXZ')
    let idx = -1,
      best = 4
    points.forEach((p, i) => {
      const x = p.x - player.x,
        z = p.z - player.z,
        d = Math.hypot(x, z),
        cos = -(x * Math.sin(azimuth) + z * Math.cos(azimuth)) / d
      const score = d + 1 - cos
      if (cos > 0.76 && score < best) {
        best = score
        idx = i
      }
    })
    onNear(idx)
  }
  return {
    mode,
    locate,
    walk,
    get moving() {
      return viewChanged || keys.size > 0
    },
    get first() {
      return first
    },
    get paused() {
      return paused
    },
    pause(flag: boolean) {
      paused = flag
      if (flag) {
        drag = false
        unlock()
      }
    },
    dispose() {
      unlock()
      listener.abort()
    },
  }
}
