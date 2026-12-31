<script setup lang="ts">
import { tr } from '../../i18n'
import { ref } from 'vue'
import StaffName from './StaffName.vue'
import { defaults } from '../../utils/team'
import { roster } from '../../constants/people'
import type { Person } from '../../types/person'

const props = defineProps<{ person: Person; team: Person[]; index: number; saving: boolean }>()
const emit = defineEmits<{ save: [person: Person] }>()
const edit = ref({ ...props.person })
</script>

<template>
  <StaffName v-model="edit.name" :people="team" :maxlength="6" :saving="saving" />
  <label>{{ tr('演示岗位') }}<input v-model="edit.role" maxlength="10" /></label>
  <label
    >{{ tr('形象预设')
    }}<select v-model="edit.style">
      <option v-for="(p, i) in roster" :key="i" :value="i">
        {{ tr(p[0]) }} · {{ tr(p[3]) }} · {{ tr(p[2]) }}
      </option>
    </select></label
  >
  <p>{{ tr('仅修改本机演示资料，保留原工位的任务分工。') }}</p>
  <button
    class="primary"
    @click="emit('save', edit)"
    :disabled="saving || !edit.name.trim() || !edit.role.trim()"
  >
    {{ tr('保存资料') }}
  </button>
  <button class="outline" :disabled="saving" @click="edit = defaults()[index]">
    {{ tr('恢复默认资料') }}
  </button>
</template>
