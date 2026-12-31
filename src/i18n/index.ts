import { town } from '../composables/town'
import en from './en.json'
const terms: Record<string, string> = en
// Some saved event messages combine labels, counts and names. User notes,
// task bodies and Codex output bypass this helper.
const words = Object.keys(terms).sort((a, b) => b.length - a.length)
const tokens = new RegExp(
  words
    .filter((k) => /[\u3400-\u9fff]/.test(k) && k !== '我' && k !== '到')
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|'),
  'g',
)
export function tr(value: unknown): string {
  if (value == null) return ''
  const text = String(value)
  if (town.locale !== 'en') return text
  const key = text.trim().replace(/\s+/g, ' ')
  if (Object.hasOwn(terms, key)) return terms[key]
  if (!/[\u3400-\u9fff]/.test(key)) return text
  return key
    .replace(tokens, (part) => ' ' + terms[part] + ' ')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.!])/g, '$1')
    .trim()
}
