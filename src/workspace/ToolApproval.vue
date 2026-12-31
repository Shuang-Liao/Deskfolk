<script setup lang="ts">
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { call, error } from './state'
import { describeGrant, toolPurpose } from './categories'

type Prompt = {
  id: string
  goal: string
  person: string
  server: string
  tool: string
  description: string
  detail: string
  scope: string[]
}
const request = ref<Prompt | null>(null)
const dialog = ref<HTMLDialogElement>()
const pending = ref(false)
let off: (() => void) | undefined
let serial = 0
async function load() {
  const ticket = ++serial
  const next = await call<Prompt | null>('teamPrompt')
  if (ticket !== serial) return
  if (!next) dialog.value?.close()
  request.value = next
  await nextTick()
  if (ticket !== serial || !dialog.value) return
  if (next && !dialog.value.open) dialog.value.showModal()
}
async function answer(mode: 'deny' | 'once' | 'full') {
  if (pending.value || !request.value) return
  pending.value = true
  try {
    await call('teamAnswer', { id: request.value.id, mode })
  } catch (e) {
    error(e)
  } finally {
    pending.value = false
    load().catch(error)
  }
}
onMounted(() => {
  off = window.studio?.workspace?.subscribe((e) => {
    if (e.toolPrompt) load().catch(error)
  })
  load().catch(error)
})
onBeforeUnmount(() => off?.())
</script>
<template>
  <dialog
    v-if="request"
    class="ws-panel tool-approval"
    ref="dialog"
    aria-labelledby="tool-title"
    @cancel.prevent="answer('deny')"
    @keydown.stop
  >
    <div class="ws-heading">
      <h2 id="tool-title">{{ request.person }} 申请调用 {{ request.tool }}</h2>
    </div>
    <div class="ws-body">
      <strong>{{ request.goal }}</strong>
      <p>{{ request.server }}</p>
      <p>
        {{
          toolPurpose({ name: request.tool, description: request.description || '' }).text ||
          describeGrant(request.tool)
        }}
      </p>
      <pre>{{ request.detail }}</pre>
      <b>本任务完全访问 · MCP</b>
      <p v-for="line in request.scope" :key="line">{{ line }}</p>
      <p>
        选择完全访问后，以上工具在本任务内可自动执行，包括写入、删除和外部请求。可在任务全貌恢复逐次确认。停止、结束任务或退出
        Studio 后失效。
      </p>
      <div class="ws-wrap">
        <button autofocus :disabled="pending" @click="answer('deny')">拒绝</button>
        <button class="ws-primary" :disabled="pending" @click="answer('once')">仅本次允许</button>
        <button :disabled="pending" @click="answer('full')">本任务完全访问</button>
      </div>
    </div>
  </dialog>
</template>
<style scoped>
.tool-approval:not([open]) {
  display: none;
}
.tool-approval[open] {
  margin: auto;
  width: min(580px, 90vw);
  padding: 0;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.tool-approval::backdrop {
  background: var(--shadow);
  backdrop-filter: blur(4px);
}
pre {
  white-space: pre-wrap;
  max-height: 25vh;
  overflow: auto;
  background: var(--field);
  padding: 14px;
  user-select: text;
}
</style>
