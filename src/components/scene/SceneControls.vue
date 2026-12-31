<script setup lang="ts">
import { tr } from '../../i18n'
import { Info, Minus, MousePointer2, Plus, Scan, Tag } from 'lucide-vue-next'
import { places } from '../../constants/studio'
import type { Workstation } from '../../types/studio'

defineProps<{ fp: boolean; near: number; stations: Workstation[]; message: string }>()
const tags = defineModel<boolean>('tags', { required: true })
const emit = defineEmits<{ zoom: [delta: number]; overview: [] }>()
</script>

<template>
  <div v-if="!fp" class="zoom glass">
    <button :class="{ lit: tags }" :title="tr('工位标签 H')" @click="tags = !tags"><Tag /></button>
    <hr />
    <button :title="tr('放大')" @click="emit('zoom', 0.25)"><Plus /></button
    ><button :title="tr('缩小')" @click="emit('zoom', -0.25)"><Minus /></button
    ><button :title="tr('重置视角')" @click="emit('overview')"><Scan /></button>
  </div>
  <div v-else class="cross"></div>
  <div v-if="fp && near >= 0 && stations[near]" class="prompt glass">
    <kbd>E</kbd> {{ tr(near >= stations.length - places.length ? '进入' : '查看')
    }}{{ tr(stations[near].name) }}
    {{ tr(near < stations.length - places.length ? ' · ' + stations[near].role : '') }}
  </div>
  <div v-if="message" class="toast glass" role="status"><Info />{{ tr(message) }}</div>
  <div class="hint" v-if="!fp">
    <MousePointer2 />{{ tr('拖动旋转') }} <span />{{ tr('右键平移') }} <span />{{ tr('滚轮缩放') }}
  </div>
</template>
