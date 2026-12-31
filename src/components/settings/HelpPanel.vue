<script setup lang="ts">
import { say } from '../../i18n/life'
import { tr } from '../../i18n'
import { Armchair, ArrowRight, Footprints, Move3d } from 'lucide-vue-next'
const desktop = !!window.studio?.workspace
defineProps<{ live: boolean }>()
const emit = defineEmits<{ start: [] }>()
</script>

<template>
  <div class="card">
    <small><Move3d />{{ tr('微缩全景') }}</small>
    <p>
      {{ tr('拖动旋转，右键拖动平移，滚轮缩放。点击员工或工位查看任务。按 H 开关标签。') }}
    </p>
  </div>
  <div class="card">
    <small><Footprints />{{ tr('第一人称') }}</small>
    <p>
      {{
        tr(
          'F 切换视角，WASD 行走，Shift 加速。单击场景后移动鼠标转向，或按左右方向键。按 E 与面前工位互动，Esc 释放鼠标。',
        )
      }}
    </p>
  </div>
  <div class="card">
    <small>{{ tr('溪桥街') }}</small>
    <p>
      {{
        tr(
          '点击「溪桥街」，或从第一人称沿中央过道走出正门。在街上用 WASD 或方向键行走，按 E 交谈，点击房屋自动前往。Esc 结束交谈或返回办公室。',
        )
      }}
    </p>
  </div>
  <div class="card">
    <small>{{ tr('杉风林场') }}</small>
    <p>
      {{
        say(
          '滚轮缩放，按住右键拖动地图。点房屋进门，再点店主对话。街道西边是林场，按 M 看全图。0 自动选工具，1 镰刀、2 铁镐、3 斧头。点资源自动走近采集，或在旁边按 E。移动可中断。',
          'Scroll to zoom and right-drag to pan. Enter a shop and click its keeper. Head west for Cedar Grove. M shows the map. 0 auto-selects, 1 scythe, 2 pickaxe, 3 axe. Click a resource or press E nearby. Move to cancel.',
        )
      }}
    </p>
    <p>
      {{
        say(
          'I 打开背包，交货、制作、休息或查看居民喜好。与店主聊天送礼，6 心可表白，达到 10 心且约会两次后，用戒指求婚。第二天去林场北边的花拱门。',
          'Press I for orders, crafts, rest and favorite gifts. Talk or give gifts. Confess at 6 hearts and propose with a ring after 10 hearts and two dates. Visit the north arch the next day.',
        )
      }}
    </p>
  </div>
  <div class="card">
    <small>{{ tr('出镇探险与画风') }}</small>
    <p>
      {{
        tr(
          '点顶部「主题」菜单切换画风。溪桥街按 G 出镇，M 切换地图，B 查看图鉴。点地图上的南北栈桥自动走过去抛竿，咬钩后指针进入绿色区域时按 E 或点收竿。湖畔西南石门通往星岩谷，集齐四种矿石到工坊升级鱼竿。Esc 逐层返回。',
        )
      }}
    </p>
  </div>
  <div class="card">
    <p v-if="desktop">
      按 T 或点击老板办公室打开团队任务。点击员工头顶的进度查看本人交付的文件和回复。外部 AI 通过
      MCP 派工，你在工作室授权和验收。
    </p>
    <p v-else-if="live">
      {{
        tr(
          'T 打开工作台，选择岗位，新建任务或选择已有会话。外部会话回复会排队，只有自建任务可以中断。',
        )
      }}
    </p>
    <small v-if="!desktop && !live"><Armchair />{{ tr('体验路线') }}</small>
    <p v-if="!desktop && !live">
      {{
        tr(
          'T 发布任务 → Tab 定位前端工位 → E 提交测试 → 到测试工位通过复核 → 老板验收或退回。按 M 打开会议议题。',
        )
      }}
    </p>
  </div>
  <button class="primary" @click="emit('start')">{{ tr('开始体验') }}<ArrowRight /></button>
</template>
