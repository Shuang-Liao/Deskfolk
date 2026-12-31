import { computed, ref, watch, type Ref } from 'vue'
import type { Point } from '../scene/village'

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export function useMapCamera(
  canvas: Ref<HTMLCanvasElement | undefined>,
  w: number,
  h: number,
  blocked: () => boolean,
) {
  const zoom = ref(1),
    size = ref({ x: 1, y: 1 }),
    origin = ref({ x: 0, y: 0 })
  const factor = computed(() => Math.min(size.value.x / w, size.value.y / h) * zoom.value)
  const overview = computed(() => zoom.value === 1)
  const bounds = computed(() => ({
    left: -origin.value.x / factor.value,
    top: -origin.value.y / factor.value,
    right: (size.value.x - origin.value.x) / factor.value,
    bottom: (size.value.y - origin.value.y) / factor.value,
  }))
  const view = computed(() => ({
    width: w * factor.value + 'px',
    height: h * factor.value + 'px',
    left: origin.value.x + 'px',
    top: origin.value.y + 'px',
  }))
  function position(x: number, y: number) {
    const axis = (v: number, space: number) => (space >= 0 ? space / 2 : clamp(v, space, 0))
    const next = {
      x: Math.round(axis(x, size.value.x - w * factor.value)),
      y: Math.round(axis(y, size.value.y - h * factor.value)),
    }
    if (next.x !== origin.value.x || next.y !== origin.value.y) origin.value = next
  }
  function follow(p: Point) {
    position(size.value.x / 2 - p.x * factor.value, size.value.y / 2 - p.y * factor.value)
  }
  function change(value: number, x = size.value.x / 2, y = size.value.y / 2) {
    const prev = zoom.value
    zoom.value = clamp(Math.round(value * 100) / 100, 1, 4)
    position(
      x - ((x - origin.value.x) * zoom.value) / prev,
      y - ((y - origin.value.y) * zoom.value) / prev,
    )
  }
  function point(e: MouseEvent) {
    const box = canvas.value!.getBoundingClientRect()
    return {
      x: (e.clientX - box.left - origin.value.x) / factor.value,
      y: (e.clientY - box.top - origin.value.y) / factor.value,
    }
  }
  function begin(c: CanvasRenderingContext2D) {
    const { width, height } = c.canvas
    c.resetTransform()
    c.clearRect(0, 0, width, height)
    c.scale(width / size.value.x, height / size.value.y)
    c.translate(origin.value.x, origin.value.y)
    c.scale(factor.value, factor.value)
    c.imageSmoothingEnabled = false
  }
  watch(
    canvas,
    (el, _, cleanup) => {
      if (!el) return
      const host = el.parentElement!
      const resize = () => {
        const x = host.clientWidth,
          y = host.clientHeight
        if (!x || !y) return
        const prev = {
          x: (size.value.x / 2 - origin.value.x) / factor.value,
          y: (size.value.y / 2 - origin.value.y) / factor.value,
        }
        size.value = { x, y }
        const dpr = Math.min(2, devicePixelRatio)
        el.width = Math.round(x * dpr)
        el.height = Math.round(y * dpr)
        follow(prev)
      }
      const observer = new ResizeObserver(resize)
      observer.observe(host)
      resize()
      const ctrl = new AbortController(),
        options = { signal: ctrl.signal }
      host.addEventListener(
        'wheel',
        (e) => {
          if (blocked() || e.ctrlKey) return
          e.preventDefault()
          const b = el.getBoundingClientRect()
          change(
            zoom.value *
              Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -170, 170) * 0.0018),
            e.clientX - b.left,
            e.clientY - b.top,
          )
        },
        { ...options, passive: false },
      )
      host.addEventListener('contextmenu', (e) => e.preventDefault(), options)
      el.addEventListener(
        'pointerdown',
        (e) => {
          if (e.button !== 0 && !blocked()) {
            el.setPointerCapture(e.pointerId)
            e.preventDefault()
          }
        },
        options,
      )
      el.addEventListener(
        'pointermove',
        (e) => {
          if (e.buttons & 6 && el.hasPointerCapture(e.pointerId) && !blocked())
            position(origin.value.x + e.movementX, origin.value.y + e.movementY)
        },
        options,
      )
      cleanup(() => {
        ctrl.abort()
        observer.disconnect()
      })
    },
    { flush: 'post' },
  )
  return { zoom, overview, view, bounds, point, begin, follow, change }
}
