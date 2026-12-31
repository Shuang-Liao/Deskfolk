<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  FolderOpen,
  RefreshCw,
  Search,
  ChevronDown,
  Check,
  Plug,
  Layers,
  Terminal,
  Boxes,
} from 'lucide-vue-next'
import { call, refresh, toast } from './state'
type Source = { key: string; name: string; app: string; current: boolean; official: boolean }
type Candidate = Source & { kind: string; url: string; models: string[]; duplicate: boolean }
type Entry = Source & {
  kind: string
  url: string
  model: string
  duplicate: boolean
  reason: string
  checked: boolean
  expanded: boolean
}
const emit = defineEmits<{ done: []; busy: [value: boolean] }>()
const items = ref<Entry[]>([]),
  busy = ref(false),
  warning = ref(''),
  active = ref(''),
  query = ref('')
watch(busy, (value) => emit('busy', value))
const apps = computed(() =>
  [...new Set(items.value.map((c) => c.app))].map((name) => ({
    name,
    count: items.value.filter((c) => c.app === name).length,
    selected: items.value.filter((c) => c.app === name && c.checked).length,
  })),
)
const visible = computed(() =>
  items.value.filter(
    (c) =>
      (!active.value || active.value === c.app) &&
      [c.app, c.name, c.url, c.model]
        .join(' ')
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
)
const chosen = computed(() => items.value.filter((c) => c.checked))
const editable = computed(() => visible.value.filter((c) => !c.reason && !c.duplicate))
const allChecked = computed(
  () => editable.value.length > 0 && editable.value.every((c) => c.checked),
)
const types: Record<string, string> = {
  codex: '本机登录',
  responses: 'Responses',
  chat: 'Chat Completions',
}
async function scan(choose = false) {
  if (chosen.value.length && !confirm('重新扫描将清除尚未导入的选择，继续？')) return
  busy.value = true
  warning.value = ''
  try {
    const r = await call<{
      items: Candidate[]
      unavailable: (Source & { reason: string })[]
    } | null>('ccScan', { choose })
    if (!r) return
    items.value = [
      ...r.items.map((c) => ({
        ...c,
        checked: false,
        expanded: !c.models.length,
        reason: '',
        model: c.models.join(', '),
      })),
      ...r.unavailable.map((c) => ({
        ...c,
        checked: false,
        expanded: false,
        duplicate: false,
        kind: '',
        url: '',
        model: '',
      })),
    ]
    query.value = ''
    active.value = r.items.find((c) => c.app === 'Codex')?.app || r.items[0]?.app || ''
  } catch (e) {
    items.value = []
    warning.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
function switchApp(name: string) {
  query.value = ''
  active.value = name
}
function toggleAll() {
  const select = !allChecked.value
  for (const c of editable.value) c.checked = select
}
async function save() {
  busy.value = true
  try {
    const selected = chosen.value.map((c) => ({
      key: c.key,
      models: c.model
        .split(/[,，]/)
        .map((m) => m.trim())
        .filter(Boolean),
    }))
    const ids = await call<number[]>('ccImport', { selected })
    await refresh()
    toast('已导入 ' + ids.length + ' 个接口，可分别测试模型和工具调用')
    emit('done')
  } catch (e) {
    warning.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
onMounted(() => scan())
</script>
<template>
  <div class="ws-line cc-toolbar">
    <p class="grow">只读扫描本机供应商，勾选后可核对模型。</p>
    <button :disabled="busy" @click="scan()"><RefreshCw />重新扫描</button>
    <button :disabled="busy" @click="scan(true)"><FolderOpen />选择数据目录</button>
  </div>
  <p role="alert" v-if="warning" class="danger">{{ warning }}</p>
  <div v-if="items.length" class="cc-browser">
    <div role="navigation" aria-label="来源应用" class="cc-apps">
      <button :class="{ chosen: !active }" @click="switchApp('')">
        <Layers />全部应用<small>{{ items.length }}</small>
      </button>
      <button
        v-for="app in apps"
        :key="app.name"
        :class="{ chosen: active === app.name }"
        @click="switchApp(app.name)"
      >
        <component :is="app.name === 'Codex' ? Terminal : Boxes" />{{ app.name }}
        <small>{{ app.selected ? app.selected + ' / ' : '' }}{{ app.count }}</small>
      </button>
    </div>
    <section class="cc-content">
      <div class="ws-line cc-search">
        <strong>{{ active || '全部应用' }}</strong>
        <div class="search grow">
          <Search /><input
            type="search"
            aria-label="搜索供应商"
            placeholder="搜索供应商或模型"
            v-model="query"
          />
        </div>
        <button :disabled="busy || !editable.length" @click="toggleAll">
          {{ allChecked ? '取消全选' : '全选可导入项' }}
        </button>
      </div>
      <div class="cc-results">
        <article v-for="c in visible" :key="c.key" :class="{ marked: c.checked }">
          <div class="ws-line">
            <label class="ws-choice grow">
              <input
                type="checkbox"
                v-model="c.checked"
                :disabled="busy || c.duplicate || !!c.reason"
              />
              <span class="grow">
                <span class="provider"
                  ><strong>{{ c.name }}</strong
                  ><em v-if="c.official">官方</em><em v-if="!active">{{ c.app }}</em></span
                >
                <small v-if="c.reason">{{ c.reason }}</small>
                <small v-else
                  >{{ types[c.kind] }} ·
                  {{ c.kind === 'codex' ? '跟随本机当前登录' : c.url }}</small
                >
              </span>
            </label>
            <small v-if="c.current" class="current">● 使用中</small>
            <em v-if="c.duplicate">已导入</em>
            <button
              v-else-if="!c.reason"
              class="models"
              @click="c.expanded = !c.expanded"
              :aria-expanded="c.expanded"
            >
              {{
                c.model.trim()
                  ? c.model.split(/[,，]/).filter((m) => m.trim()).length + ' 个模型'
                  : '填写模型'
              }}<ChevronDown />
            </button>
          </div>
          <label v-if="c.expanded && !c.duplicate" class="cc-models"
            >模型名称（多个用逗号分隔）
            <input v-model="c.model" :disabled="busy" placeholder="填写模型 ID" />
          </label>
        </article>
        <p v-if="!visible.length" class="ws-empty">没有匹配的供应商</p>
      </div>
    </section>
  </div>
  <p v-else-if="!warning" class="ws-empty">
    {{ busy ? '正在读取 CC Switch…' : '该目录中没有供应商' }}
  </p>
  <p class="help">
    <Plug />「使用中」来自 CC Switch。仅导入所选连接，不切换供应商，不复制路由、聚合规则或登录令牌。
  </p>
  <div class="ws-foot">
    <small class="grow">已选择 {{ chosen.length }} 个接口 · API Key 仅在本机加密保存</small>
    <button :disabled="busy" @click="emit('done')">返回</button>
    <button
      class="ws-primary"
      :disabled="
        busy || !chosen.length || chosen.some((c) => !c.model.replace(/[,，]/g, '').trim())
      "
      @click="save"
    >
      <Check />导入所选接口
    </button>
  </div>
</template>
<style scoped>
.cc-browser {
  display: grid;
  grid-template-columns: 202px minmax(0, 1fr);
  height: clamp(230px, calc(100vh - 460px), 415px);
  border: 1px solid var(--stroke);
  border-radius: 14px;
  overflow: hidden;
}
.cc-apps,
.cc-results {
  overflow: auto;
  scrollbar-width: thin;
  padding: 12px;
  scrollbar-color: var(--scroll) transparent;
}
.cc-apps {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 5px;
  background: var(--sidebar);
  border-right: 1px solid var(--stroke);
}
.cc-apps button {
  transition: none;
  justify-content: flex-start;
  font-size: 13px;
  padding: 10px;
}
.cc-apps small {
  margin-left: auto;
}
.cc-apps button.chosen {
  background: var(--selected);
}
.cc-content {
  display: flex;
  min-height: 0;
  flex-direction: column;
  background: var(--sidebar);
}
.cc-search {
  border-bottom: 1px solid var(--stroke);
  padding: 10px 14px;
  gap: 14px;
}
.search {
  position: relative;
  max-width: 310px;
  margin-left: auto;
}
.search svg {
  position: absolute;
  top: 11px;
  left: 11px;
  color: var(--dim);
}
.search input {
  padding: 7px 12px 7px 34px;
}
.cc-search button,
.ws button.models {
  font-size: 12px;
  padding: 6px 8px;
  color: var(--dim);
}
.cc-search button {
  color: var(--aqua);
}
.cc-results article {
  border-radius: 10px;
  padding: 9px 12px;
  background: #ffffff05;
  border: 1px solid var(--stroke);
}
article + article {
  margin-top: 9px;
}
.cc-results article.marked {
  background: var(--highlight);
  border-color: var(--aqua);
}
.cc-results .current {
  color: var(--aqua);
  font-size: 12px;
  white-space: nowrap;
}
.provider,
.help {
  display: flex;
  align-items: center;
  gap: 8px;
}
.provider {
  flex-wrap: wrap;
  color: var(--ink);
  font-size: 14px;
}
em {
  font-size: 11px;
  background: var(--raised);
  padding: 1px 6px;
  border-radius: 5px;
  color: var(--dim);
  font-style: normal;
}
.models[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
.cc-models {
  margin: 8px 0 5px 26px;
}
.cc-models input {
  padding: 8px;
}
.help svg {
  flex: none;
}
</style>
