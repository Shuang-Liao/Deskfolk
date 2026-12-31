<script setup lang="ts">
import { tr } from '../../i18n'
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue'
import {
  buildings,
  locals,
  details,
  drawPerson,
  free,
  distance,
  route,
  type Point,
} from '../../scene/village'
import LifePanel from './LifePanel.vue'
import Relationship from './Relationship.vue'
import MapZoom from './MapZoom.vue'
import { useMapCamera } from '../../composables/useMapCamera'
import { say } from '../../i18n/life'
import Grove from './Grove.vue'
import Wilds from './Wilds.vue'
import { current } from '../../composables/themes'
import { drawHero } from '../../scene/characters'
import { town, events } from '../../composables/town'
import type { Panel, Workstation } from '../../types/studio'
import { places } from '../../constants/studio'
const props = defineProps<{ blocked: boolean; stations: Workstation[]; remaining: string }>()
const emit = defineEmits<{
  home: []
  show: [p: Panel]
  shop: []
  focus: [minutes: number]
  locate: [i: number]
}>()
const exploring = ref(false)
const groveStart = ref(false)
const bag = ref(false)
const room = ref(0)
const greeting = ref(false)
let patrolTime = 0
const keeper = ref({ x: 245, y: 172 })
const exit = { x: 256, y: 268 }
function depart(grove = false) {
  if (props.blocked || dialog.value >= 0 || room.value || bag.value) return
  groveStart.value = grove
  stop()
  near.value = -1
  exploring.value = true
}
function returnStreet() {
  dialog.value = -1
  bag.value = false
  if (room.value) return exitRoom()
  if (!exploring.value) return
  exploring.value = false
  Object.assign(player, { x: groveStart.value ? 46 : 454, y: 124 })
  dir = groveStart.value ? 1 : -1
  cam.change(1)
}
defineExpose({ returnStreet })
const canvas = ref<HTMLCanvasElement>()
const player = { x: 232, y: 126 }
const residents = locals.map((p) => ({ ...p }))
const doors = buildings.map((b) => ({ x: b.x, y: b.y + 8 }))
const near = ref(-1),
  dialog = ref(-1)
const cam = useMapCamera(canvas, 512, 288, () => props.blocked || dialog.value >= 0 || bag.value)
const { view, zoom } = cam
const occupant = computed(() => locals[room.value - 1])
const walkable = (x: number, y: number) =>
  room.value
    ? x >= 47 &&
      x <= 465 &&
      y >= 146 &&
      y <= 268 &&
      Math.hypot(x - keeper.value.x, y - keeper.value.y) > 15
    : free(x, y)
function exitRoom() {
  stop()
  Object.assign(player, doors[room.value])
  dir = 0
  room.value = 0
  near.value = -1
  cam.change(1)
}
function openBag() {
  stop()
  bag.value = true
}
const place = computed(() => buildings[dialog.value])
const host = computed(() => locals.find((n) => n.house === dialog.value))
const portrait = computed(() => {
  const person = host.value
  if (!person) return ''
  const face = document.createElement('canvas')
  face.width = face.height = 96
  const ctx = face.getContext('2d')!
  ctx.scale(5, 5)
  drawPerson(ctx, { x: 9.5, y: 27 }, person.color, person.hair, 0, 0, person.house)
  return face.toDataURL()
})
const desk = computed(() =>
  props.stations
    .slice(0, -places.length)
    .findIndex((s) => ['工作中', '模拟协作', '待复核'].includes(s.status)),
)
let path: Point[] = [],
  destination = -1,
  frame = 0,
  last = 0,
  step = 0,
  dir = 0,
  elapsed = 0
