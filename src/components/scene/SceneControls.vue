<script setup lang="ts">
import { Info, Minus, MousePointer2, Plus, Scan, Tag } from 'lucide-vue-next'
import { STAFF_COUNT } from '../../constants/studio'
import type { Workstation } from '../../types/studio'

defineProps<{ fp: boolean; near: number; stations: Workstation[]; message: string }>()
const tags = defineModel<boolean>('tags', { required: true })
const emit = defineEmits<{ zoom: [delta: number]; overview: [] }>()
</script>

<template>
  <div v-if="!fp" class="zoom glass">
    <button :class="{ lit: tags }" title="工位标签 H" @click="tags = !tags"><Tag /></button>
    <hr />
    <button title="放大" @click="emit('zoom', 0.25)"><Plus /></button
    ><button title="缩小" @click="emit('zoom', -0.25)"><Minus /></button
    ><button title="重置视角" @click="emit('overview')"><Scan /></button>
  </div>
  <div v-else class="cross"></div>
  <div v-if="fp && near >= 0" class="prompt glass">
    <kbd>E</kbd> {{ near >= STAFF_COUNT ? '进入' : '查看' }}{{ stations[near].name }}
    {{ near < STAFF_COUNT ? ' · ' + stations[near].role : '' }}
  </div>
  <div v-if="message" class="toast glass" role="status"><Info />{{ message }}</div>
  <div class="hint" v-if="!fp"><MousePointer2 />拖动旋转 <span />右键平移 <span />滚轮缩放</div>
</template>
