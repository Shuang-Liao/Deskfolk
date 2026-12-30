<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next'
import { useLive } from '../../composables/useLive'

const { live, busy, pending } = useLive()

defineProps<{ software: boolean }>()
const tags = defineModel<boolean>('tags', { required: true })
const high = defineModel<boolean>('high', { required: true })
const emit = defineEmits<{ changeMode: []; restartDemo: [] }>()
</script>

<template>
  <label class="check">全景工位标签<input type="checkbox" v-model="tags" /></label>
  <label class="check">高清渲染<input type="checkbox" v-model="high" /></label>
  <p v-if="software">检测到软件渲染，建议关闭高清渲染以提高流畅度。</p>
  <p v-else>运行不流畅时可关闭高清渲染。</p>
  <button class="outline" @click="emit('changeMode')" :disabled="busy || pending">
    {{ live ? '切换到离线模拟' : '切换到真实 Codex' }}
  </button>
  <button v-if="!live" class="outline" @click="emit('restartDemo')">
    <RotateCcw />重置模拟任务
  </button>
  <div class="card">
    <small>PHM AI Studio　v0.2.4</small>
    <p>真实模式使用本人 Codex 账号。已派发任务保存在 Codex 会话中。离线模式仅使用示例数据。</p>
  </div>
</template>
