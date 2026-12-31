<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { call, data, refresh, error, toast } from './state'
import { categoryNames } from './categories'
const props = defineProps<{
  type: 'skill' | 'server'
  item: { id: number; category: string }
  current: string
}>()
const value = ref(''),
  busy = ref(false)
watch([() => props.item.id, () => props.item.category], () => (value.value = props.item.category), {
  immediate: true,
})
const list = computed(() => 'categories-' + props.type + props.item.id)
const names = computed(() =>
  categoryNames(props.type, props.type === 'skill' ? data.skills : data.servers),
)
async function save() {
  busy.value = true
  try {
    await call('category', { type: props.type, id: props.item.id, category: value.value })
    await refresh()
    toast('已更新分类')
  } catch (e) {
    error(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <form class="ws-line" @submit.prevent="save">
    <label :for="list + '-text'">{{ type === 'skill' ? '技能' : '服务' }}分类</label>
    <input
      class="grow"
      :id="list + '-text'"
      v-model.trim="value"
      maxlength="24"
      :list="list"
      :placeholder="item.category ? '保存后恢复自动分类' : '自动分类 · ' + current"
    />
    <datalist :id="list"><option v-for="name in names" :key="name" :value="name" /></datalist>
    <button type="button" @click="value = ''" :disabled="!value">恢复自动</button>
    <button :disabled="busy || value === item.category">保存分类</button>
  </form>
</template>
