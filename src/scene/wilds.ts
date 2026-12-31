import { distance, route, type Point } from './village'

export type Region = 'lake' | 'ridge'
export type Action =
  'grove' | 'back' | 'lake' | 'ridge' | 'fish' | 'find' | 'angler' | 'upgrade' | 'camp'
export type Landmark = Point & { id: string; name: string; action: Action; hint?: string }

// Coordinates are in world pixels. Both palettes share the same shore, stairs and landmarks.
export const world = { w: 1024, h: 576 }
export const landmarks: Record<Region, Landmark[]> = {
  lake: [
    { id: 'street', name: '溪桥街', x: 40, y: 300, action: 'back' },
    { id: 'grove', name: '杉风林场', x: 328, y: 124, action: 'grove' },
    { id: 'fisher', name: '渔夫阿屿', x: 188, y: 168, action: 'angler' },
    { id: 'arch', name: '去星岩谷', x: 164, y: 456, action: 'ridge' },
    {
      id: 'seed',
      name: '琥珀松果',
      x: 420,
      y: 368,
      action: 'find',
      hint: '树根下有颗松果，里面藏着金色的种子。',
    },
    {
      id: 'fern',
      name: '卷叶蕨',
      x: 588,
      y: 260,
      action: 'find',
      hint: '树桩旁的新芽卷成了一个小小的问号。',
    },
    { id: 'north', name: '北栈桥', x: 812, y: 188, action: 'fish' },
    { id: 'south', name: '南栈桥', x: 832, y: 392, action: 'fish' },
  ],
  ridge: [
    { id: 'portal', name: '回湖畔', x: 128, y: 488, action: 'lake' },
    {
      id: 'ore1',
      name: '浅蓝晶',
      x: 340,
      y: 420,
      action: 'find',
      hint: '水晶的断面闪着湖水一样的蓝光。',
    },
    {
      id: 'ore2',
      name: '蜜蜡石',
      x: 636,
      y: 428,
      action: 'find',
      hint: '透过阳光，能看见矿石里封存的一片蕨叶。',
    },
    {
      id: 'ore3',
      name: '霜晶',
      x: 176,
      y: 176,
      action: 'find',
      hint: '冰凉的碎晶，在掌心里怎么也不会融化。',
    },
    {
      id: 'ore4',
      name: '日光石',
      x: 856,
      y: 192,
      action: 'find',
      hint: '摸起来暖洋洋的，像一块刚出炉的小面包。',
    },
    { id: 'mine', name: '矿洞工坊', x: 504, y: 192, action: 'upgrade' },
    { id: 'camp', name: '山间营地', x: 864, y: 456, action: 'camp' },
  ],
}

export const species = [
  { id: 'dace', name: '青尾鲦', dock: 'north', color: '#46bba2', size: 16, coins: 4 },
  { id: 'trout', name: '斑点鳟', dock: 'north', color: '#f59b6a', size: 32, coins: 7 },
  { id: 'silver', name: '飞瀑银鳞', dock: 'north', color: '#7ca4e8', size: 58, coins: 12 },
  { id: 'carp', name: '金纹鲤', dock: 'south', color: '#efb83d', size: 25, coins: 4 },
  { id: 'perch', name: '花鳍鲈', dock: 'south', color: '#ee7390', size: 43, coins: 7 },
  { id: 'moon', name: '星月鳗', dock: 'south', color: '#ac8ee9', size: 76, coins: 12 },
]
export function catchFish(dock: string, roll = Math.random()) {
  return species.filter((f) => f.dock === dock)[roll < 0.5 ? 0 : roll < 0.85 ? 1 : 2]
}

