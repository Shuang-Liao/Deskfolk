<script setup lang="ts">
import { tr } from '../../i18n'
import { BriefcaseBusiness, MapPin } from 'lucide-vue-next'
import { useLive } from '../../composables/useLive'
import { roster } from '../../constants/people'
import type { Person } from '../../types/person'
import type { Workstation } from '../../types/studio'

const desktop = !!window.studio?.workspace
const { live, screens, state, task } = useLive()

defineProps<{ team: Person[]; stations: Workstation[] }>()
const emit = defineEmits<{ open: [index: number]; locate: [index: number] }>()
</script>

<template>
  <p v-if="live && !desktop">
    {{ tr('已配置') }} {{ state.roles.filter((r) => r.ok).length }} / {{ team.length }}
    {{ tr('个岗位 ·') }}
    {{
      tr(
        task
          ? '只显示当前会话的分工，待命表示没有对应任务记录。'
          : '按 T 选择会话或给工位派发任务。',
      )
    }}
  </p>
  <p v-else>{{ team.length }} {{ tr('个工位 · 选择员工查看职责，或直接到达工位') }}</p>
  <div class="list">
    <div class="employee" v-for="(p, i) in team" :key="i">
      <button @click="emit('open', i)">
        <b class="number" :style="{ backgroundColor: roster[p.style][4] }">{{
          String(i + 1).padStart(2, '0')
        }}</b><span
          >{{ tr(p.name) }}<small>{{ tr(stations[i].role) }}</small></span
        ><em
          :class="{ green: live && !desktop ? !!screens[i].id : stations[i].status !== '待命' }"
          >{{ tr(stations[i].status) }}</em
        >
      </button>
      <button @click="emit('locate', i)" :title="tr('前往' + p.name)"><MapPin /></button>
    </div>
  </div>
  <button class="outline" @click="emit('locate', team.length)">
    <BriefcaseBusiness />{{ tr('回到老板办公室') }}
  </button>
</template>
