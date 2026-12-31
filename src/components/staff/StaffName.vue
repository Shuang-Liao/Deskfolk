<script setup lang="ts">
import { useId } from 'vue'
import { Dices } from 'lucide-vue-next'
import { tr } from '../../i18n'

const props = defineProps<{ people: { name: string }[]; maxlength: number; saving: boolean }>()
const name = defineModel<string>({ required: true })
const id = useId()
const surnames =
  '陈林张王李赵刘沈周苏顾陆许唐宋韩吴杨方叶程何孙杜谢江郑徐黄胡高潘魏梁白夏钟罗冯朱马萧秦姜邓袁丁蒋姚邵齐孟易乔严范余温'
const givenNames = (
  '晨 澄 朗 予 宁 悦 安 然 禾 远 川 晴 岚 霖 昕 瑾 皓 航 彤 凡 琪 玥 睿 静 ' +
  '知夏 星野 心怡 亦辰 语桐 书言 一鸣 沐阳 思远 清和 若溪 博文 舒然 映雪 雨桐 子墨 ' +
  '明轩 佳宁 云帆 嘉禾 以安 乐言 星澜 锦程 南乔 景行 文博 思齐 时雨 予涵 清越 念初'
).split(' ')

function randomize() {
  const used = new Set(props.people.map((p) => p.name.trim()))
  used.add(name.value.trim())
  const count = surnames.length * givenNames.length
  const start = Math.floor(Math.random() * count)
  for (let i = 0; i < count; i++) {
    const index = (start + i) % count
    const candidate =
      surnames[Math.floor(index / givenNames.length)] + givenNames[index % givenNames.length]
    if (!used.has(candidate)) {
      name.value = candidate
      return
    }
  }
}
</script>

<template>
  <div class="staff-name">
    <label :for="id">{{ tr('姓名') }}</label>
    <div class="name-row">
      <input :id="id" v-model="name" :maxlength="maxlength" :placeholder="tr('输入员工姓名')" />
      <button type="button" :disabled="saving" :title="tr('随机姓名')" @click="randomize">
        <Dices />{{ tr('随机姓名') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.staff-name {
  min-width: 0;
}
.name-row {
  display: flex;
  margin-top: 8px;
  gap: 6px;
}
.name-row button {
  flex: none;
  padding: 6px 9px;
  gap: 5px;
  font-size: 13px;
  color: var(--aqua, var(--mint));
  background: var(--highlight, #ffffff0a);
  border: 1px solid var(--stroke, var(--border));
  white-space: nowrap;
}
.name-row button:hover {
  border-color: currentColor;
}
.name-row svg {
  width: 16px;
  height: 16px;
}
</style>