const keys = new Set<string>()
const input = ref('')
function add() {
  const text = input.value.trim()
  if (!text || town.notes.length >= 12) return
  town.notes.push({ text, done: false })
  input.value = ''
}
function stop() {
  keys.clear()
  path = []
  destination = -1
}
watch(
  () => props.blocked,
  () => {
    stop()
    dialog.value = -1
    bag.value = false
  },
)
function enter(id: number) {
  stop()
  if (room.value) {
    if (id === 0) return exitRoom()
    dialog.value = room.value
    dir = player.x > keeper.value.x ? -1 : 1
  } else if (id === 0) emit('home')
  else if (id >= 10) dialog.value = id - 10
  else {
    room.value = id
    greeting.value = false
    near.value = -1
    cam.change(1)
    Object.assign(player, { x: 256, y: 246 })
    dir = 2
    patrolTime = 0
    keeper.value = { x: 240, y: 170 }
  }
}
function navigate(target: Point, id = -1) {
  if (props.blocked || dialog.value >= 0 || bag.value) return
  stop()
  if (id >= 0 && distance(player, target) < 20) return enter(id)
  const talk = id >= 10
  path = route(
    player,
    talk
      ? {
          x: target.x + (room.value ? (target.x > 256 ? -27 : 27) : player.x > target.x ? 13 : -13),
          y: target.y + (room.value ? 12 : 0),
        }
      : target,
    walkable,
  )
  destination = id
}
function click(e: MouseEvent) {
  const { x, y } = cam.point(e)
  if (x < 0 || x > 512 || y < 0 || y > 288) return
  if (room.value) {
    const p = keeper.value
    if (Math.abs(p.x - x) < 24 && y > p.y - 52 && y < p.y + 6) return navigate(p, room.value + 10)
    if (Math.abs(x - 256) < 35 && y > 253) return navigate(exit, 0)
    return navigate({ x, y })
  }
  const h = buildings.findIndex((p) => Math.abs(p.x - x) < 43 && y >= p.y - 63 && y <= p.y + 5)
  const n = residents.find((p) => Math.abs(p.x - x) < 11 && y >= p.y - 25 && y <= p.y + 4)
  if (n) navigate(n, n.house + 10)
  else if (h >= 0) navigate(doors[h], h)
  else navigate({ x, y })
}
function key(e: KeyboardEvent) {
  if (exploring.value || props.blocked || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.code === 'Escape') {
    e.stopImmediatePropagation()
    if (bag.value) bag.value = false
    else if (dialog.value >= 0) dialog.value = -1
    else if (room.value) exitRoom()
    else emit('home')
    return
  }
  if (dialog.value >= 0 || e.target instanceof HTMLInputElement) return
  if (e.code === 'KeyI' && !e.repeat) {
    if (bag.value) bag.value = false
    else openBag()
    return
  }
  if (bag.value) return
  if (e.code === 'KeyM' && !e.repeat) {
    cam.change(zoom.value === 1 ? 2 : 1)
    cam.follow(player)
  }
  if (e.code === 'KeyG' && !e.repeat) depart()
  if ((e.code === 'KeyE' || e.code === 'Space') && !e.repeat && near.value >= 0) enter(near.value)
  if (e.code === 'KeyT' && !e.repeat) emit('show', 'task')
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
    keys.add(e.code)
    path = []
    destination = -1
  }
}
const clearKeys = () => keys.clear()
const up = (e: KeyboardEvent) => keys.delete(e.code)
function motion(dt: number) {
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  let speed = dt * (path.length ? 104 : held('ShiftLeft', 'ShiftRight') ? 115 : 74)
  while (path.length && speed >= distance(player, path[0])) {
    speed -= distance(player, path[0])
    Object.assign(player, path.shift()!)
  }
  let x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
    y = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')
  if (path.length) {
    x = path[0].x - player.x
    y = path[0].y - player.y
  }
  const size = Math.hypot(x, y)
  if (size) {
    const scale = path.length ? Math.min(1, speed / size) : speed / size
    if (path.length || walkable(player.x + x * scale, player.y)) player.x += x * scale
    if (path.length || walkable(player.x, player.y + y * scale)) player.y += y * scale
    if (path.length && scale === 1) path.shift()
    dir = Math.abs(x) > Math.abs(y) ? Math.sign(x) : y < 0 ? 2 : 0
    step += dt * 16
  } else {
    step = 0
    if (path.length) path.shift()
  }
  if (step && zoom.value > 1) cam.follow(player)
  if (room.value) {
    if (!path.length && y > 0 && player.y >= 267 && Math.abs(player.x - 256) < 31) return exitRoom()
    near.value =
      distance(player, keeper.value) < 38 ? room.value + 10 : distance(player, exit) < 16 ? 0 : -1
    if (!path.length && destination >= 0) {
      if (destination === near.value) enter(destination)
      else destination = -1
    }
    return
  }
  if (!path.length && destination < 0 && y < 0 && player.y <= 103 && Math.abs(player.x - 236) < 9)
    return enter(0)
  if (player.x >= 476 && x > 0) return depart()
  if (player.x <= 22 && x < 0 && player.y < 140) return depart(true)
  if (!path.length && destination >= 0) {
    const target =
      destination >= 10 ? residents.find((n) => n.house + 10 === destination) : doors[destination]
    if (target && distance(player, target) < 24) return enter(destination)
    destination = -1
  }
  let best = 22,
    id = -1
  for (const [i, p] of [...doors, ...residents].entries()) {
    const d = distance(player, p)
    if (d < best) {
      best = d
      id = i < doors.length ? i : residents[i - doors.length].house + 10
    }
  }
  near.value = id
}

