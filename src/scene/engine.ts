import * as T from 'three'
import { attendees } from '../constants/demo'
import type { Screen } from '../types/live'
import type { Person } from '../types/person'
import { createCamera } from './camera'
import { createControls } from './controls'
import { createSigns, updateDisplays, updateSigns } from './helpers/displays'
import { group } from './helpers/geometry'
import { shadow } from './helpers/textures'
import { points } from './layout'
import { human } from './models/human'
import { office } from './models/room'
import { addLights, createRenderer } from './renderer'

export function createWorld(
  canvas: HTMLCanvasElement,
  people: Person[],
  labels: HTMLElement[],
  onNear: (i: number) => void,
  select: (i: number) => void,
) {
  let dirty = true
  const camera = createCamera(labels, () => {
    dirty = true
  })
  const graphics = createRenderer(canvas, camera.resize)
  const { renderer, software } = graphics
  const scene = new T.Scene()
  addLights(scene)
  scene.userData.lowDetail = software
  const { blocks, displays, shell } = office(scene)
  const signs = createSigns(shell)

  let meetingNow = false
  const workers = people.map((p, i) => make(i, p.style))
  function make(i: number, style: number) {
    const h = human(scene, style, true),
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
  const controls = createControls({
    canvas,
    camera,
    blocks,
    avatar: boss.root,
    halo,
    onNear,
    select,
  })
  let active: number[] = []
  let last = 0,
    raf = 0
  function loop(ms: number) {
    raf = requestAnimationFrame(loop)
    const { first, paused } = controls
    if (document.hidden || (!dirty && (paused || ms - last < (first ? 15 : 32)))) return
    const dt = Math.min(0.075, (ms - last) / 1000),
      t = ms / 1000
    last = ms
    if (first) controls.walk(paused ? 0 : dt, t)
    else boss.animate(t, false)
    workers.forEach((h, i) =>
      h.animate(
        t,
        active.includes(i),
        false,
        meetingNow && attendees.includes(i),
        [1, 6, 11].includes(i),
      ),
    )
    renderer.render(scene, first ? camera.eye : camera.map)
    dirty = false
  }
  raf = requestAnimationFrame(loop)
  return {
    software,
    mode(first: boolean) {
      controls.mode(first)
      boss.root.visible = halo.visible = !first
      shell.visible = first
      dirty = true
      renderer.shadowMap.needsUpdate = true
    },
    changeZoom: camera.changeZoom,
    locate: controls.locate,
    overview: camera.overview,
    focus: camera.focus,
    quality: graphics.quality,
    pause(flag: boolean) {
      controls.pause(flag)
      if (!flag) dirty = true
    },
    update(
      people: Person[],
      states: string[],
      title: string,
      meeting: boolean,
      screens?: Screen[],
    ) {
      if (meetingNow !== meeting) renderer.shadowMap.needsUpdate = true
      meetingNow = meeting
      workers.forEach((h, i) => {
        const index = attendees.indexOf(i),
          atMeeting = index >= 0 && meeting
        const p = points[i]
        if (atMeeting) h.root.position.set(index === 1 ? 9.26 : 11.82, -0.115, -4.78 + index * 1.23)
        else h.root.position.set(p.x, 0, p.z - 0.62)
        h.root.rotation.y = atMeeting ? (index === 1 ? Math.PI / 2 : -Math.PI / 2) : 0
      })
      updateSigns(signs, people, states, title, screens)
      updateDisplays(displays, people, states, title, screens)
      active = states.map((s, i) => (s === '工作中' ? i : -1))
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
      controls.dispose()
      cancelAnimationFrame(raf)
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          o.material.map?.dispose()
          o.material.dispose()
        }
      })
      graphics.dispose()
    },
  }
}
