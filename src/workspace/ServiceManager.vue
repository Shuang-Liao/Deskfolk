<script setup lang="ts">
import { ref, computed } from 'vue'
import { groups, serverCategory, toolCategory, servicePurpose, toolPurpose } from './categories'
import CategoryEditor from './CategoryEditor.vue'
import ModelPicker from './ModelPicker.vue'
import type { ModelSettings } from './state'
import CcImport from './CcImport.vue'
import ConnectionList from './ConnectionList.vue'
import { Plus, Trash2, Download } from 'lucide-vue-next'
import { call, clone, data, error, refresh, toast, type Connection, type Server } from './state'
const props = defineProps<{ servers: boolean }>()
const importing = ref(false)
const importBusy = ref(false)
const title = props.servers ? 'MCP 服务' : 'AI 接口'
const presets = [
  {
    name: 'DeepSeek',
    kind: 'chat',
    url: 'https://api.deepseek.com',
    model: '',
  },
  { name: '本机 Codex', kind: 'codex', url: '', model: 'default' },
  { name: 'OpenAI Responses', kind: 'responses', url: 'https://api.openai.com/v1', model: '' },
  { name: 'OpenAI 兼容', kind: 'chat', url: '', model: '' },
]
const picker = ref<InstanceType<typeof ModelPicker>>()
const blank = () => ({
  preferences: {} as Record<string, ModelSettings>,
  id: 0,
  name: '',
  url: '',
  kind: props.servers ? 'http' : 'chat',
  model: '',
  token: '',
  clear: false,
  hasSecret: false,
  enabled: true,
  address: '',
  argsText: '',
  envKey: '',
  tools: [] as Server['tools'],
  trusted: [] as string[],
})
const presetName = ref('')
function usePreset(preset?: (typeof presets)[number]) {
  d.value = { ...blank(), ...preset }
  presetName.value = preset?.name || ''
}
const d = ref(blank()),
  editing = ref(false),
  busy = ref(false)
