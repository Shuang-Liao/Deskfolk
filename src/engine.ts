import * as T from 'three'
import type { Screen } from './live'
import { roster } from './people'
import { office, points } from './room'
import { human, type Person } from './people'
import { group, box, sign, batch, shadow, ink, wood, panel, surface } from './art'

function softwareRendering(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  return /Basic Render Driver|WARP|SwiftShader|llvmpipe|softpipe|Software Rasterizer/i.test(name)
}

export function createWorld(
  canvas: HTMLCanvasElement,
  people: Person[],
  labels: HTMLElement[],
  onNear: (i: number) => void,
  select: (i: number) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const software = softwareRendering(renderer.getContext())
  let high = !software
  renderer.shadowMap.enabled = high
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene(),
    map = new T.OrthographicCamera(-15, 15, 10, -10, 0.1, 160),
    eye = new T.PerspectiveCamera(64, 1, 0.045, 70)
  scene.add(new T.HemisphereLight(0xfff6e9, 0xffdcc6, 1.63))
  const sun = new T.DirectionalLight(0xffedd0, 2.03)
  sun.position.set(-8, 16, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.1, far: 52 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.022
  const fill = new T.DirectionalLight(0xc0e7ff, 0.84)
  fill.position.set(6, 8, -10)
  scene.add(sun, fill)
  scene.userData.lowDetail = software
  const { blocks, refresh } = office(scene)
  const shell = group(scene)
  box(shell, '#cfe3df', 0, 5.13, 0, 26, 0.14, 14)
  for (const s of [-1, 1]) {
    box(shell, '#d3e1df', s * 13.12, 2.54, 0, 0.14, 5.08, 14)
    for (let j = -5; j <= 5; j++) box(shell, ink, s * 6.2, 5.04, j * 1.26, 12.45, 0.056, 0.04)
    for (const z of [-4, 0, 4])
      box(shell, new T.MeshBasicMaterial({ color: '#fff8df' }), s * 5.47, 4.95, z, 6, 0.105, 0.37)
  }
  box(shell, '#164756', 0, 2.5, 7.087, 26, 5, 0.16)
  for (let i = -17; i <= 17; i++) box(shell, wood, i * 0.73, 2.5, 6.96, 0.08, 5, 0.09)
  const front = group(shell, 0, 2.7, 6.86)
  front.rotation.y = Math.PI
  box(front, ink, 0, 0, 0, 7.7, 2.56, 0.12)
  sign(front, 'PHM  AI  STUDIO', 0, 0.3, 0.073, 6.4, 1.16)
  sign(front, '研发工作室   /   模拟演示', 0, -0.53, 0.071, 4, 0.62, '#5fffd1')
  batch(shell)
  shell.visible = false
  shell.traverse((o) => (o.castShadow = false))
  const signs = points.slice(0, 12).map((p) => {
    const anchor = group(shell, p.x, 3.32, p.z + 0.6)
    const tex = surface(720, 152, () => {})
    box(anchor, ink, 0, 0, 0, 2.86, 0.644, 0.058, 0.025).castShadow = false
    panel(anchor, tex, 0, 0, 0.031, 2.82, 0.6)
    const back = group(anchor)
    back.rotation.y = Math.PI
    panel(back, tex, 0, 0, 0.031, 2.82, 0.6)
    return tex
  })
  let meetingNow = false
  const seatedAtTable = [0, 4, 8]
  const workers = people.map((p, i) => make(i, p.style))
  function make(i: number, style: number) {
    let h = human(scene, style, true),
      pt = points[i]
    h.root.position.set(pt.x, 0, pt.z - 0.62)
    return h
  }
  const boss = human(scene, 1, false)
  boss.root.position.set(0, 0, 5.88)
  boss.root.rotation.y = Math.PI
  shadow(boss.root, 0, 0, 1.24, 0.98)
  const halo = group(scene)
  const hoop = new T.Mesh(
    new T.RingGeometry(0.65, 0.711, 48),
    new T.MeshBasicMaterial({ color: '#78ffeb', side: T.DoubleSide }),
  )
  halo.add(hoop)
  hoop.rotation.x = -Math.PI / 2
  halo.position.set(0, 0.034, 5.88)
  let active: number[] = [],
    first = false,
    paused = false,
    zoom = 1,
    bearing = 0.114,
    elev = 0.628,
    drag = false,
    moved = 0,
    button = 0,
    azimuth = 0,
    pitch = -0.1
  const keys = new Set<string>(),
    player = boss.root.position,
    target = new T.Vector3(0, 1, 0)
  const listener = new AbortController(),
    signal = listener.signal
  let width = 0,
    height = 0,
    aspect = 1,
    dirty = true
  const point = new T.Vector3()
  function positionMap() {
    // Frame the cutaway including the skyline, with space for the toolbar.
    const w = 26.8 * Math.abs(Math.cos(bearing)) + 14.5 * Math.abs(Math.sin(bearing))
    const d = 26.6 * Math.abs(Math.sin(bearing)) + 14.5 * Math.abs(Math.cos(bearing))
    const hh =
      Math.max((w + 1.1) / aspect, (d * Math.sin(elev) + 6.25 * Math.cos(elev)) * 1.08) / (2 * zoom)
    map.left = -hh * aspect
    map.right = hh * aspect
    map.top = hh
    map.bottom = -hh
    map.position
      .set(Math.sin(bearing) * Math.cos(elev), Math.sin(elev), Math.cos(bearing) * Math.cos(elev))
      .multiplyScalar(55)
      .add(target)
    map.lookAt(target)
    map.updateProjectionMatrix()
    map.updateMatrixWorld()
    points.forEach((p, i) => {
      point.set(p.x, i < 12 ? 3.09 : 2.85, p.z + (i < 12 ? -0.69 : 0.18)).project(map)
      labels[i].style.left = (point.x + 1) * 50 + '%'
      labels[i].style.top = (1 - point.y) * 50 + '%'
      labels[i].style.visibility =
        Math.abs(point.x) > 0.98 || Math.abs(point.y) > 0.96 ? 'hidden' : 'visible'
    })
    dirty = true
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    aspect = width / height
    // Bound software rasterization cost even on a large or high-DPI display.
    const ratio = high
      ? Math.min(devicePixelRatio * 1.3, 1.72)
      : software
        ? Math.min(0.85, Math.sqrt(650_000 / (width * height)))
        : 0.85
    renderer.setDrawingBufferSize(width, height, ratio)
    eye.aspect = aspect
    eye.updateProjectionMatrix()
    positionMap()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function focus(i: number) {
    const p = points[i]
    target.set(p.x - 1.12, 1.72, p.z + 0.54)
    zoom = 2.48
    bearing = -0.21
    elev = 0.69
    positionMap()
  }
  function overview() {
    zoom = 1
    bearing = 0.114
    elev = 0.628
    target.set(0, 1.44, 0)
    positionMap()
  }
  overview()
  function changeZoom(delta: number) {
    zoom = T.MathUtils.clamp(zoom + delta, 0.73, 3.6)
    positionMap()
  }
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
    boss.root.visible = halo.visible = !first
    shell.visible = first
    dirty = true
    renderer.shadowMap.needsUpdate = true
    if (!fp) {
      unlock()
      overview()
      onNear(-1)
    }
  }
  function angle(x: number, y: number) {
    azimuth -= x * 0.0028
    pitch = T.MathUtils.clamp(pitch - y * 0.0026, -1.23, 1.2)
  }
  function locate(i: number) {
    const p = points[i]
    player.set(p.x, 0, p.z + 1.83)
    azimuth = 0
    pitch = -0.15
    if (i < 12) {
      player.set(p.x - (i % 4 === 0 ? 1.69 : 1.838), 0, p.z - 1.926)
      azimuth = -Math.PI + 0.606
      pitch = -0.148
    }
    if (i === 12) {
      player.set(-10.64, 0, -1.21)
      pitch = -0.12
    }
    if (i === 13) {
      player.set(10.55, 0, -0.87)
      pitch = -0.2
    }
    if (i === 14) {
      player.set(10.58, 0, 5.13)
      pitch = -0.22
    }
    halo.position.set(player.x, 0.064, player.z)
    if (!free(player.x, player.z)) player.set(0, 0, 5.88)
    if (!first) focus(i)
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
      if (button === 2 || e.shiftKey) {
        const scale = (map.top - map.bottom) / height,
          c = Math.cos(bearing),
          s = Math.sin(bearing)
        target.x = T.MathUtils.clamp(target.x - scale * (x * c + (y * s) / Math.sin(elev)), -12, 12)
        target.z = T.MathUtils.clamp(target.z + scale * (x * s - (y * c) / Math.sin(elev)), -6, 6)
      } else {
        bearing = T.MathUtils.clamp(bearing - x * 0.005, -1.19, 1.19)
        elev = T.MathUtils.clamp(elev + y * 0.004, 0.24, 1.23)
      }
      positionMap()
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || first || paused) return
      clear()
      if (moved < 4 && button === 0) {
        const rect = canvas.getBoundingClientRect(),
          ray = new T.Raycaster()
        ray.setFromCamera(
          new T.Vector2(((e.clientX - rect.x) / width) * 2 - 1, 1 - ((e.clientY - rect.y) / height) * 2),
          map,
        )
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
        if (index >= 0) select(index)
      }
    },
    { signal },
  )
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!first && !paused) changeZoom(-0.14 * Math.sign(e.deltaY))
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
      Math.abs(z) < 6.31 &&
      !blocks.some(([l, r, b, t]) => x > l - 0.247 && x < r + 0.247 && z > b - 0.247 && z < t + 0.247)
    )
  }
  function walk(dt: number, t: number) {
    const strafe = +keys.has('KeyD') - +keys.has('KeyA'),
      advance = +keys.has('KeyW') - +keys.has('KeyS'),
      size = Math.hypot(strafe, advance)
    const vx = Math.cos(azimuth) * strafe - Math.sin(azimuth) * advance,
      vz = -Math.cos(azimuth) * advance - Math.sin(azimuth) * strafe
    if (size) {
      const speed = ((keys.has('ShiftLeft') ? 5.3 : 3.1) * dt) / size
      if (free(player.x + vx * speed, player.z)) player.x += vx * speed
      if (free(player.x, player.z + vz * speed)) player.z += vz * speed
      halo.position.set(player.x, 0.064, player.z)
    }
    azimuth += dt * 1.9 * (+keys.has('ArrowLeft') - +keys.has('ArrowRight'))
    boss.root.rotation.y = azimuth + Math.PI
    eye.position.set(player.x, 2.47 + (size ? 0.027 * Math.sin(t * 10) : 0), player.z)
    eye.rotation.set(pitch, azimuth, 0, 'YXZ')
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
  renderer.shadowMap.needsUpdate = true
  let last = 0,
    raf = 0
  function loop(ms: number) {
    raf = requestAnimationFrame(loop)
    if (document.hidden || (!dirty && (paused || ms - last < (first ? 15 : 32)))) return
    const dt = Math.min(0.075, (ms - last) / 1000),
      t = ms / 1000
    last = ms
    if (first) walk(paused ? 0 : dt, t)
    else boss.animate(t, false)
    workers.forEach((h, i) =>
      h.animate(
        t,
        active.includes(i),
        false,
        meetingNow && seatedAtTable.includes(i),
        [1, 6, 11].includes(i),
      ),
    )
    renderer.render(scene, first ? eye : map)
    dirty = false
  }
  raf = requestAnimationFrame(loop)
  return {
    software,
    mode,
    changeZoom,
    locate,
    overview,
    focus,
    quality(on: boolean) {
      if (high === on) return
      high = on
      renderer.shadowMap.enabled = high
      renderer.shadowMap.needsUpdate = high
      resize()
    },
    pause(flag: boolean) {
      paused = flag
      if (flag) unlock()
      else dirty = true
    },
    update(people: Person[], states: string[], title: string, meeting: boolean, screens?: Screen[]) {
      if (meetingNow !== meeting) renderer.shadowMap.needsUpdate = true
      meetingNow = meeting
      workers.forEach((h, i) => {
        const index = seatedAtTable.indexOf(i),
          atMeeting = index >= 0 && meeting
        const p = points[i]
        if (atMeeting) h.root.position.set(index === 1 ? 9.26 : 11.82, -0.115, -4.78 + index * 1.23)
        else h.root.position.set(p.x, 0, p.z - 0.62)
        h.root.rotation.y = atMeeting ? (index === 1 ? Math.PI / 2 : -Math.PI / 2) : 0
      })
      signs.forEach((tex, i) => {
        const v = (tex.image as HTMLCanvasElement).getContext('2d')!
        v.fillStyle = '#102438'
        v.fillRect(0, 0, 720, 152)
        v.fillStyle = states[i] === '工作中' ? '#56f3c3' : '#75bdf9'
        v.fillRect(14, 14, 9, 124)
        v.font = 'bold 32px Arial'
        v.fillText(('0' + (i + 1)).slice(-2), 48, 58)
        v.fillStyle = '#ffffff'
        v.font = 'bold 40px Microsoft YaHei'
        v.fillText(people[i].name + ' · ' + (screens ? roster[i][1] : people[i].role), 114, 60, 553)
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
                states[i],
                screens[i].id ? screens[i].time : screens[i].roleKey,
                screens[i].output.replace(/\s+/g, ' ').replace(/^(.{21}).+$/, '$1…'),
              ]
                .filter(Boolean)
                .join(' · ')
            : states[i] === '待命'
              ? '待命  /  暂无分配任务'
              : states[i] + '  /  ' + title,
          47,
          120,
          640,
        )
        tex.needsUpdate = true
      })
      active = states.map((s, i) => (s === '工作中' ? i : -1))
      refresh(people, states, title, screens)
      dirty = true
    },
    replace(i: number, style: number) {
      workers[i].root.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      workers[i].root.removeFromParent()
      workers[i] = make(i, style)
      renderer.shadowMap.needsUpdate = true
    },
    dispose() {
      unlock()
      listener.abort()
      cancelAnimationFrame(raf)
      observer.disconnect()
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          o.material.map?.dispose()
          o.material.dispose()
        }
      })
      renderer.dispose()
    },
  }
}
