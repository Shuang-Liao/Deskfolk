import { paintValley } from '../valley'
import * as T from 'three'
import { boss, meeting, type Layout, type Obstacle } from '../layout'
import { box, cyl, group, batch } from '../helpers/geometry'
import { ink, white, wood, leg, mint, brass } from '../helpers/materials'
import { tr } from '../../i18n'
import { localizedSurface, surface, panel, sign } from '../helpers/textures'
import { chair, plant, mug } from './furniture'
import { createDesks } from './desks'

const frame = '#674039',
  wall = '#365749',
  rim = '#56303b',
  walnut = '#a35f3d'
const rng = (seed: number) => () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const rnd = rng(447)
export function office(scene: T.Scene, layout: Layout) {
  const e = layout.extension
  const blocks: Obstacle[] = []
  const obstacle = (x: number, z: number, w: number, d: number) =>
    blocks.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2])
  const base = group(scene)
  box(base, '#ec9455', 0, -0.175, e / 2, 26.22, 0.24, 14.27 + e, 0.1)
  const scale = scene.userData.lowDetail ? 0.5 : 1
  const floor = surface(
    2048,
    1104,
    (v) => {
      for (let j = 0; j < 32; j++)
        for (let i = -1; i < 7; i++) {
          let x = i * 360 - (j % 3) * 120,
            y = j * 34.5
          v.fillStyle = ['#edbd8a', '#f1c593', '#ecb881', '#f5c991', '#eab684'][
            Math.floor(rnd() * 5)
          ]
          v.fillRect(x, y, 361, 36)
          v.fillStyle = '#80372548'
          v.fillRect(x, y, 359, 1.4)
          v.fillRect(x, y, 1.4, 34)
          for (let l = 0; l < 14; l++) {
            v.fillStyle = rnd() > 0.5 ? '#74332415' : '#fff7cc30'
            v.fillRect(x + rnd() * 280, y + 3 + rnd() * 31, 25 + rnd() * 50, 1)
          }
        }
    },
    scale,
  )
  floor.wrapT = T.RepeatWrapping
  floor.repeat.y = 1 + e / 14
  box(
    base,
    scene.userData.lowDetail
      ? new T.MeshLambertMaterial({ map: floor })
      : new T.MeshStandardMaterial({ map: floor }),
    0,
    -0.05,
    e / 2,
    26,
    0.1,
    14 + e,
  )
  const skyRandom = rng(447)
  // A skyline texture fills the rear windows in both views.
  const city = surface(
    3072,
    550,
    (v) => {
      const g = v.createLinearGradient(0, 0, 0, 550)
      g.addColorStop(0, '#6cbfeb')
      g.addColorStop(0.62, '#ffe5b1')
      g.addColorStop(1, '#f5ad8e')
      v.fillStyle = g
      v.fillRect(0, 0, 3072, 550)
      v.fillStyle = '#fff3cc'
      v.beginPath()
      v.arc(2030, 139, 77, 0, 7)
      v.fill()
      for (let i = 0; i < 36; i++) {
        v.fillStyle = '#fffcf39c'
        v.beginPath()
        v.ellipse(
          skyRandom() * 3072,
          skyRandom() * 210,
          35 + skyRandom() * 117,
          4 + skyRandom() * 8,
          0,
          0,
          7,
        )
        v.fill()
      }
      for (let l = 0; l < 3; l++)
        for (let x = -20; x < 3072;) {
          let w = 38 + skyRandom() * 92,
            y = 93 + skyRandom() * 238 + l * 88
          v.fillStyle = ['#a5bbc9', '#729cba', '#437294'][l]
          v.fillRect(x, y, w, 550 - y)
          v.fillRect(x + w * 0.3, y - 18, w * 0.4, 25)
          v.fillStyle = '#1b437733'
          v.fillRect(x, y, w * 0.25, 550 - y)
          for (let i = x + 7; i < x + w - 5; i += 15)
            for (let j = y + 14; j < 550; j += 21) {
              v.fillStyle = skyRandom() > 0.75 ? '#ffe6a5' : '#d6fcff66'
              v.fillRect(i, j, 8, 12)
            }
          x += w + 3
        }
    },
    scale,
  )
  const townPanels = [false, true].map((night) => {
    const sky = surface(512, 96, (v) => paintValley(v, 512, 96, night))
    sky.magFilter = sky.minFilter = T.NearestFilter
    const layer = group(scene)
    panel(layer, sky, 0, 2.43, -7.04, 26, 4.94)
    return layer
  })
  const studio = group(scene)
  const village = group(scene)
  panel(studio, city, 0, 2.43, -7.04, 26, 4.94)
  function setSky(night: boolean, classic: boolean) {
    studio.visible = classic
    village.visible = !classic
    townPanels[0].visible = !classic && !night
    townPanels[1].visible = !classic && night
  }
  for (const layer of [studio, village]) {
    const primary = layer === studio
    const frame = primary ? '#245065' : '#674039'
    const wall = primary ? '#144f59' : '#365749'
    const rim = primary ? '#23364a' : '#56303b'
    box(layer, rim, 0, -0.43, e / 2, 26.3, 0.75, 14.4 + e, 0.31)
    for (let i = -6; i <= 6; i++) {
      box(layer, frame, i * 2, 2.47, -6.94, 0.095, 4.93, 0.115)
    }
    for (const y of [0.12, 1.04, 4.88]) box(layer, frame, 0, y, -6.92, 26, 0.13, 0.19)
    box(layer, wood, 0, 0.89, -6.79, 26, 0.14, 0.46)
    box(layer, wall, 0, 0.39, -6.89, 26, 0.78, 0.25)
    box(layer, rim, 0, 4.97, -6.88, 26.18, 0.22, 0.44, 0.08)
    box(layer, wall, 0, 2.54, -6.69, 6.03, 4.99, 0.34, 0.08)
    for (const i of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        box(layer, wood, i * (2.99 + 0.148 * j), 2.54, -6.49, 0.081, 4.97, 0.25)
      box(layer, wall, i * 12.95, 1.91, -3.48, 0.16, 3.82, 7)
      box(layer, frame, i * 12.95, 0.43, 3.5 + e / 2, 0.16, 0.86, 7 + e)
      box(layer, wood, i * 12.95, 0.902, 3.5 + e / 2, 0.26, 0.1, 7.08 + e)
      for (const z of [-6.9, -0.1]) box(layer, frame, i * 12.92, 2.47, z, 0.23, 4.94, 0.22)
    }
    batch(layer)
  }
  for (const i of [-1, 1]) {
    for (const z of [-5.81, -1.84, 2.99]) {
      plant(base, i * 12.35, 0, z, 1.25)
      obstacle(i * 12.35, z, 0.86, 0.86)
    }
  }
  const studioGlow = new T.MeshBasicMaterial({ color: '#5dfff2' })
  for (let i = -1; i <= 1; i++) {
    let b = box(studio, studioGlow, i * 0.32, 3.81, -6.475, 0.196, i === 0 ? 0.85 : 0.5, 0.08)
    b.rotation.z = -0.38
  }
  // Illuminated brand on the feature wall.
  const glow = new T.MeshBasicMaterial({ color: '#ffce64' })
  // Stepped gable on the town hall sign.
  for (let j = 0; j < 4; j++)
    box(village, glow, 0, 4.16 - j * 0.11, -6.475, 0.14 + j * 0.28, 0.115, 0.08)
  for (const s of [-1, 1]) box(village, glow, s * 0.21, 3.63, -6.475, 0.25, 0.32, 0.08)
  sign(base, 'DESKFOLK', 0, 2.94, -6.485, 5.08, 0.93)
  sign(studio, 'AI 工 作 室', 0, 2.15, -6.485, 4.04, 0.55, '#89ead6')
  sign(village, '工 位 小 镇', 0, 2.15, -6.485, 4.04, 0.55, '#ffe9ab')
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) plant(base, i * 2 + 0.38, 0.98, -6.68, 0.37)
  function rug(x: number, z: number, w: number, d: number, c: string) {
    box(base, c, x, 0.023, z, w, 0.046, d, 0.023)
    box(base, '#fff3c4', x, 0.046, z, w - 0.16, 0.006, d - 0.16)
    box(base, c, x, 0.05, z, w - 0.189, 0.004, d - 0.189)
  }
  const glass = new T.MeshStandardMaterial({
    color: '#8ceaff',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  })
  for (const i of [-1, 1]) {
    const x = i * 8.08
    obstacle(x, -4.66, 0.13, 4.6)
    for (const z of [-6.91, -4.66, -2.4]) box(base, frame, x, 1.72, z, 0.085, 3.44, 0.09)
    for (const y of [0.1, 0.98, 3.42]) box(base, frame, x, y, -4.65, 0.11, 0.09, 4.57)
    box(base, glass, x, 1.71, -4.65, 0.035, 3.32, 4.46)
    box(base, frame, 10.5 * i, 0.44, -0.07, 4.89, 0.88, 0.36)
    box(base, wood, 10.5 * i, 0.91, -0.07, 4.91, 0.12, 0.43)
    obstacle(10.5 * i, -0.07, 4.95, 0.43)
    for (let j = -2; j <= 2; j++) plant(base, 10.5 * i + j * 0.91, 0.97, -0.07, 0.54)
  }
  rug(boss.x, -3.63, 4.18, 5.75, '#277675')
  chair(base, boss.x, -5.19, '#9d4835')
  box(base, walnut, boss.x, 0.58, -4.12, 3.12, 1.1, 0.84, 0.08)
  box(base, wood, boss.x, 1.156, -4.12, 3.4, 0.16, 1.12, 0.069)
  box(base, brass, boss.x, 0.82, -3.69, 1.54, 0.37, 0.06)
  sign(base, 'CEO   /   主 控 席', boss.x, 0.82, -3.65, 1.39, 0.265)
  for (const i of [-1, 1]) {
    cyl(base, '#d98748', boss.x + i * 0.8, 0.365, -2.25, 0.41, 0.62)
    cyl(base, '#ffba5e', boss.x + i * 0.8, 0.71, -2.25, 0.429, 0.116)
  }
  obstacle(boss.x, -4.64, 3.35, 2.12)
  for (const i of [-1, 1]) obstacle(boss.x + i * 0.8, -2.25, 0.8, 0.8)
  rug(meeting.x, -3.69, 4.13, 5.62, '#5275a0')
  box(base, wood, 10.53, 1, -3.57, 1.67, 0.14, 3.72, 0.067)
  for (const z of [-4.78, -3.55, -2.32]) {
    cyl(base, leg, 10.53, 0.52, z, 0.13, 1)
    for (const i of [-1, 1]) {
      const a = group(base, 10.54 + i * 1.28, 0, z)
      a.rotation.y = (-i * Math.PI) / 2
      box(a, '#29abab', 0, 0.61, 0, 0.82, 0.19, 0.8, 0.09)
      box(a, '#236282', 0, 0.935, -0.33, 0.82, 0.69, 0.17, 0.082)
      cyl(a, ink, 0, 0.34, 0, 0.081, 0.62)
      cyl(a, ink, 0, 0.1, 0, 0.33, 0.074)
    }
    box(base, white, 10.3, 1.088, z, 0.48, 0.025, 0.67).rotation.y = 0.23
    mug(base, 10.98, 1.08, z, '#fc764a')
  }
  obstacle(10.53, -3.56, 3.4, 3.45)
  box(base, ink, 10.54, 2.63, -6.55, 4.3, 2.42, 0.128, 0.063)
  const heights = Array.from({ length: 12 }, () => -60 - 120 * rnd())
  const screen = localizedSurface(768, 416, (v) => {
    v.fillStyle = '#0c344a'
    v.fillRect(0, 0, 768, 416)
    v.fillStyle = '#6af7db'
    v.font = 'bold 25px Arial'
    v.fillText('Deskfolk   /   PROJECT  LAB', 38, 55)
    v.fillStyle = '#ffffff'
    v.font = 'bold 47px Microsoft YaHei'
    v.fillText(tr('研发会议室'), 36, 130)
    for (let i = 0; i < 12; i++) {
      v.fillStyle = i === 4 ? '#ffb056' : '#2ac2b3'
      v.fillRect(43 + i * 58, 360, 35, heights[i])
    }
  })
  panel(base, screen, 10.54, 2.63, -6.47, 4.12, 2.25)
  // Lounge and espresso counter
  rug(-10.41, 3.52, 4.49, 5.56, '#d47154')
  const sofa = group(base, -11.7, 0, 3.52)
  sofa.rotation.y = Math.PI / 2
  box(sofa, '#228884', 0, 0.48, 0, 3.75, 0.7, 1.44, 0.21)
  box(sofa, '#269792', 0, 1.07, -0.54, 3.79, 1.24, 0.55, 0.24)
  for (let i = -1; i <= 1; i++) {
    box(sofa, '#46c3b1', i * 1.1, 0.83, 0.13, 1.065, 0.36, 1.11, 0.17)
    if (i)
      box(sofa, i > 0 ? '#ffb438' : white, i * 1.135, 1.34, 0, 0.78, 0.74, 0.31, 0.148).rotation.z =
        0.2 * i
  }
  for (const i of [-1, 1]) box(sofa, '#268683', i * 1.816, 0.8, 0, 0.32, 0.85, 1.51, 0.15)
  obstacle(-11.7, 3.52, 1.6, 4)
  cyl(base, leg, -9.78, 0.43, 3.58, 0.17, 0.81)
  cyl(base, wood, -9.78, 0.84, 3.58, 0.86, 0.135, 0.86, 32)
  mug(base, -9.5, 0.915, 3.5, white)
  plant(base, -10.07, 0.92, 3.66, 0.39)
  obstacle(-9.78, 3.58, 1.68, 1.68)
  for (const z of [1.81, 5.5]) {
    cyl(base, '#e89831', -9.35, 0.39, z, 0.5, 0.676)
    cyl(base, '#ffbf48', -9.35, 0.75, z, 0.518, 0.135)
    obstacle(-9.35, z, 0.91, 0.91)
  }
  rug(10.44, 3.58, 4.49, 5.64, '#32696b')
  box(base, walnut, 10.61, 1.74, 1, 4, 3.38, 0.43)
  for (let i = 0; i < 20; i++) box(base, wood, 8.8 + 0.19 * i, 1.72, 1.24, 0.09, 3.37, 0.082)
  for (const y of [1.77, 2.42]) {
    box(base, leg, 10.61, y, 1.42, 4.04, 0.086, 0.45)
    for (let i = 0; i < 7; i++) {
      if (i % 3 === 0) plant(base, 8.97 + i * 0.54, y + 0.05, 1.45, 0.32)
      else mug(base, 9.03 + i * 0.52, y + 0.05, 1.45, white)
    }
  }
  box(base, wall, 10.61, 2.96, 1.38, 2.98, 0.78, 0.12, 0.05)
  sign(base, 'STUDIO  CAFÉ', 10.61, 2.97, 1.455, 2.63, 0.572, '#ffe096')
  box(base, '#e6904a', 10.61, 0.7, 2.31, 4.01, 1.32, 1.32, 0.1)
  box(base, white, 10.61, 1.385, 2.31, 4.19, 0.146, 1.47, 0.06)
  obstacle(10.61, 1.94, 4.17, 2.32)
  box(base, ink, 11.52, 1.879, 2.1, 1.19, 0.86, 0.77, 0.107)
  box(base, '#a1b6bb', 11.52, 2.061, 2.49, 1.1, 0.334, 0.18, 0.066)
  for (let j = 0; j < 3; j++) {
    mug(base, 9.75 + j * 0.41, 1.46, 2.39, j === 2 ? mint : ink)
    const x = 9.31 + j * 1.23
    obstacle(x, 3.85, 0.79, 0.79)
    cyl(base, ink, x, 0.48, 3.85, 0.08, 0.9)
    cyl(base, leg, x, 0.117, 3.85, 0.34, 0.107)
    cyl(base, '#f7993e', x, 0.957, 3.85, 0.39, 0.18)
  }
  plant(base, 8.99, 1.46, 2.07, 0.65)
  for (const x of [-12.1, 12.1, -7.57, 7.57]) {
    plant(base, x, 0, 6.11 + e, 1.16)
    obstacle(x, 6.11 + e, 0.89, 0.89)
  }
  batch(base)
  const displays = createDesks(scene, layout, obstacle)
  const { shell, frontWall } = createShell(scene, e)
  const garden = group(scene),
    library = group(scene, -12.47, 0, 0.78),
    deck = group(scene, 0, 0, e)
  for (const x of [-7, -5, -3.9, 3.9, 5, 7]) plant(garden, x, 0.97, -6.67, 0.78)
  for (const z of [-0.61, 0.61]) box(library, walnut, 0, 1.1, z, 0.58, 2.2, 0.08)
  for (let j = 0; j < 5; j++) {
    box(library, wood, 0, 0.12 + j * 0.5, 0, 0.6, 0.08, 1.24)
    if (j < 4)
      for (let k = 0; k < 8; k++)
        box(
          library,
          ['#ffb65d', '#e47e6a', '#45beae', '#eee1ac'][(j + k) % 4],
          0,
          0.34 + j * 0.5,
          -0.49 + k * 0.14,
          0.44,
          0.36,
          0.123,
        )
  }
  box(deck, rim, 0, -0.42, 8.62, 12, 0.74, 3.45, 0.12)
  for (let j = 0; j < 12; j++) box(deck, wood, 0, -0.025, 7.12 + j * 0.27, 12, 0.05, 0.26)
  for (const side of [-1, 1]) {
    box(deck, frame, side * 5.94, 0.49, 8.62, 0.12, 1, 3.44)
    plant(deck, side * 5.3, 0, 9.52, 1.3)
    box(deck, wall, side * 9.5, 2.5, 7.08, 7, 5, 0.16)
  }
  for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) cyl(deck, frame, i, 0.5, 10.23, 0.05, 1)
  for (const s of [-1, 1]) box(deck, frame, s * 3.88, 1, 10.23, 4.24, 0.1, 0.14)
  exitGate(deck, 10.21)
  const additions = [garden, library, deck]
  additions.forEach((g) => {
    batch(g)
    g.visible = false
  })
  function decorate(ids: number[]) {
    if (ids.includes(1) && !library.visible) obstacle(-12.47, 0.78, 0.6, 1.3)
    additions.forEach((g, i) => (g.visible = ids.includes(i)))
    frontWall.visible = !deck.visible
  }
  return { blocks, displays, shell, decorate, deck, setSky }
}

