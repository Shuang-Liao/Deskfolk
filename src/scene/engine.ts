import * as T from 'three'
import { town } from '../composables/town'
import { attendees } from '../constants/demo'
import type { Gesture } from '../types/studio'
import type { Screen } from '../types/live'
import type { Person } from '../types/person'
import { createCamera } from './camera'
import { createControls } from './controls'
import { createSigns, updateDisplays, updateSigns } from './helpers/displays'
import { group } from './helpers/geometry'
import { shadow } from './helpers/textures'
import { layoutFor } from './layout'
import { human } from './models/human'
import { office } from './models/room'
import { addLights, createRenderer } from './renderer'

export function createWorld(
  canvas: HTMLCanvasElement,
  people: Person[],
  labels: HTMLElement[],
  onNear: (i: number) => void,
  select: (i: number) => void,
  leave?: () => void,
  real = false,
) {
  const layout = layoutFor(people.length)
  const { points } = layout
  let dirty = true
  const camera = createCamera(layout, labels, () => {
    dirty = true
  })
  const graphics = createRenderer(canvas, camera.resize)
  const { renderer, software } = graphics
  const scene = new T.Scene()
  addLights(scene)
  scene.userData.lowDetail = software
  const { blocks, displays, shell, decorate, deck, setSky } = office(scene, layout)
  const signs = createSigns(shell, layout)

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
    layout,
    canvas,
    camera,
    expanded: () => deck.visible,
    blocks,
    avatar: boss.root,
    halo,
    onNear,
    select,
    leave,
  })
  const portrait = new T.PerspectiveCamera(42, 1, 0.05, 70)
  let reaction: { index: number; action: Gesture; start: number; panel: number } | undefined
  function closeUp(r: NonNullable<typeof reaction>) {
    const root = workers[r.index].root
    const { clientWidth: w, clientHeight: h } = canvas
    const offset = Math.min(w * 0.35, r.panel / 2)
    portrait.position.set(-2.0, 3.12, 2.35).applyQuaternion(root.quaternion).add(root.position)
    portrait.lookAt(root.position.x, root.position.y + 1.85, root.position.z)
    portrait.setViewOffset(w, h, offset, 0, w, h)
    return portrait
  }
  let social: { i: number; kind: number; start: number } | undefined
  let visitor: ReturnType<typeof human> | undefined
  const styles = people.map((p) => p.style)
  function endActivity() {
    if (social) workers[social.i].root.visible = true
    social = undefined
    if (visitor) {
      visitor.root.removeFromParent()
      visitor.root.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      visitor = undefined
    }
  }
  function visit(t: number) {
    if (!social) return
    const { i, start } = social
    const age = t - start
    if (age >= 6 || meetingNow || active.includes(i)) {
      endActivity()
      return
    }
    if (!visitor) return
    const side = i % 4 === 3 ? -1 : 1
    const travel = Math.min(age, 6 - age, 2) / 2
    const p = points[i]
    visitor.root.position.set(p.x + side * travel * 2.8, 0, p.z - 1.53)
    visitor.root.rotation.y = side * (age > 4 ? -1.57 : age > 2 ? 0.89 : 1.57)
    visitor.animate(t, false, travel < 1)
  }
  let active: number[] = []
  let last = 0,
    raf = 0
  function loop(ms: number) {
    raf = requestAnimationFrame(loop)
    const { first, paused } = controls
    const elapsed = reaction ? (ms - reaction.start) / 1000 : 0
    const animating = reaction && elapsed < 2.5
    if (document.hidden || (!dirty && ((paused && !animating) || ms - last < (first ? 15 : 32))))
      return
    const dt = Math.min(0.075, (ms - last) / 1000),
      t = ms / 1000
    last = ms
    if (first) controls.walk(paused ? 0 : dt, t)
    else boss.animate(t, false)
    visit(t)
    workers.forEach((h, i) =>
      h.animate(
        t,
        active.includes(i),
        false,
        meetingNow && attendees.includes(i),
        [1, 6, 11].includes(i),
        reaction?.index === i
          ? reaction.action
          : social?.i === i && social.kind !== 2
            ? social.kind === 0
              ? 'coffee'
              : 'wave'
            : undefined,
        social?.i === i ? t - social.start : elapsed,
      ),
    )
    setSky(town.moonlight)
    graphics.draw(
      scene,
      reaction ? closeUp(reaction) : first ? camera.eye : camera.map,
      town.moonlight,
    )
    dirty = false
  }
  raf = requestAnimationFrame(loop)
  return {
    software,
    decorate(ids: number[]) {
      decorate(ids)
      dirty = true
      renderer.shadowMap.needsUpdate = true
    },
    activity(i: number, kind: number) {
      endActivity()
      social = { i, kind, start: performance.now() / 1000 }
      if (kind === 2) {
        visitor = human(scene, styles[i], false)
        workers[i].root.visible = false
      }
    },
    react(index: number, action: Gesture | null) {
      reaction = action
        ? {
            index,
            action,
            start: performance.now(),
            panel: document.querySelector('aside')?.clientWidth ?? 418,
          }
        : undefined
      dirty = true
    },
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
      if (flag && social) {
        endActivity()
        dirty = true
      }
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
      updateDisplays(displays, people, states, title, real, screens)
      active = states.map((s, i) => (s === '工作中' || s === '模拟协作' ? i : -1))
      dirty = true
    },
    replace(i: number, style: number) {
      workers[i].root.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      workers[i].root.removeFromParent()
      styles[i] = style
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
