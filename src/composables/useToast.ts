import { onBeforeUnmount, ref } from 'vue'

export function useToast() {
  const message = ref('')
  let timer: number | undefined

  function toast(text: string) {
    message.value = text
    clearTimeout(timer)
    timer = window.setTimeout(() => (message.value = ''), 2900)
  }

  onBeforeUnmount(() => clearTimeout(timer))
  return { message, toast }
}
