import { createApp, watchEffect } from 'vue'
import App from './App.vue'
import { refresh } from './workspace/state'
import { openStorage } from './services/storage'
import { storageKey } from './composables/useStorage'
import { current } from './composables/themes'
import { valleyBackground } from './scene/valley'
import { town } from './composables/town'

import './style.css'
import './styles/world.css'
import './styles/life.css'
import pixelCss from './pixel.css?inline'
const pixel = document.createElement('style')
pixel.textContent = pixelCss
document.head.append(pixel)
watchEffect(() => {
  const root = document.documentElement
  const usePixel = !window.studio?.workspace || town.desktopTheme === 'town'
  const media = usePixel ? 'all' : 'not all'
  if (pixel.media !== media) pixel.media = media
  root.lang = town.locale
  document.title =
    'Deskfolk · ' +
    (usePixel
      ? town.locale === 'en'
        ? current.value.nameEn
        : current.value.name
      : town.locale === 'en'
        ? 'AI Studio'
        : 'AI 工作室')
  for (const [key, value] of Object.entries(current.value.colors))
    root.style.setProperty('--theme-' + key, value)
  root.dataset.theme = town.moonlight ? 'harbor' : 'prairie'
  root.style.setProperty('--valley', valleyBackground(town.moonlight))
})

async function start() {
  const app = createApp(App)
  if (window.studio?.workspace) await refresh()
  app.provide(storageKey, await openStorage())
  app.mount('#app')
}

start().catch((error) => {
  console.error(error)
  const root = document.getElementById('app')!
  const retry = document.createElement('button')
  retry.textContent = '重试'
  retry.onclick = () => location.reload()
  root.replaceChildren(
    '工作室启动失败，请检查本机存储。' + (error instanceof Error ? error.message : String(error)),
    retry,
  )
})
