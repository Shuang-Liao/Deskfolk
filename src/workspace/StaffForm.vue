<script setup lang="ts">
import { ref, computed, reactive, nextTick } from 'vue'
import { UserRound, TextQuote, BookOpen, Blocks, Check, ChevronRight } from 'lucide-vue-next'
import { roster } from '../constants/people'
import { call, clone, data, error, refresh, templates, toast, type Employee } from './state'
import { useCodexModels } from './codexModels'
import EffortSelect from './EffortSelect.vue'
import Assignments from './Assignments.vue'
import StaffName from '../components/staff/StaffName.vue'
import { skillCategory, toolCategory } from './categories'
const props = defineProps<{ employee?: Employee }>()
const emit = defineEmits<{ done: [] }>()
const options = computed(() =>
  data.connections.filter((c) => c.enabled || c.id === props.employee?.connection),
)
const draft = reactive<Employee>(
  props.employee
    ? clone(props.employee)
    : {
        id: 0,
        name: '',
        role: '',
        style: 0,
        model: '',
        effort: '',
        prompt: '',
        connection: null,
        skills: [],
        grants: [],
      },
)
const selectedConnection = computed(() => options.value.find((c) => c.id === draft.connection))
useCodexModels(selectedConnection)
const models = computed(() => selectedConnection.value?.models || [])
function switchConnection() {
  draft.model = models.value[0] || ''
  draft.effort = ''
}
const template = ref(-1),
  saving = ref(false)
const suggestion = computed(() => templates[template.value])
function apply() {
  if (draft.prompt && !window.confirm('替换草稿中的岗位和提示词？已选技能和工具保持不变。')) {
    template.value = -1
    return
  }
  draft.role = suggestion.value?.role || ''
  draft.prompt = suggestion.value?.prompt || ''
}
const tabs = [
  { label: '基础信息', icon: UserRound },
  { label: '提示词', icon: TextQuote },
  { label: 'Skill', icon: BookOpen },
  { label: 'MCP', icon: Blocks },
]
const active = ref(0),
  tabbar = ref<HTMLElement>()
