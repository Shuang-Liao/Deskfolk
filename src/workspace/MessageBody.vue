<script setup lang="ts">
import { computed } from 'vue'
import { markdown } from './markdown'
const props = defineProps<{ text: string }>()
const html = computed(() => markdown(props.text))
</script>
<template>
  <div class="message-body" v-html="html"></div>
</template>
<style scoped>
.message-body {
  white-space: normal;
  overflow-wrap: anywhere;
  font-size: 14px;
  line-height: 1.8;
  min-width: 0;
}
.message-body :deep(p) {
  color: inherit;
  font-size: inherit;
}
.message-body :deep(h1),
.message-body :deep(h2),
.message-body :deep(h3) {
  font-size: 1.1em;
  line-height: 1.6;
}
.message-body :deep(ul),
.message-body :deep(ol) {
  padding-left: 1.6em;
}
.message-body :deep(pre) {
  padding: 14px;
  background: var(--field);
  max-width: 100%;
  overflow: auto;
  border-radius: 9px;
  line-height: 1.55;
  white-space: pre;
  tab-size: 2;
}
.message-body :deep(code) {
  font:
    13px/1.6 Consolas,
    monospace;
}
.message-body :deep(:not(pre) > code) {
  color: var(--aqua);
  padding: 2px 4px;
  background: var(--sidebar);
  border-radius: 4px;
}
.message-body :deep(blockquote) {
  border-left: 3px solid var(--aqua);
  padding-left: 12px;
  margin-inline: 0;
  color: var(--dim);
}
.message-body :deep(table) {
  display: block;
  overflow: auto;
  border-collapse: collapse;
}
.message-body :deep(th),
.message-body :deep(td) {
  border: 1px solid var(--stroke);
  padding: 6px 10px;
  min-width: 64px;
}
.message-body :deep(.md-link) {
  color: var(--aqua);
}
.message-body :deep(> * + *) {
  margin-top: 0.65em;
}
</style>
