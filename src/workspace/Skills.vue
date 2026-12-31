<script setup lang="ts">
import { ref, computed } from 'vue'
import { groups, skillCategory } from './categories'
import CategoryEditor from './CategoryEditor.vue'
import { FolderInput, Download, ChevronRight } from 'lucide-vue-next'
import { call, data, refresh, error, toast, type Skill } from './state'
const link = ref(''),
  busy = ref(false),
  choices = ref<string[]>([]),
  selection = ref(''),
  employee = ref(0)
type SkillDetails = Skill & { dependencies: string[]; own: boolean; body: string; files: string[] }
const selected = ref<SkillDetails>()
const library = computed(() => groups(data.skills, skillCategory))
const current = computed(() => data.skills.find((s) => s.id === selected.value?.id))
function resetChoices() {
  choices.value = []
  selection.value = ''
}
function viewSkill(id: number) {
  employee.value = 0
  load(id)
}
async function load(id: number) {
  try {
    selected.value = await call<SkillDetails>('skill', { id, employee: employee.value })
  } catch (e) {
    error(e)
  }
}
async function save(reset = false) {
  if (!selected.value || !employee.value) return
  if (reset && !confirm('放弃专属修改，恢复公共版？')) return
  try {
    const id = selected.value.id
    await call('customize', { id, employee: employee.value, body: selected.value.body, reset })
    await refresh()
    await load(id)
    toast(reset ? '已恢复公共版' : '已保存员工专属副本')
  } catch (e) {
    error(e)
  }
}
async function install(local: boolean) {
  busy.value = true
  try {
    const result = await call<{ choices?: string[]; cancelled?: boolean; name?: string }>(
      'import',
      local ? {} : { link: link.value, selection: selection.value },
    )
    if (result.choices) {
      choices.value = result.choices
      selection.value = result.choices[0]
      return
    }
    if (!result.cancelled) {
      await refresh()
      toast('已导入 ' + result.name + '，请在员工配置中启用')
      link.value = ''
      resetChoices()
    }
  } catch (e) {
    error(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="ws-body">
    <template v-if="!selected">
      <div class="ws-line">
        <input
          class="grow"
          placeholder="粘贴 GitHub 仓库或技能目录链接"
          v-model.trim="link"
          @input="resetChoices"
        /><button class="ws-primary" :disabled="busy || !link" @click="install(false)">
          <Download />{{ busy ? '读取中…' : 'GitHub 导入' }}</button
        ><button :disabled="busy" @click="install(true)"><FolderInput />本地导入</button>
      </div>
      <label v-if="choices.length"
        >选择技能子目录后再次点击导入<select v-model="selection">
          <option v-for="choice in choices" :key="choice">{{ choice }}</option>
        </select></label
      >
      <p>导入包含 SKILL.md 的目录。导入或更新不会运行脚本，也不会授予工具权限。</p>
      <details v-for="group in library" :key="group.label" open class="ws-category">
        <summary>{{ group.label }} · {{ group.items.length }}</summary>
        <div class="ws-entry" v-for="s in group.items" :key="s.id">
          <div class="grow">
            <strong>{{ s.name }}</strong>
            <p>{{ s.description }}</p>
            <small>{{ s.source.split('/tree/')[0] }} · {{ s.version.slice(0, 8) }}</small>
          </div>
          <button @click="viewSkill(s.id)">详情与定制<ChevronRight /></button>
        </div>
      </details>
    </template>
    <template v-else>
      <div class="ws-line">
        <button @click="selected = undefined">‹ 返回技能库</button
        ><strong>{{ selected.name }}</strong>
      </div>
      <CategoryEditor
        v-if="current"
        type="skill"
        :item="current"
        :current="skillCategory(current)"
      />
      <p>{{ selected.source }} · {{ selected.version.slice(0, 8) }}</p>
      <details>
        <summary>文件清单与依赖 · {{ selected.files.length }}</summary>
        <p v-for="warning in selected.dependencies" :key="warning">{{ warning }}</p>
        <p v-for="file in selected.files" :key="file">{{ file }}</p>
      </details>
      <label
        >选择已启用该技能的员工<select v-model="employee" @change="load(selected.id)">
          <option :value="0">公共版 · 只读</option>
          <option
            v-for="p in data.staff.filter((p) => p.skills.includes(selected!.id))"
            :key="p.id"
            :value="p.id"
          >
            {{ p.name }} · {{ p.role }}
          </option>
        </select></label
      >
      <label
        >{{ selected.own ? '专属副本' : '技能内容' }} · SKILL.md<textarea
          class="ws-source"
          v-model="selected.body"
          rows="13"
          :readonly="!employee"
        ></textarea>
      </label>
      <div class="ws-foot" v-if="employee">
        <button v-if="selected.own" @click="save(true)">恢复公共版</button
        ><button class="ws-primary" @click="save()">保存专属副本</button>
      </div>
    </template>
  </div>
</template>