const skills = computed(() =>
  data.skills.map((s) => ({
    ...s,
    category: skillCategory(s),
    badge: data.copies.some((c) => c.employee === draft.id && c.skill === s.id)
      ? '员工专属'
      : (suggestion.value || templates.find((t) => t.role === draft.role))?.skills.includes(s.name)
        ? '岗位推荐'
        : '',
  })),
)
const tools = computed(() =>
  data.servers.flatMap((server) =>
    server.tools.map((t) => ({
      ...t,
      id: server.id + ':' + t.name,
      server,
      category: toolCategory(t),
      badge: server.trusted.includes(t.name) ? '可信只读' : '逐次确认',
    })),
  ),
)
const missing = computed(() =>
  !draft.name
    ? '请填写姓名'
    : !draft.role
      ? '请填写岗位'
      : draft.connection != null && !models.value.includes(draft.model)
        ? '请选择模型'
        : !draft.prompt.trim()
          ? '请填写专属提示词'
          : '',
)
function switchTab(i: number, focus = false) {
  active.value = (i + tabs.length) % tabs.length
  if (focus) nextTick(() => tabbar.value?.querySelectorAll('button')[active.value].focus())
}
async function save() {
  saving.value = true
  try {
    await call('saveStaff', draft)
    await refresh()
    toast(draft.id ? '员工配置已更新' : '员工已入职，工位已创建')
    emit('done')
  } catch (e) {
    error(e)
  } finally {
    saving.value = false
  }
}
</script>
<template>
  <div class="editor">
    <div
      ref="tabbar"
      class="employee-tabs"
      role="tablist"
      aria-label="员工配置"
      @keydown.left.prevent="switchTab(active - 1, true)"
      @keydown.right.prevent="switchTab(active + 1, true)"
    >
      <button
        v-for="(tab, i) in tabs"
        :id="'employee-tab-' + i"
        :key="tab.label"
        role="tab"
        :aria-selected="active === i"
        :tabindex="active === i ? 0 : -1"
        :aria-controls="'employee-panel-' + i"
        @click="switchTab(i)"
      >
        <component :is="tab.icon" />{{ tab.label
        }}<b v-if="i > 1">{{ i === 2 ? draft.skills.length : draft.grants.length }}</b>
      </button>
    </div>
    <div
      class="employee-content"
      :id="'employee-panel-' + active"
      role="tabpanel"
      :aria-labelledby="'employee-tab-' + active"
      :key="active"
    >
      <template v-if="active === 0">
        <div class="ws-grid">
          <label
            >创建方式<select v-model="template" @change="apply">
              <option :value="-1">{{ employee ? '当前配置 / 自定义' : '完全自定义' }}</option>
              <option v-for="(t, i) in templates" :key="t.role" :value="i">{{ t.role }}模板</option>
            </select></label
          >
          <label
            >人物形象<select v-model="draft.style">
              <option v-for="(person, i) in roster" :key="i" :value="i">
                {{ String(i + 1).padStart(2, '0') }} · {{ person[3] }} ·
                {{
                  [
                    '珊瑚红',
                    '靛蓝',
                    '紫罗兰',
                    '湖绿',
                    '橙色',
                    '深灰蓝',
                    '天蓝',
                    '松绿',
                    '玫红',
                    '岩灰',
                    '青绿',
                    '琥珀黄',
                  ][i]
                }}
              </option>
            </select></label
          >
          <StaffName
            v-model.trim="draft.name"
            :people="data.staff"
            :maxlength="30"
            :saving="saving"
          />
          <label
            >岗位<input v-model.trim="draft.role" maxlength="60" placeholder="例如，产品经理"
          /></label>
          <label
            >默认接口（可选）<select v-model="draft.connection" @change="switchConnection">
              <option :value="null">暂不配置 AI</option>
              <option v-for="c in options" :key="c.id" :value="c.id" :disabled="!c.enabled">
                {{ c.name }}{{ c.enabled ? '' : '（已停用）' }}
              </option>
            </select></label
          >
          <label
            >默认模型<select
              v-model="draft.model"
              @change="draft.effort = ''"
              :disabled="
                !draft.connection || !options.find((c) => c.id === draft.connection)?.enabled
              "
            >
              <option v-if="!draft.connection" value="">请先选择默认接口</option>
              <option v-for="m in models" :key="m" :value="m">
                {{
                  m === 'default' && selectedConnection?.kind === 'codex' ? '跟随本机默认模型' : m
                }}
              </option>
            </select></label
          >
        </div>
        <div class="ws-line employee-effort" v-if="draft.model && selectedConnection">
          <small>默认推理档位</small>
          <EffortSelect
            label="员工默认推理档位"
            fallback="跟随接口设置"
            v-model="draft.effort"
            :kind="selectedConnection.kind"
            :url="selectedConnection.url"
            :info="selectedConnection.preferences[draft.model]"
          />
        </div>
        <p v-if="!options.length" class="hint-text">
          可先保存员工，稍后在顶部「AI 接口」中添加或导入服务。
        </p>
        <p v-if="suggestion" class="hint-text">
          <Check />已填入{{ suggestion.role }}提示词，可在其他标签页继续调整。
        </p>
      </template>
      <template v-else-if="active === 1">
        <div class="ws-line">
          <strong>专属提示词</strong><small>{{ draft.prompt.length }} / 32000</small>
        </div>
        <textarea
          aria-label="专属提示词"
          v-model="draft.prompt"
          class="instructions"
          maxlength="32000"
          placeholder="描述岗位职责、工作方法、注意事项和交付格式…"
        ></textarea>
        <p>这段提示词会随员工保存，在普通对话和项目工作中生效。</p>
      </template>
      <template v-else>
        <Assignments v-if="active === 2" v-model="draft.skills" :items="skills" />
        <template v-else>
          <div v-if="!data.servers.length" class="ws-empty">
            <Blocks /><strong>还没有 MCP 服务</strong>
            <p>可先保存员工，再到顶部「MCP 服务」添加连接并返回授权。</p>
          </div>
          <Assignments v-else v-model="draft.grants" :items="tools" :servers="data.servers" />
        </template>
      </template>
    </div>
    <div class="employee-actions">
      <button
        class="required"
        v-if="missing"
        @click="switchTab(missing.includes('提示词') ? 1 : 0)"
      >
        {{ missing }}<ChevronRight />
      </button>
      <button @click="emit('done')">取消</button>
      <button class="ws-primary" :disabled="saving || !!missing" @click="save">
        {{ employee ? '保存修改' : '保存并入职' }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.editor {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}
.employee-tabs,
.employee-actions {
  display: flex;
  align-items: center;
  padding: 0 22px;
  flex: none;
}
.employee-tabs {
  border-bottom: 1px solid var(--stroke);
  gap: 8px;
}
.employee-tabs button {
  flex: 1;
  padding: 15px 4px;
  gap: 6px;
  border-radius: 0;
  color: var(--dim);
  border-bottom: 2px solid transparent;
}
.employee-tabs button[aria-selected='true'] {
  color: var(--aqua);
  border-color: var(--aqua);
}
.employee-tabs b {
  font-size: 11px;
  line-height: 18px;
  min-width: 18px;
  border-radius: 6px;
  background: var(--highlight);
}
.employee-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 25px 26px;
  scrollbar-width: thin;
  user-select: text;
}
.employee-content .ws-grid {
  gap: 23px 18px;
}
.employee-actions {
  border-top: 1px solid var(--stroke);
  padding-block: 16px;
  gap: 10px;
  justify-content: flex-end;
  background: var(--sidebar);
}
.employee-actions .required {
  margin-right: auto;
  color: var(--aqua);
  padding: 6px 0;
  font-size: 13px;
}
.instructions {
  height: calc(100% - 76px);
  min-height: 200px;
  resize: none;
  margin: 12px 0;
}
.employee-effort {
  margin-top: 16px;
}
.hint-text {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 22px;
  color: var(--aqua);
}
.ws-empty svg {
  height: 34px;
  width: 34px;
}
</style>
