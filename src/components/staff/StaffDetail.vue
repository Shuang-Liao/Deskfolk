<script setup lang="ts">
import { tr } from '../../i18n'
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

defineProps<{
  person: Person
  selected: number
  status: string
  aiBusy?: boolean
  demo: DemoTask
}>()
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
  <div v-if="!person.id" class="hero">
    <b class="number" :style="{ backgroundColor: roster[person.style][4] }">{{
      String(selected + 1).padStart(2, '0')
    }}</b>
    <section>
      <h3>{{ tr(person.name) }} · {{ tr(person.role) }}</h3>
      <p>{{ person.id ? tr(status) : tr(roster[person.style][2]) }}</p>
    </section>
    <button :title="tr('编辑员工')" @click="emit('edit')">
      <SquarePen />
    </button>
  </div>
  <div v-if="status === '模拟协作'" class="card">
    <small><Monitor />{{ tr('小镇 · 模拟协作') }}</small>
    <button class="outline" @click="emit('show', 'town')">{{ tr('查看交接记录') }}</button>
  </div>
  <div v-else-if="!aiBusy && (!person.id || demo.phase)" class="card">
    <small
      ><Monitor />{{ tr('当前任务') }} <em>{{ tr(status) }}</em></small
    >
    <h3>{{ status === '待命' ? tr('暂无分配任务') : tr(demo.title) }}</h3>
    <p>{{ tr(status === '待命' ? '工位已就绪，等待主管分派。' : demo.stage.description) }}</p>
    <p v-if="demo.latest && status !== '待命'">{{ tr('补充说明 ·') }} {{ demo.latest }}</p>
  </div>
  <div
    :class="
      person.id && (aiBusy || demo.stage.owner !== selected || demo.meeting)
        ? 'desk-shortcuts'
        : 'desk-actions'
    "
  >
    <template v-if="!aiBusy && demo.stage.owner === selected && !demo.meeting">
      <form @submit.prevent="emit('supplement')">
        <input maxlength="70" :placeholder="tr('追加模拟要求')" v-model="note" /><button
          :title="tr('发送')"
        >
          <Send />
        </button>
      </form>
      <button class="primary" @click="emit('advance')"><Check />{{ tr(demo.stage.action) }}</button>
    </template>
    <button v-else class="primary" @click="emit('show', 'task')">
      <ClipboardList />{{ tr('打开任务中心') }}
    </button>
    <div class="row">
      <button class="outline" @click="emit('locate', selected)">
        <LocateFixed />{{ tr('前往工位') }}</button
      ><button class="outline" @click="emit('show', 'staff')">
        <UsersRound />{{ tr('员工名册') }}
      </button>
    </div>
  </div>
</template>
