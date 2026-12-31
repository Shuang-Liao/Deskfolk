export const items = { wood: '木材', ore: '铁矿', fiber: '纤维', fish: '鲜鱼' }
export type Item = keyof typeof items
export const inventory = Object.keys(items) as Item[]
export const tools = { fiber: '镰刀', ore: '铁镐', wood: '斧头' }
export type Tool = keyof typeof tools
export const order = Object.keys(tools) as Tool[]
export const favorites: Item[] = ['fiber', 'wood', 'ore', 'fish']
export const crops = {
  wood: { hits: 3, rest: 3, yield: 4 },
  ore: { hits: 2, rest: 2, yield: 3 },
  fiber: { hits: 1, rest: 1, yield: 2 },
}
export const recipes = {
  wood: { wood: 4, ore: 6, fiber: 2 },
  ore: { wood: 6, ore: 5, fiber: 2 },
  fiber: { wood: 4, ore: 3, fiber: 6 },
  ring: { wood: 4, ore: 6, fiber: 4 },
  meal: { fish: 1 },
  satchel: { fiber: 10, wood: 5 },
}
export type Recipe = keyof typeof recipes
export const createLife = () => ({
  day: 1,
  energy: 30,
  max: 30,
  items: { wood: 0, ore: 0, fiber: 0, fish: 0 },
  upgraded: { wood: false, ore: false, fiber: false },
  cuts: {} as Record<string, { hits: number; ready: number }>,
  friends: Array.from({ length: 4 }, () => ({
    hearts: 0,
    talk: 0,
    gift: 0,
    request: false,
    dates: 0,
    dateDay: 0,
  })),
  ring: false,
  partner: 0,
  engaged: 0,
  wedding: 0,
  accompany: true,
  delivery: 0,
})
export type Life = ReturnType<typeof createLife>
export function cost(recipe: Recipe) {
  const need: Partial<Record<Item, number>> = recipes[recipe]
  return inventory.filter((i) => need[i]).map((i) => ({ i, n: need[i]! }))
}
export function canCraft(l: Life, r: Recipe) {
  if (
    r === 'ring'
      ? l.ring || l.engaged || l.wedding
      : r === 'meal'
        ? l.energy >= l.max
        : r === 'satchel'
          ? l.max > 30
          : l.upgraded[r]
  )
    return false
  return cost(r).every(({ i, n }) => l.items[i] >= n)
}
export function craft(l: Life, r: Recipe) {
  if (!canCraft(l, r)) return
  for (const { i, n } of cost(r)) l.items[i] -= n
  if (r === 'ring') l.ring = true
  else if (r === 'meal') l.energy = Math.min(l.max, l.energy + 12)
  else if (r === 'satchel') {
    l.max += 10
    l.energy += 10
  } else l.upgraded[r] = true
}
export function request(l: Life) {
  const i = inventory[(l.day - 1) % 3]
  return { i, n: i === 'fiber' ? 6 : 4 }
}
export function deliver(l: Life) {
  const { i, n } = request(l)
  if (l.delivery === l.day || l.items[i] < n) return 0
  l.items[i] -= n
  l.delivery = l.day
  return 15
}
export function rest(l: Life) {
  l.day++
  l.energy = l.max
  for (const [k, v] of Object.entries(l.cuts)) if (v.ready <= l.day) delete l.cuts[k]
  if (l.wedding) l.items[favorites[l.partner - 1]]++
}
export type NodePoint = { x: number; y: number; kind: Tool; id: string }
export const ready = (l: Life, n: NodePoint) => !(l.cuts[n.id]?.ready > l.day)
export function hit(l: Life, node: NodePoint, nodes: NodePoint[]) {
  const k = node.kind
  if (!ready(l, node) || l.energy <= 0) return 0
  l.energy--
  const c = (l.cuts[node.id] ??= { hits: 0, ready: 0 })
  const rule = crops[k]
  c.hits += l.upgraded[k] ? 2 : 1
  if (c.hits < rule.hits) return 0
  const targets =
    k === 'fiber'
      ? nodes.filter(
          (p) =>
            p.kind === k &&
            ready(l, p) &&
            Math.hypot(p.x - node.x, p.y - node.y) <= (l.upgraded[k] ? 64 : 32),
        )
      : [node]
  for (const t of targets) l.cuts[t.id] = { hits: 0, ready: l.day + rule.rest }
  const amount = rule.yield * targets.length + (l.wedding && l.accompany ? 1 : 0)
  l.items[k] += amount
  return amount
}
export type Action = 'chat' | 'help' | 'confess' | 'date' | 'propose' | 'marry' | 'split' | Item
export function bond(l: Life, id: number, a: Action) {
  const f = l.friends[id - 1],
    fav = favorites[id - 1]
  if (!f) return false
  const gain = (n: number) => (f.hearts = Math.min(12, f.hearts + n))
  if (a === 'chat' && f.talk !== l.day) {
    f.talk = l.day
    gain(1)
  } else if (a === 'help' && !f.request && l.items[fav] >= 2) {
    l.items[fav] -= 2
    f.request = true
    gain(3)
  } else if (inventory.includes(a as Item) && f.gift !== l.day && l.items[a as Item] > 0) {
    f.gift = l.day
    l.items[a as Item]--
    gain(fav === a ? 3 : 1)
  } else if (a === 'confess' && !l.partner && f.hearts >= 6) {
    l.partner = id
  } else if (l.partner !== id) return false
  else if (a === 'date' && f.dateDay !== l.day && !l.engaged) {
    f.dateDay = l.day
    f.dates++
    gain(2)
  } else if (
    a === 'propose' &&
    f.dates >= 2 &&
    f.hearts >= 10 &&
    l.ring &&
    !l.wedding &&
    !l.engaged
  ) {
    l.ring = false
    l.engaged = l.day
  } else if (a === 'marry' && l.engaged && l.day > l.engaged && !l.wedding) {
    l.wedding = l.day
    l.engaged = 0
    l.accompany = true
  } else if (a === 'split') {
    if (l.engaged) l.ring = true
    l.partner = l.engaged = l.wedding = f.dates = 0
    f.hearts = Math.min(4, f.hearts)
  } else return false
  return true
}
