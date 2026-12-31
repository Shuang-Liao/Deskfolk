<script setup lang="ts">
import { ref } from 'vue'
import { FolderPlus, Folder, Check, X } from 'lucide-vue-next'
import { call, data, error, projectName, refresh, toast } from './state'

const busy = ref(false)
async function update(
  op: 'importProjects' | 'activateProject' | 'removeProject',
  id?: number | null,
) {
  if (busy.value) return
  if (
    op === 'removeProject' &&
    !confirm('从项目管理移除该目录？本地文件不会删除，会话保留为只读，重新导入可继续。')
  )
    return
  busy.value = true
  try {
    const result = await call<number[] | undefined>(op, { id })
    if (op === 'importProjects' && !result?.length) return
    await refresh()
    if (op === 'importProjects') toast('项目列表已更新，选择「激活」设为全局项目')
  } catch (e) {
    error(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="ws-body projects">
    <div class="ws-line">
      <p class="grow">所有员工默认使用激活的项目。切换项目后，会话记录分别保留。</p>
      <button class="ws-primary" :disabled="busy" @click="update('importProjects')">
        <FolderPlus />导入项目
      </button>
    </div>
    <p>可多选本机文件夹。项目对话允许员工读取目录中的资料并发给所选模型，写入前需确认。</p>
    <div
      class="ws-entry"
      v-for="p in data.projects"
      :key="p.id"
      :class="{ active: p.id === data.activeProject }"
    >
      <Folder />
      <div class="grow">
        <strong>{{ projectName(p.path) }}</strong>
        <p>{{ p.path }}</p>
      </div>
      <span v-if="p.id === data.activeProject" class="ws-line"><Check />已激活</span>
      <button v-else :disabled="busy" @click="update('activateProject', p.id)">激活</button>
      <button :disabled="busy" title="移除项目" @click="update('removeProject', p.id)">
        <X />
      </button>
    </div>
    <div class="ws-entry" :class="{ active: data.activeProject === null }">
      <div class="grow">
        <strong>普通对话</strong>
        <p>不读取本机项目目录</p>
      </div>
      <span v-if="data.activeProject === null" class="ws-line"><Check />当前默认</span>
      <button v-else :disabled="busy" @click="update('activateProject', null)">取消全局激活</button>
    </div>
  </div>
</template>
<style scoped>
.projects .active {
  background: var(--highlight);
  border-color: var(--aqua);
}
.projects span {
  color: var(--aqua);
  font-size: 13px;
}
.projects .grow {
  overflow-wrap: anywhere;
}
</style>
