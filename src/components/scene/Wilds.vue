<script setup lang="ts">
import { swing, chips } from '../../scene/harvest'
import { hit, ready, type NodePoint } from '../../game/life'
import { say } from '../../i18n/life'
import { tr } from '../../i18n'
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { BookOpen, Fish, Map, Pickaxe, X } from 'lucide-vue-next'
import { town, record } from '../../composables/town'
import { useFishing } from '../../composables/useFishing'
import { distance, drawPerson } from '../../scene/village'
import { Walker, world, landmarks, species, type Landmark, type Region } from '../../scene/wilds'
import MapZoom from './MapZoom.vue'
import LifePanel from './LifePanel.vue'
import { useMapCamera } from '../../composables/useMapCamera'
import FishIcon from './FishIcon.vue'
import { current } from '../../composables/themes'
import { drawHero } from '../../scene/characters'

const props = defineProps<{ blocked: boolean }>()
const emit = defineEmits<{ back: []; tasks: []; grove: [] }>()
const walker = new Walker()
const canvas = ref<HTMLCanvasElement>()
const region = ref<Region>('lake')
const lake = computed(() => region.value === 'lake')
const background = computed(() => current.value[region.value])
const places = computed(() => landmarks[region.value])
const title = computed(() => (lake.value ? (town.moonlight ? '月影湖' : '松风湖') : '星岩谷'))
const bag = ref(false)
const vein = ref<Landmark>()
const rock = (p: Landmark): NodePoint => ({ x: p.x + 17, y: p.y, kind: 'ore', id: 'ridge-' + p.id })
let swingTime = 0
const mined = ref(0)
const cam = useMapCamera(canvas, world.w, world.h, () => props.blocked || busy.value)
const { view, zoom, overview } = cam
const closeTo = ref<Landmark>()
const visiting = ref<Landmark>()
const book = ref(false)
const notice = ref('')
const {
  phase,
  dock,
  center,
  width,
  inZone,
  marker,
  result,
  caught,
  cast,
  tick,
  reel,
  stopFishing,
} = useFishing()
const fishing = computed(() => phase.value !== 'idle')
const busy = computed(
  () => !!vein.value || bag.value || fishing.value || book.value || !!visiting.value,
)
const finds = [...landmarks.lake, ...landmarks.ridge].filter((p) => p.action === 'find')
const ores = computed(() => town.discoveries.filter((id) => id.startsWith('ore')).length)
const fishCount = computed(() => species.filter((f) => town.catches[f.id]).length)
const both = computed(() =>
  ['north', 'south'].every((id) => species.some((f) => f.dock === id && town.catches[f.id])),
)
const known = (p: Landmark) => town.discoveries.includes(p.id)
let frame = 0,
  last = 0,
  time = 0

