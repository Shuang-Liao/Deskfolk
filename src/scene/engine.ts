import * as T from 'three'
import { town } from '../composables/town'
import { attendees as defaultAttendees } from '../constants/demo'
import type { Gesture, Workstation } from '../types/studio'
import type { Screen } from '../types/live'
import type { Person } from '../types/person'
import { createCamera } from './camera'
import { createControls } from './controls'
import { createSigns, updateDisplays, updateSigns } from './helpers/displays'
import { group } from './helpers/geometry'
import { shadow } from './helpers/textures'
import { layoutFor } from './layout'
import { teamActivity } from './teamActivity'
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
  let classic = real && town.desktopTheme === 'studio'
  let night = town.moonlight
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
  const desks = real ? teamActivity(scene, layout) : undefined
  // Overhead name boards are only visible inside the room.
  let signs: ReturnType<typeof createSigns> | undefined
  let updateBoards = () => {}
  setSky(night, classic)

  let attendees = defaultAttendees
  let meetingNow = false
  const workers = people.map((p, i) => make(i, p.style))
  function make(i: number, style: number) {
    const h = human(scene, style, true),
      pt = points[i]
    h.setClassic(classic)
    h.root.position.set(pt.x, 0, pt.z - 0.62)
    return h
  }
  // The desktop camera needs a position, but only saved staff appear in the office.
  const boss = real ? null : human(scene, 1, false)
  boss?.setClassic(false)
  const avatar = boss?.root ?? new T.Group()
  avatar.position.set(0, 0, 5.88)
  avatar.rotation.y = Math.PI
  if (boss) shadow(avatar, 0, 0, 1.24, 0.98)
  const halo = group(scene)
  if (boss) {
    const hoop = new T.Mesh(
      new T.RingGeometry(0.65, 0.711, 48),
      new T.MeshBasicMaterial({ color: '#78ffeb', side: T.DoubleSide }),
    )
    halo.add(hoop)
    hoop.rotation.x = -Math.PI / 2
    halo.position.set(0, 0.034, 5.88)
  }
  const controls = createControls({
    layout,
    canvas,
    camera,
    expanded: () => deck.visible,
    blocks,
    avatar,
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
    if (document.hidden) return
    const studio = real && town.desktopTheme === 'studio'
    if (classic !== studio || night !== town.moonlight) {
      classic = studio
      night = town.moonlight
      setSky(night, classic)
      for (const worker of workers) worker.setClassic(classic)
      visitor?.setClassic(classic)
      renderer.shadowMap.needsUpdate = true
      dirty = true
    }
    const moving = first && controls.moving
    if (!dirty) {
      if ((paused && !animating) || (!moving && !workers.length && !boss)) return
      // Idle desks only have small head and hand movements. Camera input, work
      // and interactions keep their own cadence regardless of the roster size.
      const busy = moving || animating || social || meetingNow || active.some((i) => i >= 0)
      const interval = busy
        ? first
          ? 15
          : software
            ? 65
            : 32
        : !document.hasFocus()
          ? 500
          : software
            ? 165
            : 65
      if (ms - last < interval) return
    }
    const dt = Math.min(0.075, (ms - last) / 1000),
      t = ms / 1000
    last = ms
    if (first) controls.walk(paused ? 0 : dt, t)
    else boss?.animate(t, false)
    visit(t)
    workers.forEach((h, i) => {
      const desk = desks?.frame(i, t)
      const reporting = desk?.report && t - desk.report < 2.1 && !reaction && !social
      h.animate(
        t,
        active.includes(i),
        false,
        meetingNow && attendees.includes(i),
        !desk && [1, 6, 11].includes(i),
        reaction?.index === i
          ? reaction.action
          : reporting
            ? 'wave'
            : social?.i === i && social.kind !== 2
              ? social.kind === 0
                ? 'coffee'
                : 'wave'
              : undefined,
        social?.i === i ? t - social.start : reporting && desk ? t - desk.report : elapsed,
        desk?.look,
      )
    })
    graphics.draw(
      scene,
      reaction ? closeUp(reaction) : first ? camera.eye : camera.map,
      night,
      classic,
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
      dirty = true
      social = { i, kind, start: performance.now() / 1000 }
      if (kind === 2) {
        visitor = human(scene, styles[i], false)
        visitor.setClassic(classic)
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
      if (first && !signs) {
        signs = createSigns(shell, layout)
        updateBoards()
      }
      if (boss) avatar.visible = halo.visible = !first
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
      titles: string[],
      meeting: boolean,
      screens?: Screen[],
      participants = defaultAttendees,
      stations?: Workstation[],
    ) {
      attendees = participants
      if (meetingNow !== meeting) renderer.shadowMap.needsUpdate = true
      meetingNow = meeting
      for (let i = 0; i < people.length; i++) {
        if (styles[i] !== people[i].style) this.replace(i, people[i].style)
      }
      workers.forEach((h, i) => {
        const index = attendees.indexOf(i),
          atMeeting = index >= 0 && meeting
        const p = points[i]
        if (atMeeting) h.root.position.set(index === 1 ? 9.26 : 11.82, -0.115, -4.78 + index * 1.23)
        else h.root.position.set(p.x, 0, p.z - 0.62)
        h.root.rotation.y = atMeeting ? (index === 1 ? Math.PI / 2 : -Math.PI / 2) : 0
      })
      updateBoards = () => {
        if (signs) updateSigns(signs, people, states, titles, screens)
      }
      updateBoards()
      updateDisplays(displays, people, states, titles, real, screens, stations)
      if (social && stations?.[social.i]?.work) endActivity()
      if (stations) desks?.sync(people, stations)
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
      dirty = true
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
