<script setup lang="ts">
import { tr } from '../../i18n'
import Appearance from './Appearance.vue'
import { RotateCcw } from 'lucide-vue-next'
import { useLive } from '../../composables/useLive'

const { live, busy, pending } = useLive()
const desktop = !!window.studio?.workspace

defineProps<{ software: boolean }>()
const tags = defineModel<boolean>('tags', { required: true })
const high = defineModel<boolean>('high', { required: true })
const emit = defineEmits<{ changeMode: []; restartDemo: [] }>()
</script>

<template>
  <Appearance />
  <h3>{{ tr('显示设置') }}</h3>
  <label class="check">{{ tr('全景工位标签') }}<input type="checkbox" v-model="tags" /></label>
  <label class="check">{{ tr('精细像素与阴影') }}<input type="checkbox" v-model="high" /></label>
  <p v-if="software">{{ tr('检测到软件渲染，建议关闭精细像素与阴影以提高流畅度。') }}</p>
  <p v-else>{{ tr('运行不流畅时可关闭精细像素与阴影。') }}</p>
  <button v-if="!desktop" class="outline" @click="emit('changeMode')" :disabled="busy || pending">
    {{ tr(live ? '切换到离线模拟' : '切换到真实 Codex') }}
  </button>
  <button v-if="!desktop && !live" class="outline" @click="emit('restartDemo')">
    <RotateCcw />{{ tr('重置模拟任务') }}
  </button>
  <div class="card">
    <small>Deskfolk　v0.3.1</small>
    <p v-if="desktop">通过「团队任务」连接 MCP 客户端，管理任务授权与成果。</p>
    <p v-else>
      {{
        tr('真实模式使用本人 Codex 账号。已派发任务保存在 Codex 会话中。离线模式仅使用示例数据。')
      }}
    </p>
  </div>
</template>
