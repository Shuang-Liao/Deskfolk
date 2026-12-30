<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { panelTitles } from '../../constants/studio'
import type { Panel } from '../../types/studio'

defineProps<{ panel: Panel; live: boolean }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div class="shade" @mousedown.self="emit('close')">
    <aside
      :class="{ wide: panel === 'town' || panel === 'staff' || panel === 'codex' }"
      role="dialog"
      :aria-label="panelTitles[panel]"
    >
      <div class="title">
        <div>
          <small>DESKFOLK　/　{{ live ? '本机 Codex' : '模拟演示' }}</small>
          <h2>{{ panelTitles[panel] }}</h2>
        </div>
        <button @click="emit('close')" title="关闭"><X /></button>
      </div>
      <slot />
    </aside>
  </div>
</template>
