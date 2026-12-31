<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { Boxes, Layers, RefreshCw, Search, Terminal, Trash2 } from 'lucide-vue-next'
import { connectionCategory, groups } from './categories'
import { modelErrors, syncCodex, syncing } from './codexModels'
import { data, type Connection } from './state'

defineProps<{ busy: boolean }>()
const emit = defineEmits<{
  edit: [connection: Connection]
  remove: [id: number]
  test: [id: number, model: string, tools: boolean]
}>()
const types: Record<string, string> = {
  codex: '本机 Codex',
  chat: 'Chat Completions',
  responses: 'Responses',
}
const active = ref(''),
  search = ref(''),
  filter = ref('')
const chosen = ref<Record<number, string>>({})
const categories = computed(() => groups(data.connections, connectionCategory))
const selected = computed(() => categories.value.find((g) => g.label === active.value))
const visible = computed(() =>
  (selected.value?.items ?? data.connections).filter(
    (c) =>
      (!filter.value || (filter.value === 'off' ? !c.enabled : c.kind === filter.value)) &&
      [c.name, c.url, c.source_app, connectionCategory(c), ...c.models]
        .join(' ')
        .toLowerCase()
        .includes(search.value.trim().toLowerCase()),
  ),
)
const model = (c: Connection) =>
  c.models.includes(chosen.value[c.id]) ? chosen.value[c.id] : c.models[0]
onMounted(() => {
  for (const c of data.connections) void syncCodex(c)
})
</script>
<template>
  <div v-if="!data.connections.length" class="ws-empty">尚未添加 AI 接口</div>
  <div v-else class="connection-browser">
    <div class="connection-groups" role="navigation" aria-label="接口分类">
      <button :class="{ chosen: !selected }" :aria-pressed="!selected" @click="active = ''">
        <Layers />全部接口<small>{{ data.connections.length }}</small>
      </button>
      <button
        v-for="g in categories"
        :key="g.label"
        :class="{ chosen: selected === g }"
        :aria-pressed="selected === g"
        @click="active = g.label"
      >
        <component :is="g.label === 'Codex' ? Terminal : Boxes" />{{ g.label
        }}<small>{{ g.items.length }}</small>
      </button>
    </div>
    <section>
      <div class="ws-line search">
        <Search /><input
          type="search"
          class="grow"
          aria-label="查找接口"
          placeholder="搜索接口、地址或模型"
          v-model="search"
        />
        <select v-model="filter" aria-label="筛选接口">
          <option value="">全部类型</option>
          <option v-for="(label, kind) in types" :key="kind" :value="kind">{{ label }}</option>
          <option value="off">已停用</option>
        </select>
      </div>
      <div class="results">
        <div v-if="!visible.length" class="ws-empty">没有匹配的接口</div>
        <div v-for="c in visible" :key="c.id" class="ws-entry">
          <div class="grow">
            <strong>{{ c.name }}</strong>
            <p>{{ types[c.kind] }} · {{ c.url || '跟随本机登录' }}</p>
            <small v-if="c.source_app || c.hasSecret">{{
              [c.source_app && 'CC Switch · ' + c.source_app, c.hasSecret && '密钥 ••••••••']
                .filter(Boolean)
                .join('　')
            }}</small>
            <div v-if="c.enabled" class="ws-line model-line">
              <select
                class="model-test"
                aria-label="测试模型"
                :value="model(c)"
                @change="chosen[c.id] = ($event.target as HTMLSelectElement).value"
              >
                <option v-for="m in c.models" :key="m" :value="m">
                  {{ m === 'default' && c.kind === 'codex' ? '跟随本机默认模型' : m }}
                </option>
              </select>
              <button
                v-if="c.kind === 'codex'"
                class="sync"
                :disabled="busy || syncing.has(c.id)"
                @click="syncCodex(c, true)"
              >
                <RefreshCw />{{ syncing.has(c.id) ? '获取中…' : '刷新模型' }}
              </button>
            </div>
            <small v-else>已停用</small>
            <small class="danger" role="alert" v-if="c.kind === 'codex' && modelErrors.has(c.id)"
              >{{ modelErrors.get(c.id) }}。可重试或在编辑中手动填写。</small
            >
          </div>
          <div class="actions">
            <template v-if="c.enabled">
              <button :disabled="busy" @click="emit('test', c.id, model(c), false)">
                测试连接
              </button>
              <button :disabled="busy" @click="emit('test', c.id, model(c), true)">测试工具</button>
            </template>
            <button :disabled="busy" @click="emit('edit', c)">编辑</button>
            <button :disabled="busy" class="danger" title="删除" @click="emit('remove', c.id)">
              <Trash2 />
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
<style scoped>
.connection-browser {
  display: grid;
  grid-template-columns: 184px minmax(0, 1fr);
  height: clamp(265px, calc(100vh - 350px), 490px);
  border: 1px solid var(--stroke);
  border-radius: 14px;
  overflow: hidden;
}
.connection-groups,
.results {
  padding: 12px;
  overflow: auto;
  scrollbar-width: thin;
}
.connection-groups {
  background: var(--sidebar);
  border-right: 1px solid var(--stroke);
}
.connection-groups button {
  width: 100%;
  justify-content: flex-start;
  padding: 10px;
  font-size: 13px;
  margin-bottom: 5px;
}
.connection-groups button.chosen {
  background: var(--selected);
}
.connection-groups small {
  margin-left: auto;
}
section {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  min-height: 0;
}
.search {
  padding: 10px 14px;
  border-bottom: 1px solid var(--stroke);
}
.search select {
  width: auto;
}
.ws-entry + .ws-entry {
  margin-top: 10px;
}
.ws-entry .grow {
  min-width: 0;
  overflow-wrap: anywhere;
}
.model-line {
  margin-top: 8px;
  justify-content: flex-start;
  gap: 5px;
}
.model-line select {
  width: 100%;
  min-width: 0;
  padding: 7px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  max-width: 240px;
}
.ws-entry button {
  padding: 8px;
  font-size: 13px;
}
.sync {
  color: var(--aqua);
}
@media (max-width: 1050px) {
  .connection-browser {
    grid-template-columns: 162px minmax(0, 1fr);
  }
  .actions {
    max-width: 148px;
  }
}
</style>
