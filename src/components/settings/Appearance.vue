<script setup lang="ts">
import { computed } from 'vue'
import { Check, FolderOpen, Languages, Palette, Plus, RefreshCw } from 'lucide-vue-next'
import { town, saveError } from '../../composables/town'
import {
  chooseTheme,
  current,
  installed,
  loading,
  problems,
  themeName,
  refreshThemes,
  openThemes,
  desktop,
} from '../../composables/themes'
import { playerSheet } from '../../scene/characters'
import { tr } from '../../i18n'

const sprite = computed(
  () =>
    current.value.player ||
    playerSheet(current.value.colors.coat, current.value.colors.hat).toDataURL(),
)
</script>
<template>
  <section class="appearance">
    <div class="languages">
      <b><Languages />{{ tr('语言') }}</b>
      <div>
        <button :aria-pressed="town.locale === 'zh-CN'" @click="town.locale = 'zh-CN'">
          简体中文
        </button>
        <button :aria-pressed="town.locale === 'en'" @click="town.locale = 'en'">English</button>
      </div>
    </div>
    <div class="preview" :style="{ backgroundImage: 'url(' + current.street + ')' }">
      <div class="heroSprite" :style="{ backgroundImage: 'url(' + sprite + ')' }"></div>
      <strong>{{ themeName(current) }}</strong>
    </div>
    <b><Palette />{{ tr('画风与角色') }}</b>
    <div class="skins">
      <button
        v-for="theme in installed"
        :key="theme.id"
        :aria-pressed="current.id === theme.id"
        :disabled="loading"
        :title="theme.id"
        @click="chooseTheme(theme.id)"
      >
        <i
          :style="{
            background: theme.colors.accent,
            borderColor: theme.colors.trim,
            boxShadow: 'inset 0 -5px ' + theme.colors.board,
          }"
        />
        <span>{{ themeName(theme) }}</span>
        <Check v-if="current.id === theme.id" />
      </button>
    </div>
    <template v-if="desktop">
      <div class="utilities">
        <button :disabled="loading" @click="refreshThemes(true)">
          <Plus />{{ tr('创建示例') }}
        </button>
        <button @click="openThemes"><FolderOpen />{{ tr('打开目录') }}</button>
        <button :disabled="loading" @click="refreshThemes()"><RefreshCw />{{ tr('刷新') }}</button>
      </div>
      <p>
        {{ tr('创建示例会复制六张底图、采集物、角色图和配色文件。') }} {{ tr('替换 PNG 后刷新即可生效。') }}
      </p>
    </template>
    <p v-else>{{ tr('浏览器版从项目 themes 目录加载。') }}</p>
    <p v-if="loading">{{ tr('正在读取主题…') }}</p>
    <p v-if="problems.length" role="alert">{{ tr('无法加载主题') }} · {{ problems.join(' / ') }}</p>
    <p v-if="saveError" role="alert">{{ tr('存档失败，请检查本机存储空间。') }}</p>
  </section>
</template>
