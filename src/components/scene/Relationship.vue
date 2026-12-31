<script setup lang="ts">
import DateScene from './DateScene.vue'
import { ref, computed } from 'vue'
import { town } from '../../composables/town'
import { inventory, items, favorites, bond, type Action } from '../../game/life'
import { tr } from '../../i18n'
import { say } from '../../i18n/life'
const props = defineProps<{ id: number }>()
const l = town.life,
  idx = props.id - 1,
  f = l.friends[idx],
  fav = favorites[idx]
const partner = computed(() => l.partner === props.id)
const date = ref(false),
  topic = ref(false)
const reply = ref(''),
  gift = ref(false),
  part = ref(false)
const lines = computed(
  () =>
    [
      [
        say(
          '你看过柜台上的地图吗？西边那片林子还没有名字。',
          'See my map? That patch of woodland in the west has no name.',
        ),
        say(
          '我最喜欢拆开新委托，像读一个故事的第一句。',
          'Opening a new request feels like reading the first line of a story.',
        ),
        say(
          '帮我搓根细绳，卷起来的地图老是散。',
          'Could you help tie these maps? They keep unrolling.',
        ),
        say(
          '我们走到了地图的边缘。下次带上画笔，把这里也画进去吧。',
          'We walked off the edge of the map. Let’s bring ink and add this place next time.',
        ),
      ],
      [
        say(
          '刨花落在火炉边，整间屋子都是松香。',
          'The shavings by the stove fill this room with the scent of pine.',
        ),
        say(
          '敲两下听听，干透的木头声音很清脆。',
          'Tap twice. Hear that bright note? This timber is dry.',
        ),
        say(
          '能帮我补两块桥板吗？邮差的车又颠掉了一个包裹。',
          'Can you patch two bridge boards? The mail cart lost a parcel again.',
        ),
        say(
          '听，桥上没有吱呀声了。还记得一起修它的那天吗？',
          'Listen. No more creaks on the bridge. Remember the day we fixed it?',
        ),
      ],
      [
        say(
          '今天有封信，地址写的是「能闻到面包香的地方」。',
          'Today’s letter is addressed to “where the air smells of bread.”',
        ),
        say(
          '我收集旧邮票，每一张都去过我没去过的地方。',
          'Every old stamp in my collection has been somewhere I haven’t.',
        ),
        say(
          '邮车的轮轴裂开了，能找些铁矿来吗？',
          'My mail cart has a cracked axle. Could you find some iron ore?',
        ),
        say(
          '这张明信片寄给明年的我们。回信就写今晚的星星吧。',
          'I’m mailing this card to us a year from now. Write back about tonight’s stars.',
        ),
      ],
      [
        say(
          '烤箱刚响。要听个秘密吗？我的第一炉面包硬得像石头。',
          'The oven just chimed. My first loaf was hard as stone.',
        ),
        say('今天试了松子可可，你来得正好。', 'You’re just in time to taste my pine nut cocoa.'),
        say(
          '想给码头工人熬一锅汤，能带两条鱼来吗？',
          'Could you bring two fish? I’m making chowder for the dock crew.',
        ),
        say(
          '你分走了蛋糕上最后一颗草莓。真巧，我也给你留了一颗。',
          'You saved me the last berry on the cake. I saved one for you, too.',
        ),
      ],
    ][idx],
)
const greeting = computed(() =>
  partner.value && l.wedding
    ? say(
        '家里的炉火还暖着。今天一起去林场吗？',
        'The fire is still warm at home. Shall we head out together?',
      )
    : lines.value[(l.day - 1) % 2],
)
const answers = computed(
  () =>
    [
      [
        [
          say('西边的路通哪里？', 'Where does the west road go?'),
          say(
            '走到上街最西头就是杉风林场。记得带斧头，小屋在左上角。',
            'It leads to Cedar Grove. Bring your axe and look northwest for the cabin.',
          ),
        ],
        [
          say('给树林起个名字吧', 'Name the woods?'),
          say(
            '叫「回声林」吧。上次我打了个喷嚏，整座山都在跟我打招呼。',
            'Echo Wood. I sneezed once and the whole hillside greeted me back.',
          ),
        ],
      ],
      [
        [
          say('怎么磨斧头？', 'Sharpen my axe?'),
          say(
            '攒够四块木材、六份铁矿和两束纤维，在背包里升级。',
            'Upgrade it in your pack with four wood, six ore and two fiber.',
          ),
        ],
        [
          say('你最得意的作品？', 'Your favorite project?'),
          say(
            '北边的花拱门。每有人在那里许下心愿，我就添一朵木雕花。',
            'The flower arch up north. I carve a blossom for every promise made there.',
          ),
        ],
      ],
      [
        [
          say('信该送去哪里？', 'Where will you take it?'),
          say(
            '莓莓的咖啡馆！她出炉的可颂香到我家窗台了。',
            'The café! I can smell those croissants from my windowsill.',
          ),
        ],
        [
          say('有我的包裹吗？', 'Any mail for me?'),
          say(
            '你的背包里有今日收购单。交货就能领十五枚金币。',
            'Check the order in your pack. It pays fifteen coins.',
          ),
        ],
      ],
      [
        [
          say('鱼怎么做？', 'How do you cook fish?'),
          say(
            '湖上两个栈桥都能钓鱼。用背包里的食谱烤一条，恢复十二点体力。',
            'Fish at either pier, then grill your catch in your pack to restore twelve energy.',
          ),
        ],
        [
          say('第一炉面包后来呢？', 'What happened to that loaf?'),
          say(
            '松叔拿去顶住了木匠铺的门。现在想想，还挺结实。',
            'The carpenter used it as a doorstop. It held up pretty well.',
          ),
        ],
      ],
    ][idx],
)
function answer(text: string) {
  reply.value = text
  topic.value = false
}
function finishDate() {
  date.value = false
  act('date')
}
function act(a: Action) {
  if (!bond(l, props.id, a)) return
  part.value = gift.value = false
  switch (a) {
    case 'chat':
      reply.value = lines.value[l.day % 2]
      break
    case 'help':
      reply.value = [
        say('这次地图终于卷紧了！', 'The maps stay rolled!'),
        say('新桥板刚好合适！', 'The new boards fit perfectly!'),
        say('明天又能送信了！', 'Back on the route tomorrow!'),
        say('晚饭有着落了！', 'Dinner is sorted!'),
      ][idx]
      break
    case 'confess':
      reply.value = say(
        '我也一直期待着你的脚步声。一起去约会吧。',
        'I’ve been listening for your footsteps too. Let’s go on a date.',
      )
      break
    case 'date':
      reply.value =
        f.dates % 2
          ? lines.value[3]
          : say(
              '我们并肩看着湖面，直到最后一盏渔灯亮起。',
              'We sat together until the last fishing lantern lit up.',
            )
      break
    case 'propose':
      reply.value = say(
        '我愿意。明天在林场北边的花拱门等你。',
        'Yes! Meet me at the flower arch in the north of the grove tomorrow.',
      )
      break
    case 'split':
      reply.value = say(
        '谢谢这段时光。我们还是朋友。',
        'Thanks for the memories. We’re still friends.',
      )
      break
    default:
      reply.value =
        a === fav
          ? say('这正是我最喜欢的！你记住了。', 'My favorite! You remembered.')
          : say('谢谢你惦记我。', 'Thanks for thinking of me.')
  }
}
</script>
<template>
  <div class="relationship">
    <b class="hearts"
      >♥ {{ f.hearts }} / 12 ·
      {{
        partner
          ? tr(l.wedding ? '已婚' : l.engaged ? '订婚' : '恋人')
          : say('喜欢', 'Loves') + ' ' + tr(items[fav])
      }}</b
    >
    <p aria-live="polite">{{ reply || greeting }}</p>
    <button @click="act('chat')" :disabled="f.talk === l.day">
      {{ f.talk === l.day ? say('今天聊过了', 'Chatted today') : say('聊聊 +1', 'Chat +1') }}
    </button>
    <button @click="topic = !topic">{{ say('问一问', 'Ask about…') }}</button>
    <button @click="gift = !gift" :disabled="f.gift === l.day">
      {{ f.gift === l.day ? say('已送礼', 'Gift given') : say('送礼', 'Gift') }}
    </button>
    <button v-if="!l.partner" :disabled="f.hearts < 6" @click="act('confess')">
      {{ say('表白 · 6 心', 'Confess · 6 ♥') }}
    </button>
    <div v-if="topic">
      <button v-for="[q, a] in answers" @click="answer(a)">
        {{ q }}
      </button>
    </div>
    <div v-if="gift">
      <button v-for="i in inventory" :disabled="!l.items[i]" @click="act(i)">
        {{ tr(items[i]) }} × {{ l.items[i] }} {{ i === fav ? '+3' : '+1' }}
      </button>
    </div>
    <div v-if="!f.request" class="favor">
      {{ lines[2]
      }}<button :disabled="l.items[fav] < 2" @click="act('help')">
        {{ say('帮忙', 'Help') }} · {{ tr(items[fav]) }} × 2 +3
      </button>
    </div>
    <template v-if="partner">
      <button v-if="!l.engaged" :disabled="f.dateDay === l.day" @click="date = true">
        {{ say('约会', 'Date') }} · {{ f.dates }}
      </button>
      <button
        v-if="!l.engaged && !l.wedding"
        :disabled="f.dates < 2 || f.hearts < 10 || !l.ring"
        @click="act('propose')"
      >
        {{ say('求婚 · 10 心、两次约会和戒指', 'Propose · 10 ♥, two dates and a ring') }}
      </button>
      <p v-if="l.engaged">
        {{ say('订婚次日来林场北边的花拱门。', 'Come to the north arch the day after proposing.') }}
      </p>
      <button v-if="l.wedding" @click="l.accompany = !l.accompany">
        {{ l.accompany ? say('回家等我', 'Wait at home') : say('一起出发', 'Join me') }}
      </button>
      <button v-if="!part" class="subtle" @click="part = true">
        {{ say('结束关系', 'Part ways') }}
      </button>
      <template v-else
        ><button @click="act('split')">{{ say('确认分开', 'Confirm separation') }}</button
        ><button @click="part = false">{{ tr('取消') }}</button></template
      >
    </template>
    <DateScene v-if="date" :id="id" :line="lines[3]" @cancel="date = false" @done="finishDate" />
  </div>
</template>
