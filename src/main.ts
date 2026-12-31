import { createApp } from 'vue'
import App from './App.vue'
import { openStorage } from './services/storage'
import { storageKey } from './composables/useStorage'
import './style.css'

async function start() {
  const app = createApp(App)
  if (!window.studio?.workspace) app.provide(storageKey, await openStorage())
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
