<script setup lang="ts">
import { ref } from 'vue'
import { defaults } from '../../utils/team'
import { roster } from '../../constants/people'
import type { Person } from '../../types/person'

const props = defineProps<{ person: Person; index: number; saving: boolean }>()
const emit = defineEmits<{ save: [person: Person] }>()
const edit = ref({ ...props.person })
</script>

<template>
  <label>姓名<input v-model="edit.name" maxlength="6" /></label
  ><label>演示岗位<input v-model="edit.role" maxlength="10" /></label>
  <label
    >形象预设<select v-model="edit.style">
      <option v-for="(p, i) in roster" :key="i" :value="i">
        {{ p[0] }} · {{ p[3] }} · {{ p[2] }}
      </option>
    </select></label
  >
  <p>仅修改本机演示资料，保留原工位的任务分工。</p>
  <button
    class="primary"
    @click="emit('save', edit)"
    :disabled="saving || !edit.name.trim() || !edit.role.trim()"
  >
    保存资料
  </button>
  <button class="outline" :disabled="saving" @click="edit = defaults()[index]">恢复默认资料</button>
</template>
