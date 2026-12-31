<script setup lang="ts">
import { computed, ref } from 'vue'
import { Backpack, Hammer, Heart, Sun } from 'lucide-vue-next'
import { town } from '../../composables/town'
import { locals, buildings } from '../../scene/village'
import {
  inventory,
  items,
  tools,
  order,
  cost,
  canCraft,
  craft,
  request,
  deliver,
  rest,
  favorites,
  type Recipe,
} from '../../game/life'
import { tr } from '../../i18n'
import { say } from '../../i18n/life'
const props = defineProps<{ initial?: number }>()
defineEmits<{ close: [] }>()
const l = town.life
const tab = ref(props.initial === 2 ? 1 : 0),
  confirmRest = ref(props.initial === 1)
const names = computed(() => ['背包', '制作', '居民'])
const daily = computed(() => request(l))
const recipes: Recipe[] = [...order, 'meal', 'satchel', 'ring']
const labels = computed(() => ({
  wood: tr(tools.wood) + say(' · 两击砍倒', ' · Two strokes'),
  ore: tr(tools.ore) + say(' · 一击破矿', ' · One strike'),
  fiber: tr(tools.fiber) + say(' · 范围翻倍', ' · Double reach'),
  meal: say('烤鱼 · 体力 +12', 'Grilled fish · +12 energy'),
  satchel: say('远足包 · 体力上限 +10', 'Hiking pack · +10 capacity'),
  ring: say('誓约戒指', 'Promise ring'),
}))
function made(r: Recipe) {
  return r === 'ring'
    ? l.ring || l.engaged || l.wedding
    : r === 'meal'
      ? false
      : r === 'satchel'
        ? l.max > 30
        : l.upgraded[r]
}
function showTab(i: number) {
  tab.value = i
  confirmRest.value = false
}
function sleep() {
  if (!confirmRest.value) {
    confirmRest.value = true
    return
  }
  rest(l)
  confirmRest.value = false
}
</script>
<template>
  <div class="lifeShade" @click.self="$emit('close')">
    <section class="lifeCard" role="dialog" :aria-label="tr('背包')">
      <div class="packHeader">
        <b><Sun /> {{ say('第 ' + l.day + ' 天', 'Day ' + l.day) }}</b
        ><span>⚡ {{ l.energy }} / {{ l.max }}</span
        ><span>🪙 {{ town.coins }}</span
        ><button @click="$emit('close')" :aria-label="tr('关闭')">×</button>
      </div>
      <div class="packTabs">
        <button v-for="(n, i) in names" :aria-pressed="tab === i" @click="showTab(i)">
          <component :is="[Backpack, Hammer, Heart][i]" />{{ tr(n) }}
        </button>
      </div>
      <div class="stock">
        <b v-for="i in inventory">{{ tr(items[i]) }} × {{ l.items[i] }}</b>
      </div>
      <template v-if="tab === 0">
        <h3>{{ say('今日收购 · +15 金币', 'Daily order · +15 coins') }}</h3>
        <div class="lifeRow">
          {{ tr(items[daily.i]) }} × {{ daily.n
          }}<button
            :disabled="l.delivery === l.day || l.items[daily.i] < daily.n"
            @click="town.coins += deliver(l)"
          >
            {{ l.delivery === l.day ? say('已交付', 'Delivered') : say('交付', 'Deliver') }}
          </button>
        </div>
        <p>
          {{
            say(
              '林场采木、采矿、割草。湖畔钓到的鱼能做饭或送礼。消耗材料后仍会保留图鉴。',
              'Gather in the grove. Cook or gift your catch from the lake. Journal entries stay unlocked.',
            )
          }}
        </p>
        <p>
          {{
            say(
              '休息后体力回满。草、矿石和树分别在 1、2、3 天后再生。',
              'Sleep restores energy. Grass, ore and trees return after 1, 2 and 3 days.',
            )
          }}
        </p>
        <p v-if="l.wedding">
          {{ tr(locals[l.partner - 1].name) }} · {{ say('每天为你准备', 'Brings you') }}
          {{ tr(items[favorites[l.partner - 1]]) }} × 1
        </p>
        <button class="primary" @click="sleep">
          {{
            confirmRest
              ? say('确认结束今天', 'End today')
              : say('休息到明天', 'Sleep until tomorrow')
          }}
        </button>
        <button v-if="confirmRest" @click="confirmRest = false">{{ tr('取消') }}</button>
      </template>
      <template v-else-if="tab === 1">
        <div class="lifeRow" v-for="r in recipes">
          <div>
            <b>{{ labels[r] }}</b><small>{{
              cost(r)
                .map(({ i, n }) => tr(items[i]) + ' × ' + n)
                .join(' · ')
            }}</small>
          </div>
          <button :disabled="!canCraft(l, r)" @click="craft(l, r)">
            {{ made(r) ? '✓' : r === 'meal' ? say('食用', 'Eat') : tr('制作') }}
          </button>
        </div>
      </template>
      <template v-else>
        <div class="lifeRow" v-for="(f, j) in l.friends">
          <div>
            <b>{{ tr(locals[j].name) }} · {{ tr(buildings[j + 1].name) }}</b
            ><small
              >{{ say('喜欢', 'Loves') }} {{ tr(items[favorites[j]]) }} ·
              {{ f.talk === l.day ? say('已聊过', 'Chatted') : say('可以聊天', 'Can chat') }}</small
            >
          </div>
          <strong
            >♥ {{ f.hearts }} / 12
            {{
              l.partner === j + 1 ? tr(l.wedding ? '已婚' : l.engaged ? '订婚' : '恋人') : ''
            }}</strong
          >
        </div>
        <p>
          {{
            say(
              '每天聊天、送礼、帮忙。6 心可以表白，10 心且约会两次后可以用戒指求婚。',
              'Chat, help and give gifts. Confess at 6 hearts. Propose with a ring at 10 hearts after two dates.',
            )
          }}
        </p>
        <button v-if="l.wedding" @click="l.accompany = !l.accompany">
          {{
            l.accompany
              ? say('让伴侣回家', 'Send spouse home')
              : say('邀请伴侣同行', 'Explore together')
          }}
        </button>
      </template>
      <p v-if="l.engaged">
        {{
          say(
            '订婚次日，到杉风林场北边的花拱门举行婚礼。',
            'Visit the north flower arch in the grove the day after proposing.',
          )
        }}
      </p>
    </section>
  </div>
</template>
