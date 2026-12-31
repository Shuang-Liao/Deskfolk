<script setup lang="ts">
import { computed } from 'vue'
import type { ModelSettings } from './state'
const props = defineProps<{
  info?: ModelSettings
  kind?: string
  url?: string
  label: string
  fallback?: string
  disabled?: boolean
}>()
const value = defineModel<string>()
const names: Record<string, string> = {
  none: '关闭',
  minimal: '极低',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '超高',
  max: '最高',
}
const levels = computed(() => {
  if (props.info?.levels) return props.info.levels
  if (props.kind === 'codex') return ['low', 'medium', 'high', 'xhigh']
  if (/^https:\/\/api\.deepseek\.com(?:\/|$)/i.test(props.url || ''))
    return ['none', 'low', 'high', 'max']
  return Object.keys(names)
})
</script>
<template>
  <select class="effort" :aria-label="label" v-model="value" :disabled="disabled" :title="label">
    <option value="">{{ fallback || '服务商默认' }}</option>
    <option v-if="value && !levels.includes(value)" disabled :value="value">原档位不可用</option>
    <option v-for="level in levels" :key="level" :value="level">
      {{ names[level] }} · {{ level }}
    </option>
  </select>
</template>
<style scoped>
.ws select.effort {
  width: auto;
  max-width: 100%;
  font-size: 13px;
  padding: 7px 9px;
}
</style>
