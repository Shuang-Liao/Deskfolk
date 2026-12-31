<script setup lang="ts">
import { tr } from '../../i18n'
import type { Member } from '../../utils/town'
import { computed, ref, watch } from 'vue'
import { Coins, Trophy, Store, Users, NotebookPen } from 'lucide-vue-next'
import {
  town,
  events,
  growth,
  member,
  indexOfMember,
  recommend,
  stepsFor,
  dismissEvent,
  shop,
  skills,
  level,
  title,
  learn,
  buy,
  badges,
  startProject,
  acceptProject,
  saveError,
} from '../../composables/town'
import type { Person } from '../../types/person'
import { useLive } from '../../composables/useLive'
const props = defineProps<{ team: Person[]; initialTab?: number }>()
const { live } = useLive()
const emit = defineEmits<{ work: [] }>()
const tabs = ['动态', '成长', '商店', '成就']
const icons = [NotebookPen, Users, Store, Trophy]
const tab = ref(props.initialTab ?? 0),
  person = ref(0),
  topic = ref('')

const identity = computed(() => member(props.team, person.value))
const employee = computed(() => growth(identity.value))
const event = computed(() => events[town.event])
const project = computed(() => town.project)
const lookup = (id: Member) => props.team[indexOfMember(props.team, id)]
const author = computed(() =>
  town.author == null ? props.team[event.value?.who] : lookup(town.author),
)
const planning = ref(false)
const draftEvent = ref(-1)
const crew = ref<Member[]>([])
const desktop = !!window.studio?.workspace
function prepare(id = -1) {
  if (!props.team.length) return
  draftEvent.value = id
  crew.value = recommend(props.team, id < 0 ? topic.value : events[id].accept, id)
  planning.value = true
  if (!desktop || props.team.length === 1) submitProject()
}
function submitProject() {
  const id = draftEvent.value
  if (crew.value.some((key) => !lookup(key)) || new Set(crew.value).size !== crew.value.length)
    return
  startProject(id < 0 ? topic.value : events[id].accept, id, crew.value)
  if (id < 0) topic.value = ''
  planning.value = false
}
function assign(slot: number, index: number) {
  const key = member(props.team, index)
  const old = crew.value.indexOf(key)
  if (old >= 0) crew.value[old] = crew.value[slot]
  crew.value[slot] = key
}
watch(
  () => props.team.length,
  () => {
    planning.value = false
  },
)
</script>
<template>
  <section class="town">
    <div class="balance">
      <Coins />{{ town.coins }} {{ tr('金币') }}
      <small
        >{{ tr('模拟') }} {{ town.demo }} {{ tr('· 实战') }} {{ town.real }} {{ tr('· 连续交付') }}
        {{ town.streak }} {{ tr('天') }}</small
      >
    </div>
    <p v-if="saveError">{{ tr('存档失败，请检查本机存储空间。') }}</p>
    <div class="tabs">
      <button v-for="(name, i) in tabs" :key="name" :class="{ chosen: tab === i }" @click="tab = i">
        <component :is="icons[i]" />{{ tr(name) }}
      </button>
    </div>
    <template v-if="tab === 0">
      <article v-if="project">
        <small
          >{{ tr('模拟协作 ·') }}
          {{ tr(project.stage === project.team.length ? '待验收' : '自动推进中') }}</small
        >
        <h3>{{ project.title }}</h3>
        <div class="flow">
          <span v-for="(id, i) in project.team" :key="id" :class="{ chosen: project.stage === i }"
            >{{ i < project.stage ? '✓ ' : '' }}{{ tr(lookup(id)?.name ?? '未知员工') }} ·
            {{ tr(lookup(id)?.role ?? '') }}</span
          >
        </div>
        <button class="primary" v-if="project.stage === project.team.length" @click="acceptProject">
          {{ tr('验收模拟项目') }}
        </button>
      </article>
      <p v-else-if="!team.length">{{ tr('添加员工后即可接收随机事件、发布模拟委托。') }}</p>
      <article v-else-if="planning" class="assignment-plan">
        <small>{{ tr('模拟协作 · 确认分工') }}</small>
        <h3>{{ draftEvent < 0 ? topic : events[draftEvent].accept }}</h3>
        <label v-for="(id, i) in crew" :key="i">
          {{ tr(stepsFor(crew.length)[i]) }}
          <select
            :value="indexOfMember(team, id)"
            @change="assign(i, Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="(p, j) in team" :key="j" :value="j">
              {{ j + 1 }} · {{ p.name }} · {{ p.role }}
            </option>
          </select>
        </label>
        <div class="row">
          <button class="outline" @click="planning = false">{{ tr('返回') }}</button>
          <button class="primary" @click="submitProject">{{ tr('确认开工') }}</button>
        </div>
      </article>
      <template v-else>
        <article v-if="event && author">
          <small>{{ tr('随机事件 · 模拟') }}</small>
          <h3>{{ tr(author.name) }} · {{ tr(event.title) }}</h3>
          <p>{{ tr(event.text) }}</p>
          <div class="row">
            <button class="primary" @click="prepare(town.event)">
              {{ tr(event.accept) }}</button><button @click="dismissEvent">
              {{ tr('婉拒') }}
            </button>
          </div>
        </article>
        <article>
          <h3>{{ tr('模拟协作') }}</h3>
          <p>{{ tr('输入需求，团队会自动分工、交接和复核。模拟过程不生成代码。') }}</p>
          <form @submit.prevent="prepare()">
            <input
              v-model="topic"
              maxlength="70"
              :placeholder="tr('例如，优化手机端登录页')"
            /><button :disabled="!topic.trim()">
              {{ tr('开工') }}
            </button>
          </form>
        </article>
      </template>
      <button v-if="live" class="outline" @click="emit('work')">
        {{ tr('去 Codex 工作台发起真实协作') }}
      </button>
      <article>
        <h3>{{ tr('办公室动态') }}</h3>
        <p v-if="!town.log.length">{{ tr('今天开张啦！先去跟同事打个招呼吧。') }}</p>
        <p v-for="(line, i) in town.log" :key="i">{{ tr(line) }}</p>
      </article>
    </template>
    <p v-else-if="tab === 1 && !team.length">{{ tr('添加员工后可查看成长记录。') }}</p>
    <template v-else-if="tab === 1">
      <select :aria-label="tr('成长员工')" v-model="person">
        <option v-for="(p, i) in team" :value="i" :key="i">
          {{ tr(p.name) }} · {{ tr(p.role) }}
        </option>
      </select>
      <article>
        <small>Lv.{{ level(identity) }} · {{ tr(title(identity)) }}</small>
        <h3>
          {{ employee.xp }} {{ tr('经验 · 可用技能点') }}
          {{ level(identity) - 1 - employee.skills.length }}
        </h3>
        <progress :value="employee.xp % 20" max="20" />
        <p>{{ tr('每日各项首次互动 +5 经验，每 20 经验升一级。先学专注，再任选分支。') }}</p>
      </article>
      <article v-for="(s, i) in skills" :key="s.name">
        <button
          class="outline"
          :disabled="
            employee.skills.includes(i) ||
            level(identity) <= employee.skills.length + 1 ||
            (i > 0 && !employee.skills.includes(0))
          "
          @click="learn(identity, i)"
        >
          {{ tr(employee.skills.includes(i) ? '已学习' : '学习') }}
        </button>
        <h3>{{ tr(s.name) }}</h3>
        <p>{{ tr(s.desc) }}</p>
      </article>
    </template>
    <template v-else-if="tab === 2">
      <p>
        {{ tr('模拟验收 +25 金币，本机发起的 Codex 任务每完成一轮 +60 金币。购入后自动布置。') }}
      </p>
      <article v-for="(s, i) in shop" :key="s.name">
        <button
          class="outline"
          :disabled="town.owned.includes(i) || town.coins < s.cost"
          @click="buy(i)"
        >
          {{ tr(town.owned.includes(i) ? '已布置' : s.cost + ' 金币') }}
        </button>
        <h3>{{ tr(s.name) }}</h3>
        <p>{{ tr(s.desc) }}</p>
      </article>
    </template>
    <template v-else>
      <article v-for="[name, desc, ok] in badges" :key="name" :class="{ locked: !ok }">
        <small><Trophy />{{ tr(ok ? '已解锁' : '未解锁') }}</small>
        <h3>{{ tr(name) }}</h3>
        <p>{{ tr(desc) }}</p>
      </article>
    </template>
  </section>