// Obstacle bounds around roots, fences, ore, rocks and the collapsed gate.
const obstacles: Record<Region, number[][]> = {
  lake: [
    [0, 0, 147, 182],
    [140, 0, 288, 150],
    [0, 169, 50, 244],
    [0, 344, 68, 448],
    [219, 53, 254, 92],
    [315, 28, 355, 92],
    [385, 111, 439, 151],
    [451, 91, 482, 125],
    [500, 131, 555, 163],
    [549, 10, 700, 119],
    [362, 200, 491, 302],
    [564, 216, 609, 245],
    [565, 450, 615, 481],
    [89, 413, 140, 464],
    [181, 413, 250, 462],
    [388, 411, 425, 459],
    [311, 479, 385, 576],
    [0, 487, 54, 576],
    [528, 495, 604, 576],
  ],
  ridge: [
    [0, 0, 103, 171],
    [197, 0, 230, 101],
    [301, 0, 338, 191],
    [357, 135, 388, 187],
    [742, 30, 798, 134],
    [941, 87, 1024, 163],
    [931, 175, 1008, 218],
    [146, 118, 201, 160],
    [824, 135, 895, 174],
    [73, 178, 130, 209],
    [477, 303, 553, 364],
    [0, 317, 82, 453],
    [953, 255, 1024, 531],
    [83, 405, 102, 484],
    [145, 405, 218, 484],
    [306, 363, 369, 406],
    [602, 373, 667, 413],
    [399, 439, 459, 467],
    [492, 449, 531, 483],
    [798, 365, 954, 444],
    [814, 457, 883, 487],
    [757, 442, 793, 473],
    [297, 491, 381, 576],
    [481, 508, 615, 576],
  ],
}
const shore = [
  [84, 708],
  [134, 664],
  [192, 698],
  [218, 649],
  [285, 622],
  [316, 646],
  [369, 665],
  [395, 706],
  [453, 658],
  [505, 685],
]
export function passable(region: Region, x: number, y: number) {
  if (x < 16 || x > 1008 || y < 60 || y > 510) return false
  if (region === 'lake') {
    if (x >= 660 && x <= 858 && y >= 180 && y <= 192) return true
    if (x >= 656 && x <= 892 && y >= 386 && y <= 400) return true
    if (y < 96 || Math.hypot((x - 423) / 70, (y - 308) / 43) < 1) return false
    const i = shore.findIndex(([row]) => row >= y)
    if (i < 1) return false
    const [ay, ax] = shore[i - 1],
      [by, bx] = shore[i]
    if (x > ax + ((bx - ax) * (y - ay)) / (by - ay)) return false
  } else {
    if (y < 94 || (x >= 340 && x <= 686 && y < 160)) return false
    if (y >= 244 && y <= 337 && !((x > 229 && x < 277) || (x > 747 && x < 796))) return false
  }
  return !obstacles[region].some(([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2)
}

export class Walker {
  player: Point = { x: 100, y: 300 }
  path: Point[] = []
  target?: Landmark
  keys = new Set<string>()
  step = 0
  dir = 1
  region: Region = 'lake'
  walkable = (x: number, y: number) => passable(this.region, x, y)
  stop() {
    this.path = []
    this.keys.clear()
    this.target = undefined
    this.step = 0
  }
  travel(p: Point, place?: Landmark) {
    this.stop()
    this.path = route(this.player, p, this.walkable)
    this.target = place
  }
  move(dt: number) {
    const p = this.player
    const held = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    let dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    let dy = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')
    if (dx || dy) {
      const speed = (dt * (held('ShiftLeft', 'ShiftRight') ? 194 : 113)) / Math.hypot(dx, dy)
      const slices = Math.ceil(speed / 3)
      for (let i = 0; i < slices; i++) {
        if (this.walkable(p.x + (dx * speed) / slices, p.y)) p.x += (dx * speed) / slices
        if (this.walkable(p.x, p.y + (dy * speed) / slices)) p.y += (dy * speed) / slices
      }
    } else {
      let budget = dt * 204
      while (this.path.length && budget > 0) {
        const next = this.path[0]
        const d = distance(p, next)
        dx = next.x - p.x
        dy = next.y - p.y
        if (d > budget) {
          p.x += (dx * budget) / d
          p.y += (dy * budget) / d
          break
        }
        Object.assign(p, next)
        this.path.shift()
        budget -= d
      }
    }
    if (dx || dy) {
      this.dir = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : dy < 0 ? 2 : 0
      this.step += dt * 16
    } else this.step = 0
    if (!this.path.length && this.target) {
      const place = this.target
      this.stop()
      if (distance(place, p) < 18) return place
    }
  }
}
