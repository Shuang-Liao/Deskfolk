<script setup lang="ts">
import { tr } from '../../i18n'
import { Coffee } from 'lucide-vue-next'
import { CAFE } from '../../constants/studio'
const emit = defineEmits<{ locate: [index: number] }>()
</script>

<template>
  <div class="card">
    <Coffee />
    <h3>Studio Café</h3>
    <p>{{ tr('休息一下。沿着木地板走过中央通道，另一侧是沙发休息区。') }}</p>
  </div>
  <button class="primary" @click="emit('locate', CAFE)"><Coffee />{{ tr('前往咖啡吧') }}</button>
</template>
