export type Point = { x: number; y: number }
export const buildings = [
  { x: 236, y: 100, name: '工作室' },
  { x: 86, y: 100, name: '委托所' },
  { x: 410, y: 100, name: '木匠铺' },
  { x: 86, y: 232, name: '邮局' },
  { x: 430, y: 232, name: '咖啡馆' },
]
export const locals = [
  { x: 136, y: 126, name: '小禾', role: '委托员', color: '#cf4848', hair: '#893d2e', house: 1 },
  { x: 391, y: 124, name: '松叔', role: '木匠', color: '#548755', hair: '#623435', house: 2 },
  { x: 138, y: 250, name: '阿信', role: '邮差', color: '#3563ab', hair: '#403150', house: 3 },
  { x: 398, y: 250, name: '莓莓', role: '咖啡师', color: '#b3486d', hair: '#9b4354', house: 4 },
]
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
// Footpaths measured on the 512 × 288 map. The two east-west paths include the bridges.
const paths = [
  [27, 124, 477, 124, 7],
  [35, 248, 462, 248, 7],
  [86, 100, 86, 124, 8],
  [236, 100, 228, 140, 10],
  [410, 100, 410, 124, 7],
  [86, 232, 86, 248, 7],
  [430, 232, 430, 248, 7],
  [228, 184, 226, 248, 10],
  [228, 141, 210, 155, 9],
  [210, 155, 183, 164, 9],
  [183, 164, 178, 182, 8],
  [178, 182, 210, 191, 8],
  [210, 191, 226, 194, 9],
  [228, 141, 246, 155, 9],
  [246, 155, 274, 164, 9],
  [274, 164, 278, 180, 9],
  [278, 180, 248, 191, 8],
  [248, 191, 226, 194, 9],
  [278, 170, 302, 159, 6],
  [278, 178, 302, 193, 6],
  [302, 193, 290, 248, 6],
  [178, 170, 153, 161, 6],
  [178, 178, 153, 193, 6],
  [153, 193, 171, 248, 6],
  [141, 124, 145, 88, 6],
  [145, 88, 135, 68, 5],
]
export function free(x: number, y: number) {
  if (Math.hypot((x - 227) / 30, (y - 171) / 17) < 1) return false
  return paths.some(([ax, ay, bx, by, w]) => {
    const dx = bx - ax,
      dy = by - ay
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return (x - ax - u * dx) ** 2 + (y - ay - u * dy) ** 2 <= w * w
  })
}
// Four-pixel walking grid. Keep the closest reachable cell for clicks on scenery.
export function route(from: Point, to: Point, walkable = free) {
  const grid = (n: number) => Math.round(n / 4) * 4
  const start = { x: grid(from.x), y: grid(from.y) }
  const queue = [start],
    parents = [-1],
    seen = new Set([start.y * 2048 + start.x])
  let best = 0
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]
    if (distance(p, to) < distance(queue[best], to)) best = i
    if (distance(p, to) < 3) break
    for (const [dx, dy] of [
      [0, 4],
      [4, 0],
      [0, -4],
      [-4, 0],
    ]) {
      const x = p.x + dx,
        y = p.y + dy,
        k = y * 2048 + x
      if (!seen.has(k) && walkable(x, y) && walkable(x - dx / 2, y - dy / 2)) {
        queue.push({ x, y })
        parents.push(i)
        seen.add(k)
      }
    }
  }
  const path: Point[] = []
  for (let i = best; i > 0; i = parents[i]) path.push(queue[i])
  return path.reverse()
}

