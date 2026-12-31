<script setup lang="ts" generic="T extends string | number">
import { ref, computed, watch } from 'vue'
import { Search, ChevronDown } from 'lucide-vue-next'
import { groups, serverCategory, servicePurpose, toolPurpose } from './categories'
import type { Server } from './state'

const props = defineProps<{
  items: {
    id: T
    name: string
    description: string
    category: string
    badge: string
    server?: Server
  }[]
  servers?: Server[]
}>()
const selected = defineModel<T[]>({ required: true })
const query = ref(''),
  category = ref(''),
  service = ref(0),
  onlySelected = ref(false)
const filters = ref<HTMLElement>()
watch([query, category, service, onlySelected], () => {
  filters.value?.parentElement?.scrollTo({ top: 0 })
})
const services = computed(() => groups(props.servers || [], serverCategory))
const byService = computed(() =>
  props.items.filter((i) => !service.value || i.server?.id === service.value),
)
const categories = computed(() => groups(byService.value, (i) => i.category))
// Group grants by service ID, even when two connections have the same name.
const sections = computed(() => {
  if (!props.servers)
    return categories.value.map((g) => ({ ...g, key: g.label, server: undefined, purpose: '' }))
  const map = new Map<number, { label: string; server: Server; items: typeof props.items }>()
  for (const item of byService.value) {
    if (!item.server) continue
    const key = item.server.id
    if (!map.has(key)) map.set(key, { label: item.server.name, server: item.server, items: [] })
    map.get(key)!.items.push(item)
  }
  return [...map.entries()].map(([key, group]) => ({
    key,
    ...group,
    purpose: servicePurpose(group.server),
  }))
})
const initialGroups = new Set<number | string>(
  sections.value
    .filter((g) => g.items.some((i) => selected.value.includes(i.id) || i.badge === '岗位推荐'))
    .map((g) => g.key),
)
if (!initialGroups.size && sections.value[0]?.items.length <= 5)
  initialGroups.add(sections.value[0].key)
const results = computed(() => {
  const term = query.value.trim().toLowerCase()
  return sections.value
    .map((g) => {
      const items = g.items.filter(
        (i) =>
          (!category.value || i.category === category.value) &&
          (!onlySelected.value || selected.value.includes(i.id)) &&
          (!term ||
            [
              i.category,
              i.name,
              i.description,
              i.server && toolPurpose(i).title,
              i.server && toolPurpose(i).text,
              i.badge,
              i.server?.name,
              i.server && serverCategory(i.server),
            ]
              .join(' ')
              .toLowerCase()
              .includes(term)),
      )
      return {
        ...g,
        items,
        count: items.filter((i) => selected.value.includes(i.id)).length,
      }
    })
    .filter((g) => g.items.length)
})
function reset() {
  query.value = ''
  category.value = ''
  service.value = 0
  onlySelected.value = false
}
</script>
<template>
  <div ref="filters" class="filters">
    <div class="search-box">
      <Search /><input
        type="search"
        v-model="query"
        :placeholder="servers ? '搜索工具、服务或分类' : '搜索技能、描述或分类'"
      />
    </div>
    <div class="ws-line">
      <select
        v-if="servers"
        class="grow"
        v-model="service"
        aria-label="筛选服务"
        @change="category = ''"
      >
        <option :value="0">全部服务</option>
        <optgroup v-for="group in services" :key="group.label" :label="group.label">
          <option v-for="s in group.items" :key="s.id" :value="s.id">
            {{ s.name }} ({{ s.tools.length }})
          </option>
        </optgroup>
      </select>
      <select class="grow" v-model="category" aria-label="筛选分类">
        <option value="">全部分类 ({{ byService.length }})</option>
        <option v-for="g in categories" :key="g.label" :value="g.label">
          {{ g.label }} ({{ g.items.length }})
        </option>
      </select>
      <label class="ws-chip"><input type="checkbox" v-model="onlySelected" />只看已选</label>
    </div>
  </div>
  <div :key="JSON.stringify([query, category, service, onlySelected])">
    <details
      v-for="g in results"
      :key="g.key"
      :open="
        !!(
          category ||
          query ||
          onlySelected ||
          service ||
          initialGroups.has(g.key) ||
          results.length === 1
        )
      "
      class="assignment"
    >
      <summary>
        <ChevronDown />
        <span v-if="g.server" class="service-heading">
          <strong>{{
            serverCategory(g.server) === '未分类' ? g.label : serverCategory(g.server)
          }}</strong>
          <span
            v-if="serverCategory(g.server) !== '未分类' && serverCategory(g.server) !== g.label"
            >{{ g.label }}</span
          >
          <span class="purpose">{{ g.purpose }}</span>
        </span>
        <template v-else>{{ g.label }}</template>
        <small>{{ g.count }} / {{ g.items.length }} 已选</small>
      </summary>
      <label class="option" v-for="item in g.items" :key="item.id">
        <input type="checkbox" v-model="selected" :value="item.id" />
        <span>
          <template v-if="item.server && toolPurpose(item).title">
            {{ toolPurpose(item).title }} <b>{{ item.name }}</b>
          </template>
          <template v-else>{{ item.name }}</template>
          <em v-if="item.badge">{{ item.badge }}</em>
          <small v-if="item.server" :title="item.description">{{ toolPurpose(item).text }}</small>
          <small v-else-if="item.description">{{ item.description }}</small>
        </span>
      </label>
    </details>
    <div class="ws-empty" v-if="!results.length">
      {{ onlySelected ? '当前范围内没有已选项' : '没有匹配的结果'
      }}<button @click="reset">清除筛选</button>
    </div>
  </div>
  <p class="tip">
    {{
      servers
        ? '只勾选岗位需要的工具。团队任务可单独授权本任务完全访问。'
        : '在技能中心可以给已入职员工定制专属副本。'
    }}
  </p>
