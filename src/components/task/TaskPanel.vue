<script setup lang="ts">
import { tr } from '../../i18n'
import {
  ArrowRight,
  CheckCheck,
  Flag,
  Footprints,
  MapPin,
  Play,
  RotateCcw,
  Undo2,
  UsersRound,
} from 'lucide-vue-next'
import { chartValues } from '../../constants/demo'
import { panelTitles } from '../../constants/studio'
import type { DemoTask } from '../../types/studio'
import type { Person } from '../../types/person'

defineProps<{ panel: 'task' | 'meeting'; team: Person[]; demo: DemoTask }>()
const feedback = defineModel<string>('feedback', { required: true })
const emit = defineEmits<{
  toggleMeeting: []
  locate: [index: number]
  showMeeting: []
  back: []
  advance: []
}>()
</script>

<template>
  <div class="card">
    <small
      ><Flag />{{ tr(panel === 'meeting' ? '会议议题' : '模拟任务  /  Deskfolk-001')
      }}<em>{{ tr(demo.stage.label) }}</em></small
    >
    <h3>{{ tr(demo.title) }}</h3>
    <p>{{ tr(demo.stage.description) }}</p>
    <div class="steps"><i v-for="n in 4" :key="n" :class="{ done: n <= demo.phase }" /></div>
    <div v-if="demo.phase >= 2" class="chart">
      <div v-for="(h, i) in chartValues" :key="i">
        <span :style="{ height: h + '%' }" />{{ i + 1 }}
      </div>
    </div>
    <p v-if="demo.phase >= 2">{{ tr('十项同屏 · 模拟数据') }}</p>
  </div>
  <button v-if="panel === 'meeting'" class="primary" @click="emit('toggleMeeting')">
    <UsersRound />{{
      tr(
        demo.meeting
          ? '结束会议，返回工位'
          : demo.attendees.length === 3
            ? '召集产品、前端和测试'
            : '召集会议',
      )
    }}
  </button>
  <div class="row" v-if="!demo.meeting">
    <button class="outline" @click="emit('locate', demo.frontend)">
      <MapPin />{{ tr('前端 ·') }} {{ tr(team[demo.frontend].name) }}</button
    ><button
      v-if="demo.frontend !== demo.tester"
      class="outline"
      @click="emit('locate', demo.tester)"
    >
      <MapPin />{{ tr('测试 ·') }} {{ tr(team[demo.tester].name) }}
    </button>
  </div>
  <div v-if="demo.log.length" class="log">
    <p v-for="(s, i) in demo.log.slice(-5)" :key="i"><CheckCheck />{{ tr(s) }}</p>
  </div>
  <input
    v-if="demo.phase === 3"
    v-model="feedback"
    :placeholder="tr('退回意见（可选）')"
    maxlength="70"
  />
  <button v-if="demo.meeting && panel === 'task'" class="outline" @click="emit('showMeeting')">
    {{ tr('会议进行中 · 查看会议') }}
  </button>
  <div v-if="!demo.meeting" class="row">
    <button v-if="demo.phase === 3" class="outline" @click="emit('back')">
      <Undo2 />{{ tr('退回') }}
    </button>
    <button class="primary" @click="emit('advance')">
      <component :is="demo.phase === 4 ? RotateCcw : demo.phase === 0 ? Play : ArrowRight" />{{
        tr(demo.stage.action)
      }}
    </button>
  </div>
  <button class="outline" @click="emit('locate', team.length + (panel === 'task' ? 0 : 1))">
    <Footprints />{{ tr('前往') }}{{ tr(panelTitles[panel]) }}
  </button>
  <p class="muted">{{ tr('仅演示任务流转，不调用 Codex，不修改 项目数据。') }}</p>
</template>