let paintedTheme: typeof current.value | undefined
function loop(ms: number) {
  frame = requestAnimationFrame(loop)
  if (ms - last < 30) return
  const dt = Math.min((ms - last) / 1000, path.length ? 0.25 : 0.065)
  last = ms
  if (exploring.value || (props.blocked && paintedTheme === current.value)) return
  paintedTheme = current.value
  if (!props.blocked && dialog.value < 0 && !bag.value) {
    elapsed += dt
    motion(dt)
  }
  if (exploring.value) return
  const c = canvas.value!.getContext('2d')!
  cam.begin(c)
  if (room.value) {
    const k = keeper.value,
      n = occupant.value
    const walking =
      !props.blocked &&
      !bag.value &&
      dialog.value < 0 &&
      !greeting.value &&
      destination < 0 &&
      !path.length &&
      distance(player, k) > 44
    // Pause to work at each counter and wait whenever a visitor approaches.
    if (walking) patrolTime += dt
    const target = [240, 320, 255, 186][Math.floor(patrolTime / 6) % 4]
    const stride = walking ? Math.max(-dt * 27, Math.min(dt * 27, target - k.x)) : 0
    k.x += stride
    for (let j = 0; j < 22; j++) {
      c.fillStyle = '#fff3be90'
      c.fillRect(
        55 + ((j * 57 + elapsed * 4) % 393),
        132 + ((j * 31 + Math.sin(elapsed + j) * 6) % 126),
        1,
        1,
      )
    }
    for (let i = 0; i < path.length; i += 3) {
      c.fillStyle = '#ffedb7'
      c.fillRect(path[i].x, path[i].y, 3, 3)
    }
    const drawKeeper = () => {
      c.save()
      c.translate(Math.round(k.x), k.y)
      c.scale(1.75, 1.75)
      drawPerson(
        c,
        { x: 0, y: 0 },
        n.color,
        n.hair,
        stride ? elapsed * 9 : 0,
        dialog.value > 0 ? Math.sign(player.x - k.x) : Math.sign(stride),
        n.house,
      )
      c.restore()
    }
    if (k.y <= player.y) drawKeeper()
    drawHero(c, player, step, dir, current.value, 1.3)
    if (k.y > player.y) drawKeeper()
    return
  }
  details(c, elapsed, town.moonlight)
  c.fillStyle = '#fff8cf'
  for (let i = 0; i < path.length; i += 3) c.fillRect(path[i].x - 1, path[i].y - 1, 3, 3)
  residents.forEach((p, i) => {
    const a = elapsed * (0.46 + i * 0.06) + i * 2
    const walking =
      !props.blocked && dialog.value < 0 && p.house + 10 !== destination && distance(player, p) > 17
    if (walking)
      p.x += Math.max(
        -dt * 10,
        Math.min(dt * 10, locals[i].x + Math.sin(a) * [26, 16, 32, 22][i] - p.x),
      )
    drawPerson(
      c,
      p,
      p.color,
      p.hair,
      walking ? elapsed * 8 : 0,
      walking ? (Math.abs(Math.cos(a)) > 0.7 ? Math.sign(Math.cos(a)) : 0) : 0,
      p.house,
    )
    const y = p.y - 32 + Math.round(Math.sin(a * 4))
    c.fillStyle = '#472337'
    c.fillRect(Math.round(p.x) - 2, y - 1, 5, 8)
    c.fillStyle = '#ffdf64'
    c.fillRect(Math.round(p.x) - 1, y, 3, 4)
    c.fillRect(Math.round(p.x) - 1, y + 5, 3, 1)
  })
  drawHero(c, player, step, dir, current.value)
  c.fillStyle = '#fff6d6'
  for (let i = 0; i < 4; i++)
    c.fillRect(Math.round(player.x) - 4 + i, Math.round(player.y) - 29 + i, 9 - i * 2, 1)
}
onMounted(() => {
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clearKeys)
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', key)
  window.removeEventListener('keyup', up)
  window.removeEventListener('blur', clearKeys)
})
</script>
<template>
  <Grove
    v-if="exploring && groveStart"
    :blocked="blocked"
    @back="returnStreet"
    @lake="groveStart = false"
  />
  <Wilds
    v-else-if="exploring"
    @grove="groveStart = true"
    :blocked="blocked"
    @back="returnStreet"
    @tasks="emit('show', 'task')"
  />
  <section
    v-else
    class="village"
    :style="
      room
        ? {}
        : {
            backgroundImage: 'url(' + current.street + ')',
            backgroundPosition: view.left + ' ' + view.top,
            backgroundSize: view.width + ' ' + view.height,
          }
    "
    :class="{ moon: town.moonlight }"
    :aria-label="tr('溪桥街')"
  >
    <div
      v-if="room"
      :key="room"
      class="indoor"
      :style="{
        ...view,
        backgroundImage: 'url(' + current.rooms + ')',
        backgroundPosition: (room % 2 === 0 ? '100%' : '0%') + ' ' + (room > 2 ? '100%' : '0%'),
      }"
    ></div>
    <canvas
      ref="canvas"
      width="1536"
      height="864"
      @click="click"
      :aria-label="tr('点击街道行走，点击房屋或居民自动前往')"
    ></canvas>
    <template v-if="!bag && dialog < 0">
      <MapZoom :zoom="zoom" @change="cam.change" />
      <div v-if="room" class="indoorTags" :style="view">
        <button
          class="shopSign"
          @mouseenter="greeting = true"
          @mouseleave="greeting = false"
          :style="{ left: keeper.x / 5.12 + '%', top: (keeper.y - 62) / 2.88 + '%' }"
          @click="navigate(keeper, room + 10)"
        >
          {{ tr(occupant.name) }} · {{ tr('交谈') }}
        </button>
      </div>
      <div v-if="room" class="roomTitle gameBar">
        <button @click="navigate(exit, 0)">← {{ tr('出门') }}</button>
        {{ tr(buildings[room].name) }}
      </div>
      <template v-else>
        <div class="indoorTags" :style="view">
          <button
            v-for="(b, i) in buildings"
            :key="b.name"
            class="shopSign"
            :class="{ close: near === i }"
            :style="{ left: b.x / 5.12 + '%', top: (b.y - 69) / 2.88 + '%' }"
            @click="navigate(doors[i], i)"
          >
            {{ tr(b.name) }}
          </button>
        </div>
        <button class="return" @click="emit('home')">{{ tr('← 回办公室') }}</button>
        <button class="return gate" @click="depart()" :title="tr('沿上方街道往东走，或按 G 出镇')">
          {{ tr('探险 · 湖畔钓鱼 →') }}
        </button>
        <button class="return westGate" @click="depart(true)">{{ tr('杉风林场') }} →</button>
      </template>
      <button class="packTrigger gameBar" @click="openBag">{{ tr('背包') }} <kbd>I</kbd></button>
      <div class="guide" :class="{ inside: room }">
        <template v-if="near < 0">{{
          room
            ? say('点击店主交谈 · 从门垫离开', 'Click the keeper to talk · Exit via the mat')
            : say('WASD 移动 · 点击房屋进门', 'WASD to walk · Click a shop to enter')
        }}</template>
        <button v-else @click="enter(near)">
          <kbd>E</kbd
          >{{
            near >= 10
              ? tr('交谈') + ' · ' + tr(locals[near - 11].name)
              : room
                ? tr('出门')
                : near === 0
                  ? tr('回办公室')
                  : tr('进门') + ' · ' + tr(buildings[near].name)
          }}
        </button>
      </div>
    </template>
    <LifePanel v-if="bag" @close="bag = false" />
    <div
      v-if="place"
      class="cover"
      :class="{ faceLeft: room && keeper.x > 256 }"
      @click.self="dialog = -1"
    >
      <section class="conversation" role="dialog" :aria-label="tr(place.name)">
        <button class="closeBox" @click="dialog = -1" :aria-label="tr('结束交谈')">×</button>
        <img :src="portrait" class="portraitIcon" alt="" />
        <small>{{ tr(place.name) }}　/　{{ tr(host?.role) }}</small>
        <h2>{{ tr(host?.name) }}</h2>
        <Relationship :key="dialog" :id="dialog" />
        <template v-if="dialog === 1">
          <p>
            {{
              town.project
                ? '「' +
                  town.project.title +
                  '」 ' +
                  tr(town.project.stage === town.project.team.length ? '等你验收。' : '正在协作中。')
                : events[town.event]
                  ? tr('镇上有一份模拟委托，') + ' ' + tr(events[town.event].text)
                  : tr('想试试团队分工吗？可以在动态里写下模拟需求。')
            }}
          </p>
          <button @click="emit('show', 'town')">{{ tr('查看模拟委托') }}</button>
          <button @click="emit('show', 'task')">{{ tr('打开工作台') }}</button>
        </template>
        <template v-if="dialog === 2">
          <p>
            {{ tr('你有') }} {{ town.coins }} {{ tr('金币，已经布置了') }} {{ town.owned.length }}
            {{ tr('件设施。想在办公室添个阅读角，还是扩建露台？') }}
          </p>
          <button @click="emit('shop')">{{ tr('看看家具') }}</button>
        </template>
        <template v-if="dialog === 3">
          <p>{{ tr('要给自己留张便条吗？清单只保存在本机。') }}</p>
          <form @submit.prevent="add">
            <input v-model="input" maxlength="80" :placeholder="tr('写下下一件事')" /><button
              :disabled="!input.trim() || town.notes.length >= 12"
            >
              {{ tr('记下') }}
            </button>
          </form>
          <div class="note" v-for="(n, i) in town.notes" :key="i">
            <label
              ><input type="checkbox" v-model="n.done" /><span :class="{ done: n.done }">{{
                n.text
              }}</span></label
            ><button @click="town.notes.splice(i, 1)" :aria-label="tr('移除便条')">×</button>
          </div>
          <button v-if="desk >= 0" @click="emit('locate', desk)">
            {{ tr('去找') }} {{ tr(stations[desk].name) }} · {{ tr(stations[desk].status) }}
          </button>
          <button @click="emit('show', 'staff')">{{ tr('查询员工位置') }}</button>
        </template>
        <template v-if="dialog === 4">
          <p>
            {{
              tr(
                remaining
                  ? remaining + '，回办公室也会继续计时。'
                  : '来杯热可可吧。给自己留段专注时间，结束时我会提醒你。',
              )
            }}
          </p>
          <button v-if="remaining" @click="emit('focus', 0)">{{ tr('取消计时') }}</button>
          <template v-else
            ><button v-for="m in [5, 25, 45]" :key="m" @click="emit('focus', m)">
              {{ m }} {{ tr('分钟') }}
            </button></template
          >
        </template>
      </section>
    </div>
  </section>
</template>
