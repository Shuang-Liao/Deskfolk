<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { Hand, Coffee, Heart, MessagesSquare, Sparkles } from 'lucide-vue-next'
import { town, level, title } from '../../composables/town'
import type { Gesture } from '../../types/studio'

const props = defineProps<{ index: number; name: string; progress: string }>()
const emit = defineEmits<{ react: [action: Gesture | null] }>()
const choices = [
  ['wave', Hand, '打招呼'],
  ['report', MessagesSquare, '问进度'],
  ['coffee', Coffee, '送咖啡'],
  ['cheer', Heart, '鼓励'],
] as const
const greetings = [
  '来得正好！要是今天只能做一件事，你最想先做哪件？',
  '嗨！给我一块白板，我能把整个系统画给你看。',
  '刚好想问你，今天的办公室配色怎么样？',
  '来啦！有空一起去车间看看？',
  '等我摘下耳机……好啦，你说！',
  '嗨！今天想聊接口，还是聊点别的？',
  '你也觉得单手就能操作的界面很棒吧？',
  '欢迎来访！我这儿连零食都分好类了。',
  '你猜，我今天第一个点的是哪个按钮？',
  '来，坐这边。一起看代码总能发现新东西。',
  '今天轮到你来巡检我的工位啦？',
  '嗨，你上次提的好点子，记下来了吗？',
]
const key = 'studio-bond-v1-' + props.index
const score = ref(0)
const today = () => new Date().toDateString()
let day = today()
const done = ref<string[]>([])
const saved = ref(true)
try {
  const data = JSON.parse(localStorage.getItem(key) || 'null')
  if (Number.isSafeInteger(data?.score) && data.score >= 0) score.value = data.score
  if (data?.day === day && Array.isArray(data.done)) done.value = data.done
} catch {
  saved.value = false
}
const action = ref<Gesture>()
const gained = ref(false)
const turn = ref(0)
const rank = computed(
  () => ['初识', '熟悉', '合拍', '最佳搭档'][Math.min(3, Math.floor(score.value / 4))],
)
const line = computed(() => {
  switch (action.value) {
    case 'wave':
      return gained.value ? greetings[props.index] : '又见面啦！今天没少往我这儿跑呀。'
    case 'coffee':
      return gained.value ? '好香！先让我喝一口……谢谢老板！' : '杯子还热着呢，下杯留给你吧！'
    case 'cheer':
      return gained.value ? '听到你这么说，今天的努力都值了！' : '收到！你也辛苦了，记得休息。'
    case 'report':
      return props.progress
    default:
      return score.value >= 4 ? '老搭档，今天想聊什么？' : '老板，来我这儿坐坐？'
  }
})
function interact(next: Gesture) {
  if (day !== today()) {
    day = today()
    done.value = []
  }
  action.value = next
  turn.value++
  gained.value = !done.value.includes(next)
  if (gained.value) {
    score.value++
    town.people[props.index].xp += 5
    done.value.push(next)
    try {
      localStorage.setItem(key, JSON.stringify({ score: score.value, day, done: done.value }))
      saved.value = true
    } catch {
      saved.value = false
    }
  }
  emit('react', next)
}
onBeforeUnmount(() => emit('react', null))
</script>

<template>
  <section class="bond">
    <div class="bondHead">
      <Sparkles />{{ name }} · {{ rank }} · Lv.{{ level(index) }} {{ title(index) }}
      <span>默契 {{ score }}</span>
      <i v-for="n in 4" :key="n" :class="{ filled: score >= 12 || n <= score % 4 }" />
    </div>
    <p :key="turn" aria-live="polite">{{ line }} <b v-if="gained">默契 +1</b></p>
    <div class="choices">
      <button
        v-for="[id, icon, label] in choices"
        :key="id"
        :aria-label="label"
        type="button"
        :class="{ picked: action === id, earned: done.includes(id) }"
        @click="interact(id)"
      >
        <component :is="icon" />{{ label }}
      </button>
    </div>
    <small>{{
      saved
        ? '今日互动 ' + done.length + '/4 · 每项每天首次互动加 1 点默契'
        : '默契暂时仅在本次面板中有效'
    }}</small>
  </section>
</template>

<style scoped>
.bond {
  padding: 14px;
  border: 1px solid #67e9cd42;
  border-radius: 16px;
  background: linear-gradient(125deg, #184449, #192e44 85%);
}
.bondHead,
.choices {
  display: flex;
  align-items: center;
  gap: 6px;
}
.bondHead {
  font-weight: 650;
  color: #fff1c8;
  flex-wrap: wrap;
}
.bondHead span {
  margin-left: auto;
  font-size: 12px;
  color: var(--mint);
}
i {
  width: 12px;
  height: 6px;
  border-radius: 4px;
  background: #ffffff26;
}
.filled {
  background: var(--mint);
}
p {
  margin: 12px 0;
  padding: 10px 12px;
  border-radius: 3px 13px 13px;
  color: #effaff;
  background: #081f3099;
  animation: reply 0.24s ease-out;
}
b {
  color: var(--mint);
  white-space: nowrap;
}
.choices button {
  position: relative;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  padding: 9px 0;
  background: #ffffff0c;
  font-size: 13px;
}
.choices svg {
  color: #ffda98;
  width: 19px;
  height: 19px;
}
.choices button:last-child svg {
  color: #ff9fad;
}
.choices button:is(:hover, :focus-visible, .picked) {
  background: #65ecd223;
  box-shadow: inset 0 0 0 1px #71eed09c;
}
.earned::after {
  content: '✓';
  position: absolute;
  right: 6px;
  top: 3px;
  color: var(--mint);
  font-size: 11px;
}
small {
  display: block;
  margin-top: 10px;
  color: #b3cbd5;
  font-size: 12px;
}
@keyframes reply {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
}
</style>