</template>
<style scoped>
.filters {
  position: sticky;
  top: -25px;
  z-index: 1;
  background: var(--bg);
  padding: 16px 0;
  margin-top: -16px;
  border-bottom: 1px solid var(--stroke);
}
.filters select {
  padding: 9px 10px;
}
.search-box {
  position: relative;
  margin-bottom: 10px;
}
.search-box svg {
  position: absolute;
  left: 13px;
  top: 14px;
  color: var(--dim);
}
.search-box input {
  padding-left: 40px;
  width: 100%;
}
.assignment {
  border-bottom: 1px solid var(--stroke);
  padding: 5px 0;
}
.assignment[open] {
  padding-bottom: 14px;
}
.assignment summary {
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 650;
  overflow-wrap: anywhere;
  padding: 9px 1px;
}
.assignment summary small {
  margin-left: auto;
  white-space: nowrap;
}
.assignment summary svg {
  flex: none;
}
.service-heading {
  min-width: 0;
  font-size: 14px;
}
.service-heading > span {
  font-weight: 400;
  font-size: 12px;
  color: var(--dim);
  margin-left: 8px;
}
.service-heading .purpose {
  display: block;
  margin: 5px 0 0;
  color: var(--ink);
  font-size: 13px;
  line-height: 1.5;
}
.assignment:not([open]) svg {
  transform: rotate(-90deg);
}
.option {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  border: 1px solid var(--stroke);
  padding: 11px 13px;
  background: #ffffff04;
  border-radius: 10px;
  cursor: pointer;
  overflow-wrap: anywhere;
  color: var(--ink);
  font-weight: 600;
  font-size: 14px;
}
.option + .option {
  margin-top: 8px;
}
.option:hover {
  background: #ffffff0a;
}
.option:has(:checked) {
  border-color: var(--aqua);
  background: var(--highlight);
}
.option input {
  margin-top: 3px !important;
}
.option small {
  display: block;
  margin-top: 4px;
}
.option b {
  color: var(--dim);
  font-weight: 500;
}
.option em {
  font-size: 11px;
  padding: 3px 6px;
  border-radius: 6px;
  color: var(--aqua);
  background: var(--highlight);
  font-style: normal;
  margin-left: 5px;
}
.tip {
  margin-top: 16px;
}
</style>