</template>
<style scoped>
.assignment-plan label {
  display: grid;
  grid-template-columns: 5em 1fr;
  align-items: center;
  gap: 8px;
}
.assignment-plan select {
  min-width: 0;
}
.town {
  display: grid;
  gap: 12px;
}
.balance,
.tabs,
.flow,
small {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.balance {
  color: #ffd683;
  font-size: 18px;
  font-weight: 700;
}
.balance small {
  margin-left: auto;
  color: #c1d6df;
  font-size: 12px;
}
.tabs {
  background: #0a1d2b;
  padding: 5px;
  border-radius: 14px;
}
.tabs button {
  flex: 1;
  padding: 10px 4px;
}
.chosen,
.tabs button:hover {
  background: #235252;
  color: var(--mint);
}
article {
  padding: 16px;
  border-radius: 15px;
  background: linear-gradient(125deg, #1d3c49, #192f40);
  border: 1px solid var(--border);
  overflow-wrap: anywhere;
}
article > * + * {
  margin-top: 7px;
}
article > .outline {
  float: right;
  width: auto;
}
small {
  color: var(--mint);
}
.flow span {
  padding: 7px 9px;
  border-radius: 8px;
  font-size: 13px;
  border: 1px solid var(--border);
}
.locked {
  opacity: 0.65;
}
progress,
select {
  width: 100%;
  accent-color: var(--mint);
}
select {
  background: #203d50;
  padding: 12px;
}
form button {
  width: 80px;
}
</style>
