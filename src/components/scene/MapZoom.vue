<script setup lang="ts">
import { tr } from '../../i18n'
import { Minus, Plus } from 'lucide-vue-next'
defineProps<{ zoom: number }>()
defineEmits<{ change: [value: number] }>()
</script>
<template>
  <div class="mapZoom gameBar" :title="tr('滚轮缩放 · 右键拖动 · 点击百分比复位')">
    <button
      :aria-label="tr('放大地图')"
      :disabled="zoom >= 4"
      @click="$emit('change', zoom + 0.25)"
    >
      <Plus />
    </button>
    <button :aria-label="tr('重置地图')" @click="$emit('change', 1)">
      {{ Math.round(zoom * 100) }}%
    </button>
    <button
      :aria-label="tr('缩小地图')"
      :disabled="zoom <= 1"
      @click="$emit('change', zoom - 0.25)"
    >
      <Minus />
    </button>
  </div>
</template>
