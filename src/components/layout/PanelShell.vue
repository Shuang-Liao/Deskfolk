<script setup lang="ts">
import { tr } from '../../i18n'
import { X } from 'lucide-vue-next'
import { panelTitles } from '../../constants/studio'
import type { Panel } from '../../types/studio'

const desktop = !!window.studio?.workspace
defineProps<{ panel: Panel; live: boolean }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div class="shade" @mousedown.self="emit('close')">
    <aside
      :class="{
        wide: panel === 'town' || panel === 'staff' || panel === 'codex',
      }"
      role="dialog"
      :aria-label="tr(panelTitles[panel])"
    >
      <div class="title">
        <slot name="heading"
          ><div>
            <small
              >DESKFOLK　/　{{ desktop ? '工作室' : tr(live ? '本机 Codex' : '模拟演示') }}</small
            >
            <h2>{{ tr(panelTitles[panel]) }}</h2>
          </div></slot
        >
        <button @click="emit('close')" :title="tr('关闭')"><X /></button>
      </div>
      <slot />
    </aside>
  </div>
</template>
