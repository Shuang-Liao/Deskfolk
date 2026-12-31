<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { Backpack, Hand, Map, Heart } from 'lucide-vue-next'
import { town } from '../../composables/town'
import { current } from '../../composables/themes'
import { useMapCamera } from '../../composables/useMapCamera'
import { tr } from '../../i18n'
import { say } from '../../i18n/life'
import { distance, drawPerson, locals, type Point } from '../../scene/village'
import { Walker } from '../../scene/wilds'
import { drawHero } from '../../scene/characters'
import { paintResource, icon, swing, chips } from '../../scene/harvest'
import { field, terrain, inCabin, nodes, nodeAt, exits, furniture } from '../../game/grove'
import { bond, hit, items, order, ready, tools, type Tool, type NodePoint } from '../../game/life'
import MapZoom from './MapZoom.vue'
import LifePanel from './LifePanel.vue'
import Relationship from './Relationship.vue'

const props = defineProps<{ blocked: boolean }>()
const emit = defineEmits<{ back: []; lake: [] }>()
const l = town.life
const spouse = computed(() => locals[l.partner - 1])
const canvas = ref<HTMLCanvasElement>(),
  room = ref(false)
const modal = ref<'' | 'bag' | 'wedding' | 'talk'>('')
const pending = ref<NodePoint>(),
  hover = ref<NodePoint>(),
  near = ref<NodePoint>(),
  spot = ref(-1)
const marks = computed(() => (room.value ? furniture : exits))
const bagPage = ref(0),
  tool = ref<Tool>(),
  icons = order.map(icon)
const paused = () => props.blocked || !!modal.value
const cam = useMapCamera(canvas, field.w, field.h, paused)
const { zoom, overview, view } = cam
const walker = new Walker()
walker.player = { x: 292, y: 412 }
const p = walker.player
walker.walkable = terrain(l)
const history: Point[] = []
let goal = -1,
  last = 0,
  frame = 0,
  elapsed = 0,
  stroke = 0,
  burst: NodePoint | undefined,
  impact = 0,
  confetti = 0,
  end = 0
