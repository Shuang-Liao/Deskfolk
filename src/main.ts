import { createApp, watchEffect } from 'vue'
import App from './App.vue'
import { openStorage } from './services/storage'
import { storageKey } from './composables/useStorage'
import './style.css'
import './pixel.css'
import './styles/world.css'
import './styles/life.css'
import { current } from './composables/themes'
import { valleyBackground } from './scene/valley'
import { town } from './composables/town'

watchEffect(() => {
  const root = document.documentElement
  root.lang = town.locale
  document.title = town.locale === 'en' ? 'Deskfolk · Studio' : 'Deskfolk · 工位小镇'
  for (const [key, value] of Object.entries(current.value.colors))
    root.style.setProperty('--theme-' + key, value)
  root.dataset.theme = town.moonlight ? 'harbor' : 'prairie'
  root.style.setProperty('--valley', valleyBackground(town.moonlight))
})

async function start() {
  const storage = await openStorage()
  createApp(App).provide(storageKey, storage).mount('#app')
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
