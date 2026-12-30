<script setup lang="ts">
import { computed, ref } from 'vue'
import { Coins, Trophy, Store, Users, NotebookPen } from 'lucide-vue-next'
import {
  town,
  events,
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
const props = defineProps<{ team: Person[] }>()
const { live } = useLive()
const emit = defineEmits<{ work: [] }>()
const tabs = ['动态', '成长', '商店', '成就']
const icons = [NotebookPen, Users, Store, Trophy]
const tab = ref(0),
  person = ref(0),
  topic = ref('')
const employee = computed(() => town.people[person.value])
const event = computed(() => events[town.event])
const project = computed(() => town.project)
function submitProject() {
  startProject(topic.value)
  topic.value = ''
}
</script>
<template>
  <section class="town">
    <div class="balance">
      <Coins />{{ town.coins }} 金币
      <small>模拟 {{ town.demo }} · 实战 {{ town.real }} · 连续交付 {{ town.streak }} 天</small>
    </div>
    <p v-if="saveError">存档失败，请检查本机存储空间。</p>
    <div class="tabs">
      <button v-for="(name, i) in tabs" :key="name" :class="{ chosen: tab === i }" @click="tab = i">
        <component :is="icons[i]" />{{ name }}
      </button>
    </div>
    <template v-if="tab === 0">
      <article v-if="project">
        <small>模拟协作 · {{ project.stage === 3 ? '待验收' : '自动推进中' }}</small>
        <h3>{{ project.title }}</h3>
        <div class="flow">
          <span v-for="(id, i) in project.team" :key="id" :class="{ chosen: project.stage === i }"
            >{{ i < project.stage ? '✓ ' : '' }}{{ team[id].name }} · {{ team[id].role }}</span
          >
        </div>
        <button class="primary" v-if="project.stage === 3" @click="acceptProject">
          验收模拟项目
        </button>
      </article>
      <template v-else>
        <article v-if="event">
          <small>随机事件 · 模拟</small>
          <h3>{{ team[event.who].name }} · {{ event.title }}</h3>
          <p>{{ event.text }}</p>
          <div class="row">
            <button class="primary" @click="startProject(event.accept, town.event)">
              {{ event.accept }}</button
            ><button @click="town.event = -1">婉拒</button>
          </div>
        </article>
        <article>
          <h3>模拟协作</h3>
          <p>输入需求，团队会自动分工、交接和复核。模拟过程不生成代码。</p>
          <form @submit.prevent="submitProject">
            <input v-model="topic" maxlength="70" placeholder="例如，优化手机端登录页" /><button
              :disabled="!topic.trim()"
            >
              开工
            </button>
          </form>
        </article>
      </template>
      <button v-if="live" class="outline" @click="emit('work')">去 Codex 工作台发起真实协作</button>
      <article>
        <h3>办公室动态</h3>
        <p v-if="!town.log.length">今天开张啦！先去跟同事打个招呼吧。</p>
        <p v-for="(line, i) in town.log" :key="i">{{ line }}</p>
      </article>
    </template>
    <template v-else-if="tab === 1">
      <select aria-label="成长员工" v-model="person">
        <option v-for="(p, i) in team" :value="i" :key="i">{{ p.name }} · {{ p.role }}</option>
      </select>
      <article>
        <small>Lv.{{ level(person) }} · {{ title(person) }}</small>
        <h3>
          {{ employee.xp }} 经验 · 可用技能点 {{ level(person) - 1 - employee.skills.length }}
        </h3>
        <progress :value="employee.xp % 20" max="20" />
        <p>每日各项首次互动 +5 经验，每 20 经验升一级。先学专注，再任选分支。</p>
      </article>
      <article v-for="(s, i) in skills" :key="s.name">
        <button
          class="outline"
          :disabled="
            employee.skills.includes(i) ||
            level(person) <= employee.skills.length + 1 ||
            (i > 0 && !employee.skills.includes(0))
          "
          @click="learn(person, i)"
        >
          {{ employee.skills.includes(i) ? '已学习' : '学习' }}
        </button>
        <h3>{{ s.name }}</h3>
        <p>{{ s.desc }}</p>
      </article>
    </template>
    <template v-else-if="tab === 2">
      <p>模拟验收 +25 金币，本机发起的 Codex 任务每完成一轮 +60 金币。购入后自动布置。</p>
      <article v-for="(s, i) in shop" :key="s.name">
        <button
          class="outline"
          :disabled="town.owned.includes(i) || town.coins < s.cost"
          @click="buy(i)"
        >
          {{ town.owned.includes(i) ? '已布置' : s.cost + ' 金币' }}
        </button>
        <h3>{{ s.name }}</h3>
        <p>{{ s.desc }}</p>
      </article>
    </template>
    <template v-else>
      <article v-for="[name, desc, ok] in badges" :key="name" :class="{ locked: !ok }">
        <small><Trophy />{{ ok ? '已解锁' : '未解锁' }}</small>
        <h3>{{ name }}</h3>
        <p>{{ desc }}</p>
      </article>
    </template>
  </section>
</template>
<style scoped>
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