const toast = ref('')
const hint = computed(() => {
  const n = pending.value || hover.value || near.value
  if (toast.value) return toast.value
  if (spot.value >= 0 && !pending.value && !hover.value)
    return 'E · ' + tr(marks.value[spot.value].name)
  if (room.value)
    return say('点击家具使用 · 从门垫出门', 'Click furniture to use · Leave via the mat')
  if (!l.energy) return say('体力耗尽 · I 打开背包休息', 'Out of energy · Press I to rest')
  if (n)
    return (
      tr(tools[n.kind]) +
      ' · ' +
      tr(items[n.kind]) +
      (pending.value ? ' …' : say(' · 点击采集', ' · Click to gather'))
    )
  return say(
    '点击树木、矿石或草丛 · E 采集身边资源',
    'Click a tree, ore or grass · E to gather nearby',
  )
})
function notify(message: string) {
  toast.value = message
  end = elapsed + 1.9
}
function stop() {
  walker.stop()
  pending.value = undefined
  goal = -1
  stroke = 0
}
function bag(page = 0) {
  stop()
  bagPage.value = page
  modal.value = 'bag'
}
function focus() {
  if (overview.value) cam.change(room.value ? 1 : 2.55)
  cam.follow(p)
}
function toggle() {
  cam.change(overview.value ? (room.value ? 1.6 : 2.55) : 1)
  cam.follow(p)
}
function switchRoom(inside: boolean) {
  stop()
  room.value = inside
  hover.value = near.value = undefined
  spot.value = -1
  toast.value = ''
  history.length = 0
  burst = undefined
  walker.walkable = inside ? inCabin : terrain(l)
  Object.assign(p, inside ? { x: 768, y: 690 } : { x: 156, y: 242 })
  walker.dir = inside ? 2 : 0
  cam.change(inside ? 1 : 2.55)
  cam.follow(p)
}
function leave() {
  if (room.value) switchRoom(false)
  else emit('back')
}
function use(i: number) {
  stop()
  if (room.value) {
    if (i === 2) return leave()
    if (i === 3 && l.wedding) {
      modal.value = 'talk'
      return
    }
    return bag(i === 0 ? 1 : 2)
  }
  if (i === 0) return switchRoom(true)
  if (i === 2) return emit('lake')
  if (i === 3) return leave()
  if (l.engaged && l.day > l.engaged) {
    Object.assign(p, { x: 773, y: 143 })
    walker.dir = 0
    cam.change(3.4)
    cam.follow(p)
    modal.value = 'wedding'
    return
  }
  if (l.wedding) {
    notify(say('纪念日 · 第 ' + l.wedding + ' 天', 'Anniversary · Day ' + l.wedding))
    confetti = elapsed + 3
  } else
    notify(
      l.engaged
        ? say('明天在这里举行婚礼', 'Meet here tomorrow')
        : say('订婚后，次日来这里举行婚礼', 'Return the day after proposing to get married'),
    )
}
function marry() {
  if (bond(l, l.partner, 'marry')) {
    confetti = elapsed + 5
    modal.value = ''
    history.length = 0
    notify(
      say('新婚快乐！同行采集额外获得一份材料。', 'Just married! Gather one extra item together.'),
    )
  }
}
function go(i: number) {
  if (paused()) return
  stop()
  toast.value = ''
  hover.value = undefined
  const target = marks.value[i]
  if (distance(p, target) < (room.value ? 86 : 32)) return use(i)
  walker.travel(target)
  goal = i
  focus()
}
function equip(k?: Tool) {
  stop()
  tool.value = k
  toast.value = ''
}
function gather(n: NodePoint) {
  if (!ready(l, n)) return
  stop()
  if (!l.energy) return notify(say('先在背包休息或吃烤鱼', 'Rest or eat fish in your pack'))
  if (tool.value && tool.value !== n.kind)
    return notify(say('请换用', 'Switch to') + ' ' + tr(tools[n.kind]))
  pending.value = n
  toast.value = ''
  const side = p.x < n.x ? -1 : 1
  if (distance(n, p) > 26 || distance(n, p) < 10) walker.travel({ x: n.x + side * 20, y: n.y + 6 })
  focus()
}
function work(dt: number) {
  const n = pending.value
  if (!n || walker.path.length) return
  if (distance(p, n) > 32 || !ready(l, n) || !l.energy) return stop()
  walker.dir = p.x < n.x ? 1 : -1
  const prev = stroke
  stroke += dt
  if (prev < 0.27 && stroke >= 0.27) {
    const amount = hit(l, n, nodes)
    impact = elapsed
    burst = n
    if (amount) {
      notify('+' + amount + ' ' + tr(items[n.kind]))
      hover.value = near.value = undefined
      walker.walkable = terrain(l)
    }
  }
  if (stroke >= 0.44) {
    stroke = 0
    if (!l.energy || !ready(l, n)) stop()
  }
}
function click(e: MouseEvent) {
  if (paused()) return
  const target = cam.point(e)
  if (target.x < 0 || target.y < 0 || target.x > field.w || target.y > field.h) return
  const i = marks.value.findIndex(
    (m) =>
      Math.abs(m.x - target.x) < (room.value ? 150 : 42) &&
      target.y > m.y - (room.value ? 190 : 98) &&
      target.y < m.y + 24,
  )
  if (i >= 0) return go(i)
  const n = !room.value && nodeAt(target, l)
  if (n) return gather(n)
  stop()
  walker.travel(target)
  focus()
}
function pointer(e: MouseEvent) {
  hover.value = !room.value && !paused() && !e.buttons ? nodeAt(cam.point(e), l) : undefined
}
function key(e: KeyboardEvent) {
  if (props.blocked || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'Escape') {
    e.stopImmediatePropagation()
    if (modal.value) modal.value = ''
    else if (pending.value || walker.path.length) stop()
    else leave()
    return
  }
  if (e.code === 'KeyI' && !e.repeat && (!modal.value || modal.value === 'bag')) {
    if (modal.value) modal.value = ''
    else bag()
    return
  }
  if (modal.value) return
  if (['Space', 'KeyE'].includes(e.code)) {
    e.preventDefault()
    if (e.repeat || pending.value) return
    if (spot.value >= 0) return go(spot.value)
    if (near.value) gather(near.value)
    return
  }
  if (e.code === 'KeyM' && !e.repeat) toggle()
  if (/^Digit[0-3]$/.test(e.code)) equip(order[Number(e.code.slice(5)) - 1])
  if (/^(Key[WASD]|Arrow(Up|Down|Right|Left)|Shift(Left|Right))$/.test(e.code)) {
    e.preventDefault()
    if (walker.path.length || pending.value || goal >= 0) stop()
    walker.keys.add(e.code)
  }
}
const up = (e: KeyboardEvent) => walker.keys.delete(e.code)
const blur = () => walker.keys.clear()
watch(
  () => props.blocked,
  () => {
    stop()
    modal.value = ''
  },
)
watch(
  () => l.partner,
  (v) => {
    if (!v && modal.value === 'talk') modal.value = ''
  },
)
watch(
  () => l.day,
  () => {
    if (room.value) return
    walker.walkable = terrain(l)
    if (!walker.walkable(p.x, p.y)) {
      for (let r = 4; r < 48; r += 4)
        if (walker.walkable(p.x, p.y + r)) {
          p.y += r
          break
        }
    }
    history.length = 0
    cam.follow(p)
  },
)
function draw() {
  const c = canvas.value!.getContext('2d')!
  cam.begin(c)
  const inside = room.value
  const s = inside ? 4 : 1
  const partner = spouse.value
  const ceremony = modal.value === 'wedding' || confetti > elapsed
  for (let i = 1; i < walker.path.length; i += inside ? 9 : 4) {
    const a = walker.path[i]
    c.fillStyle = '#fff8bfcc'
    c.fillRect(a.x - s, a.y - s, 3 * s, 3 * s)
  }
  if (partner && (ceremony || (l.wedding && (l.accompany || inside)))) {
    const at = inside
      ? { x: 754, y: 396 }
      : ceremony
        ? { x: p.x + 27, y: p.y }
        : history[0] || { x: p.x + 24, y: p.y }
    c.save()
    c.translate(at.x, at.y)
    c.scale(s, s)
    drawPerson(
      c,
      { x: 0, y: 0 },
      partner.color,
      partner.hair,
      inside || ceremony ? 0 : walker.step,
      inside || ceremony ? 0 : walker.dir,
      partner.house,
    )
    c.restore()
  }
  function hero() {
    drawHero(c, p, walker.step, walker.dir, current.value, 0.78 * s)
    if (pending.value && stroke) swing(c, p, pending.value.kind, walker.dir, stroke / 0.44)
  }
  let drawn = false
  if (!inside) {
    const mark = pending.value || hover.value || near.value
    const { left, top, right, bottom } = cam.bounds.value
    for (const n of nodes) {
      // Cull by the largest tree footprint, leaving room for the canopy and chips.
      if (n.x < left - 52 || n.x > right + 52 || n.y < top - 14 || n.y > bottom + 108) continue
      if (!drawn && n.y > p.y) {
        hero()
        drawn = true
      }
      paintResource(
        c,
        n,
        l,
        n.id === mark?.id,
        n.id === burst?.id ? Math.max(0, 0.2 - elapsed + impact) : 0,
        p,
      )
    }
    if (burst && elapsed - impact < 0.38) chips(c, burst, elapsed - impact)
  }
  if (!drawn) hero()
  for (let j = 0; j < 65; j++) {
    const x = (j * 281 + elapsed * 9) % field.w,
      y = (j * 337 + elapsed * 5) % field.h
    if (Math.sin(j + elapsed * 2) > 0.2) {
      c.fillStyle = town.moonlight ? '#99ffff' : '#fff796ae'
      c.fillRect(x, y, s * 2, s)
    }
    if (confetti > elapsed) {
      c.fillStyle = ['#ffd557', '#fff0fa', '#ff7797', '#84ffdf'][j % 4]
      c.fillRect(580 + ((j * 73 + elapsed * 33) % 390), (j * 53 + elapsed * 76) % 242, 4, 3)
    }
  }
}
function loop(ms: number) {
  frame = requestAnimationFrame(loop)
  if (ms - last < 30) return
  const dt = Math.min(0.09, (ms - last) / 1000)
  last = ms
  if (!paused() && !document.hidden) {
    elapsed += dt
    if (end < elapsed) toast.value = ''
    const x = p.x,
      y = p.y
    walker.move(dt * (room.value ? 2.7 : 1))
    if (p.x !== x || p.y !== y) {
      if (!room.value && l.wedding && l.accompany) {
        history.push({ x, y })
        while (history.length > 1 && distance(history[0], p) > 27) history.shift()
        if (history.length > 24) history.shift()
      }
      cam.follow(p)
    }
    work(dt)
    if (goal >= 0 && !walker.path.length) {
      if (distance(p, marks.value[goal]) < (room.value ? 86 : 32)) use(goal)
      else goal = -1
    } else if (room.value && p.y >= 797 && Math.abs(p.x - 768) < 105 && p.y > y) leave()
    else if (!room.value && p.x < 39 && p.x < x && Math.abs(p.y - 414) < 38) emit('back')
    else if (!room.value && p.x >= 1496 && p.x > x && Math.abs(p.y - 424) < 36) emit('lake')
    spot.value = marks.value.findIndex((a) => distance(p, a) < (room.value ? 104 : 36))
    let best = 45,
      closest: NodePoint | undefined
    if (!room.value)
      for (const n of nodes) {
        const d = distance(n, p)
        if (d < best && ready(l, n) && (!tool.value || tool.value === n.kind)) {
          best = d
          closest = n
        }
      }
    near.value = closest
  }
  draw()
}
onMounted(() => {
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  frame = requestAnimationFrame((ms) => {
    cam.change(2.55)
    cam.follow(p)
    loop(ms)
  })
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', key)
  window.removeEventListener('keyup', up)
  window.removeEventListener('blur', blur)
})
</script>
<template>
  <section
    class="wilds grove"
    :class="{ night: town.moonlight, overview }"
    :aria-label="tr(room ? '林间小屋' : '杉风林场')"
  >
    <div class="terrain" :style="view">
      <img :src="room ? current.cabin : current.grove" alt="" draggable="false" />
    </div>
    <canvas
      ref="canvas"
      @click="click"
      @mousemove="pointer"
      @mouseleave="hover = undefined"
      :aria-label="tr('杉风林场')"
    />
    <template v-if="!modal">
      <div class="pins" :style="view">
        <button
          v-for="(a, i) in marks"
          class="landmark"
          :style="{ left: (a.x / field.w) * 100 + '%', top: (a.y / field.h) * 100 + '%' }"
          @click="go(i)"
        >
          <Heart v-if="!room && i === 1" />{{
            room && i === 3 && l.wedding ? tr(spouse.name) : tr(a.name)
          }}
        </button>
      </div>
      <div class="trail">
        <button @click="leave">← {{ tr(room ? '杉风林场' : '溪桥街') }}</button
        ><strong>{{ tr(room ? '林间小屋' : '杉风林场') }}</strong>
      </div>
      <div class="gear">
        <b>{{ say('第 ' + l.day + ' 天', 'Day ' + l.day) }}</b>
        <span class="energy" :class="{ low: l.energy < 5 }"
          ><i :style="{ width: (l.energy / l.max) * 100 + '%' }"></i
          ><b>⚡ {{ l.energy }} / {{ l.max }}</b></span
        >
        <button @click="toggle"><Map /> M</button>
        <button @click="bag()"><Backpack />{{ tr('背包') }} <kbd>I</kbd></button>
      </div>
      <MapZoom :zoom="zoom" @change="cam.change" />
      <div class="fieldHint" :class="{ aboveTools: !room }" role="status">{{ hint }}</div>
      <div class="toolbelt gameBar" v-if="!room">
        <button :aria-pressed="!tool" @click="equip()">
          <kbd>0</kbd><Hand />{{ say('自动', 'Auto') }}
        </button>
        <button
          v-for="(k, j) in order"
          :key="k"
          :aria-pressed="tool === k"
          :aria-label="tr(tools[k])"
          :title="tr(items[k]) + ' × ' + l.items[k]"
          @click="equip(k)"
        >
          <kbd>{{ j + 1 }}</kbd><img :src="icons[j]" alt="" /><span
            >{{ tr(tools[k]) }}{{ l.upgraded[k] ? ' ★' : ''
            }}<small>{{ tr(items[k]) }} {{ l.items[k] }}</small></span
          >
        </button>
      </div>
    </template>
    <LifePanel v-else-if="modal === 'bag'" :initial="bagPage" @close="modal = ''" />
    <div class="lifeShade" v-else-if="modal === 'talk'" @click.self="modal = ''">
      <section class="lifeCard" role="dialog">
        <div class="packHeader">
          <b>{{ tr(spouse.name) }}</b><button @click="modal = ''">×</button>
        </div>
        <Relationship :id="l.partner" />
      </section>
    </div>
    <div v-else class="vows lifeCard" role="dialog" :aria-label="tr('婚礼')">
      <h2>♥ {{ tr(spouse.name) }}</h2>
      <p>
        {{
          say(
            '从第一捆木柴，到每一个灯火亮起的夜晚，你愿意和我一起照顾这间小屋吗？',
            'From the first bundle of firewood to every lamplit evening, will you share this home with me?',
          )
        }}
      </p>
      <button class="primary" @click="marry">{{ say('我愿意', 'I do') }}</button>
      <button @click="modal = ''">{{ say('改天再来', 'Another day') }}</button>
    </div>
  </section>
</template>
