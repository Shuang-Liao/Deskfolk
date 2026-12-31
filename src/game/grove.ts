import { ready, type NodePoint, type Life, type Tool } from './life'
import type { Point } from '../scene/village'
export const field = { w: 1536, h: 864 }
export const exits = [
  { x: 156, y: 220, name: '林间小屋' },
  { x: 786, y: 136, name: '花拱门' },
  { x: 1464, y: 424, name: '去湖畔' },
  { x: 64, y: 414, name: '溪桥街' },
]
export const furniture = [
  { x: 232, y: 385, name: '休息' },
  { x: 1200, y: 368, name: '工作台' },
  { x: 768, y: 788, name: '出门' },
  { x: 746, y: 362, name: '炉火' },
]
export const nodes: NodePoint[] = []
function scatter(kind: Tool, spots: number[][]) {
  for (const [x, y] of spots) nodes.push({ kind, x, y, id: kind + x + '-' + y })
}
scatter('wood', [
  [221, 328],
  [440, 242],
  [502, 204],
  [586, 240],
  [381, 335],
  [644, 322],
  [734, 285],
  [916, 216],
  [1004, 252],
  [1212, 296],
  [1262, 330],
  [1380, 335],
  [1428, 306],
  [93, 609],
  [183, 583],
  [242, 634],
  [306, 546],
  [442, 706],
  [516, 743],
  [568, 646],
  [678, 582],
  [794, 651],
  [816, 732],
  [896, 708],
  [1048, 571],
  [1100, 622],
  [1120, 734],
  [1212, 708],
  [1420, 554],
  [1462, 581],
])
scatter('ore', [
  [424, 524],
  [460, 554],
  [334, 292],
  [496, 332],
  [725, 370],
  [586, 177],
  [914, 336],
  [872, 354],
  [1090, 208],
  [1126, 242],
  [1328, 276],
  [274, 738],
  [316, 746],
  [592, 564],
  [720, 722],
  [936, 564],
  [972, 592],
  [1032, 694],
  [1270, 554],
  [1378, 686],
  [1396, 724],
])
for (const [x, y] of [
  [180, 486],
  [292, 354],
  [560, 300],
  [672, 220],
  [844, 240],
  [1024, 356],
  [1116, 332],
  [1344, 364],
  [132, 710],
  [228, 556],
  [396, 608],
  [548, 580],
  [626, 706],
  [776, 586],
  [940, 740],
  [1048, 650],
  [1162, 544],
  [1298, 720],
  [1416, 494],
  [1166, 668],
]) {
  scatter('fiber', [
    [x - 24, y + 7],
    [x, y],
    [x + 21, y + 12],
    [x - 4, y + 22],
  ])
}
nodes.sort((a, b) => a.y - b.y)
export function terrain(l: Life) {
  // Put only the solid bases on the walking grid, never the canopy.
  const solid = new Set<number>()
  for (const n of nodes)
    if (n.kind !== 'fiber' && ready(l, n)) {
      for (let y = n.y - 9; y <= n.y + 6; y++)
        for (let x = n.x - 12; x <= n.x + 12; x++) solid.add(y * 2048 + x)
    }
  return (x: number, y: number) => {
    if (x < 36 || x > 1500 || y < 122 || y > 772) return false
    if ((x < 342 && y < 183) || (x < 228 && y < 212) || (x > 1130 && y < 120 + (x - 1130) * 0.32))
      return false
    return !solid.has(Math.round(y) * 2048 + Math.round(x))
  }
}
export function inCabin(x: number, y: number) {
  return x > 134 && x < 1392 && y >= 342 && y <= 800 && (x >= 368 || y >= 368)
}
export const dims = (n: NodePoint) =>
  n.kind === 'wood' ? [90, 102] : n.kind === 'ore' ? [48, 42] : [34, 34]
export function nodeAt(p: Point, l: Life) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i],
      [w, h] = dims(n)
    if (Math.abs(n.x - p.x) < w * 0.44 && p.y <= n.y + 5 && p.y >= n.y - h * 0.86 && ready(l, n))
      return n
  }
}
