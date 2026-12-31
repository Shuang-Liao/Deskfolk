<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { RefreshCw, ChevronDown } from 'lucide-vue-next'
import { call, type ModelSettings } from './state'
import EffortSelect from './EffortSelect.vue'
type Model = { id: string; levels?: string[] }
const props = defineProps<{
  draft: { id: number; kind: string; url: string; token: string; clear: boolean }
}>()
const text = defineModel<string>({ required: true })
const preferences = defineModel<Record<string, ModelSettings>>('preferences', { required: true })
const rows = ref<Model[]>([])
const query = ref(''),
  loading = ref(false),
  warning = ref(''),
  only = ref(false),
  auto = ref(false)
const selected = computed(() => [
  ...new Set(
    text.value
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean),
  ),
])
const selectedSet = computed(() => new Set(selected.value))
const all = computed(() => [...new Set([...rows.value.map((r) => r.id), ...selected.value])])
const filtered = computed(() =>
  all.value.filter(
    (id) =>
      (!only.value || selectedSet.value.has(id)) &&
      id.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
)
const canFetch = computed(() => props.draft.kind === 'codex' || !!props.draft.url.trim())
const manual = ref(false)
let generation = 0
function reset() {
  generation++
  loading.value = false
  rows.value = []
  warning.value = query.value = ''
  only.value = false
}
watch(
  () => [props.draft.kind, props.draft.url],
  () => {
    reset()
    preferences.value = {}
  },
)
watch(() => [props.draft.token, props.draft.clear], reset)
onBeforeUnmount(() => {
  generation++
})
async function fetchModels() {
  if (!canFetch.value || loading.value) return
  const request = ++generation
  loading.value = true
  warning.value = ''
  try {
    const { id, kind, url, token, clear } = props.draft
    const available = await call<Model[]>('listModels', { id, kind, url, token, clear })
    if (request !== generation) return
    rows.value = available
    const updated = available.map(({ id, levels }) => {
      const effort = preferences.value[id]?.effort || ''
      return [id, { levels, effort: levels && !levels.includes(effort) ? '' : effort }]
    })
    preferences.value = { ...preferences.value, ...Object.fromEntries(updated) }
    query.value = ''
    only.value = false
  } catch (e) {
    if (request === generation) {
      warning.value = (e as Error).message
      manual.value = true
    }
  } finally {
    if (request === generation) loading.value = false
  }
}
function onCredentialsComplete() {
  if (auto.value && props.draft.token.trim() && !rows.value.length && !warning.value)
    void fetchModels()
}
defineExpose({ onCredentialsComplete })
function toggle(ids: string[], checked: boolean) {
  const next = new Set(selected.value)
  for (const id of ids) checked ? next.add(id) : next.delete(id)
  text.value = [...next].join(', ')
}
function setEffort(id: string, effort?: string) {
  preferences.value = { ...preferences.value, [id]: { ...preferences.value[id], effort } }
}
</script>
<template>
  <div class="model-picker">
    <div class="ws-line">
      <strong class="grow"
        >可用模型 <small>已选 {{ selected.length }} 个</small></strong
      >
      <label v-if="draft.kind !== 'codex'" class="ws-choice"
        ><input type="checkbox" v-model="auto" @change="onCredentialsComplete" />填完自动获取</label
      >
      <button class="get-models" :disabled="!canFetch || loading" @click="fetchModels">
        <RefreshCw />{{ loading ? '获取中…' : rows.length ? '刷新模型' : '获取模型' }}
      </button>
    </div>
    <p v-if="warning" class="danger" role="alert">{{ warning }}</p>
    <div v-if="rows.length || selected.length > 3" class="ws-line">
      <input class="grow" type="search" v-model="query" placeholder="搜索模型 ID" />
      <label class="ws-choice"><input type="checkbox" v-model="only" />只看已选</label>
      <button :disabled="!filtered.length" @click="toggle(filtered, true)">全选当前</button>
      <button :disabled="!filtered.length" @click="toggle(filtered, false)">取消当前</button>
    </div>
    <div v-if="all.length" class="model-list">
      <div class="ws-line model-heading"><small>模型 ID</small><small>默认推理档位</small></div>
      <div class="ws-line model-row" v-for="id in filtered" :key="id">
        <label class="ws-choice grow"
          ><input
            type="checkbox"
            :checked="selectedSet.has(id)"
            @change="toggle([id], ($event.target as HTMLInputElement).checked)"
          /><span>{{ id }}</span></label
        >
        <EffortSelect
          v-if="selectedSet.has(id)"
          :label="id + ' 默认推理档位'"
          :info="preferences[id]"
          :url="draft.url"
          :kind="draft.kind"
          :model-value="preferences[id]?.effort || ''"
          @update:model-value="setEffort(id, $event)"
        />
      </div>
      <p v-if="!filtered.length">没有匹配的模型</p>
    </div>
    <div v-if="!all.length && !warning && !manual" class="picker-tip">
      {{
        draft.kind === 'codex'
          ? '从本机 Codex 获取可用模型。'
          : '填写连接信息后，获取模型列表并勾选需要的模型。'
      }}
      <small>如果服务商未开放模型列表，可在下方手动填写。</small>
    </div>
    <small v-if="selected.length"
      >未声明档位的模型会显示通用选项。不确定时请保留「服务商默认」。</small
    >
    <button class="manual" :aria-expanded="manual" @click="manual = !manual">
      <ChevronDown />手动填写模型 ID
    </button>
    <label v-if="manual"
      >模型名称（多个用逗号分隔）<input v-model="text" placeholder="填写服务商提供的模型 ID"
    /></label>
  </div>
</template>
<style scoped>
.model-picker {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.ws .model-picker button {
  font-size: 13px;
  padding: 7px 10px;
}
.model-picker .get-models {
  background: var(--selected);
  color: var(--aqua);
}
.picker-tip {
  border: 1px dashed var(--stroke);
  border-radius: 12px;
  background: var(--sidebar);
  color: var(--ink);
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 8px;
  min-height: 142px;
  font-size: 14px;
  padding: 16px;
}
.ws .model-picker input[type='search'] {
  padding: 7px 10px;
  width: 100px;
}
.model-list {
  max-height: clamp(140px, calc(100vh - 595px), 300px);
  overflow: auto;
  scrollbar-width: thin;
  border: 1px solid var(--stroke);
  border-radius: 11px;
  background: var(--sidebar);
}
.model-list .ws-line,
.model-list p {
  padding: 5px 14px;
}
.model-heading {
  position: sticky;
  top: 0;
  background: var(--raised);
  z-index: 1;
}
.model-row + .model-row {
  border-top: 1px solid var(--stroke);
}
.model-row label {
  overflow-wrap: anywhere;
}
.model-picker .manual {
  color: var(--aqua);
  align-self: flex-start;
}
.manual[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
.model-picker strong small {
  display: inline;
  margin-left: 6px;
}
</style>