const list = computed(() => groups(data.servers, serverCategory))
const server = computed(() => data.servers.find((s) => s.id === d.value.id))
const toolGroups = computed(() => groups(d.value.tools, toolCategory))
function edit(item?: Server | Connection) {
  d.value = blank()
  if (item) {
    Object.assign(d.value, clone(item))
    if ('args' in item) d.value.argsText = item.args.join('\n')
    else {
      d.value.enabled = !!item.enabled
      d.value.model = item.models.join(', ')
    }
  } else if (!props.servers) usePreset(presets[0])
  editing.value = true
}
async function task(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
  } catch (e) {
    error(e)
  } finally {
    busy.value = false
  }
}
function startImport() {
  importing.value = true
}
function cancel() {
  importing.value = false
  importBusy.value = false
  editing.value = false
  d.value = blank()
}
function save() {
  return task(async () => {
    const draft = d.value
    const models = draft.model
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
    const old = !props.servers && data.connections.find((c) => c.id === draft.id)
    let detach = false
    if (old) {
      const changed =
        old.kind !== draft.kind ||
        (draft.kind !== 'codex' && old.url !== draft.url.trim().replace(/\/+$/, ''))
      const employees = data.staff.filter(
        (p) => p.connection === draft.id && (changed || !models.includes(p.model)),
      )
      const history = data.threads.filter(
        (t) => t.connection === draft.id && (changed || !models.includes(t.model)),
      )
      if (employees.length || history.length) {
        if (
          !confirm(
            '修改后，' +
              employees.length +
              ' 位员工将清除默认接口，' +
              history.length +
              ' 条历史会话将保留为只读。继续保存？',
          )
        )
          return
        detach = true
      }
    }
    await call(props.servers ? 'saveServer' : 'saveConnection', {
      ...draft,
      models,
      detach,
      args: draft.argsText.split('\n').filter(Boolean),
    })
    await refresh()
    cancel()
    toast(props.servers ? '工具已同步，服务或工具变更后需重新授权' : '接口已保存')
  })
}
function remove(id: number) {
  return task(async () => {
    let message = '删除此' + title + '及本机保存的凭据？'
    if (!props.servers) {
      const employees = data.staff.filter((p) => p.connection === id).length
      const threads = data.threads.filter((t) => t.connection === id).length
      if (employees || threads)
        message +=
          '\n将清除 ' + employees + ' 位员工的默认接口，保留 ' + threads + ' 条只读历史会话。'
    }
    if (!confirm(message)) return
    await call('remove', { type: props.servers ? 'server' : 'connection', id })
    await refresh()
  })
}
function test(id: number, model: string, tools = false) {
  return task(async () => {
    toast(await call<string>('test', { id, tools, model }))
  })
}
const dialogTitle = computed(() => {
  if (props.servers || (!editing.value && !importing.value)) return title
  if (importing.value) return '从 CC Switch 导入'
  return d.value.id ? '编辑 AI 接口' : '手动新增 AI 接口'
})
function back() {
  if (props.servers || (!editing.value && !importing.value)) return false
  if (!busy.value && !importBusy.value) cancel()
  return true
}
defineExpose({ dialogTitle, back })
</script>
<template>
  <div class="ws-body">
    <CcImport v-if="importing" @done="cancel" @busy="importBusy = $event" />
    <template v-else-if="!editing">
      <div class="ws-line">
        <p class="grow">
          {{
            servers
              ? '连接服务后，请在员工配置中逐项授权。'
              : '测试模型回复或工具调用可能消耗少量额度。'
          }}
        </p>
        <button v-if="!servers" :disabled="busy" @click="startImport">
          <Download />从 CC Switch 导入
        </button>
        <button class="ws-primary" :disabled="busy" @click="edit()">
          <Plus />{{ servers ? '添加MCP 服务' : '手动新增' }}
        </button>
      </div>
      <ConnectionList v-if="!servers" :busy="busy" @test="test" @remove="remove" @edit="edit" />
      <template v-else>
        <div v-if="!list.length" class="ws-empty">尚未添加 MCP 服务</div>
        <details v-for="group in list" :key="group.label" open class="ws-category">
          <summary>{{ group.label }} · {{ group.items.length }}</summary>
          <div class="ws-entry" v-for="c in group.items" :key="c.id">
            <div class="grow">
              <strong>{{ c.name }}</strong> <small>{{ c.kind }}</small>
              <p>{{ servicePurpose(c) }}</p>
              <p>{{ c.tools.length }} 项工具 · {{ c.trusted.length }} 项可信只读</p>
              <small v-if="c.hasSecret">密钥 ••••••••</small>
            </div>
            <button :disabled="busy" @click="edit(c)">编辑</button>
            <button :disabled="busy" class="danger" title="删除" @click="remove(c.id)">
              <Trash2 />
            </button>
          </div>
        </details>
      </template>
    </template>
    <template v-else>
      <div v-if="!servers && !d.id" class="ws-wrap presets">
        <small>快速填写</small>
        <button
          v-for="p in presets"
          :key="p.name"
          :class="{ chosen: presetName === p.name }"
          :aria-pressed="presetName === p.name"
          @click="usePreset(p)"
        >
          {{ p.name }}
        </button>
        <button :class="{ chosen: !presetName }" :aria-pressed="!presetName" @click="usePreset()">
          自定义
        </button>
      </div>
      <div :class="servers ? 'passthrough' : 'api-layout'">
        <div :class="servers ? 'passthrough' : 'api-fields'">
          <div class="ws-grid">
            <label
              >名称<input
                v-model="d.name"
                :placeholder="servers ? '服务名称' : '例如，团队 AI 服务'"
            /></label>
            <label
              >接入方式<select v-model="d.kind" @change="d.token = ''">
                <template v-if="servers"
                  ><option value="http">Streamable HTTP</option>
                  <option value="stdio">本地 stdio</option></template
                >
                <template v-else
                  ><option value="chat">Chat Completions</option>
                  <option value="responses">Responses API</option>
                  <option value="codex">本机 Codex</option></template
                >
              </select></label
            >
          </div>
          <template v-if="servers">
            <CategoryEditor
              v-if="server"
              type="server"
              :item="server"
              :current="serverCategory(server)"
            />
            <label
              >{{ d.kind === 'http' ? 'MCP 服务地址' : '可信程序的绝对路径（.exe）'
              }}<input
                v-model="d.address"
                :placeholder="
                  d.kind === 'http'
                    ? 'https://example.com/mcp'
                    : 'C:\\Program Files\\nodejs\\node.exe'
                "
            /></label>
            <template v-if="d.kind === 'stdio'"
              ><label
                >启动参数，每行一个，勿填写密钥<textarea
                  v-model="d.argsText"
                  rows="3"
                ></textarea></label
              ><label>凭据环境变量名<input v-model="d.envKey" placeholder="GITHUB_TOKEN" /></label
            ></template>
          </template>
          <template v-else>
            <div v-if="d.kind !== 'codex'" class="ws-grid">
              <label
                >Base URL<input
                  v-model="d.url"
                  @blur="picker?.onCredentialsComplete()"
                  placeholder="https://example.com/v1"
              /></label>
              <label
                >API Key · 本机加密<input
                  type="password"
                  autocomplete="new-password"
                  v-model="d.token"
                  @blur="picker?.onCredentialsComplete()"
                  :disabled="d.clear"
                  :placeholder="d.hasSecret ? '•••••••• 留空保留原凭据' : '无凭据可留空'"
              /></label>
            </div>
            <p v-else>复用本机 Codex 登录。default 表示使用 Codex 默认模型。</p>

            <label class="ws-choice"><input type="checkbox" v-model="d.enabled" />启用接口</label>
          </template>
          <template v-if="d.kind !== 'codex'">
            <label v-if="servers"
              >访问令牌 · 本机加密<input
                type="password"
                autocomplete="new-password"
                v-model="d.token"
                :disabled="d.clear"
                :placeholder="d.hasSecret ? '•••••••• 留空保留原凭据' : '无凭据可留空'"
            /></label>
            <label class="ws-choice" v-if="d.hasSecret"
              ><input type="checkbox" v-model="d.clear" />清除已保存的密钥</label
            >
          </template>
        </div>
        <ModelPicker
          v-if="!servers"
          ref="picker"
          :draft="d"
          v-model="d.model"
          v-model:preferences="d.preferences"
        />
      </div>
      <template v-if="servers && d.tools.length"
        ><h3>可信只读工具</h3>
        <p>
          只勾选已确认用途及来源的只读工具。其他操作每次请求确认。变更连接、凭据或工具定义会重置授权。
        </p>
        <details v-for="group in toolGroups" :key="group.label" open class="ws-category">
          <summary>{{ group.label }} · {{ group.items.length }}</summary>
          <label v-for="t in group.items" :key="t.name" class="ws-choice"
            ><input
              type="checkbox"
              :disabled="!t.readOnly"
              :value="t.name"
              v-model="d.trusted"
            /><span
              >{{ toolPurpose(t).title }} {{ t.name
              }}<small :title="t.description">{{ toolPurpose(t).text }}</small></span
            ></label
          >
        </details>
      </template>
      <div class="ws-foot">
        <small v-if="!servers && !d.id" class="grow">仅保存到本机，可在接口列表测试连接。</small>
        <button :disabled="busy" @click="cancel">取消</button
        ><button
          :disabled="busy || (!servers && !d.model.replace(/[,，]/g, '').trim())"
          class="ws-primary"
          @click="save"
        >
          {{ busy ? '处理中…' : servers ? '连接并同步工具' : '保存接口' }}
        </button>
      </div>
    </template>
  </div>
</template>
<style scoped>
.api-layout {
  display: grid;
  grid-template-columns: minmax(0, 38fr) minmax(0, 62fr);
  gap: 24px;
  border-top: 1px solid var(--stroke);
  padding-top: 14px;
}
.api-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-right: 1px solid var(--stroke);
  padding-right: 22px;
}
.api-fields .ws-grid {
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.api-fields .ws-grid:first-child {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
}
.ws .api-fields :is(input:not([type='checkbox']), select) {
  width: 100%;
  min-width: 0;
  padding: 9px;
}
@media (max-width: 880px) {
  .api-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .api-fields {
    border: 0;
    padding: 0;
  }
}
.passthrough {
  display: contents;
}
.presets button {
  transition: none;
}
</style>
