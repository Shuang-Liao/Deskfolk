import { computed, ref, shallowRef } from 'vue'
import { town } from './town'
import { playerSheet } from '../scene/characters'
import pine from '../../themes/pine/theme.json'
import harbor from '../../themes/harbor/theme.json'

type Base = 'pine' | 'harbor'
type Colors = typeof pine.colors
type Theme = {
  id: string
  name: string
  nameEn: string
  base: Base
  colors: Colors
  street: string
  lake: string
  ridge: string
  grove: string
  rooms: string
  cabin: string
  harvest: string
  player?: string
  sheet?: HTMLImageElement
  external?: boolean
}
const urls = import.meta.glob<string>('../../themes/*/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
})
const definitions = import.meta.glob<unknown>('../../themes/*/theme.json', {
  eager: true,
  import: 'default',
})
function maps(id: string) {
  const image = (file: string) => urls['../../themes/' + id + '/' + file + '.png']
  return {
    street: image('street'),
    lake: image('lake'),
    ridge: image('ridge'),
    grove: image('grove'),
    rooms: image('rooms'),
    cabin: image('cabin'),
    harvest: image('harvest'),
    player: image('player'),
  }
}
const slots = ['street', 'lake', 'ridge', 'grove', 'rooms', 'cabin', 'harvest', 'player'] as const
const bases: Record<Base, Theme> = {
  pine: { ...pine, id: 'pine', base: 'pine', ...maps('pine') },
  harbor: { ...harbor, id: 'harbor', base: 'harbor', ...maps('harbor') },
}
export const themeName = (t: Theme) => (town.locale === 'en' ? t.nameEn : t.name)
export const installed = shallowRef(Object.values(bases))
export const current = shallowRef(bases.pine)
export const loading = ref(false)
export const problems = ref<string[]>([])
export const desktop = !!window.studio?.themes
const workspace = !!window.studio?.workspace
const themeKey = (id: string) => (id === 'pine' ? 'town' : 'town:' + id)
export const selectedTheme = computed(() =>
  workspace && town.desktopTheme === 'studio' ? 'studio' : themeKey(current.value.id),
)
export const themeOptions = computed(() => {
  const en = town.locale === 'en'
  const options = installed.value.map((item) => ({
    key: themeKey(item.id),
    name: themeName(item),
    id: item.id,
  }))
  if (workspace)
    options.unshift({ key: 'studio', name: en ? 'AI Studio' : 'AI 工作室', id: 'pine' })
  return options
})
function parse(id: string, input: unknown, external: boolean): Theme {
  if (!input || typeof input !== 'object') throw Error()
  const data = input as Record<string, unknown>
  const valid = (s: unknown): s is string =>
    typeof s === 'string' && s.trim().length > 0 && s.length <= 24
  if (
    data.version !== 1 ||
    !valid(data.name) ||
    !['pine', 'harbor'].includes(String(data.base)) ||
    typeof data.base !== 'string'
  )
    throw Error()
  const source = bases[data.base as Base]
  const colors = { ...source.colors }
  if (data.colors !== undefined) {
    if (!data.colors || typeof data.colors !== 'object' || Array.isArray(data.colors)) throw Error()
    for (const [key, value] of Object.entries(data.colors)) {
      if (
        !Object.hasOwn(colors, key) ||
        typeof value !== 'string' ||
        !/^#[a-fA-F0-9]{6}$/.test(value)
      )
        throw Error()
      colors[key as keyof Colors] = value
    }
  }
  const images = external
    ? {}
    : Object.fromEntries(Object.entries(maps(id)).filter(([, url]) => !!url))
  return {
    ...source,
    ...images,
    external,
    id,
    name: data.name,
    nameEn: valid(data.nameEn) ? data.nameEn : data.name,
    colors,
  }
}
// Retain one decoded personal theme across visits to the built-ins. A rescan
// creates new manifest objects, so it always revalidates changed files.
let cachedCustom: { source: Theme; theme: Theme; urls: string[] } | undefined
function clearCustom() {
  cachedCustom?.urls.forEach((url) => URL.revokeObjectURL(url))
  cachedCustom = undefined
}
async function activate(item: Theme, style: 'studio' | 'town' = 'town') {
  const custom = !Object.hasOwn(bases, item.id)
  const cached = cachedCustom?.source === item ? cachedCustom.theme : undefined
  const theme = cached ?? { ...item }
  const owned: string[] = []
  try {
    if (!cached && theme.external) {
      const images = await window.studio!.themes!.images(theme.id)
      for (const key of slots) {
        const bytes = images[key]
        if (!bytes) continue
        const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
        owned.push(url)
        theme[key] = url
      }
    }
    if (custom && !cached) {
      for (const key of slots) {
        const url = theme[key]
        if (!url || (url === bases[theme.base][key] && key !== 'player')) continue
        const img = new Image()
        img.src = url
        await img.decode()
        if (key === 'player') {
          if (img.width !== 128 || img.height !== 160) throw Error()
          theme.sheet = img
        } else if (key === 'harvest') {
          if (img.width !== img.height || img.width % 2 !== 0) throw Error()
        } else if (Math.abs(img.width / img.height - 16 / 9) > 0.02) throw Error()
      }
    }
    if (workspace) town.desktopTheme = style
    current.value = theme
    town.moonlight = theme.base === 'harbor'
    town.themeId = theme.id
    if (custom && !cached) {
      clearCustom()
      cachedCustom = { source: item, theme, urls: owned }
    }
    return true
  } catch {
    owned.forEach((url) => URL.revokeObjectURL(url))
    problems.value.push(theme.id)
    installed.value = installed.value.filter((t) => t.id !== theme.id)
    return false
  }
}
export async function selectTheme(key: string) {
  const option = themeOptions.value.find((t) => t.key === key)
  const item = installed.value.find((t) => t.id === option?.id)
  if (!item || loading.value || key === selectedTheme.value) return
  loading.value = true
  try {
    await activate(item, key === 'studio' ? 'studio' : 'town')
  } finally {
    loading.value = false
  }
}
export async function refreshThemes(make = false) {
  if (loading.value) return
  loading.value = true
  problems.value = []
  const bridge = window.studio?.themes
  let wanted = town.themeId || (town.moonlight ? 'harbor' : 'pine')
  const items = Object.values(bases)
  function add(id: string, manifest: unknown, external: boolean) {
    if (!external && (id === 'pine' || id === 'harbor')) return
    try {
      if (items.some((t) => t.id === id)) throw Error()
      items.push(parse(id, manifest, external))
    } catch {
      problems.value.push(id)
    }
  }
  for (const [path, data] of Object.entries(definitions)) add(path.split('/').at(-2)!, data, false)
  try {
    if (bridge) {
      if (make) {
        const sheet = playerSheet('#bb495a', '#da8741')
        const blob = await new Promise<Blob | null>((resolve) => sheet.toBlob(resolve))
        if (!blob) throw Error()
        wanted = await bridge.create(current.value.base, new Uint8Array(await blob.arrayBuffer()))
      }
      for (const entry of await bridge.list()) add(entry.id, entry.manifest, true)
    }
  } catch {
    problems.value.push('themes')
  }
  try {
    installed.value = items
    // Older versions could display studio controls over a night-time town.
    if (workspace && town.desktopTheme === 'studio' && !make) {
      await activate(bases.pine, 'studio')
      return
    }
    const selected = items.find((t) => t.id === wanted)
    if (!selected || !(await activate(selected)))
      await activate(bases[town.moonlight ? 'harbor' : 'pine'])
  } finally {
    if (cachedCustom && !items.includes(cachedCustom.source)) clearCustom()
    loading.value = false
  }
}
export async function openThemes() {
  try {
    if (await window.studio?.themes?.open()) throw Error()
  } catch {
    problems.value.push('themes')
  }
}