type Pen = CanvasRenderingContext2D
const dark = '#442638'
function brush(c: Pen) {
  return (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
}
export function details(c: Pen, time: number, night = false) {
  const r = brush(c)
  for (let j = 0; j < 34; j++) {
    const y = (j * 23 + time * 12) % 288
    if (Math.abs(y - 124) < 12 || Math.abs(y - 248) < 13) continue
    const x = 333 + Math.sin(j * 8.4) * 7
    r('#d3fff6ae', x, y, 2 + (j % 3), 0.7)
    if (j % 3 === 0) r('#ffffff9c', x + 2, y + 1, 1, 0.6)
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const u = (i / 9 + time * 0.8) % 1
      r('#ffffffdb', 227 + s * u * 13, 149 + u * u * 28 - u * 9, 0.7, 1.6)
    }
  for (let i = 0; i < 30; i++) {
    const x = (i * 81 + time * 6 + Math.cos(time * 1.8 + i) * 7) % 512,
      y = (i * 37 + time * 9) % 288
    r(night ? '#fcda68d9' : '#ffd973bd', x, y, 1.6, 0.85)
    r('#fff0ebdf', x + 0.8, y - 0.7, 0.9, 0.8)
  }
}
export function drawPerson(
  c: Pen,
  p: Point,
  color: string,
  hair: string,
  step: number,
  dir: number,
  costume = 0,
  night = false,
) {
  c.save()
  c.translate(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2)
  c.scale(0.79, 0.79)
  const r = brush(c)
  r('#4a243c66', -11, -2, 22, 4)
  r('#53274155', -8, -3, 16, 6)
  const swing = Math.round(Math.sin(step) * 2)
  const gold = '#ffc958',
    cream = '#fff3cd',
    skin = '#ffcb92',
    shade = '#c47556'
  for (const s of [-1, 1]) {
    const leg = s * 3
    r(dark, leg - 3, -8, 6, 8 + s * swing)
    r('#49547b', leg - 2, -8, 4, 5 + s * swing)
    r('#ab5e37', leg - 2, -3 + s * swing, 4, 2)
  }
  c.translate(0, -Math.round(Math.abs(Math.sin(step))))
  r(dark, -7, -17, 14, 11)
  r(color, -6, -16, 12, 9)
  r('#ffffff47', -5, -14, 2, 6)
  r('#2a112d5e', 3, -13, 3, 6)
  r(gold, -6, -8, 12, 1)
  r(dark, -1, -13, 2, 5)
  for (const s of [-1, 1]) {
    const dy = s * Math.round(swing / 2)
    r(dark, s * 7 - 2, -15 + dy, 4, 9)
    r(color, s * 7 - 1, -14 + dy, 2, 5)
    r(skin, s * 7 - 1, -10 + dy, 2, 3)
  }
  r('#764336', -5, -10, 10, 2)
  r(gold, -1, -10, 2, 1)
  for (const s of [-1,1]) {
    r(cream,s*7-1,-12+s*Math.round(swing/2),2,1)
    r('#f5ac6f',s*3-2,-3+s*swing,3,1)
  }
  r(cream, -5, -16, 10, 3)
  r(gold, -2, -14, 4, 2)
  r(dark, -10, -27, 20, 11)
  r(dark, -8, -30, 16, 16)
  r(dark, -5, -32, 10, 19)
  r(hair, -9, -26, 18, 10)
  r(hair, -7, -29, 14, 13)
  r(hair, -5, -31, 10, 4)
  r('#fff5b93d', -6, -28, 8, 2)
  r('#fff5b93d', -4, -29, 4, 1)
  r('#210e3144', 5, -26, 4, 9)
  r('#ffebbf44', -8, -26, 2, 5)
  r('#ffebbf44', -4, -25, 3, 1)
  if (dir !== 2) {
    const u = dir * 2
    r(shade, u - 7, -23, 14, 7)
    r(skin, u - 6, -23, 12, 8)
    r(skin, u - 4, -16, 8, 2)
    r(hair, u - 7, -25, 14, 3)
    r(hair, u - 7, -23, 3, 3)
    r(hair, u - 4, -23, 3, 1)
    r(hair, u + 2, -23, 3, 2)
    for (const s of [-1, 1]) {
      r(dark, u + s * 3 - 1, -21, 2, 4)
      r(cream, u + s * 3 - 1, -21, 1, 1)
      r('#ed8a72', u + s * 5 - 1, -17, 3, 1)
    }
    r('#ffdbac',u-3,-17,5,1)
    r('#ab5944',u+1,-18,1,1)
    r('#a34c4b', u - 1, -16, 2, 1)
  } else {
    r(dark, -5, -15, 10, 9)
    r('#ca7443', -4, -14, 8, 7)
    r(gold, -4, -12, 8, 1)
  }
  for (const s of [-1,1]){
    r(hair,s*8-1,-21,2,4)
    r('#ffe3a436',s*8-1,-23,1,4)
    r(dark,s*8-1,-17,2,1)
  }
  if (costume === 1) {
    r(dark, -12, -25, 5, 13)
    r(hair, -11, -24, 4, 11)
    r('#ef523d', -10, -27, 5, 5)
    r(gold, -8, -26, 3, 3)
    r(cream,-10,-25,1,1)
    r('#eb7994',2,-16,3,4)
    r('#e25740', -8, -29, 3, 4)
  } else if (costume === 2) {
    r(dark, -9, -32, 18, 7)
    r('#a36132', -8, -31, 16, 5)
    r('#f5a339', -10, -27, 20, 3)
    r(cream,-5,-31,7,1)
    r('#9d5533', -6, -18, 12, 4)
    r('#f8c686', -2, -17, 4, 1)
    r('#a25934', -4, -14, 8, 7)
    r(gold, -3, -13, 2, 2)
  } else if (costume === 3) {
    r(dark, -9, -32, 18, 7)
    r('#4366b4', -8, -31, 16, 5)
    r(cream,-5,-31,7,1)
    r('#79b6ef', -9, -27, 18, 2)
    r(gold, -2, -31, 4, 4)
    r('#b75b33', -8, -11, 7, 6)
    r(gold, -6, -10, 3, 2)
  } else if (costume === 4) {
    r(dark, -5, -35, 10, 5)
    r(hair, -4, -34, 8, 5)
    r(cream, -8, -28, 16, 2)
    r('#fda5bf', -7, -29, 5, 5)
    r(cream, -4, -13, 8, 6)
    r('#dc516d', -2, -12, 4, 2)
  } else {
    r(night ? '#464391' : '#397464', -8, -30, 16, 4)
    r(night ? '#7288eb' : '#56af87', -6, -32, 12, 4)
    r(night ? '#90faff' : '#89de95', -5, -32, 7, 1)
    r(gold, 3, -30, 3, 3)
    r(night ? '#6362bb' : '#4b8e72', -9, -27, 18, 2)
  }
  c.restore()
}