function follow() {
  cam.follow(walker.player)
}
function toggleMap() {
  if (busy.value) return
  walker.stop()
  cam.change(overview.value ? 2 : 1)
  follow()
}
function openBag() {
  walker.stop()
  bag.value = true
}
function change(next: Region) {
  walker.stop()
  region.value = walker.region = next
  walker.player = next === 'ridge' ? { x: 156, y: 500 } : { x: 200, y: 472 }
  cam.change(2)
  closeTo.value = undefined
  follow()
}
function leave() {
  if (lake.value) emit('back')
  else change('lake')
}
function close() {
  walker.stop()
  vein.value = undefined
  mined.value = 0
  bag.value = false
  stopFishing()
  visiting.value = undefined
  book.value = false
  notice.value = ''
}
function interact(p: Landmark) {
  walker.stop()
  if (p.action === 'grove') return emit('grove')
  if (p.action === 'back') return emit('back')
  if (p.action === 'ridge' || p.action === 'lake') return change(p.action)
  if (p.action === 'fish') {
    walker.player = { x: p.x, y: p.y }
    walker.dir = 1
    follow()
    cast(p)
    return
  }
  if (p.id.startsWith('ore') && ready(town.life, rock(p))) {
    if (!town.life.energy) {
      openBag()
      return
    }
    walker.dir = 1
    swingTime = 0
    vein.value = p
    return
  }
  if (p.action === 'find' && !known(p)) {
    town.discoveries.push(p.id)
    town.coins += 3
    notice.value = '首次发现 · +3 金币'
    record('采集了' + p.name + '，获得 3 金币')
  }
  visiting.value = p
}
function claim() {
  if (!both.value || town.anglerBadge) return
  town.anglerBadge = true
  town.coins += 20
  notice.value = '获得「双桥钓手」称号和 20 金币'
  record(notice.value)
}
function forge() {
  if (ores.value < 4 || town.crystalRod) return
  town.crystalRod = true
  notice.value = '晶石鱼竿已装备，收竿的绿色区域变宽了！'
  record(notice.value)
}
function go(p: Landmark) {
  if (props.blocked || busy.value) return
  if (overview.value) cam.change(2)
  follow()
  if (distance(p, walker.player) < 21) interact(p)
  else walker.travel(p, p)
}
function click(e: MouseEvent) {
  if (props.blocked || busy.value) return
  const target = cam.point(e)
  if (target.x < 0 || target.x > world.w || target.y < 0 || target.y > world.h) return
  const spot = places.value.find(
    (p) =>
      distance(target, p) < 24 ||
      (Math.abs(target.x - p.x) < 32 && target.y >= p.y - 52 && target.y <= p.y),
  )
  if (spot) return go(spot)
  if (overview.value) cam.change(2)
  follow()
  walker.travel(target)
}
function journal() {
  walker.stop()
  book.value = true
}
function key(e: KeyboardEvent) {
  if (props.blocked || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'Escape') {
    e.stopImmediatePropagation()
    if (busy.value) close()
    else leave()
    return
  }
  if (e.code === 'KeyE' || e.code === 'Space') {
    e.preventDefault()
    if (e.repeat) return
    if (fishing.value) reel()
    else if (busy.value) close()
    else if (closeTo.value) go(closeTo.value)
    return
  }
  if (e.code === 'KeyI' && !e.repeat && (bag.value || !busy.value)) {
    if (bag.value) close()
    else openBag()
    return
  }
  if (e.code === 'KeyB' && !e.repeat && (book.value || !busy.value)) {
    if (book.value) close()
    else journal()
    return
  }
  if (busy.value) return
  if (e.code === 'KeyM' && !e.repeat) toggleMap()
  if (e.code === 'KeyT' && !e.repeat) emit('tasks')
  if (
    [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ShiftLeft',
      'ShiftRight',
    ].includes(e.code)
  ) {
    e.preventDefault()
    if (overview.value) toggleMap()
    if (walker.path.length) walker.stop()
    walker.keys.add(e.code)
  }
}
const up = (e: KeyboardEvent) => walker.keys.delete(e.code)
const clear = () => walker.keys.clear()
watch(
  () => props.blocked,
  () => walker.stop(),
)

