import { current } from '../composables/themes'
import { watch } from 'vue'
import { dims } from '../game/grove'
import { crops, ready, type Life, type NodePoint, type Tool } from '../game/life'
import type { Point } from './village'

const atlas = new Image()
watch(
  current,
  (t) => {
    atlas.src = t.harvest
  },
  { immediate: true },
)
type Pen = CanvasRenderingContext2D
const colors = { wood: '#ffb65c', ore: '#a3ffff', fiber: '#dfff7b' }
const poses = {
  wood: [
    '    ####   ',
    '    #mm### ',
    '   #mmwwww#',
    '   #gmwbbw#',
    '    #ggww# ',
    '    #g#ww# ',
    '    #g###  ',
  ],
  ore: [
    '   ####   ',
    '  #wmmw#  ',
    ' #wmgmmw# ',
    ' #mg###mw#',
    '#mg#   #m#',
    '#m#     ##',
    '##        ',
  ],
  fiber: [
    '    #####  ',
    '   #wwwwm# ',
    '  #wm###wm#',
    ' #wm#   #m#',
    '#wm#    #m#',
    '#m#      ##',
    '##         ',
  ],
}
const palette: Record<string, string> = {
  '#': '#361f33',
  w: '#effffa',
  m: '#90a8ba',
  g: '#f6b844',
  b: '#526477',
}
function paintTool(c: Pen, k: Tool) {
  c.fillStyle = palette['#']
  c.fillRect(-2, -10, 4, 15)
  c.fillStyle = '#d17e3c'
  c.fillRect(-1, -9, 2, 13)
  c.fillStyle = '#ffe178'
  c.fillRect(-1, -5, 2, 2)
  poses[k].forEach((row, y) =>
    [...row].forEach((pixel, x) => {
      if (pixel !== ' ') {
        c.fillStyle = palette[pixel]
        c.fillRect(x - 5, y - 13, 1, 1)
      }
    }),
  )
}
export function icon(k: Tool) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 48
  const c = tile.getContext('2d')!
  c.translate(18, 30)
  c.rotate(0.7)
  c.scale(2.25, 2.25)
  paintTool(c, k)
  return tile.toDataURL()
}
export function swing(c: Pen, p: Point, k: Tool, d: number, t: number) {
  c.save()
  c.translate(p.x + d * 7, p.y - 10)
  c.scale(d, 1)
  const arc = Math.min(1, t * 1.55)
  c.rotate(-0.45 + arc * 2.2)
  c.scale(1.65, 1.65)
  paintTool(c, k)
  c.restore()
  if (t > 0.35 && t < 0.85) {
    c.beginPath()
    c.arc(p.x + d * 6, p.y - 10, 21, d > 0 ? -1 : Math.PI - 0.1, d > 0 ? 0.1 : Math.PI + 1)
    c.lineWidth = 2
    c.strokeStyle = '#fffbd2ca'
    c.stroke()
  }
}
export function paintResource(
  c: Pen,
  n: NodePoint,
  l: Life,
  marked: boolean,
  shake: number,
  p: Point,
) {
  const [w, h] = dims(n)
  const k = n.kind
  c.save()
  c.translate(n.x, n.y)
  c.fillStyle = '#21223555'
  c.beginPath()
  c.ellipse(0, 0, k === 'wood' ? 23 : w * 0.42, k === 'wood' ? 8 : 5, 0, 0, Math.PI * 2)
  c.fill()
  if (!ready(l, n)) {
    if (k === 'wood') {
      c.fillStyle = '#482436'
      c.fillRect(-10, -9, 20, 11)
      c.fillRect(-13, -3, 26, 5)
      c.fillStyle = '#9b592f'
      c.fillRect(-8, -7, 16, 8)
      c.fillStyle = '#ffcb75'
      c.fillRect(-9, -9, 18, 4)
      c.fillStyle = '#c87e3c'
      c.fillRect(-5, -8, 10, 2)
    } else {
      for (let j = 0; j < 7; j++) {
        c.fillStyle = k === 'ore' ? '#776076' : '#758c27'
        c.fillRect(j * 4 - 13, -(j % 3) * 3, 3, 3)
      }
    }
  } else {
    if (marked) {
      c.strokeStyle = '#ffe889'
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(0, 0, w * 0.38, 9, 0, 0, Math.PI * 2)
      c.stroke()
    }
    if (shake > 0) c.translate(Math.sin(shake * 68) * shake * 17, 0)
    if (k === 'wood' && p.y < n.y && p.y > n.y - h && Math.abs(n.x - p.x) < 41) c.globalAlpha = 0.45
    const col = k === 'fiber' || (k === 'wood' && n.x % 3 !== 0) ? 1 : 0
    if (atlas.naturalWidth) {
      const s = atlas.naturalWidth / 2
      c.drawImage(
        atlas,
        col * s,
        k === 'wood' ? 0 : s,
        s,
        s,
        -w / 2,
        -h + (k === 'wood' ? 6 : 8),
        w,
        h,
      )
    }
    const hits = l.cuts[n.id]?.hits
    if (hits) {
      c.fillStyle = '#352133'
      c.fillRect(-15, 6, 30, 5)
      c.fillStyle = colors[k]
      c.fillRect(-14, 7, 28 * (1 - hits / crops[k].hits), 3)
    }
  }
  c.restore()
}
export function chips(c: Pen, n: NodePoint, t: number) {
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 3 === 0 ? '#fff9e4' : colors[n.kind]
    c.fillRect(n.x + Math.cos(i * 4) * t * 75, n.y - 10 - t * (50 + i * 6) + 235 * t * t, 3, 3)
  }
}
