<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { tr } from '../../i18n'
import { say } from '../../i18n/life'
import { current } from '../../composables/themes'
import { town } from '../../composables/town'
import { drawHero } from '../../scene/characters'
import { drawPerson, locals } from '../../scene/village'
const props = defineProps<{ id: number; line: string }>()
defineEmits<{ done: []; cancel: [] }>()
const canvas = ref<HTMLCanvasElement>()
const partner = locals[props.id - 1]
const pier = town.life.friends[props.id - 1].dates % 2 === 1
const choice = ref(0)
let frame = 0
function paint(t: number) {
  frame = requestAnimationFrame(paint)
  const c = canvas.value!.getContext('2d')!
  c.setTransform(2, 0, 0, 2, 0, 0)
  c.clearRect(0, 0, 280, 130)
  const y = pier ? 53 : 110
  const gap = choice.value ? 12 : 18
  drawHero(c, { x: 140 - gap, y }, 0, 1, current.value, 0.82)
  drawPerson(c, { x: 140 + gap, y }, partner.color, partner.hair, 0, -1, partner.house)
  for (let i = 0; i < 18; i++) {
    c.fillStyle = town.moonlight ? '#fcf490' : '#ffefaf'
    c.fillRect((i * 83 + t * 0.009) % 280, (i * 41 + t * 0.012) % 130, 2, 1)
  }
  if (choice.value) {
    c.fillStyle = '#f4556f'
    const row = y - 46 + Math.round(Math.sin(t / 310) * 2)
    c.fillRect(136, row, 3, 2)
    c.fillRect(141, row, 3, 2)
    for (let k = 0; k < 5; k++) c.fillRect(136 + k, row + 2 + k, 9 - k * 2, 1)
  }
}
onMounted(() => {
  frame = requestAnimationFrame(paint)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>
<template>
  <Teleport to="body">
    <div class="lifeShade dateScene">
      <section class="lifeCard" role="dialog" :aria-label="say('约会', 'Date')">
        <div
          class="dateView"
          :style="{
            backgroundImage: 'url(' + (pier ? current.lake : current.grove) + ')',
            backgroundSize: pier ? '366% auto' : '440% auto',
            backgroundPosition: pier ? '85% 31%' : '51.6% 3.8%',
          }"
        >
          <canvas width="560" height="260" ref="canvas"></canvas>
        </div>
        <h3>{{ tr(partner.name) }} · {{ tr(pier ? '北栈桥' : '花拱门') }}</h3>
        <template v-if="!choice">
          <p>
            {{
              pier
                ? say(
                    '水面上好多小光点，你猜是什么？',
                    'What are those little lights on the water?',
                  )
                : say(
                    '如果给未来的我们留下一件东西，你会选什么？',
                    'If we could leave something for our future selves, what would you choose?',
                  )
            }}
          </p>
          <button @click="choice = 1">
            {{ pier ? say('是星星', 'Stars') : say('一张照片', 'A photograph') }}
          </button>
          <button @click="choice = 2">
            {{ pier ? say('是渔灯', 'Fishing lanterns') : say('一封信', 'A letter') }}
          </button>
          <button @click="$emit('cancel')">{{ tr('取消') }}</button>
        </template>
        <template v-else>
          <p>
            {{
              pier
                ? choice === 1
                  ? say(
                      '以前我只顾看鱼，今天才发现水里还有一片天空。',
                      'I always watched for fish. Today I found a second sky.',
                    )
                  : say(
                      '我们在这里数渔灯，直到最后一盏亮起。',
                      'We counted lanterns until the very last one lit up.',
                    )
                : choice === 1
                  ? line
                  : say(
                      '那就把信藏在花架下面，明年再一起打开。',
                      'Let’s hide it under this arch and open it next year.',
                    )
            }}
          </p>
          <button class="primary" @click="$emit('done')">
            {{ say('一起回去', 'Head back together') }} ♥ +2
          </button>
        </template>
      </section>
    </div>
  </Teleport>
</template>