function draw(c: CanvasRenderingContext2D) {
  cam.begin(c)
  const p = walker.player
  const night = town.moonlight
  const dot = (x: number, y: number, color: string, w = 1, h = 1) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  if (lake.value) {
    for (let i = 0; i < 85; i++) {
      const x = 713 + ((i * 83 + time * 9) % 290),
        y = 127 + ((i * 39) % 346)
      if ((y < 215 && x < 872) || (y > 348 && y < 430 && x < 913)) continue
      dot(x, y, '#c3f5ff85', 3 + Math.round(Math.sin(i + time * 2) * 2))
      if (i % 4 === 0) dot(x - 1, y + 1, '#f5ffff8a', 2)
    }
    drawPerson(c, { x: 171, y: 161 }, '#c76c35', '#dad3c0', 0, 0, 3)
  } else {
    for (let i = 0; i < 8; i++) {
      const t = (i * 0.17 + time * 0.9) % 1
      dot(
        852 + Math.sin(i + t * 6) * 5,
        470 - t * 22,
        t < 0.45 ? '#ff963b' : '#ffdc65',
        2,
        t < 0.55 ? 6 : 2,
      )
    }
  }
  for (let i = 0; i < 80; i++) {
    const x = (i * 239 + time * 7) % 1024,
      y = (i * 107 + time * 4) % 576
    if (Math.sin(i + time * 2) > 0.1) dot(x, y, night ? '#fff398' : '#ffe68baf', 2, 1)
  }
  for (let i = 1; i < walker.path.length; i += 3) {
    const a = walker.path[i]
    dot(a.x - 2, a.y - 2, '#4c2e4580', 5, 5)
    dot(a.x - 1, a.y - 1, '#fff4b2', 3, 3)
  }
  if (night) {
    const light = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34)
    light.addColorStop(0, '#ffe47c77')
    light.addColorStop(1, '#ffe47c00')
    c.fillStyle = light
    c.fillRect(p.x - 34, p.y - 34, 68, 68)
  }
  drawHero(c, p, walker.step, walker.dir, current.value)
  if (vein.value) {
    swing(c, p, 'ore', 1, swingTime / 0.44)
    if (swingTime > 0.27) chips(c, rock(vein.value), swingTime - 0.27)
  }
  if (fishing.value && phase.value !== 'result') {
    const bite = phase.value === 'bite'
    const hook = p.y + 43 + Math.round(Math.sin(time * (bite ? 13 : 3)) * (bite ? 4 : 1))
    const bob = p.x + 83
    c.beginPath()
    c.moveTo(p.x + 5, p.y - 9)
    c.lineTo(p.x + 33, p.y - 34)
    c.strokeStyle = town.crystalRod ? '#8affff' : '#733821'
    c.lineWidth = 2
    c.stroke()
    c.beginPath()
    c.moveTo(p.x + 33, p.y - 34)
    c.quadraticCurveTo(p.x + 61, p.y - 30, bob, hook)
    c.strokeStyle = '#fffcdd'
    c.lineWidth = 0.8
    c.stroke()
    dot(bob - 6, hook + 3, '#d0ffff', 13)
    dot(bob - 2, hook - 4, '#fff9e5', 5, 7)
    dot(bob - 2, hook - 4, '#e24f44', 5, 4)
    if (bite) {
      dot(bob - 1, hook - 21, '#ffe056', 4, 9)
      dot(bob - 1, hook - 10, '#ffe056', 4, 3)
    }
  } else for (let i = 0; i < 4; i++) dot(p.x - 4 + i, p.y - 33 + i, '#fff29f', 9 - i * 2)
}
watch(current, () => {
  // A settings overlay pauses fishing and movement, but changing outfits still repaints the player.
  if (props.blocked && canvas.value) draw(canvas.value.getContext('2d')!)
})
function loop(ms: number) {
  frame = requestAnimationFrame(loop)
  if (ms - last < 30) return
  const delta = (ms - last) / 1000
  const dt = Math.min(delta, 0.12)
  last = ms
  if (props.blocked || document.hidden) return
  time += dt
  if (!busy.value) {
    const moving = walker.path.length || walker.keys.size
    const arrived = walker.move(walker.path.length ? Math.min(delta, 0.75) : dt)
    if (arrived) interact(arrived)
    if (
      lake.value &&
      walker.player.x < 20 &&
      (walker.keys.has('KeyA') || walker.keys.has('ArrowLeft'))
    )
      return emit('back')
    closeTo.value = places.value.find((p) => distance(p, walker.player) < 29)
    if (moving) follow()
  }
  if (vein.value) {
    const ore = vein.value
    const t = swingTime
    swingTime += dt
    if (t < 0.27 && swingTime >= 0.27) {
      const n = rock(ore)
      mined.value = hit(town.life, n, [n])
    }
    if (swingTime >= 0.44) {
      swingTime = 0
      if (mined.value || !town.life.energy) {
        vein.value = undefined
        interact(ore)
      }
    }
  }
  tick(dt)
  draw(canvas.value!.getContext('2d')!)
}
onMounted(() => {
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clear)
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', key)
  window.removeEventListener('keyup', up)
  window.removeEventListener('blur', clear)
})
</script>
<template>
  <section class="wilds" :class="{ night: town.moonlight, overview }" :aria-label="tr(title)">
    <LifePanel v-if="bag" @close="close" />
    <div class="terrain" :style="view">
      <img :src="background" alt="" draggable="false" />
    </div>
    <canvas
      width="1536"
      height="864"
      ref="canvas"
      @click="click"
      :aria-label="tr('点击地面行走或前往地标')"
    ></canvas>
    <div class="pins" v-if="!busy" :style="view">
      <button
        v-for="p in places"
        :key="p.id"
        class="landmark"
        :aria-label="tr(p.name)"
        :class="{
          done: known(p),
          fisher: p.action === 'angler',
          nearby: closeTo?.id === p.id,
          special: p.action === 'fish' || p.action === 'upgrade',
          find: p.action === 'find',
        }"
        :style="{ left: (p.x / world.w) * 100 + '%', top: (p.y / world.h) * 100 + '%' }"
        @click="go(p)"
        :title="tr(p.name)"
      >
        <Fish v-if="p.action === 'fish'" /><Pickaxe v-else-if="p.action === 'upgrade'" />
        <span v-if="p.action === 'find'">{{ known(p) ? '✓' : '✦' }}</span>
        <span class="placeName">{{ tr(p.name) }}</span>
      </button>
    </div>
    <template v-if="!busy">
      <MapZoom :zoom="zoom" @change="cam.change" />
      <button class="packTrigger gameBar" @click="openBag">{{ tr('背包') }} <kbd>I</kbd></button>
      <div class="trail">
        <button @click="leave">← {{ tr(lake ? '溪桥街' : '回湖畔') }}</button>
        <strong>{{ tr(title) }}</strong>
      </div>
      <div class="gear">
        <button v-if="lake" @click="go(places.find((p) => p.id === 'north')!)">
          <Fish />{{ tr('去钓鱼') }}
        </button>
        <button @click="toggleMap"><Map />{{ tr(overview ? '跟随' : '地图') }} <kbd>M</kbd></button>
        <button @click="journal"><BookOpen />{{ tr('图鉴') }} <kbd>B</kbd></button>
      </div>
      <div class="fieldHint">
        <template v-if="overview">{{ tr('点击地标自动前往，或用 WASD 自由探索') }}</template>
        <button v-else-if="closeTo" @click="go(closeTo)">
          <kbd>E</kbd>{{ tr(closeTo.action === 'fish' ? '抛竿 · ' : '') }}{{ tr(closeTo.name) }}
        </button>
        <span v-else
          ><kbd>WASD</kbd> {{ tr('移动') }}　<kbd>Shift</kbd>
          {{ tr('跑步 · 点击地标自动前往') }}</span
        >
      </div>
    </template>
    <div v-if="vein" class="fieldHint">
      {{ tr('铁镐') }} · {{ tr(vein.name) }}　⚡ {{ town.life.energy }} / {{ town.life.max }}
    </div>
    <section v-if="fishing" class="reel parchment" role="dialog" :aria-label="tr('湖畔钓鱼')">
      <button class="dismiss" @click="close" :aria-label="tr('结束钓鱼')"><X /></button>
      <small>{{ tr(dock?.name) }}　/　{{ tr(town.crystalRod ? '晶石鱼竿' : '竹鱼竿') }}</small>
      <div v-if="phase === 'result'" class="catchLine" role="status">
        <FishIcon v-if="caught" :color="caught.color" />{{ tr(result) }}
      </div>
      <p v-else-if="phase === 'waiting'" role="status">{{ tr('已经抛竿，等浮漂动起来…') }}</p>
      <template v-else>
        <p role="status">{{ tr('咬钩了！指针进入绿色区域时收竿') }}</p>
        <div class="gauge" :data-ready="inZone">
          <i :style="{ left: center - width / 2 + '%', width: width + '%' }"></i>
          <b :style="{ left: marker + '%' }"></b>
        </div>
      </template>
      <div class="actions">
        <button @click="close">{{ tr('离开') }}</button>
        <button class="confirm" @click="reel" :disabled="phase === 'waiting'">
          <kbd>E</kbd>{{ tr(phase === 'result' ? '再钓一竿' : '收竿') }}
        </button>
      </div>
    </section>
    <div v-if="visiting || book" class="veil" @click.self="close">
      <section v-if="visiting" class="parchment" role="dialog" :aria-label="tr(visiting.name)">
        <button class="dismiss" @click="close" :aria-label="tr('关闭')"><X /></button>
        <small
          >{{ tr(title) }}　/　{{ tr(visiting.action === 'find' ? '野外发现' : '旅途见闻') }}</small
        >
        <h2>{{ tr(visiting.name) }}</h2>
        <p v-if="visiting.action === 'find'">{{ tr(visiting.hint) }}</p>
        <p v-if="visiting.id.startsWith('ore')">
          <b v-if="mined">+{{ mined }} {{ tr('铁矿') }} · </b>
          <span v-else
            >{{
              say('矿脉恢复还需 ', 'Days to regrow ') +
              (town.life.cuts[rock(visiting).id]?.ready - town.life.day)
            }}
            ·
          </span>
          {{ tr('矿石') }} {{ ores }} {{ tr('/ 4 · 集齐四种矿石，去山上的工坊打造晶石鱼竿。') }}
        </p>
        <template v-if="visiting.action === 'angler'">
          <p>
            {{
              tr('“北桥水急，鳟鱼喜欢往那儿跑。南桥底下有个深潭，有人说见过一条尾巴像月牙的鳗鱼。”')
            }}
          </p>
          <p>
            {{
              tr(
                town.anglerBadge
                  ? '双桥钓手，今天又有新收获吗？'
                  : '在南、北栈桥各钓到一条鱼，回来领双桥钓手的奖励。',
              )
            }}
          </p>
        </template>
        <template v-if="visiting.action === 'upgrade'">
          <p>
            {{
              tr(
                town.crystalRod
                  ? '晶石鱼竿已装备。下山到湖边试试吧！'
                  : '把四种矿石磨成鱼竿上的导环，就能延长收竿的时机。',
              )
            }}
          </p>
          <p>{{ tr('矿石') }} {{ ores }} {{ tr('/ 4 · 上下两层各有两处矿脉。') }}</p>
        </template>
        <template v-if="visiting.action === 'camp'">
          <p>{{ tr('帐篷外挂着一张手绘地图。两条木梯通往山顶，矿洞旁的工坊还亮着灯。') }}</p>
          <p>{{ tr('沿原路回到石门就能返回湖边。也可以直接从这里回镇。') }}</p>
        </template>
        <p v-if="notice" class="bonus">{{ tr(notice) }}</p>
        <div class="actions">
          <button @click="close">{{ tr('继续探索') }}</button>
          <button
            v-if="visiting.action === 'angler' && !town.anglerBadge"
            class="confirm"
            :disabled="!both"
            @click="claim"
          >
            {{ tr('领取奖励') }}
          </button>
          <button
            v-if="visiting.action === 'upgrade' && !town.crystalRod"
            class="confirm"
            :disabled="ores < 4"
            @click="forge"
          >
            {{ tr('打造鱼竿') }}
          </button>
          <button v-if="visiting.action === 'camp'" class="confirm" @click="emit('back')">
            {{ tr('回街上') }}
          </button>
        </div>
      </section>
      <section v-else class="parchment journal" role="dialog" :aria-label="tr('探索图鉴')">
        <button class="dismiss" @click="close" :aria-label="tr('收起图鉴')"><X /></button>
        <small
          >{{ tr('探索图鉴 /') }}　{{ tr(town.anglerBadge ? '双桥钓手' : '湖畔见习生') }}　·　{{
            tr(town.crystalRod ? '晶石鱼竿' : '竹鱼竿')
          }}</small
        >
        <h2>{{ tr('湖中鱼类') }}　{{ fishCount }} / 6</h2>
        <div class="collection">
          <div v-for="f in species" :key="f.id" class="entry">
            <FishIcon :color="f.color" :locked="!town.catches[f.id]" />
            <div>
              <strong>{{ tr(town.catches[f.id] ? f.name : '未发现') }}</strong>
              <small
                >{{ tr(f.dock === 'north' ? '北桥' : '南桥') }} ·
                {{
                  tr(
                    town.catches[f.id]
                      ? town.catches[f.id].count + ' 尾 · 最长 ' + town.catches[f.id].best + ' cm'
                      : '等你来钓',
                  )
                }}</small
              >
            </div>
          </div>
        </div>
        <h3>{{ tr('野外发现') }}　{{ town.discoveries.length }} / 6</h3>
        <div class="finds">
          <span v-for="p in finds" :class="{ known: known(p) }" :key="p.id"
            >{{ known(p) ? '✓ ' : '◇ ' }}{{ tr(p.name) }}</span
          >
        </div>
        <p v-if="!town.anglerBadge">{{ tr('在两座栈桥都钓到鱼后，去找湖畔的渔夫阿屿。') }}</p>
        <p v-if="!town.crystalRod">
          {{ tr('从湖畔西南的石门前往星岩谷，集齐四种矿石可升级鱼竿。') }}
        </p>
      </section>
    </div>
  </section>
</template>
