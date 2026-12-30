<script setup lang="ts">
import {
  Check,
  ClipboardList,
  LocateFixed,
  Monitor,
  Send,
  SquarePen,
  UsersRound,
} from 'lucide-vue-next'
import { roster } from '../../constants/people'
import type { Person } from '../../types/person'
import type { DemoTask, Panel } from '../../types/studio'

defineProps<{ person: Person; selected: number; status: string; demo: DemoTask }>()
const note = defineModel<string>('note', { required: true })
const emit = defineEmits<{
  edit: []
  supplement: []
  advance: []
  locate: [index: number]
  show: [panel: Panel]
}>()
</script>

<template>
  <div class="hero">
    <b class="number" :style="{ backgroundColor: roster[person.style][4] }">{{
      String(selected + 1).padStart(2, '0')
    }}</b>
    <section>
      <h3>{{ person.name }} · {{ person.role }}</h3>
      <p>{{ roster[person.style][2] }}</p>
    </section>
    <button title="编辑员工" @click="emit('edit')">
      <SquarePen />
    </button>
  </div>
  <div v-if="status==='模拟协作'" class="card">
    <small><Monitor/>小镇 · 模拟协作</small>
    <button class="outline" @click="emit('show','town')">查看交接记录</button>
  </div>
  <div v-else class="card">
    <small
      ><Monitor />当前任务 <em>{{ status }}</em></small
    >
    <h3>{{ status === '待命' ? '暂无分配任务' : demo.title }}</h3>
    <p>{{ status === '待命' ? '工位已就绪，等待主管分派。' : demo.stage.description }}</p>
    <p v-if="demo.latest && status !== '待命'">补充说明 · {{ demo.latest }}</p>
  </div>
  <template v-if="demo.stage.owner === selected && !demo.meeting">
    <form @submit.prevent="emit('supplement')">
      <input maxlength="70" placeholder="追加模拟要求" v-model="note" /><button title="发送">
        <Send />
      </button>
    </form>
    <button class="primary" @click="emit('advance')"><Check />{{ demo.stage.action }}</button>
  </template>
  <button v-else class="primary" @click="emit('show', 'task')">
    <ClipboardList />打开任务中心
  </button>
  <div class="row">
    <button class="outline" @click="emit('locate', selected)"><LocateFixed />前往工位</button
    ><button class="outline" @click="emit('show', 'staff')"><UsersRound />员工名册</button>
  </div>
</template>
