import type { Point } from './village'
type Outfit = { colors: { coat: string; hat: string }; sheet?: HTMLImageElement }
function tone(color: string, factor: number) {
  const value = parseInt(color.slice(1), 16)
  return (
    '#' +
    [16, 8, 0]
      .map((n) => {
        const v = (value >> n) & 255
        return Math.round(factor > 0 ? v + (255 - v) * factor : v * (1 + factor))
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  )
}
// Fixed 32 × 40 cells, anchored at (16, 38). Steps 1 and 3 swing opposite limbs.
export function playerSheet(coat: string, hat: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 160
  const c = canvas.getContext('2d')!
  const ink = '#301e35',
    leather = '#99512f',
    gold = '#ffc351',
    cream = '#ffefb4',
    skin = '#ffce95',
    blush = '#d97959',
    hair = '#653837',
    boots = '#683839',
    shade = tone(coat, -0.38),
    glint = tone(coat, 0.36),
    felt = tone(hat, -0.32),
    rim = tone(hat, 0.35)
  function r(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function trim(color: string, x: number, y: number, w: number, h: number) {
    r(ink, x - 1, y, w + 2, h)
    r(ink, x, y - 1, w, h + 2)
    r(color, x, y, w, h)
  }
  for (let row = 0; row < 4; row++)
    for (let frame = 0; frame < 4; frame++) {
      c.save()
      c.translate(frame * 32 + 16, row * 40)
      const back = row === 3,
        side = row === 1 || row === 2,
        swing = [0, 1, 0, -1][frame]
      if (row === 1) c.scale(-1, 1)
      for (const s of [-1, 1]) {
        const x = side ? s * (1 + swing * 3) : s * 3,
          y = s * swing
        trim('#38425c', x - 2, 30 + y, 4, 5)
        r('#68739a', x - 2, 31 + y, 3, 1)
        trim(boots, x - 2, 34 + y, side ? 6 : 5, 3)
        r('#bd7647', x - 1, 34 + y, 3, 1)
        r('#e69b61', x, 35 + y, 2, 1)
      }
      c.translate(0, Math.abs(swing))
      trim(shade, -6, 21, 12, 10)
      r(coat, -5, 22, 9, 8)
      r(glint, -4, 24, 1, 5)
      r(ink, -6, 29, 12, 2)
      r(gold, -1, 29, 2, 1)
      for (const s of [-1, 1]) {
        const x = side ? 3 * s * swing : s * 7,
          y = -s * swing
        trim(shade, x - 2, 22 + y, 4, 6)
        r(coat, x - 2, 22 + y, 3, 4)
        r(glint, x - 1, 22 + y, 2, 1)
        r(cream, x - 2, 26 + y, 4, 1)
        trim(blush, x - 2, 28 + y, 4, 2)
        r(skin, x - 2, 28 + y, 3, 2)
      }
      if (back || side) {
        const x = side ? -10 : -5
        trim(leather, x, 22, side ? 6 : 10, 9)
        r('#d68842', x, 22, side ? 6 : 10, 4)
        r(boots, x, 26, side ? 6 : 10, 1)
        r(gold, x + 2, 25, 2, 3)
        r(cream, x + 2, 25, 1, 1)
        if (side) {
          trim(coat, -1 + swing * 3, 23, 4, 5)
          r(skin, -1 + swing * 3, 28, 4, 2)
        }
      } else {
        for (let j = 0; j < 8; j++) r(leather, 3 - j, 22 + j, 2, 1)
        trim('#bc713b', -7, 28, 5, 3)
        r(gold, -5, 28, 1, 2)
      }
      r('#ba542c', -6, 21, 12, 3)
      r(gold, -6, 21, 12, 2)
      r(cream, -4, 21, 4, 1)
      r(ink, -8, 23, 3, 4)
      r(gold, -7, 23, 2, 3)
      // Stepped hair silhouette and shaded locks beneath a wool explorer's cap.
      trim(hair, -9, 10, 18, 9)
      trim(hair, -7, 9, 14, 11)
      r(ink, -10, 16, 2, 4)
      r(ink, 8, 16, 2, 4)
      if (!back) {
        const a = side ? 4 : 0
        r(blush, a - 7, 13, side ? 12 : 14, 6)
        r(skin, a - 6, 14, side ? 11 : 12, 6)
        r(skin, a - 4, 20, 8, 1)
        r('#ef9e6e', a - 5, 20, 9, 1)
        r('#f49772', a - 6, 18, 3, 1)
        if (side) {
          r(hair, -8, 12, 8, 8)
          r(skin, -2, 16, 3, 3)
          r(blush, -2, 18, 2, 1)
          r(skin, 9, 17, 1, 2)
        }
        for (const x of side ? [5] : [-4, 2]) {
          r(ink, x, 15, 3, 3)
          r('#724239', x + 1, 17, 1, 1)
          r('#fffcee', x, 15, 1, 1)
          r('#8c4b3a', x, 14, 3, 1)
          r('#f18b72', x, 18, 3, 1)
        }
        r('#ac5143', a + (side ? 2 : -1), 19, 2, 1)
        r(hair, -7, 12, 14, 1)
        r(hair, a - 6, 13, 3, 2)
        r(hair, a - 3, 13, 2, 1)
        r(ink, -8, 14, 1, 4)
      } else {
        r(ink, -8, 19, 16, 2)
        for (const x of [-7, -4, 0, 4, 6]) r(hair, x, 17, 2, 3)
        r('#8c4f37', -6, 15, 4, 2)
      }
      trim(felt, -10, 8, 20, 4)
      trim(hat, -8, 5, 16, 4)
      trim(hat, -5, 3, 10, 3)
      r(hat, -8, 5, 16, 4)
      r(rim, -6, 5, 4, 2)
      r(rim, -4, 4, 7, 1)
      r(felt, 6, 6, 2, 3)
      r('#7b3e30', -9, 9, 18, 2)
      r('#d58440', -8, 9, 12, 1)
      trim(felt, side ? -9 : -11, 11, 22, 2)
      r(hat, side ? -8 : -10, 11, 20, 1)
      r(rim, -7, 11, 8, 1)
      if (!back) {
        const x = side ? -4 : 5
        trim(gold, x, 8, 3, 3)
        r(cream, x + 1, 8, 1, 2)
        r(gold, x + 1, 6, 2, 2)
        r(cream, x + 2, 4, 2, 3)
        r('#fff6ce', x + 3, 3, 2, 2)
      }
      c.restore()
    }
  return canvas
}
let cached: HTMLCanvasElement | undefined
let previous = ''
export function drawHero(
  c: CanvasRenderingContext2D,
  p: Point,
  step: number,
  dir: number,
  theme: Outfit,
  zoom = 0.72,
) {
  const { coat, hat } = theme.colors
  if (!theme.sheet && (!cached || previous !== coat + hat)) {
    cached = playerSheet(coat, hat)
    previous = coat + hat
  }
  const frame = step ? Math.floor((step * 2) / Math.PI) % 4 : 0
  const row = dir === 0 ? 0 : dir === -1 ? 1 : dir === 1 ? 2 : 3
  c.save()
  c.translate(Math.round(p.x), Math.round(p.y))
  c.scale(zoom, zoom)
  c.imageSmoothingEnabled = false
  c.fillStyle = '#2d183955'
  c.fillRect(-10, -2, 20, 4)
  c.fillRect(-7, -3, 14, 6)
  c.drawImage(theme.sheet || cached!, 32 * frame, 40 * row, 32, 40, -16, -38, 32, 40)
  c.restore()
}
