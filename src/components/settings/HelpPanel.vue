<script setup lang="ts">
import { Armchair, ArrowRight, Footprints, Move3d } from 'lucide-vue-next'
defineProps<{ live: boolean }>()
const emit = defineEmits<{ start: [] }>()
</script>

<template>
  <div class="card">
    <small><Move3d />微缩全景</small>
    <p>拖动旋转，右键拖动平移，滚轮缩放。点击员工或工位查看任务。按 H 开关标签。</p>
  </div>
  <div class="card">
    <small><Footprints />第一人称</small>
    <p>
      F 切换视角，WASD 行走，Shift 加速。单击场景后移动鼠标转向，或按左右方向键。按 E
      与面前工位互动，Esc 释放鼠标。
    </p>
  </div>
  <div class="card">
    <p v-if="live">
      T
      打开工作台，新建任务或选择已有会话。直接点工位按对应角色派工。外部会话回复会排队，只有自建任务可以中断。
    </p>
    <small v-if="!live"><Armchair />体验路线</small>
    <p v-if="!live">
      T 发布任务 → Tab 定位前端工位 → E 提交测试 → 到测试工位通过复核 → 老板验收或退回。按 M
      打开会议议题。
    </p>
  </div>
  <button class="primary" @click="emit('start')">开始体验<ArrowRight /></button>
</template>
