<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, Palette } from 'lucide-vue-next'
import { loading, selectedTheme, selectTheme, themeOptions } from '../../composables/themes'
import { town } from '../../composables/town'

const label = computed(() => (town.locale === 'en' ? 'Theme' : '主题'))
const group = computed(() => (town.locale === 'en' ? 'Studio Town' : '工位小镇'))
const selected = computed(() => themeOptions.value.find((item) => item.key === selectedTheme.value))
const studio = computed(() => themeOptions.value.find((item) => item.key === 'studio'))
const towns = computed(() => themeOptions.value.filter((item) => item.key !== 'studio'))
async function change(event: Event) {
  const input = event.target as HTMLSelectElement
  input.blur()
  await selectTheme(input.value)
  input.value = selectedTheme.value
}
</script>

<template>
  <label class="theme-choice" :title="label + ' · ' + selected?.name">
    <Palette />
    <span>{{ label }}</span>
    <b>{{ selected?.name }}</b>
    <ChevronDown />
    <select :value="selectedTheme" :aria-label="label" :disabled="loading" @change="change">
      <option v-if="studio" value="studio">{{ studio.name }}</option>
      <optgroup :label="group">
        <option v-for="item in towns" :key="item.key" :value="item.key">{{ item.name }}</option>
      </optgroup>
    </select>
  </label>
</template>

<style scoped>
.theme-choice {
  display: flex;
  align-items: center;
  position: relative;
  height: 38px;
  padding: 0 11px;
  gap: 8px;
  background: #ffffff09;
  border: 1px solid #bad9ed38;
  border-radius: 9px;
  color: var(--ink,#e6f1f8);
  white-space: nowrap;
  font-size: 13px;
}
.theme-choice:hover,
.theme-choice:focus-within {
  border-color: var(--mint);
}
span {
  color: var(--dim,#bacdda);
}
b {
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 118px;
  font-weight: 600;
}
svg:first-child {
  color: var(--aqua, var(--mint));
}
svg:last-of-type {
  width: 15px;
}
.theme-choice select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  margin: 0;
  color-scheme: dark;
  background:var(--sidebar,#0d2030);
  color:var(--ink,#edf7fc);
}
@media (max-width: 1280px) {
  b {
    max-width: 85px;
  }
  .theme-choice {
    gap: 5px;
    padding-inline: 7px;
  }
}
</style>