function exitGate(parent: T.Group, z: number) {
  const gate = group(parent, 0, 0, z)
  gate.rotation.y = Math.PI
  for (const s of [-1, 1]) {
    box(gate, walnut, s * 1.6, 2, 0, 0.22, 4, 0.22)
    box(gate, wood, s * 1.6, 2, 0.11, 0.08, 4, 0.1)
    box(gate, '#ad6038', s * 0.74, 1.7, 0, 1.44, 3.4, 0.1)
    box(gate, '#78b7ac', s * 0.74, 2.36, 0.089, 1.15, 1.46, 0.05)
    box(gate, wood, s * 0.74, 2.36, 0.13, 1.15, 0.08, 0.05)
    box(gate, wood, s * 0.74, 2.36, 0.13, 0.08, 1.46, 0.05)
    box(gate, brass, s * 0.24, 1.38, 0.14, 0.16, 0.16, 0.14)
  }
  box(gate, ink, 0, 3.86, 0, 4, 0.91, 0.22)
  sign(gate, '溪桥街  ↑  出门', 0, 3.86, 0.12, 3.6, 0.66, '#ffdc84')
}
function createShell(scene: T.Scene, e: number) {
  const shell = group(scene)
  box(shell, '#cfe3df', 0, 5.13, e / 2, 26, 0.14, 14 + e)
  for (const s of [-1, 1]) {
    box(shell, '#d3e1df', s * 13.12, 2.54, e / 2, 0.14, 5.08, 14 + e)
    for (let j = -5; j <= 5; j++) box(shell, ink, s * 6.2, 5.04, j * 1.26, 12.45, 0.056, 0.04)
    for (const z of [-4, 0, 4])
      box(shell, new T.MeshBasicMaterial({ color: '#fff8df' }), s * 5.47, 4.95, z, 6, 0.105, 0.37)
  }
  const frontWall = group(shell, 0, 0, e)
  box(frontWall, '#164756', 0, 2.5, 7.087, 26, 5, 0.16)
  for (let i = -17; i <= 17; i++) box(frontWall, wood, i * 0.73, 2.5, 6.96, 0.08, 5, 0.09)
  exitGate(frontWall, 6.85)
  batch(frontWall)
  shell.visible = false
  shell.traverse((o) => (o.castShadow = false))
  return { shell, frontWall }
}
